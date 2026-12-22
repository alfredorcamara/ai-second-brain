'use strict';
/**
 * AI SECOND BRAIN — Deterministic Okapi BM25 + Bilingual PT ⇄ EN Technical Search Engine (ADR-G015 · Fase 3)
 *
 * Princípios mandatórios:
 * 1. 100% JavaScript puro (zero dependências npm, zero chamadas de rede, <15ms em centenas de docs).
 * 2. Universalmente compatível com qualquer provedor de IA (incluindo Groq Cloud e Anthropic, sem API de embeddings).
 * 3. Expansão semântica determinística PT ⇄ EN com peso amortecido (1.0 termo original · 0.55 sinônimo técnico)
 *    para que correspondências literais sempre vençam, mas documentos em outro idioma ou jargão equivalente
 *    sejam recuperados com precisão.
 * 4. Colheita dinâmica de termos equivalentes de arquivos `*glossary*.md` / `*glossario*.md` do cofre/projeto.
 */

const fs = require('fs');
const path = require('path');

const STOP_WORDS = new Set([
    // Português
    'a', 'o', 'as', 'os', 'um', 'uma', 'uns', 'umas', 'de', 'do', 'da', 'dos', 'das',
    'em', 'no', 'na', 'nos', 'nas', 'por', 'para', 'com', 'sem', 'sob', 'sobre', 'entre',
    'e', 'ou', 'mas', 'nem', 'que', 'se', 'como', 'quando', 'onde', 'qual', 'quais', 'quem',
    'porque', 'porquê', 'foi', 'era', 'sao', 'ser', 'estar', 'ter', 'tem', 'isso', 'isto',
    'esse', 'essa', 'este', 'esta', 'aquele', 'aquela', 'seu', 'sua', 'seus', 'suas', 'meu',
    'mais', 'menos', 'muito', 'pode', 'podem', 'deve', 'devem', 'fazer', 'feito',
    // English
    'the', 'a', 'an', 'is', 'are', 'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had',
    'do', 'does', 'did', 'at', 'which', 'on', 'in', 'into', 'and', 'or', 'but', 'to', 'for',
    'with', 'without', 'from', 'by', 'of', 'about', 'what', 'how', 'why', 'where', 'when',
    'who', 'this', 'that', 'these', 'those', 'it', 'its', 'can', 'should', 'would', 'could'
]);

// Siglas técnicas de 2 letras de alto valor que NUNCA devem ser descartadas pelo filtro de tamanho
const TECHNICAL_2CHAR_ALLOWLIST = new Set([
    'ia', 'ai', 'db', 'ui', 'ux', 'ci', 'cd', 'qa', 'fx', 'ip', 'id', 'os', 'js', 'ts', 'cs', 'go', 'py', 'pr', 'mr', 'vm'
]);

const GENERIC_QUERY_VERBS = new Set([
    'decidido', 'definido', 'escolhido', 'criado', 'adotado', 'usado', 'utilizado',
    'decided', 'defined', 'chosen', 'created', 'adopted', 'used', 'mostrar', 'listar'
]);

/**
 * Clusters bidirecionais de equivalência técnica PT ⇄ EN para engenharia de software e IA.
 * Todos os termos são armazenados na forma normalizada (sem acentos, minúsculas).
 */
