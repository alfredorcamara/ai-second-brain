#!/usr/bin/env node
'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const {
    existsWithExactCase,
    findSuggestedTarget,
    healProject,
    healProjectFileEvent,
    healAllProjects
} = require('./project-healer');

function createTempWorkspace() {
    return fs.mkdtempSync(path.join(os.tmpdir(), 'asb-healer-test-'));
}

function runTests() {
    const tmpRoot = createTempWorkspace();
    try {
        // 1. Auto-cura de arquivos contratuais + links (camelCase, casing-only no Windows, backslash) + proteção de código
        const projDir = path.join(tmpRoot, 'projects', 'IntegracaoSolaris4');
        fs.mkdirSync(projDir, { recursive: true });
        fs.writeFileSync(path.join(projDir, 'currentState.md'), '# Estado Atual\n', 'utf-8');
        fs.writeFileSync(path.join(projDir, 'architecture.md'), '# Arquitetura\n', 'utf-8');
        fs.writeFileSync(path.join(projDir, 'LESSONS_LEARNED.md'), '# Licoes\n', 'utf-8');
        fs.writeFileSync(
            path.join(projDir, 'PROJECT.md'),
            [
                '# Projeto Teste',
                '- [Estado](./currentState.md)',
                '- [Arq](./architecture.md#camadas)',
                '- [Licoes](.\\lessonsLearned.md)',
                '- [Inexistente](/docs/api-spec)',
                '- [Parcial](/projects/solaris4)',
                'Exemplo inline: `[Nao tocar](./currentState.md)`',
                '```md',
                '- [Nao tocar em bloco](./currentState.md)',
                '```',
                ''
            ].join('\n'),
            'utf-8'
        );

        const res = healProject(projDir, tmpRoot);
        const entriesAfter = fs.readdirSync(projDir);
        assert(entriesAfter.includes('CURRENT_STATE.md'), 'currentState.md deve ser renomeado para CURRENT_STATE.md');
        assert(entriesAfter.includes('ARCHITECTURE.md'), 'architecture.md deve ser renomeado para ARCHITECTURE.md');
        assert(!entriesAfter.includes('currentState.md'), 'currentState.md nao deve permanecer');
        assert(!entriesAfter.includes('architecture.md'), 'architecture.md nao deve permanecer');
        assert.strictEqual(res.renamed.length, 2, 'Deve reportar 2 arquivos renomeados');

        const mdAfter = fs.readFileSync(path.join(projDir, 'PROJECT.md'), 'utf-8');
        assert(mdAfter.includes('- [Estado](./CURRENT_STATE.md)'), 'Link camelCase deve ser corrigido');
        assert(mdAfter.includes('- [Arq](./ARCHITECTURE.md#camadas)'), 'Link casing-only com ancora deve ser corrigido no Windows');
        assert(mdAfter.includes('- [Licoes](./LESSONS_LEARNED.md)'), 'Link com backslash Windows deve ser normalizado');
        assert(mdAfter.includes('- [Inexistente](/docs/api-spec)'), 'Link inexistente nao deve ser apagado');
        assert(mdAfter.includes('- [Parcial](/projects/solaris4)'), 'Link parcial ambiguo nao deve ser auto-alterado');
        assert(mdAfter.includes('`[Nao tocar](./currentState.md)`'), 'Link dentro de codigo inline deve ser preservado');
        assert(mdAfter.includes('- [Nao tocar em bloco](./currentState.md)'), 'Link dentro de bloco fenced deve ser preservado');

        // 2. Idempotência: rodar de novo não deve alterar nada
        const res2 = healProject(projDir, tmpRoot);
        assert.strictEqual(res2.totalHealed, 0, 'Segunda execucao deve ser idempotente (0 alteracoes)');

        // 3. Sugestão parcial não-destrutiva (/projects/solaris4 -> /projects/IntegracaoSolaris4)
        const partial = findSuggestedTarget(
            path.join(tmpRoot, 'projects', 'solaris4'),
            '/projects/solaris4',
            tmpRoot
        );
        assert(partial && partial.autoFixable === false, 'Match parcial deve ser apenas sugestao (autoFixable=false)');
        assert.strictEqual(partial.suggestedTarget, '/projects/IntegracaoSolaris4');

        // 4. Verificação case-sensitive exata (existsWithExactCase)
        assert.strictEqual(existsWithExactCase(path.join(projDir, 'ARCHITECTURE.md')), true);
        assert.strictEqual(existsWithExactCase(path.join(projDir, 'architecture.md')), false);

        // 5. Proteção contra perda de dados quando ambos coexistem (ex: CURRENT_STATE.md + current-state.md)
        const conflictDir = path.join(tmpRoot, 'projects', 'Conflito');
        fs.mkdirSync(conflictDir, { recursive: true });
        fs.writeFileSync(path.join(conflictDir, 'CURRENT_STATE.md'), 'OFICIAL', 'utf-8');
        fs.writeFileSync(path.join(conflictDir, 'current-state.md'), 'DUPLICADO', 'utf-8');
        const conflictRes = healProject(conflictDir, tmpRoot);
        assert.strictEqual(conflictRes.renamed.length, 0, 'Nao deve sobrescrever quando arquivo canonico ja existe');
        assert.strictEqual(fs.readFileSync(path.join(conflictDir, 'CURRENT_STATE.md'), 'utf-8'), 'OFICIAL');
        assert.strictEqual(fs.readFileSync(path.join(conflictDir, 'current-state.md'), 'utf-8'), 'DUPLICADO');

        // 6. Evento leve do watcher (healProjectFileEvent)
        const watchDir = path.join(tmpRoot, 'projects', 'WatcherProj');
        fs.mkdirSync(watchDir, { recursive: true });
        fs.writeFileSync(path.join(watchDir, 'currentState.md'), '# Estado\n', 'utf-8');
        fs.writeFileSync(path.join(watchDir, 'PROJECT.md'), '# W\n[E](./currentState.md)\n', 'utf-8');
        const watchRes = healProjectFileEvent(watchDir, path.join(watchDir, 'currentState.md'), tmpRoot);
        assert.strictEqual(watchRes.renamed.length, 1, 'Watcher event deve renomear contrato');
        assert(watchRes.fixedLinks.length >= 1, 'Watcher event deve corrigir link em PROJECT.md');
        assert(fs.readFileSync(path.join(watchDir, 'PROJECT.md'), 'utf-8').includes('[E](./CURRENT_STATE.md)'));

        // 7. Auto-cura da seção `## Links de Governança` (casos reais: IntegracaoSolaris4 e sap-system-info-api)
        const govDir1 = path.join(tmpRoot, 'projects', 'SolarisReal');
        fs.mkdirSync(path.join(govDir1, 'DECISIONS'), { recursive: true });
        fs.mkdirSync(path.join(govDir1, 'MEMORY', 'sessions'), { recursive: true });
        fs.writeFileSync(path.join(govDir1, 'CURRENT_STATE.md'), '# Estado\n', 'utf-8');
        fs.writeFileSync(path.join(govDir1, 'ARCHITECTURE.md'), '# Arq\n', 'utf-8');
        fs.writeFileSync(path.join(govDir1, 'LESSONS_LEARNED.md'), '# Licoes\n', 'utf-8');
        fs.writeFileSync(
            path.join(govDir1, 'PROJECT.md'),
            [
                '# IntegracaoSolaris4',
                '',
                '## Visão Geral',
                'Orquestrador SAP.',
                '',
                '## Links de Governança',
                '- [Repositório de Código](https://github.com/org/integracao-solaris-4)',
                '- [Repositório Oficial](https://github.com/coca-cola/integracao-solaris-4)',
                '- [Documentação de API (Swagger)](/docs/api-spec)',
                '- [Board de Acompanhamento](/projects/solaris4)',
                ''
            ].join('\n'),
            'utf-8'
        );

        const govRes1 = healProject(govDir1, tmpRoot);
        assert(govRes1.totalHealed > 0, 'Deve curar placeholders e inserir links oficiais');
        const govAfter1 = fs.readFileSync(path.join(govDir1, 'PROJECT.md'), 'utf-8');
        assert(!govAfter1.includes('/docs/api-spec'), 'Deve remover link quebrado /docs/api-spec');
        assert(!govAfter1.includes('/projects/solaris4'), 'Deve remover link quebrado /projects/solaris4');
        assert(!govAfter1.includes('github.com/org/'), 'Deve remover URL ficticia github.com/org/');
        assert(govAfter1.includes('https://github.com/coca-cola/integracao-solaris-4'), 'Deve preservar URL real do repositorio');
        assert(govAfter1.includes('## Links & Governança'), 'Deve padronizar titulo da secao');
        assert(govAfter1.includes('- Estado Atual: [CURRENT_STATE.md](CURRENT_STATE.md)'), 'Deve incluir CURRENT_STATE.md');
        assert(govAfter1.includes('- Arquitetura: [ARCHITECTURE.md](ARCHITECTURE.md)'), 'Deve incluir ARCHITECTURE.md');
        assert(govAfter1.includes('- Lições Aprendidas: [LESSONS_LEARNED.md](LESSONS_LEARNED.md)'), 'Deve incluir LESSONS_LEARNED.md');
        assert(govAfter1.includes('- Decisões Técnicas: `DECISIONS/`'), 'Deve incluir DECISIONS/');
        assert(govAfter1.includes('- Memória de Sessões: `MEMORY/sessions/`'), 'Deve incluir MEMORY/sessions/');

        const govDir2 = path.join(tmpRoot, 'projects', 'SapReal');
        fs.mkdirSync(path.join(govDir2, 'DECISIONS'), { recursive: true });
        fs.mkdirSync(path.join(govDir2, 'MEMORY'), { recursive: true });
        fs.writeFileSync(path.join(govDir2, 'CURRENT_STATE.md'), '# Estado\n', 'utf-8');
        fs.writeFileSync(path.join(govDir2, 'ARCHITECTURE.md'), '# Arq\n', 'utf-8');
        fs.writeFileSync(
            path.join(govDir2, 'PROJECT.md'),
            [
                '# sap-system-info-api',
                '',
                '## Links de Governança',
                '- Repositório: [URL_DO_REPO]',
                '- Documentação SAP JCo: [Link Interno]',
                ''
            ].join('\n'),
            'utf-8'
        );

        healProject(govDir2, tmpRoot);
        const govAfter2 = fs.readFileSync(path.join(govDir2, 'PROJECT.md'), 'utf-8');
        assert(!govAfter2.includes('[URL_DO_REPO]'), 'Deve remover placeholder [URL_DO_REPO]');
        assert(!govAfter2.includes('[Link Interno]'), 'Deve remover placeholder [Link Interno]');
        assert(govAfter2.includes('[CURRENT_STATE.md](CURRENT_STATE.md)'), 'Deve adicionar CURRENT_STATE.md');
        assert(govAfter2.includes('[ARCHITECTURE.md](ARCHITECTURE.md)'), 'Deve adicionar ARCHITECTURE.md');
        assert(govAfter2.includes('`DECISIONS/`'), 'Deve adicionar DECISIONS/');
        assert(govAfter2.includes('`MEMORY/`'), 'Deve adicionar MEMORY/');

        // 8. healAllProjects deve ser idempotente em todos os projetos curados
        const allRes = healAllProjects(tmpRoot);
        assert.strictEqual(allRes.totalHealed, 0, 'Todos os projetos ja estao curados');

        console.log('✅ All 8 project-healer resilience tests (case-sensitivity, inline/fenced code safety, conflict guard, watcher event, governance links cleanup, idempotency) passed!');
    } finally {
        fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
}

runTests();
