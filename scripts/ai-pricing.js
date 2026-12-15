/**
 * AI SECOND BRAIN — AI Pricing & Budget Settings Engine
 *
 * Calcula custos estimados de inferência (USD/BRL) com base em:
 * 1. Preços dinâmicos descobertos via API (ex.: OpenRouter)
 * 2. Tabela local editável em config/ai-pricing.json (sem valores fixos na UI)
 * 3. Modelos locais (Ollama) sempre com custo $0.00
 */

const fs = require('fs');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const DEFAULT_PRICING_PATH = path.join(ROOT_DIR, 'config', 'ai-pricing.json');

// Preços dinâmicos recebidos em tempo real (ex.: campo pricing dos modelos do OpenRouter)
const dynamicModelPrices = new Map();

function getLocalDateStr(d = new Date()) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function loadPricingConfig(pricingPath = DEFAULT_PRICING_PATH) {
    const fallback = {
        updatedAt: getLocalDateStr(),
        currency: 'USD',
        brlRate: 5.5,
        monthlyBudgetUsd: 0,
        persistCache: true,
        providerConsoles: {},
        models: {}
    };
    try {
        if (fs.existsSync(pricingPath)) {
            const parsed = JSON.parse(fs.readFileSync(pricingPath, 'utf-8'));
            return {
                ...fallback,
                ...parsed,
                providerConsoles: { ...fallback.providerConsoles, ...(parsed.providerConsoles || {}) },
                models: { ...(parsed.models || {}) }
            };
        }
    } catch (_) {}
    return fallback;
}

function savePricingConfig(updates = {}, pricingPath = DEFAULT_PRICING_PATH) {
    const current = loadPricingConfig(pricingPath);
    const next = {
        ...current,
        updatedAt: getLocalDateStr()
    };

    if (updates.brlRate !== undefined) {
        const rate = parseFloat(updates.brlRate);
        if (!isNaN(rate) && rate > 0 && rate < 1000) next.brlRate = Math.round(rate * 100) / 100;
    }
    if (updates.monthlyBudgetUsd !== undefined) {
        const budget = parseFloat(updates.monthlyBudgetUsd);
        if (!isNaN(budget) && budget >= 0) next.monthlyBudgetUsd = Math.round(budget * 100) / 100;
    }
    if (updates.persistCache !== undefined) {
        next.persistCache = !!updates.persistCache;
    }
    if (updates.models && typeof updates.models === 'object') {
        const merged = { ...current.models };
        for (const [k, v] of Object.entries(updates.models)) {
            if (!k || !v || typeof v !== 'object') continue;
            const inp = parseFloat(v.inputPer1M);
            const out = parseFloat(v.outputPer1M);
            if (!isNaN(inp) && inp >= 0 && !isNaN(out) && out >= 0) {
                merged[k.trim()] = {
                    inputPer1M: inp,
                    outputPer1M: out,
                    source: v.source || 'user'
                };
            }
        }
        next.models = merged;
    }

    fs.mkdirSync(path.dirname(pricingPath), { recursive: true });
    fs.writeFileSync(pricingPath, JSON.stringify(next, null, 2) + '\n', 'utf-8');
    return next;
}

/**
 * Registra preço dinâmico por 1M de tokens retornado por provedores como OpenRouter.
 */
function registerDynamicPrice(modelId, inputPer1M, outputPer1M, source = 'provider-api') {
    if (!modelId) return;
    const inp = Number(inputPer1M);
    const out = Number(outputPer1M);
    if (!isNaN(inp) && inp >= 0 && !isNaN(out) && out >= 0) {
        dynamicModelPrices.set(String(modelId).toLowerCase().trim(), {
            inputPer1M: inp,
            outputPer1M: out,
            source
        });
    }
}

/**
 * Resolve o preço por 1M de tokens para (provider, model).
 */
function resolveModelPricing(provider, model, pricingPath = DEFAULT_PRICING_PATH) {
    const prov = String(provider || '').toLowerCase().trim();
    const rawModel = String(model || '').toLowerCase().trim();
    const shortModel = rawModel.includes('/') ? rawModel.split('/').pop() : rawModel;

    // 1. Ollama local é sempre $0.00
    if (prov === 'ollama') {
        return { inputPer1M: 0, outputPer1M: 0, source: 'local-free', pricingKnown: true };
    }

    // 2. Modelos explicitamente gratuitos (ex.: OpenRouter :free)
    if (rawModel.endsWith(':free')) {
        return { inputPer1M: 0, outputPer1M: 0, source: 'free-tier', pricingKnown: true };
    }

    // 3. Preço dinâmico vindo da API do provedor
    if (dynamicModelPrices.has(rawModel)) {
        return { ...dynamicModelPrices.get(rawModel), pricingKnown: true };
    }
    if (dynamicModelPrices.has(shortModel)) {
        return { ...dynamicModelPrices.get(shortModel), pricingKnown: true };
    }

    // 4. Tabela local editável (match exato -> match por prefixo mais longo)
    const cfg = loadPricingConfig(pricingPath);
    const entries = Object.entries(cfg.models || {});
    for (const [key, val] of entries) {
        const k = key.toLowerCase().trim();
        if (k === rawModel || k === shortModel) {
            return {
                inputPer1M: Number(val.inputPer1M) || 0,
                outputPer1M: Number(val.outputPer1M) || 0,
                source: val.source || 'reference',
                pricingKnown: true
            };
        }
    }

    // Match por prefixo / substring mais específico
    let bestMatch = null;
    let bestLen = 0;
    for (const [key, val] of entries) {
        const k = key.toLowerCase().trim();
        if (k.length > bestLen && (shortModel.includes(k) || rawModel.includes(k))) {
            bestLen = k.length;
            bestMatch = {
                inputPer1M: Number(val.inputPer1M) || 0,
                outputPer1M: Number(val.outputPer1M) || 0,
                source: val.source || 'reference',
                pricingKnown: true
            };
        }
    }

    if (bestMatch) return bestMatch;

    return { inputPer1M: 0, outputPer1M: 0, source: 'unknown', pricingKnown: false };
}

/**
 * Calcula custo estimado em USD para um volume de tokens de entrada e saída.
 */
function estimateCostUsd(provider, model, inputTokens = 0, outputTokens = 0, pricingPath = DEFAULT_PRICING_PATH) {
    const pricing = resolveModelPricing(provider, model, pricingPath);
    const inp = Math.max(0, Number(inputTokens) || 0);
    const out = Math.max(0, Number(outputTokens) || 0);
    const costUsd = ((inp / 1_000_000) * pricing.inputPer1M) + ((out / 1_000_000) * pricing.outputPer1M);
    return {
        costUsd: Math.round(costUsd * 1_000_000) / 1_000_000,
        pricing
    };
}

module.exports = {
    DEFAULT_PRICING_PATH,
    loadPricingConfig,
    savePricingConfig,
    registerDynamicPrice,
    resolveModelPricing,
    estimateCostUsd
};
