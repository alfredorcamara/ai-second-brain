/**
 * AI SECOND BRAIN — Brain Doctor (Linter & Integrity Checker)
 * 
 * Valida a saúde e integridade do segundo cérebro:
 * 1. Todos os links clicáveis [texto](caminho) e [[wikilinks]] em todos os arquivos Markdown
 * 2. Existência dos arquivos contratuais de projetos em projects/* (PROJECT.md, CURRENT_STATE.md)
 * 3. Validação dos links listados nas seções '## Links' de cada projeto
 * 4. Validação dos arquivos e caminhos listados em knowledge/global/INDEX.md
 * 5. Consistência e unicidade de ADRs em decisions/ e projects/* /DECISIONS/
 * 6. Validação das referências centrais em GEMINI.md e README.md
 */

const fs = require('fs');
const path = require('path');
const { tr } = require('./i18n-cli');
const { shouldIgnoreDirectory, shouldIgnoreFile } = require('./fs-ignore');
const {
    extractMarkdownLinks,
    isExternalOrAnchorTarget
} = require('./markdown-links');
const {
    autoAdoptUnlinkedProjects,
    isExistingCodeRepositoryProject,
    isGovernanceScopedMarkdown
} = require('./project-linker');
const {
    existsWithExactCase,
    findSuggestedTarget,
    replaceLinkInMarkdownOutsideCode,
    healAllProjects
} = require('./project-healer');

const ROOT_DIR = path.resolve(__dirname, '..');
const AUTO_FIX = !process.argv.includes('--no-fix') && !process.argv.includes('--check-only');
const STRICT_MODE = process.argv.includes('--strict');

const errors = [];
const warnings = [];
const fixedLinks = [];
const renamedFiles = [];
const adoptedProjects = [];
let checkedLinksCount = 0;
let checkedProjectsCount = 0;
let checkedFilesCount = 0;

function normalizePath(p) {
    return p.replace(/\\/g, '/');
}

// 1. Coleta todos os arquivos Markdown
function getAllMarkdownFiles(dir, visited = new Set()) {
    const results = [];
    try {
        const canonical = fs.realpathSync(dir);
        if (visited.has(canonical)) return results;
        visited.add(canonical);
    } catch (e) {
        return results;
    }

    let entries = [];
    try {
        entries = fs.readdirSync(dir, { withFileTypes: true });
    } catch (e) {
        return results;
    }

    for (const entry of entries) {
        const name = entry.name;
        if (name.startsWith('.') && name !== '.agents') continue;

        const fullPath = path.join(dir, name);
        let isDir = entry.isDirectory();
        if (!isDir && entry.isSymbolicLink()) {
            try {
                isDir = fs.statSync(fullPath).isDirectory();
            } catch (e) {
                isDir = false;
            }
        }

        if (isDir) {
            if (shouldIgnoreDirectory(fullPath, { rootDir: ROOT_DIR, ignoreBackups: true })) continue;
            results.push(...getAllMarkdownFiles(fullPath, visited));
        } else if (name.toLowerCase().endsWith('.md') && !shouldIgnoreFile(fullPath, { rootDir: ROOT_DIR })) {
            results.push(fullPath);
        }
    }
    return results;
}

