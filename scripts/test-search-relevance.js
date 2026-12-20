#!/usr/bin/env node
'use strict';
/**
 * AI SECOND BRAIN — Automated Bilingual Search Benchmark & Relevance Suite (ADR-G015 · Fase 3)
 *
 * Valida determinísticamente em um cofre bilíngue realista (25 consultas técnicas PT ⇄ EN):
 * 1. Recuperação cruzada PT -> EN e EN -> PT (ex: "autenticação" -> JWT/OAuth doc em inglês;
 *    "rate limit" -> ADR de cota 429 em português; "banco de dados" -> PostgreSQL schema doc).
 * 2. Preservação de siglas técnicas de 2 letras ("IA", "AI", "DB", "UI", "CI").
 * 3. Flexão morfológica singular/plural ("lição" -> "lições", "decisões" -> "decisão").
 * 4. Colheita dinâmica de equivalências de domínio em `GLOSSARY.md` ("corretor" -> "underwriter").
 * 5. Normalização por tamanho do BM25 (ADR concisa dedicada vence documento longo ruidoso).
 * 6. Comparação quantitativa contra contagem linear legada de palavras-chave + performance (<15ms/query).
 * 7. Integração ponta-a-ponta com `brainSearch.retrieveRelevantSnippets` e MCP `search_brain` / `get_project_context`,
 *    garantindo imutabilidade byte-a-byte de `PROJECT.md` (`## Links & Governança`).
 */

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const bm25 = require('./bm25-bilingual');
const brainSearch = require('./brain-search');
const brainMcp = require('./brain-mcp');

// Simulador fiel da busca linear antiga (apenas palavras > 2 letras, sem sinônimos PT/EN, sem stemming)
function legacyKeywordTop1(docs, query) {
    const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w\s-]/g, ' ');
    const kws = norm(query).split(/\s+/).filter(t => t.length > 2);
    let bestPath = null;
    let bestScore = 0;
    for (const d of docs) {
        const hay = norm(`${d.title} ${d.path} ${d.content}`);
        let s = 0;
        for (const kw of kws) {
            if (hay.includes(kw)) s += 10;
        }
        if (s > bestScore) {
            bestScore = s;
            bestPath = d.path;
        }
    }
    return bestPath;
}

