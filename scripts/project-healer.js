/**
 * AI SECOND BRAIN — Project Contract Self-Healer
 *
 * Mantém automaticamente a integridade dos contratos essenciais em `projects/<nome>/`
 * durante o uso diário (boot do servidor, file watcher em tempo real e `npm run doctor`):
 * 1. Normaliza nomes de arquivos contratuais criados/renomeados erroneamente por agentes de IA
 *    (ex: currentState.md / current-state.md -> CURRENT_STATE.md).
 * 2. Corrige automaticamente links Markdown quebrados ou com capitalização divergente
 *    (inclusive em sistemas case-insensitive como Windows/NTFS: ./architecture.md -> ./ARCHITECTURE.md
 *    e ./currentState.md -> ./CURRENT_STATE.md), preservando blocos de código (```...```) e código inline (`...`).
 * 3. Nunca apaga nem adivinha links para caminhos inexistentes (zero risco destrutivo).
 */

const fs = require('fs');
const path = require('path');
const { shouldIgnoreDirectory, shouldIgnoreFile } = require('./fs-ignore');
const {
    extractMarkdownLinks,
    isExternalOrAnchorTarget,
    replaceMarkdownLinkTargetOutsideCode
} = require('./markdown-links');
const {
    isExistingCodeRepositoryProject,
    isGovernanceScopedMarkdown
} = require('./project-linker');

const CANONICAL_CONTRACT_FILES = [
    'PROJECT.md',
    'CURRENT_STATE.md',
    'ARCHITECTURE.md',
    'LESSONS_LEARNED.md'
];

const PROJECT_BRIDGE_FILES = [
    '.cursorrules',
    'CLAUDE.md',
    '.windsurfrules',
    'GEMINI.md',
    '.github/copilot-instructions.md',
    '.clinerules',
    'AGENTS.md'
];

const IGNORED_DIRS = new Set([
    'node_modules', '.git', 'bin', 'obj', 'dist', 'build', 'target',
    'vendor', '.vs', '.vscode', 'backups', '.archive', 'internals', '.internals'
]);

function normalizePath(p) {
    return String(p || '').replace(/\\/g, '/');
}

function normalizeIdentifier(str) {
    return String(str || '').toLowerCase().replace(/[\s_-]+/g, '');
}

const CANONICAL_MAP = new Map(
    CANONICAL_CONTRACT_FILES.map(name => [normalizeIdentifier(name), name])
);

/**
 * Verifica se o alvo existe no disco com capitalização EXATA no nome do arquivo/diretório final.
 * Em sistemas case-insensitive (Windows/NTFS, macOS APFS padrão), `fs.existsSync` retorna true
 * mesmo quando `architecture.md` não bate em maiúsculas/minúsculas com `ARCHITECTURE.md`.
 */
function existsWithExactCase(resolvedTarget) {
    if (!fs.existsSync(resolvedTarget)) return false;
    try {
        const clean = resolvedTarget.replace(/[\\/]+$/, '');
        const parentDir = path.dirname(clean);
        const baseName = path.basename(clean);
        if (!baseName || parentDir === clean) return true;
        const entries = fs.readdirSync(parentDir);
        return entries.includes(baseName);
    } catch (_) {
        return true;
    }
}