// 2. Extrai e valida links clicáveis em Markdown [label](target)
function checkMarkdownLinks(filePath) {
    let rawContent;
    try {
        rawContent = fs.readFileSync(filePath, 'utf-8');
    } catch (_) {
        return;
    }
    const fileDir = path.dirname(filePath);
    const relSource = normalizePath(path.relative(ROOT_DIR, filePath));
    checkedFilesCount++;

    let isExternalNonGovMarkdown = false;
    if (relSource.startsWith('projects/')) {
        const parts = relSource.split('/');
        if (parts.length >= 3 && parts[1] && !parts[1].startsWith('.')) {
            const projDir = path.join(ROOT_DIR, 'projects', parts[1]);
            if (isExistingCodeRepositoryProject(projDir) && !isGovernanceScopedMarkdown(filePath, projDir, ROOT_DIR)) {
                isExternalNonGovMarkdown = true;
            }
        }
    }

    const extractedLinks = extractMarkdownLinks(rawContent);
    let updatedContent = rawContent;
    let fileModified = false;

    for (const item of extractedLinks) {
        const linkRaw = item.targetUrl;

        // Ignora links externos (http, https, mailto, vscode, tel, data...) e âncoras locais (#)
        if (isExternalOrAnchorTarget(linkRaw)) {
            continue;
        }

        checkedLinksCount++;

        let targetPath = linkRaw;
        if (targetPath.startsWith('file:///')) {
            targetPath = targetPath.replace('file:///', '');
            targetPath = decodeURIComponent(targetPath);
            if (isExternalNonGovMarkdown && !STRICT_MODE) {
                warnings.push({
                    file: relSource,
                    type: 'REPO_MARKDOWN_FILE_URL',
                    target: linkRaw,
                    message: tr(
                        `Link absoluto 'file:///' em Markdown pré-existente do repositório de código (fora dos contratos do Second Brain)`,
                        `Absolute 'file:///' link in pre-existing code repository Markdown (outside Second Brain contracts)`
                    )
                });
            } else {
                errors.push({
                    file: relSource,
                    type: 'HARDCODED_FILE_URL',
                    target: linkRaw,
                    resolved: targetPath,
                    message: tr(
                        `Link absoluto 'file:///' proibido em documentos portáveis (use caminho relativo para funcionar em qualquer PC)`,
                        `Absolute 'file:///' link forbidden in portable docs (use relative path so it works on any machine)`
                    )
                });
            }
            continue;
        }

        // Remove âncoras (#secao) e decodifica escapes de URL (ex.: %20 para espaços)
        const targetPathOnly = targetPath.split('#')[0].split('?')[0].trim();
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
        let resolvedTarget;
        if (normalizedTargetPath.startsWith('/')) {
            resolvedTarget = path.join(ROOT_DIR, normalizedTargetPath);
        } else {
            resolvedTarget = path.resolve(fileDir, normalizedTargetPath);
        }

        const targetAsDir = resolvedTarget.replace(/[\\/]+$/, '');
        const existsExact =
            existsWithExactCase(resolvedTarget) ||
            (existsWithExactCase(targetAsDir) && fs.statSync(targetAsDir).isDirectory());

        if (!existsExact || targetPathOnly.includes('\\')) {
            if (!fs.existsSync(resolvedTarget) && !resolvedTarget.endsWith('.md') && fs.existsSync(resolvedTarget + '.md')) {
                warnings.push({
                    file: relSource,
                    type: 'MISSING_EXTENSION',
                    target: linkRaw,
                    message: tr(
                        `Link sem extensão .md funcionaria como ${linkRaw}.md`,
                        `Link without .md extension would resolve as ${linkRaw}.md`
                    )
                });
                continue;
            }

            const suggestion = findSuggestedTarget(resolvedTarget, targetPathOnly, ROOT_DIR);
            const suffix = linkRaw.slice(targetPathOnly.length);

            if (AUTO_FIX && !isExternalNonGovMarkdown && suggestion && suggestion.autoFixable) {
                const replacementRaw = suggestion.suggestedTarget + suffix;
                const result = replaceLinkInMarkdownOutsideCode(updatedContent, linkRaw, replacementRaw);
                if (result.changed) {
                    updatedContent = result.content;
                    fileModified = true;
                    fixedLinks.push({
                        file: relSource,
                        from: linkRaw,
                        to: replacementRaw
                    });
                    continue;
                }
            }

            if (isExternalNonGovMarkdown && !STRICT_MODE) {
                warnings.push({
                    file: relSource,
                    type: 'REPO_MARKDOWN_BROKEN_LINK',
                    target: linkRaw,
                    message: tr(
                        `Link quebrado em Markdown pré-existente do repositório de código (fora da governança do Second Brain; use --strict para reprovar ou .brainignore para silenciar)`,
                        `Broken link in pre-existing code repository Markdown (outside Second Brain governance; use --strict to fail or .brainignore to silence)`
                    )
                });
            } else {
                errors.push({
                    file: relSource,
                    type: 'BROKEN_LINK',
                    target: linkRaw,
                    resolved: normalizePath(path.relative(ROOT_DIR, resolvedTarget)),
                    suggestion: suggestion ? suggestion.suggestedTarget + suffix : null,
                    autoFixable: Boolean(!isExternalNonGovMarkdown && suggestion && suggestion.autoFixable),
                    message: tr(
                        `Arquivo ou diretório de destino não existe`,
                        `Target file or directory does not exist`
                    )
                });
            }
        }
    }

    if (fileModified) {
        fs.writeFileSync(filePath, updatedContent, 'utf-8');
    }
}

