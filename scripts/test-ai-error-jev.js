/**
 * AI SECOND BRAIN — Unit Tests for JEV AI Error Decision Provider & Bilingual Research Prompts
 * Run: node scripts/test-ai-error-jev.js
 */

const assert = require('assert');
const { IDecisionProvider } = require('./decision-provider');
const {
    AiErrorDecisionProvider,
    defaultAiErrorDecisionProvider,
    createClassifiedAiError,
    formatAiErrorResponse
} = require('./ai-error-decision-provider');
const aiGateway = require('./ai-gateway');

// 1. Herança JEV canônica
assert(defaultAiErrorDecisionProvider instanceof IDecisionProvider, 'Must extend IDecisionProvider');
assert(defaultAiErrorDecisionProvider instanceof AiErrorDecisionProvider, 'Must be AiErrorDecisionProvider');

const cases = [
    {
        name: '402 Insufficient credits (OpenRouter)',
        state: { statusCode: 402, rawMessage: 'Insufficient credits. This account never purchased credits.', provider: 'openrouter', providerName: 'OpenRouter', model: 'anthropic/claude-3.5-sonnet' },
        expectCode: 'INSUFFICIENT_CREDITS',
        expectRule: 'JEV-ERR-CREDITS-402',
        expectDecision: 'ADD_CREDITS',
        ptContains: 'Créditos ou cota esgotados',
        enContains: 'Insufficient credits'
    },
    {
        name: '429 OpenAI insufficient_quota (billing)',
        state: { statusCode: 429, rawMessage: 'You exceeded your current quota, please check your plan and billing details.', provider: 'openai', providerName: 'OpenAI', model: 'gpt-4o' },
        expectCode: 'INSUFFICIENT_CREDITS',
        expectRule: 'JEV-ERR-CREDITS-QUOTA',
        expectDecision: 'ADD_CREDITS',
        ptContains: 'não possui créditos',
        enContains: 'does not have enough credits'
    },
    {
        name: '429 Groq daily quota (retryAfter > 60)',
        state: { statusCode: 429, rawMessage: 'Rate limit reached for model llama-3.3-70b-versatile on tokens per day (TPD)', retryAfter: 1200, provider: 'groq', providerName: 'Groq Cloud', model: 'llama-3.3-70b-versatile' },
        expectCode: 'QUOTA_EXHAUSTED',
        expectRule: 'JEV-ERR-QUOTA-DAILY',
        expectDecision: 'SWITCH_MODEL',
        ptContains: 'Cota de uso esgotada',
        enContains: 'Usage quota exhausted'
    },
    {
        name: '429 Temporary rate limit',
        state: { statusCode: 429, rawMessage: 'Too many requests, please slow down (RPM)', retryAfter: 15, provider: 'groq', providerName: 'Groq Cloud', model: 'llama-3.1-8b-instant' },
        expectCode: 'RATE_LIMIT',
        expectRule: 'JEV-ERR-RATE-LIMIT-429',
        expectDecision: 'RETRY_BACKOFF',
        ptContains: 'Limite temporário',
        enContains: 'Temporary rate limit'
    },
    {
        name: '413 Request too large (Groq TPM)',
        state: { statusCode: 413, rawMessage: 'Request too large for model llama-3.1-8b-instant on tokens per minute (TPM): Limit 6000, Requested 7800', provider: 'groq', providerName: 'Groq Cloud', model: 'llama-3.1-8b-instant' },
        expectCode: 'CONTEXT_OR_PAYLOAD_TOO_LARGE',
        expectRule: 'JEV-ERR-OTPM-LIMIT',
        expectDecision: 'SWITCH_MODEL',
        ptContains: 'NÃO precisa adicionar créditos',
        enContains: 'do NOT need to add credits'
    },
    {
        name: 'Groq OTPM with billing upsell URL must NOT classify as INSUFFICIENT_CREDITS',
        state: {
            statusCode: 413,
            rawMessage: 'Request too large for model `qwen/qwen3.8-27b` in organization `org_123` service tier `on_demand` on output tokens per minute (OTPM): Limit 1000, Requested 3500. The request\'s expected output tokens exceed the enforced limit; reduce max_tokens (or the request\'s expected output) and try again. Need more tokens? Upgrade to Dev Tier today at https://console.groq.com/settings/billing',
            provider: 'groq',
            providerName: 'Groq Cloud',
            model: 'qwen/qwen3.8-27b'
        },
        expectCode: 'CONTEXT_OR_PAYLOAD_TOO_LARGE',
        expectRule: 'JEV-ERR-OTPM-LIMIT',
        expectDecision: 'SWITCH_MODEL',
        ptContains: 'limite do modelo: 1000 tokens, solicitado: 3500',
        enContains: 'model limit: 1000 tokens, requested: 3500'
    },
    {
        name: '413 Pure payload too large',
        state: { statusCode: 413, rawMessage: 'Payload too large for this endpoint', provider: 'openai', providerName: 'OpenAI', model: 'gpt-4o-mini' },
        expectCode: 'CONTEXT_OR_PAYLOAD_TOO_LARGE',
        expectRule: 'JEV-ERR-CONTEXT-413',
        expectDecision: 'SWITCH_MODEL',
        ptContains: 'Contexto grande demais',
        enContains: 'Request too large'
    },
    {
        name: 'Weak model invalid JSON on decompose',
        state: { errorCode: 'INVALID_JSON', rawMessage: 'Unexpected token A in JSON at position 0', provider: 'groq', providerName: 'Groq Cloud', model: 'gemma2-9b-it', stage: 'decompose' },
        expectCode: 'WEAK_MODEL_OUTPUT',
        expectRule: 'JEV-ERR-WEAK-MODEL-JSON',
        expectDecision: 'SWITCH_MODEL',
        ptContains: 'não conseguiu estruturar',
        enContains: 'could not complete the task properly'
    },
    {
        name: 'Weak model empty response on synthesize',
        state: { errorCode: 'EMPTY_RESPONSE', rawMessage: 'Insufficient synthesis content returned (0 chars)', provider: 'ollama', providerName: 'Ollama', model: 'tinyllama', stage: 'synthesize' },
        expectCode: 'WEAK_MODEL_OUTPUT',
        expectRule: 'JEV-ERR-WEAK-MODEL-EMPTY',
        expectDecision: 'SWITCH_MODEL',
        ptContains: 'resposta vazia ou incompleta',
        enContains: 'empty or incomplete'
    },
    {
        name: '401 Auth error',
        state: { statusCode: 401, rawMessage: 'Invalid API Key provided', provider: 'openai', providerName: 'OpenAI', model: 'gpt-4o-mini' },
        expectCode: 'AUTH_ERROR',
        expectRule: 'JEV-ERR-AUTH-401',
        expectDecision: 'CHECK_API_KEY',
        ptContains: 'Falha de autenticação',
        enContains: 'Authentication failed'
    },
    {
        name: '404 Model deprecated',
        state: { statusCode: 404, rawMessage: 'The model llama3-8b-8192 has been decommissioned', provider: 'groq', providerName: 'Groq Cloud', model: 'llama3-8b-8192' },
        expectCode: 'MODEL_NOT_FOUND',
        expectRule: 'JEV-ERR-MODEL-404',
        expectDecision: 'SWITCH_MODEL',
        ptContains: 'indisponível',
        enContains: 'unavailable'
    },
    {
        name: '503 Provider overloaded',
        state: { statusCode: 503, rawMessage: 'Service temporarily unavailable', provider: 'gemini', providerName: 'Google Gemini', model: 'gemini-2.0-flash' },
        expectCode: 'PROVIDER_OVERLOADED',
        expectRule: 'JEV-ERR-PROVIDER-5XX',
        expectDecision: 'WAIT_PROVIDER',
        ptContains: 'temporariamente instável',
        enContains: 'temporarily overloaded'
    },
    {
        name: 'Ollama offline (ECONNREFUSED)',
        state: { code: 'ECONNREFUSED', rawMessage: 'connect ECONNREFUSED 127.0.0.1:11434', provider: 'ollama', providerName: 'Ollama (Local Offline)', model: 'llama3' },
        expectCode: 'OLLAMA_OFFLINE',
        expectRule: 'JEV-ERR-NETWORK-OLLAMA',
        expectDecision: 'RETRY_NOW',
        ptContains: 'Ollama não está ativo',
        enContains: 'Ollama server is not running'
    },
    {
        name: '408 Timeout',
        state: { statusCode: 408, rawMessage: 'Timeout na requisição (65s)', provider: 'openrouter', providerName: 'OpenRouter', model: 'deepseek/deepseek-r1' },
        expectCode: 'TIMEOUT',
        expectRule: 'JEV-ERR-TIMEOUT-408',
        expectDecision: 'RETRY_NOW',
        ptContains: 'Tempo limite excedido',
        enContains: 'Request timed out'
    },
    {
        name: 'Unknown English error never leaks raw English in PT mode',
        state: { statusCode: 418, rawMessage: 'Some weird unknown english API failure xyz', provider: 'custom', providerName: 'Custom', model: 'my-model' },
        expectCode: 'UNKNOWN_AI_ERROR',
        expectRule: 'JEV-ERR-FALLBACK',
        expectDecision: 'RETRY_NOW',
        ptContains: 'Erro inesperado',
        enContains: 'Unexpected error'
    }
];

