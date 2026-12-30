/**
 * AI SECOND BRAIN — Live Vault Server
 * Zero-dependency local server that:
 * 1. Serves the Brain Visualizer UI
 * 2. Scans and serves all Markdown files across all subfolders dynamically
 * 3. Provides live file watching (SSE) so changes made by AI or user reflect instantly!
 * 4. Handles port busy (EADDRINUSE) gracefully with auto-fallback to next port!
 * 5. Research Lab — AI-powered knowledge synthesis via Universal AI Gateway (BYOK)
 */

const http = require('http');
const https = require('https');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { exec, execFile } = require('child_process');
const { scanVault } = require('./scripts/scan-vault');
const secretSanitizer = require('./scripts/secret-sanitizer');
const governanceAlerts = require('./scripts/governance-alerts');
const memoryQuarantine = require('./scripts/memory-quarantine');
const groq = require('./scripts/groq-client');
const aiGateway = require('./scripts/ai-gateway');
const researchEngine = require('./scripts/research-engine');
const i18nCli = require('./scripts/i18n-cli');
const localeDocsManager = require('./scripts/locale-docs-manager');
const { formatAiErrorResponse, resolveLang } = require('./scripts/ai-error-decision-provider');
const usageLedger = require('./scripts/usage-ledger');
const aiPricing = require('./scripts/ai-pricing');
const bridgeTemplates = require('./scripts/bridge-templates');
const brainMcp = require('./scripts/brain-mcp');
const { healProjectFileEvent, healAllProjects } = require('./scripts/project-healer');
const { shouldIgnoreDirectory, shouldIgnoreFile, shouldIgnoreWatchPath } = require('./scripts/fs-ignore');
const projectLinker = require('./scripts/project-linker');


// ─── Hardened USD -> BRL Exchange Rate Fetcher (Zero SSRF, Zero Redirects, Strict Allowlist) ───
const FX_ALLOWED_HOSTS = new Set([
    'economia.awesomeapi.com.br',
    'api.frankfurter.dev',
    'open.er-api.com'
]);
const FX_PROVIDERS = Object.freeze([
    {
        name: 'AwesomeAPI',
        url: 'https://economia.awesomeapi.com.br/json/last/USD-BRL',
        extract: (j) => Number(j && j.USDBRL && j.USDBRL.bid)
    },
    {
        name: 'Frankfurter (BCE)',
        url: 'https://api.frankfurter.dev/v1/latest?from=USD&to=BRL',
        extract: (j) => Number(j && j.rates && j.rates.BRL)
    },
    {
        name: 'ExchangeRate-API',
        url: 'https://open.er-api.com/v6/latest/USD',
        extract: (j) => Number(j && j.rates && j.rates.BRL)
    }
]);
const FX_MAX_BYTES = 16 * 1024; // 16 KB hard cap (DoS defense)
const FX_TIMEOUT_MS = 4500;     // 4.5s hard timeout per upstream
const FX_CACHE_TTL_MS = 5 * 60 * 1000; // 5-min in-memory cache (anti-flood)
let fxRateCache = null;

function fetchSingleFxProvider(provider) {
    return new Promise((resolve, reject) => {
        let parsedUrl;
        try {
            parsedUrl = new URL(provider.url);
        } catch (_) {
            return reject(new Error('invalid_url'));
        }
        if (parsedUrl.protocol !== 'https:' || !FX_ALLOWED_HOSTS.has(parsedUrl.hostname)) {
            return reject(new Error('blocked_host'));
        }

        let settled = false;
        const done = (err, val) => {
            if (settled) return;
            settled = true;
            if (err) reject(err);
            else resolve(val);
        };

        const req = https.get({
            hostname: parsedUrl.hostname,
            path: parsedUrl.pathname + parsedUrl.search,
            port: 443,
            method: 'GET',
            rejectUnauthorized: true,
            headers: {
                'Accept': 'application/json',
                'User-Agent': 'AI-Second-Brain/1.6.2'
            }
        }, (res) => {
            // Never follow redirects (blocks open-redirect SSRF)
            if (res.statusCode !== 200) {
                res.resume();
                return done(new Error(`http_${res.statusCode}`));
            }
            const ctype = String(res.headers['content-type'] || '').toLowerCase();
            if (!ctype.includes('application/json')) {
                res.resume();
                return done(new Error('invalid_content_type'));
            }

            let bytes = 0;
            const chunks = [];
            res.on('data', (chunk) => {
                bytes += chunk.length;
                if (bytes > FX_MAX_BYTES) {
                    res.destroy();
                    return done(new Error('payload_too_large'));
                }
                chunks.push(chunk);
            });
            res.on('end', () => {
                try {
                    const text = Buffer.concat(chunks).toString('utf8');
                    const json = JSON.parse(text);
                    const rawRate = provider.extract(json);
                    if (!Number.isFinite(rawRate) || rawRate < 1.0 || rawRate > 30.0) {
                        return done(new Error('out_of_bounds_rate'));
                    }
                    const rate = Math.round(rawRate * 100) / 100;
                    done(null, { rate, source: provider.name, fetchedAt: new Date().toISOString() });
                } catch (_) {
                    done(new Error('invalid_json'));
                }
            });
            res.on('error', () => done(new Error('stream_error')));
        });

        req.setTimeout(FX_TIMEOUT_MS, () => {
            req.destroy();
            done(new Error('timeout'));
        });
        req.on('error', () => done(new Error('network_error')));
    });
}

async function getHardenedUsdBrlRate() {
    const now = Date.now();
    if (fxRateCache && (now - fxRateCache.ts) < FX_CACHE_TTL_MS) {
        return { ...fxRateCache.data, cached: true };
    }
    for (const provider of FX_PROVIDERS) {
        try {
            const result = await fetchSingleFxProvider(provider);
            fxRateCache = { ts: now, data: result };
            return { ...result, cached: false };
        } catch (err) {
            console.warn(`⚠️ [FX] ${provider.name} falhou (${err && err.message ? err.message : 'erro'}), tentando fallback...`);
        }
    }
    return null;
}

function getRequestLang(req, body) {
    const candidate = (body && body.lang) || (req && req.headers && req.headers['x-brain-lang']) || null;
    return resolveLang(candidate);
}

const INITIAL_PORT = parseInt(process.env.PORT, 10) || 3333;

const ROOT_DIR = __dirname;
const UI_DIR = path.join(ROOT_DIR, 'docs', 'brain-ui');

const MIME_TYPES = {
    '.html': 'text/html; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.json': 'application/json; charset=utf-8',
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.svg': 'image/svg+xml',
    '.ico': 'image/x-icon',
    '.md': 'text/markdown; charset=utf-8',
    '.mp4': 'video/mp4',
    '.webm': 'video/webm'
};

// SSE Clients for live file changes
const sseClients = new Set();
let cachedVaultJson = null;
let lastBroadcastLang = i18nCli.getLang();

// Transmite atualizações de telemetria de uso/economia ao vivo para o Cockpit via SSE
usageLedger.setOnEventListener((record) => {
    broadcastEvent('usage-updated', { kind: record.kind, time: Date.now() });
});


function updateSnapshotIfConfigured(vault) {
    cachedVaultJson = vault ? JSON.stringify(vault) : null;
    if (process.env.PERSIST_LOCAL_SNAPSHOT === 'true' && vault) {
        try {
            const outputPath = path.join(UI_DIR, 'vault-data.js');
            const jsContent = `// ═══════════════════════════════════════════════════\n// AI SECOND BRAIN — Dynamic Vault Snapshot\n// Auto-generated: ${new Date().toISOString()}\n// ═══════════════════════════════════════════════════\n\nwindow.VAULT_SNAPSHOT = ${JSON.stringify(vault, null, 2)};\n`;
            fs.writeFileSync(outputPath, jsContent, 'utf-8');
        } catch (e) {
            console.warn('⚠️ Falha ao salvar snapshot local:', e.message);
        }
    }
}