const BILINGUAL_SYNONYM_CLUSTERS = Object.freeze([
    ['autenticacao', 'authentication', 'auth', 'login', 'signin', 'jwt', 'oauth', 'oauth2', 'sessao', 'credenciais', 'credentials'],
    ['autorizacao', 'authorization', 'permissao', 'permissoes', 'permissions', 'rbac', 'acl', 'role', 'roles', 'controle-acesso'],
    ['banco', 'banco-dados', 'database', 'db', 'sql', 'postgresql', 'postgres', 'mysql', 'sqlite', 'mssql', 'mongodb', 'persistencia', 'persistence', 'schema', 'migration', 'migrations'],
    ['cache', 'caching', 'memorizacao', 'memoization', 'ttl', 'redis', 'invalidation', 'invalidacao'],
    ['fila', 'filas', 'mensageria', 'queue', 'queues', 'messaging', 'broker', 'worker', 'workers', 'assincrono', 'async', 'background', 'bullmq', 'rabbitmq', 'kafka'],
    ['cota', 'cotas', 'quota', 'rate-limit', 'ratelimit', 'throttling', '429', 'tpm', 'rpm', 'otpm', 'limite-taxa'],
    ['economia', 'finops', 'custo', 'custos', 'cost', 'costs', 'pricing', 'preco', 'precos', 'orcamento', 'budget', 'tokens', 'consumo', 'usage', 'billing'],
    ['faturamento', 'cobranca', 'pagamento', 'pagamentos', 'payment', 'payments', 'invoice', 'invoicing', 'checkout', 'stripe', 'assinatura', 'subscription', 'liquidacao', 'payout', 'payouts', 'settlement', 'settle'],
    ['risco', 'riscos', 'risk', 'risks', 'ameaca', 'threat', 'threats'],
    ['seguranca', 'security', 'protecao', 'protection', 'owasp', 'csrf', 'cors', 'zero-trust', 'hardening', 'blindagem', 'sanitizacao', 'sanitization'],
    ['vulnerabilidade', 'vulnerabilidades', 'vulnerability', 'vulnerabilities', 'xss', 'ssrf', 'rce', 'exploit', 'cve'],
    ['segredo', 'segredos', 'secret', 'secrets', 'apikey', 'api-key', 'chave', 'chaves', 'env', 'redact', 'redaction', 'mascaramento', 'higienizacao'],
    ['envenenamento', 'poisoning', 'prompt-injection', 'injection', 'injecao', 'quarentena', 'quarantine', 'auditoria', 'audit'],
    ['alerta', 'alertas', 'alert', 'alerts', 'proativo', 'proativa', 'proactive', 'monitoramento', 'monitoring', 'sentinela', 'drift', 'desvio', 'defasado', 'desatualizado', 'stale', 'outdated'],
    ['decisao', 'decisoes', 'decision', 'decisions', 'adr', 'adrs', 'arquitetura', 'architecture', 'jev', 'decision-gate'],
    ['licao', 'licoes', 'lesson', 'lessons', 'aprendizado', 'aprendizados', 'learning', 'erro', 'erros', 'bug', 'bugs', 'falha', 'falhas', 'error', 'errors'],
    ['memoria', 'memory', 'sessao', 'sessoes', 'session', 'sessions', 'historico', 'history', 'contexto', 'context'],
    ['pesquisa', 'pesquisas', 'research', 'estudo', 'estudos', 'study', 'studies', 'sintese', 'synthesis', 'decomposicao', 'decomposition'],
    ['busca', 'pesquisar', 'search', 'retrieval', 'recuperacao', 'bm25', 'ranking', 'semantica', 'semantic', 'embeddings', 'glossario', 'glossary'],
    ['idioma', 'idiomas', 'linguagem', 'language', 'bilingue', 'bilingual', 'traducao', 'translation', 'i18n', 'locale', 'locales'],
    ['implantacao', 'deploy', 'deployment', 'producao', 'production', 'ci', 'cd', 'pipeline', 'docker', 'container', 'cloud', 'nuvem'],
    ['teste', 'testes', 'test', 'tests', 'testing', 'regressao', 'regression', 'validacao', 'validation', 'linter', 'doctor'],
    ['interface', 'frontend', 'ui', 'ux', 'cockpit', 'modal', 'dashboard', 'grafo', 'graph', 'painel'],
    ['servidor', 'backend', 'api', 'endpoint', 'endpoints', 'rota', 'rotas', 'route', 'routes', 'http', 'sse', 'websocket'],
    ['ia', 'ai', 'llm', 'modelo', 'modelos', 'model', 'models', 'gateway', 'byok', 'groq', 'gemini', 'openai', 'anthropic', 'claude', 'ollama'],
    ['ide', 'ides', 'mcp', 'acp', 'proxy', 'cursor', 'copilot', 'vscode', 'windsurf', 'antigravity', 'cline']
]);

function normalizeText(text) {
    if (!text) return '';
    return String(text)
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^\w\s-]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

/**
 * Redutor morfológico leve e determinístico (PT + EN) para unificar singular/plural
 * sem distorcer siglas técnicas (ex.: "redis", "cors", "status", "serverless" permanecem intactos).
 */