for (const tc of cases) {
    const pt = defaultAiErrorDecisionProvider.decideSync({ state: tc.state, lang: 'pt' });
    const en = defaultAiErrorDecisionProvider.decideSync({ state: tc.state, lang: 'en' });

    assert.strictEqual(pt.errorCode, tc.expectCode, `[PT] ${tc.name}: expected ${tc.expectCode}, got ${pt.errorCode}`);
    assert.strictEqual(pt.ruleId, tc.expectRule, `[PT] ${tc.name}: expected ${tc.expectRule}, got ${pt.ruleId}`);
    assert.strictEqual(pt.decision, tc.expectDecision, `[PT] ${tc.name}: expected ${tc.expectDecision}, got ${pt.decision}`);
    assert((pt.title + ' ' + pt.message).includes(tc.ptContains), `[PT] ${tc.name}: missing "${tc.ptContains}" in "${pt.title} | ${pt.message}"`);

    assert.strictEqual(en.errorCode, tc.expectCode, `[EN] ${tc.name}: expected ${tc.expectCode}, got ${en.errorCode}`);
    assert((en.title + ' ' + en.message).includes(tc.enContains), `[EN] ${tc.name}: missing "${tc.enContains}" in "${en.title} | ${en.message}"`);

    if (tc.expectCode === 'UNKNOWN_AI_ERROR') {
        assert(!pt.message.includes('weird unknown english'), 'Raw English must not leak into PT message');
        assert.strictEqual(pt.rawError, tc.state.rawMessage, 'Raw error must stay in rawError for technical details');
    }
}

