/**
 * AI SECOND BRAIN — AI Error Decision Provider (JEV Pattern / ADR-G001 & ADR-G002)
 *
 * Motor determinístico local (0ms, zero tokens, 100% offline) que estende IDecisionProvider
 * para classificar erros de provedores de IA, decidir a ação recomendada e gerar
 * mensagens amigáveis no idioma ativo do projeto (PT / EN).
 */

const { IDecisionProvider } = require('./decision-provider');
const i18nCli = require('./i18n-cli');

function resolveLang(lang) {
    if (lang) {
        const norm = String(lang).toLowerCase().trim();
        if (norm.startsWith('en')) return 'en';
        if (norm.startsWith('pt')) return 'pt';
    }
    return i18nCli.getLang() === 'en' ? 'en' : 'pt';
}

function formatWaitDuration(seconds, lang) {
    const s = Math.ceil(Number(seconds) || 0);
    if (s <= 0) return '';
    if (s < 60) {
        return lang === 'en' ? `${s}s` : `${s}s`;
    }
    if (s < 3600) {
        const mins = Math.ceil(s / 60);
        return lang === 'en' ? `~${mins} min` : `~${mins} min`;
    }
    const hrs = Math.round((s / 3600) * 10) / 10;
    return lang === 'en' ? `~${hrs}h` : `~${hrs}h`;
}

function shortModelName(model) {
    if (!model) return '';
    const str = String(model).trim();
    return str.includes('/') ? str.split('/').pop() : str;
}

function formatAlternativeProviders(activeProviderId, lang) {
    const isEn = lang === 'en';
    const candidates = [
        { id: 'gemini', pt: 'Google Gemini', en: 'Google Gemini' },
        { id: 'groq', pt: 'Groq', en: 'Groq' },
        { id: 'openrouter', pt: 'OpenRouter gratuito', en: 'OpenRouter free tier' },
        { id: 'ollama', pt: 'Ollama local', en: 'local Ollama' }
    ].filter(c => c.id !== activeProviderId);
    const list = candidates.slice(0, 3).map(c => (isEn ? c.en : c.pt));
    if (list.length <= 1) return list[0] || '';
    const last = list.pop();
    return isEn ? `${list.join(', ')}, or ${last}` : `${list.join(', ')} ou ${last}`;
}

function stripUrls(text) {
    return String(text || '').replace(/https?:\/\/\S+/gi, '');
}

const AUTO_RETRY_MAX_PROVIDER_WAIT_SECONDS = 120;
const AUTO_RETRY_DEFAULT_MAX_ATTEMPTS = 3;

function resolveAutoRetry({ eligible = false, defaultSeconds = 0, retryAfter = 0, reason = 'manual_action_required', maxAttempts = AUTO_RETRY_DEFAULT_MAX_ATTEMPTS } = {}) {
    if (!eligible) {
        return {
            enabled: false,
            seconds: 0,
            maxAttempts: 0,
            source: 'none',
            reason
        };
    }
    const providerWait = Math.ceil(Number(retryAfter) || 0);
    if (providerWait > AUTO_RETRY_MAX_PROVIDER_WAIT_SECONDS) {
        return {
            enabled: false,
            seconds: 0,
            maxAttempts: 0,
            source: 'provider_header',
            reason: 'retry_after_too_long'
        };
    }
    if (providerWait > 0) {
        return {
            enabled: true,
            seconds: Math.max(5, providerWait),
            maxAttempts,
            source: 'provider_header',
            reason
        };
    }
    const fallbackSeconds = Math.max(5, Math.ceil(Number(defaultSeconds) || 0));
    return {
        enabled: fallbackSeconds > 0,
        seconds: fallbackSeconds,
        maxAttempts,
        source: 'jev_policy',
        reason
    };
}

/**
 * AiErrorDecisionProvider: Motor JEV dedicado à triagem de erros de inferência de IA.
 * Fluxo: ESTADO TIPADO -> IDENTIFICAR -> DECIDIR -> VALIDAR
 */
class AiErrorDecisionProvider extends IDecisionProvider {
    constructor(options = {}) {
        super();
        this.name = 'AiErrorDecisionProvider';
        this.version = '1.0.0';
        this.options = options;
    }

