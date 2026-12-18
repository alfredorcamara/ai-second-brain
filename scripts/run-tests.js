#!/usr/bin/env node
'use strict';
/**
 * AI SECOND BRAIN — Unified Test Runner (Zero Dependencies)
 * Descobre e executa todas as suítes `scripts/test-*.js` + self-tests MCP/ACP.
 */

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const SCRIPTS_DIR = __dirname;

const testFiles = fs.readdirSync(SCRIPTS_DIR)
    .filter(f => /^test-.*\.js$/i.test(f))
    .sort()
    .map(f => ({ name: f, args: [path.join(SCRIPTS_DIR, f)] }));

const selfTests = [
    { name: 'brain-mcp.js --self-test', args: [path.join(SCRIPTS_DIR, 'brain-mcp.js'), '--self-test'], quiet: true },
    { name: 'brain-acp-proxy.js --self-test', args: [path.join(SCRIPTS_DIR, 'brain-acp-proxy.js'), '--self-test'], quiet: true }
];

const allSuites = [...testFiles, ...selfTests];
let passed = 0;
let failed = 0;

console.log(`\n🧪 AI Second Brain — Executando ${allSuites.length} verificações...\n`);

for (const suite of allSuites) {
    const res = spawnSync(process.execPath, suite.args, {
        encoding: 'utf-8',
        stdio: suite.quiet ? ['ignore', 'pipe', 'pipe'] : 'inherit'
    });

    if (res.status === 0) {
        passed++;
        if (suite.quiet) {
            console.log(`✅ ${suite.name} OK`);
        }
    } else {
        failed++;
        console.error(`❌ FALHA em ${suite.name} (exit code ${res.status})`);
        if (suite.quiet && res.stderr) console.error(res.stderr);
    }
}

console.log(`\n📊 Resultado: ${passed}/${allSuites.length} aprovados${failed > 0 ? ` · ${failed} falha(s)` : ''}.\n`);
process.exit(failed > 0 ? 1 : 0);