// 2. formatAiErrorResponse com erro já classificado e erro cru
const classified = createClassifiedAiError({ statusCode: 402, rawMessage: 'Insufficient credits', provider: 'openrouter', providerName: 'OpenRouter', model: 'gpt-4o' }, 'pt');
const resp1 = formatAiErrorResponse(classified, { lang: 'pt' });
assert.strictEqual(resp1.statusCode, 402);
assert.strictEqual(resp1.body.errorCode, 'INSUFFICIENT_CREDITS');
assert.strictEqual(resp1.body.ruleId, 'JEV-ERR-CREDITS-402');
assert(Array.isArray(resp1.body.targetActions) && resp1.body.targetActions.includes('OPEN_AI_SETTINGS'));

const rawErr = new Error('Request too large for model');
rawErr.statusCode = 413;
const resp2 = formatAiErrorResponse(rawErr, { lang: 'en', provider: 'groq', providerName: 'Groq Cloud', model: 'llama-3.1-8b-instant' });
assert.strictEqual(resp2.statusCode, 413);
assert.strictEqual(resp2.body.errorCode, 'CONTEXT_OR_PAYLOAD_TOO_LARGE');
assert.strictEqual(resp2.body.lang, 'en');

// 3. parseJsonLoose com resposta "suja" de modelo menor
const messyLlmOutput = `Claro! Aqui estão os subtópicos solicitados:\n\`\`\`json\n{"subtopics": [{"title": "Arquitetura", "description": "Base", "slug": "arquitetura", "priority": "high"}]}\n\`\`\`\nEspero que ajude!`;
const parsed = aiGateway.parseJsonLoose(messyLlmOutput);
assert.strictEqual(parsed.subtopics.length, 1);
assert.strictEqual(parsed.subtopics[0].title, 'Arquitetura');