const INVARIANT_S_WORDS = new Set([
    'redis', 'cors', 'status', 'serverless', 'nextjs', 'nestjs', 'nodejs', 'expressjs',
    'postgres', 'prometheus', 'kubernetes', 'jenkins', 'axios', 'cypress', 'vitest', 'charles', 'windows', 'macos'
]);

function stemToken(token) {
    const t = String(token || '').trim();
    if (t.length <= 3 || INVARIANT_S_WORDS.has(t) || /\d/.test(t)) return t;

    // Plurais comuns do Português
    if (t.endsWith('coes') && t.length > 5) return t.slice(0, -4) + 'cao';
    if (t.endsWith('soes') && t.length > 5) return t.slice(0, -4) + 'sao';
    if (t.endsWith('oes') && t.length > 5) return t.slice(0, -3) + 'ao';
    if (t.endsWith('ais') && t.length > 5) return t.slice(0, -3) + 'al';
    if (t.endsWith('eis') && t.length > 5) return t.slice(0, -3) + 'el';
    // Plurais comuns do Inglês
    if (t.endsWith('ies') && t.length > 4) return t.slice(0, -3) + 'y';
    if (t.endsWith('ses') && t.length > 5) return t.slice(0, -2);
    // Plural simples -s (evita cortar palavras curtas ou terminadas em ss/us/is)
    if (t.endsWith('s') && !t.endsWith('ss') && !t.endsWith('us') && !t.endsWith('is')) {
        return t.slice(0, -1);
    }
    return t;
}

// Constrói mapa de sinônimos indexado tanto pelo termo exato quanto pelo radical (stem)
const SYNONYM_INDEX = (() => {
    const map = new Map();
    for (const cluster of BILINGUAL_SYNONYM_CLUSTERS) {
        const normalizedCluster = Array.from(new Set(cluster.flatMap(w => {
            const norm = normalizeText(w);
            return [norm, stemToken(norm)].filter(Boolean);
        })));
        for (const term of normalizedCluster) {
            if (!map.has(term)) map.set(term, new Set());
            const bucket = map.get(term);
            for (const peer of normalizedCluster) {
                if (peer !== term) bucket.add(peer);
            }
        }
    }
    return map;
})();

/**
 * Tokeniza texto técnico preservando siglas de 2 letras (`ia`, `ai`, `db`, `ui`),
 * identificadores compostos com hífen (`adr-g015`, `rate-limit`) e radicais normalizados.
 */
function tokenize(text, options = {}) {
    const norm = normalizeText(text);
    if (!norm) return [];
    const keepStopWords = Boolean(options.keepStopWords);
    const includeStems = options.includeStems !== false;

    const rawTokens = norm.split(/\s+/);
    const out = [];

    for (const raw of rawTokens) {
        const clean = raw.replace(/^-+|-+$/g, '');
        if (!clean) continue;

        const isAllowedShort = clean.length === 2 && (TECHNICAL_2CHAR_ALLOWLIST.has(clean) || /\d/.test(clean));
        if (clean.length < 3 && !isAllowedShort) continue;
        if (!keepStopWords && STOP_WORDS.has(clean)) continue;

        out.push(clean);
        if (includeStems) {
            const stemmed = stemToken(clean);
            if (stemmed && stemmed !== clean) out.push(stemmed);
        }

        // Decompõe termos compostos com hífen (ex: adr-g015 -> adr + g015; rate-limit -> rate + limit)
        if (clean.includes('-')) {
            const parts = clean.split('-').filter(Boolean);
            for (const part of parts) {
                const partAllowedShort = part.length === 2 && (TECHNICAL_2CHAR_ALLOWLIST.has(part) || /\d/.test(part));
                if ((part.length >= 3 || partAllowedShort) && (keepStopWords || !STOP_WORDS.has(part))) {
                    out.push(part);
                    if (includeStems) {
                        const st = stemToken(part);
                        if (st && st !== part) out.push(st);
                    }
                }
            }
        }
    }

    return out;
}

/**
 * Lê e coloca em cache leve (por diretório + mtime) pares de equivalência definidos
 * em arquivos `*glossary*.md` / `*glossario*.md` (ex: `### Cliente (Customer / Account)`).
 */
const glossaryCache = new Map();

