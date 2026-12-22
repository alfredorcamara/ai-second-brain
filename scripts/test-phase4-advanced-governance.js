#!/usr/bin/env node
'use strict';
/**
 * AI SECOND BRAIN — Automated Test Suite for Phase 4 Advanced Governance (ADR-G015 · Fase 4)
 *
 * Valida determinísticamente:
 * 1. Auto-preenchimento de `stack_allow` / `stack_forbid` no Grill Studio (Zero Fabricação) e
 *    isenção automática de ADRs com `Status: Substituída / Rejeitada`.
 * 2. `ADR_STACK_DRIFT` em `package.json` (npm) e `.csproj` (NuGet), incluindo auto-resolução e entrega no MCP.
 * 3. `CROSS_PROJECT_LESSON` cruzando lições aprovadas do Projeto A com dependências reais do Projeto B
 *    (sem alertar Projeto C que não compartilha a dependência).
 * 4. `MEMORY_HYGIENE_AGING` para lições duplicadas e acúmulo de lições > 180 dias (100% somente leitura).
 * 5. Imutabilidade byte-a-byte de `PROJECT.md` e `## Links & Governança`.
 */

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const governanceAdvanced = require('./governance-advanced');
const governanceAlerts = require('./governance-alerts');
const brainMcp = require('./brain-mcp');

function createCanonicalProject(projectsDir, name) {
    const dir = path.join(projectsDir, name);
    fs.mkdirSync(path.join(dir, 'DECISIONS'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'MEMORY', 'sessions'), { recursive: true });

    const projectMd = [
        `# ${name}`,
        '',
        '## Visão Geral',
        `Projeto ${name} para validação da Fase 4.`,
        '',
        '## Links & Governança',
        '- Estado Atual: [CURRENT_STATE.md](CURRENT_STATE.md)',
        '- Arquitetura: [ARCHITECTURE.md](ARCHITECTURE.md)',
        '- Lições Aprendidas: [LESSONS_LEARNED.md](LESSONS_LEARNED.md)',
        '- Decisões Técnicas: `DECISIONS/`',
        '- Memória de Sessões: `MEMORY/sessions/`',
        ''
    ].join('\n');

    const projectMdPath = path.join(dir, 'PROJECT.md');
    fs.writeFileSync(projectMdPath, projectMd, 'utf8');
    fs.writeFileSync(path.join(dir, 'CURRENT_STATE.md'), `# ${name} — Estado Atual\n- OK\n`, 'utf8');
    fs.writeFileSync(path.join(dir, 'ARCHITECTURE.md'), `# ${name} — Arquitetura\n- Modular\n`, 'utf8');
    fs.writeFileSync(path.join(dir, 'LESSONS_LEARNED.md'), `# ${name} — Lições Aprendidas\n\n`, 'utf8');

    return { dir, projectMdPath, originalBytes: fs.readFileSync(projectMdPath) };
}