function findSuggestedTarget(resolvedTarget, targetPathOnly, rootDir) {
    try {
        const cleanResolved = resolvedTarget.replace(/[\\/]+$/, '');
        const parentDir = path.dirname(cleanResolved);
        const baseName = path.basename(cleanResolved);
        if (!baseName || !fs.existsSync(parentDir) || !fs.statSync(parentDir).isDirectory()) {
            return null;
        }

        const entries = fs.readdirSync(parentDir);
        const targetNorm = normalizeIdentifier(baseName);
        if (!targetNorm) return null;

        const normalizedLinkPath = normalizePath(targetPathOnly);
        const hadTrailingSlash = normalizedLinkPath.endsWith('/');
        const trimmedLinkPath = hadTrailingSlash ? normalizedLinkPath.slice(0, -1) : normalizedLinkPath;
        const dirPrefix = trimmedLinkPath.includes('/')
            ? trimmedLinkPath.slice(0, trimmedLinkPath.lastIndexOf('/') + 1)
            : '';
        const trailing = hadTrailingSlash ? '/' : '';

        // 1. Correspondência exata normalizada (ex: currentState.md -> CURRENT_STATE.md ou architecture.md -> ARCHITECTURE.md)
        const exactMatches = entries.filter(e => normalizeIdentifier(e) === targetNorm);
        if (exactMatches.length === 1) {
            const matched = exactMatches[0];
            if (matched === baseName && !targetPathOnly.includes('\\')) return null;
            return {
                autoFixable: true,
                suggestedTarget: dirPrefix + matched + trailing,
                resolvedSuggestion: normalizePath(path.relative(rootDir, path.join(parentDir, matched)))
            };
        }

        // 2. Correspondência parcial única (ex: /projects/solaris4 -> /projects/IntegracaoSolaris4) — apenas sugestão
        if (targetNorm.length >= 3) {
            const partialMatches = entries.filter(e => normalizeIdentifier(e).includes(targetNorm));
            if (partialMatches.length === 1) {
                const matched = partialMatches[0];
                return {
                    autoFixable: false,
                    suggestedTarget: dirPrefix + matched + trailing,
                    resolvedSuggestion: normalizePath(path.relative(rootDir, path.join(parentDir, matched)))
                };
            }
        }
    } catch (_) {}
    return null;
}

/**
 * Substitui links Markdown `](oldTarget)` -> `](newTarget)` preservando:
 * - Blocos de código fenced (```...``` e ~~~...~~~)
 * - Código inline (`...`) e títulos CommonMark opcionais (`"Título"`).
 */
function replaceLinkInMarkdownOutsideCode(content, oldTarget, newTarget) {
    return replaceMarkdownLinkTargetOutsideCode(content, oldTarget, newTarget);
}

