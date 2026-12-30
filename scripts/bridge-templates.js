'use strict';
/**
 * AI SECOND BRAIN — Bridge Templates (fonte única das pontes de IA)
 *
 * Todas as pontes (.cursorrules, CLAUDE.md, GEMINI.md, AGENTS.md, .windsurfrules,
 * .clinerules e .github/copilot-instructions.md) são geradas aqui, com o MESMO corpo.
 * Apenas o título muda por ferramenta.
 *
 * Princípio de Fonte Única de Verdade (SSOT):
 *   A ponte atua estritamente como ROTEADOR e CONSTITUIÇÃO DE REGRAS (estática).
 *   Ela NÃO duplica estado, stack ou decisões — força a IA a ler os contratos reais.
 *
 * Usado por:
 *   - scripts/create-project.js    (greenfield CLI)
 *   - scripts/link-project.js      (brownfield CLI)
 *   - scripts/quickstart-grill.js  (sabatina técnica)
 *   - server.js                    (criação Express e endpoint /api/projects/:name/bridges)
 *
 * Zero dependências externas.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const { tr } = require('./i18n-cli');

const BRIDGES = {
    cursor: { file: '.cursorrules', tool: 'Cursor AI' },
    claude: { file: 'CLAUDE.md', tool: 'Claude Code' },
    windsurf: { file: '.windsurfrules', tool: 'Windsurf (Cascade)' },
    antigravity: { file: 'GEMINI.md', tool: 'Google Antigravity' },
    copilot: { file: '.github/copilot-instructions.md', tool: 'GitHub Copilot' },
    cline: { file: '.clinerules', tool: 'Cline / Roo Code' },
    agents: { file: 'AGENTS.md', tool: 'Agentes de IA (padrão AGENTS.md)' }
};

const ALL_KEYS = Object.keys(BRIDGES);

function isExternalLinkedProject(projectDir) {
    if (!projectDir) return false;
    try {
        return fs.lstatSync(projectDir).isSymbolicLink();
    } catch (_) {
        return false;
    }
}

function normalizePrefix(prefix, projectName) {
    const cleaned = (prefix === undefined || prefix === null)
        ? ''
        : String(prefix).replace(/[\u0000-\u001F\u007F`<>|"*?]/g, '').trim();
    let p = cleaned === ''
        ? `projects/${projectName}/`
        : cleaned.replace(/\\/g, '/');
    if (!p.endsWith('/')) p += '/';
    return p;
}

function resolveDefaultBridgePrefix({ projectDir, projectName, pathPrefix } = {}) {
    if (pathPrefix !== undefined && pathPrefix !== null && String(pathPrefix).trim() !== '') {
        return normalizePrefix(pathPrefix, projectName);
    }
    if (isExternalLinkedProject(projectDir)) {
        return './';
    }
    return normalizePrefix('', projectName);
}

function buildBridgeContent({ projectName, tool = 'agents', pathPrefix, rootDir, lang, generation = 'current' } = {}) {
    const meta = BRIDGES[tool] || BRIDGES.agents;
    const p = normalizePrefix(pathPrefix, projectName);
    const isHubPath = p === `projects/${projectName}/`;
    const pick = (ptStr, enStr) => {
        if (lang === 'en') return enStr;
        if (lang === 'pt') return ptStr;
        return tr(ptStr, enStr);
    };

    const globalLessons = isHubPath && rootDir
        ? pick(`\n6. Lições globais do framework: \`memory/lessons-learned.md\``, `\n6. Framework global lessons: \`memory/lessons-learned.md\``)
        : '';

    const jevBulletPt = generation === 'v1.5.2'
        ? `- **Código determinístico primeiro (AI Decision Gate):** Prefira regras e código determinístico a chamadas de IA/LLM quando uma solução direta resolver.`
        : `- **Código determinístico primeiro (AI Decision Gate / Padrão JEV):** Prefira regras e código determinístico a chamadas de IA/LLM quando uma solução direta resolver. Para fluxos de classificação, triagem ou decisão, proponha e implemente o padrão **AIJev / JEV** (\`IDecisionProvider\` + \`RulesDecisionProvider\` retornando \`decision\`, \`ruleId\`, \`confidence\` e \`rationale\`) em vez de chamar LLM diretamente.`;

    const jevBulletEn = generation === 'v1.5.2'
        ? `- **Deterministic code first (AI Decision Gate):** Prefer deterministic rules and code over AI/LLM calls when a direct solution solves it.`
        : `- **Deterministic code first (AI Decision Gate / JEV Pattern):** Prefer deterministic rules and code over AI/LLM calls when a direct solution solves it. For classification, triage, or decision workflows, propose and implement the **AIJev / JEV** pattern (\`IDecisionProvider\` + \`RulesDecisionProvider\` returning \`decision\`, \`ruleId\`, \`confidence\`, and \`rationale\`) instead of calling an LLM directly.`;

    const includeMcpSection = generation !== 'v1.5.2' && generation !== 'v1.6.0';
    const includeProposeLesson = generation === 'current';

    const proposeLessonPt = includeProposeLesson
        ? `\n- **Quando o desenvolvedor corrigir um erro recorrente, convenção ou desvio arquitetural:** proponha a lição em quarentena com \`propose_lesson\` para aprovação em 1 clique no Cockpit.`
        : '';
    const proposeLessonEn = includeProposeLesson
        ? `\n- **When the developer corrects a recurring mistake, convention, or architectural drift:** queue a lesson draft via \`propose_lesson\` for 1-click human approval in the Cockpit.`
        : '';

    const mcpSectionPt = includeMcpSection ? `

## 5. Integração Automática via MCP (Economia de Contexto & Telemetria)
Se o servidor MCP **\`ai-second-brain\`** estiver disponível nesta IDE:
- **Antes de criar páginas, formulários, endpoints ou alterar código relevante:** chame automaticamente \`get_project_context(project="${projectName}", topic="<resumo da tarefa>")\` para receber contexto cirúrgico sem precisar varrer o repositório inteiro.
- **Para dúvidas técnicas, padrões ou histórico:** use \`search_brain\` ou \`get_research_summary\` antes de ler múltiplos arquivos.
- **Antes de sugerir chamadas a LLMs ou regras de decisão:** consulte \`check_decision_gate\` (0ms).${proposeLessonPt}
- **Ao concluir uma entrega relevante:** registre um resumo conciso com \`log_dev_session\`.` : '';

    const mcpSectionEn = includeMcpSection ? `

## 5. Automatic MCP Integration (Surgical Context & Telemetry)
When the **\`ai-second-brain\`** MCP server is available in this IDE:
- **Before creating pages, forms, endpoints, or making meaningful code changes:** automatically call \`get_project_context(project="${projectName}", topic="<short task summary>")\` to receive surgical context without scanning the whole repository.
- **For technical questions, patterns, or prior research:** call \`search_brain\` or \`get_research_summary\` before reading multiple files.
- **Before proposing LLM calls or decision logic:** call \`check_decision_gate\` (0ms).${proposeLessonEn}
- **When finishing a meaningful task:** call \`log_dev_session\` with a concise summary.` : '';

    return pick(
`# Instruções para ${meta.tool} — ${projectName}

> Projeto governado pelo **AI Second Brain**. Estas regras valem para TODA resposta e TODA alteração de código neste repositório.
> **Fonte Única de Verdade (SSOT):** Esta ponte define apenas o roteamento e as regras inegociáveis. Ela **não** armazena estado nem stack para evitar desatualização. É obrigatório ler os contratos abaixo antes de agir.

## 1. Contratos de Leitura Obrigatória (nesta ordem)
1. \`${p}PROJECT.md\` — visão do produto, stack oficial e regras de negócio
2. \`${p}ARCHITECTURE.md\` — desenho de componentes, fluxos de dados e padrões
3. \`${p}CURRENT_STATE.md\` — estado atual, o que está pronto, em andamento e bloqueado
4. \`${p}DECISIONS/\` — decisões arquiteturais imutáveis (ADRs) vigentes
5. \`${p}LESSONS_LEARNED.md\` — erros e incidentes que não podem ser repetidos${globalLessons}

## 2. Regras Absolutas de Governança
- **Bloqueio de leitura:** NUNCA assuma a stack, proponha código ou altere a arquitetura sem antes ler \`${p}PROJECT.md\`, \`${p}ARCHITECTURE.md\` e \`${p}CURRENT_STATE.md\`.
- **Zero fabricação:** NUNCA invente bibliotecas, telas, endpoints, tabelas ou regras de negócio que não estejam nos contratos ou no pedido explícito do desenvolvedor.
- **Transparência sobre lacunas:** Se uma informação não estiver documentada nos contratos, diga explicitamente: *"não consta nos contratos"* e pergunte antes de assumir.
- **Proteção de stack e arquitetura:** NUNCA proponha tecnologia fora da stack oficial nem altere a arquitetura sem antes sugerir o registro de um novo ADR em \`${p}DECISIONS/\`.
${jevBulletPt}
- **Segurança:** NUNCA grave segredos, chaves de API, tokens ou senhas em código, logs ou documentação.
- **Catálogos dinâmicos:** NUNCA crie listas fixas (hardcoded) de modelos de IA; catálogos de modelos devem ser obtidos dinamicamente via API.

## 3. Ciclo de Atualização da Memória (ao concluir uma tarefa)
1. Proponha a atualização de \`${p}CURRENT_STATE.md\` (itens concluídos, próximos passos e bloqueios).
2. Se houve decisão técnica ou escolha de biblioteca/padrão, proponha um novo ADR em \`${p}DECISIONS/\`.
3. Se foi corrigido um bug ou incidente relevante, proponha o registro em \`${p}LESSONS_LEARNED.md\`.
4. **Humano no controle:** Nunca grave alterações nos contratos sem a confirmação do desenvolvedor.

## 4. Verificação de Aderência
Se o desenvolvedor perguntar *"o que dizem suas instruções do projeto?"*, leia os contratos da Seção 1 e responda citando o nome do projeto, a stack oficial lida de \`${p}PROJECT.md\`, o status atual lido de \`${p}CURRENT_STATE.md\` e as regras das Seções 2 e 3.${mcpSectionPt}
`,
`# Instructions for ${meta.tool} — ${projectName}

> Project governed by **AI Second Brain**. These rules apply to EVERY answer and EVERY code change in this repository.
> **Single Source of Truth (SSOT):** This bridge defines routing and non-negotiable rules only. It does **not** store state or stack to prevent drift. Reading the contracts below before acting is mandatory.

## 1. Mandatory Contracts to Read (in this order)
1. \`${p}PROJECT.md\` — product vision, official stack and business rules
2. \`${p}ARCHITECTURE.md\` — component design, data flows and patterns
3. \`${p}CURRENT_STATE.md\` — current state, what is done, in progress and blocked
4. \`${p}DECISIONS/\` — active immutable Architecture Decision Records (ADRs)
5. \`${p}LESSONS_LEARNED.md\` — mistakes and incidents that must not be repeated${globalLessons}

## 2. Absolute Governance Rules
- **Read gate:** NEVER assume the stack, propose code or change architecture without first reading \`${p}PROJECT.md\`, \`${p}ARCHITECTURE.md\` and \`${p}CURRENT_STATE.md\`.
- **Zero fabrication:** NEVER invent libraries, screens, endpoints, tables or business rules that are not in the contracts or in the developer's explicit request.
- **Gap transparency:** If information is not documented in the contracts, state explicitly: *"not in the contracts"* and ask before assuming.
- **Stack & architecture protection:** NEVER propose technology outside the official stack or change the architecture without first suggesting a new ADR in \`${p}DECISIONS/\`.
${jevBulletEn}
- **Security:** NEVER write secrets, API keys, tokens or passwords in code, logs or documentation.
- **Dynamic catalogs:** NEVER hardcode lists of AI models; model catalogs must be fetched dynamically via API.

## 3. Memory Update Cycle (when finishing a task)
1. Propose updating \`${p}CURRENT_STATE.md\` (completed items, next steps and blockers).
2. If a technical decision or library/pattern choice was made, propose a new ADR in \`${p}DECISIONS/\`.
3. If a relevant bug or incident was fixed, propose recording it in \`${p}LESSONS_LEARNED.md\`.
4. **Human in the loop:** Never write changes to the contracts without the developer's confirmation.

## 4. Adherence Check
If the developer asks *"what do your project instructions say?"*, read the contracts in Section 1 and answer citing the project name, the official stack read from \`${p}PROJECT.md\`, the current status read from \`${p}CURRENT_STATE.md\`, and the rules in Sections 2 and 3.${mcpSectionEn}
`);
}

/**
 * Obtém a chave da ferramenta de IA ativa configurada em brain.config.json.
 * Mapeia o motor selecionado na Arquitetura do Sistema para a chave correspondente em BRIDGES.
 * @param {string} [rootDir] Diretório raiz do AI Second Brain
 * @returns {string} Chave válida de BRIDGES (ex: 'copilot', 'cursor', 'antigravity', etc.)
 */
