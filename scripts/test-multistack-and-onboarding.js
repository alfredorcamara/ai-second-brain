#!/usr/bin/env node
'use strict';
/**
 * AI SECOND BRAIN — Automated Test Suite: Multi-Stack Ignore Filter, CommonMark Link Parser
 * & Unified Brownfield Auto-Onboarding (SSOT)
 *
 * Zero dependencies. Runs entirely in isolated temporary directories.
 */

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const fsIgnore = require('./fs-ignore');
const mdLinks = require('./markdown-links');
const projectLinker = require('./project-linker');
const healer = require('./project-healer');
const { scanVault } = require('./scan-vault');
const governanceAdvanced = require('./governance-advanced');
const bridgeTemplates = require('./bridge-templates');
const brainMcp = require('./brain-mcp');

function writeFile(baseDir, relPath, content) {
    const full = path.join(baseDir, relPath);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content, 'utf-8');
    return full;
}

function seedMinimalBrainHub(tmpRoot) {
    writeFile(tmpRoot, 'package.json', JSON.stringify({ name: 'ai-second-brain', version: '1.7.8' }, null, 2));
    writeFile(tmpRoot, 'knowledge/global/INDEX.md', '# Index\n');
    writeFile(tmpRoot, 'knowledge/ai/AIJEV.md', '# AIJev\n');
    writeFile(tmpRoot, 'knowledge/ai/MODEL_SELECTION.md', '# Model Selection\n');
    writeFile(tmpRoot, 'knowledge/ai/AI_GATEWAY.md', '# AI Gateway\n');
    writeFile(tmpRoot, 'knowledge/architecture/PATTERNS.md', '# Patterns\n');
    writeFile(tmpRoot, 'knowledge/security/OWASP.md', '# OWASP\n');
    writeFile(tmpRoot, 'projects/README.md', '# Projects\n');
}

function testCommonMarkLinkParser() {
    // 1. Não atravessa quebras de linha e ignora texto em prosa entre parênteses (Caso Erro #26 System.Data.SqlClient)
    const sampleErr26 = [
        '# System.Data.SqlClient',
        'Array example: [item1, item2',
        'See details (Announcement: System.Data.SqlClient package is now deprecated)',
        '[Deprecated](Announcement: System.Data.SqlClient package is now deprecated)',
        ''
    ].join('\n');
    const parsed26 = mdLinks.extractMarkdownLinks(sampleErr26);
    assert.strictEqual(parsed26.length, 0, 'Não deve fabricar links multilinhas ou destinos em prosa com espaços');

    // 2. Diferencia `[Nao tocar](./currentState.md)` (código inline) de [`ARCHITECTURE.md`](./architecture.md "Visão Geral")
    const mixedMd = [
        '- Exemplo intocável: `[Nao tocar](./currentState.md)`',
        '- Link real com code label e título: [`ARCHITECTURE.md`](./architecture.md "Visão Geral")',
        '- Link com parênteses balanceados: [Guia v2](./docs/arquitetura-(v2).md#fluxo)',
        '- Link com angle brackets: [Com Espaços](<./docs/meu guia (1).md> "Guia")',
        '- Link externo IDE: [Abrir](vscode://file/C:/app/main.cs)',
        '```md',
        '- [Dentro de Fence](./nao-tocar.md)',
        '```'
    ].join('\n');

    const links = mdLinks.extractMarkdownLinks(mixedMd);
    assert.strictEqual(links.length, 4, 'Deve extrair apenas os 4 links reais fora de código');
    assert.strictEqual(links[0].targetUrl, './architecture.md');
    assert.strictEqual(links[0].titlePart, ' "Visão Geral"');
    assert.strictEqual(links[1].targetUrl, './docs/arquitetura-(v2).md#fluxo');
    assert.strictEqual(links[2].targetUrl, './docs/meu guia (1).md');
    assert.strictEqual(mdLinks.isExternalOrAnchorTarget(links[3].targetUrl), true, 'vscode:// deve ser reconhecido como URI externa');

    // 3. Substituição cirúrgica preservando título opcional, angle brackets, código inline intacto e badges aninhados
    const rep1 = mdLinks.replaceMarkdownLinkTargetOutsideCode(mixedMd, './architecture.md', './ARCHITECTURE.md');
    assert.strictEqual(rep1.changed, true);
    assert(rep1.content.includes('[`ARCHITECTURE.md`](./ARCHITECTURE.md "Visão Geral")'), 'Deve preservar rótulo em crases e título CommonMark');
    assert(rep1.content.includes('`[Nao tocar](./currentState.md)`'), 'Code span inline deve permanecer intocado');

    // 4. Badge clicável aninhado `[![Badge](./badge.svg)](./doc.md)` extrai e substitui ambos sem colisão de colunas
    const badgeLine = '[![Status](./old-badge.svg)](./old-doc.md)';
    const badgeLinks = mdLinks.extractMarkdownLinks(badgeLine);
    assert.strictEqual(badgeLinks.length, 2, 'Deve extrair tanto a imagem do badge quanto o link externo');
    assert.strictEqual(badgeLinks[0].targetUrl, './old-badge.svg');
    assert.strictEqual(badgeLinks[1].targetUrl, './old-doc.md');
    const badgeRepA = mdLinks.replaceMarkdownLinkTargetOutsideCode(badgeLine, './old-badge.svg', './NEW-BADGE.svg');
    const badgeRepB = mdLinks.replaceMarkdownLinkTargetOutsideCode(badgeRepA.content, './old-doc.md', './NEW-DOC.md');
    assert.strictEqual(badgeRepB.content, '[![Status](./NEW-BADGE.svg)](./NEW-DOC.md)');
}

