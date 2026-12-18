#!/usr/bin/env node
'use strict';
/**
 * AI SECOND BRAIN — Automated Test Suite for Local ACP Telemetry Proxy
 * Zero dependencies. Uses isolated temp directories so real telemetry is never touched.
 */

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const ROOT_DIR = path.resolve(__dirname, '..');
const usageLedger = require('./usage-ledger');
const bridgeTemplates = require('./bridge-templates');

function runMockAcpProxyTest(tmpDir) {
    return new Promise((resolve, reject) => {
        const telDir = path.join(tmpDir, 'telemetry');
        const mockAgentPath = path.join(tmpDir, 'mock-acp-agent.js');

        // Mock ACP agent emitting initialize + 3 usage_update notifications (including patch & compaction)
        const mockAgentSource = `
            const rl = require('readline').createInterface({ input: process.stdin });
            rl.on('line', (line) => {
                if (!line.trim()) return;
                const msg = JSON.parse(line);
                if (msg.method === 'initialize') {
                    process.stdout.write(JSON.stringify({
                        jsonrpc: '2.0',
                        id: msg.id,
                        result: { protocolVersion: '1', agentInfo: { name: 'Mock Gemini CLI', version: '1.0' } }
                    }) + '\\n');
                } else if (msg.method === 'session/prompt') {
                    process.stdout.write(JSON.stringify({
                        jsonrpc: '2.0',
                        method: 'session/update',
                        params: {
                            sessionId: 'sess_1',
                            update: { sessionUpdate: 'usage_update', used: 12000, size: 200000, cost: { amount: 0.012, currency: 'USD' } }
                        }
                    }) + '\\n');
                    process.stdout.write(JSON.stringify({
                        jsonrpc: '2.0',
                        method: 'session/update',
                        params: {
                            sessionId: 'sess_1',
                            update: { sessionUpdate: 'usage_update', used: 17500, cost: { amount: 0.019, currency: 'USD' } }
                        }
                    }) + '\\n');
                    process.stdout.write(JSON.stringify({
                        jsonrpc: '2.0',
                        method: 'session/update',
                        params: {
                            sessionId: 'sess_1',
                            update: { sessionUpdate: 'usage_update', used: 4000, cost: { amount: 0.022, currency: 'USD' } }
                        }
                    }) + '\\n');
                    process.stdout.write(JSON.stringify({
                        jsonrpc: '2.0',
                        id: msg.id,
                        result: { stopReason: 'end_turn' }
                    }) + '\\n');
                }
            });
        `;
        fs.writeFileSync(mockAgentPath, mockAgentSource, 'utf-8');

        const child = spawn(process.execPath, [
            path.join(__dirname, 'brain-acp-proxy.js'),
            '--project', 'acp-demo',
            '--agent', 'Gemini CLI (ACP)',
            '--telemetry-dir', telDir,
            '--',
            process.execPath,
            mockAgentPath
        ], { stdio: ['pipe', 'pipe', 'pipe'] });

        let stdout = '';
        let stderr = '';
        child.stdout.on('data', c => { stdout += c.toString('utf-8'); });
        child.stderr.on('data', c => { stderr += c.toString('utf-8'); });
        child.on('error', reject);

        child.stdin.write(JSON.stringify({
            jsonrpc: '2.0',
            id: 1,
            method: 'initialize',
            params: { clientInfo: { name: 'Zed', version: '0.180' } }
        }) + '\n');
        child.stdin.write(JSON.stringify({
            jsonrpc: '2.0',
            id: 2,
            method: 'session/prompt',
            params: { sessionId: 'sess_1', prompt: [{ type: 'text', text: 'Create login form' }] }
        }) + '\n');
        child.stdin.end();

        child.on('close', (code) => {
            try {
                assert.strictEqual(code, 0, `ACP proxy exited with ${code}. stderr: ${stderr}`);
                const lines = stdout.trim().split('\n').filter(Boolean).map(l => JSON.parse(l));
                // Must pass through all 5 JSON-RPC messages untouched (initialize + 3 usage_updates + prompt result)
                assert.strictEqual(lines.length, 5, `Expected 5 passthrough messages, got ${lines.length}`);
                assert.strictEqual(lines[0].result.agentInfo.name, 'Mock Gemini CLI');
                assert.strictEqual(lines[4].result.stopReason, 'end_turn');

                const summary = usageLedger.getSummary({ period: '30d', project: 'acp-demo' }, { telemetryDir: telDir });
                assert.strictEqual(summary.ideAcp.connected, true);
                assert.strictEqual(summary.ideAcp.totalEvents, 3);
                // 12000 + (17500 - 12000 = 5500) + 4000 (compaction) = 21500
                assert.strictEqual(summary.ideAcp.totalTokens, 21500);
                assert.strictEqual(summary.totals.consumedTokens, 21500);
                // 0.012 + 0.007 + 0.003 = 0.022
                assert(Math.abs(summary.ideAcp.totalCostUsd - 0.022) < 0.00001, `Expected 0.022 USD, got ${summary.ideAcp.totalCostUsd}`);
                assert.strictEqual(summary.ideAcp.agents[0].name, 'Gemini CLI (ACP)');
                assert.deepStrictEqual(summary.ideAcp.projects, ['acp-demo']);

                // Verify zero prompts stored in telemetry JSONL
                const rawJsonl = fs.readFileSync(
                    path.join(telDir, fs.readdirSync(telDir).find(f => f.endsWith('.jsonl'))),
                    'utf-8'
                );
                assert(!rawJsonl.includes('Create login form'), 'Telemetry must NEVER store prompts');

                const exported = usageLedger.exportCsv({ period: '30d', project: 'acp-demo' }, { telemetryDir: telDir });
                assert(exported.csv.includes('ide-acp'), 'CSV export must include ide-acp records');

                resolve();
            } catch (err) {
                reject(err);
            }
        });
    });
}

