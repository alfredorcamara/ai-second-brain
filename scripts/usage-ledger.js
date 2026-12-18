/**
 * AI SECOND BRAIN — Local AI Usage & Savings Telemetry Ledger
 *
 * Privacidade Corporativa:
 * - Armazena 100% localmente em .brain-telemetry/usage-AAAA-MM.jsonl (ignorado pelo Git).
 * - Grava APENAS metadados numéricos (provedor, modelo, etapa, tokens, custo estimado, horário).
 * - NUNCA grava prompts, código-fonte ou respostas da IA.
 */

const fs = require('fs');
const path = require('path');
const aiPricing = require('./ai-pricing');

const ROOT_DIR = path.resolve(__dirname, '..');
const DEFAULT_TELEMETRY_DIR = path.join(ROOT_DIR, '.brain-telemetry');

// Fallbacks conservadores de tokens quando ainda não há histórico real daquela etapa
const CONSERVATIVE_STAGE_DEFAULTS = {
    'quickstart-refine': { input: 900, output: 600 },
    'quickstart-clarify': { input: 700, output: 350 },
    'jev-decision': { input: 800, output: 450 },
    'ask-brain': { input: 1100, output: 450 },
    'research-reuse': { input: 1200, output: 1400 }
};

let onEventListener = null;

function setOnEventListener(fn) {
    onEventListener = typeof fn === 'function' ? fn : null;
}

function getMonthFile(telemetryDir, date = new Date()) {
    const yyyy = date.getFullYear();
    const mm = String(date.getMonth() + 1).padStart(2, '0');
    return path.join(telemetryDir, `usage-${yyyy}-${mm}.jsonl`);
}

function appendRecord(record, telemetryDir = DEFAULT_TELEMETRY_DIR) {
    try {
        fs.mkdirSync(telemetryDir, { recursive: true });
        const filePath = getMonthFile(telemetryDir, new Date(record.ts || Date.now()));
        fs.appendFileSync(filePath, JSON.stringify(record) + '\n', 'utf-8');
        if (onEventListener) {
            try { onEventListener(record); } catch (_) {}
        }
    } catch (_) {
        // Telemetria nunca pode quebrar o fluxo principal da aplicação
    }
    return record;
}

function normalizeUsage(usage = {}) {
    const inputTokens = Math.max(0, Number(usage.prompt_tokens ?? usage.input_tokens ?? usage.inputTokens ?? 0) || 0);
    const outputTokens = Math.max(0, Number(usage.completion_tokens ?? usage.output_tokens ?? usage.outputTokens ?? 0) || 0);
    const totalTokens = Math.max(inputTokens + outputTokens, Number(usage.total_tokens ?? usage.totalTokens ?? 0) || 0);
    return { inputTokens, outputTokens, totalTokens };
}

/**
 * Registra uma chamada real de LLM (sucesso, cache-hit ou erro)
 */
function recordAiCall({
    provider = 'unknown',
    providerName = '',
    model = '',
    stage = 'general',
    project = '',
    usage = {},
    cached = false,
    cacheSource = null,
    status = 'ok',
    errorCode = null,
    ruleId = null,
    latencyMs = 0
} = {}, options = {}) {
    const telemetryDir = options.telemetryDir || DEFAULT_TELEMETRY_DIR;
    const pricingPath = options.pricingPath || aiPricing.DEFAULT_PRICING_PATH;
    const { inputTokens, outputTokens, totalTokens } = normalizeUsage(usage);
    const { costUsd, pricing } = aiPricing.estimateCostUsd(provider, model, inputTokens, outputTokens, pricingPath);

    if (cached) {
        // Cache hit = 0 tokens gastos agora, tokens originais economizados (Medido!)
        return appendRecord({
            ts: new Date().toISOString(),
            kind: 'saving',
            strategy: 'cache',
            confidence: 'measured',
            provider: String(provider || 'unknown').toLowerCase(),
            providerName: providerName || provider || 'AI',
            model: model || '',
            stage: stage || 'general',
            project: project || '',
            inputTokens,
            outputTokens,
            savedTokens: totalTokens,
            savedCostUsd: costUsd,
            cacheSource: cacheSource || 'memory',
            pricingKnown: pricing.pricingKnown
        }, telemetryDir);
    }

    return appendRecord({
        ts: new Date().toISOString(),
        kind: 'call',
        provider: String(provider || 'unknown').toLowerCase(),
        providerName: providerName || provider || 'AI',
        model: model || '',
        stage: stage || 'general',
        project: project || '',
        inputTokens,
        outputTokens,
        totalTokens,
        costUsd: status === 'ok' ? costUsd : 0,
        pricingKnown: pricing.pricingKnown,
        status: status === 'error' ? 'error' : 'ok',
        errorCode: errorCode || null,
        ruleId: ruleId || null,
        latencyMs: Math.max(0, Math.round(Number(latencyMs) || 0))
    }, telemetryDir);
}