function collectMarkdownFiles(dir, visited = new Set(), options = {}) {
    const results = [];
    try {
        const canonical = fs.realpathSync(dir);
        if (visited.has(canonical)) return results;
        visited.add(canonical);
    } catch (_) {
        return results;
    }

    let entries = [];
    try {
        entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch (_) {
        return results;
    }

    const rootDir = options.rootDir || null;
    const projectRoot = options.projectRoot || null;

    for (const entry of entries) {
        const name = entry.name;
        if (name.startsWith('.') || name.includes('.__heal_')) continue;

        const fullPath = path.join(dir, name);
        let isDir = entry.isDirectory();
        if (!isDir && entry.isSymbolicLink()) {
            try {
                isDir = fs.statSync(fullPath).isDirectory();
            } catch (_) {
                isDir = false;
            }
        }

        if (isDir) {
            if (shouldIgnoreDirectory(fullPath, { rootDir, projectRoot, ignoreBackups: true })) continue;
            results.push(...collectMarkdownFiles(fullPath, visited, options));
        } else if (name.toLowerCase().endsWith('.md') && !shouldIgnoreFile(fullPath, { rootDir, projectRoot })) {
            results.push(fullPath);
        }
    }
    return results;
}

/**
 * Normaliza arquivos contratuais com nome errado na raiz de um projeto
 * (ex: currentState.md -> CURRENT_STATE.md). Usa rename em 2 passos para
 * garantir correção de capitalização em sistemas case-insensitive (Windows/macOS).
 */
function healProjectContractFilenames(projectDir, rootDir) {
    const renamed = [];
    let entries = [];
    try {
        entries = fs.readdirSync(projectDir, { withFileTypes: true });
    } catch (_) {
        return renamed;
    }

    const existingExactNames = new Set(entries.map(e => e.name));

    for (const entry of entries) {
        if (!entry.isFile()) continue;
        const name = entry.name;
        if (!name.toLowerCase().endsWith('.md') || name.includes('.__heal_')) continue;

        const canonical = CANONICAL_MAP.get(normalizeIdentifier(name));
        if (!canonical || name === canonical) continue;

        // Se o arquivo canônico já existe com nome distinto (ex: currentState.md E CURRENT_STATE.md),
        // não sobrescreve para evitar perda de dados.
        if (existingExactNames.has(canonical)) continue;

        const srcPath = path.join(projectDir, name);
        const destPath = path.join(projectDir, canonical);
        const tmpPath = path.join(projectDir, `${canonical}.__heal_${process.pid}_${Date.now()}__.tmp`);

        try {
            fs.renameSync(srcPath, tmpPath);
            fs.renameSync(tmpPath, destPath);
            existingExactNames.delete(name);
            existingExactNames.add(canonical);
            renamed.push({
                type: 'FILE_RENAMED',
                file: normalizePath(path.relative(rootDir, destPath)),
                from: name,
                to: canonical
            });
        } catch (_) {
            // Tenta restaurar se falhou no segundo passo (ex: arquivo bloqueado por IDE/antivírus)
            try {
                if (fs.existsSync(tmpPath) && !fs.existsSync(srcPath)) {
                    fs.renameSync(tmpPath, srcPath);
                }
            } catch (__) {}
        }
    }

    return renamed;
}

/**
 * Corrige automaticamente links determinísticos em um único arquivo Markdown.
 */
function healMarkdownFileLinks(filePath, rootDir) {
    const fixed = [];
    if (!filePath || !fs.existsSync(filePath)) return fixed;

    let rawContent;
    try {
        rawContent = fs.readFileSync(filePath, 'utf-8');
    } catch (_) {
        return fixed;
    }

    const fileDir = path.dirname(filePath);
    const relSource = normalizePath(path.relative(rootDir, filePath));
    const extractedLinks = extractMarkdownLinks(rawContent);

    let updatedContent = rawContent;
    let fileModified = false;

    for (const item of extractedLinks) {
        const linkRaw = item.targetUrl;
        if (isExternalOrAnchorTarget(linkRaw) || linkRaw.startsWith('file:///')) {
            continue;
        }

        const targetPathOnly = linkRaw.split('#')[0].split('?')[0].trim();
        if (!targetPathOnly) continue;

        let decodedTargetPath = targetPathOnly;
        if (targetPathOnly.includes('%')) {
            try {
                decodedTargetPath = decodeURIComponent(targetPathOnly);
            } catch (_) {
                decodedTargetPath = targetPathOnly;
            }
        }

        const normalizedTargetPath = normalizePath(decodedTargetPath);
        const resolvedTarget = normalizedTargetPath.startsWith('/')
            ? path.join(rootDir, normalizedTargetPath)
            : path.resolve(fileDir, normalizedTargetPath);

        const targetAsDir = resolvedTarget.replace(/[\\/]+$/, '');
        const existsExact =
            existsWithExactCase(resolvedTarget) ||
            (existsWithExactCase(targetAsDir) && fs.statSync(targetAsDir).isDirectory());

        if (existsExact && !targetPathOnly.includes('\\')) continue;

        const suggestion = findSuggestedTarget(resolvedTarget, targetPathOnly, rootDir);
        if (!suggestion || !suggestion.autoFixable) continue;

        const suffix = linkRaw.slice(targetPathOnly.length);
        const replacementRaw = suggestion.suggestedTarget + suffix;
        if (replacementRaw === linkRaw) continue;

        const result = replaceLinkInMarkdownOutsideCode(updatedContent, linkRaw, replacementRaw);
        if (result.changed) {
            updatedContent = result.content;
            fileModified = true;
            fixed.push({
                type: 'LINK_FIXED',
                file: relSource,
                from: linkRaw,
                to: replacementRaw
            });
        }
    }

    if (fileModified && updatedContent !== rawContent) {
        try {
            fs.writeFileSync(filePath, updatedContent, 'utf-8');
        } catch (_) {
            return [];
        }
    }

    return fixed;
}

/**
 * Sanitiza e padroniza a seção `## Links & Governança` / `## Links de Governança` do `PROJECT.md`:
 * 1. Remove linhas de links locais quebrados/inventados pela IA (ex: `/docs/api-spec`, `/projects/solaris4`)
 *    e placeholders fictícios (`[URL_DO_REPO]`, `[Link Interno]`, `https://github.com/org/...`),
 *    preservando 100% dos links reais do projeto (URLs reais e caminhos existentes).
 * 2. Garante que todos os contratos reais existentes no disco (`CURRENT_STATE.md`, `ARCHITECTURE.md`,
 *    `LESSONS_LEARNED.md`, `DECISIONS/`, `MEMORY/sessions/`) estejam listados na seção sem duplicação.
 */
function healProjectGovernanceLinks(projectDir, rootDir) {
    const changes = [];
    const projectMdPath = path.join(projectDir, 'PROJECT.md');
    if (!fs.existsSync(projectMdPath)) return changes;

    let rawContent;
    try {
        rawContent = fs.readFileSync(projectMdPath, 'utf-8');
    } catch (_) {
        return changes;
    }

    const relSource = normalizePath(path.relative(rootDir, projectMdPath));
    const eol = rawContent.includes('\r\n') ? '\r\n' : '\n';
    const contentNorm = rawContent.replace(/\r\n/g, '\n');

    const sectionHeaderRegex = /^##\s+(?:Links\s*(?:&|e|de)?\s*(?:Governan[cç]a|Documenta[cç][aã]o|Documentation|Governance)|Links)\s*$/im;
    const headerMatch = sectionHeaderRegex.exec(contentNorm);

    const FAKE_EXTERNAL_URL_RE = /^https?:\/\/(?:github\.com\/(?:org|your-org|example|seu-usuario|sua-org|user)\/|example\.com(?:\/|$)|your-repo|url[_-]?do[_-]?repo)/i;
    const PLACEHOLDER_LINE_RE = /\[(?:URL_DO_REPO|Link\s+Interno|Link|URL|TBD|A\s+definir|Inserir[^\]]*|Your[^\]]*)\](?!\()/i;

    const canonicalSpecs = [
        {
            exists: fs.existsSync(path.join(projectDir, 'CURRENT_STATE.md')),
            tokenRe: /CURRENT_STATE\.md/i,
            line: '- Estado Atual: [CURRENT_STATE.md](CURRENT_STATE.md)',
            label: 'CURRENT_STATE.md'
        },
        {
            exists: fs.existsSync(path.join(projectDir, 'ARCHITECTURE.md')),
            tokenRe: /ARCHITECTURE\.md/i,
            line: '- Arquitetura: [ARCHITECTURE.md](ARCHITECTURE.md)',
            label: 'ARCHITECTURE.md'
        },
        {
            exists: fs.existsSync(path.join(projectDir, 'LESSONS_LEARNED.md')),
            tokenRe: /LESSONS_LEARNED\.md/i,
            line: '- Lições Aprendidas: [LESSONS_LEARNED.md](LESSONS_LEARNED.md)',
            label: 'LESSONS_LEARNED.md'
        },
        {
            exists: fs.existsSync(path.join(projectDir, 'DECISIONS')),
            tokenRe: /DECISIONS\/?/i,
            line: '- Decisões Técnicas: `DECISIONS/`',
            label: 'DECISIONS/'
        },
        {
            exists: fs.existsSync(path.join(projectDir, 'MEMORY', 'sessions')),
            tokenRe: /MEMORY(?:\/sessions)?\/?/i,
            line: '- Memória de Sessões: `MEMORY/sessions/`',
            label: 'MEMORY/sessions/'
        },
        {
            exists: !fs.existsSync(path.join(projectDir, 'MEMORY', 'sessions')) && fs.existsSync(path.join(projectDir, 'MEMORY')),
            tokenRe: /MEMORY\/?/i,
            line: '- Memória de Sessões: `MEMORY/`',
            label: 'MEMORY/'
        }
    ];

    let updatedNorm = contentNorm;

    if (headerMatch) {
        const sectionStart = headerMatch.index;
        const bodyStart = sectionStart + headerMatch[0].length;
        const afterHeader = contentNorm.slice(bodyStart);
        const nextHeadingMatch = /\n##\s+/.exec(afterHeader);
        const sectionEnd = nextHeadingMatch ? bodyStart + nextHeadingMatch.index : contentNorm.length;

        const sectionBody = contentNorm.slice(bodyStart, sectionEnd);
        const bodyLines = sectionBody.split('\n');
        const keptLines = [];

        for (const line of bodyLines) {
            const isBullet = /^\s*[-*]\s+/.test(line);
            if (!isBullet) {
                keptLines.push(line);
                continue;
            }

            // 1. Verifica links Markdown [texto](destino) na linha
            const linkMatch = /\[([^\]]+)\]\(([^)]+)\)/.exec(line);
            if (linkMatch) {
                const target = linkMatch[2].trim();
                if (/^https?:\/\//i.test(target)) {
                    if (FAKE_EXTERNAL_URL_RE.test(target)) {
                        changes.push({
                            type: 'LINK_FIXED',
                            file: relSource,
                            from: target,
                            to: '(removido placeholder fictício)'
                        });
                        continue;
                    }
                    keptLines.push(line);
                    continue;
                }

                if (!target.startsWith('#') && !target.startsWith('mailto:') && !target.startsWith('file:///')) {
                    const targetPathOnly = target.split('#')[0].split('?')[0].trim();
                    const normalizedTargetPath = normalizePath(targetPathOnly);
                    const resolved = normalizedTargetPath.startsWith('/')
                        ? path.join(rootDir, normalizedTargetPath)
                        : path.resolve(projectDir, normalizedTargetPath);
                    const targetAsDir = resolved.replace(/[\\/]+$/, '');
                    const existsOnDisk = fs.existsSync(resolved) || fs.existsSync(targetAsDir);
                    if (!existsOnDisk) {
                        changes.push({
                            type: 'LINK_FIXED',
                            file: relSource,
                            from: target,
                            to: '(removido link quebrado de governança)'
                        });
                        continue;
                    }
                }
                keptLines.push(line);
                continue;
            }

            // 2. Verifica placeholders sem URL (ex: [URL_DO_REPO], [Link Interno])
            if (PLACEHOLDER_LINE_RE.test(line)) {
                changes.push({
                    type: 'LINK_FIXED',
                    file: relSource,
                    from: line.trim(),
                    to: '(removido placeholder inventado)'
                });
                continue;
            }

            keptLines.push(line);
        }

        // Remove linhas vazias extras no final da seção antes de injetar links oficiais faltantes
        while (keptLines.length > 0 && keptLines[keptLines.length - 1].trim() === '') {
            keptLines.pop();
        }

        const currentSectionText = keptLines.join('\n');
        for (const spec of canonicalSpecs) {
            if (!spec.exists) continue;
            if (!spec.tokenRe.test(currentSectionText)) {
                keptLines.push(spec.line);
                changes.push({
                    type: 'LINK_FIXED',
                    file: relSource,
                    from: '(ausente em Links & Governança)',
                    to: spec.label
                });
            }
        }

        const rebuiltBody = (keptLines.length > 0 && keptLines[0] === '' ? '' : '\n') + keptLines.join('\n');
        const rebuiltSection = '## Links & Governança' + rebuiltBody + (nextHeadingMatch ? '\n' : '\n');
        updatedNorm = contentNorm.slice(0, sectionStart) + rebuiltSection + contentNorm.slice(sectionEnd);
    } else {
        const missingCanonical = canonicalSpecs.filter(s => s.exists);
        if (missingCanonical.length > 0) {
            const block = '\n\n## Links & Governança\n' + missingCanonical.map(s => s.line).join('\n') + '\n';
            updatedNorm = contentNorm.trimEnd() + block;
            for (const spec of missingCanonical) {
                changes.push({
                    type: 'LINK_FIXED',
                    file: relSource,
                    from: '(seção Links & Governança ausente)',
                    to: spec.label
                });
            }
        }
    }

    if (changes.length > 0 && updatedNorm !== contentNorm) {
        try {
            const finalText = eol === '\r\n' ? updatedNorm.replace(/\n/g, '\r\n') : updatedNorm;
            fs.writeFileSync(projectMdPath, finalText, 'utf-8');
        } catch (_) {
            return [];
        }
    }

    return changes;
}

