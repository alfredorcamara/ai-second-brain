/**
 * AI SECOND BRAIN — Brain Search & Q&A Engine ("Pergunte ao Cérebro")
 * Motor determinístico de recuperação de documentos com síntese via AI Gateway.
 * 
 * Princípios mandatórios:
 * 1. Zero Fabricação: Respostas da IA ancoradas estritamente nos trechos recuperados.
 * 2. Citações Clicáveis: Todas as afirmações indicam arquivos exatos de origem.
 * 3. Alta Performance: Busca determinística executada em <15ms.
 */

const fs = require('fs');
const path = require('path');
const usageLedger = require('./usage-ledger');
const { scanVault } = require('./scan-vault');
const aiGateway = require('./ai-gateway');
const bm25 = require('./bm25-bilingual');

function stripUnreviewedMarkdown(markdown) {
    if (!markdown || !/\[status:\s*unreviewed\]/i.test(markdown)) return markdown || '';
    const sections = String(markdown).split(/(?=^##\s+)/m);
    const hadH2 = sections.some(sec => /^##\s+/.test(sec));
    const kept = sections.filter(sec => !/^##\s+[^\r\n]*\[status:\s*unreviewed\]/i.test(sec));
    const hasRemainingH2 = kept.some(sec => /^##\s+/.test(sec));
    if (hadH2 && !hasRemainingH2) return '';
    return kept.join('').trim();
}

// Stopwords básicas em Português e Inglês para filtrar da query
const STOP_WORDS = new Set([
    'a', 'o', 'as', 'os', 'um', 'uma', 'uns', 'umas', 'de', 'do', 'da', 'dos', 'das',
    'em', 'no', 'na', 'nos', 'nas', 'por', 'para', 'com', 'sem', 'sob', 'sobre',
    'e', 'ou', 'mas', 'que', 'se', 'como', 'quando', 'onde', 'qual', 'quais', 'quem',
    'porque', 'por que', 'porquê', 'qual', 'foi', 'é', 'sao', 'são', 'ser', 'estar',
    'the', 'is', 'at', 'which', 'on', 'in', 'and', 'or', 'to', 'for', 'with', 'from',
    'what', 'how', 'why', 'where', 'when', 'who'
]);

function normalizeText(text) {
    if (!text) return '';
    return text
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '') // remove acentos
        .replace(/[^\w\s-]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim();
}

function extractKeywords(query, options = {}) {
    const { expandedTerms } = bm25.expandQueryTerms(query, options);
    return expandedTerms.map(e => e.term);
}

/**
 * Extrai o trecho mais relevante de um arquivo em torno das palavras-chave encontradas.
 * Prioriza seções iniciadas por headers Markdown (## Título).
 */
function extractBestSnippet(content, keywords, query, maxLength = 1400, options = {}) {
    if (!content) return '';
    const sectionSnippet = bm25.extractBestSectionBm25(content, query || (Array.isArray(keywords) ? keywords.join(' ') : ''), {
        maxChars: maxLength,
        rootDir: options.rootDir,
        projectName: options.projectName
    });
    return cleanSnippetFormatting(sectionSnippet);
}

/**
 * Limpa artefatos visuais de Markdown que prejudicam a leitura do trecho.
 */
function cleanSnippetFormatting(text) {
    if (!text) return '';
    let cleaned = text.replace(/\r\n/g, '\n');
    // Remove separadores de tabela cortados ex: |---|---|
    cleaned = cleaned.replace(/^\s*\|[-:\s|]+\|\s*$/gm, '');
    // Remove separadores horizontais excessivos (---)
    cleaned = cleaned.replace(/\n-{3,}\n/g, '\n\n');
    // Remove múltiplas quebras de linha consecutivas
    cleaned = cleaned.replace(/\n{3,}/g, '\n\n');
    return cleaned.trim();
}

/**
 * Classifica a categoria do documento a partir do caminho normalizado para o filtro estrito.
 */
function classifyFileCategory(rawPath) {
    const p = (rawPath || '').replace(/\\/g, '/').toLowerCase();
    // 1. Research Lab tem precedência estrita para qualquer arquivo em RESEARCH/
    if (p.includes('/research/') || p.startsWith('research/')) {
        return 'research';
    }
    // 2. Decisões Arquiteturais (ADRs) - pasta DECISIONS/ ou arquivo que comece com adr- ou adr_
    const fileName = p.split('/').pop() || '';
    if (p.includes('/decisions/') || p.startsWith('decisions/') || fileName.startsWith('adr-') || fileName.startsWith('adr_')) {
        return 'decision';
    }
    // 3. Regras Universais e Governança
    if (p.startsWith('.agents/rules/') || p.endsWith('agents.md') || p.endsWith('gemini.md') || p.includes('/rules/')) {
        return 'rules';
    }
    // 4. Lições Aprendidas
    if (p.includes('lessons_learned') || p.includes('lessons-learned') || fileName === 'lessons.md' || p.includes('/memory/lessons')) {
        return 'lessons';
    }
    // 5. Contratos e Estado do Projeto
    if (p.endsWith('project.md') || p.endsWith('current_state.md') || p.endsWith('current-state.md') || p.endsWith('architecture.md')) {
        return 'project';
    }
    return 'other';
}

const VAULT_SCAN_TTL_MS = 1500;
let recentVaultScanCache = { rootDir: '', ts: 0, vault: null };

function getCachedVaultScan(rootDir, forceFresh = false) {
    const resolvedRoot = path.resolve(rootDir);
    const now = Date.now();
    if (!forceFresh && recentVaultScanCache.vault && recentVaultScanCache.rootDir === resolvedRoot && (now - recentVaultScanCache.ts) < VAULT_SCAN_TTL_MS) {
        return recentVaultScanCache.vault;
    }
    const vault = scanVault(resolvedRoot);
    recentVaultScanCache = { rootDir: resolvedRoot, ts: now, vault };
    return vault;
}

/**
 * Recupera documentos relevantes do Vault com Okapi BM25 + expansão bilíngue PT ⇄ EN (ADR-G015 · Fase 3).
 */
function retrieveRelevantSnippets(rootDir, query, options = {}) {
    if (!query || !query.trim()) return [];

    const vault = getCachedVaultScan(rootDir, Boolean(options.freshScan));
    const files = vault.files || [];
    const targetProjectRaw = String(options.projectName || options.scope || '').trim();
    const targetProject = targetProjectRaw.toLowerCase();
    const targetCategory = (options.categoryFilter || options.category || '').toLowerCase().trim();

    const candidateDocs = [];

    for (const file of files) {
        if (!file.content || file.content.trim().length === 0) continue;

        // Caminho bruto normalizado (mantém '/')
        const rawPath = (file.path || '').replace(/\\/g, '/').toLowerCase();

        // Se o usuário especificou um projeto, restringe estritamente aos arquivos desse projeto
        if (targetProject) {
            if (!rawPath.startsWith(`projects/${targetProject}/`)) {
                continue;
            }
        }

        // Filtro ESTRITO de tipo de documento (categoryFilter)
        if (targetCategory && targetCategory !== 'all') {
            if (classifyFileCategory(rawPath) !== targetCategory) {
                continue;
            }
        }

        // Remove seções automáticas ainda não revisadas pelo desenvolvedor ([status: unreviewed])
        const cleanContent = stripUnreviewedMarkdown(file.content);
        if (!cleanContent) continue;

        // Prioridade calibrada por tipo de contrato (Governança e Memória têm bônus proporcional)
        let categoryMultiplier = 1.0;
        if (rawPath.includes('/decisions/') || rawPath.startsWith('decisions/') || file.category === 'decisions') {
            categoryMultiplier = 1.40;
        } else if (rawPath.endsWith('current_state.md') || rawPath.endsWith('current-state.md')) {
            categoryMultiplier = 1.32;
        } else if (rawPath.endsWith('project.md') || rawPath.endsWith('architecture.md')) {
            categoryMultiplier = 1.30;
        } else if (rawPath.includes('lessons_learned.md') || rawPath.includes('lessons-learned')) {
            categoryMultiplier = 1.30;
        } else if (rawPath.startsWith('.agents/rules/') || rawPath.includes('/rules/')) {
            categoryMultiplier = 1.28;
        } else if (rawPath.includes('/actionable/')) {
            categoryMultiplier = 1.18;
        } else if (rawPath.endsWith('glossary.md') || rawPath.endsWith('glossario.md')) {
            categoryMultiplier = 0.85;
        }

        candidateDocs.push({
            fileRef: file,
            id: file.id,
            path: file.path,
            title: file.title || file.name || '',
            content: cleanContent,
            categoryMultiplier
        });
    }

    const ranked = bm25.rankDocumentsBm25(candidateDocs, query, {
        rootDir,
        projectName: targetProjectRaw
    });

    const limit = options.limit || 12;
    return ranked.slice(0, limit).map((r) => {
        const file = r.doc.fileRef;
        const snippet = extractBestSnippet(r.doc.content, r.expandedKeywords, query, 1400, {
            rootDir,
            projectName: targetProjectRaw
        });
        return {
            file: {
                id: file.id,
                path: file.path,
                name: file.name,
                title: file.title,
                category: file.category,
                icon: file.icon,
                content: r.doc.content
            },
            score: r.score,
            snippet
        };
    });
}

/**
 * "Pergunte ao Cérebro" completo: Recuperação determinística + Síntese com IA via Gateway.
 */
async function askBrain(rootDir, query, options = {}) {
    const trimmedQuery = (query || '').trim();
    if (!trimmedQuery) {
        throw new Error('A pergunta não pode ficar vazia.');
    }

    const startedAt = Date.now();
    let resumedFromStage1 = false;
    let retrieved = [];

    if (Array.isArray(options.preRetrievedSources) && options.preRetrievedSources.length > 0) {
        resumedFromStage1 = true;
        retrieved = options.preRetrievedSources
            .filter(s => s && typeof s.path === 'string' && typeof s.snippet === 'string')
            .slice(0, 12)
            .map(s => ({
                file: {
                    id: s.id || s.path,
                    path: s.path,
                    name: path.basename(s.path),
                    title: s.title || path.basename(s.path, '.md'),
                    category: s.category || 'other',
                    icon: s.icon || '📄',
                    content: s.snippet
                },
                score: Number(s.score) || 50,
                snippet: s.snippet
            }));
    }

    if (retrieved.length === 0) {
        resumedFromStage1 = false;
        retrieved = retrieveRelevantSnippets(rootDir, trimmedQuery, options);
    }

    // Se o usuário solicitou apenas a busca rápida determinística (ex: visualização instantânea de snippets)
    if (options.fastOnly) {
        return {
            success: true,
            query: trimmedQuery,
            isFastOnly: true,
            sources: retrieved.map(r => ({
                path: r.file.path,
                title: r.file.title,
                category: r.file.category,
                icon: r.file.icon,
                score: r.score,
                snippet: r.snippet
            })),
            latencyMs: Date.now() - startedAt
        };
    }

    // Se nenhum documento relevante foi encontrado
    if (retrieved.length === 0) {
        let filterHint = '';
        if (options.categoryFilter && options.categoryFilter !== 'all') {
            const catNames = {
                decision: '⚖️ ADRs (Decisões Arquiteturais)',
                research: '🔬 Research Lab (Pesquisas)',
                rules: '🛡️ Regras Universais',
                lessons: '🧠 Lições Aprendidas',
                project: '📦 Contratos de Projetos'
            };
            const catName = catNames[options.categoryFilter] || options.categoryFilter;
            filterHint = ` na categoria **${catName}**`;
        }
        if (options.projectName) {
            filterHint += ` no projeto **${options.projectName}**`;
        }
        return {
            success: true,
            query: trimmedQuery,
            answerMarkdown: `Não foram encontrados documentos relevantes no cofre com informações sobre **"${trimmedQuery}"**${filterHint}.\n\n💡 **Dica de Usabilidade**: Tente alternar a categoria para **[Todas as Categorias]** ou o escopo para **[Global]** para expandir a busca a outros documentos do Segundo Cérebro.`,
            sources: [],
            latencyMs: Date.now() - startedAt
        };
    }

    // Inteligência de corte dinâmico para síntese de IA:
    // Perguntas conceituais, amplas ou com palavras-chave únicas (ex: "crm", "arquitetura", "geral", "visão geral")
    // recebem até 7 trechos no prompt; perguntas pontuais ou específicas recebem 4 a 5 trechos.
    const normQ = normalizeText(trimmedQuery);
    const isBroadQuery = normQ.length < 18 || 
                         /(visao geral|panorama|geral|arquitetura|completo|todos|resumo|modulo|quais|como funciona)/i.test(trimmedQuery);
    const synthesisLimit = isBroadQuery ? Math.min(retrieved.length, 7) : Math.min(retrieved.length, 5);
    const contextResults = retrieved.slice(0, synthesisLimit);

    // Prepara o bloco de trechos para alimentar o LLM
    const contextBlocks = contextResults.map((r, i) => {
        return `[Documento ${i + 1}]: ${r.file.path}\nTítulo: ${r.file.title} (Categoria: ${r.file.category})\nTRECHO:\n"""\n${r.snippet}\n"""`;
    }).join('\n\n');

    const categoryLabels = {
        decision: '⚖️ ADRs (Decisões Arquiteturais)',
        research: '🔬 Research Lab (Pesquisas)',
        rules: '🛡️ Regras Universais',
        lessons: '🧠 Lições Aprendidas',
        project: '📦 Contratos de Projetos'
    };
    const activeCatLabel = (options.categoryFilter && options.categoryFilter !== 'all')
        ? (categoryLabels[options.categoryFilter] || options.categoryFilter)
        : '';

    const promptUser = `PERGUNTA DO DESENVOLVEDOR:
"${trimmedQuery}"

${options.projectName ? `PROJETO EM FOCO (ESCOPO RESTRITO): ${options.projectName}\n` : 'ESCOPO: Todo o Cérebro (Global)\n'}${activeCatLabel ? `CATEGORIA RESTRITA: ${activeCatLabel}\n` : 'CATEGORIA: Todas as Categorias\n'}
TRECHOS DOS DOCUMENTOS RECUPERADOS DO COFRE:
${contextBlocks}

INSTRUÇÕES DE SÍNTESE:
1. Responda à pergunta do desenvolvedor com base EXCLUSIVAMENTE nos trechos acima.
2. Respeite com rigor o projeto em foco e a categoria selecionada. Se os trechos não cobrirem a dúvida ou forem insuficientes, aponte essa ausência claramente sem tentar supor ou completar com informações externas.
3. Cite as fontes explicitamente com links Markdown [Nome](caminho). Se algo não estiver nos trechos, declare expressamente que não está documentado.`;

    const systemPrompt = `Você é o Oráculo de Memória e Conhecimento do AI Second Brain.
Sua missão é sintetizar respostas precisas, claras e técnicas para o desenvolvedor com base estritamente nas regras, decisões (ADRs), lições aprendidas e contratos do repositório.

DIRETRIZES INEGOCIÁVEIS (ZERO FABRICAÇÃO):
1. Baseie sua resposta EXCLUSIVAMENTE nas evidências apresentadas nos trechos. NUNCA invente fatos, regras, arquivos ou números.
2. Seja conciso e direto ao ponto. Use listas com marcadores e código quando relevante.
3. Para cada fato chave ou decisão mencionada, cite o documento de origem no formato: [Título ou Arquivo](caminho).
4. Se os trechos não contiverem a resposta, responda claramente: "Esta informação não consta na documentação atual do repositório."
5. Destaque lições aprendidas ou decisões arquiteturais prévias quando tiverem relação direta com a pergunta.`;

    const fullMatchedChars = retrieved.slice(0, synthesisLimit).reduce((acc, r) => acc + String(r.file?.content || '').length, 0);
    if (fullMatchedChars > contextBlocks.length + 400) {
        const activeCfg = (aiGateway && typeof aiGateway.getConfig === 'function' ? aiGateway.getConfig() : null) || {};
        usageLedger.recordSaving({
            strategy: 'surgical-context',
            confidence: 'estimated',
            provider: activeCfg.provider || 'local',
            providerName: activeCfg.providerName || activeCfg.provider || 'AI',
            model: activeCfg.model || '',
            stage: 'ask-brain',
            project: options.projectName || '',
            savedTokens: Math.round((fullMatchedChars - contextBlocks.length) / 4),
            detail: `Snippets (${Math.min(retrieved.length, synthesisLimit)} docs)`
        });
    }

    const sources = retrieved.map((r, idx) => ({
        path: r.file.path,
        title: r.file.title,
        category: r.file.category,
        icon: r.file.icon,
        score: r.score,
        snippet: r.snippet,
        isSynthesized: idx < synthesisLimit
    }));

    let aiRes;
    try {
        aiRes = await aiGateway.chatCompletion([
            { role: 'system', content: systemPrompt },
            { role: 'user', content: promptUser }
        ], { temperature: 0.1, maxTokens: 1800, stage: 'ask-brain', project: options.projectName || '' });
    } catch (aiErr) {
        // Preserva 100% do progresso da Etapa 1 (fontes e trechos já recuperados) para retomada sem retrabalho
        aiErr.partialSources = sources;
        aiErr.totalFound = retrieved.length;
        aiErr.synthesizedCount = synthesisLimit;
        aiErr.stage = 'ask-brain';
        throw aiErr;
    }

    return {
        success: true,
        query: trimmedQuery,
        answer: aiRes.content,
        answerMarkdown: aiRes.content,
        sources,
        totalFound: retrieved.length,
        synthesizedCount: synthesisLimit,
        resumedFromStage1,
        model: aiRes.model,
        provider: aiRes.provider,
        usage: aiRes.usage,
        latencyMs: Date.now() - startedAt
    };
}

function invalidateSearchCache() {
    recentVaultScanCache = { rootDir: '', ts: 0, vault: null };
}

module.exports = {
    normalizeText,
    extractKeywords,
    extractBestSnippet,
    classifyFileCategory,
    retrieveRelevantSnippets,
    invalidateSearchCache,
    askBrain
};