function loadDynamicGlossaryMap(rootDir, projectName = '') {
    const dynamicMap = new Map();
    if (!rootDir) return dynamicMap;

    const candidateFiles = [];
    const candidatesToCheck = [
        path.join(rootDir, 'knowledge', 'global', 'GLOSSARY.md'),
        path.join(rootDir, 'knowledge', 'global', 'glossary.md'),
        path.join(rootDir, 'GLOSSARY.md')
    ];
    if (projectName) {
        candidatesToCheck.push(
            path.join(rootDir, 'projects', projectName, 'GLOSSARY.md'),
            path.join(rootDir, 'projects', projectName, 'glossary.md'),
            path.join(rootDir, 'projects', projectName, 'DOCS', 'GLOSSARY.md')
        );
    }

    for (const f of candidatesToCheck) {
        if (fs.existsSync(f)) candidateFiles.push(f);
    }
    if (candidateFiles.length === 0) return dynamicMap;

    for (const filePath of candidateFiles) {
        let mtime = 0;
        try {
            mtime = fs.statSync(filePath).mtimeMs;
        } catch (_) {
            continue;
        }

        const cached = glossaryCache.get(filePath);
        let clusters = null;
        if (cached && cached.mtime === mtime) {
            clusters = cached.clusters;
        } else {
            clusters = [];
            try {
                const raw = fs.readFileSync(filePath, 'utf8');
                const lines = raw.split(/\r?\n/);
                for (const line of lines) {
                    // Captura headings `### Termo (Alias1 / Alias2)` ou `### Termo — Alias`
                    const hMatch = /^#{2,4}\s+([^\r\n]+)$/.exec(line.trim());
                    if (hMatch && !hMatch[1].includes('[Nome do Termo')) {
                        const group = hMatch[1]
                            .split(/[()\/|,;—–]+/)
                            .flatMap(seg => tokenize(seg))
                            .filter(w => !GENERIC_QUERY_VERBS.has(w));
                        if (group.length >= 2 && group.length <= 10) {
                            clusters.push(Array.from(new Set(group)));
                        }
                    }
                    // Captura linhas `- **Sinônimos / Aliases**: a, b, c`
                    const synMatch = /^[-*]\s+\*\*(?:Sin[oô]nimos?|Aliases?|Equivalentes?| Ingl[eê]s|EN|PT)\*\*\s*:\s*(.+)$/i.exec(line.trim());
                    if (synMatch && clusters.length > 0) {
                        const extras = tokenize(synMatch[1]);
                        clusters[clusters.length - 1] = Array.from(new Set([...clusters[clusters.length - 1], ...extras]));
                    }
                }
                glossaryCache.set(filePath, { mtime, clusters });
            } catch (_) {}
        }

        for (const cl of (clusters || [])) {
            for (const term of cl) {
                if (!dynamicMap.has(term)) dynamicMap.set(term, new Set());
                const set = dynamicMap.get(term);
                for (const peer of cl) {
                    if (peer !== term) set.add(peer);
                }
            }
        }
    }

    return dynamicMap;
}

/**
 * Expande uma query em termos ponderados:
 * - Termos literais/radicais da query: peso 1.0 (ou 0.65 se verbo genérico como "decidido")
 * - Sinônimos técnicos PT ⇄ EN e termos do glossário: peso 0.55
 */