function testMultiStackIgnoreAndNuGetVsMonorepo() {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'asb-multistack-'));
    try {
        seedMinimalBrainHub(tmpRoot);

        // A. Cenário Real Coca-Cola (`AppConsoles` — .NET Framework packages.config, com e sem .nupkg, e em subpasta)
        const appDir = path.join(tmpRoot, 'projects', 'AppConsoles');
        writeFile(appDir, 'AppConsoles.sln', 'Microsoft Visual Studio Solution File\n');
        writeFile(appDir, 'packages.config', '<packages><package id="RestSharp" version="112.1.0" /></packages>\n');
        // Com .nupkg
        writeFile(appDir, 'packages/Microsoft.Identity.Client.4.76.0/Microsoft.Identity.Client.4.76.0.nupkg', 'PK');
        writeFile(appDir, 'packages/Microsoft.Identity.Client.4.76.0/README.md', '[Policy](./supportPolicy.md) [Issues](../../issues)\n');
        // Sem .nupkg (comitado do TFS apenas com lib/ e README.md)
        writeFile(appDir, 'packages/RestSharp.112.1.0/lib/net48/RestSharp.dll', 'MZ');
        writeFile(appDir, 'packages/RestSharp.112.1.0/README.md', '[Contributing](CONTRIBUTING.md)\n');
        // PACKAGE.md com System.Data.SqlClient
        writeFile(appDir, 'packages/System.Data.SqlClient.4.9.0/PACKAGE.md', '[Security](./SECURITY.md)\n');
        // Em subpasta de Solution (1 nível abaixo)
        writeFile(appDir, 'WorkerSubSolution/packages/Newtonsoft.Json.13.0.3/lib/net45/Newtonsoft.Json.dll', 'MZ');
        writeFile(appDir, 'WorkerSubSolution/packages/Newtonsoft.Json.13.0.3/README.md', '[Broken](./missing.md)\n');
        // Pacote NuGet MSBuild-only (apenas pasta `build/` sem `.nupkg` e sem `lib/`, ex.: xunit.runner.visualstudio)
        writeFile(appDir, 'packages/xunit.runner.visualstudio.2.5.0/build/net462/xunit.props', '<Project />\n');
        writeFile(appDir, 'packages/xunit.runner.visualstudio.2.5.0/README.md', '[Broken](./missing.md)\n');
        // Layout hierárquico NuGet V3 (.NET Core / .NET 8 com RestorePackagesPath/NUGET_PACKAGES=./packages)
        writeFile(appDir, 'Net8Service/packages/microsoft.identity.client/4.76.0/lib/net8.0/Microsoft.Identity.Client.dll', 'MZ');
        writeFile(appDir, 'Net8Service/packages/microsoft.identity.client/4.76.0/README.md', '[Broken](./supportPolicy.md)\n');
        // Python PEP 582 (__pypackages__) e Bazel (bazel-out)
        writeFile(appDir, '__pypackages__/3.11/lib/requests/README.md', '[Broken](./missing.md)\n');
        writeFile(appDir, 'bazel-out/external/abseil/README.md', '[Broken](./missing.md)\n');

        // B. Monorepo Moderno (`packages/web-ui` com package.json + `lib/`, `packages/Core.Api` com .csproj + `src/`)
        const monoDir = path.join(tmpRoot, 'projects', 'ModernMonorepo');
        projectLinker.bootstrapExistingProject({ projectDir: monoDir, projectName: 'ModernMonorepo', rootDir: tmpRoot });
        writeFile(monoDir, 'package.json', '{"name":"monorepo","private":true}\n');
        writeFile(monoDir, 'packages/web-ui/package.json', '{"name":"@acme/web-ui"}\n');
        writeFile(monoDir, 'packages/web-ui/lib/index.js', 'export const x = 1;\n');
        writeFile(monoDir, 'packages/web-ui/README.md', '# Web UI Autoral\n');
        writeFile(monoDir, 'packages/Core.Api.1.0.0/Core.Api.csproj', '<Project Sdk="Microsoft.NET.Sdk.Web" />\n');
        writeFile(monoDir, 'packages/Core.Api.1.0.0/src/Program.cs', 'class Program {}\n');
        writeFile(monoDir, 'packages/Core.Api.1.0.0/README.md', '# Core API Autoral\n');

        // C. Demais Stacks: Python venv vs env/ autoral, Java/Rust target/, PHP vendor/, iOS Pods/, Elixir deps/, Unity Library/ vs C# Library/
        writeFile(monoDir, 'venv/lib/site-packages/pkg/README.md', '[Broken](./missing.md)\n');
        writeFile(monoDir, '.venv/README.md', '[Broken](./missing.md)\n');
        writeFile(monoDir, 'py-service/env/pyvenv.cfg', 'home = /usr/bin\n');
        writeFile(monoDir, 'py-service/env/README.md', '[Broken](./missing.md)\n');
        writeFile(monoDir, 'config/env/README.md', '# Variáveis de Ambiente Autorais\n'); // NÃO é virtualenv!
        writeFile(monoDir, 'target/doc/README.md', '[Broken](./missing.md)\n');
        writeFile(monoDir, 'vendor/laravel/README.md', '[Broken](./missing.md)\n');
        writeFile(monoDir, 'Pods/Alamofire/README.md', '[Broken](./missing.md)\n');
        writeFile(monoDir, 'elixir-app/mix.exs', 'defmodule App.MixProject do end\n');
        writeFile(monoDir, 'elixir-app/deps/phoenix/README.md', '[Broken](./missing.md)\n');
        writeFile(monoDir, 'unity-game/Assets/scene.unity', '');
        writeFile(monoDir, 'unity-game/ProjectSettings/ProjectVersion.txt', 'm_EditorVersion: 2022.3');
        writeFile(monoDir, 'unity-game/Library/PackageCache/com.unity.ugui/README.md', '[Broken](./missing.md)\n');
        writeFile(monoDir, 'dotnet-lib/Library/README.md', '# Class Library Autoral C#\n'); // Sem Assets+ProjectSettings -> preservar!
        writeFile(monoDir, 'RESEARCH/build/OVERVIEW.md', '# Estudo sobre Build Pipelines\n'); // Dentro de RESEARCH -> preservar!
        writeFile(monoDir, '.brainignore', 'legacy-vendor-docs/\nPROJECT.md\n'); // PROJECT.md é protegido e não pode sumir!
        writeFile(monoDir, 'legacy-vendor-docs/OLD.md', '[Broken](./missing.md)\n');

        // Auto-adota `AppConsoles` (que foi colocado direto em `projects/AppConsoles` sem contratos e sem symlink!)
        const adopted = projectLinker.autoAdoptUnlinkedProjects(tmpRoot);
        assert.strictEqual(adopted.length, 1, 'AppConsoles sem contratos deve ser auto-adotado');
        assert.strictEqual(adopted[0].projectName, 'AppConsoles');
        assert(fs.existsSync(path.join(appDir, 'PROJECT.md')), 'Deve criar PROJECT.md');
        assert(fs.existsSync(path.join(appDir, 'CURRENT_STATE.md')), 'Deve criar CURRENT_STATE.md');
        assert(fs.existsSync(path.join(appDir, 'ARCHITECTURE.md')), 'Deve criar ARCHITECTURE.md');
        assert(fs.existsSync(path.join(appDir, 'LESSONS_LEARNED.md')), 'Deve criar LESSONS_LEARNED.md');
        assert(fs.existsSync(path.join(appDir, 'DECISIONS')), 'Deve criar DECISIONS/');
        assert(fs.existsSync(path.join(appDir, 'MEMORY', 'sessions')), 'Deve criar MEMORY/sessions/');

        fsIgnore.clearIgnoreCache();
        const vault = scanVault(tmpRoot);
        const scannedPaths = vault.files.map(f => f.path);

        // Verifica que ZERO pacotes NuGet ou dependências de outras stacks entraram no Vault / Grafo 3D
        assert(!scannedPaths.some(p => p.includes('Microsoft.Identity.Client')), 'NuGet com .nupkg deve ser ignorado');
        assert(!scannedPaths.some(p => p.includes('RestSharp.112.1.0')), 'NuGet sem .nupkg (TFS/SVN) deve ser ignorado');
        assert(!scannedPaths.some(p => p.includes('System.Data.SqlClient')), 'NuGet PACKAGE.md deve ser ignorado');
        assert(!scannedPaths.some(p => p.includes('Newtonsoft.Json')), 'NuGet em subpasta de Solution deve ser ignorado');
        assert(!scannedPaths.some(p => p.includes('xunit.runner.visualstudio')), 'NuGet MSBuild-only (build/) sem .nupkg deve ser ignorado');
        assert(!scannedPaths.some(p => p.includes('microsoft.identity.client/4.76.0')), 'NuGet V3 hierárquico (.NET Core/8 packages/<id>/<ver>/) deve ser ignorado');
        assert(!scannedPaths.some(p => p.includes('__pypackages__') || p.includes('bazel-out')), '__pypackages__ e bazel-out devem ser ignorados');
        assert(!scannedPaths.some(p => p.includes('/venv/') || p.includes('/.venv/') || p.includes('py-service/env/')), 'Virtualenvs Python devem ser ignorados');
        assert(!scannedPaths.some(p => p.includes('/target/') || p.includes('/vendor/') || p.includes('/Pods/')), 'target/vendor/Pods devem ser ignorados');
        assert(!scannedPaths.some(p => p.includes('elixir-app/deps/')), 'deps/ com mix.exs deve ser ignorado');
        assert(!scannedPaths.some(p => p.includes('unity-game/Library/')), 'Unity Library/ deve ser ignorado');
        assert(!scannedPaths.some(p => p.includes('legacy-vendor-docs/')), '.brainignore deve ocultar pasta configurada');

        // Verifica que TODOS os módulos autorais de monorepo e pastas legítimas foram preservados!
        assert(scannedPaths.includes('projects/ModernMonorepo/PROJECT.md'), 'PROJECT.md protegido mesmo se listado em .brainignore');
        assert(scannedPaths.includes('projects/ModernMonorepo/packages/web-ui/README.md'), 'Pacote autoral de monorepo JS/TS deve ser preservado');
        assert(scannedPaths.includes('projects/ModernMonorepo/packages/Core.Api.1.0.0/README.md'), 'Pacote autoral .NET com versão no nome mas com .csproj/src deve ser preservado');
        assert(scannedPaths.includes('projects/ModernMonorepo/config/env/README.md'), 'Pasta env/ de configuração (sem pyvenv.cfg) deve ser preservada');
        assert(scannedPaths.includes('projects/ModernMonorepo/dotnet-lib/Library/README.md'), 'Pasta Library/ autoral C# (sem Unity ProjectSettings) deve ser preservada');
        assert(scannedPaths.includes('projects/ModernMonorepo/RESEARCH/build/OVERVIEW.md'), 'Tópico RESEARCH/build nunca deve ser bloqueado por filtro de build');

        // Filtro O(1) do fs.watch
        assert.strictEqual(fsIgnore.shouldIgnoreWatchPath('projects/AppConsoles/bin/Debug/App.dll'), true);
        assert.strictEqual(fsIgnore.shouldIgnoreWatchPath('projects/AppConsoles/packages/RestSharp.112.1.0/README.md'), true);
        assert.strictEqual(fsIgnore.shouldIgnoreWatchPath('projects/AppConsoles/packages/microsoft.identity.client/4.76.0/README.md'), true);
        assert.strictEqual(fsIgnore.shouldIgnoreWatchPath('projects/AppConsoles/Program.cs'), true);
        assert.strictEqual(fsIgnore.shouldIgnoreWatchPath('projects/AppConsoles/.cursorrules'), false, 'Deve preservar evento de ponte dotfile');
        assert.strictEqual(fsIgnore.shouldIgnoreWatchPath('projects/AppConsoles'), false, 'Deve preservar evento de pasta de projeto');
        assert.strictEqual(fsIgnore.shouldIgnoreWatchPath('projects/AppConsoles/CURRENT_STATE.md'), false, 'Deve preservar evento de contrato');

        // MCP `search_brain` isolado em `tmpRoot` respeita `.brainignore` e ignora pacotes NuGet
        writeFile(monoDir, 'legacy-vendor-docs/SECRET_VENDOR_TOKEN.md', '# SECRET_VENDOR_TOKEN_XYZ\n');
        writeFile(appDir, 'packages/RestSharp.112.1.0/README.md', '# NUGET_RESTSHARP_UNIQUE_TOKEN_999\n');
        const mcpVendorSearch = brainMcp.executeTool('search_brain', {
            project: 'ModernMonorepo',
            query: 'SECRET_VENDOR_TOKEN_XYZ'
        }, { rootDir: tmpRoot, recordTelemetry: false });
        assert(mcpVendorSearch.content[0].text.includes('Nenhum trecho encontrado'), 'MCP search_brain deve respeitar .brainignore no rootDir ativo');

        const mcpNugetSearch = brainMcp.executeTool('search_brain', {
            project: 'AppConsoles',
            query: 'NUGET_RESTSHARP_UNIQUE_TOKEN_999'
        }, { rootDir: tmpRoot, recordTelemetry: false });
        assert(mcpNugetSearch.content[0].text.includes('Nenhum trecho encontrado'), 'MCP search_brain deve ignorar pacotes NuGet');
    } finally {
        fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
}