// 4. SYSTEM_PROMPTS bilíngues (PT / EN)
const refineEn = aiGateway.SYSTEM_PROMPTS.refinePrompt('Project X', 'en');
const refinePt = aiGateway.SYSTEM_PROMPTS.refinePrompt('Projeto X', 'pt');
assert(refineEn.includes('in English') && refineEn.includes('Exclude'), 'refinePrompt EN should be in English');
assert(refinePt.includes('Português do Brasil') && refinePt.includes('Excluir'), 'refinePrompt PT should be in Portuguese');

const decomposeEn = aiGateway.SYSTEM_PROMPTS.decompose('Project X', 'en');
const decomposePt = aiGateway.SYSTEM_PROMPTS.decompose('Projeto X', 'pt');
assert(decomposeEn.includes('Write all titles and descriptions in English') && decomposeEn.includes('"layer"'), 'decompose EN should specify English and layer');
assert(decomposePt.includes('Português do Brasil') && decomposePt.includes('"layer"'), 'decompose PT should specify Portuguese and layer');

const synthEn = aiGateway.SYSTEM_PROMPTS.synthesizeSubtopic('Project X', 'en');
const synthPt = aiGateway.SYSTEM_PROMPTS.synthesizeSubtopic('Projeto X', 'pt');
assert(synthEn.includes('Write the entire document in English') && synthEn.includes('Trade-offs & Pitfalls to Avoid'), 'synthesizeSubtopic EN should be in English');
assert(synthPt.includes('Escreva todo o documento em Português do Brasil') && synthPt.includes('Trade-offs e Armadilhas a Evitar'), 'synthesizeSubtopic PT should be in Portuguese');

// 5. Garantir que a dica nunca sugere o provedor já ativo
const groqCredPt = defaultAiErrorDecisionProvider.decideSync({
    state: { statusCode: 402, rawMessage: 'Insufficient credits', provider: 'groq', providerName: 'Groq Cloud', model: 'qwen/qwen3.8-27b' },
    lang: 'pt'
});
assert(!groqCredPt.hint.includes('ex.: Google Gemini, Groq'), 'Hint must not suggest the already active provider (Groq)');

// 6. Testar extração automática de limite OTPM/max_tokens
const groqOtpmRaw = 'Request too large for model `qwen/qwen3.8-27b` on output tokens per minute (OTPM): Limit 1000, Requested 3500. reduce max_tokens. https://console.groq.com/settings/billing';
assert.strictEqual(aiGateway.extractOutputTokenLimit(groqOtpmRaw), 1000, 'Should extract OTPM limit 1000');
assert.strictEqual(aiGateway.extractOutputTokenLimit('Invalid API key'), null, 'Should return null for non-OTPM errors');