function expandQueryTerms(query, options = {}) {
    const baseTokens = tokenize(query, { includeStems: true });
    const termWeights = new Map();
    const primaryKeywords = [];
    const seenPrimary = new Set();

    const dynamicGlossary = loadDynamicGlossaryMap(options.rootDir, options.projectName);

    for (const tok of baseTokens) {
        const w = GENERIC_QUERY_VERBS.has(tok) ? 0.5 : 1.0;
        if (!termWeights.has(tok) || termWeights.get(tok) < w) {
            termWeights.set(tok, w);
        }
        if (!seenPrimary.has(tok)) {
            seenPrimary.add(tok);
            primaryKeywords.push(tok);
        }
    }

    // Expansão bilíngue amortecida (peso 0.55)
    const SYNONYM_WEIGHT = 0.55;
    for (const tok of primaryKeywords) {
        if (GENERIC_QUERY_VERBS.has(tok)) continue;

        const staticPeers = SYNONYM_INDEX.get(tok);
        if (staticPeers) {
            for (const syn of staticPeers) {
                if (!termWeights.has(syn)) {
                    termWeights.set(syn, SYNONYM_WEIGHT);
                }
            }
        }

        const dynPeers = dynamicGlossary.get(tok);
        if (dynPeers) {
            for (const syn of dynPeers) {
                if (!termWeights.has(syn)) {
                    termWeights.set(syn, SYNONYM_WEIGHT);
                }
            }
        }
    }

    // Ordena termos: peso maior primeiro, termos com dígitos/hífens primeiro, depois comprimento
    const expandedList = Array.from(termWeights.entries())
        .map(([term, weight]) => ({ term, weight, isPrimary: weight >= 0.95 }))
        .sort((a, b) => {
            if (b.weight !== a.weight) return b.weight - a.weight;
            const aSpec = /[\d-]/.test(a.term) ? 1 : 0;
            const bSpec = /[\d-]/.test(b.term) ? 1 : 0;
            if (bSpec !== aSpec) return bSpec - aSpec;
            return b.term.length - a.term.length;
        });

    // Agrupa por Conceito da Query (método de expansão estruturada):
    // cada conceito da pergunta original (token base) forma um grupo { primaryTerms, synonymTerms }
    // evitando que um cluster com 15 sinônimos domine um cluster com 2 sinônimos e premiando cobertura multi-conceito!
    const rawConceptTokens = tokenize(query, { includeStems: false });
    const conceptGroups = [];
    const seenConceptRoots = new Set();

    for (const rawTok of rawConceptTokens) {
        const rootKey = stemToken(rawTok);
        if (seenConceptRoots.has(rootKey)) continue;
        seenConceptRoots.add(rootKey);

        const isGeneric = GENERIC_QUERY_VERBS.has(rawTok) || GENERIC_QUERY_VERBS.has(rootKey);
        const primaries = Array.from(new Set([rawTok, rootKey].filter(Boolean)));
        const synonymsSet = new Set();

        if (!isGeneric) {
            for (const p of primaries) {
                const stPeers = SYNONYM_INDEX.get(p);
                if (stPeers) stPeers.forEach(s => { if (!primaries.includes(s)) synonymsSet.add(s); });
                const dynPeers = dynamicGlossary.get(p);
                if (dynPeers) dynPeers.forEach(s => { if (!primaries.includes(s)) synonymsSet.add(s); });
            }
        }

        conceptGroups.push({
            concept: rawTok,
            isGeneric,
            primaryWeight: isGeneric ? 0.45 : 1.0,
            synonymWeight: 0.72,
            primaries,
            synonyms: Array.from(synonymsSet)
        });
    }

    return {
        primaryKeywords,
        expandedTerms: expandedList,
        termWeights,
        conceptGroups
    };
}

// Cache leve em memória da tokenização por documento (chaveado por path + tamanho + amostra)
const preparedDocCache = new Map();
const MAX_DOC_CACHE_ENTRIES = 600;