function testUnifiedSSOTOnboardingAndSafeguards() {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'asb-ssot-onboard-'));
    try {
        seedMinimalBrainHub(tmpRoot);

        // 1. Trava Anti-Colisão com `git clone` em andamento (.git/index.lock presente)
        const cloningDir = path.join(tmpRoot, 'projects', 'RepoClonandoAgora');
        writeFile(cloningDir, '.git/HEAD', 'ref: refs/heads/main\n');
        writeFile(cloningDir, '.git/index.lock', '');
        writeFile(cloningDir, 'src/index.ts', 'console.log(1);\n');

        let adopted = projectLinker.autoAdoptUnlinkedProjects(tmpRoot);
        assert.strictEqual(adopted.length, 0, 'NÃO deve auto-adotar enquanto existir .git/index.lock ativo');
        assert(!fs.existsSync(path.join(cloningDir, 'PROJECT.md')));

        // Assim que o `git clone` termina (remove index.lock), a auto-adoção roda normalmente
        fs.unlinkSync(path.join(cloningDir, '.git', 'index.lock'));
        adopted = projectLinker.autoAdoptUnlinkedProjects(tmpRoot);
        assert.strictEqual(adopted.length, 1, 'Deve auto-adotar imediatamente após término do lock do Git');
        assert(fs.existsSync(path.join(cloningDir, 'PROJECT.md')));
        assert(fs.existsSync(path.join(cloningDir, 'CURRENT_STATE.md')));

        // 2. Preservação de prefixo `./` ao atualizar ponte desatualizada em projeto auto-adotado (sem symlink) + Trava contra "Ressurreição de Pontes"
        writeFile(
            cloningDir,
            'GEMINI.md',
            bridgeTemplates.buildBridgeContent({
                projectName: 'RepoClonandoAgora',
                tool: 'antigravity',
                pathPrefix: './',
                rootDir: tmpRoot,
                lang: 'pt',
                generation: 'v1.7.0'
            })
        );
        bridgeTemplates.updateActiveBridges({
            projectDir: cloningDir,
            projectName: 'RepoClonandoAgora',
            rootDir: tmpRoot,
            onlyOutdatedOrBroken: true
        });
        const upgradedGemini = fs.readFileSync(path.join(cloningDir, 'GEMINI.md'), 'utf-8');
        assert(upgradedGemini.includes('`./PROJECT.md`'), 'updateActiveBridges deve preservar `./` em projeto auto-adotado sem symlink');

        bridgeTemplates.deleteBridges({ projectDir: cloningDir });
        const afterDeleteReport = bridgeTemplates.inspectProjectBridges({
            projectDir: cloningDir,
            projectName: 'RepoClonandoAgora',
            rootDir: tmpRoot
        });
        assert.strictEqual(afterDeleteReport.summary.activeCount, 0, 'Todas as pontes foram removidas pelo usuário');

        const adoptedAgain = projectLinker.autoAdoptUnlinkedProjects(tmpRoot);
        assert.strictEqual(adoptedAgain.length, 0, 'Projeto já governado não deve rodar auto-onboard novamente');
        const checkReport = bridgeTemplates.inspectProjectBridges({
            projectDir: cloningDir,
            projectName: 'RepoClonandoAgora',
            rootDir: tmpRoot
        });
        assert.strictEqual(checkReport.summary.activeCount, 0, 'NÃO deve recriar pontes que o dev excluiu intencionalmente');

        // 3. Trava para projeto que usa contratos em subpasta customizada (`docs/second-brain/`)
        const customSubDir = path.join(tmpRoot, 'projects', 'RepoSubpasta');
        writeFile(customSubDir, 'src/app.py', 'print("ok")\n');
        writeFile(customSubDir, 'docs/second-brain/PROJECT.md', '# RepoSubpasta\n');
        writeFile(customSubDir, 'docs/second-brain/CURRENT_STATE.md', '# Estado\n');
        bridgeTemplates.writeBridges({
            projectDir: customSubDir,
            projectName: 'RepoSubpasta',
            rootDir: tmpRoot,
            pathPrefix: 'docs/second-brain/',
            tools: ['agents'],
            overwrite: true
        });

        const adoptedSub = projectLinker.autoAdoptUnlinkedProjects(tmpRoot);
        assert.strictEqual(adoptedSub.length, 0, 'Deve reconhecer contratos válidos em subpasta customizada');
        assert(!fs.existsSync(path.join(customSubDir, 'PROJECT.md')), 'NÃO deve duplicar PROJECT.md na raiz');

        // 4. Proteção contra auto-escrita do `project-healer.js` em Markdown legado de código-fonte (`src/Old/README.md`)
        writeFile(cloningDir, 'src/Old/ARCHITECTURE.md', '# Local Arch\n');
        const legacyReadme = writeFile(cloningDir, 'src/Old/README.md', 'Veja [arq](.\\architecture.md) e [quebrado](./inexistente.md)\n');
        const beforeContent = fs.readFileSync(legacyReadme, 'utf-8');
        healer.healProject(cloningDir, tmpRoot);
        const afterContent = fs.readFileSync(legacyReadme, 'utf-8');
        assert.strictEqual(afterContent, beforeContent, 'project-healer NUNCA deve editar Markdown fora do escopo de governança em repositórios de código');

        // 5. Paridade com `linkExternalProject` (mesmo motor da tela do Cockpit e do CLI)
        const extOrigin = path.join(tmpRoot, 'external-src', 'SistemaERP');
        writeFile(extOrigin, 'SistemaERP.sln', '');
        const linkRes = projectLinker.linkExternalProject({
            name: 'SistemaERP',
            targetPath: extOrigin,
            rootDir: tmpRoot
        });
        if (linkRes.ok) {
            assert(fs.existsSync(path.join(extOrigin, 'PROJECT.md')));
            assert(fs.existsSync(path.join(extOrigin, 'CURRENT_STATE.md')));
            assert(fs.existsSync(path.join(extOrigin, 'ARCHITECTURE.md')));
            assert(fs.existsSync(path.join(extOrigin, 'LESSONS_LEARNED.md')));
            assert(fs.existsSync(path.join(extOrigin, 'DECISIONS')));
            assert(fs.existsSync(path.join(extOrigin, 'MEMORY', 'sessions')));
        } else {
            // Ambiente sem permissão de symlink (ex: container restrito) apenas valida código de erro limpo
            assert.strictEqual(linkRes.code, 'SYMLINK_FAILED');
        }
    } finally {
        fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
}