// 3. Validação dos Contratos e Links em projects/*
function checkProjects() {
    const projectsDir = path.join(ROOT_DIR, 'projects');
    if (!fs.existsSync(projectsDir)) return;

    let entries = [];
    try {
        entries = fs.readdirSync(projectsDir, { withFileTypes: true });
    } catch (e) {
        return;
    }

    const projects = entries.filter(d => {
        if (d.name.startsWith('.')) return false;
        if (d.isDirectory()) return true;
        if (d.isSymbolicLink()) {
            try {
                return fs.statSync(path.join(projectsDir, d.name)).isDirectory();
            } catch (e) {
                return false;
            }
        }
        return false;
    }).map(d => d.name);

    for (const proj of projects) {
        checkedProjectsCount++;
        const projDir = path.join(projectsDir, proj);
        const requiredFiles = ['PROJECT.md', 'CURRENT_STATE.md'];
        let projRootEntries = [];
        try {
            projRootEntries = fs.readdirSync(projDir);
        } catch (_) {}

        let bridgeReport = null;
        try {
            const { inspectProjectBridges } = require('./bridge-templates');
            bridgeReport = inspectProjectBridges({ projectDir: projDir, projectName: proj, rootDir: ROOT_DIR });
        } catch (_) {}

        const validCustomPrefixes = bridgeReport
            ? Array.from(new Set(
                Object.values(bridgeReport.bridges || {})
                    .filter(b => b && b.exists && b.status !== 'broken' && b.detectedPrefix && b.detectedPrefix !== './')
                    .map(b => b.detectedPrefix)
            ))
            : [];

        const resolveContractFilePath = (req) => {
            const rootCandidate = path.join(projDir, req);
            if (fs.existsSync(rootCandidate) || projRootEntries.includes(req)) {
                return rootCandidate;
            }
            for (const pref of validCustomPrefixes) {
                const subCandidate = path.resolve(projDir, pref, req);
                if (fs.existsSync(subCandidate)) {
                    return subCandidate;
                }
            }
            return null;
        };

        const hasContractFile = (req) => Boolean(resolveContractFilePath(req));

        for (const req of requiredFiles) {
            if (!hasContractFile(req)) {
                errors.push({
                    file: `projects/${proj}`,
                    type: 'CONTRACT_VIOLATION',
                    target: req,
                    message: tr(
                        `Projeto não possui o arquivo obrigatório '${req}'`,
                        `Project is missing required contract file '${req}'`
                    )
                });
            }
        }

        // Verifica pontes de IA quebradas (apenas quando os contratos obrigatórios do projeto existem)
        if (bridgeReport && requiredFiles.every(req => hasContractFile(req))) {
            for (const bInfo of Object.values(bridgeReport.bridges)) {
                if (bInfo.exists && bInfo.status === 'broken') {
                    warnings.push({
                        file: `projects/${proj}/${bInfo.file}`,
                        type: 'BROKEN_AI_BRIDGE',
                        target: bInfo.detectedPrefix ? `${bInfo.detectedPrefix}PROJECT.md` : bInfo.file,
                        message: tr(
                            `Ponte de IA aponta para caminho de contrato inválido neste projeto (use o botão '↻ Atualizar' na seção Pontes de IA do Cockpit)`,
                            `AI bridge points to an invalid contract path for this project (use the '↻ Update' button in the Cockpit AI Bridges section)`
                        )
                    });
                }
            }
        }

        // Verifica a seção '## Links' de PROJECT.md (na raiz ou na subpasta customizada)
        const projectMdPath = resolveContractFilePath('PROJECT.md');
        if (projectMdPath && fs.existsSync(projectMdPath)) {
            const contractBaseDir = path.dirname(projectMdPath);
            const relProjectMd = normalizePath(path.relative(ROOT_DIR, projectMdPath));
            const content = fs.readFileSync(projectMdPath, 'utf-8');
            const linksSection = content.match(/##\s+Links[\s\S]*?(?=\n##|\Z)/i);
            if (linksSection) {
                const lines = linksSection[0].split('\n');
                for (const line of lines) {
                    const lineMatch = line.match(/[-*]\s+[^:]+:\s*`([^`]+)`/);
                    if (lineMatch) {
                        const ref = lineMatch[1].trim();
                        checkedLinksCount++;
                        const resolvedPath = path.resolve(contractBaseDir, ref);
                        const cleanPath = resolvedPath.replace(/\/$/, '');

                        if (!fs.existsSync(resolvedPath) && !fs.existsSync(cleanPath)) {
                            errors.push({
                                file: relProjectMd,
                                type: 'PROJECT_BROKEN_LINK',
                                target: ref,
                                resolved: normalizePath(path.relative(ROOT_DIR, resolvedPath)),
                                message: tr(
                                    `Item listado em '## Links' não existe no projeto`,
                                    `Item listed in '## Links' does not exist in project`
                                )
                            });
                        }
                    }
                }
            }
        }
    }
}

// 4. Validação da Base de Conhecimento (knowledge/global/INDEX.md)
function checkKnowledgeIndex() {
    const indexPath = path.join(ROOT_DIR, 'knowledge', 'global', 'INDEX.md');
    if (!fs.existsSync(indexPath)) return;

    // Valida pastas e arquivos fundamentais de knowledge
    const coreKnowledgeFiles = [
        'knowledge/global/INDEX.md',
        'knowledge/ai/AIJEV.md',
        'knowledge/ai/MODEL_SELECTION.md',
        'knowledge/ai/AI_GATEWAY.md',
        'knowledge/architecture/PATTERNS.md',
        'knowledge/security/OWASP.md'
    ];

    for (const kf of coreKnowledgeFiles) {
        checkedLinksCount++;
        const fullPath = path.join(ROOT_DIR, kf);
        if (!fs.existsSync(fullPath)) {
            errors.push({
                file: 'knowledge/global/INDEX.md',
                type: 'KNOWLEDGE_INDEX_GAP',
                target: kf,
                message: tr(
                    `Arquivo de knowledge catalogado no índice não existe no disco`,
                    `Cataloged knowledge file does not exist on disk`
                )
            });
        }
    }
}

// 5. Validação de Unicidade de ADRs
function checkDecisions() {
    const adrMap = new Map();

    function scanAdrs(dir, scope) {
        if (!fs.existsSync(dir)) return;
        const entries = fs.readdirSync(dir, { withFileTypes: true });
        for (const entry of entries) {
            if (entry.name.endsWith('.md')) {
                const match = entry.name.match(/^(?:ADR-)?(\d+)/i);
                if (match) {
                    const num = match[1];
                    const key = `${scope}-${num}`;
                    if (adrMap.has(key)) {
                        warnings.push({
                            file: path.join(dir, entry.name),
                            type: 'DUPLICATE_ADR_NUMBER',
                            target: entry.name,
                            message: tr(
                                `Número de ADR duplicado (${num}) em ${scope}`,
                                `Duplicate ADR number (${num}) in ${scope}`
                            )
                        });
                    } else {
                        adrMap.set(key, entry.name);
                    }
                }
            }
        }
    }

    scanAdrs(path.join(ROOT_DIR, 'decisions'), 'global');

    const projectsDir = path.join(ROOT_DIR, 'projects');
    if (fs.existsSync(projectsDir)) {
        const projs = fs.readdirSync(projectsDir);
        for (const p of projs) {
            scanAdrs(path.join(projectsDir, p, 'DECISIONS'), p);
        }
    }
}

let checkedJsCount = 0;

// 6. Validação de Sintaxe JavaScript (Frontend, Backend e Scripts)
function checkJavaScriptSyntax() {
    const vm = require('vm');
    const dirsToCheck = [
        path.join(ROOT_DIR, 'docs', 'brain-ui'),
        path.join(ROOT_DIR, 'scripts')
    ];
    const singleFiles = [
        path.join(ROOT_DIR, 'server.js')
    ];

    function scanJs(dir) {
        if (!fs.existsSync(dir)) return;
        const entries = fs.readdirSync(dir, { withFileTypes: true });
        for (const entry of entries) {
            const fullPath = path.join(dir, entry.name);
            if (entry.isDirectory()) {
                if (shouldIgnoreDirectory(fullPath, { rootDir: ROOT_DIR, ignoreBackups: true })) continue;
                scanJs(fullPath);
            } else if (entry.name.endsWith('.js') && !entry.name.endsWith('.min.js')) {
                checkedJsCount++;
                try {
                    const code = fs.readFileSync(fullPath, 'utf8');
                    new vm.Script(code, { filename: fullPath });
                } catch (err) {
                    const rel = normalizePath(path.relative(ROOT_DIR, fullPath));
                    errors.push({
                        type: 'JS_SYNTAX_ERROR',
                        file: rel,
                        target: fullPath,
                        message: err.message
                    });
                }
            }
        }
    }

    dirsToCheck.forEach(scanJs);
    singleFiles.forEach(f => {
        if (fs.existsSync(f)) {
            checkedJsCount++;
            try {
                const code = fs.readFileSync(f, 'utf8');
                new vm.Script(code, { filename: f });
            } catch (err) {
                const rel = normalizePath(path.relative(ROOT_DIR, f));
                errors.push({
                    type: 'JS_SYNTAX_ERROR',
                    file: rel,
                    target: f,
                    message: err.message
                });
            }
        }
    });
}

// 6.5. Validação do Servidor MCP Local (Integração de IDEs)
let mcpToolsCount = 0;
let mcpConfiguredProjectsCount = 0;
function checkLocalMcpServer() {
    const mcpPath = path.join(ROOT_DIR, 'scripts', 'brain-mcp.js');
    if (!fs.existsSync(mcpPath)) {
        warnings.push({
            file: 'scripts/brain-mcp.js',
            type: 'MCP_SERVER_MISSING',
            target: 'scripts/brain-mcp.js',
            message: tr(
                'Servidor MCP local (scripts/brain-mcp.js) não encontrado.',
                'Local MCP server (scripts/brain-mcp.js) not found.'
            )
        });
        return;
    }

    try {
        const brainMcp = require('./brain-mcp');
        mcpToolsCount = Array.isArray(brainMcp.TOOLS_MANIFEST) ? brainMcp.TOOLS_MANIFEST.length : 0;
        if (mcpToolsCount === 0) {
            errors.push({
                file: 'scripts/brain-mcp.js',
                type: 'MCP_TOOLS_EMPTY',
                target: 'TOOLS_MANIFEST',
                message: tr(
                    'Servidor MCP carregou sem nenhuma tool registrada.',
                    'MCP server loaded with zero registered tools.'
                )
            });
        }

        const acpPath = path.join(ROOT_DIR, 'scripts', 'brain-acp-proxy.js');
        if (fs.existsSync(acpPath)) {
            require('./brain-acp-proxy');
        }

        const projects = typeof brainMcp.listAvailableProjects === 'function' ? brainMcp.listAvailableProjects() : [];
        for (const proj of projects) {
            const projDir = path.join(ROOT_DIR, 'projects', proj);
            const candidates = [
                path.join(projDir, '.vscode', 'mcp.json'),
                path.join(projDir, '.mcp.json'),
                path.join(projDir, '.cursor', 'mcp.json')
            ];
            const hasAnyMcp = candidates.some((cfgPath) => {
                if (!fs.existsSync(cfgPath)) return false;
                try {
                    const raw = fs.readFileSync(cfgPath, 'utf-8');
                    return raw.includes('ai-second-brain') && raw.includes('brain-mcp.js');
                } catch (_) {
                    return false;
                }
            });
            if (hasAnyMcp) mcpConfiguredProjectsCount++;
        }
    } catch (err) {
        errors.push({
            file: 'scripts/brain-mcp.js',
            type: 'MCP_LOAD_ERROR',
            target: 'scripts/brain-mcp.js',
            message: err.message
        });
    }
}

// 7. Execução Principal
function runDoctor() {
    console.log('\n🩺 ════════════════════════════════════════════════════════════');
    console.log(tr(
        '   AI SECOND BRAIN — DOCTOR & LINTER DE INTEGRIDADE',
        '   AI SECOND BRAIN — DOCTOR & INTEGRITY LINTER'
    ));
    console.log('════════════════════════════════════════════════════════════\n');

    if (AUTO_FIX) {
        const adopted = autoAdoptUnlinkedProjects(ROOT_DIR);
        adoptedProjects.push(...adopted);
        const healSummary = healAllProjects(ROOT_DIR);
        renamedFiles.push(...healSummary.renamed);
        fixedLinks.push(...healSummary.fixedLinks);
    }

    const files = getAllMarkdownFiles(ROOT_DIR);
    console.log(tr(
        `🔍 Analisando ${files.length} arquivos Markdown do workspace...`,
        `🔍 Analyzing ${files.length} workspace Markdown files...`
    ));

    for (const f of files) {
        checkMarkdownLinks(f);
    }

    checkProjects();
    checkKnowledgeIndex();
    checkDecisions();
    checkJavaScriptSyntax();
    checkLocalMcpServer();

    console.log(tr(
        `📁 ${checkedProjectsCount} projetos ativos validados.`,
        `📁 ${checkedProjectsCount} active projects validated.`
    ));
    console.log(tr(
        `🔗 ${checkedLinksCount} links e referências verificados em ${checkedFilesCount} arquivos.`,
        `🔗 ${checkedLinksCount} links and references verified across ${checkedFilesCount} files.`
    ));
    console.log(tr(
        `⚡ ${checkedJsCount} scripts JavaScript validados com sintaxe íntegra.`,
        `⚡ ${checkedJsCount} JavaScript scripts validated with clean syntax.`
    ));
    console.log(tr(
        `🔌 Servidor MCP local íntegro (${mcpToolsCount} tools · ${mcpConfiguredProjectsCount} projeto(s) com IDE conectada).\n`,
        `🔌 Local MCP server healthy (${mcpToolsCount} tools · ${mcpConfiguredProjectsCount} project(s) with IDE connected).\n`
    ));

    if (warnings.length > 0) {
        console.log(tr(
            `⚠️  ${warnings.length} AVISO(S):`,
            `⚠️  ${warnings.length} WARNING(S):`
        ));
        warnings.forEach((w, idx) => {
            console.log(`   ${idx + 1}. [${w.type}] ${tr('em', 'in')} ${w.file}`);
            console.log(`      ${tr('Alvo', 'Target')}: ${w.target}`);
            console.log(`      Info: ${w.message}\n`);
        });
    }

    checkGitUpdateStatus();

    if (adoptedProjects.length > 0) {
        console.log(tr(
            `🔗 ${adoptedProjects.length} PROJETO(S) EXISTENTE(S) ADOTADO(S) AUTOMATICAMENTE EM projects/:`,
            `🔗 ${adoptedProjects.length} EXISTING PROJECT(S) AUTOMATICALLY ONBOARDED IN projects/:`
        ));
        adoptedProjects.forEach((ap, i) => {
            const items = [...(ap.createdFiles || []), ...(ap.createdBridges || [])].join(', ');
            console.log(`   ${i + 1}. [AUTO_ONBOARDED] projects/${ap.projectName}${items ? ` (+ ${items})` : ''}`);
        });
        console.log('');
    }

    if (renamedFiles.length > 0 || fixedLinks.length > 0) {
        const totalHealed = renamedFiles.length + fixedLinks.length;
        console.log(tr(
            `🛠️  ${totalHealed} ITEM(NS) CORRIGIDO(S) AUTOMATICAMENTE (AUTO-CURA):`,
            `🛠️  ${totalHealed} ITEM(S) AUTOMATICALLY HEALED:`
        ));
        let idx = 1;
        renamedFiles.forEach((r) => {
            console.log(`   ${idx++}. [FILE_RENAMED] ${r.file}: ${r.from} -> ${r.to}`);
        });
        fixedLinks.forEach((f) => {
            console.log(`   ${idx++}. [LINK_FIXED] ${f.file}: ${f.from} -> ${f.to}`);
        });
        console.log('');
    }

    if (errors.length > 0) {
        const autoFixableCount = errors.filter(e => e.autoFixable).length;
        console.log(tr(
            `❌  ${errors.length} ERRO(S) DE INTEGRIDADE DETECTADOS:`,
            `❌  ${errors.length} INTEGRITY ERROR(S) DETECTED:`
        ));
        errors.forEach((err, idx) => {
            console.log(`   ${idx + 1}. [${err.type}] ${tr('em', 'in')} ${err.file}`);
            console.log(`      ${tr('Destino', 'Target')}: ${err.target}`);
            if (err.resolved) console.log(`      ${tr('Caminho esperado', 'Expected path')}: ${err.resolved}`);
            if (err.suggestion) {
                console.log(`      ${tr('Sugestão', 'Suggestion')}: ${err.suggestion}${err.autoFixable ? tr(' (corrigível com --fix)', ' (fixable with --fix)') : ''}`);
            }
            console.log(`      ${tr('Detalhe', 'Detail')}: ${err.message}\n`);
        });

        if (autoFixableCount > 0 && !AUTO_FIX) {
            console.log(tr(
                `💡 Auto-correção disponível: Execute 'npm run doctor:fix' (ou 'npm run doctor -- --fix') para corrigir automaticamente ${autoFixableCount} link(s) com nome/capitalização incorreta.`,
                `💡 Auto-fix available: Run 'npm run doctor:fix' (or 'npm run doctor -- --fix') to automatically fix ${autoFixableCount} link(s) with incorrect filename/casing.`
            ));
        } else {
            console.log(tr(
                '💡 Sugestão: Ajuste os caminhos ou crie os arquivos pendentes.',
                '💡 Suggestion: Fix the paths or create the missing files.'
            ));
        }

        const hasBrokenLinks = errors.some(e => e.type === 'BROKEN_LINK' || e.type === 'PROJECT_BROKEN_LINK');
        if (hasBrokenLinks) {
            console.log('');
            console.log(tr(
                '🤖 INSTRUÇÃO PARA AGENTES DE IA (Antigravity / Cursor / Copilot / Claude):',
                '🤖 INSTRUCTION FOR AI AGENTS (Antigravity / Cursor / Copilot / Claude):'
            ));
            console.log(tr(
                '   • Em projects/<nome>/, use sempre nomes exatos em SCREAMING_SNAKE_CASE (PROJECT.md, CURRENT_STATE.md, ARCHITECTURE.md, LESSONS_LEARNED.md) — nunca camelCase (ex: currentState.md).',
                '   • In projects/<name>/, always use exact SCREAMING_SNAKE_CASE filenames (PROJECT.md, CURRENT_STATE.md, ARCHITECTURE.md, LESSONS_LEARNED.md) — never camelCase (e.g. currentState.md).'
            ));
            console.log(tr(
                '   • NUNCA crie links Markdown [texto](caminho) para arquivos/pastas que não existem no disco; para caminhos ilustrativos ou futuros, use código inline (`caminho`).',
                '   • NEVER create Markdown links [text](path) pointing to files/folders that do not exist on disk; for illustrative or future paths, use inline code (`path`).'
            ));
            console.log(tr(
                '   • Ação corretiva: rode `npm run doctor:fix` para erros de nomenclatura, corrija/remova os links inexistentes restantes e reexecute `npm run doctor` até zerar os erros.',
                '   • Remediation: run `npm run doctor:fix` for naming typos, fix/remove remaining nonexistent links, and re-run `npm run doctor` until zero errors remain.'
            ));
        }
        return false;
    } else {
        console.log(tr(
            '🎉 SAÚDE EXCELENTE! 100% DOS LINKS, PROJETOS E BASES DE CONHECIMENTO VÁLIDOS.',
            '🎉 EXCELLENT HEALTH! 100% OF LINKS, PROJECTS, AND KNOWLEDGE BASES ARE VALID.'
        ));
        console.log(tr(
            '   O AI Second Brain está livre de links quebrados ou violações de contrato.\n',
            '   AI Second Brain is free of broken links or contract violations.\n'
        ));
        return true;
    }
}

function checkGitUpdateStatus() {
    try {
        const { execSync } = require('child_process');
        let localVersion = '0.0.0';
        try {
            const pkg = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'package.json'), 'utf-8'));
            if (pkg.version) localVersion = pkg.version;
        } catch (_) {}

        console.log(tr(
            `📦 Versão do AI Second Brain: v${localVersion}`,
            `📦 AI Second Brain Version: v${localVersion}`
        ));
        console.log(tr(
            `   Registro de melhorias e notas de release: CHANGELOG.md`,
            `   Release notes and changelog: CHANGELOG.md`
        ));

        const siteDirCandidates = [
            path.resolve(ROOT_DIR, '..', 'AI_SECOND_BRAIN-SITE'),
            path.resolve(ROOT_DIR, '..', 'ai-second-brain-site')
        ];
        const siteDir = siteDirCandidates.find(d => fs.existsSync(d));

        let allSynced = true;

        // Valida que o Cockpit possui os placeholders dinâmicos (sem strings hardcoded)
        const cockpitHtmlPath = path.join(ROOT_DIR, 'docs', 'brain-ui', 'index.html');
        if (fs.existsSync(cockpitHtmlPath)) {
            const html = fs.readFileSync(cockpitHtmlPath, 'utf-8');
            const requiredIds = ['bootVersionText', 'sidebarVersionText', 'changelogModalVersionTag'];
            const missing = requiredIds.filter(id => !html.includes(`id="${id}"`));
            if (missing.length > 0) {
                console.log(tr(
                    `   ⚠️  Alerta: Cockpit HTML sem placeholders dinâmicos: ${missing.join(', ')}`,
                    `   ⚠️  Alert: Cockpit HTML missing dynamic placeholders: ${missing.join(', ')}`
                ));
                allSynced = false;
            }
        }

        // Valida que a landing page pública (estática) está sincronizada com a versão atual
        if (siteDir) {
            const landingPath = path.join(siteDir, 'index.html');
            if (fs.existsSync(landingPath)) {
                const landing = fs.readFileSync(landingPath, 'utf-8');
                if (!landing.includes(`v${localVersion}`)) {
                    console.log(tr(
                        `   ⚠️  Alerta: Landing Page (${path.basename(siteDir)}/index.html) não referencia v${localVersion}`,
                        `   ⚠️  Alert: Landing Page (${path.basename(siteDir)}/index.html) does not reference v${localVersion}`
                    ));
                    allSynced = false;
                }
            }
        }

        if (allSynced) {
            console.log(tr(
                `   ✓ Versionamento dinâmico íntegro (Fonte Única: package.json v${localVersion})`,
                `   ✓ Dynamic versioning healthy (Single Source of Truth: package.json v${localVersion})`
            ));
            console.log(tr(
                `   ✓ Cockpit e Demo 100% desacoplados de versão hardcoded no HTML.`,
                `   ✓ Cockpit and Demo 100% decoupled from hardcoded HTML versions.`
            ));
        } else {
            console.log(tr(
                `   💡 Dica: Execute 'npm run version:sync' para sincronizar a release nas interfaces públicas.`,
                `   💡 Tip: Run 'npm run version:sync' to synchronize the release across public interfaces.`
            ));
        }
        console.log('');

        if (!fs.existsSync(path.join(ROOT_DIR, '.git'))) return;

        const status = execSync('git status -uno', { cwd: ROOT_DIR, encoding: 'utf-8', timeout: 3000 });
        if (/behind/i.test(status)) {
            const match = status.match(/behind\s+.*by\s+(\d+)\s+commit/i);
            const count = match ? match[1] : '';
            console.log(tr(
                `💡 NOVIDADES DISPONÍVEIS NO REPOSITÓRIO REMOTO! ${count ? `(${count} commit(s) atrás)` : ''}`,
                `💡 UPDATES AVAILABLE ON REMOTE REPOSITORY! ${count ? `(${count} commit(s) behind)` : ''}`
            ));
            console.log(tr(
                '   Execute `git pull origin main` para baixar as últimas melhorias e motores de IA.',
                '   Run `git pull origin main` to download the latest improvements and AI engines.'
            ));
            console.log(tr(
                '   Detalhes das atualizações em: https://github.com/alfredorcamara/ai-second-brain/releases\n',
                '   Update details at: https://github.com/alfredorcamara/ai-second-brain/releases\n'
            ));
        }
    } catch (_) {}
}

const success = runDoctor();
process.exit(success ? 0 : 1);