function prepareDocumentForBm25(doc) {
    const content = String(doc.content || '');
    const title = String(doc.title || '');
    const docPath = String(doc.path || '');
    const cacheKey = `${docPath}|${title}|${content.length}|${content.slice(0, 48)}|${content.slice(-32)}`;

    const cached = preparedDocCache.get(cacheKey);
    if (cached) {
        return {
            doc,
            weightedTf: cached.weightedTf,
            docLen: cached.docLen,
            normTitle: cached.normTitle,
            normPath: cached.normPath,
            normHeaders: cached.normHeaders,
            normContent: cached.normContent
        };
    }

    const titleTokens = tokenize(title);
    const pathTokens = tokenize(docPath.replace(/[\\/._]+/g, ' '));
    const headersText = (content.match(/^#{1,4}\s+.+$/gm) || []).join(' ');
    const headerTokens = tokenize(headersText);
    const bodyTokens = tokenize(content);

    const weightedTf = new Map();
    const addWeighted = (toks, boost) => {
        for (const t of toks) {
            weightedTf.set(t, (weightedTf.get(t) || 0) + boost);
        }
    };

    addWeighted(bodyTokens, 1.0);
    addWeighted(headerTokens, 1.8);
    addWeighted(pathTokens, 2.0);
    addWeighted(titleTokens, 2.8);

    const docLen = Math.max(12, bodyTokens.length + headerTokens.length * 2 + titleTokens.length * 2);
    const entry = {
        weightedTf,
        docLen,
        normTitle: normalizeText(title),
        normPath: normalizeText(docPath),
        normHeaders: normalizeText(headersText),
        normContent: normalizeText(content)
    };

    if (preparedDocCache.size >= MAX_DOC_CACHE_ENTRIES) {
        preparedDocCache.clear();
    }
    preparedDocCache.set(cacheKey, entry);

    return Object.assign({ doc }, entry);
}

/**
 * Ranqueia uma coleção de documentos usando Okapi BM25 com pesos de campos (BM25F-lite):
 * - Título: peso 3.0x
 * - Caminho / nome de arquivo: peso 2.2x
 * - Cabeçalhos Markdown (#..####): peso 2.0x
 * - Corpo do texto: peso 1.0x
 *
 * Cada item de `docs` deve conter `{ id?, path, title?, content, categoryMultiplier? }`.
 */
function rankDocumentsBm25(docs, query, options = {}) {
    if (!Array.isArray(docs) || docs.length === 0 || !query || !String(query).trim()) {
        return [];
    }

    const k1 = Number(options.k1) || 1.5;
    const b = Number(options.b) || 0.75;
    const { expandedTerms, conceptGroups } = expandQueryTerms(query, options);
    if (expandedTerms.length === 0) return [];

    const normQuery = normalizeText(query);
    const preparedDocs = [];
    const docFreq = new Map();
    let totalDocLen = 0;

    for (const doc of docs) {
        const content = String(doc.content || '');
        if (!content.trim()) continue;

        const prepared = prepareDocumentForBm25(doc);
        totalDocLen += prepared.docLen;

        for (const t of prepared.weightedTf.keys()) {
            docFreq.set(t, (docFreq.get(t) || 0) + 1);
        }

        preparedDocs.push(prepared);
    }

    const N = preparedDocs.length;
    if (N === 0) return [];
    const avgdl = totalDocLen / N;

    const results = [];

    const meaningfulConcepts = conceptGroups.filter(g => !g.isGeneric);

    for (const item of preparedDocs) {
        const termBm25 = (term) => {
            const tf = item.weightedTf.get(term) || 0;
            if (tf <= 0) return 0;
            const df = docFreq.get(term) || 0;
            const idf = Math.log(1 + (N - df + 0.5) / (df + 0.5));
            const numerator = tf * (k1 + 1);
            const denominator = tf + k1 * (1 - b + b * (item.docLen / avgdl));
            return idf * (numerator / denominator);
        };

        let bm25Score = 0;
        let primaryHits = 0;
        let coveredConcepts = 0;
        let totalMatchedTerms = 0;

        for (const group of conceptGroups) {
            const groupScores = [];
            let hitPrimaryInGroup = false;

            for (const p of group.primaries) {
                const s = termBm25(p);
                if (s > 0) {
                    hitPrimaryInGroup = true;
                    totalMatchedTerms++;
                    groupScores.push(s * group.primaryWeight);
                }
            }
            for (const syn of group.synonyms) {
                const s = termBm25(syn);
                if (s > 0) {
                    totalMatchedTerms++;
                    groupScores.push(s * group.synonymWeight);
                }
            }

            if (groupScores.length > 0) {
                groupScores.sort((a, b) => b - a);
                // Melhor evidência do conceito + bônus amortecido para termos adicionais do mesmo cluster
                let groupContribution = groupScores[0];
                for (let i = 1; i < Math.min(groupScores.length, 4); i++) {
                    groupContribution += groupScores[i] * 0.22;
                }
                bm25Score += groupContribution;
                if (hitPrimaryInGroup) primaryHits++;
                if (!group.isGeneric) coveredConcepts++;
            }
        }

        if (totalMatchedTerms === 0) continue;

        // Escala para faixa amigável compatível com os scores existentes do Cockpit
        let finalScore = bm25Score * 18;

        // Bônus determinístico para frase exata
        if (normQuery.length > 3) {
            if (item.normTitle.includes(normQuery)) finalScore += 55;
            else if (item.normHeaders.includes(normQuery)) finalScore += 35;
            if (item.normPath.includes(normQuery)) finalScore += 28;
            if (item.normContent.includes(normQuery)) finalScore += 32;
        }

        // Bônus de cobertura multi-conceito (funciona tanto para match literal quanto bilíngue PT ⇄ EN!)
        if (meaningfulConcepts.length >= 2 && coveredConcepts >= meaningfulConcepts.length) {
            finalScore += 28;
        } else if (coveredConcepts >= 2) {
            finalScore += 14 * (coveredConcepts - 1);
        }

        const multiplier = Number(item.doc.categoryMultiplier) || 1.0;
        finalScore = Math.round(finalScore * multiplier * 10) / 10;

        if (finalScore > 0) {
            results.push({
                doc: item.doc,
                score: Math.max(1, Math.round(finalScore)),
                rawBm25: bm25Score,
                primaryHits,
                matchedTermsCount: totalMatchedTerms,
                expandedKeywords: expandedTerms.map(e => e.term)
            });
        }
    }

    results.sort((a, b) => (b.score - a.score) || (b.primaryHits - a.primaryHits) || (b.rawBm25 - a.rawBm25));
    return results;
}

/**
 * Seleciona cirurgicamente a(s) melhor(es) seção(ões) Markdown de um documento
 * pontuando cada seção `#{1,4}` com BM25 + expansão bilíngue PT ⇄ EN.
 */
function extractBestSectionBm25(markdown, query, options = {}) {
    if (!markdown) return '';
    const maxChars = Number(options.maxChars) || 1400;
    const includeHeaderIntro = Boolean(options.includeHeaderIntro);
    const clean = String(markdown).replace(/\r\n/g, '\n').trim();
    if (clean.length <= maxChars) return clean;

    const sections = clean.split(/(?=^#{1,4}\s+)/m).filter(s => s.trim().length > 0);
    if (sections.length <= 1) {
        const { expandedTerms } = expandQueryTerms(query, options);
        const normClean = normalizeText(clean);
        for (const { term } of expandedTerms) {
            const idx = normClean.indexOf(term);
            if (idx !== -1) {
                const start = Math.max(0, idx - Math.floor(maxChars * 0.3));
                const end = Math.min(clean.length, start + maxChars);
                let slice = clean.slice(start, end).trim();
                if (start > 0) slice = '...' + slice;
                if (end < clean.length) slice += '...';
                return slice;
            }
        }
        return clean.slice(0, maxChars).trim() + '...';
    }

    const sectionDocs = sections.map((sec, idx) => {
        const firstLine = (sec.split('\n')[0] || '').replace(/^#+\s*/, '');
        return {
            idx,
            title: firstLine,
            path: '',
            content: sec,
            categoryMultiplier: 1.0
        };
    });

    const ranked = rankDocumentsBm25(sectionDocs, query, options);
    if (ranked.length === 0) {
        return clean.slice(0, maxChars).trim() + '...';
    }

    if (!includeHeaderIntro) {
        const bestSec = ranked[0].doc.content.trim();
        if (bestSec.length <= maxChars) return bestSec;
        return bestSec.slice(0, maxChars).trim() + '...';
    }

    // Modo multi-seção cirúrgico (usado pelo MCP): preserva introdução curta + melhores seções na ordem original
    const picked = [];
    let used = 0;

    if (sections[0].length <= Math.floor(maxChars * 0.35)) {
        picked.push({ idx: 0, text: sections[0].trim() });
        used += sections[0].length;
    }

    for (const r of ranked) {
        if (picked.some(p => p.idx === r.doc.idx)) continue;
        const secText = r.doc.content.trim();
        if (used + secText.length <= maxChars) {
            picked.push({ idx: r.doc.idx, text: secText });
            used += secText.length + 2;
        } else {
            const remain = maxChars - used;
            if (remain > 220) {
                picked.push({ idx: r.doc.idx, text: secText.slice(0, remain).trim() + '\n[...]' });
            }
            break;
        }
    }

    picked.sort((a, b) => a.idx - b.idx);
    return picked.map(p => p.text).join('\n\n');
}

module.exports = {
    STOP_WORDS,
    TECHNICAL_2CHAR_ALLOWLIST,
    BILINGUAL_SYNONYM_CLUSTERS,
    normalizeText,
    stemToken,
    tokenize,
    expandQueryTerms,
    rankDocumentsBm25,
    extractBestSectionBm25
};