function testGrillMetadataAndParser() {
    // 1a. Enriquecimento com rejeição explícita
    const rawAdr = [
        '# ADR-0001: Stack Oficial',
        '## Status',
        'Aceita',
        '## Alternativas Consideradas',
        '- MySQL descartado por falta de recursos JSONB nativos exigidos.',
        '- MongoDB rejeitado para manter integridade relacional ACID.'
    ].join('\n');

    const enriched = governanceAdvanced.enrichAdrWithStackMetadata(
        rawAdr,
        'Node.js + Fastify + PostgreSQL + Redis',
        'Persistência transacional em PostgreSQL'
    );

    const parsed = governanceAdvanced.parseAdrStackRules(enriched);
    assert(parsed.allow.includes('postgresql') && parsed.allow.includes('fastify') && parsed.allow.includes('redis'), 'Must infer stack_allow from chosen stack');
    assert(parsed.forbid.includes('mysql') && parsed.forbid.includes('mongodb'), 'Must infer stack_forbid from explicitly rejected alternatives');
    assert(!parsed.forbid.includes('postgresql'), 'Chosen stack must never appear in stack_forbid');

    // 1b. Zero Fabricação: sem rejeição explícita -> stack_forbid vazio!
    const noRejectAdr = '# ADR-0001: Stack\n## Status\nAceita\n## Decisão\nUsar React e Fastify.\n';
    const enrichedClean = governanceAdvanced.enrichAdrWithStackMetadata(noRejectAdr, 'React + Fastify', '');
    const parsedClean = governanceAdvanced.parseAdrStackRules(enrichedClean);
    assert.strictEqual(parsedClean.forbid.length, 0, 'Must NEVER fabricate stack_forbid without explicit rejection');

    // 1c. ADR Substituída / Rejeitada não gera regra ativa
    const supersededAdr = [
        '# ADR-0001: Antiga',
        '- **Status**: Substituída pela ADR-0002',
        '- **stack_forbid**: mysql'
    ].join('\n');
    assert.strictEqual(governanceAdvanced.parseAdrStackRules(supersededAdr).forbid.length, 0, 'Superseded ADR must not enforce stack_forbid');

    // 1d. Frases mistas na mesma linha ("Escolhemos PostgreSQL e descartamos MySQL", "Fastify em vez de Express")
    const mixedSentenceMeta = governanceAdvanced.inferAdrStackMetadata(
        'Node.js',
        'Escolhemos PostgreSQL e descartamos MySQL.\nAdotado Fastify em vez de Express.',
        ''
    );
    assert(mixedSentenceMeta.allow.includes('postgresql') && mixedSentenceMeta.allow.includes('fastify'), 'Chosen techs in mixed clauses must enter allow');
    assert(mixedSentenceMeta.forbid.includes('mysql') && mixedSentenceMeta.forbid.includes('express'), 'Rejected techs in mixed clauses must enter forbid');
    assert(!mixedSentenceMeta.forbid.includes('postgresql') && !mixedSentenceMeta.forbid.includes('fastify'), 'Chosen techs must NEVER leak into forbid');
}

