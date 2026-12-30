'use strict';
/**
 * AI SECOND BRAIN — Unified Brownfield Project Linker & Auto-Onboarding Engine (SSOT)
 *
 * Fonte Única da Verdade (Zero Código Clonado) para vincular e inicializar projetos existentes:
 * 1. Tela do Cockpit (`POST /api/projects/link` em `server.js`) -> chama `linkExternalProject()`
 * 2. CLI (`npm run project:link` em `scripts/link-project.js`) -> chama `linkExternalProject()`
 * 3. Auto-Onboarding (`autoAdoptUnlinkedProjects()`) -> quando o dev copia ou faz `git clone`
 *    direto em `projects/<nome>/` (sem `isSymbolicLink()`), detecta automaticamente e executa
 *    EXATAMENTE a mesma função `bootstrapExistingProject()` usada pela tela de vinculação!
 *
 * Qualquer evolução futura na estrutura inicial de projetos vinculados feita em
 * `bootstrapExistingProject()` reflete automaticamente nos 3 fluxos.
 */

const fs = require('fs');
const path = require('path');
const i18nCli = require('./i18n-cli');
const usageLedger = require('./usage-ledger');
const bridgeTemplates = require('./bridge-templates');

const GOVERNANCE_ROOT_FILES = new Set([
    'project.md',
    'current_state.md',
    'architecture.md',
    'lessons_learned.md',
    'glossary.md',
    'claude.md',
    'gemini.md',
    'agents.md',
    '.cursorrules',
    '.windsurfrules',
    '.clinerules'
]);

const GOVERNANCE_SUBFOLDERS = new Set([
    'DECISIONS',
    'MEMORY',
    'RESEARCH',
    'SPECS',
    'AI',
    'DATABASE',
    'API',
    'TESTS'
]);

const CODE_REPO_MARKERS = new Set([
    '.git',
    '.svn',
    '.hg',
    'packages.config',
    'nuget.config',
    'package.json',
    'pnpm-workspace.yaml',
    'tsconfig.json',
    'pyproject.toml',
    'requirements.txt',
    'pipfile',
    'setup.py',
    'pom.xml',
    'build.gradle',
    'build.gradle.kts',
    'settings.gradle',
    'settings.gradle.kts',
    'cargo.toml',
    'go.mod',
    'composer.json',
    'gemfile',
    'mix.exs',
    'pubspec.yaml',
    'cmakelists.txt',
    'makefile',
    'dockerfile',
    'src',
    'app',
    'packages',
    'assets',
    'projectsettings'
]);

const CODE_FILE_EXT_RE = /\.(?:sln|slnx|csproj|fsproj|vbproj|vcxproj|uproject|dpr|pas|cs|fs|vb|js|mjs|cjs|ts|tsx|jsx|py|ipynb|java|kt|scala|go|rs|php|rb|cpp|cc|c|h|hpp|swift|m|dart|lua|gd|sql|ps1|sh|r|cob|cbl|abap)$/i;

function normalizePath(p) {
    return String(p || '').replace(/\\/g, '/');
}

function sanitizeProjectName(rawName) {
    return String(rawName || '').trim().replace(/[^a-zA-Z0-9_\-]/g, '-');
}