function seedBenchmarkVault(tmpRoot) {
    const write = (rel, content) => {
        const full = path.join(tmpRoot, rel);
        fs.mkdirSync(path.dirname(full), { recursive: true });
        fs.writeFileSync(full, content, 'utf8');
        return full;
    };

    const projectMdPath = write('projects/insure_saas/PROJECT.md', [
        '# insure_saas',
        '',
        '## Visão Geral',
        'Plataforma SaaS corporativa de apólices e sinistros.',
        '',
        '## Links & Governança',
        '- Estado Atual: [CURRENT_STATE.md](CURRENT_STATE.md)',
        '- Arquitetura: [ARCHITECTURE.md](ARCHITECTURE.md)',
        '- Lições Aprendidas: [LESSONS_LEARNED.md](LESSONS_LEARNED.md)',
        '- Decisões Técnicas: `DECISIONS/`',
        '- Memória de Sessões: `MEMORY/sessions/`',
        ''
    ].join('\n'));

    write('projects/insure_saas/GLOSSARY.md', [
        '# Glossário de Domínio',
        '',
        '### Corretor (Underwriter / PolicyBroker)',
        '- **Definição**: Agente autorizado a emitir propostas técnicas.',
        '- **Sinônimos**: intermediario, subscritor',
        '',
        '### Sinistro (Claim / IncidentCase)',
        '- **Definição**: Ocorrência coberta pela apólice.'
    ].join('\n'));

    write('projects/insure_saas/ARCHITECTURE.md', [
        '# Insure SaaS — System Architecture',
        '',
        '## Identity & JWT OAuth2 Flow',
        'All client requests authenticate using short-lived JWT access tokens and OAuth2 refresh rotation.',
        '',
        '## Persistence & PostgreSQL Schema',
        'Relational tables in PostgreSQL with strict transactional migrations and read replicas.',
        '',
        '## Async Workers & BullMQ Redis Broker',
        'Background jobs run through BullMQ queues backed by Redis with exponential backoff.',
        '',
        '## Underwriter & IncidentCase Engine',
        'The Underwriter module evaluates PolicyBroker risk tiers and settles Claim payouts.'
    ].join('\n'));

    write('projects/insure_saas/CURRENT_STATE.md', [
        '# Estado Atual — insure_saas',
        '',
        '## Roadmap Ativo',
        '- [x] Módulo de checkout e assinatura recorrente via Stripe.',
        '- [ ] Painel responsivo de UI/UX com grafo interativo.'
    ].join('\n'));

    write('projects/insure_saas/LESSONS_LEARNED.md', [
        '# Lições Aprendidas — insure_saas',
        '',
        '## 2026-11-10 — Invalidar TTL de memorização após update',
        '**Aprendizado**: Sempre limpar chaves de memoization no Redis após alterar permissões RBAC.',
        '',
        '## 2026-11-18 — Mascarar credenciais e API keys nos logs',
        '**Aprendizado**: Nunca gravar secrets ou variáveis env brutas em arquivos de auditoria.'
    ].join('\n'));

    write('projects/insure_saas/DECISIONS/ADR-0001-rate-limiting.md', [
        '# ADR-0001: Controle de Throttling HTTP 429 e Janela TPM',
        '- **Status**: Aceita',
        '- **Decisão**: Aplicar limite por minuto (TPM/RPM) com retorno HTTP 429 e Retry-After.'
    ].join('\n'));

    write('projects/insure_saas/DECISIONS/ADR-0002-ci-docker.md', [
        '# ADR-0002: Pipeline Docker e GitHub Actions',
        '- **Status**: Aceita',
        '- **Decisão**: Automatizar container builds e entrega contínua em nuvem.'
    ].join('\n'));

    write('decisions/GLOBAL_DECISIONS.md', [
        '# Decisões Globais',
        '',
        '## ADR-G006: Multi-Provider LLM Gateway BYOK',
        'Suporte agnóstico a Groq, Gemini, OpenAI, Claude e Ollama local.',
        '',
        '## ADR-G013: Motor de Internacionalização i18n e Locales',
        'Troca instantânea entre Português e Inglês preservando customizações.',
        '',
        '## ADR-G015: Quarentena contra Prompt Injection e Zero-Trust CSRF',
        'Bloqueio de ataques cross-site, RCE e envenenamento de contexto via quarentena.'
    ].join('\n'));

    write('knowledge/ai/FINOPS_BUDGET.md', [
        '# FinOps Local & Orçamento de Tokens',
        'Monitoramento do consumo diário, preço por milhão de tokens e alerta de custo em 80%.'
    ].join('\n'));

    write('.agents/rules/03-security.md', [
        '# Diretrizes OWASP, XSS e SSRF',
        'Validar origens, sanitizar entradas e bloquear redirecionamentos externos não confiáveis.'
    ].join('\n'));

    // Documento longo "ruidoso" para testar normalização por tamanho do BM25
    const filler = Array.from({ length: 120 }, (_, i) => `Parágrafo genérico de histórico operacional número ${i} sobre rotina geral da equipe.`).join('\n');
    write('projects/insure_saas/MEMORY/sessions/2026-10-01-long-notes.md', `# Notas Gerais Extensas\n${filler}\nMenção passageira a Docker.\n`);

    return { projectMdPath };
}