function getActiveBridgeKey(rootDir) {
    const root = rootDir || path.resolve(__dirname, '..');
    const configPath = path.join(root, 'brain.config.json');
    try {
        if (fs.existsSync(configPath)) {
            const raw = fs.readFileSync(configPath, 'utf-8');
            const data = JSON.parse(raw);
            if (data && data.activeEngine) {
                const key = String(data.activeEngine).trim().toLowerCase();
                if (key === 'universal' || key === 'agents') return 'agents';
                if (BRIDGES[key]) return key;
            }
        }
    } catch (_) {}
    return 'agents';
}

/**
 * Retorna as ferramentas padrão para criação de novos projetos.
 * Por padrão, retorna apenas a ponte correspondente ao motor de IA ativo na Arquitetura do Sistema.
 * @param {string} [rootDir]
 * @returns {string[]}
 */
function getDefaultBridgeTools(rootDir) {
    const active = getActiveBridgeKey(rootDir);
    return [active];
}

const OFFICIAL_SECTION_HEADING_RE = /^##\s+(?:1\.\s+(?:Contratos\s+de\s+Leitura|Mandatory\s+Contracts)|2\.\s+(?:Regras\s+Absolutas|Absolute\s+Governance)|3\.\s+(?:Ciclo\s+de\s+Atualiza[çc][ãa]o|Memory\s+Update)|4\.\s+(?:Verifica[çc][ãa]o\s+de\s+Ader[êe]ncia|Adherence\s+Check)|5\.\s+(?:Integra[çc][ãa]o\s+Autom[áa]tica\s+via\s+MCP|Automatic\s+MCP\s+Integration))\b/i;
const CUSTOM_MARKER_RE = /^<!--\s*(?:CUSTOM\s+RULES|REGRAS\s+CUSTOMIZADAS|USER\s+RULES|PROJECT\s+CUSTOM\s+RULES)\b[^>]*-->/i;