    /**
     * Avalia o estado tipado do erro de IA de forma síncrona e determinística (0ms).
     * @param {Object} request
     * @param {string} [request.context] Ex: 'research-lab', 'ai-gateway'
     * @param {string} [request.lang] 'pt' | 'en'
     * @param {Object} [request.state] Estado tipado do erro
     * @returns {Object} Decisão JEV completa com mensagens localizadas
     */
    decideSync(request = {}) {
        const state = request.state || request || {};
        const lang = resolveLang(request.lang || state.lang);
        const isEn = lang === 'en';

        const statusCode = Number(state.statusCode || state.status || 0) || 0;
        const rawMessage = String(state.rawMessage || state.message || state.error || '').trim();
        const explicitCode = String(state.errorCode || state.code || '').trim().toUpperCase();
        const providerId = String(state.provider || '').toLowerCase().trim();
        const providerName = String(state.providerName || state.provider || (isEn ? 'AI provider' : 'provedor de IA')).trim();
        const model = String(state.model || '').trim();
        const modelShort = shortModelName(model);
        const modelLabel = modelShort ? `"${modelShort}"` : (isEn ? 'the selected model' : 'o modelo selecionado');
        const retryAfter = Number(state.retryAfter || 0) || 0;
        const stage = String(state.stage || request.context || '').toLowerCase();
        const waitStr = formatWaitDuration(retryAfter, lang);

        const buildResult = ({
            decision,
            errorCode,
            ruleId,
            confidence,
            rationale,
            severity = 'error',
            icon = '⚠️',
            title,
            message,
            hint,
            targetActions = ['RETRY_RESEARCH', 'OPEN_AI_SETTINGS'],
            httpStatus = statusCode || 500,
            flags = {},
            autoRetry = null
        }) => ({
            decision,
            errorCode,
            ruleId,
            confidence,
            rationale,
            severity,
            icon,
            lang,
            title,
            message,
            hint,
            targetActions,
            httpStatus,
            provider: providerId || null,
            providerName,
            model: model || null,
            retryAfter: retryAfter || null,
            autoRetry: autoRetry || resolveAutoRetry({ eligible: false }),
            rawError: rawMessage || null,
            isRateLimit: !!flags.isRateLimit,
            quotaExceeded: !!flags.quotaExceeded,
            authError: !!flags.authError,
            isModelNotFound: !!flags.isModelNotFound,
            isModelQualityIssue: !!flags.isModelQualityIssue,
            isContextLimit: !!flags.isContextLimit,
            isTimeout: !!flags.isTimeout,
            isNetworkError: !!flags.isNetworkError
        });

        // 1. Chave de API ausente na configuração local
        if (explicitCode === 'NO_API_KEY') {
            return buildResult({
                decision: 'CHECK_API_KEY',
                errorCode: 'NO_API_KEY',
                ruleId: 'JEV-ERR-CONFIG-NO-KEY',
                confidence: 1.0,
                rationale: 'API key missing in local configuration for provider requiring authentication.',
                icon: '🔑',
                httpStatus: 401,
                targetActions: ['OPEN_AI_SETTINGS'],
                flags: { authError: true },
                title: isEn
                    ? `API key not configured (${providerName})`
                    : `Chave de API não configurada (${providerName})`,
                message: isEn
                    ? `No API key is configured for ${providerName}. Connect your provider before running the Research Lab.`
                    : `Nenhuma chave de API está configurada para ${providerName}. Conecte seu provedor antes de executar o Laboratório.`,
                hint: isEn
                    ? 'Open AI Settings, enter a valid API key, test the connection, and save.'
                    : 'Abra as Configurações de IA, informe uma chave de API válida, teste a conexão e salve.'
            });
        }

        // 2. Nenhum modelo selecionado
        if (explicitCode === 'NO_MODEL_SELECTED') {
            return buildResult({
                decision: 'SWITCH_MODEL',
                errorCode: 'NO_MODEL_SELECTED',
                ruleId: 'JEV-ERR-CONFIG-NO-MODEL',
                confidence: 1.0,
                rationale: 'No AI model selected in active gateway configuration.',
                icon: '🤖',
                httpStatus: 400,
                targetActions: ['OPEN_AI_SETTINGS'],
                title: isEn
                    ? `No AI model selected (${providerName})`
                    : `Nenhum modelo de IA selecionado (${providerName})`,
                message: isEn
                    ? `Please select an active model for ${providerName} before starting the research.`
                    : `Selecione um modelo ativo para ${providerName} antes de iniciar a pesquisa.`,
                hint: isEn
                    ? 'Open AI Settings at the top, test the connection, choose a recommended model, and save.'
                    : 'Abra as Configurações de IA no topo, teste a conexão, escolha um modelo recomendado e salve.'
            });
        }

        // 3. Modelo fraco / resposta malformada, vazia ou truncada
        const isWeakModelExplicit = [
            'WEAK_MODEL_OUTPUT',
            'INVALID_JSON',
            'EMPTY_RESPONSE',
            'EMPTY_SUBTOPICS',
            'TRUNCATED_RESPONSE'
        ].includes(explicitCode);
        const isWeakModelPattern = /resposta inv[aá]lida|n[aã]o cont[ée]m json v[aá]lido|unexpected token|json\.parse|invalid json|subtopics.*vazi|empty response|conte[uú]do insuficiente/i.test(rawMessage);

        if (isWeakModelExplicit || isWeakModelPattern) {
            const isEmpty = explicitCode === 'EMPTY_RESPONSE' || explicitCode === 'EMPTY_SUBTOPICS' || /empty response|subtopics.*vazi/i.test(rawMessage);
            const isTruncated = explicitCode === 'TRUNCATED_RESPONSE';
            const ruleId = isEmpty
                ? 'JEV-ERR-WEAK-MODEL-EMPTY'
                : (isTruncated ? 'JEV-ERR-WEAK-MODEL-TRUNCATED' : 'JEV-ERR-WEAK-MODEL-JSON');

            const stageDetailEn = stage.includes('decompose')
                ? 'could not structure the subtopics list in the expected JSON format'
                : 'returned an empty or incomplete technical synthesis';
            const stageDetailPt = stage.includes('decompose')
                ? 'não conseguiu estruturar a lista de subtópicos no formato esperado'
                : 'retornou uma resposta vazia ou incompleta durante a síntese';

            return buildResult({
                decision: 'SWITCH_MODEL',
                errorCode: 'WEAK_MODEL_OUTPUT',
                ruleId,
                confidence: 0.96,
                rationale: `Model ${model || 'active'} failed structured output or quality validation (${explicitCode || 'pattern'}).`,
                icon: '🧠',
                httpStatus: 502,
                targetActions: ['OPEN_AI_SETTINGS', 'RETRY_RESEARCH'],
                flags: { isModelQualityIssue: true },
                title: isEn
                    ? `Model ${modelLabel} could not complete the task properly`
                    : `O modelo ${modelLabel} não conseguiu estruturar a resposta`,
                message: isEn
                    ? `The selected model (${modelShort || providerName}) ${stageDetailEn}. Smaller or less capable models often struggle with structured research tasks.`
                    : `O modelo selecionado (${modelShort || providerName}) ${stageDetailPt}. Modelos menores ou mais simples costumam falhar em tarefas estruturadas de pesquisa.`,
                hint: isEn
                    ? 'Switch to a more capable/recommended model in AI Settings and try again. Any files already generated are saved and will be reused.'
                    : 'Troque para um modelo mais capaz/recomendado nas Configurações de IA e tente novamente. Os arquivos já gerados foram salvos e serão reaproveitados.'
            });
        }

        // 4. Payload / contexto / limite TPM ou OTPM do modelo (avaliado ANTES de créditos para evitar falso positivo em URLs de upsell)
        const rawNoUrls = stripUrls(rawMessage);
        const altProviders = formatAlternativeProviders(providerId, lang);
        const isOutputOrTpmLimit = /output tokens per minute|\botpm\b|reduce max_tokens|expected output tokens exceed|tokens per minute.*limit.*requested/i.test(rawNoUrls);
        const isContextOrPayloadTooLarge = statusCode === 413 || isOutputOrTpmLimit ||
            /request too large|payload too large|context[_ ]?length[_ ]?exceeded|maximum context length|too many tokens|prompt is too long|reduce the length|input.*too large/i.test(rawNoUrls);

        if (isContextOrPayloadTooLarge) {
            const limitMatch = rawNoUrls.match(/Limit\s+(\d+),\s*Requested\s+(\d+)/i);
            const limitDetailEn = limitMatch ? ` (model limit: ${limitMatch[1]} tokens, requested: ${limitMatch[2]})` : '';
            const limitDetailPt = limitMatch ? ` (limite do modelo: ${limitMatch[1]} tokens, solicitado: ${limitMatch[2]})` : '';

            return buildResult({
                decision: 'SWITCH_MODEL',
                errorCode: 'CONTEXT_OR_PAYLOAD_TOO_LARGE',
                ruleId: isOutputOrTpmLimit
                    ? 'JEV-ERR-OTPM-LIMIT'
                    : (statusCode === 413 ? 'JEV-ERR-CONTEXT-413' : 'JEV-ERR-CONTEXT-LIMIT'),
                confidence: 0.98,
                rationale: `Request exceeded context window or per-minute token limit (TPM/OTPM) for ${model || providerName}.`,
                icon: '📦',
                httpStatus: statusCode === 413 ? 413 : 400,
                targetActions: ['RETRY_RESEARCH', 'OPEN_AI_SETTINGS'],
                flags: { isContextLimit: true, isRateLimit: statusCode === 413 || isOutputOrTpmLimit },
                autoRetry: resolveAutoRetry({
                    eligible: isOutputOrTpmLimit,
                    defaultSeconds: 45,
                    retryAfter,
                    reason: isOutputOrTpmLimit ? 'tpm_window_reset' : 'payload_too_large'
                }),
                title: isEn
                    ? (isOutputOrTpmLimit
                        ? `Token-per-minute limit reached on ${modelLabel}`
                        : `Request too large for ${modelLabel}`)
                    : (isOutputOrTpmLimit
                        ? `Limite de tokens por minuto atingido em ${modelLabel}`
                        : `Contexto grande demais para ${modelLabel}`),
                message: isEn
                    ? (isOutputOrTpmLimit
                        ? `On ${providerName}'s current/free tier, model ${modelLabel} has a lower per-minute token limit${limitDetailEn}. You do NOT need to add credits if you don't want to.`
                        : `The project context and research prompt exceeded the token limit allowed by ${modelLabel} on ${providerName}${limitDetailEn}.`)
                    : (isOutputOrTpmLimit
                        ? `No plano atual/gratuito de ${providerName}, o modelo ${modelLabel} possui um teto menor de tokens por minuto${limitDetailPt}. Você NÃO precisa adicionar créditos se não quiser.`
                        : `O contexto do projeto e o prompt da pesquisa excederam o limite de tokens permitido por ${modelLabel} em ${providerName}${limitDetailPt}.`),
                hint: isEn
                    ? `Wait a few seconds and click Try Again, or switch to another model in ${providerName} with a higher token limit (or ${altProviders}) in AI Settings. Already generated files are saved.`
                    : `Aguarde alguns segundos e clique em Tentar Novamente, ou escolha outro modelo em ${providerName} com limite maior (ou ${altProviders}) nas Configurações de IA. Os arquivos já gerados continuam salvos.`
            });
        }

        // 5. Créditos / saldo esgotados (402 ou billing real — ignorando URLs de upsell do provedor)
        const isInsufficientCredits = statusCode === 402 ||
            /insufficient[_ ]?(quota|credit|credits|balance|funds)|credit balance is too low|exceeded your current quota|check your plan and billing|billing details|payment required|out of credits|more credits|can only afford|sem cr[ée]ditos|cr[ée]ditos esgotados/i.test(rawNoUrls);

        if (isInsufficientCredits) {
            return buildResult({
                decision: 'ADD_CREDITS',
                errorCode: 'INSUFFICIENT_CREDITS',
                ruleId: statusCode === 402 ? 'JEV-ERR-CREDITS-402' : 'JEV-ERR-CREDITS-QUOTA',
                confidence: 0.98,
                rationale: `Provider ${providerName} rejected request due to insufficient credits/billing quota.`,
                icon: '💳',
                httpStatus: statusCode === 402 ? 402 : 429,
                targetActions: ['OPEN_AI_SETTINGS', 'RETRY_RESEARCH'],
                flags: { isRateLimit: true, quotaExceeded: true },
                title: isEn
                    ? `Insufficient credits or quota on ${providerName}`
                    : `Créditos ou cota esgotados em ${providerName}`,
                message: isEn
                    ? `Your ${providerName} account does not have enough credits or active billing quota to run ${modelLabel}.`
                    : `Sua conta em ${providerName} não possui créditos ou cota ativa suficiente para executar ${modelLabel}.`,
                hint: isEn
                    ? `Add credits to your ${providerName} account, or switch to another model/provider (e.g., ${altProviders}) in AI Settings. Already generated files will be reused.`
                    : `Adicione créditos na sua conta de ${providerName} ou alterne para outro modelo/provedor (ex.: ${altProviders}) nas Configurações de IA. Os arquivos já gerados serão reaproveitados.`
            });
        }

        // 6. Rate Limit / Cota de requisições (429)
        const isRateLimit = statusCode === 429 ||
            /rate[_ ]?limit|too many requests|tokens per day|requests per day|\btpd\b|\btpm\b|\brpm\b|\brpd\b|quota|cota.*esgotada|limite de requisi/i.test(rawMessage);

        if (isRateLimit) {
            const isDailyOrLong = retryAfter > 60 || /tokens per day|requests per day|\btpd\b|\brpd\b|daily|per day|cota di[aá]ria/i.test(rawMessage);
            const waitNoteEn = waitStr ? ` Provider reset time: ${waitStr}.` : '';
            const waitNotePt = waitStr ? ` Tempo estimado de liberação informado pelo provedor: ${waitStr}.` : '';

            if (isDailyOrLong) {
                return buildResult({
                    decision: 'SWITCH_MODEL',
                    errorCode: 'QUOTA_EXHAUSTED',
                    ruleId: 'JEV-ERR-QUOTA-DAILY',
                    confidence: 0.97,
                    rationale: `Long/daily quota limit reached on ${providerName} (${model || 'active'}).`,
                    icon: '⏳',
                    httpStatus: 429,
                    targetActions: ['OPEN_AI_SETTINGS', 'RETRY_RESEARCH'],
                    flags: { isRateLimit: true, quotaExceeded: true },
                    title: isEn
                        ? `Usage quota exhausted on ${providerName}`
                        : `Cota de uso esgotada em ${providerName}`,
                    message: isEn
                        ? `Model ${modelLabel} reached its usage quota on ${providerName}.${waitNoteEn}`
                        : `O modelo ${modelLabel} atingiu o limite de cota disponível em ${providerName}.${waitNotePt}`,
                    hint: isEn
                        ? 'Switch to another model or provider in AI Settings to continue immediately. Already generated topics are saved on disk.'
                        : 'Alterne para outro modelo ou provedor nas Configurações de IA para continuar imediatamente. Os tópicos já gerados continuam salvos no disco.'
                });
            }

            return buildResult({
                decision: 'RETRY_BACKOFF',
                errorCode: 'RATE_LIMIT',
                ruleId: 'JEV-ERR-RATE-LIMIT-429',
                confidence: 0.96,
                rationale: `Temporary rate limit (RPM/TPM) on ${providerName}.`,
                icon: '🚦',
                httpStatus: 429,
                targetActions: ['RETRY_RESEARCH', 'OPEN_AI_SETTINGS'],
                flags: { isRateLimit: true, quotaExceeded: true },
                autoRetry: resolveAutoRetry({
                    eligible: true,
                    defaultSeconds: 30,
                    retryAfter,
                    reason: 'rate_limit_window'
                }),
                title: isEn
                    ? `Temporary rate limit on ${providerName}`
                    : `Limite temporário de requisições em ${providerName}`,
                message: isEn
                    ? `${providerName} temporarily throttled requests for ${modelLabel}.${waitNoteEn}`
                    : `${providerName} limitou temporariamente as requisições para ${modelLabel}.${waitNotePt}`,
                hint: isEn
                    ? 'Wait a few seconds and click Try Again, or switch to another model/provider in AI Settings.'
                    : 'Aguarde alguns segundos e clique em Tentar Novamente, ou troque de modelo/provedor nas Configurações de IA.'
            });
        }

        // 7. Falha de autenticação / permissão (401 / 403)
        const isAuthError = statusCode === 401 || statusCode === 403 ||
            /invalid[_ ]?api[_ ]?key|unauthorized|forbidden|authentication|incorrect api key|chave de api inv[aá]lida/i.test(rawMessage);

        if (isAuthError) {
            return buildResult({
                decision: 'CHECK_API_KEY',
                errorCode: 'AUTH_ERROR',
                ruleId: statusCode === 403 ? 'JEV-ERR-AUTH-403' : 'JEV-ERR-AUTH-401',
                confidence: 0.99,
                rationale: `Authentication or permission error (${statusCode || 401}) from ${providerName}.`,
                icon: '🔒',
                httpStatus: statusCode === 403 ? 403 : 401,
                targetActions: ['OPEN_AI_SETTINGS'],
                flags: { authError: true },
                title: isEn
                    ? `Authentication failed on ${providerName}`
                    : `Falha de autenticação em ${providerName}`,
                message: isEn
                    ? `Your API key was rejected or does not have permission to access ${modelLabel} on ${providerName}.`
                    : `Sua chave de API foi recusada ou não tem permissão para acessar ${modelLabel} em ${providerName}.`,
                hint: isEn
                    ? 'Open AI Settings, verify your API key, and click Test Connection.'
                    : 'Abra as Configurações de IA, verifique sua chave de API e clique em Testar Conexão.'
            });
        }

        // 8. Modelo não encontrado / descontinuado (404)
        const isModelNotFound = statusCode === 404 ||
            /model.*(does not exist|not found|decommission|deprecated|no access)|does not exist or you do not have access|n[aã]o est[aá] dispon[ií]vel ou foi descontinuado/i.test(rawMessage);

        if (isModelNotFound) {
            return buildResult({
                decision: 'SWITCH_MODEL',
                errorCode: 'MODEL_NOT_FOUND',
                ruleId: 'JEV-ERR-MODEL-404',
                confidence: 0.97,
                rationale: `Model ${model || 'selected'} unavailable or deprecated on ${providerName}.`,
                icon: '🔎',
                httpStatus: 404,
                targetActions: ['OPEN_AI_SETTINGS'],
                flags: { isModelNotFound: true },
                title: isEn
                    ? `Model ${modelLabel} is unavailable`
                    : `Modelo ${modelLabel} indisponível`,
                message: isEn
                    ? `Model ${modelLabel} was not found or has been deprecated by ${providerName}.`
                    : `O modelo ${modelLabel} não foi encontrado ou foi descontinuado pelo provedor ${providerName}.`,
                hint: isEn
                    ? 'Open AI Settings, click Test Connection to refresh the model list, and pick an active model.'
                    : 'Abra as Configurações de IA, clique em Testar Conexão para atualizar a lista e selecione um modelo ativo.'
            });
        }

        // 9. Parâmetros incompatíveis com o modelo escolhido (400)
        if (statusCode === 400 && /unsupported|not supported|max_tokens|temperature|invalid.*parameter|does not support|response_format/i.test(rawMessage)) {
            return buildResult({
                decision: 'SWITCH_MODEL',
                errorCode: 'MODEL_UNSUPPORTED_PARAMS',
                ruleId: 'JEV-ERR-MODEL-PARAMS-400',
                confidence: 0.92,
                rationale: `Model ${model || 'selected'} rejected standard chat parameters (HTTP 400).`,
                icon: '⚙️',
                httpStatus: 400,
                targetActions: ['OPEN_AI_SETTINGS', 'RETRY_RESEARCH'],
                flags: { isModelQualityIssue: true },
                title: isEn
                    ? `Model ${modelLabel} is not compatible with this request`
                    : `O modelo ${modelLabel} não é compatível com esta requisição`,
                message: isEn
                    ? `${providerName} rejected the parameters sent to ${modelLabel}. This usually happens with specialized or preview models.`
                    : `${providerName} recusou os parâmetros enviados para ${modelLabel}. Isso costuma acontecer com modelos especializados ou experimentais.`,
                hint: isEn
                    ? 'Select a standard recommended chat model in AI Settings and try again.'
                    : 'Selecione um modelo de chat padrão/recomendado nas Configurações de IA e tente novamente.'
            });
        }

        // 10. Provedor sobrecarregado / instabilidade (5xx / 529)
        const isProviderOverloaded = statusCode >= 500 || statusCode === 529 ||
            /overloaded|service unavailable|bad gateway|internal server error|temporarily unavailable|at capacity/i.test(rawMessage);

        if (isProviderOverloaded) {
            return buildResult({
                decision: 'WAIT_PROVIDER',
                errorCode: 'PROVIDER_OVERLOADED',
                ruleId: 'JEV-ERR-PROVIDER-5XX',
                confidence: 0.95,
                rationale: `Provider ${providerName} returned server/capacity error (${statusCode || 503}).`,
                icon: '🌩️',
                httpStatus: statusCode >= 500 ? statusCode : 503,
                targetActions: ['RETRY_RESEARCH', 'OPEN_AI_SETTINGS'],
                autoRetry: resolveAutoRetry({
                    eligible: true,
                    defaultSeconds: 20,
                    retryAfter,
                    reason: 'provider_transient_5xx'
                }),
                title: isEn
                    ? `${providerName} is temporarily overloaded`
                    : `${providerName} está temporariamente instável`,
                message: isEn
                    ? `${providerName} returned a temporary server error while processing ${modelLabel}.`
                    : `${providerName} retornou uma instabilidade temporária ao processar ${modelLabel}.`,
                hint: isEn
                    ? 'Wait a moment and click Try Again, or switch to another provider in AI Settings.'
                    : 'Aguarde alguns instantes e clique em Tentar Novamente, ou alterne para outro provedor nas Configurações de IA.'
            });
        }

        // 11. Timeout ou falha de rede / Ollama offline
        const isTimeout = statusCode === 408 || explicitCode === 'ETIMEDOUT' || /timeout|timed out/i.test(rawMessage);
        const isConnRefused = explicitCode === 'ECONNREFUSED' || /econnrefused/i.test(rawMessage);
        const isNetwork = isConnRefused || ['ENOTFOUND', 'ECONNRESET', 'EAI_AGAIN'].includes(explicitCode) ||
            /enotfound|econnreset|socket hang up|failed to fetch|networkerror|fetch failed/i.test(rawMessage);

        if (isTimeout || isNetwork) {
            if (providerId === 'ollama' && isConnRefused) {
                return buildResult({
                    decision: 'RETRY_NOW',
                    errorCode: 'OLLAMA_OFFLINE',
                    ruleId: 'JEV-ERR-NETWORK-OLLAMA',
                    confidence: 0.99,
                    rationale: 'Connection refused on local Ollama endpoint.',
                    icon: '🔌',
                    httpStatus: 503,
                    targetActions: ['RETRY_RESEARCH', 'OPEN_AI_SETTINGS'],
                    flags: { isNetworkError: true },
                    title: isEn
                        ? 'Local Ollama server is not running'
                        : 'Servidor local do Ollama não está ativo',
                    message: isEn
                        ? 'Could not connect to Ollama on your machine. Make sure the Ollama service is started.'
                        : 'Não foi possível conectar ao Ollama na sua máquina. Verifique se o serviço do Ollama está em execução.',
                    hint: isEn
                        ? 'Start Ollama locally and click Try Again, or switch to a cloud provider in AI Settings.'
                        : 'Inicie o Ollama localmente e clique em Tentar Novamente, ou alterne para um provedor na nuvem nas Configurações de IA.'
                });
            }

            if (isTimeout) {
                return buildResult({
                    decision: 'RETRY_NOW',
                    errorCode: 'TIMEOUT',
                    ruleId: 'JEV-ERR-TIMEOUT-408',
                    confidence: 0.96,
                    rationale: `Request timed out waiting for ${providerName} (${model || 'active'}).`,
                    icon: '⏱️',
                    httpStatus: 408,
                    targetActions: ['RETRY_RESEARCH', 'OPEN_AI_SETTINGS'],
                    flags: { isTimeout: true, isNetworkError: true },
                    autoRetry: resolveAutoRetry({
                        eligible: true,
                        defaultSeconds: 10,
                        retryAfter,
                        reason: 'request_timeout'
                    }),
                    title: isEn
                        ? `Request timed out (${providerName})`
                        : `Tempo limite excedido (${providerName})`,
                    message: isEn
                        ? `Model ${modelLabel} took too long to respond on ${providerName}.`
                        : `O modelo ${modelLabel} demorou demais para responder em ${providerName}.`,
                    hint: isEn
                        ? 'Click Try Again (already generated files will be reused), or switch to a faster model in AI Settings.'
                        : 'Clique em Tentar Novamente (os arquivos já gerados serão reaproveitados) ou escolha um modelo mais rápido nas Configurações de IA.'
                });
            }

            return buildResult({
                decision: 'RETRY_NOW',
                errorCode: 'NETWORK_ERROR',
                ruleId: 'JEV-ERR-NETWORK',
                confidence: 0.94,
                rationale: `Network communication failure reaching ${providerName}.`,
                icon: '🌐',
                httpStatus: 503,
                targetActions: ['RETRY_RESEARCH', 'OPEN_AI_SETTINGS'],
                flags: { isNetworkError: true },
                autoRetry: resolveAutoRetry({
                    eligible: true,
                    defaultSeconds: 15,
                    retryAfter,
                    reason: 'transient_network'
                }),
                title: isEn
                    ? `Connection error with ${providerName}`
                    : `Erro de conexão com ${providerName}`,
                message: isEn
                    ? `Could not reach ${providerName}. Check your internet connection or endpoint URL.`
                    : `Não foi possível se comunicar com ${providerName}. Verifique sua conexão com a internet ou a URL do endpoint.`,
                hint: isEn
                    ? 'Verify your network connection and click Try Again.'
                    : 'Verifique sua conexão de rede e clique em Tentar Novamente.'
            });
        }

        // 12. Fallback determinístico seguro (sempre no idioma do projeto!)
        return buildResult({
            decision: 'RETRY_NOW',
            errorCode: 'UNKNOWN_AI_ERROR',
            ruleId: 'JEV-ERR-FALLBACK',
            confidence: 0.75,
            rationale: `Unclassified AI error from ${providerName} (HTTP ${statusCode || 'N/A'}).`,
            icon: '⚠️',
            httpStatus: statusCode || 500,
            targetActions: ['RETRY_RESEARCH', 'OPEN_AI_SETTINGS'],
            title: isEn
                ? `Unexpected error with ${providerName}`
                : `Erro inesperado ao consultar ${providerName}`,
            message: isEn
                ? `An unexpected error occurred while running ${modelLabel} on ${providerName}.`
                : `Ocorreu um erro inesperado ao executar ${modelLabel} em ${providerName}.`,
            hint: isEn
                ? 'Try again or switch to another model/provider in AI Settings. Expand technical details below if needed.'
                : 'Tente novamente ou troque de modelo/provedor nas Configurações de IA. Se precisar, abra os detalhes técnicos abaixo.'
        });
    }