function testDotNetFrameworkPackagesConfigAdrDrift() {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'asb-netfx-adr-'));
    try {
        const projDir = path.join(tmpRoot, 'projects', 'LegacyBillingNet48');
        writeFile(projDir, 'DECISIONS/ADR-0001-database.md', [
            '# ADR-0001: Padronização exclusiva em SQL Server',
            '- **Status**: Aceita',
            '',
            '## Metadados de Governança Automática (Opcional · ADR-G015)',
            '- **stack_allow**: sqlserver',
            '- **stack_forbid**: mysql',
            ''
        ].join('\n'));
        writeFile(projDir, 'BillingService/packages.config', [
            '<?xml version="1.0" encoding="utf-8"?>',
            '<packages>',
            '  <package id="System.Data.SqlClient" version="4.9.0" targetFramework="net48" />',
            '  <package id="MySql.Data" version="8.0.33" targetFramework="net48" />',
            '</packages>'
        ].join('\n'));

        const driftAlerts = governanceAdvanced.detectAdrStackDrift('LegacyBillingNet48', projDir);
        assert(Array.isArray(driftAlerts) && driftAlerts.length === 1, 'Deve detectar ADR_STACK_DRIFT lendo packages.config do .NET Framework clássico');
        assert.strictEqual(driftAlerts[0].ruleId, 'ADR_STACK_DRIFT');
        assert.strictEqual(driftAlerts[0].metrics.forbiddenTech, 'mysql');
        assert(driftAlerts[0].metrics.manifestFile.includes('packages.config'));
    } finally {
        fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
}