/**
 * Registra economia por estratégia (reaproveitamento, decisão JEV, contexto cirúrgico)
 * Suporta dedupeKey opcional para evitar inflação em retries repetidos (máx. 1x por janela).
 */
function recordSaving({
    strategy = 'jev',
    confidence = 'estimated',
    provider = 'local',
    providerName = '',
    model = '',
    stage = 'general',
    project = '',
    inputTokens = 0,
    outputTokens = 0,
    savedTokens = 0,
    ruleId = null,
    detail = '',
    dedupeKey = null,
    dedupeWindowMs = 24 * 3600 * 1000
} = {}, options = {}) {
    const telemetryDir = options.telemetryDir || DEFAULT_TELEMETRY_DIR;
    const pricingPath = options.pricingPath || aiPricing.DEFAULT_PRICING_PATH;

    // Deduplicação anti-inflação (ex.: reaproveitamento de arquivo em múltiplos retries no mesmo dia)
    if (dedupeKey) {
        const nowMs = Date.now();
        const existing = readAllRecords(telemetryDir);
        const alreadyLogged = existing.some(r =>
            r.kind === 'saving' &&
            r.dedupeKey === dedupeKey &&
            (nowMs - (Date.parse(r.ts || '') || 0)) < dedupeWindowMs
        );
        if (alreadyLogged) {
            return { skipped: true, reason: 'deduplicated', dedupeKey };
        }
    }

    let inp = Math.max(0, Math.round(Number(inputTokens) || 0));
    let out = Math.max(0, Math.round(Number(outputTokens) || 0));
    let total = Math.max(inp + out, Math.round(Number(savedTokens) || 0));

    if (total === 0) {
        const def = CONSERVATIVE_STAGE_DEFAULTS[stage] || CONSERVATIVE_STAGE_DEFAULTS['jev-decision'];
        inp = def.input;
        out = def.output;
        total = inp + out;
    } else if (inp === 0 && out === 0) {
        inp = Math.round(total * 0.65);
        out = total - inp;
    }

    const { costUsd, pricing } = aiPricing.estimateCostUsd(provider, model, inp, out, pricingPath);

    return appendRecord({
        ts: new Date().toISOString(),
        kind: 'saving',
        strategy, // 'cache' | 'research-reuse' | 'jev' | 'surgical-context'
        confidence: confidence === 'measured' ? 'measured' : 'estimated',
        provider: String(provider || 'local').toLowerCase(),
        providerName: providerName || provider || 'AI',
        model: model || '',
        stage: stage || 'general',
        project: project || '',
        inputTokens: inp,
        outputTokens: out,
        savedTokens: total,
        savedCostUsd: costUsd,
        pricingKnown: pricing.pricingKnown,
        ruleId: ruleId || null,
        dedupeKey: dedupeKey || null,
        detail: String(detail || '').slice(0, 140)
    }, telemetryDir);
}

/**
 * Registra chamada recebida de uma IDE conectada via MCP (VS Code + Copilot, Visual Studio Pro, Claude, Cursor, etc.)
 * Grava apenas metadados numéricos (zero prompts/código) em um único registro atômico.
 */
function recordIdeMcpEvent({
    client = 'IDE (MCP)',
    clientRaw = '',
    clientVersion = '',
    tool = 'get_project_context',
    project = '',
    deliveredTokens = 0,
    baselineTokens = 0,
    savedTokens = 0,
    detail = ''
} = {}, options = {}) {
    const telemetryDir = options.telemetryDir || DEFAULT_TELEMETRY_DIR;
    const pricingPath = options.pricingPath || aiPricing.DEFAULT_PRICING_PATH;
    const delivered = Math.max(0, Math.round(Number(deliveredTokens) || 0));
    const saved = Math.max(0, Math.round(Number(savedTokens) || 0));
    const baseline = Math.max(delivered + saved, Math.round(Number(baselineTokens) || 0));

    // Custo de referência conservador (input tokens evitados na IDE)
    const { costUsd, pricing } = aiPricing.estimateCostUsd('local', '', saved, 0, pricingPath);

    return appendRecord({
        ts: new Date().toISOString(),
        kind: 'ide-mcp',
        strategy: 'ide-mcp',
        confidence: 'estimated',
        provider: 'ide-mcp',
        providerName: client || 'IDE (MCP)',
        client: client || 'IDE (MCP)',
        clientRaw: String(clientRaw || '').slice(0, 60),
        clientVersion: String(clientVersion || '').slice(0, 30),
        model: tool || 'mcp',
        tool: tool || 'get_project_context',
        stage: `ide-mcp-${tool || 'context'}`,
        project: project || '',
        inputTokens: delivered,
        outputTokens: 0,
        deliveredTokens: delivered,
        baselineTokens: baseline,
        savedTokens: saved,
        savedCostUsd: costUsd,
        pricingKnown: pricing.pricingKnown,
        detail: String(detail || '').slice(0, 140)
    }, telemetryDir);
}