    async decide(request) {
        return this.decideSync(request);
    }
}

const defaultAiErrorDecisionProvider = new AiErrorDecisionProvider();

/**
 * Helper de conveniência para enriquecer um objeto Error com a decisão JEV.
 */
function createClassifiedAiError(state = {}, lang) {
    const decision = defaultAiErrorDecisionProvider.decideSync({ state, lang });
    const err = new Error(decision.message);
    err.statusCode = decision.httpStatus;
    err.errorCode = decision.errorCode;
    err.ruleId = decision.ruleId;
    err.decision = decision.decision;
    err.confidence = decision.confidence;
    err.rationale = decision.rationale;
    err.icon = decision.icon;
    err.title = decision.title;
    err.hint = decision.hint;
    err.lang = decision.lang;
    err.targetActions = decision.targetActions;
    err.provider = decision.provider;
    err.providerName = decision.providerName;
    err.model = decision.model;
    err.retryAfter = decision.retryAfter;
    err.autoRetry = decision.autoRetry;
    err.rawError = decision.rawError;
    err.isRateLimit = decision.isRateLimit;
    err.quotaExceeded = decision.quotaExceeded;
    err.authError = decision.authError;
    err.isModelNotFound = decision.isModelNotFound;
    err.isModelQualityIssue = decision.isModelQualityIssue;
    err.isContextLimit = decision.isContextLimit;
    err.isTimeout = decision.isTimeout;
    err.isNetworkError = decision.isNetworkError;
    err.jevDecision = decision;
    return err;
}

