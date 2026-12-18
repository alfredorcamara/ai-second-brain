#!/usr/bin/env node
'use strict';
/**
 * AI SECOND BRAIN — Transparent Local ACP Telemetry Proxy (Zero Dependencies)
 *
 * Implementa um wrapper transparente para o Agent Client Protocol (ACP):
 *   [IDE (Zed / JetBrains / VS Code ACP / Neovim)]
 *        ↕ stdio (JSON-RPC 2.0 100% preservado byte a byte)
 *   [brain-acp-proxy.js] ──▶ escuta passivamente `session/update` (`usage_update`)
 *        ↕ stdio
 *   [Agente ACP (Claude Code / Gemini CLI / Codex CLI / Goose / etc.)]
 *
 * Privacidade Corporativa:
 * - 100% local, zero chamadas de rede.
 * - NUNCA grava prompts, mensagens ou código-fonte.
 * - Registra apenas deltas numéricos de tokens (`used`/`size`) e custo (`cost`) em .brain-telemetry/.
 *
 * Uso:
 *   node scripts/brain-acp-proxy.js --project MeuProjeto --agent "Gemini CLI" -- gemini --experimental-acp
 */

const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const usageLedger = require('./usage-ledger');

const ROOT_DIR = path.resolve(__dirname, '..');
const PROJECTS_DIR = path.join(ROOT_DIR, 'projects');
const PROXY_INFO = {
    name: 'ai-second-brain-acp-proxy',
    version: '1.0.0'
};

/**
 * Detecta automaticamente o nome do projeto do AI Second Brain a partir do `cwd`
 * enviado pelo editor (Zed/JetBrains via `session/new` ou `process.cwd()`).
 * Suporta tanto projetos em `projects/<nome>` quanto projetos externos vinculados via junction/symlink.
 */
function resolveProjectFromCwd(cwdPath, projectsDir = PROJECTS_DIR) {
    if (!cwdPath) return '';
    let normCwd = '';
    try {
        normCwd = fs.existsSync(cwdPath) ? fs.realpathSync(cwdPath) : path.resolve(cwdPath);
    } catch (_) {
        normCwd = path.resolve(cwdPath);
    }
    const cmpCwd = process.platform === 'win32' ? normCwd.toLowerCase() : normCwd;

    if (fs.existsSync(projectsDir)) {
        try {
            const entries = fs.readdirSync(projectsDir);
            for (const entry of entries) {
                if (entry.startsWith('.') || entry.toLowerCase() === 'readme.md') continue;
                const full = path.join(projectsDir, entry);
                let real = full;
                try {
                    if (!fs.statSync(full).isDirectory()) continue;
                    real = fs.realpathSync(full);
                } catch (_) {
                    continue;
                }
                const cmpReal = process.platform === 'win32' ? real.toLowerCase() : real;
                if (cmpCwd === cmpReal || cmpCwd.startsWith(cmpReal + path.sep)) {
                    return entry;
                }
            }
        } catch (_) {}
    }
    return '';
}

function parseCliArgs(argv) {
    const args = argv.slice(2);
    let project = (process.env.BRAIN_PROJECT || '').trim();
    let agent = (process.env.BRAIN_ACP_AGENT || '').trim();
    let telemetryDir = (process.env.BRAIN_TELEMETRY_DIR || '').trim();
    let selfTest = false;
    let command = '';
    let commandArgs = [];

    const sepIdx = args.indexOf('--');
    const ownArgs = sepIdx === -1 ? args : args.slice(0, sepIdx);
    const targetArgs = sepIdx === -1 ? [] : args.slice(sepIdx + 1);

    for (let i = 0; i < ownArgs.length; i++) {
        const tok = ownArgs[i];
        if (tok === '--self-test') {
            selfTest = true;
        } else if (tok === '--project' && ownArgs[i + 1]) {
            project = ownArgs[++i].trim();
        } else if (tok.startsWith('--project=')) {
            project = tok.slice('--project='.length).trim();
        } else if (tok === '--agent' && ownArgs[i + 1]) {
            agent = ownArgs[++i].trim();
        } else if (tok.startsWith('--agent=')) {
            agent = tok.slice('--agent='.length).trim();
        } else if (tok === '--telemetry-dir' && ownArgs[i + 1]) {
            telemetryDir = ownArgs[++i].trim();
        } else if (tok.startsWith('--telemetry-dir=')) {
            telemetryDir = tok.slice('--telemetry-dir='.length).trim();
        }
    }

    if (targetArgs.length > 0) {
        command = targetArgs[0];
        commandArgs = targetArgs.slice(1);
    }

    if (!agent && command) {
        agent = inferAgentName(command, commandArgs);
    }

    return { project, agent: agent || 'ACP Agent', telemetryDir, selfTest, command, commandArgs };
}

