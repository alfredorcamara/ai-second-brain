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

function normalizePrefix(prefix, projectName) {
    let p = (prefix === undefined || prefix === null || String(prefix).trim() === '')
        ? `projects/${projectName}/`
        : String(prefix).trim().replace(/\\/g, '/');
    if (!p.endsWith('/')) p += '/';
    return p;
}

function buildBridgeContent({ projectName, tool = 'agents', pathPrefix, rootDir } = {}) {
    const meta = BRIDGES[tool] || BRIDGES.agents;
    const p = normalizePrefix(pathPrefix, projectName);
    const isHubPath = p === `projects/${projectName}/`;

    const globalLessons = isHubPath && rootDir
        ? tr(`\n6. Lições globais do framework: \`memory/lessons-learned.md\``, `\n6. Framework global lessons: \`memory/lessons-learned.md\``)
        : '';

    return tr(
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
- **Código determinístico primeiro (AI Decision Gate / Padrão JEV):** Prefira regras e código determinístico a chamadas de IA/LLM quando uma solução direta resolver. Para fluxos de classificação, triagem ou decisão, proponha e implemente o padrão **AIJev / JEV** (\`IDecisionProvider\` + \`RulesDecisionProvider\` retornando \`decision\`, \`ruleId\`, \`confidence\` e \`rationale\`) em vez de chamar LLM diretamente.
- **Segurança:** NUNCA grave segredos, chaves de API, tokens ou senhas em código, logs ou documentação.
- **Catálogos dinâmicos:** NUNCA crie listas fixas (hardcoded) de modelos de IA; catálogos de modelos devem ser obtidos dinamicamente via API.

## 3. Ciclo de Atualização da Memória (ao concluir uma tarefa)
1. Proponha a atualização de \`${p}CURRENT_STATE.md\` (itens concluídos, próximos passos e bloqueios).
2. Se houve decisão técnica ou escolha de biblioteca/padrão, proponha um novo ADR em \`${p}DECISIONS/\`.
3. Se foi corrigido um bug ou incidente relevante, proponha o registro em \`${p}LESSONS_LEARNED.md\`.
4. **Humano no controle:** Nunca grave alterações nos contratos sem a confirmação do desenvolvedor.

## 4. Verificação de Aderência
Se o desenvolvedor perguntar *"o que dizem suas instruções do projeto?"*, leia os contratos da Seção 1 e responda citando o nome do projeto, a stack oficial lida de \`${p}PROJECT.md\`, o status atual lido de \`${p}CURRENT_STATE.md\` e as regras das Seções 2 e 3.

## 5. Integração Automática via MCP (Economia de Contexto & Telemetria)
Se o servidor MCP **\`ai-second-brain\`** estiver disponível nesta IDE:
- **Antes de criar páginas, formulários, endpoints ou alterar código relevante:** chame automaticamente \`get_project_context(project="${projectName}", topic="<resumo da tarefa>")\` para receber contexto cirúrgico sem precisar varrer o repositório inteiro.
- **Para dúvidas técnicas, padrões ou histórico:** use \`search_brain\` ou \`get_research_summary\` antes de ler múltiplos arquivos.
- **Antes de sugerir chamadas a LLMs ou regras de decisão:** consulte \`check_decision_gate\` (0ms).
- **Quando o desenvolvedor corrigir um erro recorrente, convenção ou desvio arquitetural:** proponha a lição em quarentena com \`propose_lesson\` para aprovação em 1 clique no Cockpit.
- **Ao concluir uma entrega relevante:** registre um resumo conciso com \`log_dev_session\`.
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
- **Deterministic code first (AI Decision Gate / JEV Pattern):** Prefer deterministic rules and code over AI/LLM calls when a direct solution solves it. For classification, triage, or decision workflows, propose and implement the **AIJev / JEV** pattern (\`IDecisionProvider\` + \`RulesDecisionProvider\` returning \`decision\`, \`ruleId\`, \`confidence\`, and \`rationale\`) instead of calling an LLM directly.
- **Security:** NEVER write secrets, API keys, tokens or passwords in code, logs or documentation.
- **Dynamic catalogs:** NEVER hardcode lists of AI models; model catalogs must be fetched dynamically via API.

## 3. Memory Update Cycle (when finishing a task)
1. Propose updating \`${p}CURRENT_STATE.md\` (completed items, next steps and blockers).
2. If a technical decision or library/pattern choice was made, propose a new ADR in \`${p}DECISIONS/\`.
3. If a relevant bug or incident was fixed, propose recording it in \`${p}LESSONS_LEARNED.md\`.
4. **Human in the loop:** Never write changes to the contracts without the developer's confirmation.

## 4. Adherence Check
If the developer asks *"what do your project instructions say?"*, read the contracts in Section 1 and answer citing the project name, the official stack read from \`${p}PROJECT.md\`, the current status read from \`${p}CURRENT_STATE.md\`, and the rules in Sections 2 and 3.

## 5. Automatic MCP Integration (Surgical Context & Telemetry)
When the **\`ai-second-brain\`** MCP server is available in this IDE:
- **Before creating pages, forms, endpoints, or making meaningful code changes:** automatically call \`get_project_context(project="${projectName}", topic="<short task summary>")\` to receive surgical context without scanning the whole repository.
- **For technical questions, patterns, or prior research:** call \`search_brain\` or \`get_research_summary\` before reading multiple files.
- **Before proposing LLM calls or decision logic:** call \`check_decision_gate\` (0ms).
- **When the developer corrects a recurring mistake, convention, or architectural drift:** queue a lesson draft via \`propose_lesson\` for 1-click human approval in the Cockpit.
- **When finishing a meaningful task:** call \`log_dev_session\` with a concise summary.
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

/**
 * Grava pontes no diretório do projeto.
 * @param {object} o
 * @param {string} o.projectDir   Pasta física do projeto (projects/<nome>)
 * @param {string} o.projectName
 * @param {string} [o.rootDir]    Diretório raiz do AI Second Brain
 * @param {string[]} [o.tools]    Chaves de BRIDGES (padrão: ponte do motor ativo na Arquitetura do Sistema)
 * @param {string} [o.pathPrefix] Prefixo dos caminhos dentro das pontes
 * @param {boolean} [o.overwrite] Sobrescrever existentes (padrão: false)
 * @returns {{created:string[], skipped:string[]}}
 */
function writeBridges({ projectDir, projectName, rootDir, tools, pathPrefix, overwrite = false }) {
    let effectiveTools;
    if (tools && tools.length) {
        effectiveTools = (tools.includes('--all') || tools.includes('all')) ? ALL_KEYS : tools;
    } else {
        effectiveTools = getDefaultBridgeTools(rootDir);
    }
    const keys = effectiveTools.filter(k => BRIDGES[k]);
    const created = [];
    const skipped = [];
    for (const key of keys) {
        const dest = path.join(projectDir, BRIDGES[key].file);
        if (!overwrite && fs.existsSync(dest)) { skipped.push(BRIDGES[key].file); continue; }
        fs.mkdirSync(path.dirname(dest), { recursive: true });
        fs.writeFileSync(dest, buildBridgeContent({ projectName, tool: key, pathPrefix, rootDir }), 'utf-8');
        created.push(BRIDGES[key].file);
    }
    return { created, skipped };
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
    deleteBridges,
    normalizePrefix,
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