/**
 * Serializa qualquer Error (já classificado ou cru) para payload JSON padronizado de API.
 */
function formatAiErrorResponse(err, fallbackContext = {}) {
    let decision = err && err.jevDecision;
    if (!decision) {
        decision = defaultAiErrorDecisionProvider.decideSync({
            lang: fallbackContext.lang,
            context: fallbackContext.stage || fallbackContext.context,
            state: {
                statusCode: err?.statusCode || err?.status,
                rawMessage: err?.rawError || err?.message || String(err || ''),
                code: err?.errorCode || err?.code,
                provider: err?.provider || fallbackContext.provider,
                providerName: err?.providerName || fallbackContext.providerName,
                model: err?.model || fallbackContext.model,
                retryAfter: err?.retryAfter,
                stage: fallbackContext.stage || fallbackContext.context
            }
        });
    }

    return {
        statusCode: decision.httpStatus || 500,
        body: {
            success: false,
            error: decision.message,
            title: decision.title,
            hint: decision.hint,
            icon: decision.icon,
            lang: decision.lang,
            errorCode: decision.errorCode,
            ruleId: decision.ruleId,
            decision: decision.decision,
            confidence: decision.confidence,
            targetActions: decision.targetActions,
            statusCode: decision.httpStatus || 500,
            quotaExceeded: decision.quotaExceeded,
            isRateLimit: decision.isRateLimit,
            authError: decision.authError,
            isModelNotFound: decision.isModelNotFound,
            isModelQualityIssue: decision.isModelQualityIssue,
            isContextLimit: decision.isContextLimit,
            isTimeout: decision.isTimeout,
            retryAfter: decision.retryAfter,
            autoRetry: decision.autoRetry,
            provider: decision.provider,
            providerName: decision.providerName,
            model: decision.model,
            rawError: decision.rawError
        }
    };
}

module.exports = {
    AiErrorDecisionProvider,
    defaultAiErrorDecisionProvider,
    createClassifiedAiError,
    formatAiErrorResponse,
    resolveLang
};
