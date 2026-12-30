'use strict';
/**
 * AI SECOND BRAIN — Deterministic CommonMark Inline Link Parser & Surgical Replacer
 *
 * Resolve definitivamente os casos de borda de parsing de links Markdown em `doctor.js`
 * e `project-healer.js` (0ms, zero dependências, imune a ReDoS):
 * 1. Ignora 100% blocos cercados (```...``` e ~~~...~~~) e links INTEIROS dentro de crases
 *    inline (ex.: `` `[Nao tocar](./currentState.md)` ``).
 * 2. Valida e cura normalmente links clicáveis reais cujo rótulo contém código inline
 *    (ex.: `` [`ARCHITECTURE.md`](./architecture.md) ``).
 * 3. Nunca atravessa quebras de linha (`\r\n`), eliminando falsos positivos onde um `[`
 *    solto casava com `(Announcement: ...)` linhas abaixo.
 * 4. Suporta destinos CommonMark com parênteses internos balanceados (`./docs/guia-(v2).md`),
 *    caminhos entre `<...>` (`<./meu arquivo.md>`) e títulos opcionais (`./ARCHITECTURE.md "Título"`),
 *    preservando âncoras (`#secao`) e títulos opcionais ao aplicar auto-cura.
 * 5. Reconhece protocolos URI externos (`http://`, `https://`, `mailto:`, `tel:`, `data:`,
 *    `vscode://`, `cursor://`, `sidecar://`, `conversation://`), preservando a detecção de
 *    `file:///` para a regra de portabilidade (`HARDCODED_FILE_URL`).
 */

const EXTERNAL_URI_SCHEME_RE = /^(?:https?:|mailto:|tel:|data:|javascript:|about:|vscode:|vscode-insiders:|cursor:|windsurf:|jetbrains:|sidecar:|conversation:)/i;

function isExternalOrAnchorTarget(targetUrl) {
    if (!targetUrl) return true;
    const trimmed = String(targetUrl).trim();
    if (!trimmed || trimmed.startsWith('#')) return true;
    return EXTERNAL_URI_SCHEME_RE.test(trimmed);
}

/**
 * Faz o parse do interior de `(...)` de um link Markdown CommonMark em uma única linha.
 * Exemplos:
 * - `./ARCHITECTURE.md#secao` -> { targetUrl: './ARCHITECTURE.md#secao', angleBracketed: false, titlePart: '' }
 * - `./architecture.md "Visão Geral"` -> { targetUrl: './architecture.md', angleBracketed: false, titlePart: ' "Visão Geral"' }
 * - `<./meu doc (1).md> 'Doc'` -> { targetUrl: './meu doc (1).md', angleBracketed: true, titlePart: " 'Doc'" }
 */
