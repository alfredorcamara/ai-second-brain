#!/usr/bin/env node
'use strict';
/**
 * AI SECOND BRAIN — Automated Test Suite for Local MCP Server & IDE Integration
 * Zero dependencies. Uses isolated temp directories so real telemetry/projects are never touched.
 */

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn } = require('child_process');

const ROOT_DIR = path.resolve(__dirname, '..');
const usageLedger = require('./usage-ledger');
const bridgeTemplates = require('./bridge-templates');
const brainMcp = require('./brain-mcp');

function runStdioHandshake() {
    return new Promise((resolve, reject) => {
        const child = spawn(process.execPath, [path.join(__dirname, 'brain-mcp.js')], {
            stdio: ['pipe', 'pipe', 'pipe']
        });

        let stdout = '';
        let stderr = '';
        child.stdout.on('data', chunk => { stdout += chunk.toString('utf-8'); });
        child.stderr.on('data', chunk => { stderr += chunk.toString('utf-8'); });
        child.on('error', reject);

        child.stdin.write(JSON.stringify({
            jsonrpc: '2.0',
            id: 1,
            method: 'initialize',
            params: {
                protocolVersion: '2024-11-05',
                clientInfo: { name: 'Visual Studio Code', version: '1.99.0' }
            }
        }) + '\n');
        child.stdin.write(JSON.stringify({
            jsonrpc: '2.0',
            method: 'notifications/initialized'
        }) + '\n');
        child.stdin.write(JSON.stringify({
            jsonrpc: '2.0',
            id: 2,
            method: 'ping',
            params: {}
        }) + '\n');
        child.stdin.write(JSON.stringify({
            jsonrpc: '2.0',
            id: 3,
            method: 'tools/list',
            params: {}
        }) + '\n');
        child.stdin.end();

        child.on('close', (code) => {
            try {
                assert.strictEqual(code, 0, `brain-mcp exited with ${code}. stderr: ${stderr}`);
                const responses = stdout.trim().split('\n').filter(Boolean).map(l => JSON.parse(l));
                assert.strictEqual(responses.length, 3, 'Expected 3 JSON-RPC responses (initialize, ping, tools/list)');
                assert.strictEqual(responses[0].result.serverInfo.name, 'ai-second-brain');
                assert.deepStrictEqual(responses[1].result, {});
                assert.strictEqual(responses[2].result.tools.length, 6);
                const toolNames = responses[2].result.tools.map(t => t.name);
                for (const expected of ['get_project_context', 'search_brain', 'get_research_summary', 'check_decision_gate', 'log_dev_session', 'propose_lesson']) {
                    assert(toolNames.includes(expected), `Missing MCP tool: ${expected}`);
                }
                resolve();
            } catch (err) {
                reject(err);
            }
        });
    });
}

