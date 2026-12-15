/**
 * AI SECOND BRAIN — Unit Tests for Usage Ledger & AI Pricing (FinOps Local)
 * Run: node scripts/test-usage-ledger.js
 */

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const aiPricing = require('./ai-pricing');
const usageLedger = require('./usage-ledger');

const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'asb-usage-test-'));
const telemetryDir = path.join(tmpRoot, 'telemetry');
const pricingPath = path.join(tmpRoot, 'ai-pricing.json');

try {
    // 1. Pricing tests
    fs.copyFileSync(aiPricing.DEFAULT_PRICING_PATH, pricingPath);
    const ollamaCost = aiPricing.estimateCostUsd('ollama', 'llama3:8b', 50000, 10000, pricingPath);
    assert.strictEqual(ollamaCost.costUsd, 0, 'Ollama must always cost $0');
    assert.strictEqual(ollamaCost.pricing.pricingKnown, true);

    const freeCost = aiPricing.estimateCostUsd('openrouter', 'qwen/qwen3:free', 20000, 5000, pricingPath);
    assert.strictEqual(freeCost.costUsd, 0, ':free models must cost $0');

    const gpt4oCost = aiPricing.estimateCostUsd('openai', 'gpt-4o-mini', 1_000_000, 1_000_000, pricingPath);
    assert.strictEqual(gpt4oCost.costUsd, 0.75, 'gpt-4o-mini 1M in ($0.15) + 1M out ($0.60) = $0.75');

    aiPricing.registerDynamicPrice('custom/my-dynamic-model', 2.0, 4.0, 'openrouter-api');
    const dynCost = aiPricing.estimateCostUsd('openrouter', 'custom/my-dynamic-model', 500_000, 250_000, pricingPath);
    assert.strictEqual(dynCost.costUsd, 2.0, 'Dynamic price should take precedence');

    aiPricing.savePricingConfig({ brlRate: 5.8, monthlyBudgetUsd: 1.0, persistCache: true }, pricingPath);
    const savedCfg = aiPricing.loadPricingConfig(pricingPath);
    assert.strictEqual(savedCfg.brlRate, 5.8);
    assert.strictEqual(savedCfg.monthlyBudgetUsd, 1.0);

    // 2. Ledger tests (calls, cache, reuse, JEV, surgical context, recovery)
    const opts = { telemetryDir, pricingPath };

    usageLedger.recordAiCall({
        provider: 'openai', providerName: 'OpenAI', model: 'gpt-4o-mini',
        stage: 'synthesize', project: 'CRM',
        usage: { prompt_tokens: 1_000_000, completion_tokens: 1_000_000, total_tokens: 2_000_000 },
        status: 'ok', latencyMs: 1200
    }, opts);

    usageLedger.recordAiCall({
        provider: 'openai', providerName: 'OpenAI', model: 'gpt-4o-mini',
        stage: 'ask-brain', project: 'CRM',
        usage: { prompt_tokens: 400_000, completion_tokens: 100_000, total_tokens: 500_000 },
        cached: true, cacheSource: 'disk'
    }, opts);

    usageLedger.recordSaving({
        strategy: 'research-reuse', confidence: 'measured',
        provider: 'openai', providerName: 'OpenAI', model: 'gpt-4o-mini',
        stage: 'research-reuse', project: 'CRM',
        savedTokens: 500_000, detail: '01-fundamentos.md'
    }, opts);

    usageLedger.recordSaving({
        strategy: 'jev', confidence: 'estimated',
        provider: 'openai', providerName: 'OpenAI', model: 'gpt-4o-mini',
        stage: 'quickstart-clarify', project: 'CRM',
        savedTokens: 500_000, ruleId: 'JEV-RULE-AMB-PAYMENT'
    }, opts);

    usageLedger.recordSaving({
        strategy: 'surgical-context', confidence: 'estimated',
        provider: 'openai', providerName: 'OpenAI', model: 'gpt-4o-mini',
        stage: 'ask-brain', project: 'CRM',
        savedTokens: 500_000, detail: 'Snippets (3 docs)'
    }, opts);

    usageLedger.recordRecovery({
        recoveryType: 'auto-max-tokens',
        provider: 'groq', providerName: 'Groq Cloud', model: 'qwen/qwen3.8-27b',
        stage: 'synthesize', project: 'CRM', detail: '3500 -> 920'
    }, opts);

    usageLedger.recordAiCall({
        provider: 'groq', providerName: 'Groq Cloud', model: 'qwen/qwen3.8-27b',
        stage: 'synthesize', project: 'CRM', status: 'error',
        errorCode: 'CONTEXT_OR_PAYLOAD_TOO_LARGE', ruleId: 'JEV-ERR-OTPM-LIMIT'
    }, opts);

    const summary = usageLedger.getSummary({ period: '30d', project: 'all', provider: 'all' }, opts);
    assert.strictEqual(summary.totals.consumedTokens, 2_000_000);
    assert.strictEqual(summary.totals.consumedCostUsd, 0.75);
    assert.strictEqual(summary.totals.savedTokensMeasured, 1_000_000, 'Cache 500k + Reuse 500k = 1M measured');
    assert.strictEqual(summary.totals.savedTokensEstimated, 1_000_000, 'JEV 500k + Surgical 500k = 1M estimated');
    assert.strictEqual(summary.totals.savedTokens, 2_000_000);
    assert.strictEqual(summary.totals.efficiencyPct, 50, '2M saved / (2M consumed + 2M saved) = 50%');
    assert.strictEqual(summary.totals.recoveryCount, 1);
    assert.strictEqual(summary.totals.errorCalls, 1);
    assert.strictEqual(summary.budget.pct, 75, '$0.75 / $1.00 = 75%');
    assert.strictEqual(summary.budget.alertTriggered, false);

    // Budget alert trigger at >= 80%
    usageLedger.recordAiCall({
        provider: 'openai', providerName: 'OpenAI', model: 'gpt-4o-mini',
        stage: 'refine', project: 'CRM',
        usage: { prompt_tokens: 100_000, completion_tokens: 100_000, total_tokens: 200_000 },
        status: 'ok'
    }, opts);
    const summary2 = usageLedger.getSummary({ period: '30d' }, opts);
    assert.strictEqual(summary2.budget.alertTriggered, true, '$0.825 / $1.00 = 83% should trigger alert');

    // CSV export
    const { csv, count } = usageLedger.exportCsv({ period: '30d' }, opts);
    assert.strictEqual(count, 8);
    assert(csv.includes('research-reuse') && csv.includes('JEV-RULE-AMB-PAYMENT') && csv.includes('auto-max-tokens'));

    // 3. Deduplicação anti-inflação: mesmo dedupeKey 5x só deve gravar 1x
    const dedupeOpts = { telemetryDir: path.join(tmpRoot, 'dedupe'), pricingPath };
    for (let i = 0; i < 5; i++) {
        usageLedger.recordSaving({
            strategy: 'research-reuse', confidence: 'measured',
            provider: 'groq', providerName: 'Groq Cloud', model: 'openai/gpt-oss-120b',
            stage: 'research-reuse', project: 'CRM',
            savedTokens: 2000, detail: '01-intro.md',
            dedupeKey: 'CRM:crm-lab:01-intro.md'
        }, dedupeOpts);
    }
    const dedupeSum = usageLedger.getSummary({ period: '30d' }, dedupeOpts);
    assert.strictEqual(dedupeSum.totals.savedTokensMeasured, 2000, 'Duplicate retry reuses must only count once per 24h');

    // 4. clearLedger remove os arquivos JSONL
    const cleared = usageLedger.clearLedger(dedupeOpts.telemetryDir);
    assert.strictEqual(cleared.removedFiles, 1);
    assert.strictEqual(usageLedger.getSummary({ period: '30d' }, dedupeOpts).totals.savedTokens, 0);

    // 5. Filtro period='today' deve retornar apenas registros de hoje (meia-noite local em diante)
    const todayOpts = { telemetryDir: path.join(tmpRoot, 'today-filter'), pricingPath };
    fs.mkdirSync(todayOpts.telemetryDir, { recursive: true });
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    yesterday.setHours(22, 30, 0, 0);
    const nowIso = new Date().toISOString();
    const ym = nowIso.slice(0, 7);
    const sampleRows = [
        JSON.stringify({ ts: yesterday.toISOString(), kind: 'call', provider: 'groq', model: 'openai/gpt-oss-120b', stage: 'synthesize', project: 'CRM', inputTokens: 500, outputTokens: 500, totalTokens: 1000, costUsd: 0.01, status: 'ok' }),
        JSON.stringify({ ts: nowIso, kind: 'call', provider: 'groq', model: 'openai/gpt-oss-120b', stage: 'synthesize', project: 'CRM', inputTokens: 200, outputTokens: 300, totalTokens: 500, costUsd: 0.005, status: 'ok' })
    ].join('\n') + '\n';
    fs.writeFileSync(path.join(todayOpts.telemetryDir, `usage-${ym}.jsonl`), sampleRows, 'utf-8');
    const todaySum = usageLedger.getSummary({ period: 'today' }, todayOpts);
    assert.strictEqual(todaySum.totals.consumedTokens, 500, 'period=today must include only today local records');
    const weekSum = usageLedger.getSummary({ period: '7d' }, todayOpts);
    assert.strictEqual(weekSum.totals.consumedTokens, 1500, 'period=7d must include yesterday + today');

    // 6. Agrupamento por dia respeita fuso horário IANA (ex.: 21h13 em SP = 00h13 UTC do dia seguinte)
    const tzOpts = { telemetryDir: path.join(tmpRoot, 'tz-grouping'), pricingPath };
    fs.mkdirSync(tzOpts.telemetryDir, { recursive: true });
    const crossMidnightRow = JSON.stringify({
        ts: '2026-12-15T00:13:34.000Z',
        kind: 'call', provider: 'groq', model: 'openai/gpt-oss-120b',
        stage: 'synthesize', project: 'CRM',
        inputTokens: 1000, outputTokens: 500, totalTokens: 1500, costUsd: 0.002, status: 'ok'
    }) + '\n';
    fs.writeFileSync(path.join(tzOpts.telemetryDir, 'usage-2026-12.jsonl'), crossMidnightRow, 'utf-8');

    const spSum = usageLedger.getSummary({ period: 'all', tz: 'America/Sao_Paulo' }, tzOpts);
    assert.strictEqual(spSum.timeZone, 'America/Sao_Paulo');
    assert.strictEqual(spSum.byDay[0].date, '2026-12-14', '2026-12-15T00:13:34Z must bucket as 2026-12-14 in America/Sao_Paulo');

    const acreSum = usageLedger.getSummary({ period: 'all', tz: 'America/Rio_Branco' }, tzOpts);
    assert.strictEqual(acreSum.byDay[0].date, '2026-12-14', 'Must bucket as 2026-12-14 in America/Rio_Branco (UTC-5)');

    const utcSum = usageLedger.getSummary({ period: 'all', tz: 'UTC' }, tzOpts);
    assert.strictEqual(utcSum.byDay[0].date, '2026-12-15', 'Must bucket as 2026-12-15 in UTC');

    const tokyoSum = usageLedger.getSummary({ period: 'all', tz: 'Asia/Tokyo' }, tzOpts);
    assert.strictEqual(tokyoSum.byDay[0].date, '2026-12-15', 'Must bucket as 2026-12-15 in Asia/Tokyo (UTC+9)');

    const invalidTzSum = usageLedger.getSummary({ period: 'all', tz: 'Mars/Olympus' }, tzOpts);
    assert.ok(invalidTzSum.timeZone && invalidTzSum.timeZone !== 'Mars/Olympus', 'Invalid tz must safely fallback');

    const tzCsv = usageLedger.exportCsv({ period: 'all', tz: 'America/Sao_Paulo' }, tzOpts);
    assert.ok(tzCsv.csv.includes('local_date,timezone'), 'CSV must include local_date and timezone columns');
    assert.ok(tzCsv.csv.includes('"2026-12-14","America/Sao_Paulo"'), 'CSV must format local_date in requested IANA tz');

    console.log('✅ All usage-ledger, ai-pricing, efficiency, budget alert, dedupe, clearLedger, period=today, IANA timezone, and CSV export tests passed!');
} finally {
    try { fs.rmSync(tmpRoot, { recursive: true, force: true }); } catch (_) {}
}