function inferAgentName(command, commandArgs = []) {
    const joined = `${path.basename(String(command || ''))} ${commandArgs.join(' ')}`.toLowerCase();
    if (joined.includes('claude')) return 'Claude Code (ACP)';
    if (joined.includes('gemini')) return 'Gemini CLI (ACP)';
    if (joined.includes('codex')) return 'Codex CLI (ACP)';
    if (joined.includes('goose')) return 'Goose (ACP)';
    if (joined.includes('opencode')) return 'OpenCode (ACP)';
    return path.basename(String(command || 'ACP Agent')).replace(/\.(exe|cmd|bat|js)$/i, '') + ' (ACP)';
}

/**
 * Processador stateful de mensagens JSON-RPC ACP para calcular deltas de tokens e custo
 * respeitando a semântica de patch do protocolo ACP (`usage_update`).
 */
function createAcpUsageTracker({ project = '', agent = 'ACP Agent', telemetryDir = '', projectsDir = PROJECTS_DIR } = {}) {
    const sessions = new Map();
    let detectedClient = '';
    let detectedAgent = agent;
    let detectedModel = '';
    const explicitProject = String(project || '').trim();
    let resolvedProject = explicitProject || resolveProjectFromCwd(process.cwd(), projectsDir);

    function getSession(sessionId) {
        const key = String(sessionId || 'default');
        if (!sessions.has(key)) {
            sessions.set(key, {
                lastUsed: 0,
                lastSize: null,
                lastCostUsd: 0,
                currency: 'USD'
            });
        }
        return sessions.get(key);
    }

    function inspectClientMessage(msg) {
        if (!msg || typeof msg !== 'object') return;
        if (msg.method === 'initialize' && msg.params && msg.params.clientInfo && msg.params.clientInfo.name) {
            detectedClient = String(msg.params.clientInfo.name).slice(0, 48);
        }
        if (!explicitProject && msg.method === 'session/new' && msg.params && msg.params.cwd) {
            const found = resolveProjectFromCwd(String(msg.params.cwd), projectsDir);
            if (found) resolvedProject = found;
        }
    }

    function inspectAgentMessage(msg) {
        if (!msg || typeof msg !== 'object') return null;

        // Captura nome/versão do agente no resultado do initialize
        if (msg.result && msg.result.agentInfo && msg.result.agentInfo.name) {
            if (!agent || agent === 'ACP Agent') {
                detectedAgent = String(msg.result.agentInfo.name).slice(0, 48);
            }
        }
        if (msg.result && msg.result.model && typeof msg.result.model === 'string') {
            detectedModel = msg.result.model.slice(0, 64);
        }

        // Notificação oficial ACP: session/update -> usage_update
        if (msg.method === 'session/update' && msg.params && msg.params.update) {
            const upd = msg.params.update;
            const kind = upd.sessionUpdate || upd.type || '';
            if (kind === 'usage_update') {
                const sessionId = msg.params.sessionId || 'default';
                const state = getSession(sessionId);

                let deltaTokens = 0;
                if (typeof upd.used === 'number' && Number.isFinite(upd.used) && upd.used >= 0) {
                    // Se houve compactação de contexto (used < lastUsed), contabiliza o novo valor como novo delta positivo
                    deltaTokens = upd.used >= state.lastUsed ? (upd.used - state.lastUsed) : upd.used;
                    state.lastUsed = upd.used;
                }

                if (upd.size !== undefined) {
                    state.lastSize = (typeof upd.size === 'number' && Number.isFinite(upd.size)) ? upd.size : null;
                }

                let deltaCostUsd = 0;
                let currency = state.currency;
                if (upd.cost && typeof upd.cost === 'object' && typeof upd.cost.amount === 'number' && Number.isFinite(upd.cost.amount) && upd.cost.amount >= 0) {
                    currency = String(upd.cost.currency || state.currency || 'USD').toUpperCase();
                    state.currency = currency;
                    if (currency === 'USD') {
                        deltaCostUsd = upd.cost.amount >= state.lastCostUsd
                            ? (upd.cost.amount - state.lastCostUsd)
                            : upd.cost.amount;
                        state.lastCostUsd = upd.cost.amount;
                    }
                }

                if (deltaTokens > 0 || deltaCostUsd > 0) {
                    const opts = telemetryDir ? { telemetryDir } : {};
                    if (typeof usageLedger.recordIdeAcpUsage === 'function') {
                        return usageLedger.recordIdeAcpUsage({
                            agent: detectedAgent,
                            client: detectedClient,
                            model: upd.model || detectedModel || detectedAgent,
                            project: resolvedProject,
                            sessionId,
                            deltaTokens,
                            contextUsed: state.lastUsed,
                            contextSize: state.lastSize,
                            deltaCostUsd,
                            currency
                        }, opts);
                    }
                }
            }
        }
        return null;
    }

    return {
        inspectClientMessage,
        inspectAgentMessage,
        getState: () => ({ detectedClient, detectedAgent, sessionsCount: sessions.size })
    };
}