/**
 * Executa auto-cura leve para um evento do watcher (O(1) na raiz do projeto + apenas o arquivo alterado).
 */
function healProjectFileEvent(projectDir, changedFilePath, rootDir = path.resolve(__dirname, '..')) {
    if (!projectDir || !fs.existsSync(projectDir)) {
        return { renamed: [], fixedLinks: [], totalHealed: 0 };
    }

    const renamed = healProjectContractFilenames(projectDir, rootDir);
    let targetFile = changedFilePath;

    // Se o próprio arquivo alterado acabou de ser renomeado (ex: currentState.md -> CURRENT_STATE.md),
    // atualiza o ponteiro para o novo caminho canônico.
    if (renamed.length > 0 && targetFile) {
        const base = path.basename(targetFile);
        const match = renamed.find(r => r.from === base);
        if (match) {
            targetFile = path.join(projectDir, match.to);
        }
    }

    const canAutoEditTarget = targetFile && (
        !isExistingCodeRepositoryProject(projectDir) ||
        isGovernanceScopedMarkdown(targetFile, projectDir, rootDir)
    );
    const fixedLinks = canAutoEditTarget ? healMarkdownFileLinks(targetFile, rootDir) : [];

    // Se o arquivo alterado é uma ponte oficial ou um contrato foi renomeado, cura grafia de contratos nas pontes
    if (targetFile) {
        const relToProj = normalizePath(path.relative(projectDir, targetFile));
        const isBridgeEvent = PROJECT_BRIDGE_FILES.some(b => b.toLowerCase() === relToProj.toLowerCase());
        if (isBridgeEvent) {
            fixedLinks.push(...healSingleBridgeFilePaths(targetFile, projectDir, rootDir));
        } else if (renamed.length > 0) {
            fixedLinks.push(...healProjectBridgePaths(projectDir, rootDir));
        }
    } else if (renamed.length > 0) {
        fixedLinks.push(...healProjectBridgePaths(projectDir, rootDir));
    }

    // Se um arquivo contratual foi renomeado ou PROJECT.md foi editado, revalida links e seção de governança do PROJECT.md.
    const projectMd = path.join(projectDir, 'PROJECT.md');
    const isProjectMdEvent = targetFile && path.resolve(targetFile) === path.resolve(projectMd);
    if (renamed.length > 0 && fs.existsSync(projectMd) && !isProjectMdEvent) {
        fixedLinks.push(...healMarkdownFileLinks(projectMd, rootDir));
    }
    if (isProjectMdEvent || renamed.length > 0) {
        fixedLinks.push(...healProjectGovernanceLinks(projectDir, rootDir));
    }

    return {
        renamed,
        fixedLinks,
        totalHealed: renamed.length + fixedLinks.length
    };
}

