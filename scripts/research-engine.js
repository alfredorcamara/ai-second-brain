/**
 * AI SECOND BRAIN — Research Lab Execution Engine
 * Motor autônomo de varredura, síntese e catalogação de conhecimento em Markdown
 */

const fs = require('fs');
const path = require('path');
const aiGateway = require('./ai-gateway');
const { resolveLang } = require('./ai-error-decision-provider');
const usageLedger = require('./usage-ledger');

const ROOT_DIR = path.resolve(__dirname, '..');

// Mapa de pesquisas em execução no momento para evitar concorrência desordenada
const activeRuns = new Map();

/**
 * Lê o contexto do projeto (PROJECT.md + ARCHITECTURE.md)
 */
function getProjectContext(projectName) {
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

    return parts.length > 0 ? parts.join('\n\n') : `Projeto: ${projectName}`;
}

/**
 * Normaliza um título em slug de arquivo seguro
 */
function slugify(text) {
    return text.toLowerCase()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .substring(0, 50);
}

/**
 * Executa a pesquisa completa para um laboratório específico
 * @param {string} projectName - Nome do projeto
 * @param {string} slug - Slug da pesquisa
 * @param {Function} onProgress - Callback de progresso opcional
 * @returns {Promise<Object>} Resultado da execução
 */