/**
 * Registra consumo real de codificação capturado via Proxy ACP (`session/update` -> `usage_update`).
 * Entra como `kind: 'call'` (`source: 'ide-acp'`) para somar nos KPIs de consumo real (`🟢 Medido`)
 * e também alimenta o resumo dedicado `summary.ideAcp`. Zero prompts/código gravados.
 */
function recordIdeAcpUsage({
    agent = 'ACP Agent',
    client = '',
    model = '',
    project = '',
    sessionId = '',
    deltaTokens = 0,
    contextUsed = 0,
    contextSize = null,
    deltaCostUsd = 0,
    currency = 'USD'
} = {}, options = {}) {
    const telemetryDir = options.telemetryDir || DEFAULT_TELEMETRY_DIR;
    const tokens = Math.max(0, Math.round(Number(deltaTokens) || 0));
    const cost = Math.max(0, Number(deltaCostUsd) || 0);
    if (tokens === 0 && cost === 0) return null;

    const used = Math.max(0, Math.round(Number(contextUsed) || 0));
    const size = (typeof contextSize === 'number' && Number.isFinite(contextSize) && contextSize > 0)
        ? Math.round(contextSize)
        : null;
    const agentLabel = String(agent || 'ACP Agent').slice(0, 48);
    const clientLabel = String(client || '').slice(0, 48);

    return appendRecord({
        ts: new Date().toISOString(),
        kind: 'call',
        source: 'ide-acp',
        provider: 'ide-acp',
        providerName: agentLabel,
        agent: agentLabel,
        client: clientLabel,
        model: String(model || agentLabel).slice(0, 64),
        stage: 'ide-acp-coding',
        project: String(project || '').trim(),
        sessionId: String(sessionId || '').slice(0, 64),
        inputTokens: tokens,
        outputTokens: 0,
        totalTokens: tokens,
        contextUsed: used,
        contextSize: size,
        costUsd: round6(cost),
        currency: String(currency || 'USD').toUpperCase(),
        pricingKnown: cost > 0,
        status: 'ok',
        errorCode: null,
        ruleId: null,
        latencyMs: 0
    }, telemetryDir);
}

/**
 * Remove os arquivos JSONL de telemetria local (ação explícita do usuário)
 */
function clearLedger(telemetryDir = DEFAULT_TELEMETRY_DIR) {
    let removedFiles = 0;
    try {
        if (fs.existsSync(telemetryDir)) {
            const files = fs.readdirSync(telemetryDir).filter(f => /^usage-\d{4}-\d{2}\.jsonl$/.test(f));
            for (const f of files) {
                try {
                    fs.unlinkSync(path.join(telemetryDir, f));
                    removedFiles++;
                } catch (_) {}
            }
        }
        if (onEventListener) {
            try { onEventListener({ kind: 'cleared', ts: new Date().toISOString() }); } catch (_) {}
        }
    } catch (_) {}
    return { removedFiles };
}

/**
 * Registra falha recuperada automaticamente (auto max_tokens, reparo JSON, retry 429)
 * Sem valor em dinheiro para não inflar a economia.
 */
function recordRecovery({
    recoveryType = 'auto-max-tokens',
    provider = 'unknown',
    providerName = '',
    model = '',
    stage = 'general',
    project = '',
    detail = ''
} = {}, options = {}) {
    const telemetryDir = options.telemetryDir || DEFAULT_TELEMETRY_DIR;
    return appendRecord({
        ts: new Date().toISOString(),
        kind: 'recovery',
        recoveryType,
        provider: String(provider || 'unknown').toLowerCase(),
        providerName: providerName || provider || 'AI',
        model: model || '',
        stage: stage || 'general',
        project: project || '',
        detail: String(detail || '').slice(0, 140)
    }, telemetryDir);
}