function getTodayFormatted() {
    try {
        if (usageLedger && typeof usageLedger.formatDateKeyInTz === 'function') {
            return usageLedger.formatDateKeyInTz(new Date());
        }
    } catch (_) {}
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

function isSymbolicLinkDir(dirPath) {
    if (!dirPath) return false;
    try {
        return fs.lstatSync(dirPath).isSymbolicLink();
    } catch (_) {
        return false;
    }
}

/**
 * Verifica se há uma operação ativa do Git em andamento (`git clone`, `git checkout`, `git merge`),
 * prevenindo escrita de contratos no meio de um checkout.
 */
function hasActiveGitOperation(projectDir) {
    const gitEntry = path.join(projectDir, '.git');
    try {
        if (!fs.existsSync(gitEntry)) return false;
        const st = fs.lstatSync(gitEntry);
        if (!st.isDirectory()) return false; // worktree/submodule gitfile

        const lockFiles = ['index.lock', 'HEAD.lock', 'shallow.lock', 'config.lock', 'MERGE_HEAD.lock'];
        for (const lf of lockFiles) {
            if (fs.existsSync(path.join(gitEntry, lf))) {
                return true;
            }
        }
        // Durante os primeiros milissegundos de `git clone`, `.git/` pode existir antes do `HEAD` ser gravado
        if (!fs.existsSync(path.join(gitEntry, 'HEAD'))) {
            return true;
        }
    } catch (_) {
        return false;
    }
    return false;
}

/**
 * Detecta deterministicamente se `projectDir` é um repositório de código existente
 * (seja vinculado via symlink/junção, seja clonado/copiado direto em `projects/<nome>/`).
 */
function isExistingCodeRepositoryProject(projectDir) {
    if (!projectDir) return false;
    if (isSymbolicLinkDir(projectDir)) return true;

    let entries = [];
    try {
        entries = fs.readdirSync(projectDir);
    } catch (_) {
        return false;
    }

    for (const entry of entries) {
        const low = entry.toLowerCase();
        if (CODE_REPO_MARKERS.has(low) || CODE_FILE_EXT_RE.test(low)) {
            return true;
        }
    }
    return false;
}

/**
 * Verifica se um arquivo Markdown dentro de `projectDir` pertence ao escopo de governança do AI Second Brain
 * (contratos canônicos, pontes de IA, pastas canônicas ou prefixo customizado das pontes).
 */
function isGovernanceScopedMarkdown(filePath, projectDir, rootDir) {
    if (!filePath || !projectDir) return true;
    const rel = normalizePath(path.relative(projectDir, filePath));
    if (!rel || rel.startsWith('..')) return true;

    const parts = rel.split('/');
    const first = parts[0] || '';
    const lowRel = rel.toLowerCase();

    if (parts.length === 1) {
        return GOVERNANCE_ROOT_FILES.has(first.toLowerCase());
    }

    if (lowRel === '.github/copilot-instructions.md') {
        return true;
    }

    if (GOVERNANCE_SUBFOLDERS.has(first.toUpperCase())) {
        return true;
    }

    // Respeita prefixo customizado de governança (ex.: `docs/second-brain/`) se configurado em ponte ativa
    try {
        const projName = path.basename(projectDir);
        const report = bridgeTemplates.inspectProjectBridges({ projectDir, projectName: projName, rootDir });
        for (const b of Object.values(report.bridges || {})) {
            if (b && b.exists && b.detectedPrefix && b.detectedPrefix !== './') {
                const cleanPrefix = normalizePath(b.detectedPrefix).replace(/^\.\/+/, '').replace(/\/+$/, '');
                if (cleanPrefix && (rel.startsWith(cleanPrefix + '/') || lowRel.startsWith(cleanPrefix.toLowerCase() + '/'))) {
                    return true;
                }
            }
        }
    } catch (_) {}

    return false;
}

/**
 * Verifica se o projeto já possui contratos válidos em subpasta customizada apontada por alguma ponte
 * (evitando criar um segundo `PROJECT.md` na raiz caso o dev use `docs/second-brain/PROJECT.md`).
 */
function hasValidCustomSubfolderContracts(projectDir, projectName, rootDir) {
    try {
        const report = bridgeTemplates.inspectProjectBridges({ projectDir, projectName, rootDir });
        return Object.values(report.bridges || {}).some(
            b => b && b.exists && (b.status === 'up_to_date' || (b.status === 'outdated' && b.reason !== 'custom_unmanaged_bridge'))
        );
    } catch (_) {
        return false;
    }
}

/**
 * FONTE ÚNICA DA VERDADE (SSOT):
 * Inicializa todos os contratos, diretórios de governança e pontes de IA para um projeto existente
 * (vinculado via tela do Cockpit, via CLI `project:link` ou auto-adotado ao ser colado/clonado em `projects/<nome>/`).
 *
 * 100% Idempotente e Não-Destrutivo: NUNCA sobrescreve arquivos que o projeto já possua.
 */
function bootstrapExistingProject({ projectDir, projectName, rootDir, originPath, tools } = {}) {
    const resolvedRoot = rootDir ? path.resolve(rootDir) : path.resolve(__dirname, '..');
    const resolvedProjDir = path.resolve(projectDir);
    const safeName = projectName || path.basename(resolvedProjDir);
    const displayOrigin = originPath ? path.resolve(originPath) : resolvedProjDir;
    const today = getTodayFormatted();
    const tr = i18nCli.tr;

    const createdDirs = [];
    const createdFiles = [];
    let renamedContracts = [];

    // 1. Normaliza eventuais contratos pré-existentes com capitalização divergente (ex: currentState.md -> CURRENT_STATE.md)
    try {
        const healer = require('./project-healer');
        renamedContracts = healer.healProjectContractFilenames(resolvedProjDir, resolvedRoot) || [];
    } catch (_) {}

    // 2. Garante diretórios canônicos de governança (`DECISIONS/` e `MEMORY/sessions/`)
    const decisionsDir = path.join(resolvedProjDir, 'DECISIONS');
    if (!fs.existsSync(decisionsDir)) {
        fs.mkdirSync(decisionsDir, { recursive: true });
        createdDirs.push('DECISIONS/');
    }

    const sessionsDir = path.join(resolvedProjDir, 'MEMORY', 'sessions');
    if (!fs.existsSync(sessionsDir)) {
        fs.mkdirSync(sessionsDir, { recursive: true });
        createdDirs.push('MEMORY/sessions/');
    }

    // 3. Garante os 4 contratos canônicos (apenas os ausentes; nunca sobrescreve existentes)
    const projectMdPath = path.join(resolvedProjDir, 'PROJECT.md');
    const currentStateMdPath = path.join(resolvedProjDir, 'CURRENT_STATE.md');
    const archMdPath = path.join(resolvedProjDir, 'ARCHITECTURE.md');
    const lessonsMdPath = path.join(resolvedProjDir, 'LESSONS_LEARNED.md');

    if (!fs.existsSync(currentStateMdPath)) {
        const starterCurrentStateMd = tr(`# ${safeName} — Estado Atual

> Última atualização: ${today}

## Status: 🟢 Ativo / Vinculado ao AI Second Brain
- Repositório conectado e pronto para desenvolvimento governado com IA.

## Próximos Passos
1. Documentar a stack real e restrições críticas em \`PROJECT.md\` e \`ARCHITECTURE.md\`.
2. Registrar decisões arquiteturais consolidadas em \`DECISIONS/\`.
`, `# ${safeName} — Current State

> Last updated: ${today}

## Status: 🟢 Active / Linked to AI Second Brain
- Repository connected and ready for governed AI development.

## Next Steps
1. Document the real tech stack and critical constraints in \`PROJECT.md\` and \`ARCHITECTURE.md\`.
2. Record consolidated architectural decisions in \`DECISIONS/\`.
`);
        fs.writeFileSync(currentStateMdPath, starterCurrentStateMd, 'utf-8');
        createdFiles.push('CURRENT_STATE.md');
    }

    if (!fs.existsSync(archMdPath)) {
        const starterArchMd = tr(`# ${safeName} — Arquitetura da Solução

> Visão arquitetural, componentes e padrões técnicos deste repositório existente.

## 1. Visão Geral dos Componentes
Documente aqui os módulos, camadas, integrações e banco de dados reais do projeto (Zero Fabricação).

## 2. Diretrizes de Evolução
- Respeitar os padrões já consolidados neste repositório antes de propor refatorações estruturais.
- Se o projeto utilizar IA: aplicar o AI Decision Gate (\`.agents/rules/01-ai-decision.md\`).
`, `# ${safeName} — Solution Architecture

> Architectural overview, components, and technical patterns of this existing repository.

## 1. Component Overview
Document the real modules, layers, integrations, and database of this project here (Zero Fabrication).

## 2. Evolution Guidelines
- Respect the patterns already consolidated in this repository before proposing structural refactorings.
- If the project uses AI: apply the AI Decision Gate (\`.agents/rules/01-ai-decision.md\`).
`);
        fs.writeFileSync(archMdPath, starterArchMd, 'utf-8');
        createdFiles.push('ARCHITECTURE.md');
    }

    if (!fs.existsSync(lessonsMdPath)) {
        const starterLessonsMd = tr(`# ${safeName} — Lições Aprendidas

> Erros, armadilhas técnicas e aprendizados específicos deste projeto.
> Qualquer agente de IA ou desenvolvedor deve consultar este arquivo antes de alterar código neste repositório.

## Histórico de Lições Aprendidas
<!-- Registre novos aprendizados seguindo o formato: -->
<!-- ### YYYY-MM-DD — Título do Aprendizado -->
<!-- - Contexto: O que motivou o problema -->
<!-- - Causa Raiz: Motivo técnico da falha -->
<!-- - O que NÃO fazer: Padrão a evitar -->
<!-- - Padrão Correto: Solução validada e obrigatória -->
`, `# ${safeName} — Lessons Learned

> Errors, technical pitfalls, and learnings specific to this project.
> Any AI agent or developer must consult this file before modifying code in this repository.

## Lessons Learned History
<!-- Record new learnings following this format: -->
<!-- ### YYYY-MM-DD — Learning Title -->
<!-- - Context: What triggered the issue -->
<!-- - Root Cause: Technical reason for the failure -->
<!-- - What NOT to do: Anti-pattern to avoid -->
<!-- - Validated Pattern: Mandatory verified solution -->
`);
        fs.writeFileSync(lessonsMdPath, starterLessonsMd, 'utf-8');
        createdFiles.push('LESSONS_LEARNED.md');
    }

    if (!fs.existsSync(projectMdPath)) {
        const starterProjectMd = tr(`# ${safeName}

## Visão Geral
Projeto existente conectado e governado pelo AI Second Brain.

## Informações Gerais
- **Tipo**: Brownfield / Repositório Existente
- **Localização Original**: \`${displayOrigin}\`
- **Status**: 🟢 Ativo / Vinculado
- **Data de Vinculação**: ${today}

## Links & Governança
- Estado Atual: [CURRENT_STATE.md](CURRENT_STATE.md)
- Arquitetura: [ARCHITECTURE.md](ARCHITECTURE.md)
- Lições Aprendidas: [LESSONS_LEARNED.md](LESSONS_LEARNED.md)
- Decisões Técnicas: \`DECISIONS/\`
- Memória de Sessões: \`MEMORY/sessions/\`
`, `# ${safeName}

## Overview
Existing project connected and governed by AI Second Brain.

## General Information
- **Type**: Brownfield / Existing Repository
- **Original Location**: \`${displayOrigin}\`
- **Status**: 🟢 Active / Linked
- **Linked Date**: ${today}

## Links & Governance
- Current State: [CURRENT_STATE.md](CURRENT_STATE.md)
- Architecture: [ARCHITECTURE.md](ARCHITECTURE.md)
- Lessons Learned: [LESSONS_LEARNED.md](LESSONS_LEARNED.md)
- Technical Decisions: \`DECISIONS/\`
- Session Memory: \`MEMORY/sessions/\`
`);
        fs.writeFileSync(projectMdPath, starterProjectMd, 'utf-8');
        createdFiles.push('PROJECT.md');
    }

    // 4. Garante a(s) Ponte(s) de IA com `pathPrefix: './'` e `overwrite: false` (funciona no Hub e Standalone)
    let bridgeResult = { created: [], skipped: [], preservedCustom: [] };
    try {
        bridgeResult = bridgeTemplates.writeBridges({
            projectDir: resolvedProjDir,
            projectName: safeName,
            rootDir: resolvedRoot,
            pathPrefix: './',
            tools,
            overwrite: false
        });
    } catch (_) {}

    return {
        projectName: safeName,
        projectDir: resolvedProjDir,
        originPath: displayOrigin,
        renamedContracts,
        createdDirs,
        createdFiles,
        createdBridges: bridgeResult.created || [],
        skippedBridges: bridgeResult.skipped || []
    };
}

/**
 * Vincula um diretório externo via Junção NTFS (Windows) ou Symlink (Linux/macOS)
 * e executa `bootstrapExistingProject()` — usado tanto pelo Cockpit Web quanto pelo CLI `project:link`.
 */
function linkExternalProject({ name, targetPath, rootDir, tools } = {}) {
    const resolvedRoot = rootDir ? path.resolve(rootDir) : path.resolve(__dirname, '..');
    const tr = i18nCli.tr;
    const rawName = String(name || '').trim();
    const cleanedTarget = String(targetPath || '').trim().replace(/^["']|["']$/g, '');

    if (!rawName || !cleanedTarget) {
        return {
            ok: false,
            statusCode: 400,
            code: 'MISSING_PARAMS',
            error: tr(
                'Nome e caminho da pasta são obrigatórios.',
                'Project name and folder path are required.'
            )
        };
    }

    const targetAbsolutePath = path.resolve(cleanedTarget);
    let targetIsDir = false;
    try {
        targetIsDir = fs.existsSync(targetAbsolutePath) && fs.statSync(targetAbsolutePath).isDirectory();
    } catch (_) {
        targetIsDir = false;
    }

    if (!targetIsDir) {
        return {
            ok: false,
            statusCode: 400,
            code: 'INVALID_TARGET_DIR',
            targetAbsolutePath,
            error: tr(
                'O caminho de origem não existe ou não é uma pasta válida.',
                'Target directory does not exist on disk or is not a valid folder.'
            )
        };
    }

    const safeName = sanitizeProjectName(rawName);
    if (!safeName) {
        return {
            ok: false,
            statusCode: 400,
            code: 'INVALID_NAME',
            error: tr('Nome de projeto inválido.', 'Invalid project name.')
        };
    }

    const projectsDir = path.join(resolvedRoot, 'projects');
    fs.mkdirSync(projectsDir, { recursive: true });
    const destLinkPath = path.join(projectsDir, safeName);

    let alreadyExists = false;
    try {
        alreadyExists = fs.existsSync(destLinkPath) || Boolean(fs.lstatSync(destLinkPath));
    } catch (_) {
        alreadyExists = false;
    }

    if (alreadyExists) {
        return {
            ok: false,
            statusCode: 409,
            code: 'ALREADY_EXISTS',
            safeName,
            destLinkPath,
            error: tr(
                `Já existe um projeto ou vínculo com o nome '${safeName}'.`,
                `A project or link named '${safeName}' already exists.`
            )
        };
    }

    try {
        const isWindows = process.platform === 'win32';
        fs.symlinkSync(targetAbsolutePath, destLinkPath, isWindows ? 'junction' : 'dir');
    } catch (err) {
        return {
            ok: false,
            statusCode: 500,
            code: 'SYMLINK_FAILED',
            safeName,
            destLinkPath,
            targetAbsolutePath,
            error: err.message
        };
    }

    const bootstrap = bootstrapExistingProject({
        projectDir: destLinkPath,
        projectName: safeName,
        rootDir: resolvedRoot,
        originPath: targetAbsolutePath,
        tools
    });

    return {
        ok: true,
        statusCode: 201,
        safeName,
        destLinkPath,
        targetAbsolutePath,
        bootstrap
    };
}

/**
 * Inspeciona `projects/*` e adota automaticamente qualquer projeto existente que o desenvolvedor
 * tenha copiado, movido ou clonado diretamente dentro de `projects/<nome>/` (sem `isSymbolicLink()`),
 * executando EXATAMENTE o mesmo `bootstrapExistingProject()` da tela de vinculação.
 *
 * Travas de segurança:
 * 1. Ignora junções/symlinks (`isSymbolicLink() === true`) e pastas ocultas (`.trash`, `.archive`).
 * 2. Ignora pastas vazias.
 * 3. Aguarda caso exista lock ativo do Git (`.git/index.lock`, etc.) durante um `git clone`.
 * 4. Só atua em projetos ainda não adotados (ausência de `PROJECT.md` ou `CURRENT_STATE.md`, e sem
 *    contratos válidos em subpasta customizada como `docs/second-brain/`), jamais recriando pontes
 *    removidas intencionalmente pelo desenvolvedor (`🗑️ Limpar Todas`).
 */
function autoAdoptUnlinkedProjects(rootDir = path.resolve(__dirname, '..')) {
    const resolvedRoot = path.resolve(rootDir);
    const projectsDir = path.join(resolvedRoot, 'projects');
    const adopted = [];

    if (!fs.existsSync(projectsDir)) return adopted;

    let entries = [];
    try {
        entries = fs.readdirSync(projectsDir, { withFileTypes: true });
    } catch (_) {
        return adopted;
    }

    for (const entry of entries) {
        const name = entry.name;
        if (!name || name.startsWith('.')) continue;

        const projDir = path.join(projectsDir, name);
        let lstat;
        try {
            lstat = fs.lstatSync(projDir);
        } catch (_) {
            continue;
        }

        // Apenas diretórios físicos diretos (sem symlink/junção)
        if (lstat.isSymbolicLink() || !lstat.isDirectory()) {
            continue;
        }

        // Trava 1: Não interferir em `git clone` / `git checkout` ativo
        if (hasActiveGitOperation(projDir)) {
            continue;
        }

        // Trava 2: Não adotar pasta vazia (ignora arquivos de sistema como .DS_Store / Thumbs.db)
        let childEntries = [];
        try {
            childEntries = fs.readdirSync(projDir).filter((item) => {
                const low = item.toLowerCase();
                return low !== '.ds_store' && low !== 'thumbs.db' && !item.includes('.__heal_');
            });
        } catch (_) {
            continue;
        }
        if (childEntries.length === 0) {
            continue;
        }

        // Trava 3: Normaliza primeiro eventuais nomes errados (ex: currentState.md -> CURRENT_STATE.md)
        let preRenamed = [];
        try {
            const healer = require('./project-healer');
            preRenamed = healer.healProjectContractFilenames(projDir, resolvedRoot) || [];
        } catch (_) {}

        const hasProjectMd = fs.existsSync(path.join(projDir, 'PROJECT.md'));
        const hasCurrentStateMd = fs.existsSync(path.join(projDir, 'CURRENT_STATE.md'));

        // Se ambos os contratos obrigatórios já existem (ou existem em subpasta customizada apontada por ponte), já foi adotado!
        if ((hasProjectMd && hasCurrentStateMd) || hasValidCustomSubfolderContracts(projDir, name, resolvedRoot)) {
            continue;
        }

        const bootstrap = bootstrapExistingProject({
            projectDir: projDir,
            projectName: name,
            rootDir: resolvedRoot,
            originPath: projDir
        });

        if (preRenamed.length > 0) {
            bootstrap.renamedContracts = [...preRenamed, ...(bootstrap.renamedContracts || [])];
        }

        adopted.push(bootstrap);
    }

    return adopted;
}

module.exports = {
    sanitizeProjectName,
    isSymbolicLinkDir,
    hasActiveGitOperation,
    isExistingCodeRepositoryProject,
    isGovernanceScopedMarkdown,
    bootstrapExistingProject,
    linkExternalProject,
    autoAdoptUnlinkedProjects
};
