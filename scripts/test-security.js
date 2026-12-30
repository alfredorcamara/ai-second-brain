#!/usr/bin/env node
'use strict';
/**
 * AI SECOND BRAIN — Automated Security & Zero-Regression Test Suite (ADR-G015 · Fase 0)
 *
 * Valida determinísticamente todas as defesas da Fase 0:
 * 1. Escuta dual-stack em loopback (127.0.0.1 + ::1 / localhost) — compatível com TeamViewer e start-brain.bat.
 * 2. Bloqueio de DNS Rebinding (validação de Host).
 * 3. Bloqueio Cross-Origin / CSRF (Origin externa, Sec-Fetch-Site: cross-site, <script src>).
 * 4. Exigência de X-Brain-Token em rotas mutáveis + auto-recuperação após rotação/restart.
 * 5. Bloqueio de vazamento de dotfiles estáticos (/.env, /.git, /.brain-telemetry).
 * 6. Contenção de open-file / open-folder (bloqueio de .bat/.exe/.js/.env e caminhos fora do cofre,
 *    preservando abertura legítima de .md/.json e pastas do cofre).
 * 7. Higienização de segredos sem falso positivo em hashes Git, marcação [status: unreviewed] no MCP,
 *    não-reinjeção em search_brain e imutabilidade byte-a-byte de PROJECT.md (## Links & Governança).
 */

process.env.BRAIN_NO_OPEN_BROWSER = '1';
process.env.BRAIN_SYSTEM_DRY_RUN = '1';
process.env.BRAIN_NO_WATCHER = '1';
process.env.BRAIN_QUIET_TEST = '1';

const assert = require('assert');
const fs = require('fs');
const http = require('http');
const os = require('os');
const path = require('path');

const ROOT_DIR = path.resolve(__dirname, '..');
const secretSanitizer = require('./secret-sanitizer');
const brainMcp = require('./brain-mcp');
const serverModule = require('../server');

function httpRequest({ hostname = '127.0.0.1', port, method = 'GET', reqPath = '/', headers = {}, body = null }) {
    return new Promise((resolve, reject) => {
        const payload = body == null
            ? null
            : (typeof body === 'string' ? body : JSON.stringify(body));

        const finalHeaders = Object.assign({}, headers);
        if (payload !== null && !finalHeaders['Content-Type'] && !finalHeaders['content-type']) {
            finalHeaders['Content-Type'] = 'application/json';
        }
        if (payload !== null) {
            finalHeaders['Content-Length'] = Buffer.byteLength(payload, 'utf8');
        }

        const req = http.request({
            hostname,
            port,
            path: reqPath,
            method,
            headers: finalHeaders,
            timeout: 4000
        }, (res) => {
            const chunks = [];
            res.on('data', c => chunks.push(c));
            res.on('end', () => {
                const text = Buffer.concat(chunks).toString('utf8');
                let json = null;
                try { json = JSON.parse(text); } catch (_) {}
                resolve({
                    status: res.statusCode,
                    headers: res.headers,
                    text,
                    json
                });
            });
        });

        req.on('timeout', () => {
            req.destroy(new Error(`Timeout on ${method} ${reqPath}`));
        });
        req.on('error', reject);
        if (payload !== null) req.write(payload);
        req.end();
    });
}

function startEphemeralServer() {
    return new Promise((resolve, reject) => {
        const handle = serverModule.startServer(0, 3);
        if (!handle) return reject(new Error('Failed to start server'));
        const checkReady = (attempt = 0) => {
            const port = handle.getPort();
            if (port && port > 0) {
                httpRequest({ hostname: '127.0.0.1', port, reqPath: '/api/health' })
                    .then((res) => {
                        if (res.status === 200) resolve({ handle, port });
                        else if (attempt < 25) setTimeout(() => checkReady(attempt + 1), 40);
                        else reject(new Error(`Health check returned ${res.status}`));
                    })
                    .catch((err) => {
                        if (attempt < 25) setTimeout(() => checkReady(attempt + 1), 40);
                        else reject(err);
                    });
            } else if (attempt < 25) {
                setTimeout(() => checkReady(attempt + 1), 40);
            } else {
                reject(new Error('Server did not bind ephemeral port in time'));
            }
        };
        setTimeout(() => checkReady(0), 30);
    });
}