/**
 * Lê todos os eventos JSONL do diretório de telemetria
 */
function readAllRecords(telemetryDir = DEFAULT_TELEMETRY_DIR) {
    if (!fs.existsSync(telemetryDir)) return [];
    const files = fs.readdirSync(telemetryDir)
        .filter(f => /^usage-\d{4}-\d{2}\.jsonl$/.test(f))
        .sort();

    const records = [];
    for (const file of files) {
        try {
            const content = fs.readFileSync(path.join(telemetryDir, file), 'utf-8');
            const lines = content.split('\n');
            for (const line of lines) {
                const trimmed = line.trim();
                if (!trimmed) continue;
                try {
                    records.push(JSON.parse(trimmed));
                } catch (_) {}
            }
        } catch (_) {}
    }
    return records;
}

function resolveTimeZone(tz) {
    const candidate = typeof tz === 'string' ? tz.trim() : '';
    if (candidate && candidate.length <= 64) {
        try {
            new Intl.DateTimeFormat('en-US', { timeZone: candidate });
            return candidate;
        } catch (_) {}
    }
    try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
    } catch (_) {
        return 'UTC';
    }
}

function getDatePartsInTz(dateInput, timeZone) {
    const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
    if (Number.isNaN(d.getTime())) return null;
    const tz = resolveTimeZone(timeZone);
    try {
        const parts = new Intl.DateTimeFormat('en-US', {
            timeZone: tz,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hourCycle: 'h23'
        }).formatToParts(d);
        const map = {};
        for (const p of parts) {
            if (p.type !== 'literal') map[p.type] = p.value;
        }
        return {
            year: map.year,
            month: map.month,
            day: map.day,
            hour: Number(map.hour) || 0,
            minute: Number(map.minute) || 0,
            second: Number(map.second) || 0
        };
    } catch (_) {
        return {
            year: String(d.getFullYear()),
            month: String(d.getMonth() + 1).padStart(2, '0'),
            day: String(d.getDate()).padStart(2, '0'),
            hour: d.getHours(),
            minute: d.getMinutes(),
            second: d.getSeconds()
        };
    }
}

function formatDateKeyInTz(dateInput, timeZone) {
    const p = getDatePartsInTz(dateInput, timeZone);
    return p ? `${p.year}-${p.month}-${p.day}` : '';
}

function formatMonthKeyInTz(dateInput, timeZone) {
    const p = getDatePartsInTz(dateInput, timeZone);
    return p ? `${p.year}-${p.month}` : '';
}

function formatTzOffsetLabel(timeZone, refDate = new Date()) {
    const tz = resolveTimeZone(timeZone);
    try {
        const parts = new Intl.DateTimeFormat('en-US', {
            timeZone: tz,
            timeZoneName: 'shortOffset'
        }).formatToParts(refDate);
        const tzPart = parts.find(p => p.type === 'timeZoneName');
        if (tzPart && tzPart.value) {
            return tzPart.value.replace(/^GMT/, 'UTC');
        }
    } catch (_) {}
    return 'UTC';
}

function getStartOfTodayMsInTz(timeZone, nowMs = Date.now()) {
    const tz = resolveTimeZone(timeZone);
    const p = getDatePartsInTz(nowMs, tz);
    if (!p) {
        const d = new Date(nowMs);
        d.setHours(0, 0, 0, 0);
        return d.getTime();
    }
    const elapsedTodayMs = ((p.hour * 3600) + (p.minute * 60) + p.second) * 1000 + (nowMs % 1000);
    return nowMs - elapsedTodayMs;
}

function parsePeriodDays(period) {
    const p = String(period || '30d').toLowerCase().trim();
    if (p === 'today' || p === '1d') return 1;
    if (p === '7d') return 7;
    if (p === '30d') return 30;
    if (p === '90d') return 90;
    if (p === 'all') return null;
    const m = p.match(/^(\d+)d$/);
    return m ? parseInt(m[1], 10) : 30;
}

function getPeriodWindow(period, timeZone) {
    const p = String(period || '30d').toLowerCase().trim();
    const now = Date.now();
    if (p === 'today') {
        const cutoffMs = getStartOfTodayMsInTz(timeZone, now);
        return { days: 1, cutoffMs, prevCutoffMs: cutoffMs - 86400 * 1000 };
    }
    const days = parsePeriodDays(p);
    const cutoffMs = days ? (now - days * 86400 * 1000) : 0;
    const prevCutoffMs = days ? (cutoffMs - days * 86400 * 1000) : 0;
    return { days, cutoffMs, prevCutoffMs };
}