function parseLinkDestinationSpec(rawInsideParens) {
    const raw = String(rawInsideParens || '');
    const leadingWsMatch = raw.match(/^\s*/);
    const trailingWsMatch = raw.match(/\s*$/);
    const leadingWs = leadingWsMatch ? leadingWsMatch[0] : '';
    const trailingWs = trailingWsMatch ? trailingWsMatch[0] : '';
    const trimmed = raw.trim();

    if (!trimmed) {
        return { rawInsideParens: raw, targetUrl: '', titlePart: '', angleBracketed: false, leadingWs, trailingWs };
    }

    // Caso 1: Destino delimitado por `<...>` (CommonMark para caminhos com espaços)
    if (trimmed.startsWith('<')) {
        const closeAngle = trimmed.indexOf('>');
        if (closeAngle > 0) {
            const targetUrl = trimmed.slice(1, closeAngle).trim();
            const rest = trimmed.slice(closeAngle + 1);
            return {
                rawInsideParens: raw,
                targetUrl,
                titlePart: rest,
                angleBracketed: true,
                leadingWs,
                trailingWs
            };
        }
    }

    // Caso 2: Destino normal com opcional ` "Título"` ou ` 'Título'` no final
    const titleMatch = trimmed.match(/^(\S+)(\s+(?:"[^"]*"|'[^']*'))$/);
    if (titleMatch) {
        return {
            rawInsideParens: raw,
            targetUrl: titleMatch[1],
            titlePart: titleMatch[2],
            angleBracketed: false,
            leadingWs,
            trailingWs
        };
    }

    // Se começar com `Palavra: texto com espaço` (ex.: texto em prosa `(Announcement: System.Data.SqlClient package is now deprecated)`),
    // não é URI nem caminho de arquivo local (no Windows drives têm apenas 1 letra `C:\`, nunca 2+ letras seguidas de `: `).
    if (/^[A-Za-z]{2,}[A-Za-z0-9+.-]*:\s/.test(trimmed)) {
        return {
            rawInsideParens: raw,
            targetUrl: '',
            titlePart: '',
            angleBracketed: false,
            invalidWhitespaceDestination: true,
            leadingWs,
            trailingWs
        };
    }

    return {
        rawInsideParens: raw,
        targetUrl: trimmed,
        titlePart: '',
        angleBracketed: false,
        leadingWs,
        trailingWs
    };
}

function formatUpdatedInsideParens(parsedSpec, nextTargetUrl) {
    const wrappedTarget = parsedSpec.angleBracketed ? `<${nextTargetUrl}>` : nextTargetUrl;
    return `${parsedSpec.leadingWs}${wrappedTarget}${parsedSpec.titlePart}${parsedSpec.trailingWs}`;
}

/**
 * Scanner linear linha a linha que encontra todos os links Markdown `[label](dest)` reais
 * fora de blocos cercados (``` / ~~~) e fora de code spans inline (`...`).
 */
function scanMarkdownInlineLinksInLine(line, lineNumber) {
    const links = [];
    const len = line.length;
    let i = 0;

    while (i < len) {
        const ch = line[i];

        // Escape por barra invertida fora de código
        if (ch === '\\' && i + 1 < len) {
            i += 2;
            continue;
        }

        // Code span inline (`...` ou ``...``) FORA de `[...]` -> pula inteiro!
        if (ch === '`') {
            let tickCount = 1;
            while (i + tickCount < len && line[i + tickCount] === '`') tickCount++;
            const fence = '`'.repeat(tickCount);
            const closeIdx = line.indexOf(fence, i + tickCount);
            if (closeIdx !== -1) {
                i = closeIdx + tickCount;
                continue;
            }
            i += tickCount;
            continue;
        }

        // Possível início de link `[label](...)` (ou imagem `![alt](...)`)
        if (ch === '[') {
            const labelStart = i + 1;
            let j = labelStart;
            let bracketDepth = 1;

            while (j < len && bracketDepth > 0) {
                const c = line[j];
                if (c === '\\' && j + 1 < len) {
                    j += 2;
                    continue;
                }
                // Permite code span dentro do rótulo, ex.: [`ARCHITECTURE.md`](./ARCHITECTURE.md)
                if (c === '`') {
                    let tCount = 1;
                    while (j + tCount < len && line[j + tCount] === '`') tCount++;
                    const subFence = '`'.repeat(tCount);
                    const subClose = line.indexOf(subFence, j + tCount);
                    if (subClose !== -1) {
                        j = subClose + tCount;
                        continue;
                    }
                }
                if (c === '[') bracketDepth++;
                else if (c === ']') bracketDepth--;
                j++;
            }

            if (bracketDepth === 0) {
                const labelEnd = j - 1;
                const label = line.slice(labelStart, labelEnd);

                // Deve ser seguido imediatamente por `(` na mesma linha para ser link inline
                if (label.length > 0 && j < len && line[j] === '(') {
                    const destStart = j + 1;
                    let k = destStart;
                    let parenDepth = 1;
                    let inAngle = false;
                    let quoteChar = null;

                    while (k < len && parenDepth > 0) {
                        const dc = line[k];
                        if (dc === '\\' && k + 1 < len) {
                            k += 2;
                            continue;
                        }
                        if (quoteChar) {
                            if (dc === quoteChar) quoteChar = null;
                            k++;
                            continue;
                        }
                        if (inAngle) {
                            if (dc === '>') inAngle = false;
                            k++;
                            continue;
                        }
                        if (dc === '<' && k === destStart) {
                            inAngle = true;
                            k++;
                            continue;
                        }
                        if ((dc === '"' || dc === '\'') && k > destStart && /\s/.test(line[k - 1])) {
                            quoteChar = dc;
                            k++;
                            continue;
                        }
                        if (dc === '(') parenDepth++;
                        else if (dc === ')') parenDepth--;
                        k++;
                    }

                    if (parenDepth === 0) {
                        const destEnd = k - 1;
                        const rawInsideParens = line.slice(destStart, destEnd);
                        const spec = parseLinkDestinationSpec(rawInsideParens);

                        // Se o próprio rótulo contiver uma imagem/link aninhado (ex.: badge clicável `[![Alt](./badge.svg)](./doc.md)`),
                        // extrai também o recurso interno com colunas ajustadas para a linha completa.
                        if (label.includes('](')) {
                            const nested = scanMarkdownInlineLinksInLine(label, lineNumber);
                            for (const nl of nested) {
                                links.push({
                                    ...nl,
                                    destStartCol: labelStart + nl.destStartCol,
                                    destEndCol: labelStart + nl.destEndCol
                                });
                            }
                        }

                        if (!spec.invalidWhitespaceDestination && spec.targetUrl) {
                            links.push({
                                line: lineNumber,
                                isImage: i > 0 && line[i - 1] === '!',
                                label,
                                rawInsideParens,
                                targetUrl: spec.targetUrl,
                                titlePart: spec.titlePart,
                                angleBracketed: spec.angleBracketed,
                                spec,
                                destStartCol: destStart,
                                destEndCol: destEnd
                            });
                        }
                        i = k;
                        continue;
                    }
                }
            }
        }

        i++;
    }

    return links;
}

/**
 * Extrai todos os links Markdown inline clicáveis reais de um documento Markdown completo.
 */
function extractMarkdownLinks(rawContent) {
    if (!rawContent) return [];
    const lines = String(rawContent).split(/\r?\n/);
    const results = [];
    let activeFence = null;

    for (let idx = 0; idx < lines.length; idx++) {
        const line = lines[idx];
        const fenceMatch = line.match(/^\s*(`{3,}|~{3,})/);
        if (fenceMatch) {
            const marker = fenceMatch[1][0];
            const len = fenceMatch[1].length;
            if (!activeFence) {
                activeFence = { marker, len };
                continue;
            } else if (activeFence.marker === marker && len >= activeFence.len && /^\s*(?:`{3,}|~{3,})\s*$/.test(line)) {
                activeFence = null;
                continue;
            }
        }
        if (activeFence) continue;

        const lineLinks = scanMarkdownInlineLinksInLine(line, idx + 1);
        if (lineLinks.length > 0) {
            results.push(...lineLinks);
        }
    }

    return results;
}

/**
 * Substitui com precisão cirúrgica o `targetUrl` de todos os links reais cujo `targetUrl` atual
 * seja igual a `oldTargetUrl`, preservando:
 * - Blocos cercados (```...``` / ~~~...~~~)
 * - Links inteiros dentro de code spans inline (`` `[Nao tocar](./currentState.md)` ``)
 * - Títulos opcionais CommonMark (`"Título"`), `<...>` e quebras de linha CRLF/LF originais.
 */
function replaceMarkdownLinkTargetOutsideCode(rawContent, oldTargetUrl, newTargetUrl) {
    if (!rawContent || !oldTargetUrl || oldTargetUrl === newTargetUrl) {
        return { content: rawContent, changed: false };
    }

    const hasCrlf = rawContent.includes('\r\n');
    const lines = String(rawContent).split(/\r?\n/);
    let activeFence = null;
    let changed = false;

    for (let idx = 0; idx < lines.length; idx++) {
        const line = lines[idx];
        const fenceMatch = line.match(/^\s*(`{3,}|~{3,})/);
        if (fenceMatch) {
            const marker = fenceMatch[1][0];
            const len = fenceMatch[1].length;
            if (!activeFence) {
                activeFence = { marker, len };
                continue;
            } else if (activeFence.marker === marker && len >= activeFence.len && /^\s*(?:`{3,}|~{3,})\s*$/.test(line)) {
                activeFence = null;
                continue;
            }
        }
        if (activeFence) continue;

        const lineLinks = scanMarkdownInlineLinksInLine(line, idx + 1);
        if (lineLinks.length === 0) continue;

        // Aplica da direita para a esquerda na linha para preservar índices exatos das colunas
        let updatedLine = line;
        for (let m = lineLinks.length - 1; m >= 0; m--) {
            const item = lineLinks[m];
            if (item.targetUrl === oldTargetUrl) {
                const replacementInside = formatUpdatedInsideParens(item.spec, newTargetUrl);
                updatedLine =
                    updatedLine.slice(0, item.destStartCol) +
                    replacementInside +
                    updatedLine.slice(item.destEndCol);
                changed = true;
            }
        }
        lines[idx] = updatedLine;
    }

    if (!changed) {
        return { content: rawContent, changed: false };
    }

    return {
        content: lines.join(hasCrlf ? '\r\n' : '\n'),
        changed: true
    };
}

module.exports = {
    EXTERNAL_URI_SCHEME_RE,
    isExternalOrAnchorTarget,
    parseLinkDestinationSpec,
    extractMarkdownLinks,
    replaceMarkdownLinkTargetOutsideCode
};