/**
 * Separa o corpo oficial da ponte de eventuais seções/regras próprias adicionadas pelo
 * desenvolvedor no final do arquivo (ex.: `## 6. Regras da Equipe`, `## Regras Específicas`,
 * `<!-- CUSTOM RULES -->`).
 */
function splitBridgeCustomTail(rawContent) {
    const norm = String(rawContent || '').replace(/\r\n/g, '\n');
    if (!norm.trim()) {
        return { officialBody: '', customTail: '' };
    }

    const lines = norm.split('\n');
    const isBrainBridge = /^#\s+(?:Instru[çc][õo]es\s+para|Instructions\s+for)\b/im.test(norm) ||
        /\bAI\s+Second\s+Brain\b/i.test(norm);

    let inFence = false;
    let seenOfficialSection1 = false;
    let splitIdx = -1;

    for (let i = 0; i < lines.length; i++) {
        const trimmed = lines[i].trim();
        if (/^(?:```|~~~)/.test(trimmed)) {
            inFence = !inFence;
            continue;
        }
        if (inFence) continue;

        if (CUSTOM_MARKER_RE.test(trimmed)) {
            splitIdx = i;
            break;
        }

        if (isBrainBridge && /^##\s+/.test(trimmed)) {
            if (/^##\s+1\.\s+/.test(trimmed)) {
                seenOfficialSection1 = true;
                continue;
            }
            if (OFFICIAL_SECTION_HEADING_RE.test(trimmed)) {
                continue;
            }
            if (seenOfficialSection1) {
                splitIdx = i;
                break;
            }
        }
    }

    if (splitIdx === -1) {
        return { officialBody: norm, customTail: '' };
    }

    // Se houver um separador `---` imediatamente antes da seção customizada do dev, inclui no customTail
    let effectiveSplit = splitIdx;
    let prev = splitIdx - 1;
    while (prev >= 0 && lines[prev].trim() === '') prev--;
    if (prev >= 0 && /^---+$/.test(lines[prev].trim())) {
        effectiveSplit = prev;
    }

    const officialBody = lines.slice(0, effectiveSplit).join('\n').trimEnd();
    const customTail = lines.slice(effectiveSplit).join('\n').trim();
    return { officialBody, customTail };
}

function existsExactFile(filePath) {
    if (!filePath || !fs.existsSync(filePath)) return false;
    try {
        const st = fs.statSync(filePath);
        if (!st.isFile()) return false;
        const parentDir = path.dirname(filePath);
        const baseName = path.basename(filePath);
        return fs.readdirSync(parentDir).includes(baseName);
    } catch (_) {
        return false;
    }
}

function safeRealpath(p) {
    try {
        return fs.realpathSync(p);
    } catch (_) {
        return path.resolve(p);
    }
}

function isInsideProjectDir(candidatePath, projectDir) {
    const realProj = safeRealpath(projectDir).replace(/[\\/]+$/, '');
    const realCand = safeRealpath(candidatePath).replace(/[\\/]+$/, '');
    const cmpProj = process.platform === 'win32' ? realProj.toLowerCase() : realProj;
    const cmpCand = process.platform === 'win32' ? realCand.toLowerCase() : realCand;
    const sep = path.sep;
    return cmpCand === cmpProj || cmpCand.startsWith(cmpProj + sep);
}

function validateBridgeContractRef(refPathRaw, { projectDir, rootDir, isExternalLink }) {
    if (!refPathRaw) return false;
    const cleaned = String(refPathRaw).trim().replace(/\\/g, '/');
    if (!cleaned) return false;

    // 1. Resolução relativa ao próprio diretório do projeto (obrigatória para repositórios externos vinculados)
    const relToProj = path.resolve(projectDir, cleaned);
    if (existsExactFile(relToProj) && isInsideProjectDir(relToProj, projectDir)) {
        return true;
    }

    // 2. Para projetos internos do Hub (`projects/<nome>`), aceita resolução a partir da raiz do Hub
    // desde que aponte estritamente para dentro deste `projectDir` (pega projetos renomeados!)
    if (!isExternalLink && rootDir) {
        const relToRoot = path.resolve(rootDir, cleaned);
        if (existsExactFile(relToRoot) && isInsideProjectDir(relToRoot, projectDir)) {
            return true;
        }
    }

    return false;
}

/**
 * Inspeciona deterministicamente (0ms, zero IA) a saúde de um único arquivo de ponte do projeto.
 * Classifica em: 'missing' | 'up_to_date' | 'outdated' | 'broken' | 'unknown'.
 */
function inspectBridgeFile({ projectDir, projectName, tool = 'agents', rootDir, pathPrefix } = {}) {
    const root = rootDir || path.resolve(__dirname, '..');
    const meta = BRIDGES[tool];
    if (!meta || !projectDir) {
        return { key: tool, file: meta ? meta.file : '', exists: false, status: 'missing', hasCustomTail: false, hasManualEdits: false };
    }

    const dest = path.join(projectDir, meta.file);
    let exists = false;
    try {
        exists = fs.existsSync(dest);
    } catch (_) {
        return { key: tool, file: meta.file, exists: false, status: 'unknown', hasCustomTail: false, hasManualEdits: false };
    }

    if (!exists) {
        return { key: tool, file: meta.file, exists: false, status: 'missing', hasCustomTail: false, hasManualEdits: false };
    }

    let rawContent = '';
    try {
        rawContent = fs.readFileSync(dest, 'utf-8');
    } catch (_) {
        return { key: tool, file: meta.file, exists: true, status: 'unknown', hasCustomTail: false, hasManualEdits: false };
    }

    const isExternalLink = isExternalLinkedProject(projectDir);
    const defaultPrefix = resolveDefaultBridgePrefix({ projectDir, projectName, pathPrefix });
    const hasExplicitPrefix = pathPrefix !== undefined && pathPrefix !== null && String(pathPrefix).trim() !== '';

    const { officialBody, customTail } = splitBridgeCustomTail(rawContent);
    const hasCustomTail = Boolean(customTail);
    const normOfficial = officialBody.replace(/\r\n/g, '\n').trim();
    const isBrainManaged = /\bAI\s+Second\s+Brain\b/i.test(normOfficial);

    // Extrai referências a PROJECT.md e CURRENT_STATE.md entre crases
    const projMatch = normOfficial.match(/`([^`\n]*PROJECT\.md)`/i);
    const stateMatch = normOfficial.match(/`([^`\n]*CURRENT_STATE\.md)`/i);
    const refProjectMd = projMatch ? projMatch[1].trim() : '';
    const refCurrentStateMd = stateMatch ? stateMatch[1].trim() : '';

    // Se é um arquivo de regras 100% artesanal pré-existente (ex.: .cursorrules de um repo externo)
    if (!isBrainManaged && (!refProjectMd || !refCurrentStateMd)) {
        const contractsExist = existsExactFile(path.join(projectDir, 'PROJECT.md')) &&
            existsExactFile(path.join(projectDir, 'CURRENT_STATE.md'));
        return {
            key: tool,
            file: meta.file,
            exists: true,
            status: contractsExist ? 'outdated' : 'broken',
            reason: contractsExist ? 'custom_unmanaged_bridge' : 'missing_project_contracts',
            detectedPrefix: '',
            defaultPrefix,
            hasCustomTail,
            hasManualEdits: true
        };
    }

    if (!refProjectMd || !refCurrentStateMd) {
        return {
            key: tool,
            file: meta.file,
            exists: true,
            status: 'broken',
            reason: 'missing_contract_refs',
            detectedPrefix: '',
            defaultPrefix,
            hasCustomTail,
            hasManualEdits: true
        };
    }

    const validProjRef = validateBridgeContractRef(refProjectMd, { projectDir, rootDir: root, isExternalLink });
    const validStateRef = validateBridgeContractRef(refCurrentStateMd, { projectDir, rootDir: root, isExternalLink });
    const pathsValid = validProjRef && validStateRef;

    const detectedPrefixRaw = refProjectMd.slice(0, Math.max(0, refProjectMd.length - 'PROJECT.md'.length));
    const detectedPrefix = detectedPrefixRaw === '' ? './' : detectedPrefixRaw;

    // Extrai eventual nome de projeto antigo do cabeçalho H1 (caso a pasta tenha sido renomeada)
    const titleProjMatch = normOfficial.match(/^#\s+(?:Instru[çc][õo]es\s+para|Instructions\s+for)\s+.+?\s+—\s+([^\r\n]+)$/m);
    const candidateNames = Array.from(new Set([projectName, titleProjMatch ? titleProjMatch[1].trim() : projectName].filter(Boolean)));
    const candidatePrefixes = Array.from(new Set([defaultPrefix, detectedPrefixRaw, detectedPrefix].filter(v => v !== undefined)));

    const matchesTemplate = (generations, names, prefixes) => {
        for (const gen of generations) {
            for (const lang of ['pt', 'en']) {
                for (const pName of names) {
                    for (const pref of prefixes) {
                        const expected = buildBridgeContent({
                            projectName: pName,
                            tool,
                            pathPrefix: pref === '' ? './' : pref,
                            rootDir: root,
                            lang,
                            generation: gen
                        }).replace(/\r\n/g, '\n').trim();
                        if (normOfficial === expected) {
                            return gen;
                        }
                    }
                }
            }
        }
        return null;
    };

    if (!pathsValid) {
        const matchedGen = matchesTemplate(['current', 'v1.7.0', 'v1.6.0', 'v1.5.2'], candidateNames, candidatePrefixes);
        return {
            key: tool,
            file: meta.file,
            exists: true,
            status: 'broken',
            reason: isExternalLink && /^projects\//i.test(refProjectMd) ? 'external_hub_prefix' : 'broken_contract_path',
            matchedGeneration: matchedGen,
            detectedPrefix: detectedPrefixRaw,
            defaultPrefix,
            hasCustomTail,
            hasManualEdits: !matchedGen
        };
    }

    // Com caminhos válidos, verifica se coincide com o template oficial atual (PT ou EN)
    const acceptableCurrentPrefixes = hasExplicitPrefix
        ? [defaultPrefix]
        : Array.from(new Set([defaultPrefix, detectedPrefixRaw, detectedPrefix]));

    const currentMatch = matchesTemplate(['current'], [projectName], acceptableCurrentPrefixes);
    if (currentMatch) {
        return {
            key: tool,
            file: meta.file,
            exists: true,
            status: 'up_to_date',
            reason: null,
            matchedGeneration: 'current',
            detectedPrefix: detectedPrefixRaw,
            defaultPrefix,
            hasCustomTail,
            hasManualEdits: false
        };
    }

    const legacyMatch = matchesTemplate(['current', 'v1.7.0', 'v1.6.0', 'v1.5.2'], candidateNames, candidatePrefixes);
    return {
        key: tool,
        file: meta.file,
        exists: true,
        status: 'outdated',
        reason: legacyMatch ? `legacy_${legacyMatch}` : 'manual_or_divergent',
        matchedGeneration: legacyMatch,
        detectedPrefix: detectedPrefixRaw,
        defaultPrefix,
        hasCustomTail,
        hasManualEdits: !legacyMatch
    };
}

/**
 * Inspeciona todas as 7 pontes suportadas em um projeto e retorna diagnóstico consolidado.
 */
function inspectProjectBridges({ projectDir, projectName, rootDir, pathPrefix } = {}) {
    const root = rootDir || path.resolve(__dirname, '..');
    const isExternalLink = isExternalLinkedProject(projectDir);
    const defaultPrefix = resolveDefaultBridgePrefix({ projectDir, projectName, pathPrefix });
    const bridges = {};

    let activeCount = 0;
    let upToDateCount = 0;
    let outdatedCount = 0;
    let brokenCount = 0;
    let anyManualEdits = false;

    for (const key of ALL_KEYS) {
        const info = inspectBridgeFile({ projectDir, projectName, tool: key, rootDir: root, pathPrefix });
        bridges[key] = info;
        if (info.exists) {
            activeCount++;
            if (info.status === 'up_to_date') upToDateCount++;
            else if (info.status === 'outdated') outdatedCount++;
            else if (info.status === 'broken') brokenCount++;
            if (info.status !== 'up_to_date' && info.hasManualEdits) {
                anyManualEdits = true;
            }
        }
    }

    return {
        projectName,
        isExternalLink,
        defaultPrefix,
        bridges,
        summary: {
            activeCount,
            upToDateCount,
            outdatedCount,
            brokenCount,
            needsUpdateCount: outdatedCount + brokenCount,
            anyManualEdits
        }
    };
}

/**
 * Grava pontes no diretório do projeto.
 * @param {object} o
 * @param {string} o.projectDir   Pasta física do projeto (projects/<nome>)
 * @param {string} o.projectName
 * @param {string} [o.rootDir]    Diretório raiz do AI Second Brain
 * @param {string[]} [o.tools]    Chaves de BRIDGES (padrão: ponte do motor ativo na Arquitetura do Sistema)
 * @param {string} [o.pathPrefix] Prefixo dos caminhos dentro das pontes (auto-detecta `./` para links externos)
 * @param {boolean} [o.overwrite] Sobrescrever existentes (padrão: false)
 * @param {boolean} [o.preserveCustomTail] Preservar seções customizadas adicionadas pelo dev no final (padrão: true)
 * @param {string} [o.lang]       Idioma explícito opcional ('pt' | 'en')
 * @returns {{created:string[], skipped:string[], preservedCustom:string[]}}
 */
function writeBridges({ projectDir, projectName, rootDir, tools, pathPrefix, overwrite = false, preserveCustomTail = true, lang }) {
    let effectiveTools;
    if (tools && tools.length) {
        effectiveTools = (tools.includes('--all') || tools.includes('all')) ? ALL_KEYS : tools;
    } else {
        effectiveTools = getDefaultBridgeTools(rootDir);
    }
    const effectivePrefix = resolveDefaultBridgePrefix({ projectDir, projectName, pathPrefix });
    const keys = effectiveTools.filter(k => BRIDGES[k]);
    const created = [];
    const skipped = [];
    const preservedCustom = [];
    for (const key of keys) {
        const dest = path.join(projectDir, BRIDGES[key].file);
        const existed = fs.existsSync(dest);
        if (!overwrite && existed) { skipped.push(BRIDGES[key].file); continue; }

        let customTail = '';
        if (existed && preserveCustomTail !== false) {
            try {
                const prevRaw = fs.readFileSync(dest, 'utf-8');
                customTail = splitBridgeCustomTail(prevRaw).customTail;
            } catch (_) {}
        }

        let nextContent = buildBridgeContent({ projectName, tool: key, pathPrefix: effectivePrefix, rootDir, lang });
        if (customTail) {
            nextContent = nextContent.trimEnd() + '\n\n' + customTail.trim() + '\n';
            preservedCustom.push(BRIDGES[key].file);
        }

        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, nextContent, 'utf-8');
        created.push(BRIDGES[key].file);
    }
    return { created, skipped, preservedCustom };
}

/**
 * Atualiza apenas as pontes que JÁ existem no projeto (sem criar pontes de outras IDEs),
 * preservando automaticamente seções customizadas finais do desenvolvedor.
 */
function updateActiveBridges({ projectDir, projectName, rootDir, pathPrefix, preserveCustomTail = true, onlyOutdatedOrBroken = false, lang } = {}) {
    const inspection = inspectProjectBridges({ projectDir, projectName, rootDir, pathPrefix });
    const activeKeys = ALL_KEYS.filter(key => {
        const b = inspection.bridges[key];
        if (!b || !b.exists) return false;
        if (onlyOutdatedOrBroken) {
            return b.status === 'outdated' || b.status === 'broken';
        }
        return true;
    });

    if (activeKeys.length === 0) {
        return { created: [], skipped: [], preservedCustom: [] };
    }

    // Se o usuário não forçou um novo `pathPrefix`, preserva o prefixo válido já utilizado pelas pontes ativas
    // (ex.: `./` em projetos existentes auto-adotados sem symlink ou `docs/second-brain/`)
    let effectivePathPrefix = pathPrefix;
    const hasExplicitPrefix = pathPrefix !== undefined && pathPrefix !== null && String(pathPrefix).trim() !== '';
    if (!hasExplicitPrefix) {
        const validDetectedPrefixes = Array.from(new Set(
            activeKeys
                .map(k => inspection.bridges[k])
                .filter(b => b && b.status !== 'broken' && b.detectedPrefix !== undefined)
                .map(b => b.detectedPrefix === '' ? './' : b.detectedPrefix)
        ));
        if (validDetectedPrefixes.length === 1) {
            effectivePathPrefix = validDetectedPrefixes[0];
        }
    }

    return writeBridges({
        projectDir,
        projectName,
        rootDir,
        tools: activeKeys,
        pathPrefix: effectivePathPrefix,
        overwrite: true,
        preserveCustomTail,
        lang
    });
}

/**
 * Remove pontes do diretório do projeto com segurança (apenas arquivos oficiais de BRIDGES).
 */
function deleteBridges({ projectDir, tools }) {
    const keys = (tools && tools.length ? tools : ALL_KEYS).filter(k => BRIDGES[k]);
    const deleted = [];
    for (const key of keys) {
        const rel = BRIDGES[key].file;
        const dest = path.join(projectDir, rel);
        if (fs.existsSync(dest)) {
            try {
                fs.unlinkSync(dest);
                deleted.push(rel);
                if (rel.startsWith('.github/')) {
                    const ghDir = path.join(projectDir, '.github');
                    if (fs.existsSync(ghDir) && fs.readdirSync(ghDir).length === 0) {
                        fs.rmdirSync(ghDir);
                    }
                }
            } catch (e) { /* ignora erro individual */ }
        }
    }
    return { deleted };
}

/**
 * Presets de configuração MCP para todas as principais IDEs e agentes de código.
 * Usa transporte stdio (node brain-mcp.js) para funcionar mesmo com o Cockpit fechado.
 */
function buildIdeMcpPresets({ rootDir, projectName = '' } = {}) {
    const root = rootDir || path.resolve(__dirname, '..');
    const mcpScript = path.join(root, 'scripts', 'brain-mcp.js');
    const envBlock = (clientId) => {
        const env = { BRAIN_IDE_CLIENT: clientId };
        if (projectName) env.BRAIN_PROJECT = projectName;
        return env;
    };

    const serverEntryStd = (clientId) => ({
        command: 'node',
        args: [mcpScript],
        env: envBlock(clientId)
    });

    const serverEntryVscode = (clientId) => ({
        type: 'stdio',
        command: 'node',
        args: [mcpScript],
        env: envBlock(clientId)
    });

    return {
        'vscode-copilot': {
            id: 'vscode-copilot',
            name: 'GitHub Copilot (VS Code)',
            icon: '💙',
            file: '.vscode/mcp.json',
            bridgeKey: 'copilot',
            bridgeFile: BRIDGES.copilot.file,
            rootKey: 'servers',
            canAutoWrite: true,
            config: {
                servers: {
                    'ai-second-brain': serverEntryVscode('VS Code + Copilot')
                }
            }
        },
        'visual-studio': {
            id: 'visual-studio',
            name: 'GitHub Copilot (Visual Studio Pro)',
            icon: '💜',
            file: '.mcp.json',
            bridgeKey: 'copilot',
            bridgeFile: BRIDGES.copilot.file,
            rootKey: 'servers',
            canAutoWrite: true,
            config: {
                servers: {
                    'ai-second-brain': serverEntryVscode('Visual Studio Pro')
                }
            }
        },
        'claude-code': {
            id: 'claude-code',
            name: 'Claude Code',
            icon: '🟠',
            file: '.mcp.json',
            bridgeKey: 'claude',
            bridgeFile: BRIDGES.claude.file,
            rootKey: 'mcpServers',
            canAutoWrite: true,
            config: {
                mcpServers: {
                    'ai-second-brain': serverEntryStd('Claude')
                }
            }
        },
        'antigravity': {
            id: 'antigravity',
            name: 'Antigravity',
            icon: '🪐',
            file: '~/.gemini/config/mcp_config.json',
            bridgeKey: 'antigravity',
            bridgeFile: BRIDGES.antigravity.file,
            rootKey: 'mcpServers',
            canAutoWrite: true,
            config: {
                mcpServers: {
                    'ai-second-brain': serverEntryStd('Google Antigravity')
                }
            }
        },
        'cursor': {
            id: 'cursor',
            name: 'Cursor AI',
            icon: '⚡',
            file: '.cursor/mcp.json',
            bridgeKey: 'cursor',
            bridgeFile: BRIDGES.cursor.file,
            rootKey: 'mcpServers',
            canAutoWrite: true,
            config: {
                mcpServers: {
                    'ai-second-brain': serverEntryStd('Cursor')
                }
            }
        },
        'windsurf': {
            id: 'windsurf',
            name: 'Windsurf',
            icon: '🌊',
            file: '.mcp.json',
            bridgeKey: 'windsurf',
            bridgeFile: BRIDGES.windsurf.file,
            rootKey: 'mcpServers',
            canAutoWrite: true,
            config: {
                mcpServers: {
                    'ai-second-brain': serverEntryStd('Windsurf')
                }
            }
        },
        'cline': {
            id: 'cline',
            name: 'Cline / Roo',
            icon: '🤖',
            file: '.mcp.json',
            bridgeKey: 'cline',
            bridgeFile: BRIDGES.cline.file,
            rootKey: 'mcpServers',
            canAutoWrite: true,
            config: {
                mcpServers: {
                    'ai-second-brain': serverEntryStd('Cline / Roo Code')
                }
            }
        },
        'agents': {
            id: 'agents',
            name: 'Padrão Universal',
            icon: '🌐',
            file: '.mcp.json',
            bridgeKey: 'agents',
            bridgeFile: BRIDGES.agents.file,
            rootKey: 'mcpServers',
            canAutoWrite: true,
            config: {
                mcpServers: {
                    'ai-second-brain': serverEntryStd('Universal Agent (MCP)')
                }
            }
        }
    };
}

function resolveMcpTargetFile(projectDir, preset) {
    if (!preset || !preset.file) return '';
    if (preset.file.startsWith('~/') || preset.file.startsWith('~\\')) {
        return path.join(os.homedir(), preset.file.slice(2));
    }
    return path.join(projectDir, preset.file);
}

/**
 * Grava ou mescla a configuração MCP dentro da pasta do projeto (ou config global ~/ da IDE)
 * sem apagar outros servidores MCP existentes.
 */
function writeIdeMcpConfig({ projectDir, projectName, rootDir, ideId }) {
    const presets = buildIdeMcpPresets({ rootDir, projectName });
    const preset = presets[ideId];
    if (!preset) {
        throw new Error(`IDE preset não suportado: ${ideId}`);
    }

    const targetFile = resolveMcpTargetFile(projectDir, preset);
    fs.mkdirSync(path.dirname(targetFile), { recursive: true });

    let existing = {};
    let merged = false;
    if (fs.existsSync(targetFile)) {
        try {
            const parsed = JSON.parse(fs.readFileSync(targetFile, 'utf-8'));
            if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                existing = parsed;
                merged = true;
            }
        } catch (_) {
            existing = {};
        }
    }

    const rk = preset.rootKey;
    const currentServers = (existing[rk] && typeof existing[rk] === 'object' && !Array.isArray(existing[rk]))
        ? existing[rk]
        : {};

    const nextJson = {
        ...existing,
        [rk]: {
            ...currentServers,
            ...preset.config[rk]
        }
    };

    fs.writeFileSync(targetFile, JSON.stringify(nextJson, null, 2) + '\n', 'utf-8');

    // Detecta se o projeto é um vínculo externo (junction/symlink) para usar prefixo './' na ponte
    let isLinkedProject = false;
    try {
        isLinkedProject = fs.lstatSync(projectDir).isSymbolicLink();
    } catch (_) {}

    // Atualiza/cria também a ponte .md correspondente para ativar o gatilho automático do MCP
    const bridgeResult = writeBridges({
        projectDir,
        projectName,
        rootDir,
        tools: [preset.bridgeKey],
        pathPrefix: isLinkedProject ? './' : '',
        overwrite: true
    });

    return {
        ideId,
        file: preset.file,
        absolutePath: targetFile,
        merged,
        bridgeUpdated: bridgeResult.created
    };
}

/**
 * Remove apenas a entrada "ai-second-brain" da configuração MCP do projeto (ou config global ~/ da IDE).
 * Preserva outros servidores MCP existentes; só remove o arquivo se ficar vazio.
 * Não apaga pontes .md nem histórico de telemetria.
 */
function removeIdeMcpConfig({ projectDir, projectName, rootDir, ideId }) {
    const presets = buildIdeMcpPresets({ rootDir, projectName });
    const preset = presets[ideId];
    if (!preset) {
        throw new Error(`IDE preset não suportado: ${ideId}`);
    }

    const targetFile = resolveMcpTargetFile(projectDir, preset);
    if (!fs.existsSync(targetFile)) {
        return { ideId, file: preset.file, removed: false, fileDeleted: false, preservedOthers: false };
    }

    let parsed = null;
    try {
        parsed = JSON.parse(fs.readFileSync(targetFile, 'utf-8'));
    } catch (_) {
        throw new Error(`Não foi possível ler ${preset.file} como JSON válido; remova manualmente por segurança.`);
    }

    const rk = preset.rootKey;
    const serversObj = (parsed && typeof parsed[rk] === 'object' && !Array.isArray(parsed[rk])) ? parsed[rk] : null;
    if (!serversObj || !Object.prototype.hasOwnProperty.call(serversObj, 'ai-second-brain')) {
        return { ideId, file: preset.file, removed: false, fileDeleted: false, preservedOthers: true };
    }

    delete serversObj['ai-second-brain'];

    const remainingServers = Object.keys(serversObj);
    const otherTopKeys = Object.keys(parsed).filter(k => k !== rk);
    const isGlobalHomeFile = preset.file.startsWith('~/') || preset.file.startsWith('~\\');

    if (remainingServers.length === 0 && otherTopKeys.length === 0 && !isGlobalHomeFile) {
        fs.unlinkSync(targetFile);
        const parentRel = path.dirname(preset.file).replace(/\\/g, '/');
        if (parentRel === '.vscode' || parentRel === '.cursor') {
            const parentAbs = path.join(projectDir, parentRel);
            try {
                if (fs.existsSync(parentAbs) && fs.readdirSync(parentAbs).length === 0) {
                    fs.rmdirSync(parentAbs);
                }
            } catch (_) {}
        }
        return { ideId, file: preset.file, removed: true, fileDeleted: true, preservedOthers: false };
    }

    if (remainingServers.length === 0 && !isGlobalHomeFile) {
        delete parsed[rk];
    }
    fs.writeFileSync(targetFile, JSON.stringify(parsed, null, 2) + '\n', 'utf-8');
    return { ideId, file: preset.file, removed: true, fileDeleted: false, preservedOthers: true };
}

/**
 * Remove comentários (// e /* * /) e vírgulas finais (JSONC) fora de strings
 * para permitir leitura segura de arquivos como o settings.json do Zed.
 */
function stripJsonComments(raw) {
    let out = '';
    let inStr = false;
    let escaped = false;
    let inLineComment = false;
    let inBlockComment = false;

    for (let i = 0; i < raw.length; i++) {
        const ch = raw[i];
        const next = raw[i + 1];

        if (inLineComment) {
            if (ch === '\n') {
                inLineComment = false;
                out += ch;
            }
            continue;
        }
        if (inBlockComment) {
            if (ch === '*' && next === '/') {
                inBlockComment = false;
                i++;
            }
            continue;
        }
        if (inStr) {
            out += ch;
            if (escaped) {
                escaped = false;
            } else if (ch === '\\') {
                escaped = true;
            } else if (ch === '"') {
                inStr = false;
            }
            continue;
        }

        if (ch === '"') {
            inStr = true;
            out += ch;
        } else if (ch === '/' && next === '/') {
            inLineComment = true;
            i++;
        } else if (ch === '/' && next === '*') {
            inBlockComment = true;
            i++;
        } else {
            out += ch;
        }
    }
    return out.replace(/,\s*([}\]])/g, '$1');
}

function resolveAcpTargetFile(preset) {
    if (!preset || !preset.canAutoWrite) return '';
    if (preset.id === 'zed-acp') {
        if (process.platform === 'win32') {
            const appData = process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming');
            return path.join(appData, 'Zed', 'settings.json');
        }
        return path.join(os.homedir(), '.config', 'zed', 'settings.json');
    }
    if (preset.id === 'jetbrains-acp') {
        return path.join(os.homedir(), '.jetbrains', 'acp.json');
    }
    return '';
}

/**
 * Presets de configuração ACP (Agent Client Protocol) para captura de consumo real
 * de tokens e custo (`session/update` -> `usage_update`) via `scripts/brain-acp-proxy.js`.
 */
function buildIdeAcpPresets({ rootDir, projectName = '' } = {}) {
    const root = rootDir || path.resolve(__dirname, '..');
    const proxyScript = path.join(root, 'scripts', 'brain-acp-proxy.js');
    const projArgs = projectName ? ['--project', projectName] : [];

    const makeEntry = (agentLabel, targetCmd, targetArgs = [], includeProject = true) => {
        const scopedProjArgs = includeProject ? projArgs : [];
        const fullArgs = [proxyScript, ...scopedProjArgs, '--agent', agentLabel, '--', targetCmd, ...targetArgs];
        const quotedProxy = `"${proxyScript}"`;
        const projCli = (includeProject && projectName) ? ` --project "${projectName}"` : '';
        const cliTail = [targetCmd, ...targetArgs].join(' ');
        return {
            command: 'node',
            args: fullArgs,
            commandLine: `node ${quotedProxy}${projCli} --agent "${agentLabel}" -- ${cliTail}`
        };
    };

    const claudeEntry = makeEntry('Claude Code (ACP)', 'npx', ['-y', '@zed-industries/claude-code-acp'], true);
    const geminiEntry = makeEntry('Gemini CLI (ACP)', 'gemini', ['--experimental-acp'], true);
    const codexEntry = makeEntry('Codex CLI (ACP)', 'npx', ['-y', '@zed-industries/codex-acp'], true);

    // Editores globais (Zed / JetBrains) omitem --project para auto-detectar o workspace via cwd
    const claudeGlobalEntry = makeEntry('Claude Code (ACP)', 'npx', ['-y', '@zed-industries/claude-code-acp'], false);
    const geminiGlobalEntry = makeEntry('Gemini CLI (ACP)', 'gemini', ['--experimental-acp'], false);

    const zedDisplayFile = process.platform === 'win32'
        ? '%APPDATA%\\Zed\\settings.json'
        : '~/.config/zed/settings.json';

    return {
        'zed-acp': {
            id: 'zed-acp',
            name: 'Zed Editor',
            agentLabel: 'Claude Code (ACP)',
            configFile: zedDisplayFile,
            canAutoWrite: true,
            isGlobal: true,
            supportsComments: true,
            commandLine: claudeGlobalEntry.commandLine,
            config: {
                agent_servers: {
                    'Claude Code (AI Second Brain)': {
                        command: claudeGlobalEntry.command,
                        args: claudeGlobalEntry.args
                    },
                    'Gemini CLI (AI Second Brain)': {
                        command: geminiGlobalEntry.command,
                        args: geminiGlobalEntry.args
                    }
                }
            }
        },
        'jetbrains-acp': {
            id: 'jetbrains-acp',
            name: 'JetBrains IDEs (IntelliJ / Rider / WebStorm)',
            agentLabel: 'Claude Code (ACP)',
            configFile: '~/.jetbrains/acp.json',
            canAutoWrite: true,
            isGlobal: true,
            supportsComments: false,
            commandLine: claudeGlobalEntry.commandLine,
            config: {
                agent_servers: {
                    'Claude Code (AI Second Brain)': {
                        command: claudeGlobalEntry.command,
                        args: claudeGlobalEntry.args
                    },
                    'Gemini CLI (AI Second Brain)': {
                        command: geminiGlobalEntry.command,
                        args: geminiGlobalEntry.args
                    }
                }
            }
        },
        'claude-code-acp': {
            id: 'claude-code-acp',
            name: 'Claude Code (ACP · Outro Editor)',
            agentLabel: 'Claude Code (ACP)',
            configFile: 'ACP agent_servers · Claude Code',
            canAutoWrite: false,
            supportsComments: false,
            commandLine: claudeEntry.commandLine,
            config: {
                agent_servers: {
                    'Claude Code (AI Second Brain)': {
                        command: claudeEntry.command,
                        args: claudeEntry.args
                    }
                }
            }
        },
        'gemini-cli-acp': {
            id: 'gemini-cli-acp',
            name: 'Gemini CLI (ACP · Outro Editor)',
            agentLabel: 'Gemini CLI (ACP)',
            configFile: 'ACP agent_servers · Gemini CLI',
            canAutoWrite: false,
            supportsComments: false,
            commandLine: geminiEntry.commandLine,
            config: {
                agent_servers: {
                    'Gemini CLI (AI Second Brain)': {
                        command: geminiEntry.command,
                        args: geminiEntry.args
                    }
                }
            }
        },
        'codex-acp': {
            id: 'codex-acp',
            name: 'Codex CLI (ACP · Outro Editor)',
            agentLabel: 'Codex CLI (ACP)',
            configFile: 'ACP agent_servers · Codex CLI',
            canAutoWrite: false,
            supportsComments: false,
            commandLine: codexEntry.commandLine,
            config: {
                agent_servers: {
                    'Codex CLI (AI Second Brain)': {
                        command: codexEntry.command,
                        args: codexEntry.args
                    }
                }
            }
        }
    };
}

/**
 * Grava ou mescla a configuração ACP no arquivo do editor (Zed / JetBrains) sem apagar
 * configurações existentes. Cria backup .bak na primeira alteração e adiciona comentário
 * identificador em formatos que suportam JSONC (Zed).
 */
function writeIdeAcpConfig({ projectName = '', rootDir, ideId, targetFileOverride = '' } = {}) {
    const presets = buildIdeAcpPresets({ rootDir, projectName });
    const preset = presets[ideId];
    if (!preset || !preset.canAutoWrite) {
        throw new Error(`Auto-configuração ACP disponível apenas para editores com arquivo fixo (Zed e JetBrains).`);
    }

    const targetFile = targetFileOverride || resolveAcpTargetFile(preset);
    fs.mkdirSync(path.dirname(targetFile), { recursive: true });

    let existing = {};
    let merged = false;
    let backupCreated = false;

    if (fs.existsSync(targetFile)) {
        const raw = fs.readFileSync(targetFile, 'utf-8');
        if (raw.trim()) {
            try {
                const parsed = JSON.parse(stripJsonComments(raw));
                if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
                    existing = parsed;
                    merged = true;
                }
            } catch (_) {
                throw new Error(`Não foi possível interpretar ${preset.configFile} com segurança. Copie o JSON manualmente na aba JSON / Comando.`);
            }
            const bakPath = `${targetFile}.ai-second-brain.bak`;
            if (!fs.existsSync(bakPath)) {
                try {
                    fs.writeFileSync(bakPath, raw, 'utf-8');
                    backupCreated = true;
                } catch (_) {}
            }
        }
    }

    const currentServers = (existing.agent_servers && typeof existing.agent_servers === 'object' && !Array.isArray(existing.agent_servers))
        ? existing.agent_servers
        : {};

    const nextJson = {
        ...existing,
        agent_servers: {
            ...currentServers,
            ...preset.config.agent_servers
        }
    };

    const headerComment = preset.supportsComments
        ? `// Configurado pelo AI Second Brain (Proxy ACP local — zero prompts gravados)\n`
        : '';

    fs.writeFileSync(targetFile, headerComment + JSON.stringify(nextJson, null, 2) + '\n', 'utf-8');

    return {
        ideId,
        file: preset.configFile,
        absolutePath: targetFile,
        merged,
        backupCreated
    };
}

/**
 * Remove apenas as entradas do AI Second Brain (`brain-acp-proxy.js`) do arquivo ACP do editor,
 * preservando todas as demais configurações e agentes do usuário.
 */
function removeIdeAcpConfig({ projectName = '', rootDir, ideId, targetFileOverride = '' } = {}) {
    const presets = buildIdeAcpPresets({ rootDir, projectName });
    const preset = presets[ideId];
    if (!preset || !preset.canAutoWrite) {
        throw new Error(`Remoção automática ACP disponível apenas para Zed e JetBrains.`);
    }

    const targetFile = targetFileOverride || resolveAcpTargetFile(preset);
    if (!fs.existsSync(targetFile)) {
        return { ideId, file: preset.configFile, removed: false, preservedOthers: false };
    }

    let parsed = null;
    try {
        parsed = JSON.parse(stripJsonComments(fs.readFileSync(targetFile, 'utf-8')));
    } catch (_) {
        throw new Error(`Não foi possível ler ${preset.configFile} com segurança; remova manualmente.`);
    }

    const servers = (parsed && typeof parsed.agent_servers === 'object' && !Array.isArray(parsed.agent_servers))
        ? parsed.agent_servers
        : null;
    if (!servers) {
        return { ideId, file: preset.configFile, removed: false, preservedOthers: true };
    }

    let removedCount = 0;
    for (const [key, val] of Object.entries(servers)) {
        const isOurs = key.includes('(AI Second Brain)') ||
            key.includes('(Second Brain)') ||
            (Array.isArray(val?.args) && val.args.some(a => String(a).includes('brain-acp-proxy.js')));
        if (isOurs) {
            delete servers[key];
            removedCount++;
        }
    }

    if (removedCount === 0) {
        return { ideId, file: preset.configFile, removed: false, preservedOthers: true };
    }

    if (Object.keys(servers).length === 0) {
        delete parsed.agent_servers;
    }

    fs.writeFileSync(targetFile, JSON.stringify(parsed, null, 2) + '\n', 'utf-8');
    return { ideId, file: preset.configFile, removed: true, removedCount, preservedOthers: true };
}

module.exports = {
    BRIDGES,
    ALL_KEYS,
    buildBridgeContent,
    writeBridges,
    updateActiveBridges,
    deleteBridges,
    normalizePrefix,
    isExternalLinkedProject,
    resolveDefaultBridgePrefix,
    splitBridgeCustomTail,
    inspectBridgeFile,
    inspectProjectBridges,
    getActiveBridgeKey,
    getDefaultBridgeTools,
    buildIdeMcpPresets,
    buildIdeAcpPresets,
    stripJsonComments,
    resolveMcpTargetFile,
    resolveAcpTargetFile,
    writeIdeMcpConfig,
    removeIdeMcpConfig,
    writeIdeAcpConfig,
    removeIdeAcpConfig
};

if (require.main === module) {
    const rootDir = path.resolve(__dirname, '..');
    const target = process.argv[2];
    const prefix = process.argv[3];
    const projectsRoot = path.join(rootDir, 'projects');
    const names = target && target !== '--all'
        ? [target]
        : fs.readdirSync(projectsRoot, { withFileTypes: true })
            .filter(d => d.isDirectory() && !d.name.startsWith('.'))
            .map(d => d.name);
    for (const name of names) {
        const dir = path.join(projectsRoot, name);
        if (!fs.existsSync(dir)) continue;
        const res = writeBridges({ projectDir: dir, projectName: name, rootDir, pathPrefix: prefix, overwrite: true, tools: ALL_KEYS });
        console.log(`[bridges] ${name}: ${res.created.length} arquivos atualizados`);
    }
}