async function main() {
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'brain-mcp-suite-'));
    try {
        // 1. Client label normalization
        assert.strictEqual(brainMcp.normalizeClientLabel('Visual Studio Code'), 'VS Code + Copilot');
        assert.strictEqual(brainMcp.normalizeClientLabel('claude-code'), 'Claude');
        assert.strictEqual(brainMcp.normalizeClientLabel('Google Antigravity'), 'Google Antigravity');

        // 2. Telemetry recording & summary aggregation (isolated tmpDir)
        const telDir = path.join(tmpDir, 'telemetry');
        usageLedger.recordIdeMcpEvent({
            client: 'VS Code + Copilot',
            tool: 'get_project_context',
            project: 'demo-crm',
            deliveredTokens: 450,
            baselineTokens: 2150,
            savedTokens: 1700,
            detail: '4 contratos · cadastro'
        }, { telemetryDir: telDir });

        usageLedger.recordIdeMcpEvent({
            client: 'Google Antigravity',
            tool: 'search_brain',
            project: 'demo-crm',
            deliveredTokens: 320,
            baselineTokens: 1520,
            savedTokens: 1200,
            detail: '3 trechos encontrados'
        }, { telemetryDir: telDir });

        const summary = usageLedger.getSummary({ period: '30d' }, { telemetryDir: telDir });
        assert.strictEqual(summary.ideMcp.connected, true);
        assert.strictEqual(summary.ideMcp.totalCalls, 2);
        assert.strictEqual(summary.ideMcp.deliveredTokens, 770);
        assert.strictEqual(summary.ideMcp.savedTokens, 2900);
        assert.strictEqual(summary.ideMcp.clients.length, 2);

        const ideStrat = summary.strategies.find(s => s.id === 'ide-mcp');
        assert(ideStrat && ideStrat.count === 2 && ideStrat.tokens === 2900, 'ide-mcp strategy aggregation mismatch');

        const exported = usageLedger.exportCsv({ period: '30d' }, { telemetryDir: telDir });
        assert(exported.csv.includes('ide-mcp'), 'CSV export must include ide-mcp records');
        assert.strictEqual(exported.count, 2);

        // 3. Presets alignment with BRIDGES (8 official IDE options)
        const presets = bridgeTemplates.buildIdeMcpPresets({ rootDir: ROOT_DIR, projectName: 'demo-crm' });
        const expectedPresetIds = ['vscode-copilot', 'visual-studio', 'claude-code', 'antigravity', 'cursor', 'windsurf', 'cline', 'agents'];
        for (const id of expectedPresetIds) {
            assert(presets[id], `Missing IDE preset: ${id}`);
            assert(presets[id].bridgeFile, `Missing bridgeFile for preset: ${id}`);
        }
        assert.strictEqual(presets.antigravity.bridgeFile, 'GEMINI.md');
        assert.strictEqual(presets.windsurf.bridgeFile, '.windsurfrules');
        assert.strictEqual(presets.cline.bridgeFile, '.clinerules');
        assert.strictEqual(presets.agents.bridgeFile, 'AGENTS.md');

        // 4. Safe merge & surgical removal (preserving other MCP servers)
        const p1 = path.join(tmpDir, 'proj-merge');
        fs.mkdirSync(path.join(p1, '.vscode'), { recursive: true });
        fs.writeFileSync(path.join(p1, '.vscode', 'mcp.json'), JSON.stringify({
            servers: { 'existing-db-mcp': { command: 'npx', args: ['db-mcp'] } }
        }), 'utf-8');

        const w1 = bridgeTemplates.writeIdeMcpConfig({
            projectDir: p1,
            projectName: 'proj-merge',
            rootDir: ROOT_DIR,
            ideId: 'vscode-copilot'
        });
        assert.strictEqual(w1.merged, true);
        const afterWrite = JSON.parse(fs.readFileSync(path.join(p1, '.vscode', 'mcp.json'), 'utf-8'));
        assert(afterWrite.servers['existing-db-mcp'], 'Existing MCP server must be preserved on write');
        assert(afterWrite.servers['ai-second-brain'], 'ai-second-brain must be added on write');
        const bridgeContent = fs.readFileSync(path.join(p1, '.github', 'copilot-instructions.md'), 'utf-8');
        assert(bridgeContent.includes('get_project_context'), 'Bridge must contain MCP auto-trigger instructions');

        const rm1 = bridgeTemplates.removeIdeMcpConfig({
            projectDir: p1,
            projectName: 'proj-merge',
            rootDir: ROOT_DIR,
            ideId: 'vscode-copilot'
        });
        assert.strictEqual(rm1.removed, true);
        assert.strictEqual(rm1.fileDeleted, false);
        assert.strictEqual(rm1.preservedOthers, true);
        const afterRm1 = JSON.parse(fs.readFileSync(path.join(p1, '.vscode', 'mcp.json'), 'utf-8'));
        assert(afterRm1.servers['existing-db-mcp'], 'Existing MCP server must be preserved on remove');
        assert(!afterRm1.servers['ai-second-brain'], 'ai-second-brain must be removed');
        assert(fs.existsSync(path.join(p1, '.github', 'copilot-instructions.md')), 'Bridge .md must be preserved on remove');

        // 5. Clean deletion when ai-second-brain is the only MCP server
        const p2 = path.join(tmpDir, 'proj-clean');
        fs.mkdirSync(p2, { recursive: true });
        bridgeTemplates.writeIdeMcpConfig({
            projectDir: p2,
            projectName: 'proj-clean',
            rootDir: ROOT_DIR,
            ideId: 'cursor'
        });
        const rm2 = bridgeTemplates.removeIdeMcpConfig({
            projectDir: p2,
            projectName: 'proj-clean',
            rootDir: ROOT_DIR,
            ideId: 'cursor'
        });
        assert.strictEqual(rm2.removed, true);
        assert.strictEqual(rm2.fileDeleted, true);
        assert(!fs.existsSync(path.join(p2, '.cursor', 'mcp.json')), 'Empty .cursor/mcp.json must be deleted');
        assert(!fs.existsSync(path.join(p2, '.cursor')), 'Empty .cursor folder must be removed');

        // 6. Real stdio JSON-RPC 2.0 MCP handshake
        await runStdioHandshake();

        console.log('✅ All brain-mcp, IDE presets, safe merge/remove, telemetry, and stdio JSON-RPC tests passed!');
    } finally {
        fs.rmSync(tmpDir, { recursive: true, force: true });
    }
}

main().catch((err) => {
    console.error('❌ test-brain-mcp failed:', err);
    process.exit(1);
});