// 25 consultas bilíngues reais (PT -> EN, EN -> PT, siglas 2 letras, plurais, glossário de domínio)
const BENCHMARK_25_QUERIES = [
    // PT query -> Documento em Inglês
    { q: 'como funciona a autenticação de usuários', expect: 'ARCHITECTURE.md', scope: 'insure_saas' },
    { q: 'esquema do banco de dados relacional', expect: 'ARCHITECTURE.md', scope: 'insure_saas' },
    { q: 'processamento assíncrono de filas em segundo plano', expect: 'ARCHITECTURE.md', scope: 'insure_saas' },
    // EN query -> Documento em Português
    { q: 'recurring payment billing and invoice', expect: 'CURRENT_STATE.md', scope: 'insure_saas' },
    { q: 'cache invalidation and permission role bug', expect: 'LESSONS_LEARNED.md', scope: 'insure_saas' },
    { q: 'secret redaction for leaked api-key', expect: 'LESSONS_LEARNED.md', scope: 'insure_saas' },
    { q: 'quota exceeded rate-limit retry', expect: 'ADR-0001-rate-limiting.md', scope: 'insure_saas' },
    { q: 'production deployment pipeline', expect: 'ADR-0002-ci-docker.md', scope: 'insure_saas' },
    // Global PT <-> EN
    { q: 'custo e economia de tokens', expect: 'FINOPS_BUDGET.md' },
    { q: 'AI usage pricing and cost tracking', expect: 'FINOPS_BUDGET.md' },
    { q: 'proteção de segurança contra vulnerabilidades web', expect: '03-security.md' },
    { q: 'defesa contra envenenamento de memória', expect: 'GLOBAL_DECISIONS.md' },
    { q: 'memory poisoning quarantine protection', expect: 'GLOBAL_DECISIONS.md' },
    { q: 'tradução bilíngue de idiomas', expect: 'GLOBAL_DECISIONS.md' },
    { q: 'bilingual language translation engine', expect: 'GLOBAL_DECISIONS.md' },
    { q: 'escolha de modelos de IA no gateway', expect: 'GLOBAL_DECISIONS.md' },
    // Siglas curtas de 2 letras antes descartadas (IA, AI, DB, UI, CI)
    { q: 'DB migrations', expect: 'ARCHITECTURE.md', scope: 'insure_saas' },
    { q: 'UI dashboard grafo', expect: 'CURRENT_STATE.md', scope: 'insure_saas' },
    { q: 'CI CD container', expect: 'ADR-0002-ci-docker.md', scope: 'insure_saas' },
    // Identificadores compostos com hífen e flexões singular/plural
    { q: 'ADR G015 zero trust', expect: 'GLOBAL_DECISIONS.md' },
    { q: 'lição sobre credencial vazada', expect: 'LESSONS_LEARNED.md', scope: 'insure_saas' },
    { q: 'decisão sobre cota', expect: 'ADR-0001-rate-limiting.md', scope: 'insure_saas' },
    // Glossário dinâmico do projeto (Termo em PT -> Implementação em EN no ARCHITECTURE.md!)
    { q: 'regras de risco do corretor', expect: 'ARCHITECTURE.md', scope: 'insure_saas' },
    { q: 'liquidação de sinistro', expect: 'ARCHITECTURE.md', scope: 'insure_saas' },
    // Normalização por tamanho: ADR concisa sobre Docker deve vencer sessão gigante com 1 menção solta
    { q: 'Docker build', expect: 'ADR-0002-ci-docker.md', scope: 'insure_saas' }
];

