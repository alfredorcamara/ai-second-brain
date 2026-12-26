#!/usr/bin/env node
'use strict';
/**
 * AI SECOND BRAIN — Automated Test Suite for AI Bridge Health, Safe Upgrade & Surgical Healing
 * Zero dependencies. Runs entirely in isolated temporary directories.
 */

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const vm = require('vm');

const ROOT_DIR = path.resolve(__dirname, '..');
const bt = require('./bridge-templates');
const healer = require('./project-healer');

const CANONICAL_PROJECT_MD = [
    '# AppTeste',
    '',
    '## Visão Geral',
    'Sistema de teste para governança de pontes.',
    '',
    '## Links & Governança',
    '- Estado Atual: [CURRENT_STATE.md](CURRENT_STATE.md)',
    '- Arquitetura: [ARCHITECTURE.md](ARCHITECTURE.md)',
    '- Lições Aprendidas: [LESSONS_LEARNED.md](LESSONS_LEARNED.md)',
    '- Decisões Técnicas: `DECISIONS/`',
    '- Memória de Sessões: `MEMORY/sessions/`',
    ''
].join('\n');

function setupProjectContracts(projDir) {
    fs.mkdirSync(path.join(projDir, 'DECISIONS'), { recursive: true });
    fs.mkdirSync(path.join(projDir, 'MEMORY', 'sessions'), { recursive: true });
    fs.writeFileSync(path.join(projDir, 'PROJECT.md'), CANONICAL_PROJECT_MD, 'utf-8');
    fs.writeFileSync(path.join(projDir, 'CURRENT_STATE.md'), '# Estado Atual\n', 'utf-8');
    fs.writeFileSync(path.join(projDir, 'ARCHITECTURE.md'), '# Arquitetura\n', 'utf-8');
    fs.writeFileSync(path.join(projDir, 'LESSONS_LEARNED.md'), '# Lições\n', 'utf-8');
}