async function testSecretSanitizerAndMcpQuarantine() {
    // 1. Mascaramento de credenciais reais sem quebrar hashes Git ou IDs técnicos
    const gitSha40 = '4b825dc642cb6eb9a060e54bf8d69288fbee4904';
    const gitSha7 = 'a1b2c3d';
    const fakeGroq = 'gsk_' + 'A1b2C3d4E5f6G7h8I9j0K1l2M3n4';
    const fakeOpenAi = 'sk-proj-' + 'Z9y8X7w6V5u4T3s2R1q0P9o8N7m6';
    const fakeAnthropic = 'sk-ant-api03-' + 'L1k2J3h4G5f6D7s8A9p0O1i2';
    const fakeGemini = 'AIzaSy' + 'B1c2D3e4F5g6H7i8J9k0L1m2N3o4P5q6R7';
    const fakeJwt = 'eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';

    const dirtyInput = [
        `Commit ${gitSha7} (${gitSha40}) conforme ADR-G015.`,
        `Chaves vazadas: ${fakeGroq}, ${fakeOpenAi}, ${fakeAnthropic}, ${fakeGemini}.`,
        `Header Authorization: Bearer ${fakeJwt}`,
        `Banco: postgresql://admin_user:SenhaSuperSecreta99!@localhost:5432/prod_db`,
        `Env: GROQ_API_KEY="minha_chave_secreta_real_12345" e API_KEY=your_api_key_here`
    ].join(' ');

    const sanitized = secretSanitizer.sanitizeSecrets(dirtyInput, { withMeta: true });
    assert(sanitized.redactedCount >= 7, `Expected >= 7 redactions, got ${sanitized.redactedCount}`);
    assert(!sanitized.text.includes('A1b2C3d4E5f6G7h8I9j0K1l2M3n4'), 'Groq key must be redacted');
    assert(!sanitized.text.includes('Z9y8X7w6V5u4T3s2R1q0P9o8N7m6'), 'OpenAI key must be redacted');
    assert(!sanitized.text.includes('L1k2J3h4G5f6D7s8A9p0O1i2'), 'Anthropic key must be redacted');
    assert(!sanitized.text.includes('B1c2D3e4F5g6H7i8J9k0L1m2N3o4P5q6R7'), 'Gemini key must be redacted');
    assert(!sanitized.text.includes('SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c'), 'JWT must be redacted');
    assert(!sanitized.text.includes('SenhaSuperSecreta99!'), 'DB password must be redacted');
    assert(!sanitized.text.includes('minha_chave_secreta_real_12345'), 'Env assignment secret must be redacted');

    // Hashes Git, ADR-G015 e placeholders legítimos DEVEM permanecer intactos
    assert(sanitized.text.includes(gitSha40), '40-char Git SHA must NOT be false-positived');
    assert(sanitized.text.includes(gitSha7), '7-char Git SHA must NOT be false-positived');
    assert(sanitized.text.includes('ADR-G015'), 'ADR identifier must remain intact');
    assert(sanitized.text.includes('API_KEY=your_api_key_here'), 'Placeholder example must remain intact');

    // 2. MCP log_dev_session: higienização, [status: unreviewed], não-reinjeção e imutabilidade de PROJECT.md
    const tmpWorkspace = fs.mkdtempSync(path.join(os.tmpdir(), 'brain-sec-mcp-'));
    try {
        const projDir = path.join(tmpWorkspace, 'projects', 'proj_guard_test');
        fs.mkdirSync(path.join(projDir, 'DECISIONS'), { recursive: true });
        fs.mkdirSync(path.join(projDir, 'MEMORY', 'sessions'), { recursive: true });

        const canonicalProjectMd = [
            '# proj_guard_test',
            '',
            '## Visão Geral',
            'Projeto de validação de integridade.',
            '',
            '## Links & Governança',
            '- Estado Atual: [CURRENT_STATE.md](CURRENT_STATE.md)',
            '- Arquitetura: [ARCHITECTURE.md](ARCHITECTURE.md)',
            '- Lições Aprendidas: [LESSONS_LEARNED.md](LESSONS_LEARNED.md)',
            '- Decisões Técnicas: `DECISIONS/`',
            '- Memória de Sessões: `MEMORY/sessions/`',
            ''
        ].join('\n');

        const projectMdPath = path.join(projDir, 'PROJECT.md');
        fs.writeFileSync(projectMdPath, canonicalProjectMd, 'utf8');
        fs.writeFileSync(path.join(projDir, 'CURRENT_STATE.md'), '# Estado Atual\n- OK\n', 'utf8');
        fs.writeFileSync(path.join(projDir, 'ARCHITECTURE.md'), '# Arquitetura\n- Node.js\n', 'utf8');
        fs.writeFileSync(path.join(projDir, 'LESSONS_LEARNED.md'), '# Lições\n- Nenhuma ainda\n', 'utf8');

        const projectMdBefore = fs.readFileSync(projectMdPath);

        const logRes = brainMcp.executeTool('log_dev_session', {
            project: 'proj_guard_test',
            summary: `Implementado ajuste XYZZY_UNREVIEWED_MARKER usando chave ${fakeGroq}`,
            filesChanged: ['src/index.js', '.env', 'certs/prod.pem', '.env.example'],
            decisions: `Conexão redis://default:SegredoRedis888@127.0.0.1:6379`
        }, { rootDir: tmpWorkspace, recordTelemetry: false });

        assert(logRes && Array.isArray(logRes.content), 'Expected valid MCP tool output');
        const ideLogPath = path.join(projDir, 'MEMORY', 'ide-sessions.md');
        const loggedText = fs.readFileSync(ideLogPath, 'utf8');

        assert(loggedText.includes('[status: unreviewed]'), 'IDE session entry must be tagged [status: unreviewed]');
        assert(!loggedText.includes(fakeGroq), 'Leaked key must never be written to ide-sessions.md');
        assert(loggedText.includes('gsk_[REDACTED]'), 'Redacted marker expected in ide-sessions.md');
        assert(!loggedText.includes('SegredoRedis888'), 'Redis password must never be written to ide-sessions.md');
        assert(loggedText.includes('`[arquivo-sensivel-omitido]`'), 'Sensitive .env/.pem filenames must be redacted');
        assert(loggedText.includes('`.env.example`'), 'Safe .env.example filename must be preserved');

        // Sessão não revisada NÃO pode ser reinjetada em search_brain
        const searchUnreviewed = brainMcp.executeTool('search_brain', {
            project: 'proj_guard_test',
            query: 'XYZZY_UNREVIEWED_MARKER'
        }, { rootDir: tmpWorkspace, recordTelemetry: false });
        assert(
            searchUnreviewed.content[0].text.includes('Nenhum trecho encontrado'),
            'Unreviewed IDE session entries must NOT be returned by search_brain'
        );

        // Garantia byte-a-byte: PROJECT.md e ## Links & Governança permanecem 100% intocados
        const projectMdAfter = fs.readFileSync(projectMdPath);
        assert.strictEqual(
            Buffer.compare(projectMdBefore, projectMdAfter),
            0,
            'PROJECT.md (including ## Links & Governança) must remain 100% identical byte-for-byte'
        );
    } finally {
        fs.rmSync(tmpWorkspace, { recursive: true, force: true });
    }
}