function broadcastEvent(type, data) {
    if (type === 'vault-updated') {
        cachedVaultJson = null;
    } else if (type === 'language-changed' && data && data.language) {
        lastBroadcastLang = data.language;
    }
    const message = `event: ${type}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const res of sseClients) {
        try {
            res.write(message);
        } catch (e) {
            sseClients.delete(res);
        }
    }
}

// Watch workspace for changes in markdown files
let debounceTimer = null;
let telemetryWatchTimer = null;
let quarantineWatchTimer = null;
let autoAdoptWatchTimer = null;
let watcherActive = false;
let suppressWatcherUntil = 0;
let isHealingWatcher = false;

function setupWatcher() {
    if (watcherActive || process.env.BRAIN_NO_WATCHER === '1') return;
    try {
        fs.watch(ROOT_DIR, { recursive: true }, (eventType, filename) => {
            if (!filename) return;
            const norm = filename.replace(/\\/g, '/');

            // Eventos gravados pelo servidor MCP externo (VS Code, Visual Studio, Claude, Cursor)
            if (norm.startsWith('.brain-telemetry/quarantine/')) {
                clearTimeout(quarantineWatchTimer);
                quarantineWatchTimer = setTimeout(() => {
                    broadcastEvent('governance-updated', { kind: 'quarantine', time: Date.now() });
                }, 250);
                return;
            }
            if (norm.startsWith('.brain-telemetry/') && norm.endsWith('.jsonl')) {
                clearTimeout(telemetryWatchTimer);
                telemetryWatchTimer = setTimeout(() => {
                    broadcastEvent('usage-updated', { kind: 'ide-mcp', time: Date.now() });
                }, 250);
                return;
            }
            if (norm.startsWith('.brain-telemetry/')) return;

            if (isHealingWatcher || Date.now() < suppressWatcherUntil) return;

            // Se uma pasta física nova foi colada/clonada dentro de `projects/<nome>/` (mesmo que só contenha código-fonte
            // sem `.md` ainda), agenda verificação com janela de estabilização de 2.5s (0 I/O durante a cópia/clone)
            if (norm.startsWith('projects/')) {
                const watchedProjName = norm.split('/')[1];
                if (watchedProjName && !watchedProjName.startsWith('.') && watchedProjName.toLowerCase() !== 'readme.md') {
                    clearTimeout(autoAdoptWatchTimer);
                    autoAdoptWatchTimer = setTimeout(() => {
                        if (isHealingWatcher || Date.now() < suppressWatcherUntil) return;
                        isHealingWatcher = true;
                        try {
                            const adopted = projectLinker.autoAdoptUnlinkedProjects(ROOT_DIR);
                            if (adopted.length > 0) {
                                suppressWatcherUntil = Date.now() + 800;
                                adopted.forEach((ap) => {
                                    console.log(i18nCli.tr(
                                        `🔗 [Auto-Onboard] Projeto existente adotado automaticamente em projects/${ap.projectName}/`,
                                        `🔗 [Auto-Onboard] Existing project automatically onboarded in projects/${ap.projectName}/`
                                    ));
                                });
                                broadcastEvent('vault-updated', {
                                    type: 'auto-onboard',
                                    projects: adopted.map(a => a.projectName),
                                    time: Date.now()
                                });
                            }
                        } catch (_) {
                        } finally {
                            isHealingWatcher = false;
                        }
                    }, 2500);
                }
            }

            if (shouldIgnoreWatchPath(norm)) return;

            if (norm.endsWith('brain.config.json')) {
                clearTimeout(debounceTimer);
                debounceTimer = setTimeout(() => {
                    const currentLang = i18nCli.getLang();
                    if (currentLang !== lastBroadcastLang) {
                        lastBroadcastLang = currentLang;
                        broadcastEvent('language-changed', { language: currentLang, time: Date.now() });
                    }
                }, 200);
                return;
            }

            // Dispara se for arquivo Markdown ou alteração estrutural em pastas vitais ou project-statuses.json
            if (norm.endsWith('.md') || norm.includes('project-statuses.json') || norm.startsWith('projects/') || norm.startsWith('knowledge/') || norm.startsWith('decisions/') || norm.startsWith('memory/')) {
                clearTimeout(debounceTimer);
                debounceTimer = setTimeout(() => {
                    // Auto-cura em tempo real (leve e reentrante-safe) para contratos em projects/<nome>/
                    if (!isHealingWatcher && norm.startsWith('projects/') && norm.endsWith('.md')) {
                        const projName = norm.split('/')[1];
                        if (projName && !projName.startsWith('.')) {
                            const projDir = path.join(ROOT_DIR, 'projects', projName);
                            const changedFilePath = path.join(ROOT_DIR, norm);
                            isHealingWatcher = true;
                            try {
                                const healed = healProjectFileEvent(projDir, changedFilePath, ROOT_DIR);
                                if (healed.totalHealed > 0) {
                                    suppressWatcherUntil = Date.now() + 800;
                                    healed.renamed.forEach(r => {
                                        console.log(`🛠️ [Auto-Heal] Contrato renomeado: ${r.from} -> ${r.to} (${r.file})`);
                                    });
                                    healed.fixedLinks.forEach(f => {
                                        console.log(`🛠️ [Auto-Heal] Link corrigido em ${f.file}: ${f.from} -> ${f.to}`);
                                    });
                                }
                            } finally {
                                isHealingWatcher = false;
                            }
                        }
                    }
                    console.log(`⚡ [Watcher] Alteração detectada no Vault (${eventType}): ${filename}`);
                    broadcastEvent('vault-updated', { file: filename, eventType, time: Date.now() });
                }, 300);
            }
        });
        watcherActive = true;
        console.log('👀 [Watcher] Monitorando alterações em tempo real nos arquivos Markdown...');
    } catch (e) {
        console.warn('⚠️ [Watcher] Watch recursivo não suportado neste ambiente:', e.message);
    }
}

function readJsonBody(req) {
    return new Promise((resolve, reject) => {
        let body = '';
        req.on('data', chunk => {
            body += chunk;
            if (body.length > 2e6) { // 2MB max
                req.destroy();
                reject(new Error('Payload too large'));
            }
        });
        req.on('end', () => {
            try {
                resolve(body ? JSON.parse(body) : {});
            } catch (err) {
                reject(err);
            }
        });
        req.on('error', reject);
    });
}

// ─── Camada Zero-Trust Local (ADR-G015 · Fase 0) ───
let brainSessionToken = crypto.randomBytes(32).toString('hex');

function getBrainSessionToken() {
    return brainSessionToken;
}

function rotateBrainSessionToken() {
    brainSessionToken = crypto.randomBytes(32).toString('hex');
    return brainSessionToken;
}

const ALLOWED_HOST_RE = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/i;
const ALLOWED_ORIGIN_RE = /^http:\/\/(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/i;
const SAFE_OPEN_FILE_EXTENSIONS = new Set(['.md', '.markdown', '.txt', '.json']);

function isLoopbackAddress(remoteAddress) {
    const addr = String(remoteAddress || '').trim().toLowerCase();
    return addr === '127.0.0.1' || addr === '::1' || addr === '::ffff:127.0.0.1';
}

function timingSafeTokenMatch(provided, expected) {
    if (typeof provided !== 'string' || typeof expected !== 'string') return false;
    const bufA = Buffer.from(provided, 'utf8');
    const bufB = Buffer.from(expected, 'utf8');
    if (bufA.length === 0 || bufA.length !== bufB.length) return false;
    return crypto.timingSafeEqual(bufA, bufB);
}

function normalizeComparablePath(p) {
    const resolved = path.resolve(p).replace(/[\\/]+$/, '');
    return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

function getAllowedSystemRoots(rootDir = ROOT_DIR) {
    const roots = [];
    try {
        roots.push(fs.realpathSync(rootDir));
    } catch (_) {
        roots.push(path.resolve(rootDir));
    }

    const projectsDir = path.join(rootDir, 'projects');
    if (fs.existsSync(projectsDir)) {
        try {
            const entries = fs.readdirSync(projectsDir);
            for (const entry of entries) {
                if (entry.startsWith('.')) continue;
                const full = path.join(projectsDir, entry);
                try {
                    const real = fs.realpathSync(full);
                    if (fs.statSync(real).isDirectory()) {
                        roots.push(real);
                    }
                } catch (_) {}
            }
        } catch (_) {}
    }
    return roots;
}

function isPathWithinAllowedRoots(realTargetPath, rootDir = ROOT_DIR) {
    const normTarget = normalizeComparablePath(realTargetPath);
    const allowedRoots = getAllowedSystemRoots(rootDir);
    for (const root of allowedRoots) {
        const normRoot = normalizeComparablePath(root);
        if (normTarget === normRoot || normTarget.startsWith(normRoot + path.sep)) {
            return true;
        }
    }
    return false;
}

function isAllowedVaultFileApiTarget(safePath, rootDir = ROOT_DIR) {
    const normRoot = normalizeComparablePath(rootDir);
    const normTarget = normalizeComparablePath(safePath);
    if (normTarget === normRoot || !normTarget.startsWith(normRoot + path.sep)) {
        return false;
    }
    const rel = path.relative(rootDir, safePath).replace(/\\/g, '/');
    if (!rel || rel.startsWith('..') || /(?:^|\/)\.(?:git|brain-telemetry)(?:\/|$)/i.test(rel)) {
        return false;
    }
    if (secretSanitizer.isSensitiveFilePath(safePath) || secretSanitizer.isSensitiveFilePath(rel)) {
        return false;
    }
    if (fs.existsSync(safePath)) {
        try {
            const realTarget = fs.realpathSync(safePath);
            if (!isPathWithinAllowedRoots(realTarget, rootDir) || secretSanitizer.isSensitiveFilePath(realTarget)) {
                return false;
            }
        } catch (_) {
            return false;
        }
    } else {
        const parentDir = path.dirname(safePath);
        if (fs.existsSync(parentDir)) {
            try {
                const realParent = fs.realpathSync(parentDir);
                if (!isPathWithinAllowedRoots(realParent, rootDir)) {
                    return false;
                }
            } catch (_) {
                return false;
            }
        }
    }
    return true;
}

function resolveContainedSystemTarget(rawInputPath, rootDir = ROOT_DIR) {
    const trimmed = String(rawInputPath || '').replace(/\0/g, '').trim();
    if (!trimmed) {
        return { ok: false, status: 400, error: 'Caminho não fornecido.' };
    }
    const candidate = path.isAbsolute(trimmed)
        ? path.resolve(trimmed)
        : path.resolve(rootDir, trimmed);

    if (!fs.existsSync(candidate)) {
        return { ok: false, status: 404, error: 'Caminho não encontrado no disco.' };
    }

    let realPath;
    let stat;
    try {
        realPath = fs.realpathSync(candidate);
        stat = fs.statSync(realPath);
    } catch (_) {
        return { ok: false, status: 404, error: 'Caminho inválido ou inacessível.' };
    }

    if (!isPathWithinAllowedRoots(realPath, rootDir)) {
        return {
            ok: false,
            status: 403,
            error: 'Acesso bloqueado: o caminho está fora do cofre do AI Second Brain e dos projetos vinculados.'
        };
    }

    return { ok: true, realPath, stat };
}

async function handleRequest(req, res) {
    res.setHeader('X-Content-Type-Options', 'nosniff');

    // 1. Defesa de Rede Local: rejeita qualquer conexão não-loopback
    const remoteAddr = req.socket && req.socket.remoteAddress;
    if (!isLoopbackAddress(remoteAddr)) {
        res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'Acesso permitido exclusivamente a partir da máquina local (loopback).' }));
        return;
    }

    // 2. Defesa contra DNS Rebinding: valida cabeçalho Host
    const hostHeader = String(req.headers.host || '').trim();
    if (!hostHeader || !ALLOWED_HOST_RE.test(hostHeader)) {
        res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'Host não autorizado (proteção contra DNS Rebinding).' }));
        return;
    }

    const parsedUrl = new URL(req.url, `http://${hostHeader}`);
    const pathname = parsedUrl.pathname;

    // 3. Defesa contra CSRF / Cross-Origin Fetch: bloqueia origens externas,
    // preservando apenas navegação top-level GET para a UI estática (ex.: clique em <a href="http://localhost:3333"> no blog/GitHub)
    const originHeader = req.headers.origin ? String(req.headers.origin).trim() : '';
    const secFetchSite = String(req.headers['sec-fetch-site'] || '').trim().toLowerCase();
    const secFetchMode = String(req.headers['sec-fetch-mode'] || '').trim().toLowerCase();
    const secFetchDest = String(req.headers['sec-fetch-dest'] || '').trim().toLowerCase();

    const isSafeTopLevelStaticNav =
        (req.method === 'GET' || req.method === 'HEAD') &&
        !pathname.startsWith('/api/') &&
        !originHeader &&
        secFetchMode === 'navigate' &&
        secFetchDest === 'document';

    if ((secFetchSite === 'cross-site' && !isSafeTopLevelStaticNav) || (originHeader && !ALLOWED_ORIGIN_RE.test(originHeader))) {
        res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
        res.end(JSON.stringify({ error: 'Origem externa bloqueada pela política Zero-Trust local.' }));
        return;
    }

    if (originHeader) {
        res.setHeader('Access-Control-Allow-Origin', originHeader);
        res.setHeader('Vary', 'Origin');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, X-Brain-Token, X-Brain-Lang');
        res.setHeader('Access-Control-Expose-Headers', 'X-Brain-Token-Invalid');
    }

    if (req.method === 'OPTIONS') {
        res.writeHead(204);
        res.end();
        return;
    }

    if (pathname === '/favicon.ico') {
        res.writeHead(204);
        res.end();
        return;
    }

    // Rota leve de saúde local para detecção de instância ativa (start-brain.bat)
    if (pathname === '/api/health' && req.method === 'GET') {
        res.writeHead(200, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store'
        });
        res.end(JSON.stringify({ status: 'ok', app: 'ai-second-brain' }));
        return;
    }

    // Bootstrap same-origin do token efêmero de sessão para o Cockpit local
    if (pathname === '/api/auth/session' && req.method === 'GET') {
        const secFetchMode = String(req.headers['sec-fetch-mode'] || '').trim().toLowerCase();
        const secFetchDest = String(req.headers['sec-fetch-dest'] || '').trim().toLowerCase();
        if (secFetchMode === 'no-cors' || secFetchDest === 'script') {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: 'Modo de requisição não autorizado para sessão.' }));
            return;
        }
        res.writeHead(200, {
            'Content-Type': 'application/json; charset=utf-8',
            'Cache-Control': 'no-store, no-cache, must-revalidate'
        });
        res.end(JSON.stringify({ token: brainSessionToken }));
        return;
    }

    // 4. Exige X-Brain-Token em todas as rotas mutáveis (POST / PUT / PATCH / DELETE)
    const isMutatingMethod = req.method === 'POST' || req.method === 'PUT' || req.method === 'PATCH' || req.method === 'DELETE';
    if (isMutatingMethod) {
        const providedToken = String(req.headers['x-brain-token'] || '').trim();
        if (!timingSafeTokenMatch(providedToken, brainSessionToken)) {
            res.writeHead(403, {
                'Content-Type': 'application/json; charset=utf-8',
                'X-Brain-Token-Invalid': '1'
            });
            res.end(JSON.stringify({
                error: 'Sessão local expirada ou token de segurança ausente.',
                code: 'INVALID_BRAIN_TOKEN'
            }));
            return;
        }
    }

    // ─── API: Governança Proativa Determinística (ADR-G015 · Fase 1 · 0 Tokens) ───
    if (pathname === '/api/governance/alerts' && req.method === 'GET') {
        try {
            const projectFilter = (parsedUrl.searchParams.get('project') || '').trim();
            const result = governanceAlerts.evaluateAlerts({
                rootDir: ROOT_DIR,
                project: projectFilter || undefined
            });
            res.writeHead(200, {
                'Content-Type': 'application/json; charset=utf-8',
                'Cache-Control': 'no-store'
            });
            res.end(JSON.stringify(result));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: err.message }));
        }
        return;
    }

    if (pathname === '/api/governance/alerts/dismiss' && req.method === 'POST') {
        try {
            const body = await readJsonBody(req);
            const result = governanceAlerts.dismissAlert({
                alertId: body.alertId,
                project: body.project,
                ruleId: body.ruleId,
                reason: body.reason
            }, { rootDir: ROOT_DIR });

            if (!result.ok) {
                res.writeHead(result.status || 400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ error: result.error }));
                return;
            }

            broadcastEvent('governance-updated', { action: 'dismiss', alertId: result.alertId, time: Date.now() });
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify(result));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: err.message }));
        }
        return;
    }

    if (pathname === '/api/governance/settings' && req.method === 'POST') {
        try {
            const body = await readJsonBody(req);
            const result = governanceAlerts.updateGovernanceSettings({
                enabled: body.enabled,
                thresholds: body.thresholds,
                project: body.project,
                projectThresholds: body.projectThresholds
            }, { rootDir: ROOT_DIR });

            broadcastEvent('governance-updated', { action: 'settings', enabled: result.enabled, time: Date.now() });
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify(result));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: err.message }));
        }
        return;
    }

    // ─── API: Quarentena Anti-Envenenamento de Memória & Revisão Humana (ADR-G015 · Fase 2) ───
    if (pathname === '/api/governance/quarantine' && req.method === 'GET') {
        try {
            const projectFilter = (parsedUrl.searchParams.get('project') || '').trim();
            const queue = memoryQuarantine.getQuarantineQueue({
                rootDir: ROOT_DIR,
                project: projectFilter || undefined
            });
            res.writeHead(200, {
                'Content-Type': 'application/json; charset=utf-8',
                'Cache-Control': 'no-store'
            });
            res.end(JSON.stringify(queue));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: err.message }));
        }
        return;
    }

    if (pathname === '/api/governance/quarantine/lessons/approve' && req.method === 'POST') {
        try {
            const body = await readJsonBody(req);
            const result = memoryQuarantine.approveLesson({
                id: body.id,
                title: body.title,
                context: body.context,
                learning: body.learning,
                action: body.action
            }, { rootDir: ROOT_DIR });

            if (!result.ok) {
                res.writeHead(result.status || 400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ error: result.error }));
                return;
            }

            const vault = scanVault(ROOT_DIR);
            updateSnapshotIfConfigured(vault);
            broadcastEvent('vault-updated', { file: result.targetFile, eventType: 'lesson-approved', time: Date.now() });
            broadcastEvent('governance-updated', { action: 'lesson-approved', id: result.id, time: Date.now() });

            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify(result));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: err.message }));
        }
        return;
    }

    if (pathname === '/api/governance/quarantine/lessons/reject' && req.method === 'POST') {
        try {
            const body = await readJsonBody(req);
            const result = memoryQuarantine.rejectLesson({
                id: body.id,
                reason: body.reason
            }, { rootDir: ROOT_DIR });

            if (!result.ok) {
                res.writeHead(result.status || 400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ error: result.error }));
                return;
            }

            broadcastEvent('governance-updated', { action: 'lesson-rejected', id: result.id, time: Date.now() });
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify(result));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: err.message }));
        }
        return;
    }

    if (pathname === '/api/governance/quarantine/sessions/review' && req.method === 'POST') {
        try {
            const body = await readJsonBody(req);
            const result = memoryQuarantine.reviewIdeSession({
                project: body.project,
                sessionKey: body.sessionKey,
                decision: body.decision
            }, { rootDir: ROOT_DIR });

            if (!result.ok) {
                res.writeHead(result.status || 400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ error: result.error }));
                return;
            }

            const vault = scanVault(ROOT_DIR);
            updateSnapshotIfConfigured(vault);
            broadcastEvent('vault-updated', { project: result.project, eventType: 'ide-session-reviewed', time: Date.now() });
            broadcastEvent('governance-updated', { action: 'ide-session-reviewed', sessionKey: result.sessionKey, time: Date.now() });

            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify(result));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: err.message }));
        }
        return;
    }


    // API: Validação de Caminho no Disco em Tempo Real
    if (pathname === '/api/projects/validate-path' && req.method === 'POST') {
        try {
            const body = await readJsonBody(req);
            let rawPath = (body.path || '').trim();
            // Remove aspas de copiar caminho no Windows
            rawPath = rawPath.replace(/^["']|["']$/g, '');

            if (!rawPath) {
                res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ valid: false, message: 'Digite ou cole o caminho de uma pasta no seu computador.' }));
                return;
            }

            const resolved = path.resolve(rawPath);
            if (!fs.existsSync(resolved)) {
                res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ valid: false, message: 'Diretório não encontrado no disco.' }));
                return;
            }

            const stat = fs.statSync(resolved);
            if (!stat.isDirectory()) {
                res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ valid: false, message: 'O caminho informado não é uma pasta.' }));
                return;
            }

            let fileCount = 0;
            let hasGit = false;
            let hasPackageJson = false;
            let hasCsproj = false;
            try {
                const entries = fs.readdirSync(resolved);
                fileCount = entries.length;
                hasGit = entries.includes('.git');
                hasPackageJson = entries.includes('package.json');
                hasCsproj = entries.some(e => e.endsWith('.csproj'));
            } catch (e) { }

            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({
                valid: true,
                resolvedPath: resolved,
                fileCount,
                hasGit,
                hasPackageJson,
                hasCsproj,
                suggestedName: path.basename(resolved).replace(/[^a-zA-Z0-9_\-]/g, '-')
            }));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ valid: false, message: err.message }));
        }
        return;
    }

    // API: Criar Novo Projeto (Greenfield)
    if (pathname === '/api/projects/new' && req.method === 'POST') {
        try {
            const body = await readJsonBody(req);
            const rawName = (body.name || '').trim();
            const stack = (body.stack || 'Não definida').trim();
            const description = (body.description || 'Projeto criado no AI Second Brain').trim();

            if (!rawName) {
                res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ error: 'Nome do projeto é obrigatório.' }));
                return;
            }

            const safeName = rawName.replace(/[^a-zA-Z0-9_\-]/g, '-');
            const projectsDir = path.join(ROOT_DIR, 'projects');
            const targetFolder = path.join(projectsDir, safeName);

            if (fs.existsSync(targetFolder)) {
                res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ error: `Já existe um projeto chamado '${safeName}'.` }));
                return;
            }

            // Cria diretórios da governança
            fs.mkdirSync(targetFolder, { recursive: true });
            fs.mkdirSync(path.join(targetFolder, 'DECISIONS'), { recursive: true });
            fs.mkdirSync(path.join(targetFolder, 'MEMORY', 'sessions'), { recursive: true });

            // Cria diretório de SPECS e grava arquivos originais se fornecidos
            const specs = Array.isArray(body.specs) ? body.specs : [];
            let specsListMd = '';
            if (specs.length > 0) {
                const specsDir = path.join(targetFolder, 'SPECS');
                fs.mkdirSync(specsDir, { recursive: true });
                specs.forEach((s, idx) => {
                    const rawFilename = (s.filename || `spec-${idx + 1}.md`).trim();
                    const safeFilename = rawFilename.replace(/[^a-zA-Z0-9._\-]/g, '_');
                    fs.writeFileSync(path.join(specsDir, safeFilename), s.content || '', 'utf-8');
                    specsListMd += `- [${safeFilename}](SPECS/${safeFilename})\n`;
                });
            }

            const today = usageLedger.formatDateKeyInTz(new Date());

            // 1. PROJECT.md
            let projectMd = `# ${safeName}

## Visão Geral
${description}

## Informações Gerais
- **Tipo**: Greenfield / Projeto Novo
- **Stack Inicial**: ${stack}
- **Status**: 🟢 Em Planejamento / Ativo
- **Data de Criação**: ${today}

## Links & Governança
- Estado Atual: [CURRENT_STATE.md](CURRENT_STATE.md)
- Arquitetura: [ARCHITECTURE.md](ARCHITECTURE.md)
- Lições Aprendidas: [LESSONS_LEARNED.md](LESSONS_LEARNED.md)
- Decisões Técnicas: \`DECISIONS/\`
- Memória de Sessões: \`MEMORY/sessions/\`
`;

            if (specsListMd) {
                projectMd += `\n## Especificações & Requisitos de Origem (SPECS)\n${specsListMd}`;
            }

            // 2. CURRENT_STATE.md
            const currentStateMd = `# ${safeName} — Estado Atual

> Última atualização: ${today}

## Status: 🟢 Em Planejamento / Ativo

## O que já foi definido
- [x] Inicialização no AI Second Brain com governança e memória ativa.
- [x] Stack selecionada: **${stack}**.

## Próximos Passos
1. Definir os requisitos centrais do sistema.
2. Registrar a primeira decisão de arquitetura em \`DECISIONS/\`.
`;

            // 3. ARCHITECTURE.md
            const archMd = `# ${safeName} — Arquitetura da Solução

> Visão arquitetural, padrões e design do sistema.

## 1. Stack Tecnológica
- **Linguagem / Framework**: ${stack}

## 2. Princípios Adotados
- Código idiomático, modular e testável.
- Se utilizar IA: aplicar o AI Decision Gate (\`.agents/rules/01-ai-decision.md\`).
`;

            // 4. LESSONS_LEARNED.md (Local do Projeto — Nível 2)
            const lessonsLearnedMd = `# ${safeName} — Lições Aprendidas

> Este documento registra erros, armadilhas técnicas e aprendizados específicos deste projeto.
> Qualquer agente de IA ou desenvolvedor deve consultar este arquivo antes de alterar código neste repositório.

## Histórico de Lições Aprendidas
<!-- Registre novos aprendizados seguindo o formato: -->
<!-- ### YYYY-MM-DD — Título do Aprendizado -->
<!-- - Contexto: O que motivou o problema -->
<!-- - Causa Raiz: Motivo técnico da falha -->
<!-- - O que NÃO fazer: Padrão a evitar -->
<!-- - Padrão Correto: Solução validada e obrigatória -->
`;

            // 5. Pontes Multi-IA (para modo Cockpit ou Standalone)
            const { writeBridges: writeProjectBridges } = require('./scripts/bridge-templates');

            // 6. .gitignore padrão do projeto
            const gitignoreContent = `# Dependências & Build
node_modules/
bin/
obj/
dist/
build/
.cache/

# Variáveis de ambiente & Segredos
.env
.env.*
*.key
*.pem

# Sistema Operacional & IDE
.DS_Store
Thumbs.db
.vs/
.vscode/
`;

            fs.writeFileSync(path.join(targetFolder, 'PROJECT.md'), projectMd, 'utf-8');
            fs.writeFileSync(path.join(targetFolder, 'CURRENT_STATE.md'), currentStateMd, 'utf-8');
            fs.writeFileSync(path.join(targetFolder, 'ARCHITECTURE.md'), archMd, 'utf-8');
            fs.writeFileSync(path.join(targetFolder, 'LESSONS_LEARNED.md'), lessonsLearnedMd, 'utf-8');
            writeProjectBridges({ projectDir: targetFolder, projectName: safeName, rootDir: ROOT_DIR, tools: body.tools });
            fs.writeFileSync(path.join(targetFolder, '.gitignore'), gitignoreContent, 'utf-8');

            // 7. git init opcional (se solicitado pelo usuário)
            let gitInitialized = false;
            if (body.initGit !== false) {
                try {
                    const { execSync } = require('child_process');
                    execSync('git init -b main', { cwd: targetFolder, timeout: 5000, stdio: 'ignore' });
                    gitInitialized = true;
                } catch (e) {
                    try {
                        const { execSync } = require('child_process');
                        execSync('git init', { cwd: targetFolder, timeout: 5000, stdio: 'ignore' });
                        gitInitialized = true;
                    } catch (_) { }
                }
            }

            // Atualiza snapshot do Vault
            delete require.cache[require.resolve('./scripts/scan-vault')];
            const { scanVault } = require('./scripts/scan-vault');
            const vault = scanVault(ROOT_DIR);
            updateSnapshotIfConfigured(vault);

            // Dispara evento SSE
            broadcastEvent('vault-updated', { project: safeName, type: 'new-project', time: Date.now() });

            res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({
                success: true,
                name: safeName,
                path: `projects/${safeName}/PROJECT.md`,
                message: `Projeto '${safeName}' criado com sucesso!`
            }));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: err.message }));
        }
        return;
    }

    // ============================================================
    // QUICKSTART GRILL — Sabatina Técnica e Refinamento de Contratos
    // ============================================================

    // API: Quickstart Grill — Sabatina Dinâmica
    if (pathname === '/api/projects/quickstart/questions' && req.method === 'POST') {
        try {
            const body = await readJsonBody(req);
            delete require.cache[require.resolve('./scripts/quickstart-grill')];
            const grill = require('./scripts/quickstart-grill');
            const result = await grill.generateQuestions(getAiGateway(), body);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: true, ...result }));
        } catch (err) {
            console.error('❌ [Quickstart Grill] Erro ao gerar perguntas:', err.message);
            const status = err.statusCode === 429 || err.quotaExceeded ? 429 : (err.statusCode || 500);
            res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({
                success: false,
                error: err.message,
                statusCode: status,
                quotaExceeded: status === 429 || !!err.quotaExceeded,
                isRateLimit: status === 429 || !!err.isRateLimit,
                authError: !!err.authError,
                providerName: err.providerName || null,
                retryAfter: err.retryAfter || null
            }));
        }
        return;
    }

    // API: Quickstart Grill — Validação Semântica de Respostas da Sabatina
    if (pathname === '/api/projects/quickstart/validate-answers' && req.method === 'POST') {
        try {
            const body = await readJsonBody(req);
            delete require.cache[require.resolve('./scripts/quickstart-grill')];
            const grill = require('./scripts/quickstart-grill');
            const result = await grill.validateAnswers(getAiGateway(), body.projectInfo, body.questions, body.answers);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: true, ...result }));
        } catch (err) {
            console.error('❌ [Quickstart Grill] Erro ao validar respostas:', err.message);
            const status = err.statusCode === 429 || err.quotaExceeded ? 429 : (err.statusCode || 500);
            res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({
                success: false,
                error: err.message,
                statusCode: status,
                quotaExceeded: status === 429 || !!err.quotaExceeded,
                isRateLimit: status === 429 || !!err.isRateLimit,
                authError: !!err.authError,
                providerName: err.providerName || null,
                retryAfter: err.retryAfter || null
            }));
        }
        return;
    }

    // API: Quickstart Grill — Rascunho dos Contratos
    if (pathname === '/api/projects/quickstart/draft' && req.method === 'POST') {
        try {
            const body = await readJsonBody(req);
            delete require.cache[require.resolve('./scripts/quickstart-grill')];
            const grill = require('./scripts/quickstart-grill');
            const result = await grill.generateDraft(getAiGateway(), body, body.answers, (progress) => {
                broadcastEvent('quickstart-progress', { projectName: body.name, ...progress, time: Date.now() });
            });
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: true, ...result }));
        } catch (err) {
            console.error('❌ [Quickstart Grill] Erro ao gerar rascunho:', err.message);
            const status = err.statusCode === 429 || err.quotaExceeded ? 429 : (err.statusCode || 500);
            res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({
                success: false,
                error: err.message,
                statusCode: status,
                quotaExceeded: status === 429 || !!err.quotaExceeded,
                isRateLimit: status === 429 || !!err.isRateLimit,
                authError: !!err.authError,
                providerName: err.providerName || null,
                retryAfter: err.retryAfter || null
            }));
        }
        return;
    }

    // API: Quickstart Grill — Refinamento ("Prompt Vivo")
    if (pathname === '/api/projects/quickstart/refine' && req.method === 'POST') {
        try {
            const body = await readJsonBody(req);
            delete require.cache[require.resolve('./scripts/quickstart-grill')];
            const grill = require('./scripts/quickstart-grill');
            const result = await grill.refineDraft(getAiGateway(), body, body.contracts, body.feedback, body.clarification);
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: true, ...result }));
        } catch (err) {
            console.error('❌ [Quickstart Grill] Erro ao refinar contratos:', err.message);
            const status = err.statusCode === 429 || err.quotaExceeded ? 429 : (err.statusCode || 500);
            res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({
                success: false,
                error: err.message,
                statusCode: status,
                quotaExceeded: status === 429 || !!err.quotaExceeded,
                isRateLimit: status === 429 || !!err.isRateLimit,
                authError: !!err.authError,
                providerName: err.providerName || null,
                retryAfter: err.retryAfter || null
            }));
        }
        return;
    }

    // API: Quickstart Grill — Gravação Atômica (Commit)
    if (pathname === '/api/projects/quickstart/commit' && req.method === 'POST') {
        try {
            const body = await readJsonBody(req);
            delete require.cache[require.resolve('./scripts/quickstart-grill')];
            const grill = require('./scripts/quickstart-grill');
            const result = grill.commitProject(ROOT_DIR, body, body.contracts, { initGit: body.initGit, specs: body.specs });

            // Atualiza snapshot do Vault e notifica SSE
            delete require.cache[require.resolve('./scripts/scan-vault')];
            const { scanVault } = require('./scripts/scan-vault');
            const vault = scanVault(ROOT_DIR);
            updateSnapshotIfConfigured(vault);

            broadcastEvent('vault-updated', { project: result.name, type: 'new-project', time: Date.now() });

            res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({
                success: true,
                name: result.name,
                path: result.path,
                message: `Projeto '${result.name}' criado com sucesso!`
            }));
        } catch (err) {
            console.error('❌ [Quickstart Grill] Erro ao gravar projeto:', err.message);
            res.writeHead(err.statusCode || 500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: false, error: err.message }));
        }
        return;
    }

    // API: Vincular Repositório Existente (Brownfield — Fonte Única via scripts/project-linker.js)
    if (pathname === '/api/projects/link' && req.method === 'POST') {
        try {
            const body = await readJsonBody(req);
            const result = projectLinker.linkExternalProject({
                name: body.name,
                targetPath: body.targetPath,
                rootDir: ROOT_DIR,
                tools: body.tools
            });

            if (!result.ok) {
                res.writeHead(result.statusCode || 400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ error: result.error }));
                return;
            }

            // Atualiza snapshot do Vault
            delete require.cache[require.resolve('./scripts/scan-vault')];
            const { scanVault } = require('./scripts/scan-vault');
            const vault = scanVault(ROOT_DIR);
            updateSnapshotIfConfigured(vault);

            // Dispara evento SSE
            broadcastEvent('vault-updated', { project: result.safeName, type: 'link-project', time: Date.now() });

            res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({
                success: true,
                name: result.safeName,
                path: `projects/${result.safeName}/PROJECT.md`,
                bootstrap: result.bootstrap,
                message: i18nCli.tr(
                    `Repositório '${result.safeName}' vinculado com sucesso!`,
                    `Repository '${result.safeName}' linked successfully!`
                )
            }));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: err.message }));
        }
        return;
    }

    // API: Detalhes e Diagnóstico de Memória de um Projeto Específico
    if (pathname.startsWith('/api/projects/') && pathname.endsWith('/details') && req.method === 'GET') {
        try {
            const parts = pathname.split('/');
            const projectName = decodeURIComponent(parts[3] || '');
            const projectDir = path.join(ROOT_DIR, 'projects', projectName);

            if (!fs.existsSync(projectDir)) {
                res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ error: `Projeto '${projectName}' não encontrado.` }));
                return;
            }

            let isJunction = false;
            let realPath = projectDir;
            try {
                const lstat = fs.lstatSync(projectDir);
                if (lstat.isSymbolicLink()) {
                    isJunction = true;
                    realPath = fs.readlinkSync(projectDir);
                }
            } catch (e) { }

            // Lê arquivos principais de governança e outros contratos dinamicamente
            const projectMdPath = path.join(projectDir, 'PROJECT.md');
            const currentStateMdPath = path.join(projectDir, 'CURRENT_STATE.md');
            const archMdPath = path.join(projectDir, 'ARCHITECTURE.md');

            const hasProjectMd = fs.existsSync(projectMdPath);
            const hasCurrentState = fs.existsSync(currentStateMdPath);
            const hasArchitecture = fs.existsSync(archMdPath);

            const projectMd = hasProjectMd ? fs.readFileSync(projectMdPath, 'utf-8') : '';
            const currentStateMd = hasCurrentState ? fs.readFileSync(currentStateMdPath, 'utf-8') : '';
            const archMd = hasArchitecture ? fs.readFileSync(archMdPath, 'utf-8') : '';

            // Contratos de Governança Dinâmicos
            const KNOWN_CONTRACTS = {
                'PROJECT.md': { title: 'Visão Geral & Requisitos', icon: '📄' },
                'CURRENT_STATE.md': { title: 'Estado Atual & Roadmap', icon: '💾' },
                'ARCHITECTURE.md': { title: 'Padrões & Design', icon: '🏗️' },
                'LESSONS_LEARNED.md': { title: 'Lições Aprendidas & Imunidade', icon: '🛡️' }
            };

            const governanceFiles = [];
            let totalGovBytes = 0;

            // 1. Adiciona contratos padrão que REALMENTE existem no disco
            for (const [filename, meta] of Object.entries(KNOWN_CONTRACTS)) {
                const fullP = path.join(projectDir, filename);
                if (fs.existsSync(fullP)) {
                    try {
                        const stat = fs.statSync(fullP);
                        totalGovBytes += stat.size;
                        governanceFiles.push({
                            name: filename,
                            title: meta.title,
                            icon: meta.icon,
                            sizeKb: (stat.size / 1024).toFixed(1),
                            mtime: stat.mtime,
                            path: `projects/${projectName}/${filename}`,
                            exists: true
                        });
                    } catch (e) { }
                }
            }

            // 2. Lê qualquer outro arquivo Markdown no diretório raiz do projeto (exceto pontes)
            const MD_BRIDGES = {
                'CLAUDE.md': { key: 'claude', title: 'Ponte Claude Code', icon: '🤖' },
                'GEMINI.md': { key: 'antigravity', title: 'Ponte Google Antigravity', icon: '🪐' },
                'AGENTS.md': { key: 'agents', title: 'Ponte Universal (AGENTS.md)', icon: '🌐' }
            };
            try {
                const rootEntries = fs.readdirSync(projectDir);
                for (const entry of rootEntries) {
                    if (entry.endsWith('.md') && !KNOWN_CONTRACTS[entry]) {
                        const fullP = path.join(projectDir, entry);
                        const bridgeMeta = MD_BRIDGES[entry];
                        try {
                            const stat = fs.statSync(fullP);
                            totalGovBytes += stat.size;
                            governanceFiles.push({
                                name: entry,
                                title: bridgeMeta ? bridgeMeta.title : entry.replace(/\.md$/i, ''),
                                icon: bridgeMeta ? bridgeMeta.icon : '📋',
                                sizeKb: (stat.size / 1024).toFixed(1),
                                mtime: stat.mtime,
                                path: `projects/${projectName}/${entry}`,
                                exists: true,
                                isBridge: Boolean(bridgeMeta),
                                bridgeKey: bridgeMeta ? bridgeMeta.key : null
                            });
                        } catch (e) { }
                    }
                }
            } catch (e) { }

            // 2b. Pontes de IA que não terminam em .md (dotfiles) ou ficam em subpasta (.github)
            const BRIDGE_FILES = [
                { key: 'cursor', rel: '.cursorrules', title: 'Ponte Cursor', icon: '⚡' },
                { key: 'windsurf', rel: '.windsurfrules', title: 'Ponte Windsurf', icon: '🏄' },
                { key: 'cline', rel: '.clinerules', title: 'Ponte Cline / Roo Code', icon: '🦾' },
                { key: 'copilot', rel: '.github/copilot-instructions.md', title: 'Ponte GitHub Copilot', icon: '🐙' }
            ];
            for (const b of BRIDGE_FILES) {
                const fullP = path.join(projectDir, b.rel);
                if (fs.existsSync(fullP)) {
                    try {
                        const stat = fs.statSync(fullP);
                        totalGovBytes += stat.size;
                        governanceFiles.push({
                            name: b.rel,
                            title: b.title,
                            icon: b.icon,
                            sizeKb: (stat.size / 1024).toFixed(1),
                            mtime: stat.mtime,
                            path: `projects/${projectName}/${b.rel}`,
                            exists: true,
                            isBridge: true,
                            bridgeKey: b.key
                        });
                    } catch (e) { }
                }
            }

            // 3. Identifica contratos recomendados que AINDA NÃO EXISTEM
            const missingContracts = [];
            for (const [filename, meta] of Object.entries(KNOWN_CONTRACTS)) {
                const fullP = path.join(projectDir, filename);
                if (!fs.existsSync(fullP)) {
                    missingContracts.push({
                        name: filename,
                        title: meta.title,
                        icon: meta.icon,
                        path: `projects/${projectName}/${filename}`,
                        exists: false
                    });
                }
            }

            // Decisões
            const decisionsDir = path.join(projectDir, 'DECISIONS');
            const decisions = [];
            if (fs.existsSync(decisionsDir)) {
                try {
                    const decFiles = fs.readdirSync(decisionsDir);
                    for (const df of decFiles) {
                        if (df.endsWith('.md')) {
                            const p = path.join(decisionsDir, df);
                            const stat = fs.statSync(p);
                            decisions.push({ name: df, size: stat.size, mtime: stat.mtime });
                        }
                    }
                } catch (e) { }
            }

            // Memória / Sessões
            const memoryDir = path.join(projectDir, 'MEMORY', 'sessions');
            const sessions = [];
            if (fs.existsSync(memoryDir)) {
                try {
                    const sessFiles = fs.readdirSync(memoryDir);
                    for (const sf of sessFiles) {
                        if (sf.endsWith('.md')) {
                            const p = path.join(memoryDir, sf);
                            const stat = fs.statSync(p);
                            sessions.push({ name: sf, size: stat.size, mtime: stat.mtime });
                        }
                    }
                } catch (e) { }
            }

            // Arquivos arquivados
            const archiveDir = path.join(projectDir, 'MEMORY', '.archive');
            let archivedCount = 0;
            if (fs.existsSync(archiveDir)) {
                try {
                    archivedCount = fs.readdirSync(archiveDir).length;
                } catch (e) { }
            }

            // Soma tamanho das decisões e sessões ao total de governança
            decisions.forEach(d => totalGovBytes += d.size);
            sessions.forEach(s => totalGovBytes += s.size);

            // Contagem rápida de arquivos do projeto real (inclui pontes de IA como .github e .cursorrules)
            let totalProjectFiles = 0;
            const ALLOWED_DOT_ENTRIES = new Set(['.github', '.cursorrules', '.windsurfrules', '.clinerules']);
            try {
                const countFiles = (dir, depth = 0) => {
                    if (depth > 4) return;
                    const items = fs.readdirSync(dir, { withFileTypes: true });
                    for (const item of items) {
                        if (item.name.startsWith('.') && !ALLOWED_DOT_ENTRIES.has(item.name)) continue;
                        const itemFull = path.join(dir, item.name);
                        if (item.isDirectory()) {
                            if (shouldIgnoreDirectory(itemFull, { rootDir: ROOT_DIR, projectRoot: projectDir, ignoreBackups: true })) continue;
                            countFiles(itemFull, depth + 1);
                        } else if (!shouldIgnoreFile(itemFull, { rootDir: ROOT_DIR, projectRoot: projectDir })) {
                            totalProjectFiles++;
                        }
                    }
                };
                countFiles(projectDir);
            } catch (e) { }

            // Extração resiliente de metadados do PROJECT.md e contratos de governança
            const stripTags = (v) => String(v || '').replace(/<\/?(?:strong|b|em|i|code|span|mark|u)\b[^>]*>/gi, '');
            const cleanMeta = (v) => stripTags(v)
                .replace(/\*\*(.+?)\*\*/g, '$1')
                .replace(/__(.+?)__/g, '$1')
                .replace(/`([^`]+)`/g, '$1')
                .replace(/^[\s\-–—:|]+|[\s\-–—:|]+$/g, '')
                .trim();
            const isValidMeta = (v) => {
                const c = cleanMeta(v);
                return Boolean(c && c.length <= 140 && !/^(n[ãa]o\s+(especificad[oa]|definid[oa]|informad[oa])|a\s+definir|tbd|livre|none|null|-|\?+)$/i.test(c));
            };

            let stack = 'Não especificada';
            let status = 'Ativo';
            let description = 'Projeto no AI Second Brain';

            const stackPatterns = [
                /^\s*[-*+]\s+\*\*(?:Stack[^*:]*|Tech\s*Stack|Tecnologias?\s*Principa(?:l|is)|Linguagem\s*(?:\/\s*Framework)?)\*\*\s*:\s*([^\r\n]+)/im,
                /^\s*\*\*(?:Stack[^*:]*|Tech\s*Stack|Tecnologias?\s*Principa(?:l|is)|Linguagem\s*(?:\/\s*Framework)?)\*\*\s*:\s*([^\r\n]+)/im,
                /^\s*(?:Stack(?:\s+Tecnol[óo]gica|\s+Principal|\s+Inicial|\s+Oficial)?|Tech\s+Stack)\s*:\s*([^\r\n]+)/im,
                /\|\s*\*?\*?(?:Stack[^|*:]*|Tech\s*Stack|Linguagem\s*(?:\/\s*Framework)?)\*?\*?\s*\|\s*([^|\r\n]+)\|/i,
                /(?:desenvolvid[oa]|implementad[oa]|constru[íi]d[oa]|arquitetad[oa]|basead[oa])\s+(?:em|com|sobre)\s+([A-Za-z0-9_#\+\.\/\s\-]+?)(?:\.\s|\.\r?\n|,|\s+utilizando|\s+usando|\s+sobre|\s+com\s+banco|\s+seguindo|\s+e\s+expondo|\r?\n|$)/i,
                /stack(?:\s+selecionada)?\s*(?::|\()\s*([^\r\n)]+)/i
            ];
            for (const rawSrc of [projectMd, archMd, currentStateMd]) {
                const src = stripTags(rawSrc);
                if (!src) continue;
                let found = false;
                for (const re of stackPatterns) {
                    const m = src.match(re);
                    if (m && isValidMeta(m[1])) {
                        stack = cleanMeta(m[1]).replace(/\s+com\s+/gi, ' / ');
                        found = true;
                        break;
                    }
                }
                if (found) break;
            }

            // Status (bullet, tabela, cabeçalho na mesma linha ou linha seguinte, tanto em PROJECT.md quanto em CURRENT_STATE.md)
            const statusPatterns = [
                /^\s*[-*+]\s+\*\*Status(?:\s+Operacional|\s+Atual|\s+Inicial)?\*\*\s*:\s*([^\r\n]+)/im,
                /^\s*\*\*Status(?:\s+Operacional|\s+Atual|\s+Inicial)?\*\*\s*:\s*([^\r\n]+)/im,
                /\|\s*\*?\*?Status(?:\s+Atual)?\*?\*?\s*\|\s*([^|\r\n]+)\|/i,
                /^#{1,6}\s+Status(?:\s+Atual|\s+Inicial|\s+do\s+Projeto)?\s*:\s*([^\r\n]+)/im,
                /^#{1,6}\s+Status(?:\s+Atual|\s+Inicial|\s+do\s+Projeto)?\s*\r?\n+\s*(?:[-*+]\s+)?([^\r\n#<|]+)/im
            ];
            for (const src of [projectMd, currentStateMd]) {
                if (!src) continue;
                let found = false;
                for (const re of statusPatterns) {
                    const m = src.match(re);
                    if (m && isValidMeta(m[1])) {
                        status = cleanMeta(m[1]);
                        found = true;
                        break;
                    }
                }
                if (found) break;
            }

            // Descrição / Visão Geral (qualquer título semântico ou primeiro parágrafo descritivo)
            const extractFirstPara = (txt) => {
                const lines = String(txt || '').split(/\r?\n/);
                const buf = [];
                let inFence = false;
                for (const raw of lines) {
                    const l = raw.trim();
                    if (/^(```|~~~)/.test(l)) { inFence = !inFence; continue; }
                    if (inFence) continue;
                    if (!l) { if (buf.length) break; continue; }
                    if (/^#{1,6}\s/.test(l) || /^\|\s*\d+\./.test(l) || /^>/.test(l) || /^\|/.test(l) || /^---+$/.test(l)) {
                        if (buf.length) break;
                        continue;
                    }
                    if (/^[-*+]\s+\*\*[^*]+\*\*\s*:/.test(l) || /^[-*+]\s+\[[ xX]\]/.test(l)) {
                        if (buf.length) break;
                        continue;
                    }
                    if (/^[-*+]\s+/.test(l) && buf.length) break;
                    buf.push(l.replace(/^[-*+]\s+/, ''));
                    if (buf.join(' ').length > 340) break;
                }
                return buf.join(' ').trim();
            };
            const overviewHeadingRe = /^(#{1,6}|\|)\s*(?:\d+[\.\)]\s*)?(?:Vis[ãa]o\s+Geral(?:\s+Executiva|\s+do\s+Projeto|\s+do\s+Produto)?|Objetivo(?:s)?(?:\s+do\s+Projeto|\s+Geral)?|Resumo\s+Executivo|Sobre\s+o\s+Projeto|Descri[çc][ãa]o(?:\s+Geral|\s+do\s+Projeto)?|Contexto(?:\s+e\s+Objetivo)?|Overview|Executive\s+Summary|Project\s+Vision)\b[^\r\n]*$/im;
            const ohMatch = overviewHeadingRe.exec(projectMd);
            const extractedOverview = (ohMatch ? extractFirstPara(projectMd.slice(ohMatch.index + ohMatch[0].length)) : '') || extractFirstPara(projectMd);
            if (extractedOverview) description = extractedOverview;

            const customBridgePrefix = (parsedUrl.searchParams.get('bridgePrefix') || '').trim();
            const btForDetails = require('./scripts/bridge-templates');
            const bridgeHealth = btForDetails.inspectProjectBridges({
                projectDir,
                projectName,
                rootDir: ROOT_DIR,
                pathPrefix: customBridgePrefix || undefined
            });
            for (const gf of governanceFiles) {
                if (gf.isBridge && gf.bridgeKey && bridgeHealth.bridges[gf.bridgeKey]) {
                    const bh = bridgeHealth.bridges[gf.bridgeKey];
                    gf.bridgeStatus = bh.status;
                    gf.hasCustomTail = Boolean(bh.hasCustomTail);
                    gf.hasManualEdits = Boolean(bh.hasManualEdits);
                }
            }

            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({
                name: projectName,
                isJunction,
                realPath,
                stack,
                status,
                description,
                totalProjectFiles,
                memorySizeKb: (totalGovBytes / 1024).toFixed(1),
                decisionsCount: decisions.length,
                sessionsCount: sessions.length,
                archivedCount,
                hasProjectMd,
                hasCurrentState,
                hasArchitecture,
                governanceFiles,
                bridgeHealth,
                missingContracts,
                decisions,
                sessions,
                projectMd,
                currentStateMd,
                archMd
            }));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: err.message }));
        }
        return;
    }

    // API: Limpar / Arquivar Memória de Sessões do Projeto
    if (pathname.startsWith('/api/projects/') && pathname.endsWith('/clear-memory') && req.method === 'POST') {
        try {
            const parts = pathname.split('/');
            const projectName = decodeURIComponent(parts[3] || '');
            const projectDir = path.join(ROOT_DIR, 'projects', projectName);

            if (!fs.existsSync(projectDir)) {
                res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ error: `Projeto '${projectName}' não encontrado.` }));
                return;
            }

            const sessionsDir = path.join(projectDir, 'MEMORY', 'sessions');
            const archiveBase = path.join(projectDir, 'MEMORY', '.archive');
            const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
            const archiveDest = path.join(archiveBase, `sessions_${timestamp}`);

            let movedCount = 0;
            if (fs.existsSync(sessionsDir)) {
                fs.mkdirSync(archiveDest, { recursive: true });
                const files = fs.readdirSync(sessionsDir);
                for (const f of files) {
                    if (f.endsWith('.md')) {
                        fs.renameSync(path.join(sessionsDir, f), path.join(archiveDest, f));
                        movedCount++;
                    }
                }
            }

            // Anota a limpeza no CURRENT_STATE.md sem perder dados críticos
            const currentStateMdPath = path.join(projectDir, 'CURRENT_STATE.md');
            if (fs.existsSync(currentStateMdPath)) {
                let currentContent = fs.readFileSync(currentStateMdPath, 'utf-8');
                const logEntry = `\n\n> 🧹 *Memória de sessões arquivada em ${new Date().toLocaleString('pt-BR')} (${movedCount} sessões movidas para .archive/)*\n`;
                currentContent += logEntry;
                fs.writeFileSync(currentStateMdPath, currentContent, 'utf-8');
            }

            // Atualiza snapshot
            delete require.cache[require.resolve('./scripts/scan-vault')];
            const { scanVault } = require('./scripts/scan-vault');
            const vault = scanVault(ROOT_DIR);
            updateSnapshotIfConfigured(vault);

            broadcastEvent('vault-updated', { project: projectName, type: 'clear-memory', time: Date.now() });

            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({
                success: true,
                movedCount,
                archivePath: archiveDest,
                message: `${movedCount} sessões arquivadas com segurança.`
            }));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: err.message }));
        }
        return;
    }

    // API: Gerar Dossiê de Backup do Projeto
    if (pathname.startsWith('/api/projects/') && pathname.endsWith('/backup') && req.method === 'POST') {
        try {
            const parts = pathname.split('/');
            const projectName = decodeURIComponent(parts[3] || '');
            const projectDir = path.join(ROOT_DIR, 'projects', projectName);

            if (!fs.existsSync(projectDir)) {
                res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ error: `Projeto '${projectName}' não encontrado.` }));
                return;
            }

            const backupData = {
                project: projectName,
                timestamp: new Date().toISOString(),
                exportedAt: new Date().toLocaleString('pt-BR'),
                files: {}
            };

            const collectFiles = (dir, relBase = '') => {
                if (!fs.existsSync(dir)) return;
                const items = fs.readdirSync(dir, { withFileTypes: true });
                for (const item of items) {
                    const full = path.join(dir, item.name);
                    const rel = relBase ? `${relBase}/${item.name}` : item.name;
                    if (item.isDirectory()) {
                        if (item.name.startsWith('.') && item.name.toLowerCase() !== '.github') continue;
                        if (!shouldIgnoreDirectory(full, { rootDir: ROOT_DIR, projectRoot: projectDir, ignoreBackups: true })) {
                            collectFiles(full, rel);
                        }
                    } else if ((item.name.endsWith('.md') || item.name.endsWith('.json')) && !shouldIgnoreFile(full, { rootDir: ROOT_DIR, projectRoot: projectDir })) {
                        try {
                            backupData.files[rel] = fs.readFileSync(full, 'utf-8');
                        } catch (e) { }
                    }
                }
            };

            collectFiles(projectDir);

            // Gera também uma versão consolidada em Markdown do dossiê completo
            let consolidatedMarkdown = `# DOSSIÊ DE GOVERNANÇA: ${projectName.toUpperCase()}\n`;
            consolidatedMarkdown += `> Exportado automaticamente pelo AI Second Brain em ${backupData.exportedAt}\n\n`;

            for (const [filename, content] of Object.entries(backupData.files)) {
                consolidatedMarkdown += `\n---\n## 📄 Arquivo: \`${filename}\`\n\n${content}\n`;
            }

            backupData.consolidatedMarkdown = consolidatedMarkdown;

            // Salva fisicamente os arquivos na pasta BACKUPS do projeto
            const backupsDir = path.join(projectDir, 'BACKUPS');
            fs.mkdirSync(backupsDir, { recursive: true });

            const mdFilename = `dossie_governanca_${projectName}.md`;
            const mdPath = path.join(backupsDir, mdFilename);
            fs.writeFileSync(mdPath, consolidatedMarkdown, 'utf-8');

            const jsonFilename = `backup_governanca_${projectName}.json`;
            const jsonPath = path.join(backupsDir, jsonFilename);

            backupData.localFiles = {
                backupsDir: path.normalize(backupsDir),
                markdown: {
                    filename: mdFilename,
                    path: path.normalize(mdPath),
                    size: Buffer.byteLength(consolidatedMarkdown, 'utf-8')
                },
                json: {
                    filename: jsonFilename,
                    path: path.normalize(jsonPath)
                }
            };

            // Grava o JSON incluindo os metadados do backup e caminhos locais
            const jsonContent = JSON.stringify(backupData, null, 2);
            fs.writeFileSync(jsonPath, jsonContent, 'utf-8');
            backupData.localFiles.json.size = Buffer.byteLength(jsonContent, 'utf-8');

            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify(backupData));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: err.message }));
        }
        return;
    }

    // API: Desvincular ou Excluir Projeto do Segundo Cérebro
    if (pathname.startsWith('/api/projects/') && pathname.endsWith('/unlink') && req.method === 'POST') {
        try {
            const parts = pathname.split('/');
            const projectName = decodeURIComponent(parts[3] || '');
            const projectDir = path.join(ROOT_DIR, 'projects', projectName);

            if (!fs.existsSync(projectDir)) {
                res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ error: `Projeto '${projectName}' não encontrado.` }));
                return;
            }

            let wasJunction = false;
            try {
                const lstat = fs.lstatSync(projectDir);
                if (lstat.isSymbolicLink()) {
                    wasJunction = true;
                    // No Windows, fs.unlinkSync remove a junção NTFS SEM remover o diretório original!
                    fs.unlinkSync(projectDir);
                } else {
                    // Projeto local (greenfield): move para pasta de lixeira de segurança
                    const trashDir = path.join(ROOT_DIR, 'projects', '.trash');
                    fs.mkdirSync(trashDir, { recursive: true });
                    const trashDest = path.join(trashDir, `${projectName}_${Date.now()}`);
                    fs.renameSync(projectDir, trashDest);
                }
            } catch (unlinkErr) {
                // Fallback para rmdir se unlink falhar na junção
                try {
                    fs.rmdirSync(projectDir);
                } catch (rmErr) {
                    throw new Error(`Falha ao desvincular projeto: ${unlinkErr.message}`);
                }
            }

            // Atualiza snapshot
            delete require.cache[require.resolve('./scripts/scan-vault')];
            const { scanVault } = require('./scripts/scan-vault');
            const vault = scanVault(ROOT_DIR);
            updateSnapshotIfConfigured(vault);

            broadcastEvent('vault-updated', { project: projectName, type: 'unlink-project', time: Date.now() });

            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({
                success: true,
                wasJunction,
                message: wasJunction
                    ? `Vínculo com '${projectName}' desfeito com sucesso! Seus arquivos originais foram mantidos intactos.`
                    : `Projeto '${projectName}' desvinculado e arquivado com sucesso.`
            }));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: err.message }));
        }
        return;
    }

    // API: Dynamic Vault Scan
    if (pathname === '/api/vault') {
        try {
            if (!cachedVaultJson) {
                try {
                    projectLinker.autoAdoptUnlinkedProjects(ROOT_DIR);
                } catch (_) {}
                delete require.cache[require.resolve('./scripts/scan-vault')];
                const { scanVault } = require('./scripts/scan-vault');
                const vault = scanVault(ROOT_DIR);
                cachedVaultJson = JSON.stringify(vault);
            }
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(cachedVaultJson);
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: err.message }));
        }
        return;
    }

    // API: Project Statuses Configuration (Fonte Única da Verdade)
    if (pathname === '/api/config/project-statuses') {
        const statusesPath = path.join(ROOT_DIR, 'config', 'project-statuses.json');
        if (req.method === 'GET') {
            try {
                if (fs.existsSync(statusesPath)) {
                    const data = fs.readFileSync(statusesPath, 'utf-8');
                    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
                    res.end(data);
                } else {
                    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
                    res.end(JSON.stringify([]));
                }
            } catch (err) {
                res.writeHead(500, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ error: err.message }));
            }
            return;
        }

        if (req.method === 'POST') {
            try {
                const body = await readJsonBody(req);
                if (!Array.isArray(body)) {
                    res.writeHead(400, { 'Content-Type': 'application/json' });
                    res.end(JSON.stringify({ error: 'Payload deve ser uma lista de status.' }));
                    return;
                }
                fs.mkdirSync(path.dirname(statusesPath), { recursive: true });
                fs.writeFileSync(statusesPath, JSON.stringify(body, null, 2), 'utf-8');

                // Atualiza snapshot do Vault
                delete require.cache[require.resolve('./scripts/scan-vault')];
                const { scanVault } = require('./scripts/scan-vault');
                const vault = scanVault(ROOT_DIR);
                updateSnapshotIfConfigured(vault);

                broadcastEvent('vault-updated', { type: 'statuses-updated', time: Date.now() });

                res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ success: true, message: 'Status atualizados com sucesso.' }));
            } catch (err) {
                res.writeHead(500, { 'Content-Type': 'application/json' });
                res.end(JSON.stringify({ error: err.message }));
            }
            return;
        }
    }

    // API: Live Server-Sent Events (SSE)
    if (pathname === '/api/events') {
        res.writeHead(200, {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache',
            'Connection': 'keep-alive'
        });
        res.write('retry: 5000\n\n');
        sseClients.add(res);

        req.on('close', () => {
            sseClients.delete(res);
        });
        return;
    }

    // API: Fetch single raw file content
    if (pathname === '/api/file' && req.method === 'GET') {
        const filePathParam = parsedUrl.searchParams.get('path');
        if (!filePathParam) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'Missing path parameter' }));
            return;
        }

        const safePath = path.resolve(ROOT_DIR, filePathParam);
        if (!isAllowedVaultFileApiTarget(safePath, ROOT_DIR)) {
            res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: 'Access denied' }));
            return;
        }

        if (fs.existsSync(safePath)) {
            const content = fs.readFileSync(safePath, 'utf-8');
            res.writeHead(200, { 'Content-Type': 'text/markdown; charset=utf-8' });
            res.end(content);
        } else {
            res.writeHead(404, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: 'File not found' }));
        }
        return;
    }

    // API: Salvar conteúdo de arquivo Markdown diretamente no disco
    // API: Gerar ou remover pontes de IA padronizadas (mesmo corpo para todas as ferramentas)
    const bridgesMatch = pathname.match(/^\/api\/projects\/([^/]+)\/bridges$/);
    if (bridgesMatch && (req.method === 'POST' || req.method === 'DELETE')) {
        try {
            const projectName = decodeURIComponent(bridgesMatch[1]);
            if (!/^[a-zA-Z0-9_\-]+$/.test(projectName)) {
                res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ error: 'Nome de projeto inválido.' }));
                return;
            }
            const projectDir = path.join(ROOT_DIR, 'projects', projectName);
            if (!fs.existsSync(projectDir)) {
                res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ error: 'Projeto não encontrado.' }));
                return;
            }
            const body = await readJsonBody(req);
            const bt = require('./scripts/bridge-templates');
            const isDelete = req.method === 'DELETE' || body.action === 'delete';
            const isUpdateActive = !isDelete && body.action === 'update-active';

            let result;
            if (isUpdateActive) {
                result = bt.updateActiveBridges({
                    projectDir,
                    projectName,
                    rootDir: ROOT_DIR,
                    pathPrefix: body.pathPrefix,
                    preserveCustomTail: body.preserveCustomTail !== false,
                    onlyOutdatedOrBroken: body.onlyOutdatedOrBroken !== false
                });
            } else {
                const engine = (body.engine || 'universal').toString();
                const tools = engine === 'universal' ? bt.ALL_KEYS : [engine];
                if (!tools.every(k => bt.BRIDGES[k])) {
                    res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                    res.end(JSON.stringify({ error: 'Ferramenta de IA desconhecida.' }));
                    return;
                }
                result = isDelete
                    ? bt.deleteBridges({ projectDir, tools })
                    : bt.writeBridges({
                        projectDir,
                        projectName,
                        rootDir: ROOT_DIR,
                        tools,
                        pathPrefix: body.pathPrefix,
                        overwrite: body.overwrite !== false,
                        preserveCustomTail: body.preserveCustomTail !== false
                    });
            }

            const bridgeHealth = bt.inspectProjectBridges({
                projectDir,
                projectName,
                rootDir: ROOT_DIR,
                pathPrefix: body.pathPrefix
            });

            delete require.cache[require.resolve('./scripts/scan-vault')];
            const { scanVault } = require('./scripts/scan-vault');
            updateSnapshotIfConfigured(scanVault(ROOT_DIR));
            broadcastEvent('vault-updated', { project: projectName, type: isDelete ? 'bridges-deleted' : 'bridges-generated', time: Date.now() });
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: true, ...result, bridgeHealth }));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: err.message }));
        }
        return;
    }

    if ((pathname === '/api/file' || pathname === '/api/file/save') && req.method === 'POST') {
        try {
            const body = await readJsonBody(req);
            const relPath = (body.path || '').trim();
            const content = body.content !== undefined ? body.content : '';

            if (!relPath) {
                res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ error: 'Caminho do arquivo é obrigatório.' }));
                return;
            }

            const safePath = path.resolve(ROOT_DIR, relPath);
            if (!isAllowedVaultFileApiTarget(safePath, ROOT_DIR)) {
                res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ error: 'Acesso negado: caminho protegido ou fora do Segundo Cérebro.' }));
                return;
            }

            // Garante que o diretório pai existe
            fs.mkdirSync(path.dirname(safePath), { recursive: true });
            fs.writeFileSync(safePath, content, 'utf-8');

            // Atualiza snapshot do Vault
            delete require.cache[require.resolve('./scripts/scan-vault')];
            const { scanVault } = require('./scripts/scan-vault');
            const vault = scanVault(ROOT_DIR);
            updateSnapshotIfConfigured(vault);

            broadcastEvent('vault-updated', { file: relPath, type: 'file-saved', time: Date.now() });

            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({
                success: true,
                path: relPath,
                message: 'Arquivo salvo com sucesso no disco!',
                size: Buffer.byteLength(content, 'utf-8'),
                mtime: Date.now()
            }));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: err.message }));
        }
        return;
    }

    // API: Selecionar e Gravar Motor de IA em brain.config.json no disco
    if (pathname === '/api/engine/select' && req.method === 'POST') {
        try {
            const body = await readJsonBody(req);
            const engineKey = (body.engineKey || 'universal').trim();
            const engine = body.engine || {};

            const configPath = path.join(ROOT_DIR, 'brain.config.json');
            let existing = {};
            try {
                if (fs.existsSync(configPath)) {
                    existing = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
                }
            } catch (_) {}

            const configData = {
                ...existing,
                activeEngine: engineKey,
                engineName: engine.name || engineKey.toUpperCase(),
                label: engine.label || engineKey,
                icon: engine.icon || '🌐',
                bridgeFile: engine.bridgeFile || 'UNIVERSAL',
                updatedAt: existing.activeEngine === engineKey && existing.updatedAt ? existing.updatedAt : new Date().toISOString()
            };

            if (existing.activeEngine !== engineKey) {
                fs.writeFileSync(configPath, JSON.stringify(configData, null, 2), 'utf-8');
                broadcastEvent('engine-changed', configData);
            }

            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: true, config: configData }));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: err.message }));
        }
        return;
    }

    // API: Obter Motor de IA Atual gravado no disco (e idioma do sistema/config)
    if (pathname === '/api/engine/current' && req.method === 'GET') {
        try {
            const configPath = path.join(ROOT_DIR, 'brain.config.json');
            let parsed = { activeEngine: 'antigravity' };
            if (fs.existsSync(configPath)) {
                try {
                    parsed = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
                } catch (_) {}
            }
            parsed.resolvedLanguage = i18nCli.getLang();
            parsed.systemLanguage = i18nCli.detectSystemLang();
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify(parsed));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: err.message }));
        }
        return;
    }

    // API: Obter ou Alterar Idioma (Sincronização Cockpit ⇄ CLI via brain.config.json)
    if (pathname === '/api/config/language') {
        if (req.method === 'GET') {
            let explicitLanguage = null;
            try {
                const cfgPath = path.join(ROOT_DIR, 'brain.config.json');
                if (fs.existsSync(cfgPath)) {
                    const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf-8'));
                    if (cfg && (cfg.language === 'en' || cfg.language === 'pt')) {
                        explicitLanguage = cfg.language;
                    }
                }
            } catch (_) {}
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({
                language: i18nCli.getLang(),
                explicitLanguage,
                systemLanguage: i18nCli.detectSystemLang()
            }));
            return;
        }
        if (req.method === 'POST') {
            try {
                const body = await readJsonBody(req);
                const lang = (body.language || 'pt').toLowerCase().trim();
                const updated = i18nCli.setLang(lang === 'en' ? 'en' : (lang === 'auto' ? 'auto' : 'pt'));
                const resolved = i18nCli.getLang();

                // Troca determinística dos 58 documentos de fábrica a partir de .locales/
                let swapResult = { targetLang: resolved, swappedCount: 0, customCachedCount: 0, customizedCount: 0, customizedFiles: [] };
                try {
                    suppressWatcherUntil = Date.now() + 1200;
                    swapResult = localeDocsManager.inspectAndSwapLanguage(ROOT_DIR, resolved);
                    if (swapResult.swappedCount > 0 || swapResult.customCachedCount > 0) {
                        cachedVaultJson = null;
                        broadcastEvent('vault-updated', { reason: 'language-swap', language: resolved, time: Date.now() });
                    }
                } catch (swapErr) {
                    console.warn('⚠️ [locales] Falha ao inspecionar/trocar documentos de idioma:', swapErr.message);
                }

                const payload = JSON.stringify({
                    success: true,
                    language: resolved,
                    config: updated,
                    swapResult,
                    aiStatus: typeof aiGateway.getStatus === 'function' ? aiGateway.getStatus() : { isConfigured: false }
                });
                broadcastEvent('language-changed', { language: resolved, config: updated, swapResult });
                res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(payload);
            } catch (err) {
                if (!res.headersSent) {
                    res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
                    res.end(JSON.stringify({ error: err.message }));
                } else {
                    res.end();
                }
            }
            return;
        }
    }

    // API: Resolver arquivos customizados na troca de idioma (manter, traduzir via IA, ou restaurar fábrica)
    if (pathname === '/api/locales/resolve-custom' && req.method === 'POST') {
        try {
            const body = await readJsonBody(req);
            const { targetLang, action, files } = body;
            if (!targetLang || !action) {
                res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ error: 'targetLang e action são obrigatórios.' }));
                return;
            }

            suppressWatcherUntil = Date.now() + 2000;
            const result = await localeDocsManager.resolveCustomizedFiles(ROOT_DIR, {
                targetLang,
                action,
                files,
                aiGateway,
                onProgress: (p) => broadcastEvent('locale-translate-progress', p)
            });

            cachedVaultJson = null;
            broadcastEvent('vault-updated', { reason: 'custom-resolved', action, targetLang, time: Date.now() });

            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: true, result }));
        } catch (err) {
            console.error('❌ [locales] Erro ao resolver arquivos customizados:', err.message);
            res.writeHead(err.statusCode || 500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({
                error: err.message,
                code: err.code || 'LOCALE_RESOLVE_ERROR',
                aiConfigured: !err.code || err.code !== 'AI_NOT_CONFIGURED'
            }));
        }
        return;
    }

    // API: Abrir Pasta no Explorador de Arquivos do Sistema Operacional (Windows Explorer / Finder)
    if (pathname === '/api/system/open-folder' && req.method === 'POST') {
        try {
            const body = await readJsonBody(req);
            const check = resolveContainedSystemTarget(body.path, ROOT_DIR);
            if (!check.ok) {
                res.writeHead(check.status, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ error: check.error }));
                return;
            }

            const { realPath, stat } = check;
            if (process.env.BRAIN_SYSTEM_DRY_RUN !== '1') {
                if (process.platform === 'win32') {
                    console.log(`📂 [System] Abrindo pasta/seleção no Windows Explorer: ${realPath}`);
                    if (stat.isDirectory()) {
                        execFile('explorer.exe', [realPath], () => {});
                    } else {
                        execFile('explorer.exe', [`/select,${realPath}`], () => {});
                    }
                } else if (process.platform === 'darwin') {
                    if (stat.isDirectory()) {
                        execFile('open', [realPath], () => {});
                    } else {
                        execFile('open', ['-R', realPath], () => {});
                    }
                } else {
                    const dirToOpen = stat.isDirectory() ? realPath : path.dirname(realPath);
                    execFile('xdg-open', [dirToOpen], () => {});
                }
            }

            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: true, path: realPath }));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: err.message }));
        }
        return;
    }

    // API: Abrir Arquivo no Sistema Operacional (Restrito a documentos do Cofre / Projetos Vinculados)
    if (pathname === '/api/system/open-file' && req.method === 'POST') {
        try {
            const body = await readJsonBody(req);
            const check = resolveContainedSystemTarget(body.path, ROOT_DIR);
            if (!check.ok) {
                res.writeHead(check.status, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ error: check.error }));
                return;
            }

            const { realPath, stat } = check;
            if (!stat.isFile()) {
                res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ error: 'O caminho informado não é um arquivo.' }));
                return;
            }

            const ext = path.extname(realPath).toLowerCase();
            if (!SAFE_OPEN_FILE_EXTENSIONS.has(ext) || secretSanitizer.isSensitiveFilePath(realPath)) {
                res.writeHead(403, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({
                    error: `Abertura bloqueada por segurança: apenas documentos (${Array.from(SAFE_OPEN_FILE_EXTENSIONS).join(', ')}) não sensíveis do cofre podem ser abertos.`
                }));
                return;
            }

            if (process.env.BRAIN_SYSTEM_DRY_RUN !== '1') {
                if (process.platform === 'win32') {
                    execFile(
                        'powershell.exe',
                        ['-NoProfile', '-NonInteractive', '-Command', 'Invoke-Item -LiteralPath $args[0]', realPath],
                        () => {}
                    );
                } else if (process.platform === 'darwin') {
                    execFile('open', [realPath], () => {});
                } else {
                    execFile('xdg-open', [realPath], () => {});
                }
            }

            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: true, path: realPath }));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: err.message }));
        }
        return;
    }

    // API: Abrir Projeto na IDE Externa (VS Code / Cursor)
    if (pathname === '/api/system/open-ide' && req.method === 'POST') {
        try {
            const body = await readJsonBody(req);
            let targetPath = (body.path || '').trim();
            if (!targetPath && body.projectName) {
                const safeProjectName = String(body.projectName).replace(/[\\/:*?"<>|\0]/g, '').trim();
                targetPath = path.join(ROOT_DIR, 'projects', safeProjectName);
            }
            const preferredIde = (body.ide || 'code').toLowerCase(); // 'code', 'cursor', 'explorer'

            const check = resolveContainedSystemTarget(targetPath, ROOT_DIR);
            if (!check.ok) {
                res.writeHead(check.status, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ error: check.error }));
                return;
            }

            const { realPath, stat } = check;
            if (!stat.isDirectory()) {
                res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ error: 'O caminho do projeto deve ser um diretório válido.' }));
                return;
            }

            if (preferredIde === 'explorer' || preferredIde === 'pasta') {
                if (process.env.BRAIN_SYSTEM_DRY_RUN !== '1') {
                    if (process.platform === 'win32') {
                        execFile('explorer.exe', [realPath], () => {});
                    } else if (process.platform === 'darwin') {
                        execFile('open', [realPath], () => {});
                    } else {
                        execFile('xdg-open', [realPath], () => {});
                    }
                }
                res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ success: true, path: realPath, ide: 'explorer' }));
                return;
            }

            const ideCommandMap = {
                'cursor': 'cursor',
                'code': 'code',
                'vscode': 'code',
                'antigravity': 'agy',
                'windsurf': 'windsurf',
                'idea': 'idea',
                'jetbrains': 'idea',
                'pycharm': 'pycharm',
                'webstorm': 'webstorm'
            };
            const ideCmd = ideCommandMap[preferredIde] || 'code';

            console.log(`💻 [System] Abrindo projeto na IDE (${ideCmd}): ${realPath}`);

            if (process.env.BRAIN_SYSTEM_DRY_RUN !== '1') {
                if (process.platform === 'win32') {
                    execFile('cmd.exe', ['/d', '/s', '/c', `${ideCmd}.cmd`, realPath], (err) => {
                        if (err) {
                            execFile('cmd.exe', ['/d', '/s', '/c', ideCmd, realPath], (errMain) => {
                                if (errMain) {
                                    console.warn(`⚠️ [System] Falha ao abrir com ${ideCmd}, tentando fallback para code/explorer:`, errMain.message);
                                    execFile('explorer.exe', [realPath], () => {});
                                }
                            });
                        }
                    });
                } else if (process.platform === 'darwin') {
                    execFile(ideCmd, [realPath], (err) => {
                        if (err) execFile('open', [realPath], () => {});
                    });
                } else {
                    execFile(ideCmd, [realPath], (err) => {
                        if (err) execFile('xdg-open', [realPath], () => {});
                    });
                }
            }

            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: true, path: realPath, ide: ideCmd }));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: err.message }));
        }
        return;
    }

    // API: System Version & Remote Update Check
    let _lastReleaseCheck = 0;
    let _cachedRemoteRelease = null;

    function isVersionNewer(remoteVer, localVer) {
        if (!remoteVer || !localVer) return false;
        const r = String(remoteVer).replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0);
        const l = String(localVer).replace(/^v/i, '').split('.').map(n => parseInt(n, 10) || 0);
        for (let i = 0; i < Math.max(r.length, l.length); i++) {
            const rPart = r[i] || 0;
            const lPart = l[i] || 0;
            if (rPart > lPart) return true;
            if (rPart < lPart) return false;
        }
        return false;
    }

    async function fetchLatestGitHubRelease() {
        const now = Date.now();
        // Cache em memória de 1 hora (3.600.000 ms) para zero lentidão
        if (_cachedRemoteRelease && (now - _lastReleaseCheck < 3600000)) {
            return _cachedRemoteRelease;
        }
        return new Promise((resolve) => {
            const https = require('https');
            const req = https.get('https://api.github.com/repos/alfredorcamara/ai-second-brain/releases/latest', {
                headers: {
                    'User-Agent': 'AI-Second-Brain-Cockpit',
                    'Accept': 'application/vnd.github.v3+json'
                },
                timeout: 3000
            }, (res) => {
                if (res.statusCode !== 200) {
                    res.resume();
                    return resolve(null);
                }
                let data = '';
                res.on('data', chunk => { data += chunk; });
                res.on('end', () => {
                    try {
                        const json = JSON.parse(data);
                        const tag = (json.tag_name || '').replace(/^v/i, '').trim();
                        _cachedRemoteRelease = {
                            tag,
                            name: json.name || json.tag_name,
                            url: json.html_url || 'https://github.com/alfredorcamara/ai-second-brain/releases',
                            body: json.body || '',
                            publishedAt: json.published_at
                        };
                        _lastReleaseCheck = now;
                        resolve(_cachedRemoteRelease);
                    } catch (_) {
                        resolve(null);
                    }
                });
            });
            req.on('timeout', () => { req.destroy(); resolve(null); });
            req.on('error', () => resolve(null));
        });
    }

    if (pathname === '/api/system/version' && req.method === 'GET') {
        try {
            let version = '0.0.0';
            let name = 'ai-second-brain';
            try {
                const pkg = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'package.json'), 'utf-8'));
                if (pkg.version) version = pkg.version;
                if (pkg.name) name = pkg.name;
            } catch (_) { }

            let updateAvailable = false;
            let behindCommits = 0;
            let statusText = 'Atualizado';
            let remoteVersion = null;
            let releaseUrl = 'https://github.com/alfredorcamara/ai-second-brain/releases';
            let releaseName = null;

            // 1. Checagem em tempo real via GitHub Releases API (com cache de 1h)
            try {
                const latestRelease = await fetchLatestGitHubRelease();
                if (latestRelease && latestRelease.tag) {
                    remoteVersion = latestRelease.tag;
                    releaseUrl = latestRelease.url;
                    releaseName = latestRelease.name;
                    if (isVersionNewer(latestRelease.tag, version)) {
                        updateAvailable = true;
                        statusText = `Nova versão v${latestRelease.tag} disponível no GitHub!`;
                    }
                }
            } catch (_) {}

            // 2. Complemento via Git local (se não detectou nova release, verifica se há commits remotos)
            if (!updateAvailable) {
                try {
                    if (fs.existsSync(path.join(ROOT_DIR, '.git'))) {
                        const gitStatus = await new Promise((resolve) => {
                            exec('git status -uno', { cwd: ROOT_DIR, encoding: 'utf-8', timeout: 2500 }, (err, stdout) => {
                                resolve(err ? '' : (stdout || ''));
                            });
                        });
                        if (/behind/i.test(gitStatus)) {
                            updateAvailable = true;
                            const match = gitStatus.match(/behind\s+.*by\s+(\d+)\s+commit/i);
                            behindCommits = match ? parseInt(match[1], 10) : 1;
                            statusText = `Há ${behindCommits} atualização(ões) no repositório remoto.`;
                        }
                    }
                } catch (_) { }
            }

            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({
                success: true,
                version,
                remoteVersion,
                releaseName,
                name,
                updateAvailable,
                behindCommits,
                statusText,
                changelogUrl: '/api/system/changelog',
                releaseUrl
            }));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: false, error: err.message }));
        }
        return;
    }

    // API: Changelog (O que há de novo)
    if (pathname === '/api/system/changelog' && req.method === 'GET') {
        try {
            const changelogPath = path.join(ROOT_DIR, 'CHANGELOG.md');
            let content = '';
            if (fs.existsSync(changelogPath)) {
                content = fs.readFileSync(changelogPath, 'utf-8');
            } else {
                content = '# Changelog\n\nArquivo de changelog não encontrado.';
            }

            let version = '0.0.0';
            try {
                const pkg = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'package.json'), 'utf-8'));
                if (pkg.version) version = pkg.version;
            } catch (_) { }

            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({
                success: true,
                content,
                version
            }));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: false, error: err.message }));
        }
        return;
    }

    // ============================================================
    // RESEARCH LAB — AI-Powered Knowledge Synthesis
    // ============================================================

    // Utilitário para carregar dinamicamente o AI Gateway com singleton de módulo
    function getAiGateway() {
        return aiGateway;
    }

    // API: Check AI Configuration Status (compatível com /status e /config)
    if ((pathname === '/api/ai/status' || pathname === '/api/ai/config') && req.method === 'GET') {
        try {
            const config = getAiGateway().getConfig();
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({
                success: true,
                ...config,
                // retrocompatibilidade com campos legados
                apiKeyPreview: config.apiKeyMasked
            }));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: false, error: err.message }));
        }
        return;
    }

    // API: Test AI Connection & Fetch Models (Live BYOK Ping)
    if (pathname === '/api/ai/test' && req.method === 'POST') {
        let reqLang = getRequestLang(req);
        let reqBody = {};
        try {
            reqBody = await readJsonBody(req);
            reqLang = getRequestLang(req, reqBody);
            const result = await getAiGateway().testConnection({
                provider: reqBody.provider,
                apiKey: reqBody.apiKey,
                baseUrl: reqBody.baseUrl,
                model: reqBody.model,
                lang: reqLang
            });
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify(result));
        } catch (err) {
            const formatted = formatAiErrorResponse(err, {
                lang: reqLang,
                stage: 'test-connection',
                provider: reqBody.provider,
                model: reqBody.model
            });
            res.writeHead(formatted.statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify(formatted.body));
        }
        return;
    }

    // API: Save AI Gateway Configuration to .env
    if (pathname === '/api/ai/save' && req.method === 'POST') {
        try {
            const body = await readJsonBody(req);
            const updated = getAiGateway().saveConfig({
                provider: body.provider,
                apiKey: body.apiKey,
                model: body.model,
                baseUrl: body.baseUrl,
                maxTokens: body.maxTokens,
                temperature: body.temperature,
                cacheHours: body.cacheHours,
                maxRetries: body.maxRetries
            });
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({
                success: true,
                message: 'Configuração de IA salva e ativada com sucesso.',
                config: updated
            }));
        } catch (err) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: false, error: err.message }));
        }
        return;
    }

    // ============================================================
    // IDE MCP INTEGRATION (VS Code Copilot, Visual Studio Pro, Claude, Cursor, Windsurf)
    // ============================================================
    if (pathname === '/api/ide/mcp/status' && req.method === 'GET') {
        try {
            const requestedProject = (parsedUrl.searchParams.get('project') || '').trim();
            const projects = brainMcp.listAvailableProjects();
            const activeProject = requestedProject && projects.includes(requestedProject)
                ? requestedProject
                : (projects[0] || '');

            const presets = bridgeTemplates.buildIdeMcpPresets({
                rootDir: ROOT_DIR,
                projectName: activeProject
            });

            const configuredFiles = {};
            let projectRealPath = '';
            if (activeProject) {
                const projDir = path.join(ROOT_DIR, 'projects', activeProject);
                try {
                    const st = fs.lstatSync(projDir);
                    projectRealPath = st.isSymbolicLink() ? fs.readlinkSync(projDir) : projDir;
                } catch (_) {
                    projectRealPath = projDir;
                }

                for (const [ideId, preset] of Object.entries(presets)) {
                    const targetFile = bridgeTemplates.resolveMcpTargetFile(projDir, preset);
                    const bridgeTarget = preset.bridgeFile ? path.join(projDir, preset.bridgeFile) : null;
                    let hasMcp = false;
                    if (fs.existsSync(targetFile)) {
                        try {
                            const parsed = JSON.parse(fs.readFileSync(targetFile, 'utf-8'));
                            const group = (parsed && typeof parsed[preset.rootKey] === 'object' && !Array.isArray(parsed[preset.rootKey]))
                                ? parsed[preset.rootKey]
                                : null;
                            const entry = group && group['ai-second-brain'];
                            const expectedClient = preset.config?.[preset.rootKey]?.['ai-second-brain']?.env?.BRAIN_IDE_CLIENT || '';
                            const actualClient = entry?.env?.BRAIN_IDE_CLIENT || '';
                            const clientMatches = !expectedClient || !actualClient || actualClient === expectedClient;
                            const scriptArg = Array.isArray(entry?.args)
                                ? entry.args.find(a => String(a).includes('brain-mcp.js'))
                                : '';
                            const scriptExists = Boolean(scriptArg && fs.existsSync(String(scriptArg)));
                            hasMcp = Boolean(entry && clientMatches && scriptExists);
                        } catch (_) {}
                    }
                    let hasValidBridge = true;
                    if (bridgeTarget) {
                        hasValidBridge = false;
                        if (fs.existsSync(bridgeTarget)) {
                            try {
                                const bridgeRaw = fs.readFileSync(bridgeTarget, 'utf-8');
                                hasValidBridge = bridgeRaw.includes('ai-second-brain') && bridgeRaw.includes('get_project_context');
                            } catch (_) {}
                        }
                    }
                    configuredFiles[ideId] = {
                        configured: hasMcp && hasValidBridge,
                        hasMcpFile: hasMcp,
                        hasValidBridge,
                        file: preset.file,
                        bridgeFile: preset.bridgeFile || ''
                    };
                }
            }

            const summary = usageLedger.getSummary({ period: '30d', project: activeProject || 'all', provider: 'all' });

            res.writeHead(200, {
                'Content-Type': 'application/json; charset=utf-8',
                'Cache-Control': 'no-store'
            });
            res.end(JSON.stringify({
                success: true,
                mcpScriptPath: path.join(ROOT_DIR, 'scripts', 'brain-mcp.js'),
                tools: brainMcp.TOOLS_MANIFEST.map(t => ({
                    name: t.name,
                    readOnly: Boolean(t.annotations && t.annotations.readOnlyHint)
                })),
                projects,
                activeProject,
                projectRealPath,
                presets,
                configuredFiles,
                telemetry: summary.ideMcp || {
                    connected: false,
                    totalCalls: 0,
                    deliveredTokens: 0,
                    savedTokens: 0,
                    savedCostUsd: 0,
                    lastSeen: null,
                    clients: [],
                    tools: []
                }
            }));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: false, error: err.message }));
        }
        return;
    }

    if (pathname === '/api/ide/mcp/configure' && req.method === 'POST') {
        try {
            const body = await readJsonBody(req);
            const project = String(body.project || '').trim();
            const ideId = String(body.ideId || '').trim();
            const projects = brainMcp.listAvailableProjects();

            if (!project || !projects.includes(project)) {
                res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ success: false, error: 'Selecione um projeto válido para gravar a configuração MCP.' }));
                return;
            }
            if (!ideId) {
                res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ success: false, error: 'Selecione a IDE que deseja conectar.' }));
                return;
            }

            const projectDir = path.join(ROOT_DIR, 'projects', project);
            suppressWatcherUntil = Date.now() + 800;
            const result = bridgeTemplates.writeIdeMcpConfig({
                projectDir,
                projectName: project,
                rootDir: ROOT_DIR,
                ideId
            });

            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: true, project, ...result }));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: false, error: err.message }));
        }
        return;
    }

    if (pathname === '/api/ide/mcp/remove' && req.method === 'POST') {
        try {
            const body = await readJsonBody(req);
            const project = String(body.project || '').trim();
            const ideId = String(body.ideId || '').trim();
            const projects = brainMcp.listAvailableProjects();

            if (!project || !projects.includes(project)) {
                res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ success: false, error: 'Selecione um projeto válido para remover a configuração MCP.' }));
                return;
            }
            if (!ideId) {
                res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ success: false, error: 'Selecione a IDE que deseja desconectar.' }));
                return;
            }

            const projectDir = path.join(ROOT_DIR, 'projects', project);
            suppressWatcherUntil = Date.now() + 800;
            const result = bridgeTemplates.removeIdeMcpConfig({
                projectDir,
                projectName: project,
                rootDir: ROOT_DIR,
                ideId
            });

            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: true, project, ...result }));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: false, error: err.message }));
        }
        return;
    }

    if (pathname === '/api/ide/acp/status' && req.method === 'GET') {
        try {
            const requestedProject = (parsedUrl.searchParams.get('project') || '').trim();
            const projects = brainMcp.listAvailableProjects();
            const activeProject = requestedProject && projects.includes(requestedProject)
                ? requestedProject
                : (projects[0] || '');

            let projectRealPath = '';
            if (activeProject) {
                const projDir = path.join(ROOT_DIR, 'projects', activeProject);
                try {
                    const st = fs.lstatSync(projDir);
                    projectRealPath = st.isSymbolicLink() ? fs.readlinkSync(projDir) : projDir;
                } catch (_) {
                    projectRealPath = projDir;
                }
            }

            const presets = bridgeTemplates.buildIdeAcpPresets({
                rootDir: ROOT_DIR,
                projectName: activeProject
            });

            const configuredFiles = {};
            for (const [ideId, preset] of Object.entries(presets)) {
                let configured = false;
                if (preset.canAutoWrite) {
                    const targetFile = bridgeTemplates.resolveAcpTargetFile(preset);
                    if (targetFile && fs.existsSync(targetFile)) {
                        try {
                            const parsed = JSON.parse(bridgeTemplates.stripJsonComments(fs.readFileSync(targetFile, 'utf-8')));
                            const servers = (parsed && typeof parsed.agent_servers === 'object' && !Array.isArray(parsed.agent_servers))
                                ? parsed.agent_servers
                                : {};
                            configured = Object.values(servers).some((entry) => {
                                const scriptArg = Array.isArray(entry?.args)
                                    ? entry.args.find(a => String(a).includes('brain-acp-proxy.js'))
                                    : '';
                                return Boolean(scriptArg && fs.existsSync(String(scriptArg)));
                            });
                        } catch (_) {}
                    }
                }
                configuredFiles[ideId] = {
                    configured,
                    canAutoWrite: Boolean(preset.canAutoWrite),
                    file: preset.configFile || ''
                };
            }

            const summary = usageLedger.getSummary({ period: '30d', project: activeProject || 'all', provider: 'all' });

            res.writeHead(200, {
                'Content-Type': 'application/json; charset=utf-8',
                'Cache-Control': 'no-store'
            });
            res.end(JSON.stringify({
                success: true,
                proxyScriptPath: path.join(ROOT_DIR, 'scripts', 'brain-acp-proxy.js'),
                projects,
                activeProject,
                projectRealPath,
                presets,
                configuredFiles,
                telemetry: summary.ideAcp || {
                    connected: false,
                    totalEvents: 0,
                    totalTokens: 0,
                    totalCostUsd: 0,
                    lastSeen: null,
                    projects: [],
                    agents: []
                }
            }));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: false, error: err.message }));
        }
        return;
    }

    if (pathname === '/api/ide/acp/configure' && req.method === 'POST') {
        try {
            const body = await readJsonBody(req);
            const project = String(body.project || '').trim();
            const ideId = String(body.ideId || '').trim();
            if (!ideId) {
                res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ success: false, error: 'Selecione o editor ACP que deseja configurar.' }));
                return;
            }
            const result = bridgeTemplates.writeIdeAcpConfig({
                projectName: project,
                rootDir: ROOT_DIR,
                ideId
            });
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: true, project, ...result }));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: false, error: err.message }));
        }
        return;
    }

    if (pathname === '/api/ide/acp/remove' && req.method === 'POST') {
        try {
            const body = await readJsonBody(req);
            const project = String(body.project || '').trim();
            const ideId = String(body.ideId || '').trim();
            if (!ideId) {
                res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ success: false, error: 'Selecione o editor ACP que deseja desconectar.' }));
                return;
            }
            const result = bridgeTemplates.removeIdeAcpConfig({
                projectName: project,
                rootDir: ROOT_DIR,
                ideId
            });
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: true, project, ...result }));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: false, error: err.message }));
        }
        return;
    }

    // ============================================================
    // AI USAGE & SAVINGS TELEMETRY (FinOps Local · Zero Admin Key)
    // ============================================================
    if (pathname === '/api/usage/summary' && req.method === 'GET') {
        try {
            const period = parsedUrl.searchParams.get('period') || '30d';
            const project = parsedUrl.searchParams.get('project') || 'all';
            const provider = parsedUrl.searchParams.get('provider') || 'all';
            const tz = parsedUrl.searchParams.get('tz') || '';
            const summary = usageLedger.getSummary({ period, project, provider, tz });
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: true, ...summary }));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: false, error: err.message }));
        }
        return;
    }

    if (pathname === '/api/usage/balance' && req.method === 'GET') {
        try {
            const balance = await getAiGateway().getProviderBalance();
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: true, ...balance }));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: false, error: err.message }));
        }
        return;
    }

    if (pathname === '/api/usage/fx-rate' && req.method === 'GET') {
        try {
            const fx = await getHardenedUsdBrlRate();
            if (!fx) {
                res.writeHead(503, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ success: false, error: 'Não foi possível consultar a cotação agora (offline ou indisponível).' }));
                return;
            }
            res.writeHead(200, {
                'Content-Type': 'application/json; charset=utf-8',
                'Cache-Control': 'no-store'
            });
            res.end(JSON.stringify({ success: true, ...fx }));
        } catch (_) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: false, error: 'Erro interno ao consultar cotação.' }));
        }
        return;
    }

    if (pathname === '/api/usage/pricing' && req.method === 'GET') {
        try {
            const pricing = aiPricing.loadPricingConfig();
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: true, pricing }));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: false, error: err.message }));
        }
        return;
    }

    if (pathname === '/api/usage/pricing' && req.method === 'POST') {
        try {
            const body = await readJsonBody(req);
            const updated = aiPricing.savePricingConfig(body || {});
            broadcastEvent('usage-updated', { kind: 'pricing-updated', time: Date.now() });
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: true, pricing: updated }));
        } catch (err) {
            res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: false, error: err.message }));
        }
        return;
    }

    if (pathname === '/api/usage/cache/clear' && req.method === 'POST') {
        try {
            const cleared = getAiGateway().clearCompletionCache();
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: true, ...cleared }));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: false, error: err.message }));
        }
        return;
    }

    if (pathname === '/api/usage/reset' && req.method === 'POST') {
        try {
            const result = usageLedger.clearLedger();
            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: true, ...result }));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: false, error: err.message }));
        }
        return;
    }

    if (pathname === '/api/usage/export.csv' && req.method === 'GET') {
        try {
            const period = parsedUrl.searchParams.get('period') || '30d';
            const project = parsedUrl.searchParams.get('project') || 'all';
            const provider = parsedUrl.searchParams.get('provider') || 'all';
            const tz = parsedUrl.searchParams.get('tz') || '';
            const { csv } = usageLedger.exportCsv({ period, project, provider, tz });
            const filename = `ai-second-brain-usage-${period}.csv`;
            res.writeHead(200, {
                'Content-Type': 'text/csv; charset=utf-8',
                'Content-Disposition': `attachment; filename="${filename}"`
            });
            res.end(csv);
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: false, error: err.message }));
        }
        return;
    }

    // API: Refine Research Prompt with AI
    if (pathname === '/api/ai/refine-prompt' && req.method === 'POST') {
        let reqLang = getRequestLang(req);
        try {
            const body = await readJsonBody(req);
            reqLang = getRequestLang(req, body);
            const userText = (body.text || body.prompt || '').trim();
            const projectName = (body.project || body.projectName || '').trim();

            if (!userText) {
                res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({
                    error: reqLang === 'en' ? 'Research text is required.' : 'Texto da pesquisa é obrigatório.'
                }));
                return;
            }

            // Build project context from PROJECT.md and ARCHITECTURE.md
            let projectContext = 'Nenhum projeto específico selecionado.';
            if (projectName) {
                const projectDir = path.join(ROOT_DIR, 'projects', projectName);
                const parts = [];
                const projectMdPath = path.join(projectDir, 'PROJECT.md');
                const archMdPath = path.join(projectDir, 'ARCHITECTURE.md');
                if (fs.existsSync(projectMdPath)) {
                    parts.push('--- PROJECT.md ---\n' + fs.readFileSync(projectMdPath, 'utf-8'));
                }
                if (fs.existsSync(archMdPath)) {
                    parts.push('--- ARCHITECTURE.md ---\n' + fs.readFileSync(archMdPath, 'utf-8'));
                }
                if (parts.length > 0) {
                    projectContext = parts.join('\n\n');
                } else {
                    projectContext = `Projeto: ${projectName} (sem documentação de contexto disponível)`;
                }
            }

            console.log(`🧠 [Research Lab] Refinando prompt para projeto '${projectName || 'global'}' (${userText.length} chars)`);

            const result = await getAiGateway().refineResearchPrompt(userText, projectContext, { lang: reqLang, project: projectName });

            console.log(`✅ [Research Lab] Prompt refinado — ${result.usage.total_tokens || '?'} tokens usados`);

            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({
                success: true,
                original: userText,
                refined: result.refined,
                refinedPrompt: result.refined,
                model: result.model,
                usage: result.usage
            }));

        } catch (err) {
            console.error('❌ [Research Lab] Erro no refinamento:', err.rawError || err.message);
            const cfg = getAiGateway().getConfig();
            const formatted = formatAiErrorResponse(err, {
                lang: reqLang,
                stage: 'refine',
                provider: cfg.provider,
                providerName: cfg.providerName,
                model: cfg.model
            });
            res.writeHead(formatted.statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify(formatted.body));
        }
        return;
    }

    // API: Decompose Research Topic into Sub-topics
    if (pathname === '/api/ai/decompose' && req.method === 'POST') {
        let reqLang = getRequestLang(req);
        try {
            const body = await readJsonBody(req);
            reqLang = getRequestLang(req, body);
            const definition = (body.definition || body.prompt || body.text || '').trim();
            const projectName = (body.project || body.projectName || '').trim();

            if (!definition) {
                res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({
                    error: reqLang === 'en' ? 'Research definition is required.' : 'Definição da pesquisa é obrigatória.'
                }));
                return;
            }


            // Build project context
            let projectContext = 'Nenhum projeto específico selecionado.';
            if (projectName) {
                const projectDir = path.join(ROOT_DIR, 'projects', projectName);
                const parts = [];
                const projectMdPath = path.join(projectDir, 'PROJECT.md');
                const archMdPath = path.join(projectDir, 'ARCHITECTURE.md');
                if (fs.existsSync(projectMdPath)) {
                    parts.push('--- PROJECT.md ---\n' + fs.readFileSync(projectMdPath, 'utf-8'));
                }
                if (fs.existsSync(archMdPath)) {
                    parts.push('--- ARCHITECTURE.md ---\n' + fs.readFileSync(archMdPath, 'utf-8'));
                }
                if (parts.length > 0) {
                    projectContext = parts.join('\n\n');
                }
            }

            console.log(`🔬 [Research Lab] Decompondo tópico para '${projectName || 'global'}'`);

            const result = await getAiGateway().decomposeResearchTopic(definition, projectContext, { lang: reqLang, project: projectName });

            console.log(`✅ [Research Lab] ${result.subtopics.length} sub-tópicos identificados`);

            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({
                success: true,
                subtopics: result.subtopics,
                estimatedFiles: result.estimatedFiles,
                researchDepth: result.researchDepth,
                model: result.model,
                usage: result.usage
            }));
        } catch (err) {
            console.error('❌ [Research Lab] Erro na decomposição:', err.rawError || err.message);
            const cfg = getAiGateway().getConfig();
            const formatted = formatAiErrorResponse(err, {
                lang: reqLang,
                stage: 'decompose',
                provider: cfg.provider,
                providerName: cfg.providerName,
                model: cfg.model
            });
            res.writeHead(formatted.statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify(formatted.body));
        }
        return;
    }

    // ============================================================
    // SESSION CAPTURE — Registro de sessão assistido por IA
    // Fluxo: /session/draft (somente leitura + IA) → revisão humana → /session/commit (grava)
    // ============================================================
    const sessionRouteMatch = pathname.match(/^\/api\/projects\/([^/]+)\/session\/(draft|commit)$/);
    if (sessionRouteMatch && req.method === 'POST') {
        const sessionProject = decodeURIComponent(sessionRouteMatch[1]);
        const sessionAction = sessionRouteMatch[2];
        const sendJson = (status, payload) => {
            res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify(payload));
        };

        try {
            delete require.cache[require.resolve('./scripts/session-capture')];
            const sessionCapture = require('./scripts/session-capture');
            const body = await readJsonBody(req);

            if (sessionAction === 'draft') {
                const input = await sessionCapture.prepareDraftInput(ROOT_DIR, sessionProject, body.notes);
                console.log(`🧠 [Session Capture] Gerando rascunho para '${input.name}' (git: ${input.gitSummary.available ? input.gitSummary.commits + ' commits, ' + input.gitSummary.changedFiles + ' arquivos' : 'indisponível'})`);

                const startedAt = Date.now();
                const ai = await getAiGateway().summarizeSession(input.promptText, { skipCache: !!body.regenerate, project: sessionProject });
                const draft = sessionCapture.normalizeDraft(ai.draft, input.state);

                console.log(`✅ [Session Capture] Rascunho pronto em ${Date.now() - startedAt}ms`);
                sendJson(200, {
                    success: true,
                    project: input.name,
                    draft,
                    git: input.gitSummary,
                    model: ai.model,
                    provider: ai.provider,
                    usage: ai.usage,
                    inferenceMs: Date.now() - startedAt
                });
                return;
            }

            // commit
            const result = sessionCapture.commitSession(ROOT_DIR, sessionProject, body);

            try {
                delete require.cache[require.resolve('./scripts/scan-vault')];
                const { scanVault } = require('./scripts/scan-vault');
                const vault = scanVault(ROOT_DIR);
                updateSnapshotIfConfigured(vault);
            } catch (snapErr) {
                console.warn('⚠️ [Session Capture] Falha ao atualizar snapshot do vault:', snapErr.message);
            }
            broadcastEvent('vault-updated', { project: sessionProject, type: 'session-capture', time: Date.now() });

            console.log(`💾 [Session Capture] Sessão gravada: ${result.sessionFile}`);
            sendJson(200, { success: true, ...result });
        } catch (err) {
            console.error(`❌ [Session Capture] Erro (${sessionAction}):`, err.message);
            const status = err.statusCode === 429 || err.quotaExceeded ? 429 : (err.statusCode || 500);
            sendJson(status, {
                success: false,
                error: err.message,
                quotaExceeded: status === 429 || !!err.quotaExceeded,
                isRateLimit: status === 429 || !!err.isRateLimit,
                statusCode: status,
                retryAfter: err.retryAfter || null,
                providerName: err.providerName || null
            });
        }
        return;
    }

    // ============================================================
    // PERGUNTE AO CÉREBRO — Q&A Semântico & Busca com Citações
    // ============================================================
    if (pathname === '/api/brain/ask' && req.method === 'POST') {
        const reqLang = getRequestLang(req);
        const sendJson = (status, payload) => {
            res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify(payload));
        };

        try {
            delete require.cache[require.resolve('./scripts/brain-search')];
            const brainSearch = require('./scripts/brain-search');
            const body = await readJsonBody(req);
            const query = (body.query || '').trim();

            if (!query) {
                sendJson(400, { success: false, error: reqLang === 'en' ? 'Question cannot be empty.' : 'A pergunta não pode ficar vazia.' });
                return;
            }

            const projectTarget = body.projectName || body.scope || '';
            const categoryTarget = body.categoryFilter || body.category || '';
            const preRetrievedSources = Array.isArray(body.preRetrievedSources) ? body.preRetrievedSources : null;
            console.log(`🔍 [Pergunte ao Cérebro] Consulta recebida: "${query}" (projeto: ${projectTarget || 'geral'}, categoria: ${categoryTarget || 'todas'}${preRetrievedSources ? `, retomada Etapa 2 com ${preRetrievedSources.length} fontes` : ''})`);
            const answer = await brainSearch.askBrain(ROOT_DIR, query, {
                projectName: projectTarget,
                categoryFilter: categoryTarget,
                fastOnly: !!body.fastOnly,
                preRetrievedSources
            });

            sendJson(200, answer);
        } catch (err) {
            console.error('❌ [Pergunte ao Cérebro] Erro:', err.message);
            const cfg = typeof aiGateway.getConfig === 'function' ? aiGateway.getConfig() : {};
            const formatted = formatAiErrorResponse(err, {
                lang: reqLang,
                stage: 'ask-brain',
                provider: err.provider || cfg.provider,
                providerName: err.providerName || cfg.providerName,
                model: err.model || cfg.model
            });
            const partialSources = Array.isArray(err.partialSources) ? err.partialSources : [];
            sendJson(formatted.statusCode || 500, {
                ...formatted.body,
                partialSources,
                totalFound: err.totalFound || partialSources.length,
                synthesizedCount: err.synthesizedCount || Math.min(partialSources.length, 5)
            });
        }
        return;
    }

    if (pathname === '/api/brain/search' && req.method === 'GET') {
        try {
            delete require.cache[require.resolve('./scripts/brain-search')];
            const brainSearch = require('./scripts/brain-search');
            const q = parsedUrl.searchParams.get('q') || '';
            const project = parsedUrl.searchParams.get('project') || parsedUrl.searchParams.get('scope') || '';
            const category = parsedUrl.searchParams.get('category') || parsedUrl.searchParams.get('categoryFilter') || '';

            const results = brainSearch.retrieveRelevantSnippets(ROOT_DIR, q, {
                projectName: project,
                categoryFilter: category,
                limit: 10
            });

            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({
                success: true,
                query: q,
                results: results.map(r => ({
                    path: r.file.path,
                    title: r.file.title,
                    category: r.file.category,
                    icon: r.file.icon,
                    score: r.score,
                    snippet: r.snippet
                }))
            }));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: false, error: err.message }));
        }
        return;
    }

    // API: List Research Labs for a Project
    if (pathname.startsWith('/api/projects/') && pathname.endsWith('/research') && req.method === 'GET') {
        try {
            const parts = pathname.split('/');
            const projectName = decodeURIComponent(parts[3] || '');
            const projectDir = path.join(ROOT_DIR, 'projects', projectName);
            const researchDir = path.join(projectDir, 'RESEARCH');

            if (!fs.existsSync(projectDir)) {
                res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ error: `Projeto '${projectName}' não encontrado.` }));
                return;
            }

            const researches = [];

            if (fs.existsSync(researchDir)) {
                const entries = fs.readdirSync(researchDir, { withFileTypes: true });
                for (const entry of entries) {
                    if (entry.isDirectory()) {
                        const researchPath = path.join(researchDir, entry.name);
                        const metaPath = path.join(researchPath, '_meta.json');
                        const overviewPath = path.join(researchPath, 'OVERVIEW.md');

                        let meta = { topic: entry.name, status: 'active', created: null };
                        if (fs.existsSync(metaPath)) {
                            try {
                                meta = { ...meta, ...JSON.parse(fs.readFileSync(metaPath, 'utf-8')) };
                            } catch (e) { }
                        }

                        // Count files in research folder
                        let fileCount = 0;
                        let totalSize = 0;
                        try {
                            const files = fs.readdirSync(researchPath);
                            for (const f of files) {
                                if (f.endsWith('.md')) {
                                    fileCount++;
                                    try {
                                        totalSize += fs.statSync(path.join(researchPath, f)).size;
                                    } catch (e) { }
                                }
                            }
                        } catch (e) { }

                        let knowledgeFiles = [];
                        let actionableFiles = [];
                        try {
                            const kDir = path.join(researchPath, 'knowledge');
                            if (fs.existsSync(kDir)) {
                                knowledgeFiles = fs.readdirSync(kDir).filter(f => f.endsWith('.md'));
                                for (const kf of knowledgeFiles) {
                                    try { totalSize += fs.statSync(path.join(kDir, kf)).size; } catch (e) { }
                                }
                            }
                        } catch (e) { }
                        try {
                            const aDir = path.join(researchPath, 'actionable');
                            if (fs.existsSync(aDir)) {
                                actionableFiles = fs.readdirSync(aDir).filter(f => f.endsWith('.md'));
                                for (const af of actionableFiles) {
                                    try { totalSize += fs.statSync(path.join(aDir, af)).size; } catch (e) { }
                                }
                            }
                        } catch (e) { }

                        researches.push({
                            slug: entry.name,
                            topic: meta.topic,
                            definition: meta.definition || '',
                            status: meta.status,
                            created: meta.created,
                            fileCount,
                            knowledgeFiles,
                            actionableFiles,
                            meta,
                            totalSizeKb: (totalSize / 1024).toFixed(1),
                            hasOverview: fs.existsSync(overviewPath),
                            path: `projects/${projectName}/RESEARCH/${entry.name}`
                        });
                    }
                }
            }


            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({
                project: projectName,
                researchCount: researches.length,
                researches
            }));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: err.message }));
        }
        return;
    }

    // API: Create New Research Lab for a Project
    if (pathname.startsWith('/api/projects/') && pathname.endsWith('/research') && req.method === 'POST') {
        try {
            const parts = pathname.split('/');
            const projectName = decodeURIComponent(parts[3] || '');
            const projectDir = path.join(ROOT_DIR, 'projects', projectName);

            if (!fs.existsSync(projectDir)) {
                res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ error: `Projeto '${projectName}' não encontrado.` }));
                return;
            }

            const body = await readJsonBody(req);
            const reqLang = getRequestLang(req, body);
            const isEn = reqLang === 'en';
            const topic = (body.topic || '').trim();
            const definition = (body.definition || '').trim();

            if (!topic || !definition) {
                res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({
                    error: isEn ? 'Topic and definition are required.' : 'Tópico e definição são obrigatórios.'
                }));
                return;
            }

            const slug = topic.toLowerCase()
                .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
                .replace(/[^a-z0-9]+/g, '-')
                .replace(/^-|-$/g, '')
                .substring(0, 60);

            const researchDir = path.join(projectDir, 'RESEARCH', slug);

            if (fs.existsSync(researchDir)) {
                res.writeHead(409, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({
                    error: isEn
                        ? `A research lab '${slug}' already exists in this project.`
                        : `Já existe uma pesquisa '${slug}' neste projeto.`
                }));
                return;
            }

            // Create research directory structure
            fs.mkdirSync(path.join(researchDir, 'knowledge'), { recursive: true });
            fs.mkdirSync(path.join(researchDir, 'actionable'), { recursive: true });

            const now = new Date().toISOString();

            // Save metadata
            const meta = {
                topic,
                definition,
                language: reqLang,
                status: 'created',
                created: now,
                lastUpdated: now,
                project: projectName,
                definitionHistory: [
                    { text: definition, timestamp: now, version: 1 }
                ]
            };
            fs.writeFileSync(path.join(researchDir, '_meta.json'), JSON.stringify(meta, null, 2), 'utf-8');

            // Create initial OVERVIEW.md in the project's active language
            const overviewMd = isEn
                ? `# 🔬 ${topic}\n\n> Research created on ${new Date().toLocaleDateString('en-US')}\n> Project: **${projectName}**\n\n## Definition\n\n${definition}\n\n## Status: 🟡 Awaiting research\n\n---\n\n*Knowledge files will be generated here as the research progresses.*\n`
                : `# 🔬 ${topic}\n\n> Pesquisa criada em ${new Date().toLocaleDateString('pt-BR')}\n> Projeto: **${projectName}**\n\n## Definição\n\n${definition}\n\n## Status: 🟡 Aguardando pesquisa\n\n---\n\n*Os arquivos de conhecimento serão gerados aqui conforme a pesquisa avançar.*\n`;
            fs.writeFileSync(path.join(researchDir, 'OVERVIEW.md'), overviewMd, 'utf-8');

            // Update vault snapshot
            delete require.cache[require.resolve('./scripts/scan-vault')];
            const { scanVault } = require('./scripts/scan-vault');
            const vault = scanVault(ROOT_DIR);
            updateSnapshotIfConfigured(vault);

            broadcastEvent('vault-updated', { project: projectName, type: 'new-research', research: slug, time: Date.now() });

            console.log(`🔬 [Research Lab] Nova pesquisa criada: '${topic}' em ${projectName}`);

            res.writeHead(201, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({
                success: true,
                slug,
                topic,
                path: `projects/${projectName}/RESEARCH/${slug}`,
                research: {
                    slug,
                    topic,
                    definition,
                    status: meta.status,
                    created: now,
                    fileCount: 0,
                    knowledgeFiles: [],
                    actionableFiles: [],
                    meta
                },
                message: `Laboratório de pesquisa '${topic}' criado com sucesso!`
            }));

        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: err.message }));
        }
        return;
    }

    // API: Update Research Definition (Prompt Vivo)
    if (pathname.startsWith('/api/projects/') && pathname.includes('/research/') && pathname.endsWith('/definition') && req.method === 'POST') {
        try {
            const parts = pathname.split('/');
            const projectName = decodeURIComponent(parts[3] || '');
            const researchSlug = decodeURIComponent(parts[5] || '');
            const researchDir = path.join(ROOT_DIR, 'projects', projectName, 'RESEARCH', researchSlug);
            const metaPath = path.join(researchDir, '_meta.json');

            if (!fs.existsSync(metaPath)) {
                res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ error: 'Pesquisa não encontrada.' }));
                return;
            }

            const body = await readJsonBody(req);
            const newDefinition = (body.definition || '').trim();

            if (!newDefinition) {
                res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ error: 'Nova definição é obrigatória.' }));
                return;
            }

            const meta = JSON.parse(fs.readFileSync(metaPath, 'utf-8'));
            const now = new Date().toISOString();
            const version = (meta.definitionHistory?.length || 0) + 1;

            meta.definition = newDefinition;
            meta.lastUpdated = now;
            if (!meta.definitionHistory) meta.definitionHistory = [];
            meta.definitionHistory.push({ text: newDefinition, timestamp: now, version });

            fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2), 'utf-8');

            console.log(`✏️ [Research Lab] Definição atualizada (v${version}): '${meta.topic}'`);

            broadcastEvent('vault-updated', { project: projectName, type: 'research-updated', research: researchSlug, time: Date.now() });

            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({
                success: true,
                version,
                definition: newDefinition,
                message: `Definição atualizada para versão ${version}.`
            }));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: err.message }));
        }
        return;
    }

    // API: Run Research Execution (Etapa 3 - Autônoma)
    if (pathname.startsWith('/api/projects/') && pathname.includes('/research/') && pathname.endsWith('/run') && req.method === 'POST') {
        const reqLang = getRequestLang(req);
        try {
            const parts = pathname.split('/');
            const projectName = decodeURIComponent(parts[3] || '');
            const researchSlug = decodeURIComponent(parts[5] || '');

            broadcastEvent('research-started', { project: projectName, slug: researchSlug, time: Date.now() });

            // Executa a pesquisa chamando o motor (sempre atualizado)
            delete require.cache[require.resolve('./scripts/research-engine')];
            const currentResearchEngine = require('./scripts/research-engine');
            const result = await currentResearchEngine.runResearchLab(projectName, researchSlug, (progress) => {
                broadcastEvent('research-progress', { project: projectName, slug: researchSlug, ...progress, time: Date.now() });
            }, { lang: reqLang });

            // Atualiza o snapshot do Vault após geração dos novos arquivos
            delete require.cache[require.resolve('./scripts/scan-vault')];
            const { scanVault } = require('./scripts/scan-vault');
            const vault = scanVault(ROOT_DIR);
            updateSnapshotIfConfigured(vault);

            broadcastEvent('vault-updated', { project: projectName, type: 'research-completed', slug: researchSlug, time: Date.now() });

            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify(result));
        } catch (err) {
            console.error('❌ [Research Lab] Erro na execução da pesquisa:', err.rawError || err.message);
            // Mesmo em falha parcial, reescaneia o vault e notifica clientes para refletir arquivos já salvos no disco
            try {
                const parts = pathname.split('/');
                const projectName = decodeURIComponent(parts[3] || '');
                const researchSlug = decodeURIComponent(parts[5] || '');
                delete require.cache[require.resolve('./scripts/scan-vault')];
                const { scanVault } = require('./scripts/scan-vault');
                const vault = scanVault(ROOT_DIR);
                updateSnapshotIfConfigured(vault);
                broadcastEvent('vault-updated', { project: projectName, type: 'research-failed', slug: researchSlug, time: Date.now() });
            } catch (_) { }
            const cfg = getAiGateway().getConfig();
            const formatted = formatAiErrorResponse(err, {
                lang: reqLang,
                stage: 'research-run',
                provider: cfg.provider,
                providerName: cfg.providerName,
                model: cfg.model
            });
            res.writeHead(formatted.statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify(formatted.body));
        }
        return;
    }

    // API: Check Research Status
    if (pathname.startsWith('/api/projects/') && pathname.includes('/research/') && pathname.endsWith('/status') && req.method === 'GET') {
        try {
            const parts = pathname.split('/');
            const projectName = decodeURIComponent(parts[3] || '');
            const researchSlug = decodeURIComponent(parts[5] || '');
            const running = researchEngine.isResearchRunning(projectName, researchSlug);

            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ running }));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: err.message }));
        }
        return;
    }

    // API: Delete a specific file from a research lab
    if (pathname.startsWith('/api/projects/') && pathname.includes('/research/') && pathname.endsWith('/file/delete') && req.method === 'POST') {
        try {
            const parts = pathname.split('/');
            const projectName = decodeURIComponent(parts[3] || '');
            const researchSlug = decodeURIComponent(parts[5] || '');
            const researchDir = path.join(ROOT_DIR, 'projects', projectName, 'RESEARCH', researchSlug);

            const body = await readJsonBody(req);
            const relPath = (body.relPath || '').trim(); // e.g. "knowledge/01-fundamentos-nutricao-bolos.md"

            if (!relPath || relPath.includes('..') || relPath.startsWith('/') || relPath.startsWith('\\')) {
                res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ error: 'Caminho de arquivo inválido.' }));
                return;
            }

            const targetFilePath = path.join(researchDir, relPath);
            if (!fs.existsSync(targetFilePath)) {
                res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ error: 'Arquivo não encontrado no disco.' }));
                return;
            }

            fs.unlinkSync(targetFilePath);

            // Atualiza _meta.json se existir
            const metaPath = path.join(researchDir, '_meta.json');
            if (fs.existsSync(metaPath)) {
                try {
                    const meta = JSON.parse(fs.readFileSync(metaPath, 'utf-8'));
                    const filename = path.basename(relPath);
                    if (meta.generatedFiles) {
                        meta.generatedFiles = meta.generatedFiles.filter(f => f.file !== filename && f.path !== relPath);
                        meta.generatedFilesCount = meta.generatedFiles.length;
                    }
                    meta.lastUpdated = new Date().toISOString();
                    fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2), 'utf-8');
                } catch (e) { }
            }

            // Atualiza OVERVIEW.md se existir (remove linhas que referenciam o arquivo)
            const overviewPath = path.join(researchDir, 'OVERVIEW.md');
            if (fs.existsSync(overviewPath)) {
                try {
                    let ovContent = fs.readFileSync(overviewPath, 'utf-8');
                    const filename = path.basename(relPath);
                    const lines = ovContent.split('\n');
                    const filtered = lines.filter(line => !line.includes(`(${relPath})`) && !line.includes(`(${filename})`));
                    fs.writeFileSync(overviewPath, filtered.join('\n'), 'utf-8');
                } catch (e) { }
            }

            // Atualiza snapshot do Vault
            delete require.cache[require.resolve('./scripts/scan-vault')];
            const { scanVault } = require('./scripts/scan-vault');
            const vault = scanVault(ROOT_DIR);
            updateSnapshotIfConfigured(vault);

            broadcastEvent('vault-updated', { project: projectName, type: 'research-file-deleted', time: Date.now() });

            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: true, message: `Arquivo '${path.basename(relPath)}' excluído com sucesso.` }));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: err.message }));
        }
        return;
    }

    // API: Delete an entire research lab
    if (pathname.startsWith('/api/projects/') && pathname.includes('/research/') && (pathname.endsWith('/delete') || req.method === 'DELETE')) {
        try {
            const parts = pathname.split('/');
            const projectName = decodeURIComponent(parts[3] || '');
            const researchSlug = decodeURIComponent(parts[5] || '');
            const researchDir = path.join(ROOT_DIR, 'projects', projectName, 'RESEARCH', researchSlug);

            if (!fs.existsSync(researchDir)) {
                res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ error: 'Laboratório de pesquisa não encontrado.' }));
                return;
            }

            fs.rmSync(researchDir, { recursive: true, force: true });

            // Atualiza snapshot do Vault
            delete require.cache[require.resolve('./scripts/scan-vault')];
            const { scanVault } = require('./scripts/scan-vault');
            const vault = scanVault(ROOT_DIR);
            updateSnapshotIfConfigured(vault);

            broadcastEvent('vault-updated', { project: projectName, type: 'research-deleted', time: Date.now() });

            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: true, message: `Pesquisa '${researchSlug}' excluída com sucesso.` }));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: err.message }));
        }
        return;
    }

    // API: Update research subtopics
    if (pathname.startsWith('/api/projects/') && pathname.includes('/research/') && pathname.endsWith('/subtopics') && req.method === 'POST') {
        try {
            const parts = pathname.split('/');
            const projectName = decodeURIComponent(parts[3] || '');
            const researchSlug = decodeURIComponent(parts[5] || '');
            const researchDir = path.join(ROOT_DIR, 'projects', projectName, 'RESEARCH', researchSlug);

            if (!fs.existsSync(researchDir)) {
                res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ error: 'Laboratório de pesquisa não encontrado.' }));
                return;
            }

            const body = await readJsonBody(req);
            const subtopics = body.subtopics || [];

            const metaPath = path.join(researchDir, '_meta.json');
            let meta = {};
            if (fs.existsSync(metaPath)) {
                try { meta = JSON.parse(fs.readFileSync(metaPath, 'utf-8')); } catch (e) { }
            }

            meta.subtopics = subtopics;
            meta.lastUpdated = new Date().toISOString();
            fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2), 'utf-8');

            // Atualiza snapshot do Vault
            delete require.cache[require.resolve('./scripts/scan-vault')];
            const { scanVault } = require('./scripts/scan-vault');
            const vault = scanVault(ROOT_DIR);
            updateSnapshotIfConfigured(vault);

            broadcastEvent('vault-updated', { project: projectName, type: 'research-subtopics-updated', time: Date.now() });

            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: true, subtopics }));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: err.message }));
        }
        return;
    }

    // API: Delete all generated files in a research lab (keeps definition and _meta.json)
    if (pathname.startsWith('/api/projects/') && pathname.includes('/research/') && pathname.endsWith('/clear-files') && req.method === 'POST') {
        try {
            const parts = pathname.split('/');
            const projectName = decodeURIComponent(parts[3] || '');
            const researchSlug = decodeURIComponent(parts[5] || '');
            const researchDir = path.join(ROOT_DIR, 'projects', projectName, 'RESEARCH', researchSlug);

            if (!fs.existsSync(researchDir)) {
                res.writeHead(404, { 'Content-Type': 'application/json; charset=utf-8' });
                res.end(JSON.stringify({ error: 'Laboratório de pesquisa não encontrado.' }));
                return;
            }

            let deletedCount = 0;
            const knowledgeDir = path.join(researchDir, 'knowledge');
            const actionableDir = path.join(researchDir, 'actionable');

            if (fs.existsSync(knowledgeDir)) {
                const files = fs.readdirSync(knowledgeDir).filter(f => f.endsWith('.md'));
                for (const f of files) {
                    try {
                        fs.unlinkSync(path.join(knowledgeDir, f));
                        deletedCount++;
                    } catch (e) { }
                }
            }

            if (fs.existsSync(actionableDir)) {
                const files = fs.readdirSync(actionableDir).filter(f => f.endsWith('.md'));
                for (const f of files) {
                    try {
                        fs.unlinkSync(path.join(actionableDir, f));
                        deletedCount++;
                    } catch (e) { }
                }
            }

            // Atualiza _meta.json mantendo a definição e limpando arquivos gerados
            const metaPath = path.join(researchDir, '_meta.json');
            if (fs.existsSync(metaPath)) {
                try {
                    const meta = JSON.parse(fs.readFileSync(metaPath, 'utf-8'));
                    meta.generatedFiles = [];
                    meta.generatedFilesCount = 0;
                    meta.status = 'ready';
                    meta.lastUpdated = new Date().toISOString();
                    fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2), 'utf-8');
                } catch (e) { }
            }

            // Atualiza OVERVIEW.md se existir
            const overviewPath = path.join(researchDir, 'OVERVIEW.md');
            if (fs.existsSync(overviewPath)) {
                try {
                    const meta = fs.existsSync(metaPath) ? JSON.parse(fs.readFileSync(metaPath, 'utf-8')) : {};
                    const topic = meta.topic || researchSlug;
                    const cleanOverview = `# 🔬 Laboratório de Pesquisa: ${topic}\n\n> Status: 🟡 Pronto para Pesquisa (0 arquivos gerados)\n\n## 📋 Definição da Pesquisa\n${meta.definition || ''}\n\n## 📑 Índice de Documentos\n\n_Nenhum documento gerado ainda._\n`;
                    fs.writeFileSync(overviewPath, cleanOverview, 'utf-8');
                } catch (e) { }
            }

            // Atualiza snapshot do Vault
            delete require.cache[require.resolve('./scripts/scan-vault')];
            const { scanVault } = require('./scripts/scan-vault');
            const vault = scanVault(ROOT_DIR);
            updateSnapshotIfConfigured(vault);

            broadcastEvent('vault-updated', { project: projectName, type: 'research-files-cleared', time: Date.now() });

            res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ success: true, message: `Todos os ${deletedCount} arquivos foram excluídos com sucesso.`, deletedCount }));
        } catch (err) {
            res.writeHead(500, { 'Content-Type': 'application/json; charset=utf-8' });
            res.end(JSON.stringify({ error: err.message }));
        }
        return;
    }


    // Static Files: docs/brain-ui (bloqueia dotfiles / diretórios ocultos como /.env, /.git, /.brain-telemetry)
    let decodedPathname;
    try {
        decodedPathname = decodeURIComponent(pathname);
    } catch (_) {
        res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('400 — URL malformada');
        return;
    }

    const pathSegments = decodedPathname.split(/[\\/]+/).filter(Boolean);
    if (decodedPathname.includes('\0') || pathSegments.some(seg => seg === '..' || seg.startsWith('.'))) {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('403 — Acesso negado a arquivos ocultos ou caminhos inválidos');
        return;
    }

    let relativeFile = decodedPathname === '/' ? '/index.html' : decodedPathname;
    const normUiRoot = normalizeComparablePath(UI_DIR);
    const normVaultRoot = normalizeComparablePath(ROOT_DIR);

    let filePath = path.resolve(UI_DIR, '.' + relativeFile);
    if (normalizeComparablePath(filePath) !== normUiRoot && !normalizeComparablePath(filePath).startsWith(normUiRoot + path.sep)) {
        res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('403 — Caminho fora do diretório permitido');
        return;
    }

    if (fs.existsSync(filePath) && fs.statSync(filePath).isDirectory()) {
        filePath = path.join(filePath, 'index.html');
    }

    if (!fs.existsSync(filePath)) {
        if (decodedPathname.startsWith('/brain-ui/')) {
            const bCandidate = path.resolve(UI_DIR, '.' + decodedPathname.replace(/^\/brain-ui\//, '/'));
            if ((normalizeComparablePath(bCandidate) === normUiRoot || normalizeComparablePath(bCandidate).startsWith(normUiRoot + path.sep)) && fs.existsSync(bCandidate)) {
                filePath = bCandidate;
            }
        }
        if (!fs.existsSync(filePath)) {
            let rootCandidate = path.resolve(ROOT_DIR, '.' + relativeFile);
            const normCandidate = normalizeComparablePath(rootCandidate);
            if (
                (normCandidate === normVaultRoot || normCandidate.startsWith(normVaultRoot + path.sep)) &&
                !secretSanitizer.isSensitiveFilePath(rootCandidate) &&
                fs.existsSync(rootCandidate)
            ) {
                if (fs.statSync(rootCandidate).isDirectory()) {
                    rootCandidate = path.join(rootCandidate, 'index.html');
                }
                if (fs.existsSync(rootCandidate) && !secretSanitizer.isSensitiveFilePath(rootCandidate)) {
                    filePath = rootCandidate;
                }
            }
        }
    }

    if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
        const ext = path.extname(filePath).toLowerCase();
        const mime = MIME_TYPES[ext] || 'application/octet-stream';
        const stat = fs.statSync(filePath);
        const fileSize = stat.size;
        const range = req.headers.range;

        // Suporte a HTTP 206 Partial Content (Range Requests) - Essencial para reprodução fluida e sem travamentos de vídeo
        if (range && (ext === '.mp4' || ext === '.webm')) {
            const parts = range.replace(/bytes=/, '').split('-');
            let start, end;
            if (parts[0] === '') {
                // Range sufixo (bytes=-N): últimos N bytes (Chromium usa para ler o moov/índice do MP4)
                const suffix = parseInt(parts[1], 10);
                start = Math.max(0, fileSize - (isNaN(suffix) ? 0 : suffix));
                end = fileSize - 1;
            } else {
                start = parseInt(parts[0], 10);
                end = parts[1] ? Math.min(parseInt(parts[1], 10), fileSize - 1) : fileSize - 1;
            }

            if (isNaN(start) || isNaN(end) || start >= fileSize || start > end) {
                res.writeHead(416, {
                    'Content-Range': `bytes */${fileSize}`
                });
                return res.end();
            }

            const chunksize = (end - start) + 1;
            const fileStream = fs.createReadStream(filePath, { start, end });
            res.writeHead(206, {
                'Content-Range': `bytes ${start}-${end}/${fileSize}`,
                'Accept-Ranges': 'bytes',
                'Content-Length': chunksize,
                'Content-Type': mime,
                'Cache-Control': 'public, max-age=3600'
            });
            // Aborto de conexão (seek/pausa do vídeo): libera o stream imediatamente
            res.on('close', () => fileStream.destroy());
            fileStream.on('error', () => res.destroy());
            fileStream.pipe(res);
            return;
        }

        const isMedia = ext === '.mp4' || ext === '.webm' || ext === '.jpg' || ext === '.png' || ext === '.jpeg';
        const headers = {
            'Content-Type': mime,
            'Content-Length': fileSize,
            'Accept-Ranges': 'bytes',
            'Cache-Control': isMedia ? 'public, max-age=3600' : 'no-cache, no-store, must-revalidate'
        };
        if (!isMedia) {
            headers['Pragma'] = 'no-cache';
            headers['Expires'] = '0';
        }

        res.writeHead(200, headers);
        fs.createReadStream(filePath).pipe(res);
    } else {
        res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
        res.end('404 — Arquivo não encontrado');
    }
}