function testDetectorsAndMcpIntegration() {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'brain-phase4-suite-'));
    const projectsDir = path.join(tmpRoot, 'projects');
    const telemetryDir = path.join(tmpRoot, '.brain-telemetry');
    const fixedNowMs = Date.parse('2026-12-20T00:00:00Z');

    try {
        const projA = createCanonicalProject(projectsDir, 'proj_alpha');
        const projB = createCanonicalProject(projectsDir, 'proj_beta');
        const projC = createCanonicalProject(projectsDir, 'proj_dotnet');

        // Projeto Alpha: ADR proíbe mysql, usa pg + redis, e possui lição aprovada sobre Redis
        fs.writeFileSync(
            path.join(projA.dir, 'DECISIONS', 'ADR-0001-db.md'),
            '# ADR-0001: Banco Oficial\n- **Status**: Aceita\n- **stack_allow**: postgresql, redis\n- **stack_forbid**: mysql\n',
            'utf8'
        );
        fs.writeFileSync(
            path.join(projA.dir, 'package.json'),
            JSON.stringify({ dependencies: { pg: '^8.11.0', redis: '^4.6.0' } }, null, 2),
            'utf8'
        );
        fs.writeFileSync(
            path.join(projA.dir, 'LESSONS_LEARNED.md'),
            [
                '# Lições Aprendidas — proj_alpha',
                '',
                '## 2026-11-15 — Configurar reconexão e timeout no cliente Redis',
                '**Aprendizado**: Sem maxRetriesPerRequest no Redis, workers travam em quedas de rede.',
                '',
                '## 2026-11-16 — How agents react to errors and express rules on pg 12',
                '**Aprendizado**: Verbos comuns em inglês (react/express) e abreviação de página (pg 12) não são bibliotecas.',
                ''
            ].join('\n'),
            'utf8'
        );

        const opts = { rootDir: tmpRoot, projectsDir, telemetryDir, nowMs: fixedNowMs, recordTelemetry: false };

        // 1. Sem violação em Alpha -> 0 alertas em Alpha
        const evalCleanAlpha = governanceAlerts.evaluateAlerts(Object.assign({}, opts, { project: 'proj_alpha' }));
        assert.strictEqual(evalCleanAlpha.alerts.length, 0, 'Compliant package.json must emit 0 drift alerts');

        // 2. Desenvolvedor/Agente instala `mysql2` por engano em Alpha -> dispara ADR_STACK_DRIFT crítico!
        fs.writeFileSync(
            path.join(projA.dir, 'package.json'),
            JSON.stringify({ dependencies: { pg: '^8.11.0', redis: '^4.6.0', mysql2: '^3.9.0' } }, null, 2),
            'utf8'
        );
        const evalDriftAlpha = governanceAlerts.evaluateAlerts(Object.assign({}, opts, { project: 'proj_alpha' }));
        const driftAlert = evalDriftAlpha.alerts.find(a => a.ruleId === 'ADR_STACK_DRIFT');
        assert(driftAlert && driftAlert.severity === 'critical', 'Installing mysql2 must trigger critical ADR_STACK_DRIFT');
        assert.strictEqual(driftAlert.metrics.detectedPackage, 'mysql2');
        assert.strictEqual(driftAlert.metrics.forbiddenTech, 'mysql');

        // Verifica entrega automática no MCP get_project_context
        const mcpAlpha = brainMcp.executeTool('get_project_context', { project: 'proj_alpha' }, opts).content[0].text;
        assert(mcpAlpha.includes('ADR_STACK_DRIFT') && mcpAlpha.includes('mysql2'), 'MCP get_project_context must surface ADR_STACK_DRIFT');

        // Remove `mysql2` -> alerta some e resolvedCount sobe automaticamente!
        fs.writeFileSync(
            path.join(projA.dir, 'package.json'),
            JSON.stringify({ dependencies: { pg: '^8.11.0', redis: '^4.6.0' } }, null, 2),
            'utf8'
        );
        const evalResolvedAlpha = governanceAlerts.evaluateAlerts(Object.assign({}, opts, { project: 'proj_alpha' }));
        assert.strictEqual(evalResolvedAlpha.alerts.length, 0, 'Removing forbidden package must clear ADR_STACK_DRIFT');
        assert(evalResolvedAlpha.stats.byRule.ADR_STACK_DRIFT.resolved >= 1, 'Resolving ADR_STACK_DRIFT must increment rule resolved counter');

        // 3. Cruzamento entre projetos (`CROSS_PROJECT_LESSON`):
        // Projeto Beta instala `ioredis` (mesma família `redis` da lição aprovada de Alpha!)
        // + possui 2 lições quase idênticas para testar `MEMORY_HYGIENE_AGING`!
        fs.writeFileSync(
            path.join(projB.dir, 'package.json'),
            JSON.stringify({ dependencies: { ioredis: '^5.3.0', fastify: '^4.26.0' } }, null, 2),
            'utf8'
        );
        fs.writeFileSync(
            path.join(projB.dir, 'LESSONS_LEARNED.md'),
            [
                '# Lições Aprendidas — proj_beta',
                '',
                '## 2026-10-01 — Validar payload JSON nas rotas Fastify com schema estrito',
                '**Aprendizado**: Evita campos inesperados.',
                '',
                '## 2026-10-15 — Validar payload JSON nas rotas Fastify com schema rigoroso',
                '**Aprendizado**: Duplicata acidental.',
                ''
            ].join('\n'),
            'utf8'
        );

        const lessonsBetaBefore = fs.readFileSync(path.join(projB.dir, 'LESSONS_LEARNED.md'));
        const evalBeta = governanceAlerts.evaluateAlerts(Object.assign({}, opts, { project: 'proj_beta' }));

        const crossAlert = evalBeta.alerts.find(a => a.ruleId === 'CROSS_PROJECT_LESSON');
        assert(crossAlert, 'proj_beta using ioredis must receive CROSS_PROJECT_LESSON from proj_alpha');
        assert.strictEqual(crossAlert.metrics.sourceProject, 'proj_alpha');
        assert.strictEqual(crossAlert.metrics.sharedTech, 'redis');

        const hygieneAlert = evalBeta.alerts.find(a => a.ruleId === 'MEMORY_HYGIENE_AGING');
        assert(hygieneAlert, 'Near-duplicate lessons in proj_beta must trigger MEMORY_HYGIENE_AGING');
        assert(hygieneAlert.metrics.duplicatePairsCount >= 1);
        assert.strictEqual(
            Buffer.compare(lessonsBetaBefore, fs.readFileSync(path.join(projB.dir, 'LESSONS_LEARNED.md'))),
            0,
            'MEMORY_HYGIENE_AGING must never modify or delete LESSONS_LEARNED.md automatically'
        );

        // 4. Projeto .NET (`proj_dotnet`): não usa Redis (zero CROSS_PROJECT_LESSON de Redis!),
        // testa detecção NuGet `.csproj` em `ADR_STACK_DRIFT` e envelhecimento > 180 dias!
        fs.writeFileSync(
            path.join(projC.dir, 'DECISIONS', 'ADR-0001-dotnet.md'),
            '# ADR-0001: SQL Server Oficial\n<!-- brain-governance: stack_allow=[sqlserver] stack_forbid=[mysql] -->\n## Status\nAceita\n',
            'utf8'
        );
        fs.writeFileSync(
            path.join(projC.dir, 'Api.csproj'),
            '<Project Sdk="Microsoft.NET.Sdk.Web"><ItemGroup><PackageReference Include="Pomelo.EntityFrameworkCore.MySql" Version="8.0.0" /></ItemGroup></Project>',
            'utf8'
        );

        const agedLines = ['# Lições Aprendidas — proj_dotnet', ''];
        for (let i = 1; i <= 11; i++) {
            agedLines.push(`## 2026-01-${String(i).padStart(2, '0')} — Regra distinta legado módulo corporativo alpha_${i * 97}`);
            agedLines.push(`**Aprendizado**: Detalhe específico ${i}.`);
            agedLines.push('');
        }
        fs.writeFileSync(path.join(projC.dir, 'LESSONS_LEARNED.md'), agedLines.join('\n'), 'utf8');

        const evalDotnet = governanceAlerts.evaluateAlerts(Object.assign({}, opts, { project: 'proj_dotnet' }));
        assert(!evalDotnet.alerts.some(a => a.ruleId === 'CROSS_PROJECT_LESSON'), 'proj_dotnet without Redis must NOT get Redis cross-project alert');
        const csprojDrift = evalDotnet.alerts.find(a => a.ruleId === 'ADR_STACK_DRIFT');
        assert(csprojDrift && csprojDrift.metrics.manifestFile === 'Api.csproj', 'Must detect forbidden NuGet package inside .csproj');
        const agingAlert = evalDotnet.alerts.find(a => a.ruleId === 'MEMORY_HYGIENE_AGING');
        assert(agingAlert && agingAlert.metrics.agedLessonsCount === 11, '11 lessons > 180 days old must trigger aging suggestion');

        // Garante que prosa inglesa ("react to errors", "express rules", "pg 12") NÃO gera falso positivo cruzado
        const projProseCheck = createCanonicalProject(projectsDir, 'proj_react_only');
        fs.writeFileSync(
            path.join(projProseCheck.dir, 'package.json'),
            JSON.stringify({ dependencies: { react: '^18.2.0', express: '^4.19.0', pg: '^8.11.0' } }, null, 2),
            'utf8'
        );
        const evalProseCheck = governanceAlerts.evaluateAlerts(Object.assign({}, opts, { project: 'proj_react_only' }));
        assert(
            !evalProseCheck.alerts.some(a => a.ruleId === 'CROSS_PROJECT_LESSON'),
            'Common English verbs ("react", "express") and "pg 12" in prose must NOT trigger false CROSS_PROJECT_LESSON'
        );

        // 5. Imutabilidade byte-a-byte de PROJECT.md (`## Links & Governança`) nos 4 projetos!
        for (const p of [projA, projB, projC, projProseCheck]) {
            assert.strictEqual(
                Buffer.compare(p.originalBytes, fs.readFileSync(p.projectMdPath)),
                0,
                `PROJECT.md in ${p.dir} must remain 100% untouched byte-for-byte across Phase 4`
            );
        }
    } finally {
        fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
}

testGrillMetadataAndParser();
testDetectorsAndMcpIntegration();
console.log('✅ All ADR-G015 Phase 4 advanced governance tests (Grill Studio stack metadata without fabrication, ADR_STACK_DRIFT across npm & .csproj, CROSS_PROJECT_LESSON, MEMORY_HYGIENE_AGING & PROJECT.md immutability) passed!');