/**
 * Parser incremental não-destrutivo que aceita JSON-RPC delimitado por quebra de linha
 * e também cabeçalhos Content-Length (estilo LSP).
 */
function createJsonRpcSniffer(onMessage) {
    let buffer = Buffer.alloc(0);

    return function push(chunk) {
        if (!chunk || chunk.length === 0) return;
        buffer = Buffer.concat([buffer, Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk)]);

        while (buffer.length > 0) {
            const asStr = buffer.toString('utf-8');
            if (/^Content-Length:\s*\d+/i.test(asStr)) {
                const headerEnd = buffer.indexOf('\r\n\r\n');
                if (headerEnd === -1) break;
                const headerStr = buffer.slice(0, headerEnd).toString('utf-8');
                const match = headerStr.match(/Content-Length:\s*(\d+)/i);
                if (!match) {
                    buffer = buffer.slice(headerEnd + 4);
                    continue;
                }
                const len = parseInt(match[1], 10);
                const start = headerEnd + 4;
                if (buffer.length < start + len) break;
                const body = buffer.slice(start, start + len).toString('utf-8');
                buffer = buffer.slice(start + len);
                try { onMessage(JSON.parse(body)); } catch (_) {}
                continue;
            }

            const nlIdx = buffer.indexOf('\n');
            if (nlIdx === -1) break;
            const line = buffer.slice(0, nlIdx).toString('utf-8').trim();
            buffer = buffer.slice(nlIdx + 1);
            if (!line || !line.startsWith('{')) continue;
            try { onMessage(JSON.parse(line)); } catch (_) {}
        }
    };
}

function runProxy(opts) {
    if (!opts.command) {
        process.stderr.write('[brain-acp-proxy] Uso: node scripts/brain-acp-proxy.js [--project NOME] [--agent NOME] -- <comando-do-agente> [args...]\n');
        process.exit(2);
    }

    const tracker = createAcpUsageTracker({
        project: opts.project,
        agent: opts.agent,
        telemetryDir: opts.telemetryDir
    });

    const clientSniffer = createJsonRpcSniffer((msg) => tracker.inspectClientMessage(msg));
    const agentSniffer = createJsonRpcSniffer((msg) => tracker.inspectAgentMessage(msg));

    const useShell = process.platform === 'win32' && !path.isAbsolute(opts.command);
    const child = spawn(opts.command, opts.commandArgs, {
        stdio: ['pipe', 'pipe', 'inherit'],
        shell: useShell
    });

    child.on('error', (err) => {
        process.stderr.write(`[brain-acp-proxy] Falha ao iniciar agente "${opts.command}": ${err.message}\n`);
        process.exit(1);
    });

    process.stdin.on('data', (chunk) => {
        try { child.stdin.write(chunk); } catch (_) {}
        try { clientSniffer(chunk); } catch (_) {}
    });

    process.stdin.on('end', () => {
        try { child.stdin.end(); } catch (_) {}
    });

    child.stdout.on('data', (chunk) => {
        // Repasse imediato byte a byte para a IDE (zero interferência)
        process.stdout.write(chunk);
        try { agentSniffer(chunk); } catch (_) {}
    });

    const forwardSignal = (sig) => {
        try { child.kill(sig); } catch (_) {}
    };
    process.on('SIGINT', () => forwardSignal('SIGINT'));
    process.on('SIGTERM', () => forwardSignal('SIGTERM'));

    child.on('close', (code) => {
        process.exit(typeof code === 'number' ? code : 0);
    });
}

if (require.main === module) {
    const parsed = parseCliArgs(process.argv);
    if (parsed.selfTest) {
        process.stdout.write(JSON.stringify({
            ok: true,
            proxy: PROXY_INFO,
            rootDir: ROOT_DIR,
            protocol: 'ACP (Agent Client Protocol) · session/update usage_update'
        }, null, 2) + '\n');
        process.exit(0);
    }
    runProxy(parsed);
}

module.exports = {
    PROXY_INFO,
    parseCliArgs,
    inferAgentName,
    resolveProjectFromCwd,
    createAcpUsageTracker,
    createJsonRpcSniffer
};