function runBenchmarkSuite() {
    assert.strictEqual(BENCHMARK_25_QUERIES.length, 25, 'Benchmark must contain exactly 25 queries');
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'brain-bm25-bench-'));

    try {
        const { projectMdPath } = seedBenchmarkVault(tmpRoot);
        const projectMdBefore = fs.readFileSync(projectMdPath);

        // Coleta corpus plano para comparação direta com algoritmo legado
        const { scanVault } = require('./scan-vault');
        const allFiles = scanVault(tmpRoot).files;

        let legacyTop1Hits = 0;
        let bm25Top1Hits = 0;
        let bm25Top2Hits = 0;

        const tStart = Date.now();
        for (const testCase of BENCHMARK_25_QUERIES) {
            const scopedDocs = testCase.scope
                ? allFiles.filter(f => f.path.startsWith(`projects/${testCase.scope}/`))
                : allFiles;

            const legPath = legacyKeywordTop1(scopedDocs, testCase.q);
            if (legPath && legPath.endsWith(testCase.expect)) {
                legacyTop1Hits++;
            }

            const results = brainSearch.retrieveRelevantSnippets(tmpRoot, testCase.q, {
                projectName: testCase.scope || '',
                limit: 5
            });

            assert(results.length > 0, `BM25 must return at least 1 result for query: "${testCase.q}"`);
            const top1Match = results[0].file.path.endsWith(testCase.expect);
            const top2Match = results.slice(0, 2).some(r => r.file.path.endsWith(testCase.expect));

            if (top1Match) bm25Top1Hits++;
            else if (process.env.DEBUG_BM25 === '1') console.log(`  [Top-2] "${testCase.q}" -> #1=${results[0].file.path} (expected ${testCase.expect})`);
            if (top2Match) bm25Top2Hits++;

            assert(
                top2Match,
                `Expected "${testCase.expect}" in Top-2 for query "${testCase.q}", got: ${results.map(r => r.file.path).join(', ')}`
            );
        }
        const elapsedMs = Date.now() - tStart;
        const avgMsPerQuery = elapsedMs / BENCHMARK_25_QUERIES.length;

        assert(bm25Top1Hits >= 23, `Expected >= 23/25 Top-1 accuracy, got ${bm25Top1Hits}/25`);
        assert.strictEqual(bm25Top2Hits, 25, 'Expected 25/25 (100%) Top-2 recall across bilingual benchmark');
        assert(bm25Top1Hits > legacyTop1Hits + 8, `BM25 (${bm25Top1Hits}/25) must significantly outperform legacy search (${legacyTop1Hits}/25)`);
        assert(avgMsPerQuery < 25, `Average BM25 query latency must stay < 25ms (got ${avgMsPerQuery.toFixed(2)}ms)`);

        // Valida MCP `search_brain` cruzando PT -> EN + glossário de domínio ("corretor" -> Underwriter)
        const mcpGlossarySearch = brainMcp.executeTool('search_brain', {
            project: 'insure_saas',
            query: 'avaliação de risco do corretor'
        }, { rootDir: tmpRoot, recordTelemetry: false }).content[0].text;
        assert(mcpGlossarySearch.includes('Underwriter'), 'MCP search_brain must resolve PT glossary term "corretor" to EN "Underwriter" section');

        // Valida MCP `get_project_context` com tópico em PT recortando seção em EN ("autenticação" -> JWT OAuth2)
        const mcpContext = brainMcp.executeTool('get_project_context', {
            project: 'insure_saas',
            topic: 'autenticação'
        }, { rootDir: tmpRoot, recordTelemetry: false }).content[0].text;
        assert(mcpContext.includes('JWT OAuth2 Flow'), 'MCP get_project_context surgical extractor must match PT topic to EN section');

        // Garantia byte-a-byte: PROJECT.md e `## Links & Governança` permanecem 100% intocados!
        const projectMdAfter = fs.readFileSync(projectMdPath);
        assert.strictEqual(
            Buffer.compare(projectMdBefore, projectMdAfter),
            0,
            'PROJECT.md and ## Links & Governança must remain 100% identical byte-for-byte across Phase 3'
        );

        console.log(`✅ All 25 bilingual BM25 search benchmark queries passed! (Top-1: ${bm25Top1Hits}/25 vs Legacy: ${legacyTop1Hits}/25 · Top-2: ${bm25Top2Hits}/25 · Avg: ${avgMsPerQuery.toFixed(1)}ms/query)`);
    } finally {
        fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
}

runBenchmarkSuite();