function openBrowser(url) {
    if (process.env.BRAIN_NO_OPEN_BROWSER === '1') return;
    if (process.platform === 'win32') {
        exec(`start ${url}`);
    } else if (process.platform === 'darwin') {
        exec(`open ${url}`);
    } else {
        exec(`xdg-open ${url}`);
    }
}

function probeExistingBrainInstance(port, callback) {
    const checkHost = (host, onFail) => {
        const req = http.get({
            hostname: host,
            port,
            path: '/api/health',
            timeout: 1500,
            headers: { Host: `localhost:${port}` }
        }, (res) => {
            let raw = '';
            res.on('data', chunk => { raw += chunk; });
            res.on('end', () => {
                try {
                    const data = JSON.parse(raw || '{}');
                    if (res.statusCode === 200 && data && data.app === 'ai-second-brain') {
                        return callback(true);
                    }
                } catch (_) {}
                onFail();
            });
        });
        req.on('timeout', () => { req.destroy(); onFail(); });
        req.on('error', () => onFail());
    };

    checkHost('127.0.0.1', () => {
        checkHost('::1', () => callback(false));
    });
}

function startServer(port, maxAttempts = 10) {
    if (maxAttempts <= 0) {
        console.error(i18nCli.tr('❌ Não foi possível encontrar uma porta livre.', '❌ Could not find a free port.'));
        return null;
    }

    const serverV4 = http.createServer(handleRequest);
    let serverV6 = null;
    let announced = false;

    const handlePortConflict = () => {
        try { serverV4.close(); } catch (_) {}
        if (serverV6) {
            try { serverV6.close(); } catch (_) {}
        }
        probeExistingBrainInstance(port, (isOurServer) => {
            if (isOurServer) {
                console.log('\n🧠 ═══════════════════════════════════════════════════════');
                console.log(i18nCli.tr(
                    `   🟢 O AI SECOND BRAIN JÁ ESTÁ EM EXECUÇÃO NA PORTA ${port}!`,
                    `   🟢 AI SECOND BRAIN IS ALREADY RUNNING ON PORT ${port}!`
                ));
                console.log(`   🔗 URL: http://localhost:${port}`);
                console.log('═══════════════════════════════════════════════════════════\n');
                openBrowser(`http://localhost:${port}`);
                return;
            }
            console.log(i18nCli.tr(
                `⚠️ Porta ${port} ocupada. Tentando porta ${port + 1}...`,
                `⚠️ Port ${port} busy. Trying port ${port + 1}...`
            ));
            startServer(port + 1, maxAttempts - 1);
        });
    };

    const announceReady = (actualPort) => {
        if (announced) return;
        announced = true;
        const url = `http://localhost:${actualPort}`;
        if (process.env.BRAIN_QUIET_TEST !== '1') {
            console.log('\n🧠 ═══════════════════════════════════════════════════════');
            console.log(i18nCli.tr(
                `   AI SECOND BRAIN — SERVIDOR AO VIVO EM EXECUÇÃO`,
                `   AI SECOND BRAIN — LIVE SERVER RUNNING`
            ));
            console.log(`   🔗 URL: ${url} (Loopback Local Protegido: 127.0.0.1 / ::1)`);
            console.log(i18nCli.tr(
                '   📂 Varrendo todos os arquivos e subpastas em tempo real',
                '   📂 Scanning all files and subfolders in real time'
            ));
            console.log(i18nCli.tr(
                '   ⭐ Apoie no GitHub: https://github.com/alfredorcamara/ai-second-brain',
                '   ⭐ Star on GitHub: https://github.com/alfredorcamara/ai-second-brain'
            ));
            console.log('═══════════════════════════════════════════════════════════\n');
            // Auto-onboarding unificado (SSOT) para projetos existentes colados/clonados direto em projects/<nome>/
            try {
                const startupAdopted = projectLinker.autoAdoptUnlinkedProjects(ROOT_DIR);
                if (startupAdopted.length > 0) {
                    console.log(i18nCli.tr(
                        `🔗 [Auto-Onboard] ${startupAdopted.length} projeto(s) existente(s) adotado(s) automaticamente em projects/:`,
                        `🔗 [Auto-Onboard] ${startupAdopted.length} existing project(s) automatically onboarded in projects/:`
                    ));
                    startupAdopted.forEach((ap) => {
                        const items = [...(ap.createdFiles || []), ...(ap.createdBridges || [])].join(', ');
                        console.log(`   • projects/${ap.projectName}${items ? ` (+ ${items})` : ''}`);
                    });
                    console.log('');
                }
            } catch (_) {}

            // Auto-cura inicial dos contratos de projetos no boot do servidor
            try {
                const startupHeal = healAllProjects(ROOT_DIR);
                if (startupHeal.totalHealed > 0) {
                    console.log(i18nCli.tr(
                        `🛠️  [Auto-Heal] ${startupHeal.totalHealed} contrato(s)/link(s) normalizado(s) automaticamente em projects/:`,
                        `🛠️  [Auto-Heal] ${startupHeal.totalHealed} contract(s)/link(s) automatically normalized in projects/:`
                    ));
                    startupHeal.renamed.forEach(r => console.log(`   • ${r.file}: ${r.from} -> ${r.to}`));
                    startupHeal.fixedLinks.forEach(f => console.log(`   • ${f.file}: ${f.from} -> ${f.to}`));
                    console.log('');
                }
            } catch (_) {}
        }
        setupWatcher();
        openBrowser(url);
    };

    serverV4.on('error', (err) => {
        if (err.code === 'EADDRINUSE') {
            handlePortConflict();
        } else {
            console.error(i18nCli.tr('❌ Erro no servidor:', '❌ Server error:'), err);
        }
    });

    // Escuta estritamente em loopback local (127.0.0.1 + ::1) — zero exposição à rede Wi-Fi/LAN
    serverV4.listen(port, '127.0.0.1', () => {
        const actualPort = serverV4.address().port;
        serverV6 = http.createServer(handleRequest);
        serverV6.on('error', (err6) => {
            if (err6.code === 'EADDRINUSE') {
                handlePortConflict();
            } else if (err6.code === 'EAFNOSUPPORT' || err6.code === 'EADDRNOTAVAIL') {
                // Ambiente sem IPv6 habilitado: segue normalmente apenas com 127.0.0.1
                serverV6 = null;
                announceReady(actualPort);
            } else {
                console.warn('⚠️ [IPv6 Loopback] Aviso:', err6.message);
                announceReady(actualPort);
            }
        });
        serverV6.listen(actualPort, '::1', () => {
            announceReady(actualPort);
        });
    });

    return {
        close(cb) {
            let pending = serverV6 ? 2 : 1;
            const done = () => {
                pending--;
                if (pending <= 0 && typeof cb === 'function') cb();
            };
            try { serverV4.close(done); } catch (_) { done(); }
            if (serverV6) {
                try { serverV6.close(done); } catch (_) { done(); }
            }
        },
        getPort() {
            const addr = serverV4.address();
            return addr ? addr.port : port;
        }
    };
}

if (require.main === module) {
    startServer(INITIAL_PORT);
}

module.exports = {
    handleRequest,
    startServer,
    getBrainSessionToken,
    rotateBrainSessionToken,
    resolveContainedSystemTarget,
    isPathWithinAllowedRoots
};