// 7. Política determinística de autoRetry (ADR-G014)
const otpmDec = defaultAiErrorDecisionProvider.decideSync({
    state: { statusCode: 413, rawMessage: groqOtpmRaw, provider: 'groq', providerName: 'Groq Cloud', model: 'gpt-oss-120b' },
    lang: 'pt'
});
assert.strictEqual(otpmDec.autoRetry.enabled, true, 'OTPM/TPM must enable autoRetry');
assert.strictEqual(otpmDec.autoRetry.seconds, 45, 'OTPM/TPM default wait must be 45s');
assert.strictEqual(otpmDec.autoRetry.maxAttempts, 3, 'maxAttempts must be 3');

const pure413Dec = defaultAiErrorDecisionProvider.decideSync({
    state: { statusCode: 413, rawMessage: 'Payload too large for this endpoint', provider: 'openai', providerName: 'OpenAI', model: 'gpt-4o-mini' },
    lang: 'pt'
});
assert.strictEqual(pure413Dec.autoRetry.enabled, false, 'Pure 413 payload too large must NOT enable autoRetry');

const rateLimitHeaderDec = defaultAiErrorDecisionProvider.decideSync({
    state: { statusCode: 429, rawMessage: 'Too many requests (RPM)', retryAfter: 18, provider: 'groq', providerName: 'Groq Cloud', model: 'llama-3.1-8b-instant' },
    lang: 'pt'
});
assert.strictEqual(rateLimitHeaderDec.autoRetry.enabled, true);
assert.strictEqual(rateLimitHeaderDec.autoRetry.seconds, 18, 'Provider retryAfter must take priority');
assert.strictEqual(rateLimitHeaderDec.autoRetry.source, 'provider_header');

const rateLimitFallbackDec = defaultAiErrorDecisionProvider.decideSync({
    state: { statusCode: 429, rawMessage: 'Too many requests (RPM)', provider: 'groq', providerName: 'Groq Cloud', model: 'llama-3.1-8b-instant' },
    lang: 'pt'
});
assert.strictEqual(rateLimitFallbackDec.autoRetry.enabled, true);
assert.strictEqual(rateLimitFallbackDec.autoRetry.seconds, 30, '429 fallback must be 30s');

const provider5xxDec = defaultAiErrorDecisionProvider.decideSync({
    state: { statusCode: 503, rawMessage: 'Service temporarily unavailable', provider: 'groq', providerName: 'Groq Cloud', model: 'llama-3.3-70b' },
    lang: 'pt'
});
assert.strictEqual(provider5xxDec.autoRetry.enabled, true);
assert.strictEqual(provider5xxDec.autoRetry.seconds, 20);

const timeoutDec = defaultAiErrorDecisionProvider.decideSync({
    state: { statusCode: 408, rawMessage: 'Request timed out', provider: 'groq', providerName: 'Groq Cloud', model: 'llama-3.3-70b' },
    lang: 'pt'
});
assert.strictEqual(timeoutDec.autoRetry.enabled, true);
assert.strictEqual(timeoutDec.autoRetry.seconds, 10);

const authDec = defaultAiErrorDecisionProvider.decideSync({
    state: { statusCode: 401, rawMessage: 'Invalid API key', provider: 'openai', providerName: 'OpenAI', model: 'gpt-4o' },
    lang: 'pt'
});
assert.strictEqual(authDec.autoRetry.enabled, false, 'Auth error must NOT enable autoRetry');

const formattedOtpm = formatAiErrorResponse(createClassifiedAiError({ statusCode: 413, rawMessage: groqOtpmRaw, provider: 'groq', providerName: 'Groq Cloud', model: 'gpt-oss-120b' }, 'pt'));
assert.strictEqual(formattedOtpm.body.autoRetry.enabled, true);
assert.strictEqual(formattedOtpm.body.autoRetry.seconds, 45);

console.log(`✅ All ${cases.length} bilingual JEV AI error tests + response formatting + loose JSON + bilingual SYSTEM_PROMPTS + OTPM auto-adjust + ADR-G014 autoRetry passed!`);