/**
 * Agrega resumo completo para o Painel de Economia & Consumo de IA
 */
function getSummary({ period = '30d', project = 'all', provider = 'all', tz = '' } = {}, options = {}) {
    const telemetryDir = options.telemetryDir || DEFAULT_TELEMETRY_DIR;
    const pricingPath = options.pricingPath || aiPricing.DEFAULT_PRICING_PATH;
    const pricingCfg = aiPricing.loadPricingConfig(pricingPath);
    const allRecords = readAllRecords(telemetryDir);
    const timeZone = resolveTimeZone(tz || options.timeZone);
    const timeZoneOffset = formatTzOffsetLabel(timeZone);

    const { days, cutoffMs, prevCutoffMs } = getPeriodWindow(period, timeZone);

    // Lista de projetos e provedores disponíveis para filtros
    const projectsSet = new Set();
    const providersSet = new Set();
    for (const r of allRecords) {
        if (r.project) projectsSet.add(r.project);
        if (r.provider && r.provider !== 'local') providersSet.add(r.provider);
    }

    const matchesScope = (r) => {
        if (project && project !== 'all' && r.project !== project) return false;
        if (provider && provider !== 'all' && r.provider !== String(provider).toLowerCase()) return false;
        return true;
    };

    const currentRecords = [];
    const prevRecords = [];
    let todayTokens = 0;
    let todayCostUsd = 0;
    let monthCostUsd = 0;

    const nowMs = Date.now();
    const startOfTodayMs = getStartOfTodayMsInTz(timeZone, nowMs);
    const todayPrefix = formatDateKeyInTz(nowMs, timeZone);
    const monthPrefix = formatMonthKeyInTz(nowMs, timeZone);

    for (const r of allRecords) {
        const tsMs = Date.parse(r.ts || '') || 0;
        const monthStr = tsMs
            ? formatMonthKeyInTz(tsMs, timeZone)
            : (r.ts || '').slice(0, 7);

        if (r.kind === 'call' && r.status === 'ok') {
            if (tsMs >= startOfTodayMs) {
                todayTokens += Number(r.totalTokens) || 0;
                todayCostUsd += Number(r.costUsd) || 0;
            }
            if (monthStr === monthPrefix) {
                monthCostUsd += Number(r.costUsd) || 0;
            }
        }

        if (!matchesScope(r)) continue;
        if (!days || tsMs >= cutoffMs) {
            currentRecords.push(r);
        } else if (tsMs >= prevCutoffMs && tsMs < cutoffMs) {
            prevRecords.push(r);
        }
    }

    // Agregação principal
    let consumedTokens = 0;
    let consumedInputTokens = 0;
    let consumedOutputTokens = 0;
    let consumedCostUsd = 0;
    let totalCalls = 0;
    let errorCalls = 0;

    let savedTokensMeasured = 0;
    let savedCostMeasuredUsd = 0;
    let savedTokensEstimated = 0;
    let savedCostEstimatedUsd = 0;
    let recoveryCount = 0;

    const strategies = {
        cache: { id: 'cache', confidence: 'measured', count: 0, tokens: 0, costUsd: 0 },
        'research-reuse': { id: 'research-reuse', confidence: 'measured', count: 0, tokens: 0, costUsd: 0 },
        jev: { id: 'jev', confidence: 'estimated', count: 0, tokens: 0, costUsd: 0 },
        'surgical-context': { id: 'surgical-context', confidence: 'estimated', count: 0, tokens: 0, costUsd: 0 },
        'ide-mcp': { id: 'ide-mcp', confidence: 'estimated', count: 0, tokens: 0, costUsd: 0 }
    };

    const ideMcpClientsMap = new Map();
    const ideMcpToolsMap = new Map();
    const ideMcpProjectsSet = new Set();
    let ideMcpTotalCalls = 0;
    let ideMcpDeliveredTokens = 0;
    let ideMcpSavedTokens = 0;
    let ideMcpSavedCostUsd = 0;
    let ideMcpLastSeen = null;

    const ideAcpAgentsMap = new Map();
    const ideAcpProjectsSet = new Set();
    let ideAcpTotalEvents = 0;
    let ideAcpTotalTokens = 0;
    let ideAcpTotalCostUsd = 0;
    let ideAcpLastSeen = null;

    const byDayMap = new Map();
    const byModelMap = new Map();

    const ensureDay = (day) => {
        if (!byDayMap.has(day)) {
            byDayMap.set(day, { date: day, consumedTokens: 0, savedTokens: 0, costUsd: 0, savedCostUsd: 0, calls: 0 });
        }
        return byDayMap.get(day);
    };

    const ensureModelRow = (prov, provName, mod) => {
        const key = `${prov}::${mod || '(default)'}`;
        if (!byModelMap.has(key)) {
            byModelMap.set(key, {
                provider: prov,
                providerName: provName || prov,
                model: mod || '(default)',
                calls: 0,
                inputTokens: 0,
                outputTokens: 0,
                totalTokens: 0,
                cacheHits: 0,
                errors: 0,
                costUsd: 0,
                savedTokens: 0
            });
        }
        return byModelMap.get(key);
    };

    for (const r of currentRecords) {
        const tsMs = Date.parse(r.ts || '') || 0;
        const day = (tsMs ? formatDateKeyInTz(tsMs, timeZone) : (r.ts || '').slice(0, 10)) || todayPrefix;
        const dayBucket = ensureDay(day);

        if (r.kind === 'call') {
            totalCalls++;
            const row = ensureModelRow(r.provider, r.providerName, r.model);
            row.calls++;
            if (r.status === 'error') {
                errorCalls++;
                row.errors++;
            } else {
                const inp = Number(r.inputTokens) || 0;
                const out = Number(r.outputTokens) || 0;
                const tot = Number(r.totalTokens) || (inp + out);
                const cost = Number(r.costUsd) || 0;
                consumedInputTokens += inp;
                consumedOutputTokens += out;
                consumedTokens += tot;
                consumedCostUsd += cost;
                dayBucket.consumedTokens += tot;
                dayBucket.costUsd += cost;
                dayBucket.calls++;
                row.inputTokens += inp;
                row.outputTokens += out;
                row.totalTokens += tot;
                row.costUsd += cost;

                if (r.source === 'ide-acp' || r.provider === 'ide-acp') {
                    const agentName = r.agent || r.providerName || 'ACP Agent';
                    ideAcpTotalEvents++;
                    ideAcpTotalTokens += tot;
                    ideAcpTotalCostUsd += cost;
                    if (r.project) ideAcpProjectsSet.add(r.project);
                    if (r.ts && (!ideAcpLastSeen || r.ts > ideAcpLastSeen)) {
                        ideAcpLastSeen = r.ts;
                    }
                    if (!ideAcpAgentsMap.has(agentName)) {
                        ideAcpAgentsMap.set(agentName, {
                            name: agentName,
                            events: 0,
                            tokens: 0,
                            costUsd: 0,
                            projects: [],
                            lastSeen: r.ts || null
                        });
                    }
                    const aRow = ideAcpAgentsMap.get(agentName);
                    aRow.events++;
                    aRow.tokens += tot;
                    aRow.costUsd += cost;
                    if (r.project && !aRow.projects.includes(r.project)) aRow.projects.push(r.project);
                    if (r.ts && (!aRow.lastSeen || r.ts > aRow.lastSeen)) aRow.lastSeen = r.ts;
                }
            }
        } else if (r.kind === 'saving') {
            const toks = Number(r.savedTokens) || 0;
            const cost = Number(r.savedCostUsd) || 0;
            if (r.confidence === 'measured') {
                savedTokensMeasured += toks;
                savedCostMeasuredUsd += cost;
            } else {
                savedTokensEstimated += toks;
                savedCostEstimatedUsd += cost;
            }
            dayBucket.savedTokens += toks;
            dayBucket.savedCostUsd += cost;

            const stratKey = strategies[r.strategy] ? r.strategy : 'jev';
            strategies[stratKey].count++;
            strategies[stratKey].tokens += toks;
            strategies[stratKey].costUsd += cost;

            if (r.strategy === 'cache' && r.provider) {
                const row = ensureModelRow(r.provider, r.providerName, r.model);
                row.cacheHits++;
                row.savedTokens += toks;
            }
        } else if (r.kind === 'ide-mcp') {
            const delivered = Number(r.deliveredTokens || r.inputTokens) || 0;
            const saved = Number(r.savedTokens) || 0;
            const cost = Number(r.savedCostUsd) || 0;
            const clientName = r.client || r.providerName || 'IDE (MCP)';
            const toolName = r.tool || r.model || 'get_project_context';

            ideMcpTotalCalls++;
            ideMcpDeliveredTokens += delivered;
            ideMcpSavedTokens += saved;
            ideMcpSavedCostUsd += cost;
            if (r.project) ideMcpProjectsSet.add(r.project);
            if (r.ts && (!ideMcpLastSeen || r.ts > ideMcpLastSeen)) {
                ideMcpLastSeen = r.ts;
            }

            if (saved > 0) {
                savedTokensEstimated += saved;
                savedCostEstimatedUsd += cost;
                dayBucket.savedTokens += saved;
                dayBucket.savedCostUsd += cost;
            }
            strategies['ide-mcp'].count++;
            strategies['ide-mcp'].tokens += saved;
            strategies['ide-mcp'].costUsd += cost;

            if (!ideMcpClientsMap.has(clientName)) {
                ideMcpClientsMap.set(clientName, {
                    name: clientName,
                    calls: 0,
                    deliveredTokens: 0,
                    savedTokens: 0,
                    projects: [],
                    lastSeen: r.ts || null
                });
            }
            const cRow = ideMcpClientsMap.get(clientName);
            cRow.calls++;
            cRow.deliveredTokens += delivered;
            cRow.savedTokens += saved;
            if (r.project && !cRow.projects.includes(r.project)) cRow.projects.push(r.project);
            if (r.ts && (!cRow.lastSeen || r.ts > cRow.lastSeen)) cRow.lastSeen = r.ts;

            if (!ideMcpToolsMap.has(toolName)) {
                ideMcpToolsMap.set(toolName, { tool: toolName, calls: 0, deliveredTokens: 0, savedTokens: 0 });
            }
            const tRow = ideMcpToolsMap.get(toolName);
            tRow.calls++;
            tRow.deliveredTokens += delivered;
            tRow.savedTokens += saved;
        } else if (r.kind === 'recovery') {
            recoveryCount++;
        }
    }

    // Comparativo com período anterior (para tendência)
    let prevCostUsd = 0;
    let prevConsumedTokens = 0;
    for (const r of prevRecords) {
        if (r.kind === 'call' && r.status === 'ok') {
            prevCostUsd += Number(r.costUsd) || 0;
            prevConsumedTokens += Number(r.totalTokens) || 0;
        }
    }

    const totalSavedTokens = savedTokensMeasured + savedTokensEstimated;
    const totalSavedCostUsd = savedCostMeasuredUsd + savedCostEstimatedUsd;
    const denominator = consumedTokens + totalSavedTokens;
    const efficiencyPct = denominator > 0 ? Math.round((totalSavedTokens / denominator) * 100) : 0;

    const costDeltaPct = prevCostUsd > 0
        ? Math.round(((consumedCostUsd - prevCostUsd) / prevCostUsd) * 100)
        : null;

    const byDay = Array.from(byDayMap.values()).sort((a, b) => a.date.localeCompare(b.date));
    const byModel = Array.from(byModelMap.values()).sort((a, b) => b.totalTokens - a.totalTokens);
    const recent = currentRecords.slice(-30).reverse();

    const budgetUsd = Number(pricingCfg.monthlyBudgetUsd) || 0;
    const budgetPct = budgetUsd > 0 ? Math.round((monthCostUsd / budgetUsd) * 100) : null;

    return {
        period,
        timeZone,
        timeZoneOffset,
        filters: {
            project,
            provider,
            availableProjects: Array.from(projectsSet).sort(),
            availableProviders: Array.from(providersSet).sort()
        },
        totals: {
            consumedTokens,
            consumedInputTokens,
            consumedOutputTokens,
            consumedCostUsd: round6(consumedCostUsd),
            totalCalls,
            errorCalls,
            savedTokens: totalSavedTokens,
            savedTokensMeasured,
            savedTokensEstimated,
            savedCostUsd: round6(totalSavedCostUsd),
            savedCostMeasuredUsd: round6(savedCostMeasuredUsd),
            savedCostEstimatedUsd: round6(savedCostEstimatedUsd),
            efficiencyPct,
            recoveryCount,
            costDeltaPct,
            prevConsumedTokens
        },
        today: {
            tokens: todayTokens,
            costUsd: round6(todayCostUsd)
        },
        budget: {
            monthlyBudgetUsd: budgetUsd,
            monthCostUsd: round6(monthCostUsd),
            pct: budgetPct,
            alertTriggered: budgetPct !== null && budgetPct >= 80
        },
        pricing: {
            brlRate: pricingCfg.brlRate,
            updatedAt: pricingCfg.updatedAt,
            persistCache: pricingCfg.persistCache !== false,
            providerConsoles: pricingCfg.providerConsoles || {}
        },
        strategies: Object.values(strategies).map(s => ({
            ...s,
            costUsd: round6(s.costUsd)
        })),
        ideMcp: {
            connected: ideMcpTotalCalls > 0,
            totalCalls: ideMcpTotalCalls,
            deliveredTokens: ideMcpDeliveredTokens,
            savedTokens: ideMcpSavedTokens,
            savedCostUsd: round6(ideMcpSavedCostUsd),
            lastSeen: ideMcpLastSeen,
            projects: Array.from(ideMcpProjectsSet).sort(),
            clients: Array.from(ideMcpClientsMap.values()).sort((a, b) => b.calls - a.calls),
            tools: Array.from(ideMcpToolsMap.values()).sort((a, b) => b.calls - a.calls)
        },
        ideAcp: {
            connected: ideAcpTotalEvents > 0,
            totalEvents: ideAcpTotalEvents,
            totalTokens: ideAcpTotalTokens,
            totalCostUsd: round6(ideAcpTotalCostUsd),
            lastSeen: ideAcpLastSeen,
            projects: Array.from(ideAcpProjectsSet).sort(),
            agents: Array.from(ideAcpAgentsMap.values())
                .map(a => ({ ...a, costUsd: round6(a.costUsd) }))
                .sort((a, b) => b.tokens - a.tokens)
        },
        byDay: byDay.map(d => ({
            ...d,
            costUsd: round6(d.costUsd),
            savedCostUsd: round6(d.savedCostUsd)
        })),
        byModel: byModel.map(m => ({
            ...m,
            costUsd: round6(m.costUsd)
        })),
        recent
    };
}