async function main() {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'brain-acp-suite-'));
    try {
        // 1. Validate ACP presets
        const presets = bridgeTemplates.buildIdeAcpPresets({ rootDir: ROOT_DIR, projectName: 'acp-demo' });
        for (const id of ['zed-acp', 'jetbrains-acp', 'claude-code-acp', 'gemini-cli-acp', 'codex-acp']) {
            assert(presets[id], `Missing ACP preset: ${id}`);
            assert(presets[id].commandLine.includes('brain-acp-proxy.js'), `Preset ${id} commandLine must invoke brain-acp-proxy.js`);
            assert(presets[id].config && presets[id].config.agent_servers, `Preset ${id} must have agent_servers`);
        }
        assert.strictEqual(presets['zed-acp'].canAutoWrite, true);
        assert.strictEqual(presets['zed-acp'].supportsComments, true);
        assert.strictEqual(presets['jetbrains-acp'].canAutoWrite, true);
        assert.strictEqual(presets['jetbrains-acp'].supportsComments, false);

        // 2. Test safe Zed JSONC merge (with existing comments + trailing comma + .bak backup) & removal
        const zedFile = path.join(tmpDir, 'zed-settings.json');
        fs.writeFileSync(zedFile, `// User comment\n{\n  "theme": "One Dark",\n  "agent_servers": {\n    "Custom Agent": { "command": "my-agent", "args": [] },\n  },\n}\n`, 'utf-8');
        const wz = bridgeTemplates.writeIdeAcpConfig({
            projectName: 'acp-demo',
            rootDir: ROOT_DIR,
            ideId: 'zed-acp',
            targetFileOverride: zedFile
        });
        assert.strictEqual(wz.merged, true);
        assert.strictEqual(wz.backupCreated, true);
        assert(fs.existsSync(`${zedFile}.ai-second-brain.bak`), 'Zed backup must be created');
        const zedRaw = fs.readFileSync(zedFile, 'utf-8');
        assert(zedRaw.startsWith('// Configurado pelo AI Second Brain'), 'Zed file must include identifying comment');
        const zedParsed = JSON.parse(bridgeTemplates.stripJsonComments(zedRaw));
        assert.strictEqual(zedParsed.theme, 'One Dark');
        assert(zedParsed.agent_servers['Custom Agent'], 'Must preserve existing Zed agent');
        assert(zedParsed.agent_servers['Claude Code (AI Second Brain)'], 'Must add Claude Code (AI Second Brain)');

        const rz = bridgeTemplates.removeIdeAcpConfig({
            projectName: 'acp-demo',
            rootDir: ROOT_DIR,
            ideId: 'zed-acp',
            targetFileOverride: zedFile
        });
        assert.strictEqual(rz.removed, true);
        const zedAfterRm = JSON.parse(bridgeTemplates.stripJsonComments(fs.readFileSync(zedFile, 'utf-8')));
        assert(zedAfterRm.agent_servers['Custom Agent'], 'Must preserve Custom Agent on remove');
        assert(!zedAfterRm.agent_servers['Claude Code (AI Second Brain)'], 'Must remove AI Second Brain agent');

        // 3. Test strict JSON for JetBrains (no // comment)
        const jbFile = path.join(tmpDir, 'acp.json');
        bridgeTemplates.writeIdeAcpConfig({
            projectName: 'acp-demo',
            rootDir: ROOT_DIR,
            ideId: 'jetbrains-acp',
            targetFileOverride: jbFile
        });
        const jbRaw = fs.readFileSync(jbFile, 'utf-8');
        assert(!jbRaw.startsWith('//'), 'JetBrains acp.json must be strict JSON without // comments');
        const jbParsed = JSON.parse(jbRaw);
        assert(jbParsed.agent_servers['Gemini CLI (AI Second Brain)'], 'JetBrains must contain Gemini CLI (AI Second Brain)');

        // 4. Test automatic project detection from ACP session/new `cwd` (global Zed/JetBrains mode)
        const fakeProjectsRoot = path.join(tmpDir, 'projects');
        const fakeProjDir = path.join(fakeProjectsRoot, 'OmniHealth_AI');
        fs.mkdirSync(path.join(fakeProjDir, 'src'), { recursive: true });
        const acpProxyMod = require('./brain-acp-proxy');
        assert.strictEqual(acpProxyMod.resolveProjectFromCwd(fakeProjDir, fakeProjectsRoot), 'OmniHealth_AI');
        assert.strictEqual(acpProxyMod.resolveProjectFromCwd(path.join(fakeProjDir, 'src'), fakeProjectsRoot), 'OmniHealth_AI');
        assert(!presets['zed-acp'].config.agent_servers['Claude Code (AI Second Brain)'].args.includes('--project'), 'Global Zed config must auto-detect project via cwd');

        // 5. End-to-end stdio transparent proxy + usage_update delta tracking
        await runMockAcpProxyTest(tmpDir);

        console.log('✅ All brain-acp-proxy, usage_update delta/compaction, presets, privacy, and CSV tests passed!');
    } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
    }
}

main().catch((err) => {
    console.error('❌ test-brain-acp failed:', err);
    process.exit(1);
});