async function runResearchLab(projectName, slug, onProgress = () => {}, options = {}) {
    const lang = resolveLang(options.lang);
    const isEn = lang === 'en';
    const runKey = `${projectName}:${slug}`;
    if (activeRuns.has(runKey)) {
        return {
            running: true,
            message: isEn ? 'Research is already in progress.' : 'Pesquisa já está em andamento.'
        };
    }

    const researchDir = path.join(ROOT_DIR, 'projects', projectName, 'RESEARCH', slug);
    const metaPath = path.join(researchDir, '_meta.json');
    const overviewPath = path.join(researchDir, 'OVERVIEW.md');
    const knowledgeDir = path.join(researchDir, 'knowledge');
    const actionableDir = path.join(researchDir, 'actionable');

    if (!fs.existsSync(metaPath)) {
        const notFoundErr = new Error(
            isEn
                ? `Research lab '${slug}' not found in project '${projectName}'.`
                : `Laboratório '${slug}' não encontrado no projeto '${projectName}'.`
        );
        notFoundErr.statusCode = 404;
        throw notFoundErr;
    }

    fs.mkdirSync(knowledgeDir, { recursive: true });
    fs.mkdirSync(actionableDir, { recursive: true });

    let meta = JSON.parse(fs.readFileSync(metaPath, 'utf-8'));
    meta.status = 'in-progress';
    meta.startedAt = new Date().toISOString();
    fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2), 'utf-8');

    activeRuns.set(runKey, { startTime: Date.now(), currentStep: 'Iniciando varredura' });

    try {
        const projectContext = getProjectContext(projectName);
        const mainTopic = meta.topic || slug;
        const definition = meta.definition || '';

        console.log(`🚀 [Research Engine] Iniciando pesquisa autônoma: "${mainTopic}" (${projectName})`);
        onProgress({
            step: 'decomposing',
            message: isEn ? 'Mapping subtopics tree with AI...' : 'Mapeando árvore de subtópicos com IA...'
        });

        // 1. Decomposição de tópicos (se não existir em meta)
        let subtopics = meta.subtopics || [];
        if (subtopics.length === 0) {
            const decResult = await aiGateway.decomposeResearchTopic(definition, projectContext, { lang, project: projectName });
            subtopics = decResult.subtopics || [];
            meta.subtopics = subtopics;
            meta.researchDepth = decResult.researchDepth;
            fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2), 'utf-8');
            onProgress({
                step: 'decomposed',
                total: subtopics.length,
                subtopics: subtopics,
                message: isEn
                    ? `${subtopics.length} subtopics mapped by AI.`
                    : `${subtopics.length} subtópicos mapeados pela IA.`
            });
        }

        console.log(`📋 [Research Engine] ${subtopics.length} subtópicos a pesquisar e catalogar`);

        const generatedFiles = [];
        let index = 1;
        let runConsumedTokens = 0;
        let runReusedFiles = 0;
        let runReusedTokens = 0;
        const pendingReuses = [];
        let reusesFlushed = false;

        // Mantém _meta.json sempre sincronizado com os arquivos reais no disco (evita dessincronia em falhas parciais)
        const persistIncrementalMeta = () => {
            try {
                const byPath = new Map();
                for (const prev of (meta.generatedFiles || [])) {
                    if (prev && prev.path && fs.existsSync(path.join(researchDir, prev.path))) {
                        byPath.set(prev.path, prev);
                    }
                }
                for (const curr of generatedFiles) {
                    if (curr && curr.path) {
                        byPath.set(curr.path, curr);
                    }
                }
                meta.generatedFiles = Array.from(byPath.values());
                meta.generatedFilesCount = meta.generatedFiles.length;
                meta.lastUpdated = new Date().toISOString();
                fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2), 'utf-8');
            } catch (_) { }
        };

        const flushPendingReuses = ({ withDedupe = false } = {}) => {
            if (reusesFlushed || pendingReuses.length === 0) return;
            reusesFlushed = true;
            const cfgNow = (aiGateway.getConfig ? aiGateway.getConfig() : null) || {};
            for (const item of pendingReuses) {
                usageLedger.recordSaving({
                    strategy: 'research-reuse',
                    confidence: 'measured',
                    provider: cfgNow.provider || 'local',
                    providerName: cfgNow.providerName || cfgNow.provider || 'AI',
                    model: cfgNow.model || '',
                    stage: 'research-reuse',
                    project: projectName,
                    savedTokens: item.savedTokens,
                    detail: item.fileSlug,
                    dedupeKey: withDedupe ? `${projectName}:${slug}:${item.fileSlug}` : null
                });
            }
        };

        // 2. Síntese e geração dos arquivos .md para cada subtópico
        for (const st of subtopics) {
            const isActionable = st.layer === 'actionable' || 
                                (st.title || '').toLowerCase().includes('implement') || 
                                (st.title || '').toLowerCase().includes('código') || 
                                (st.title || '').toLowerCase().includes('code') || 
                                (st.title || '').toLowerCase().includes('schema');

            const targetDir = isActionable ? actionableDir : knowledgeDir;
            const targetFolderRel = isActionable ? 'actionable' : 'knowledge';
            const fileNum = String(index).padStart(2, '0');
            const fileSlug = `${fileNum}-${slugify(st.slug || st.title)}.md`;
            const filePath = path.join(targetDir, fileSlug);
            const relFilePath = `${targetFolderRel}/${fileSlug}`;

            // Se o arquivo já existe no disco com conteúdo válido, reaproveita (resumabilidade)
            if (fs.existsSync(filePath) && fs.statSync(filePath).size > 150) {
                console.log(`⏩ [Research Engine] [${index}/${subtopics.length}] Subtópico já catalogado: ${fileSlug}. Reaproveitando.`);
                let savedTokens = 0;
                try {
                    const existingMd = fs.readFileSync(filePath, 'utf-8');
                    const tokMatch = existingMd.match(/^tokens:\s*(\d+)/m);
                    savedTokens = tokMatch ? parseInt(tokMatch[1], 10) : Math.max(250, Math.round(existingMd.length / 4));
                } catch (_) {
                    savedTokens = 800;
                }
                // Acumula para gravar no ledger somente se houver progresso real (evita inflação em retries)
                pendingReuses.push({ savedTokens, fileSlug });
                runReusedFiles++;
                runReusedTokens += savedTokens;

                generatedFiles.push({
                    title: st.title,
                    description: st.description || '',
                    layer: targetFolderRel,
                    path: relFilePath,
                    file: fileSlug,
                    tokens: 0,
                    savedTokens,
                    reused: true
                });
                persistIncrementalMeta();
                onProgress({
                    step: 'file-generated',
                    current: index,
                    total: subtopics.length,
                    subtopic: st.title,
                    layer: targetFolderRel,
                    file: fileSlug,
                    path: relFilePath,
                    reused: true,
                    message: isEn
                        ? `[${index}/${subtopics.length}] Subtopic already cataloged: ${st.title}`
                        : `[${index}/${subtopics.length}] Subtópico catalogado: ${st.title}`
                });
                index++;
                continue;
            }

            onProgress({
                step: 'synthesizing',
                current: index,
                total: subtopics.length,
                subtopic: st.title,
                layer: targetFolderRel,
                message: isEn
                    ? `[${index}/${subtopics.length}] Researching and generating: ${st.title}`
                    : `[${index}/${subtopics.length}] Pesquisando e gerando: ${st.title}`
            });

            console.log(`✍️ [Research Engine] [${index}/${subtopics.length}] Gerando com IA: ${st.title} (${targetFolderRel})`);

            // Chama a IA para sintetizar o conteúdo técnico
            const synthResult = await aiGateway.synthesizeSubtopic(
                { ...st, layer: targetFolderRel },
                mainTopic,
                projectContext,
                { lang, project: projectName }
            );

            const activeCfg = (aiGateway.getConfig ? aiGateway.getConfig() : null) || {};
            const resolvedModel = synthResult.model || activeCfg.model || (isEn ? 'active-model' : 'modelo-ativo');
            const resolvedProvider = synthResult.provider || activeCfg.providerName || activeCfg.provider || (isEn ? 'AI' : 'IA');
            const totalSubTokens = synthResult.usage?.total_tokens || 0;
            runConsumedTokens += totalSubTokens;
            const dateLocale = isEn ? 'en-US' : 'pt-BR';
            const footerBlock = isEn
                ? `> 🧠 Document autonomously generated by **Research Lab — AI Second Brain**.  \n> Context: \`${projectName}\` &middot; Date: ${new Date().toLocaleDateString(dateLocale)}`
                : `> 🧠 Documento gerado autonomamente pelo **Research Lab — AI Second Brain**.  \n> Contexto: \`${projectName}\` &middot; Data: ${new Date().toLocaleDateString(dateLocale)}`;

            // Adiciona cabeçalho e metadados no markdown
            const fileContent = `---
topic: "${mainTopic}"
subtopic: "${st.title}"
layer: "${targetFolderRel}"
language: "${lang}"
created: "${new Date().toISOString()}"
model: "${resolvedModel}"
provider: "${resolvedProvider}"
tokens: ${totalSubTokens}
---

${synthResult.content}

---
${footerBlock}
`;

            fs.writeFileSync(filePath, fileContent, 'utf-8');
            // Houve progresso real nesta execução: contabiliza integralmente os arquivos reaproveitados (sem trava de 24h)
            flushPendingReuses({ withDedupe: false });

            generatedFiles.push({
                title: st.title,
                description: st.description || '',
                layer: targetFolderRel,
                path: relFilePath,
                file: fileSlug,
                tokens: synthResult.usage?.total_tokens || 0
            });
            persistIncrementalMeta();

            onProgress({
                step: 'file-generated',
                current: index,
                total: subtopics.length,
                subtopic: st.title,
                layer: targetFolderRel,
                file: fileSlug,
                path: relFilePath,
                reused: false,
                message: isEn
                    ? `✓ [${index}/${subtopics.length}] Generated: ${st.title}`
                    : `✓ [${index}/${subtopics.length}] Gerado: ${st.title}`
            });

            index++;

            // Pausa estratégica de 6 segundos entre requisições para respeitar cadência de cota/TPM
            if (index <= subtopics.length) {
                console.log(`⏱️ [Research Engine] Aguardando 6s para cadência de requisições de IA (${resolvedProvider})...`);
                await new Promise(r => setTimeout(r, 6000));
            }
        }

        // Se a pesquisa concluiu sem gerar nada novo (100% já pronto), aplica deduplicação 1x/dia contra cliques ociosos
        flushPendingReuses({ withDedupe: true });

        // 3. Atualiza o OVERVIEW.md consolidando o mapa neural (no idioma do projeto)
        const knowledgeItems = generatedFiles.filter(f => f.layer === 'knowledge');
        const actionableItems = generatedFiles.filter(f => f.layer === 'actionable');
        const formattedDate = new Date().toLocaleDateString(isEn ? 'en-US' : 'pt-BR');

        let overviewMd = `# 🔬 ${mainTopic}\n\n`;
        if (isEn) {
            overviewMd += `> **Knowledge Lab Completed**  \n`;
            overviewMd += `> Project: **${projectName}** &middot; Last updated: ${formattedDate}\n\n`;
            overviewMd += `## Research Brief (Living Prompt)\n\n${definition}\n\n`;
            overviewMd += `## Status: 🟢 Research Completed & Cataloged\n\n`;
            overviewMd += `---\n\n`;

            overviewMd += `## 📘 Layer 1: Theoretical & Conceptual Knowledge (\`knowledge/\`)\n\n`;
            if (knowledgeItems.length === 0) {
                overviewMd += `*No theoretical documents cataloged.*\n\n`;
            } else {
                knowledgeItems.forEach(item => {
                    overviewMd += `- [**${item.title}**](${item.path})\n  *${item.description}*\n`;
                });
                overviewMd += `\n`;
            }

            overviewMd += `## 🛠️ Layer 2: Practical Specifications & Code (\`actionable/\`)\n\n`;
            if (actionableItems.length === 0) {
                overviewMd += `*No practical specifications cataloged.*\n\n`;
            } else {
                actionableItems.forEach(item => {
                    overviewMd += `- [**${item.title}**](${item.path})\n  *${item.description}*\n`;
                });
                overviewMd += `\n`;
            }

            overviewMd += `---\n\n`;
            overviewMd += `*All files above are connected to the project's 3D Neural Graph in AI Second Brain.*\n`;
        } else {
            overviewMd += `> **Laboratório de Conhecimento Concluído**  \n`;
            overviewMd += `> Projeto: **${projectName}** &middot; Última atualização: ${formattedDate}\n\n`;
            overviewMd += `## Briefing da Pesquisa (Prompt Vivo)\n\n${definition}\n\n`;
            overviewMd += `## Status: 🟢 Pesquisa Concluída & Catalogada\n\n`;
            overviewMd += `---\n\n`;

            overviewMd += `## 📘 Camada 1: Conhecimento Teórico & Conceitual (\`knowledge/\`)\n\n`;
            if (knowledgeItems.length === 0) {
                overviewMd += `*Nenhum documento teórico catalogado.*\n\n`;
            } else {
                knowledgeItems.forEach(item => {
                    overviewMd += `- [**${item.title}**](${item.path})\n  *${item.description}*\n`;
                });
                overviewMd += `\n`;
            }

            overviewMd += `## 🛠️ Camada 2: Especificações Práticas & Código (\`actionable/\`)\n\n`;
            if (actionableItems.length === 0) {
                overviewMd += `*Nenhuma especificação prática catalogada.*\n\n`;
            } else {
                actionableItems.forEach(item => {
                    overviewMd += `- [**${item.title}**](${item.path})\n  *${item.description}*\n`;
                });
                overviewMd += `\n`;
            }

            overviewMd += `---\n\n`;
            overviewMd += `*Todos os arquivos acima estão conectados ao Grafo Neural 3D do projeto no AI Second Brain.*\n`;
        }

        fs.writeFileSync(overviewPath, overviewMd, 'utf-8');

        // 4. Salva metadados finais em _meta.json e limpa erros anteriores
        meta.status = 'completed';
        meta.language = lang;
        meta.completedAt = new Date().toISOString();
        meta.lastUpdated = new Date().toISOString();
        meta.generatedFilesCount = generatedFiles.length;
        meta.generatedFiles = generatedFiles;
        delete meta.lastError;
        delete meta.lastErrorCode;
        delete meta.lastRuleId;
        delete meta.failedAt;
        fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2), 'utf-8');

        console.log(`🎉 [Research Engine] Pesquisa "${mainTopic}" finalizada com sucesso! ${generatedFiles.length} arquivos gerados.`);

        onProgress({
            step: 'completed',
            current: subtopics.length,
            total: subtopics.length,
            generatedCount: generatedFiles.length,
            totalTokens: runConsumedTokens,
            reusedCount: runReusedFiles,
            reusedTokens: runReusedTokens,
            message: isEn
                ? `🎉 Research completed successfully! ${generatedFiles.length} files generated.`
                : `🎉 Pesquisa finalizada com sucesso! ${generatedFiles.length} arquivos gerados.`
        });

        return {
            success: true,
            topic: mainTopic,
            slug,
            generatedCount: generatedFiles.length,
            knowledgeCount: knowledgeItems.length,
            actionableCount: actionableItems.length,
            totalTokens: runConsumedTokens,
            reusedCount: runReusedFiles,
            reusedTokens: runReusedTokens,
            files: generatedFiles
        };
    } catch (err) {
        meta.status = 'failed';
        meta.lastError = err.message;
        meta.lastErrorCode = err.errorCode || null;
        meta.lastRuleId = err.ruleId || null;
        meta.failedAt = new Date().toISOString();
        try { fs.writeFileSync(metaPath, JSON.stringify(meta, null, 2), 'utf-8'); } catch (_) {}
        throw err;
    } finally {
        activeRuns.delete(runKey);
    }
}

function isResearchRunning(projectName, slug) {
    return activeRuns.has(`${projectName}:${slug}`);
}

module.exports = {
    runResearchLab,
    isResearchRunning
};