function round6(n) {
    return Math.round((Number(n) || 0) * 1_000_000) / 1_000_000;
}

/**
 * Exporta registros filtrados em CSV limpo (zero prompts/código)
 */
function exportCsv({ period = '30d', project = 'all', provider = 'all', tz = '' } = {}, options = {}) {
    const timeZone = resolveTimeZone(tz || options.timeZone);
    const summary = getSummary({ period, project, provider, tz: timeZone }, options);
    const header = [
        'timestamp', 'local_date', 'timezone', 'kind', 'strategy', 'confidence', 'provider', 'model',
        'stage', 'project', 'input_tokens', 'output_tokens', 'total_or_saved_tokens',
        'cost_or_saved_usd', 'status', 'error_code', 'rule_id'
    ].join(',');

    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const allRecords = readAllRecords(options.telemetryDir || DEFAULT_TELEMETRY_DIR);
    const { days, cutoffMs } = getPeriodWindow(period, timeZone);

    const rows = [header];
    for (const r of allRecords) {
        const tsMs = Date.parse(r.ts || '') || 0;
        if (days && tsMs < cutoffMs) continue;
        if (project && project !== 'all' && r.project !== project) continue;
        if (provider && provider !== 'all' && r.provider !== String(provider).toLowerCase()) continue;

        const localDate = tsMs ? formatDateKeyInTz(tsMs, timeZone) : (r.ts || '').slice(0, 10);
        rows.push([
            esc(r.ts),
            esc(localDate),
            esc(timeZone),
            esc(r.kind),
            esc(r.strategy || r.recoveryType || ''),
            esc(r.confidence || ''),
            esc(r.provider || ''),
            esc(r.model || ''),
            esc(r.stage || ''),
            esc(r.project || ''),
            r.inputTokens || 0,
            r.outputTokens || 0,
            (r.kind === 'saving' || r.kind === 'ide-mcp') ? (r.savedTokens || 0) : (r.totalTokens || 0),
            (r.kind === 'saving' || r.kind === 'ide-mcp') ? (r.savedCostUsd || 0) : (r.costUsd || 0),
            esc(r.status || 'ok'),
            esc(r.errorCode || ''),
            esc(r.ruleId || '')
        ].join(','));
    }
    return { csv: rows.join('\n') + '\n', count: rows.length - 1, summary };
}

module.exports = {
    DEFAULT_TELEMETRY_DIR,
    resolveTimeZone,
    formatDateKeyInTz,
    formatMonthKeyInTz,
    formatTzOffsetLabel,
    setOnEventListener,
    recordAiCall,
    recordSaving,
    recordIdeMcpEvent,
    recordIdeAcpUsage,
    recordRecovery,
    readAllRecords,
    getSummary,
    exportCsv,
    clearLedger
};
