#!/usr/bin/env node
'use strict';

const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');

const aiGateway = require('./ai-gateway');
const { formatAiErrorResponse } = require('./ai-error-decision-provider');
const brainSearch = require('./brain-search');

async function runTests() {
    const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'asb-ask-resilience-'));
    const origChatCompletion = aiGateway.chatCompletion;

    try {
        // Prepara um mini-cofre com 2 documentos reais
        const projDir = path.join(tmpRoot, 'projects', 'demo-api');
        fs.mkdirSync(projDir, { recursive: true });
        fs.writeFileSync(
            path.join(projDir, 'PROJECT.md'),
            '# Demo API\n\n## Visão Geral\nAPI de faturamento usando Fastify e PostgreSQL.\n',
            'utf-8'
        );
        fs.writeFileSync(
            path.join(projDir, 'ARCHITECTURE.md'),
            '# Demo API — Arquitetura\n\n## Decisões\nUso de fila Redis para processamento assíncrono de faturamento.\n',
            'utf-8'
        );

        // 1. Falha transitória na Etapa 2 (429 Rate Limit): deve preservar 100% das fontes da Etapa 1
        aiGateway.chatCompletion = async () => {
            const err = new Error('429 Too Many Requests: Rate limit reached. Try again in 25s');
            err.statusCode = 429;
            err.retryAfter = 25;
            err.providerName = 'Groq';
            throw err;
        };

        let caughtErr = null;
        try {
            await brainSearch.askBrain(tmpRoot, 'faturamento Fastify Redis', { projectName: 'demo-api' });
        } catch (err) {
            caughtErr = err;
        }

        assert(caughtErr, 'Deve lançar erro quando a IA falha na Etapa 2');
        assert(Array.isArray(caughtErr.partialSources) && caughtErr.partialSources.length >= 2, 'Deve preservar partialSources da Etapa 1');
        assert.strictEqual(caughtErr.stage, 'ask-brain');

        // 2. Diagnóstico JEV em 429 deve habilitar autoRetry com Retry-After real (25s)
        const formatted429 = formatAiErrorResponse(caughtErr, { lang: 'pt', stage: 'ask-brain', provider: 'groq', providerName: 'Groq' });
        assert.strictEqual(formatted429.statusCode, 429);
        assert.strictEqual(formatted429.body.autoRetry.enabled, true, '429 deve habilitar auto-retomada');
        assert.strictEqual(formatted429.body.autoRetry.seconds, 25, 'Deve respeitar Retry-After de 25s');

        // 3. Diagnóstico JEV em 402 (sem créditos) NÃO deve habilitar autoRetry
        const err402 = new Error('402 Payment Required: insufficient credits on account');
        err402.statusCode = 402;
        const formatted402 = formatAiErrorResponse(err402, { lang: 'pt', stage: 'ask-brain', provider: 'openrouter', providerName: 'OpenRouter' });
        assert.strictEqual(formatted402.body.autoRetry.enabled, false, '402 sem créditos não deve fazer auto-retry');
        assert(formatted402.body.targetActions.includes('OPEN_AI_SETTINGS'), '402 deve sugerir abrir configurações de IA');

        // 4. Retomada da Etapa 2 com preRetrievedSources (pula Etapa 1 e retorna resumedFromStage1: true)
        aiGateway.chatCompletion = async () => ({
            content: 'A Demo API usa Fastify, PostgreSQL e fila Redis para faturamento ([PROJECT.md](projects/demo-api/PROJECT.md)).',
            model: 'llama-3.3-70b-versatile',
            provider: 'groq',
            usage: { prompt_tokens: 120, completion_tokens: 40, total_tokens: 160 }
        });

        const resumed = await brainSearch.askBrain(tmpRoot, 'faturamento Fastify Redis', {
            projectName: 'demo-api',
            preRetrievedSources: caughtErr.partialSources
        });
        assert.strictEqual(resumed.success, true);
        assert.strictEqual(resumed.resumedFromStage1, true, 'Deve indicar que retomou direto da Etapa 2');
        assert.strictEqual(resumed.sources.length, caughtErr.partialSources.length, 'Deve manter as mesmas fontes preservadas');
        assert(resumed.answer.includes('Fastify'), 'Deve conter a resposta sintetizada');

        console.log('✅ All 4 Ask-the-Brain resilience tests (Stage-1 preservation, JEV 429 autoRetry, JEV 402 no-loop, Stage-2 resume) passed!');
    } finally {
        aiGateway.chatCompletion = origChatCompletion;
        fs.rmSync(tmpRoot, { recursive: true, force: true });
    }
}

runTests().catch((err) => {
    console.error('❌ Falha nos testes de resiliência do Ask the Brain:', err);
    process.exit(1);
});