function safeRealpath(p) {
    try {
        return fs.realpathSync(p);
    } catch (_) {
        return path.resolve(p);
    }
}

function isSameDir(dirA, dirB) {
    const a = safeRealpath(dirA).replace(/[\\/]+$/, '');
    const b = safeRealpath(dirB).replace(/[\\/]+$/, '');
    return process.platform === 'win32' ? a.toLowerCase() === b.toLowerCase() : a === b;
}

/**
 * Corrige cirurgicamente apenas erros determinísticos de grafia/capitalização dos 4 contratos
 * canônicos (`PROJECT.md`, `CURRENT_STATE.md`, `ARCHITECTURE.md`, `LESSONS_LEARNED.md`) e barras
 * invertidas dentro de referências inline (`...`) de um arquivo de ponte oficial, preservando
 * blocos de código cercados (```...```) e qualquer regra customizada do desenvolvedor.
 */
function healSingleBridgeFilePaths(bridgeFilePath, projectDir, rootDir = path.resolve(__dirname, '..')) {
    const fixed = [];
    if (!bridgeFilePath || !fs.existsSync(bridgeFilePath)) return fixed;

    let rawContent;
    try {
        rawContent = fs.readFileSync(bridgeFilePath, 'utf-8');
    } catch (_) {
        return fixed;
    }

    const relSource = normalizePath(path.relative(rootDir, bridgeFilePath));
    const fencedParts = rawContent.split(/(```[\s\S]*?```)/g);
    let fileChanged = false;

    for (let i = 0; i < fencedParts.length; i += 2) {
        fencedParts[i] = fencedParts[i].replace(/`([^`\r\n]+)`/g, (fullMatch, spanRaw) => {
            const trimmed = spanRaw.trim();
            if (!/^[A-Za-z0-9_.\-\/\\]+\.md$/i.test(trimmed)) {
                return fullMatch;
            }

            const normSpan = normalizePath(trimmed);
            const slashIdx = normSpan.lastIndexOf('/');
            const dirPrefix = slashIdx >= 0 ? normSpan.slice(0, slashIdx + 1) : '';
            const baseName = slashIdx >= 0 ? normSpan.slice(slashIdx + 1) : normSpan;

            const canonical = CANONICAL_MAP.get(normalizeIdentifier(baseName));
            if (!canonical) return fullMatch;

            const hadBackslash = trimmed.includes('\\');
            if (baseName === canonical && !hadBackslash) {
                return fullMatch;
            }

            // Verifica se o diretório referenciado resolve para `projectDir` (relativo ao projeto ou ao Hub)
            const candidateDirs = [
                path.resolve(projectDir, dirPrefix || '.'),
                path.resolve(rootDir, dirPrefix || '.')
            ];
            const pointsToProjectRoot = candidateDirs.some(d => isSameDir(d, projectDir));
            if (!pointsToProjectRoot) return fullMatch;

            const canonicalOnDisk = path.join(projectDir, canonical);
            if (!existsWithExactCase(canonicalOnDisk)) return fullMatch;

            const replacementSpan = dirPrefix + canonical;
            if (replacementSpan === spanRaw) return fullMatch;

            fileChanged = true;
            fixed.push({
                type: 'BRIDGE_PATH_FIXED',
                file: relSource,
                from: spanRaw,
                to: replacementSpan
            });
            return '`' + replacementSpan + '`';
        });
    }

    if (fileChanged) {
        const updated = fencedParts.join('');
        if (updated !== rawContent) {
            try {
                fs.writeFileSync(bridgeFilePath, updated, 'utf-8');
            } catch (_) {
                return [];
            }
        }
    }

    return fixed;
}

/**
 * Executa auto-cura cirúrgica de grafia de contratos em todas as pontes existentes do projeto.
 */
function healProjectBridgePaths(projectDir, rootDir = path.resolve(__dirname, '..')) {
    const fixed = [];
    if (!projectDir || !fs.existsSync(projectDir)) return fixed;

    for (const rel of PROJECT_BRIDGE_FILES) {
        const full = path.join(projectDir, rel);
        if (fs.existsSync(full)) {
            fixed.push(...healSingleBridgeFilePaths(full, projectDir, rootDir));
        }
    }
    return fixed;
}

/**
 * Executa auto-cura completa em um único projeto (`projects/<nome>`).
 */
function healProject(projectDir, rootDir = path.resolve(__dirname, '..')) {
    if (!projectDir || !fs.existsSync(projectDir)) {
        return { renamed: [], fixedLinks: [], totalHealed: 0 };
    }

    const renamed = healProjectContractFilenames(projectDir, rootDir);
    const mdFiles = collectMarkdownFiles(projectDir, new Set(), { rootDir, projectRoot: projectDir });
    const isCodeRepo = isExistingCodeRepositoryProject(projectDir);
    const fixedLinks = [];

    for (const mdFile of mdFiles) {
        // Em repositórios de código existentes (vinculados ou clonados), nunca edita `.md` pré-existentes fora da governança
        if (isCodeRepo && !isGovernanceScopedMarkdown(mdFile, projectDir, rootDir)) {
            continue;
        }
        fixedLinks.push(...healMarkdownFileLinks(mdFile, rootDir));
    }
    fixedLinks.push(...healProjectBridgePaths(projectDir, rootDir));
    fixedLinks.push(...healProjectGovernanceLinks(projectDir, rootDir));

    return {
        renamed,
        fixedLinks,
        totalHealed: renamed.length + fixedLinks.length
    };
}

/**
 * Executa auto-cura em todos os projetos ativos em `projects/*`.
 */
function healAllProjects(rootDir = path.resolve(__dirname, '..')) {
    const projectsDir = path.join(rootDir, 'projects');
    const summary = { renamed: [], fixedLinks: [], totalHealed: 0 };
    if (!fs.existsSync(projectsDir)) return summary;

    let entries = [];
    try {
        entries = fs.readdirSync(projectsDir, { withFileTypes: true });
    } catch (_) {
        return summary;
    }

    for (const entry of entries) {
        if (entry.name.startsWith('.')) continue;
        const projDir = path.join(projectsDir, entry.name);
        let isDir = entry.isDirectory();
        if (!isDir && entry.isSymbolicLink()) {
            try {
                isDir = fs.statSync(projDir).isDirectory();
            } catch (_) {
                isDir = false;
            }
        }
        if (!isDir) continue;

        const res = healProject(projDir, rootDir);
        summary.renamed.push(...res.renamed);
        summary.fixedLinks.push(...res.fixedLinks);
        summary.totalHealed += res.totalHealed;
    }

    return summary;
}

module.exports = {
    CANONICAL_CONTRACT_FILES,
    normalizeIdentifier,
    existsWithExactCase,
    findSuggestedTarget,
    replaceLinkInMarkdownOutsideCode,
    healProjectContractFilenames,
    healMarkdownFileLinks,
    healSingleBridgeFilePaths,
    healProjectBridgePaths,
    healProjectGovernanceLinks,
    healProjectFileEvent,
    healProject,
    healAllProjects
};