function testDoctorEndToEndWithLegacyRepoMarkdown() {
    // Valida via subprocesso isolado que `doctor.js` aprova (exit 0) quando um repo de código tem NuGet `packages/`
    // + um `src/Legacy/README.md` com link antigo quebrado (emitindo apenas WARNING), mas reprova com `--strict`!
    const tmpWork = fs.mkdtempSync(path.join(os.tmpdir(), 'asb-doctor-e2e-'));
    try {
        seedMinimalBrainHub(tmpWork);
        const scriptsDest = path.join(tmpWork, 'scripts');
        fs.mkdirSync(scriptsDest, { recursive: true });
        for (const f of [
            'doctor.js', 'i18n-cli.js', 'fs-ignore.js', 'markdown-links.js',
            'project-linker.js', 'project-healer.js', 'bridge-templates.js',
            'usage-ledger.js', 'ai-pricing.js', 'brain-mcp.js', 'brain-acp-proxy.js',
            'secret-sanitizer.js', 'governance-alerts.js', 'governance-advanced.js',
            'memory-quarantine.js', 'audit-log.js', 'bm25-bilingual.js'
        ]) {
            const src = path.join(__dirname, f);
            if (fs.existsSync(src)) {
                fs.copyFileSync(src, path.join(scriptsDest, f));
            }
        }

        // Projeto existente copiado direto em `projects/AppConsoles/` SEM contratos iniciais, COM pacotes NuGet da Microsoft e COM README legado quebrado em `src/`
        const appDir = path.join(tmpWork, 'projects', 'AppConsoles');
        writeFile(appDir, 'AppConsoles.csproj', '<Project ToolsVersion="15.0" />\n');
        writeFile(appDir, 'packages/Microsoft.Identity.Client.4.76.0/Microsoft.Identity.Client.4.76.0.nupkg', 'PK');
        writeFile(appDir, 'packages/Microsoft.Identity.Client.4.76.0/README.md', '[Support](./supportPolicy.md) [Issues](../../issues)\n');
        writeFile(appDir, 'packages/System.Data.SqlClient.4.9.0/PACKAGE.md', 'Info (Announcement: System.Data.SqlClient package is now deprecated)\n[Sec](./SECURITY.md)\n');
        writeFile(appDir, 'SPECS/Minha Especificacao.md', '# Spec Real com Espaço no Nome\n');
        writeFile(appDir, 'DECISIONS/ADR-001.md', '# ADR 1\nReferência válida com %20: [Spec](../SPECS/Minha%20Especificacao.md)\n');
        writeFile(appDir, 'src/JobFaturamento/README.md', '# Job Antigo 2019\nVeja [Doc Antiga](./removido-em-2020.md)\n');

        // Segundo projeto que guarda contratos em subpasta customizada (`docs/second-brain/`) -> doctor NÃO deve acusar CONTRACT_VIOLATION
        const subProjDir = path.join(tmpWork, 'projects', 'ProjetoSubpastaGov');
        writeFile(subProjDir, 'docs/second-brain/PROJECT.md', '# ProjetoSubpastaGov\n');
        writeFile(subProjDir, 'docs/second-brain/CURRENT_STATE.md', '# Estado Atual\n');
        bridgeTemplates.writeBridges({
            projectDir: subProjDir,
            projectName: 'ProjetoSubpastaGov',
            rootDir: tmpWork,
            pathPrefix: 'docs/second-brain/',
            tools: ['agents'],
            overwrite: true
        });

        // 1. Execução padrão `node scripts/doctor.js`: deve auto-adotar AppConsoles, ignorar `packages/`, tratar `src/JobFaturamento/README.md` como AVISO e sair com 0!
        const runNormal = spawnSync(process.execPath, [path.join(scriptsDest, 'doctor.js')], {
            cwd: tmpWork,
            encoding: 'utf-8'
        });
        assert.strictEqual(runNormal.status, 0, `doctor.js padrão deveria aprovar com exit 0, mas retornou ${runNormal.status}:\n${runNormal.stdout}\n${runNormal.stderr}`);
        assert(fs.existsSync(path.join(appDir, 'PROJECT.md')), 'doctor.js deve ter auto-adotado AppConsoles criando PROJECT.md');
        assert(runNormal.stdout.includes('REPO_MARKDOWN_BROKEN_LINK'), 'doctor.js deve avisar com transparência sobre o link antigo em src/');
        assert(!runNormal.stdout.includes('Microsoft.Identity.Client'), 'doctor.js NÃO deve citar pacotes NuGet');

        // 2. Execução estrita `node scripts/doctor.js --strict`: reprova o link quebrado em `src/JobFaturamento/README.md` com exit 1
        const runStrict = spawnSync(process.execPath, [path.join(scriptsDest, 'doctor.js'), '--strict', '--check-only'], {
            cwd: tmpWork,
            encoding: 'utf-8'
        });
        assert.strictEqual(runStrict.status, 1, 'doctor.js --strict deve reprovar link quebrado em Markdown do código-fonte');
    } finally {
        fs.rmSync(tmpWork, { recursive: true, force: true });
    }
}

function main() {
    testCommonMarkLinkParser();
    testMultiStackIgnoreAndNuGetVsMonorepo();
    testUnifiedSSOTOnboardingAndSafeguards();
    testDotNetFrameworkPackagesConfigAdrDrift();
    testDoctorEndToEndWithLegacyRepoMarkdown();
    console.log('✅ All multi-stack ignore, CommonMark link parser, .NET Framework packages.config & unified SSOT onboarding tests passed!');
}

main();