function main() {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'asb-bridge-health-'));
    try {
        // 1. Paridade Bilíngue (PT & EN) reconhecida como `up_to_date` (zero falso positivo)
        const projA = path.join(tmpRoot, 'projects', 'AppInterno');
        setupProjectContracts(projA);

        bt.writeBridges({
            projectDir: projA,
            projectName: 'AppInterno',
            rootDir: tmpRoot,
            tools: ['cline'],
            overwrite: true,
            lang: 'pt'
        });
        bt.writeBridges({
            projectDir: projA,
            projectName: 'AppInterno',
            rootDir: tmpRoot,
            tools: ['claude'],
            overwrite: true,
            lang: 'en'
        });

        let reportA = bt.inspectProjectBridges({ projectDir: projA, projectName: 'AppInterno', rootDir: tmpRoot });
        assert.strictEqual(reportA.isExternalLink, false);
        assert.strictEqual(reportA.defaultPrefix, 'projects/AppInterno/');
        assert.strictEqual(reportA.bridges.cline.status, 'up_to_date', 'Ponte PT atual deve ser up_to_date');
        assert.strictEqual(reportA.bridges.claude.status, 'up_to_date', 'Ponte EN atual deve ser up_to_date');
        assert.strictEqual(reportA.summary.activeCount, 2);
        assert.strictEqual(reportA.summary.needsUpdateCount, 0);

        // 2. Detecção de gerações anteriores (v1.5.2, v1.6.0, v1.7.0) como `outdated` sem falso `hasManualEdits`
        fs.writeFileSync(
            path.join(projA, '.clinerules'),
            bt.buildBridgeContent({ projectName: 'AppInterno', tool: 'cline', rootDir: tmpRoot, lang: 'pt', generation: 'v1.5.2' }),
            'utf-8'
        );
        fs.writeFileSync(
            path.join(projA, 'GEMINI.md'),
            bt.buildBridgeContent({ projectName: 'AppInterno', tool: 'antigravity', rootDir: tmpRoot, lang: 'en', generation: 'v1.7.0' }) +
                '\n## 6. Regras Específicas da Equipe\n- Sempre rodar testes unitários xUnit antes do commit.\n- Nunca alterar tabelas legadas sem migration.\n',
            'utf-8'
        );

        reportA = bt.inspectProjectBridges({ projectDir: projA, projectName: 'AppInterno', rootDir: tmpRoot });
        assert.strictEqual(reportA.bridges.cline.status, 'outdated');
        assert.strictEqual(reportA.bridges.cline.matchedGeneration, 'v1.5.2');
        assert.strictEqual(reportA.bridges.cline.hasManualEdits, false);
        assert.strictEqual(reportA.bridges.antigravity.status, 'outdated');
        assert.strictEqual(reportA.bridges.antigravity.matchedGeneration, 'v1.7.0');
        assert.strictEqual(reportA.bridges.antigravity.hasCustomTail, true, 'Deve detectar seção customizada final do dev');
        assert.strictEqual(reportA.bridges.antigravity.hasManualEdits, false, 'Seção final customizada não deve marcar edição manual destrutiva');
        assert.strictEqual(reportA.summary.anyManualEdits, false);
        assert.strictEqual(reportA.summary.needsUpdateCount, 2);

        // 3. Atualização apenas das pontes ativas (`updateActiveBridges`) preservando 100% regras próprias do dev
        const updRes = bt.updateActiveBridges({
            projectDir: projA,
            projectName: 'AppInterno',
            rootDir: tmpRoot,
            onlyOutdatedOrBroken: true
        });
        assert.strictEqual(updRes.created.length, 2, 'Deve atualizar apenas as 2 pontes desatualizadas (.clinerules e GEMINI.md)');
        assert(updRes.preservedCustom.includes('GEMINI.md'), 'Deve registrar preservação de regras customizadas em GEMINI.md');
        assert(!fs.existsSync(path.join(projA, '.cursorrules')), 'NÃO deve criar pontes de IDEs que o projeto não utiliza');

        const geminiUpdated = fs.readFileSync(path.join(projA, 'GEMINI.md'), 'utf-8');
        assert(geminiUpdated.includes('propose_lesson'), 'Ponte atualizada deve conter novos gatilhos MCP v1.7.4');
        assert(geminiUpdated.includes('## 6. Regras Específicas da Equipe'), 'Seção customizada do dev deve permanecer intacta');
        assert(geminiUpdated.includes('Sempre rodar testes unitários xUnit'), 'Regras do dev devem permanecer intactas');

        reportA = bt.inspectProjectBridges({ projectDir: projA, projectName: 'AppInterno', rootDir: tmpRoot });
        assert.strictEqual(reportA.summary.needsUpdateCount, 0, 'Após atualizar ativas, zero pontes devem ficar pendentes');
        assert.strictEqual(reportA.bridges.antigravity.status, 'up_to_date', 'Ponte atualizada + customTail deve ficar up_to_date');
        assert.strictEqual(reportA.bridges.antigravity.hasCustomTail, true);

        // 4. Detecção de edições manuais no meio das Seções 1–5 e pontes artesanais Brownfield (`hasManualEdits: true`)
        const editedMiddle = geminiUpdated.replace('Zero fabricação:', 'Regra alterada manualmente no meio:');
        fs.writeFileSync(path.join(projA, 'GEMINI.md'), editedMiddle, 'utf-8');
        fs.writeFileSync(path.join(projA, '.cursorrules'), 'You are an expert C# developer. Always use clean architecture.\n', 'utf-8');

        const reportManual = bt.inspectProjectBridges({ projectDir: projA, projectName: 'AppInterno', rootDir: tmpRoot });
        assert.strictEqual(reportManual.bridges.antigravity.status, 'outdated');
        assert.strictEqual(reportManual.bridges.antigravity.hasManualEdits, true, 'Edição no meio das Seções 1–5 deve exigir confirmação');
        assert.strictEqual(reportManual.bridges.cursor.status, 'outdated');
        assert.strictEqual(reportManual.bridges.cursor.hasManualEdits, true, '.cursorrules artesanal pré-existente deve exigir confirmação');
        assert.strictEqual(reportManual.summary.anyManualEdits, true);

        // 5. Repositório externo vinculado (junção/symlink): auto-detecção `./` e detecção `broken` se tiver `projects/<nome>/`
        const externalRepoDir = path.join(tmpRoot, 'external-repos', 'ClienteERP');
        setupProjectContracts(externalRepoDir);
        const linkedProjPath = path.join(tmpRoot, 'projects', 'ClienteERP');
        let restoreLstat = null;
        let activeExternalTargetDir = externalRepoDir;
        try {
            fs.symlinkSync(externalRepoDir, linkedProjPath, process.platform === 'win32' ? 'junction' : 'dir');
        } catch (symErr) {
            if (symErr && (symErr.code === 'EPERM' || symErr.code === 'EACCES')) {
                setupProjectContracts(linkedProjPath);
                activeExternalTargetDir = linkedProjPath;
                const origLstatSync = fs.lstatSync.bind(fs);
                const normLinked = path.resolve(linkedProjPath).toLowerCase();
                fs.lstatSync = (targetP, ...rest) => {
                    const st = origLstatSync(targetP, ...rest);
                    if (path.resolve(String(targetP)).toLowerCase() === normLinked) {
                        return Object.assign(Object.create(Object.getPrototypeOf(st)), st, {
                            isSymbolicLink: () => true
                        });
                    }
                    return st;
                };
                restoreLstat = () => { fs.lstatSync = origLstatSync; };
            } else {
                throw symErr;
            }
        }

        try {
            assert.strictEqual(bt.isExternalLinkedProject(linkedProjPath), true);
            assert.strictEqual(bt.resolveDefaultBridgePrefix({ projectDir: linkedProjPath, projectName: 'ClienteERP' }), './');

            // Simula bug legado onde link-project antigo gravou `projects/ClienteERP/` dentro do repositório externo
            fs.writeFileSync(
                path.join(linkedProjPath, '.clinerules'),
                bt.buildBridgeContent({ projectName: 'ClienteERP', tool: 'cline', pathPrefix: 'projects/ClienteERP/', rootDir: tmpRoot, lang: 'pt' }),
                'utf-8'
            );
            let reportExt = bt.inspectProjectBridges({ projectDir: linkedProjPath, projectName: 'ClienteERP', rootDir: tmpRoot });
            assert.strictEqual(reportExt.bridges.cline.status, 'broken', 'Prefixo projects/<nome>/ em repositório externo deve ser marcado como broken');
            assert.strictEqual(reportExt.bridges.cline.reason, 'external_hub_prefix');
            assert.strictEqual(reportExt.bridges.cline.hasManualEdits, false);

            // Corrige com updateActiveBridges (deve aplicar `./` automaticamente e omitir memory/lessons-learned.md do Hub)
            bt.updateActiveBridges({ projectDir: linkedProjPath, projectName: 'ClienteERP', rootDir: tmpRoot, onlyOutdatedOrBroken: true });
            const fixedExtBridge = fs.readFileSync(path.join(linkedProjPath, '.clinerules'), 'utf-8');
            assert(fixedExtBridge.includes('`./PROJECT.md`'), 'Ponte de repositório externo deve usar `./PROJECT.md`');
            assert(!fixedExtBridge.includes('memory/lessons-learned.md'), 'Repositório externo não deve referenciar memory/lessons-learned.md interno do Hub');
            reportExt = bt.inspectProjectBridges({ projectDir: linkedProjPath, projectName: 'ClienteERP', rootDir: tmpRoot });
            assert.strictEqual(reportExt.bridges.cline.status, 'up_to_date');
        } finally {
            if (restoreLstat) restoreLstat();
        }

        // 6. Auto-cura cirúrgica em `project-healer.js` dentro de `.clinerules` (grafia de contratos + proteção de blocos e customizações)
        const brokenCaseBridge = [
            '# Instruções para Cline / Roo Code — AppInterno',
            '1. `projects/AppInterno/project.md`',
            '2. `projects\\AppInterno\\architecture.md`',
            '3. `projects/AppInterno/currentState.md`',
            '4. `projects/AppInterno/lessons-learned.md`',
            '```md',
            'Exemplo intocável: `projects/AppInterno/currentState.md`',
            '```',
            '## 6. Regras do Dev',
            '- Manter ` MeuArquivoCustom.md ` intacto.',
            ''
        ].join('\n');
        fs.writeFileSync(path.join(projA, '.clinerules'), brokenCaseBridge, 'utf-8');

        const healRes = healer.healProject(projA, tmpRoot);
        const bridgeFixes = healRes.fixedLinks.filter(f => f.type === 'BRIDGE_PATH_FIXED');
        assert.strictEqual(bridgeFixes.length, 4, 'Deve curar cirurgicamente os 4 contratos com grafia/barra incorreta na ponte');
        const healedBridgeText = fs.readFileSync(path.join(projA, '.clinerules'), 'utf-8');
        assert(healedBridgeText.includes('`projects/AppInterno/PROJECT.md`'));
        assert(healedBridgeText.includes('`projects/AppInterno/ARCHITECTURE.md`'));
        assert(healedBridgeText.includes('`projects/AppInterno/CURRENT_STATE.md`'));
        assert(healedBridgeText.includes('`projects/AppInterno/LESSONS_LEARNED.md`'));
        assert(healedBridgeText.includes('Exemplo intocável: `projects/AppInterno/currentState.md`'), 'Bloco cercado ``` não deve ser tocado');
        assert(healedBridgeText.includes('## 6. Regras do Dev'), 'Regras do dev na ponte devem continuar 100% intactas');

        // 7. Imutabilidade garantida do `PROJECT.md` e da seção `## Links & Governança`
        assert.strictEqual(
            fs.readFileSync(path.join(projA, 'PROJECT.md'), 'utf-8'),
            CANONICAL_PROJECT_MD,
            'PROJECT.md e ## Links & Governança devem permanecer 100% imutáveis'
        );
        assert.strictEqual(
            fs.readFileSync(path.join(activeExternalTargetDir, 'PROJECT.md'), 'utf-8'),
            CANONICAL_PROJECT_MD,
            'PROJECT.md do repositório externo vinculado deve permanecer 100% imutável'
        );

        // 8. Sanitização de `normalizePrefix` contra crases / quebras de linha e validação sintática de UI
        assert.strictEqual(
            bt.normalizePrefix('docs/brain`\n## Injected', 'AppInterno'),
            'docs/brain## Injected/',
            'normalizePrefix deve remover crases e quebras de linha para impedir quebra de Markdown na ponte'
        );

        for (const uiRel of ['docs/brain-ui/app.js', 'docs/brain-ui/cockpit-i18n.js']) {
            const uiSrc = fs.readFileSync(path.join(ROOT_DIR, uiRel), 'utf-8');
            new vm.Script(uiSrc, { filename: uiRel });
        }

        console.log('✅ All 8 AI bridge health, bilingual parity, custom-rule preservation, external prefix & surgical healing tests passed!');
    } finally {
        fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
}

main();