async function testHttpZeroTrustSurface() {
    const { handle, port } = await startEphemeralServer();
    const tmpOutsideDir = fs.mkdtempSync(path.join(os.tmpdir(), 'brain-outside-'));
    const outsideBat = path.join(tmpOutsideDir, 'evil.bat');
    fs.writeFileSync(outsideBat, '@echo off\r\necho pwned\r\n', 'utf8');

    try {
        // 1. Saúde dual-stack: 127.0.0.1 e localhost (IPv6 ::1 no Windows)
        const healthV4 = await httpRequest({ hostname: '127.0.0.1', port, reqPath: '/api/health' });
        assert.strictEqual(healthV4.status, 200);
        assert.strictEqual(healthV4.json.app, 'ai-second-brain');

        const healthLocalhost = await httpRequest({ hostname: 'localhost', port, reqPath: '/api/health' });
        assert.strictEqual(healthLocalhost.status, 200, 'localhost (::1 / 127.0.0.1) must respond 200 for TeamViewer & start-brain.bat');

        // 2. Defesa contra DNS Rebinding (Host inválido)
        const rebindRes = await httpRequest({
            hostname: '127.0.0.1',
            port,
            reqPath: '/api/vault',
            headers: { Host: 'attacker-rebind.example.com' }
        });
        assert.strictEqual(rebindRes.status, 403, 'DNS Rebinding Host header must be rejected with 403');

        // 3. Defesa contra Cross-Origin Read / CSRF (Origin externa e Sec-Fetch-Site: cross-site)
        const crossOriginVault = await httpRequest({
            hostname: '127.0.0.1',
            port,
            reqPath: '/api/vault',
            headers: { Origin: 'https://malicious.site.example' }
        });
        assert.strictEqual(crossOriginVault.status, 403, 'External Origin GET /api/vault must be blocked');
        assert(!crossOriginVault.headers['access-control-allow-origin'], 'Must never emit CORS allow header to external origin');

        const crossSiteTokenAttempt = await httpRequest({
            hostname: '127.0.0.1',
            port,
            reqPath: '/api/auth/session',
            headers: { 'Sec-Fetch-Site': 'cross-site' }
        });
        assert.strictEqual(crossSiteTokenAttempt.status, 403, 'Cross-site token theft must be blocked');

        // Navegação top-level legítima (<a href="http://localhost:3333"> clicado no blog/GitHub) -> 200 OK na UI, 403 em /api/
        const externalLinkNavUi = await httpRequest({
            hostname: '127.0.0.1',
            port,
            reqPath: '/',
            headers: {
                'Sec-Fetch-Site': 'cross-site',
                'Sec-Fetch-Mode': 'navigate',
                'Sec-Fetch-Dest': 'document'
            }
        });
        assert.strictEqual(externalLinkNavUi.status, 200, 'Top-level browser link navigation to / must succeed');

        const externalLinkNavApi = await httpRequest({
            hostname: '127.0.0.1',
            port,
            reqPath: '/api/vault',
            headers: {
                'Sec-Fetch-Site': 'cross-site',
                'Sec-Fetch-Mode': 'navigate',
                'Sec-Fetch-Dest': 'document'
            }
        });
        assert.strictEqual(externalLinkNavApi.status, 403, 'Cross-site navigate to /api/vault must still be blocked');

        const scriptIncludeTokenAttempt = await httpRequest({
            hostname: '127.0.0.1',
            port,
            reqPath: '/api/auth/session',
            headers: { 'Sec-Fetch-Dest': 'script', 'Sec-Fetch-Mode': 'no-cors' }
        });
        assert.strictEqual(scriptIncludeTokenAttempt.status, 403, '<script src> token inclusion must be blocked');

        // 4. Bootstrap legítimo same-origin do token + bloqueio de POST sem token
        const sessionRes = await httpRequest({ hostname: '127.0.0.1', port, reqPath: '/api/auth/session' });
        assert.strictEqual(sessionRes.status, 200);
        const token = sessionRes.json && sessionRes.json.token;
        assert(typeof token === 'string' && token.length === 64, 'Expected 64-char hex session token');

        const postWithoutToken = await httpRequest({
            hostname: '127.0.0.1',
            port,
            method: 'POST',
            reqPath: '/api/projects/validate-path',
            body: { path: ROOT_DIR }
        });
        assert.strictEqual(postWithoutToken.status, 403, 'POST without X-Brain-Token must fail with 403');
        assert.strictEqual(postWithoutToken.headers['x-brain-token-invalid'], '1', 'Must signal X-Brain-Token-Invalid: 1 for frontend auto-refresh');

        const postWithValidToken = await httpRequest({
            hostname: '127.0.0.1',
            port,
            method: 'POST',
            reqPath: '/api/projects/validate-path',
            headers: {
                Origin: `http://localhost:${port}`,
                'X-Brain-Token': token
            },
            body: { path: ROOT_DIR }
        });
        assert.strictEqual(postWithValidToken.status, 200, 'POST with valid X-Brain-Token must succeed');
        assert.strictEqual(postWithValidToken.json.valid, true);

        // 5. Rotação de token (simulação de restart do servidor com aba do Cockpit aberta)
        const rotatedToken = serverModule.rotateBrainSessionToken();
        assert.notStrictEqual(rotatedToken, token);

        const stalePost = await httpRequest({
            hostname: '127.0.0.1',
            port,
            method: 'POST',
            reqPath: '/api/projects/validate-path',
            headers: { 'X-Brain-Token': token },
            body: { path: ROOT_DIR }
        });
        assert.strictEqual(stalePost.status, 403);
        assert.strictEqual(stalePost.headers['x-brain-token-invalid'], '1');

        const refreshedSession = await httpRequest({ hostname: '127.0.0.1', port, reqPath: '/api/auth/session' });
        assert.strictEqual(refreshedSession.json.token, rotatedToken);

        const retriedPost = await httpRequest({
            hostname: '127.0.0.1',
            port,
            method: 'POST',
            reqPath: '/api/projects/validate-path',
            headers: { 'X-Brain-Token': refreshedSession.json.token },
            body: { path: ROOT_DIR }
        });
        assert.strictEqual(retriedPost.status, 200, 'Retried POST after token refresh must succeed');

        // 6. Proteção de arquivos ocultos no servidor estático E na rota /api/file (/.env, /.git, /.brain-telemetry)
        for (const forbiddenStatic of ['/.env', '/.git/config', '/.brain-telemetry/usage.jsonl', '/..%2Fpackage.json']) {
            const dotRes = await httpRequest({ hostname: '127.0.0.1', port, reqPath: forbiddenStatic });
            assert.strictEqual(dotRes.status, 403, `Static request to ${forbiddenStatic} must return 403`);
        }
        for (const forbiddenApiFile of ['.env', '.git/config', '.brain-telemetry/audit.jsonl', '../package.json']) {
            const apiDotRes = await httpRequest({
                hostname: '127.0.0.1',
                port,
                reqPath: `/api/file?path=${encodeURIComponent(forbiddenApiFile)}`
            });
            assert.strictEqual(apiDotRes.status, 403, `GET /api/file for ${forbiddenApiFile} must return 403`);
        }
        const legitBridgeDotfile = await httpRequest({
            hostname: '127.0.0.1',
            port,
            reqPath: '/api/file?path=.clinerules'
        });
        assert.strictEqual(legitBridgeDotfile.status, 200, 'Legitimate AI bridge dotfile (.clinerules) must remain readable via /api/file');

        // Cockpit index.html e ordem de carregamento do interceptor em vault.js
        const indexRes = await httpRequest({ hostname: '127.0.0.1', port, reqPath: '/' });
        assert.strictEqual(indexRes.status, 200);
        const vaultIdx = indexRes.text.indexOf('src="vault.js"');
        const i18nIdx = indexRes.text.indexOf('src="cockpit-i18n.js"');
        const appIdx = indexRes.text.indexOf('src="app.js"');
        assert(vaultIdx > 0 && vaultIdx < i18nIdx && i18nIdx < appIdx, 'vault.js must load before cockpit-i18n.js and app.js');

        // 7. Blindagem de /api/system/open-file e /api/system/open-folder
        const activeToken = refreshedSession.json.token;

        // 7a. Executável .bat fora do cofre -> 403
        const openOutsideBat = await httpRequest({
            hostname: '127.0.0.1',
            port,
            method: 'POST',
            reqPath: '/api/system/open-file',
            headers: { 'X-Brain-Token': activeToken },
            body: { path: outsideBat }
        });
        assert.strictEqual(openOutsideBat.status, 403, 'External .bat via open-file must be blocked with 403');

        // 7b. Script .bat, .sh e .js MESMO DENTRO do cofre (start-brain.bat / start-brain.sh / server.js) -> 403!
        for (const internalExecutable of ['start-brain.bat', 'start-brain.sh', 'server.js']) {
            const openInternalExec = await httpRequest({
                hostname: '127.0.0.1',
                port,
                method: 'POST',
                reqPath: '/api/system/open-file',
                headers: { 'X-Brain-Token': activeToken },
                body: { path: internalExecutable }
            });
            assert.strictEqual(openInternalExec.status, 403, `Internal script ${internalExecutable} must NOT be executable via open-file`);
        }

        // 7c. Arquivo sensível .env dentro do cofre -> 403 (ou 404 se não existir)
        if (fs.existsSync(path.join(ROOT_DIR, '.env'))) {
            const openEnv = await httpRequest({
                hostname: '127.0.0.1',
                port,
                method: 'POST',
                reqPath: '/api/system/open-file',
                headers: { 'X-Brain-Token': activeToken },
                body: { path: '.env' }
            });
            assert.strictEqual(openEnv.status, 403, '.env must never be opened via open-file');
        }

        // 7d. Documento legítimo .md e .json dentro do cofre -> 200 OK (zero regressão no Research Lab / Cockpit)
        const openReadme = await httpRequest({
            hostname: '127.0.0.1',
            port,
            method: 'POST',
            reqPath: '/api/system/open-file',
            headers: { 'X-Brain-Token': activeToken },
            body: { path: 'README.md' }
        });
        assert.strictEqual(openReadme.status, 200, 'Legitimate README.md inside vault must succeed via open-file');

        const openPricingFolder = await httpRequest({
            hostname: '127.0.0.1',
            port,
            method: 'POST',
            reqPath: '/api/system/open-folder',
            headers: { 'X-Brain-Token': activeToken },
            body: { path: 'config/ai-pricing.json' }
        });
        assert.strictEqual(openPricingFolder.status, 200, 'Usage modal link to config/ai-pricing.json via open-folder must succeed');

        const openOutsideFolder = await httpRequest({
            hostname: '127.0.0.1',
            port,
            method: 'POST',
            reqPath: '/api/system/open-folder',
            headers: { 'X-Brain-Token': activeToken },
            body: { path: tmpOutsideDir }
        });
        assert.strictEqual(openOutsideFolder.status, 403, 'Folder outside vault/linked projects must be blocked with 403');
    } finally {
        fs.rmSync(tmpOutsideDir, { recursive: true, force: true });
        await new Promise((resolve) => handle.close(resolve));
    }
}

async function main() {
    await testSecretSanitizerAndMcpQuarantine();
    await testHttpZeroTrustSurface();
    console.log('✅ All ADR-G015 Phase 0 security tests (loopback dual-stack, DNS rebinding, CSRF/Origin, X-Brain-Token rotation, dotfile guard, open-file RCE block, secret sanitizer, MCP [status: unreviewed] & PROJECT.md immutability) passed!');
}

main().catch((err) => {
    console.error('❌ test-security failed:', err);
    process.exit(1);
});
