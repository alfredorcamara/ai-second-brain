// ═══════════════════════════════════════════════════
// AI SECOND BRAIN — Main Application Controller
// Fully dynamic: connects to Vault, Live Server & Markdown
// ═══════════════════════════════════════════════════

// ── State ─────────────────────────────────────────
let currentView = 'dashboard'; // dashboard | graph | doc
let currentPath = null;
let graph = null;
let sidebarCollapsed = false;

// ── Toast Notification System ─────────────────────
function showToast(message, type = 'info', duration = 4000) {
    let container = document.getElementById('globalToastContainer');
    if (!container) {
        container = document.createElement('div');
        container.id = 'globalToastContainer';
        container.className = 'toast-container';
        document.body.appendChild(container);
    }

    const toast = document.createElement('div');
    toast.className = `toast-item toast-${type}`;

    let icon = 'ℹ️';
    if (type === 'success') icon = '✅';
    if (type === 'error') icon = '❌';

    toast.innerHTML = `<span style="font-size: 16px;">${icon}</span><span style="flex: 1; line-height: 1.4;">${message}</span>`;
    container.appendChild(toast);

    setTimeout(() => {
        toast.classList.add('toast-hiding');
        setTimeout(() => {
            if (container.contains(toast)) container.removeChild(toast);
        }, 250);
    }, duration);
}

// ── Environment Detection & Online Demo Protection ─────
function isLocalEnvironment() {
    return window.location.hostname === 'localhost' ||
        window.location.hostname === '127.0.0.1' ||
        window.location.hostname === '::1';
}
window.isLocalEnvironment = isLocalEnvironment;

function showOnlineDemoNotice(actionName = 'esta ação') {
    showToast(`🌐 Modo Demonstração Online: Para ${actionName}, execute o projeto localmente com "npm start".`, 'warning', 6000);
}
window.showOnlineDemoNotice = showOnlineDemoNotice;

// ── AI Engine Support & Agnostic Architecture ──────
const AI_ENGINES = {
    antigravity: {
        id: 'antigravity',
        name: 'GOOGLE ANTIGRAVITY',
        label: 'Google Antigravity',
        icon: '🪐',
        gradient: 'linear-gradient(135deg, #7c3aed, #4f46e5)',
        border: '1px solid rgba(139, 92, 246, 0.5)',
        shadow: '0 4px 16px rgba(124, 58, 237, 0.35)',
        bridgeFile: 'GEMINI.md'
    },
    cursor: {
        id: 'cursor',
        name: 'CURSOR AI',
        label: 'Cursor AI',
        icon: '⚡',
        gradient: 'linear-gradient(135deg, #0284c7, #06b6d4)',
        border: '1px solid rgba(14, 165, 233, 0.5)',
        shadow: '0 4px 16px rgba(14, 165, 233, 0.35)',
        bridgeFile: '.cursorrules'
    },
    claude: {
        id: 'claude',
        name: 'CLAUDE CODE',
        label: 'Claude Code',
        icon: '🤖',
        gradient: 'linear-gradient(135deg, #d97706, #ea580c)',
        border: '1px solid rgba(234, 88, 12, 0.5)',
        shadow: '0 4px 16px rgba(234, 88, 12, 0.35)',
        bridgeFile: 'CLAUDE.md'
    },
    windsurf: {
        id: 'windsurf',
        name: 'WINDSURF CASCADE',
        label: 'Windsurf (Cascade)',
        icon: '🏄',
        gradient: 'linear-gradient(135deg, #0d9488, #10b981)',
        border: '1px solid rgba(16, 185, 129, 0.5)',
        shadow: '0 4px 16px rgba(16, 185, 129, 0.35)',
        bridgeFile: '.windsurfrules'
    },
    copilot: {
        id: 'copilot',
        name: 'GITHUB COPILOT',
        label: 'GitHub Copilot',
        icon: '🐙',
        gradient: 'linear-gradient(135deg, #24292f, #334155)',
        border: '1px solid rgba(148, 163, 184, 0.4)',
        shadow: '0 4px 16px rgba(0, 0, 0, 0.45)',
        bridgeFile: '.github/copilot-instructions.md'
    },
    cline: {
        id: 'cline',
        name: 'ROO CODE / CLINE',
        label: 'Roo Code / Cline',
        icon: '🦾',
        gradient: 'linear-gradient(135deg, #6366f1, #db2777)',
        border: '1px solid rgba(219, 39, 119, 0.5)',
        shadow: '0 4px 16px rgba(219, 39, 119, 0.35)',
        bridgeFile: '.clinerules'
    },
    universal: {
        id: 'universal',
        name: 'AI AGENT LAYER',
        label: 'Universal (Agnóstico)',
        icon: '🌐',
        gradient: 'linear-gradient(135deg, #4f46e5, #06b6d4)',
        border: '1px solid rgba(99, 102, 241, 0.5)',
        shadow: '0 4px 16px rgba(99, 102, 241, 0.35)',
        bridgeFile: 'UNIVERSAL'
    }
};

function getSelectedAiEngine() {
    return localStorage.getItem('selectedAiEngine') || 'antigravity';
}

function onAiEngineChange(engineKey, silent = false) {
    const engine = AI_ENGINES[engineKey] || AI_ENGINES.universal;
    localStorage.setItem('selectedAiEngine', engineKey);

    // Grava escolha no disco em brain.config.json
    fetch('/api/engine/select', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ engineKey, engine })
    }).catch(e => console.warn('Não foi possível gravar brain.config.json no disco:', e));

    const selectEl = document.getElementById('aiEngineSelect');
    if (selectEl && selectEl.value !== engineKey) {
        selectEl.value = engineKey;
    }

    const box = document.getElementById('archPrimaryBox');
    const iconEl = document.getElementById('archEngineIcon');
    const nameEl = document.getElementById('archEngineName');

    if (box) {
        box.style.background = engine.gradient;
        box.style.border = engine.border;
        box.style.boxShadow = engine.shadow;
    }
    if (iconEl) iconEl.textContent = engine.icon;
    if (nameEl) nameEl.textContent = engine.name;

    // Se estiver no Workspace de um projeto, atualiza o botão contextual de ponte
    const bridgeBtn = document.getElementById('pwContextualBridgeBtn');
    if (bridgeBtn) {
        bridgeBtn.innerHTML = `⚡ Gerar Ponte (${engine.label})`;
    }

    if (!silent) {
        // Verifica se há um projeto ativo e se o arquivo de ponte já existe no disco
        const projName = (typeof currentProjectData !== 'undefined' && currentProjectData && currentProjectData.name) ||
            (typeof currentProject !== 'undefined' && currentProject) || null;

        if (projName && engine.bridgeFile && engine.bridgeFile !== 'UNIVERSAL') {
            const files = (window.VAULT && window.VAULT.data && window.VAULT.data.files) || [];
            const fullBridgePath = `projects/${projName}/${engine.bridgeFile}`.toLowerCase();
            const exists = files.some(f => f.path.toLowerCase() === fullBridgePath);

            if (exists) {
                showSecondBrainToast(`✓ ${engine.icon} <strong>${engine.label}</strong> ativo! A ponte <code>${engine.bridgeFile}</code> já está pronta no projeto.`);
            } else {
                // Notificação Proativa com Ação Rápida em 1 Clique!
                showAiBridgePrompt(projName, engineKey);
            }
        } else {
            showSecondBrainToast(`${engine.icon} Motor padrão: <strong>${engine.label}</strong> (Gravado no disco em brain.config.json)!`);
        }
    }
}

function dismissAiBridgePrompt() {
    const el = document.getElementById('aiBridgePromptBanner');
    if (el) {
        el.style.opacity = '0';
        el.style.transform = 'translateY(15px) scale(0.95)';
        el.style.transition = 'all 0.2s ease';
        setTimeout(() => el.remove(), 200);
    }
}

function showAiBridgePrompt(projectName, engineKey) {
    dismissAiBridgePrompt();
    const engine = AI_ENGINES[engineKey];
    if (!engine || !engine.bridgeFile || engine.bridgeFile === 'UNIVERSAL') return;

    const banner = document.createElement('div');
    banner.id = 'aiBridgePromptBanner';
    banner.className = 'ai-bridge-prompt-banner';
    banner.innerHTML = `
        <div class="ai-bridge-prompt-content">
            <span class="ai-bridge-prompt-icon">${engine.icon}</span>
            <div>
                <div class="ai-bridge-prompt-title">Ativar ${engine.label} no projeto?</div>
                <div class="ai-bridge-prompt-desc">
                    O projeto <strong>${projectName}</strong> ainda não possui a ponte <code>${engine.bridgeFile}</code>. Deseja gerá-la agora para a IA começar a obedecer as regras?
                </div>
            </div>
        </div>
        <div class="ai-bridge-prompt-actions">
            <button type="button" class="btn-prompt btn-prompt-secondary" onclick="dismissAiBridgePrompt()">Deixar para depois</button>
            <button type="button" class="btn-prompt btn-prompt-primary" onclick="confirmGenerateBridgeFromPrompt('${projectName}', '${engineKey}')">
                ⚡ Criar ${engine.bridgeFile}
            </button>
        </div>
    `;

    document.body.appendChild(banner);

    setTimeout(() => {
        const b = document.getElementById('aiBridgePromptBanner');
        if (b === banner) dismissAiBridgePrompt();
    }, 15000);
}

async function confirmGenerateBridgeFromPrompt(projectName, engineKey) {
    dismissAiBridgePrompt();
    await generateAiBridge(projectName, engineKey);
    const bridgesList = document.getElementById('pwBridgesList');
    if (bridgesList) {
        bridgesList.innerHTML = renderProjectBridgesChips(projectName);
    }
}

window.showAiBridgePrompt = showAiBridgePrompt;
window.dismissAiBridgePrompt = dismissAiBridgePrompt;
window.confirmGenerateBridgeFromPrompt = confirmGenerateBridgeFromPrompt;
window.onAiEngineChange = onAiEngineChange;
window.getSelectedAiEngine = getSelectedAiEngine;
window.AI_ENGINES = AI_ENGINES;

function openAiEngineHelpModal() {
    const modal = document.getElementById('aiEngineHelpModal');
    if (modal) {
        modal.style.display = 'flex';
        document.body.style.overflow = 'hidden';
    }
}

function closeAiEngineHelpModal() {
    const modal = document.getElementById('aiEngineHelpModal');
    if (modal) {
        modal.style.display = 'none';
        document.body.style.overflow = '';
    }
}

function handleAiEngineHelpBackdropClick(event) {
    if (event.target && event.target.id === 'aiEngineHelpModal') {
        closeAiEngineHelpModal();
    }
}

function openAiDecisionFlowHelpModal(stepId) {
    const modal = document.getElementById('aiDecisionFlowHelpModal');
    if (modal) {
        modal.style.display = 'flex';
        document.body.style.overflow = 'hidden';

        if (stepId) {
            const target = document.getElementById(`aiFlowStep_${stepId}`);
            if (target) {
                setTimeout(() => {
                    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    target.classList.remove('ai-step-highlight-pulse');
                    void target.offsetWidth;
                    target.classList.add('ai-step-highlight-pulse');
                    setTimeout(() => {
                        target.classList.remove('ai-step-highlight-pulse');
                    }, 2400);
                }, 100);
            }
        }
    }
}

function closeAiDecisionFlowHelpModal() {
    const modal = document.getElementById('aiDecisionFlowHelpModal');
    if (modal) {
        modal.style.display = 'none';
        document.body.style.overflow = '';
    }
}

function handleAiDecisionFlowHelpBackdropClick(event) {
    if (event.target && event.target.id === 'aiDecisionFlowHelpModal') {
        closeAiDecisionFlowHelpModal();
    }
}

function openBrainMetricsHelpModal() {
    const modal = document.getElementById('brainMetricsHelpModal');
    if (modal) {
        modal.style.display = 'flex';
        document.body.style.overflow = 'hidden';
    }
}

function closeBrainMetricsHelpModal() {
    const modal = document.getElementById('brainMetricsHelpModal');
    if (modal) {
        modal.style.display = 'none';
        document.body.style.overflow = '';
    }
}

function handleBrainMetricsHelpBackdropClick(event) {
    if (event.target && event.target.id === 'brainMetricsHelpModal') {
        closeBrainMetricsHelpModal();
    }
}

// Suporte à tecla ESC para fechar modais de ajuda e atalhos globais
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        const searchInput = document.getElementById('projSearchInput');
        if (searchInput && document.activeElement === searchInput) {
            clearProjectSearch();
            searchInput.blur();
            return;
        }

        const engineModal = document.getElementById('aiEngineHelpModal');
        if (engineModal && engineModal.style.display === 'flex') {
            closeAiEngineHelpModal();
        }
        const flowModal = document.getElementById('aiDecisionFlowHelpModal');
        if (flowModal && flowModal.style.display === 'flex') {
            closeAiDecisionFlowHelpModal();
        }
        const metricsModal = document.getElementById('brainMetricsHelpModal');
        if (metricsModal && metricsModal.style.display === 'flex') {
            closeBrainMetricsHelpModal();
        }
    } else if ((e.key === '/' || e.code === 'Slash' || e.code === 'NumpadDivide') && (currentView === 'dashboard' || document.getElementById('dashboardOverlay')?.classList.contains('active'))) {
        const activeTag = (document.activeElement && document.activeElement.tagName) || '';
        const isInput = activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT';

        // Verifica se há algum modal aberto no momento
        const isModalOpen = Array.from(document.querySelectorAll('.modal, .brain-dialog-overlay, .ai-welcome-modal')).some(m => {
            return m.style.display === 'flex' || m.style.display === 'block';
        });

        if (!isInput && !isModalOpen) {
            const searchInput = document.getElementById('projSearchInput');
            if (searchInput) {
                e.preventDefault();
                searchInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
                searchInput.focus();
                searchInput.select();
            }
        }
    } else if ((e.key === 'Enter' || e.key === ' ') && e.target && e.target.closest && e.target.closest('.flow-diagram')) {
        const btn = e.target.closest('[role="button"]');
        if (btn) {
            e.preventDefault();
            btn.click();
        }
    }
});

window.openAiEngineHelpModal = openAiEngineHelpModal;
window.closeAiEngineHelpModal = closeAiEngineHelpModal;
window.handleAiEngineHelpBackdropClick = handleAiEngineHelpBackdropClick;

window.openAiDecisionFlowHelpModal = openAiDecisionFlowHelpModal;
window.closeAiDecisionFlowHelpModal = closeAiDecisionFlowHelpModal;
window.handleAiDecisionFlowHelpBackdropClick = handleAiDecisionFlowHelpBackdropClick;

window.openBrainMetricsHelpModal = openBrainMetricsHelpModal;
window.closeBrainMetricsHelpModal = closeBrainMetricsHelpModal;
window.handleBrainMetricsHelpBackdropClick = handleBrainMetricsHelpBackdropClick;

function togglePwBridgePrefixRow() {
    const row = document.getElementById('pwBridgePrefixRow');
    if (!row) return;
    const isHidden = row.style.display === 'none' || !row.style.display;
    row.style.display = isHidden ? 'flex' : 'none';
    if (isHidden) {
        const inp = document.getElementById('pwBridgePrefix');
        if (inp) inp.focus();
    }
}
window.togglePwBridgePrefixRow = togglePwBridgePrefixRow;

function getProjectBridgePrefix(projectName) {
    if (!projectName) return '';
    try {
        return (localStorage.getItem('brainBridgePrefix:' + projectName) || '').trim();
    } catch (_) {
        return '';
    }
}
window.getProjectBridgePrefix = getProjectBridgePrefix;

function setProjectBridgePrefix(projectName, val) {
    if (!projectName) return;
    try {
        const cleaned = String(val || '').trim();
        if (cleaned) localStorage.setItem('brainBridgePrefix:' + projectName, cleaned);
        else localStorage.removeItem('brainBridgePrefix:' + projectName);
    } catch (_) {}
}
window.setProjectBridgePrefix = setProjectBridgePrefix;

async function onProjectBridgePrefixChange(projectName, val) {
    setProjectBridgePrefix(projectName, val);
    if (projectName && currentView === 'project-workspace') {
        await openProjectWorkspace(projectName, 'overview');
    }
}
window.onProjectBridgePrefixChange = onProjectBridgePrefixChange;

function renderProjectBridgesChips(projectName) {
    const files = (window.VAULT && window.VAULT.data && window.VAULT.data.files) || [];
    const prefix = `projects/${projectName}/`;
    const projFiles = files.filter(f => f.path.startsWith(prefix));
    const isCurrentProj = typeof currentProjectData !== 'undefined' && currentProjectData && currentProjectData.name === projectName;
    const govFiles = (isCurrentProj && Array.isArray(currentProjectData.governanceFiles))
        ? currentProjectData.governanceFiles
        : [];
    const bridgeHealthMap = (isCurrentProj && currentProjectData.bridgeHealth && currentProjectData.bridgeHealth.bridges)
        ? currentProjectData.bridgeHealth.bridges
        : null;
    const selectedEngine = (typeof getSelectedAiEngine === 'function') ? getSelectedAiEngine() : 'antigravity';
    const preferredKey = selectedEngine === 'universal' ? 'agents' : selectedEngine;

    const bridges = [
        { key: 'antigravity', ide: 'Antigravity', file: 'GEMINI.md', label: 'GEMINI.md', icon: '🪐' },
        { key: 'copilot', ide: 'GitHub Copilot', file: '.github/copilot-instructions.md', label: 'copilot-instructions.md', icon: '🐙' },
        { key: 'cursor', ide: 'Cursor AI', file: '.cursorrules', label: '.cursorrules', icon: '⚡' },
        { key: 'claude', ide: 'Claude Code', file: 'CLAUDE.md', label: 'CLAUDE.md', icon: '🤖' },
        { key: 'windsurf', ide: 'Windsurf', file: '.windsurfrules', label: '.windsurfrules', icon: '🏄' },
        { key: 'cline', ide: 'Cline / Roo', file: '.clinerules', label: '.clinerules', icon: '🦾' },
        { key: 'agents', ide: 'Padrão Universal', file: 'AGENTS.md', label: 'AGENTS.md', icon: '🌐' }
    ];

    const enriched = bridges.map((b, idx) => {
        const fullPath = `${prefix}${b.file}`;
        const inVault = projFiles.some(f => f.path.toLowerCase() === fullPath.toLowerCase());
        const govMatch = govFiles.find(g => (g.path && g.path.toLowerCase() === fullPath.toLowerCase()) || (g.bridgeKey && g.bridgeKey === b.key));
        const bh = bridgeHealthMap ? bridgeHealthMap[b.key] : null;
        const exists = Boolean((bh && bh.exists) || inVault || govMatch);
        let status = 'up_to_date';
        if (bh && bh.status && bh.status !== 'missing' && bh.status !== 'unknown') {
            status = bh.status;
        } else if (govMatch && govMatch.bridgeStatus) {
            status = govMatch.bridgeStatus;
        }
        const hasCustomTail = Boolean((bh && bh.hasCustomTail) || (govMatch && govMatch.hasCustomTail));
        const hasManualEdits = Boolean((bh && bh.hasManualEdits) || (govMatch && govMatch.hasManualEdits));
        return {
            ...b,
            idx,
            fullPath,
            exists,
            status,
            hasCustomTail,
            hasManualEdits,
            isPreferred: b.key === preferredKey
        };
    });

    // Ordenação inteligente: 1º Ativas no projeto, 2º Motor padrão da Arquitetura, 3º Ordem original
    enriched.sort((a, b) => {
        if (a.exists !== b.exists) return a.exists ? -1 : 1;
        if (a.isPreferred !== b.isPreferred) return a.isPreferred ? -1 : 1;
        return a.idx - b.idx;
    });

    return enriched.map(b => {
        if (b.exists) {
            if (b.status === 'broken') {
                return `
                <div class="pw-bridge-chip broken" onclick="navigateTo('${b.fullPath}')" title="Caminho de contrato inválido em ${b.file}! Clique para visualizar ou em ↻ para corrigir">
                    <span class="pw-bridge-status">⚠️</span>
                    <span class="pw-bridge-icon">${b.icon}</span>
                    <span class="pw-bridge-ide">${b.ide}</span>
                    <code class="pw-bridge-file">${b.label}</code>
                    <span class="pw-bridge-sync broken" onclick="event.stopPropagation(); updateSingleAiBridge('${projectName}', '${b.key}', '${b.label}', ${b.hasManualEdits ? 'true' : 'false'})" title="Corrigir apontamentos de ${b.file} em 1 clique">↻</span>
                    <span class="pw-bridge-del" onclick="event.stopPropagation(); deleteAiBridge('${projectName}', '${b.key}', '${b.label}')" title="Excluir ponte ${b.file} do disco">×</span>
                </div>
                `;
            }
            if (b.status === 'outdated') {
                return `
                <div class="pw-bridge-chip outdated" onclick="navigateTo('${b.fullPath}')" title="Atualização disponível para ${b.file}! Clique para visualizar ou em ↻ para atualizar">
                    <span class="pw-bridge-status">✓</span>
                    <span class="pw-bridge-icon">${b.icon}</span>
                    <span class="pw-bridge-ide">${b.ide}</span>
                    <code class="pw-bridge-file">${b.label}</code>
                    <span class="pw-bridge-sync" onclick="event.stopPropagation(); updateSingleAiBridge('${projectName}', '${b.key}', '${b.label}', ${b.hasManualEdits ? 'true' : 'false'})" title="Atualizar ${b.file} para a versão atual em 1 clique">↻</span>
                    <span class="pw-bridge-del" onclick="event.stopPropagation(); deleteAiBridge('${projectName}', '${b.key}', '${b.label}')" title="Excluir ponte ${b.file} do disco">×</span>
                </div>
                `;
            }
            const activeTip = b.hasCustomTail
                ? `Ponte ativa e atualizada (regras próprias preservadas)! Clique para visualizar ${b.file}`
                : `Ponte ativa! Clique para visualizar ${b.file}`;
            return `
                <div class="pw-bridge-chip active" onclick="navigateTo('${b.fullPath}')" title="${activeTip}">
                    <span class="pw-bridge-status">✓</span>
                    <span class="pw-bridge-icon">${b.icon}</span>
                    <span class="pw-bridge-ide">${b.ide}</span>
                    <code class="pw-bridge-file">${b.label}</code>
                    <span class="pw-bridge-del" onclick="event.stopPropagation(); deleteAiBridge('${projectName}', '${b.key}', '${b.label}')" title="Excluir ponte ${b.file} do disco">×</span>
                </div>
            `;
        } else {
            return `
                <div class="pw-bridge-chip pending" onclick="generateAiBridge('${projectName}', '${b.key}')" title="Clique para gerar ${b.file} (${b.ide})">
                    <span class="pw-bridge-status">+</span>
                    <span class="pw-bridge-icon">${b.icon}</span>
                    <span class="pw-bridge-ide">${b.ide}</span>
                    <code class="pw-bridge-file">${b.label}</code>
                </div>
            `;
        }
    }).join('');
}
window.renderProjectBridgesChips = renderProjectBridgesChips;

async function confirmManualBridgeOverwriteIfNeeded(targetLabel) {
    return await showBrainConfirm({
        title: 'Atualizar Ponte com Edições Manuais?',
        badge: 'PROTEÇÃO DE CUSTOMIZAÇÕES',
        icon: '🛡️',
        danger: false,
        okText: '↻ Atualizar Ponte',
        message: `Detectamos edições manuais nas seções principais de <strong>${targetLabel}</strong>.<br><br><span style="font-size:12px; color:#94a3b8;">Seções extras adicionadas no final do arquivo (ex.: <code>## 6. Regras...</code> ou <code>&lt;!-- CUSTOM RULES --&gt;</code>) são preservadas automaticamente, mas alterações feitas no meio das Seções 1 a 5 serão alinhadas ao modelo oficial atual. Deseja prosseguir?</span>`
    });
}

async function generateAiBridge(projectName, engineKey) {
    const projName = projectName || (currentProjectData ? currentProjectData.name : currentProject);
    if (!projName) return;

    if (!isLocalEnvironment()) {
        showOnlineDemoNotice('gerar arquivos de ponte de IA no disco local');
        return;
    }

    const isCurrentProj = typeof currentProjectData !== 'undefined' && currentProjectData && currentProjectData.name === projName;
    if (isCurrentProj && currentProjectData.bridgeHealth) {
        const bh = currentProjectData.bridgeHealth;
        const needsConfirm = engineKey === 'universal'
            ? Boolean(bh.summary && bh.summary.anyManualEdits)
            : Boolean(bh.bridges && bh.bridges[engineKey] && bh.bridges[engineKey].exists && bh.bridges[engineKey].hasManualEdits);
        if (needsConfirm) {
            const labelTarget = engineKey === 'universal' ? 'uma ou mais pontes ativas' : (bh.bridges[engineKey].file || engineKey);
            const ok = await confirmManualBridgeOverwriteIfNeeded(labelTarget);
            if (!ok) return;
        }
    }

    const engine = AI_ENGINES[engineKey] || AI_ENGINES[getSelectedAiEngine()] || AI_ENGINES.cursor;

    try {
        const pathPrefix = getProjectBridgePrefix(projName);
        const resp = await fetch('/api/projects/' + encodeURIComponent(projName) + '/bridges', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ engine: engineKey, pathPrefix, overwrite: true, preserveCustomTail: true })
        });
        const data = await resp.json();
        if (!resp.ok || data.error) throw new Error(data.error || 'Falha ao gerar ponte.');
        if (isCurrentProj && data.bridgeHealth) {
            currentProjectData.bridgeHealth = data.bridgeHealth;
        }
        const label = engineKey === 'universal' ? 'Todas as pontes de IA' : 'Ponte para <strong>' + (engine ? engine.label : engineKey) + '</strong>';
        const preservedNote = (data.preservedCustom && data.preservedCustom.length) ? ' (regras próprias preservadas)' : '';
        showSecondBrainToast('✨ ' + label + ' gerada(s) em <strong>' + projName + '</strong>: ' + data.created.join(', ') + preservedNote);

        if (window.VAULT) await window.VAULT.init();
        if (currentView === 'project-workspace') {
            await openProjectWorkspace(projName, 'overview');
        }
    } catch (err) {
        alert('Erro ao gerar ponte de IA: ' + err.message);
    }
}
window.generateAiBridge = generateAiBridge;

async function updateSingleAiBridge(projectName, engineKey, displayLabel, hasManualEdits) {
    const projName = projectName || (currentProjectData ? currentProjectData.name : currentProject);
    if (!projName) return;

    if (!isLocalEnvironment()) {
        showOnlineDemoNotice('atualizar arquivos de ponte de IA no disco local');
        return;
    }

    if (hasManualEdits) {
        const ok = await confirmManualBridgeOverwriteIfNeeded(displayLabel || engineKey);
        if (!ok) return;
    }

    try {
        const pathPrefix = getProjectBridgePrefix(projName);
        const resp = await fetch('/api/projects/' + encodeURIComponent(projName) + '/bridges', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ engine: engineKey, pathPrefix, overwrite: true, preserveCustomTail: true })
        });
        const data = await resp.json();
        if (!resp.ok || data.error) throw new Error(data.error || 'Falha ao atualizar ponte.');
        if (typeof currentProjectData !== 'undefined' && currentProjectData && currentProjectData.name === projName && data.bridgeHealth) {
            currentProjectData.bridgeHealth = data.bridgeHealth;
        }
        const preservedNote = (data.preservedCustom && data.preservedCustom.length) ? ' (regras próprias preservadas)' : '';
        showSecondBrainToast('↻ Ponte <strong>' + (displayLabel || engineKey) + '</strong> atualizada em <strong>' + projName + '</strong>' + preservedNote);

        if (window.VAULT) await window.VAULT.init();
        if (currentView === 'project-workspace') {
            await openProjectWorkspace(projName, 'overview');
        }
    } catch (err) {
        alert('Erro ao atualizar ponte de IA: ' + err.message);
    }
}
window.updateSingleAiBridge = updateSingleAiBridge;

async function updateActiveAiBridges(projectName, anyManualEdits) {
    const projName = projectName || (currentProjectData ? currentProjectData.name : currentProject);
    if (!projName) return;

    if (!isLocalEnvironment()) {
        showOnlineDemoNotice('atualizar arquivos de ponte de IA no disco local');
        return;
    }

    if (anyManualEdits) {
        const ok = await confirmManualBridgeOverwriteIfNeeded('uma ou mais pontes ativas');
        if (!ok) return;
    }

    try {
        const pathPrefix = getProjectBridgePrefix(projName);
        const resp = await fetch('/api/projects/' + encodeURIComponent(projName) + '/bridges', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'update-active', pathPrefix, preserveCustomTail: true, onlyOutdatedOrBroken: true })
        });
        const data = await resp.json();
        if (!resp.ok || data.error) throw new Error(data.error || 'Falha ao atualizar pontes ativas.');
        if (typeof currentProjectData !== 'undefined' && currentProjectData && currentProjectData.name === projName && data.bridgeHealth) {
            currentProjectData.bridgeHealth = data.bridgeHealth;
        }
        const updatedList = (data.created && data.created.length) ? data.created.join(', ') : 'nenhuma pendente';
        const preservedNote = (data.preservedCustom && data.preservedCustom.length) ? ' (regras próprias preservadas)' : '';
        showSecondBrainToast('↻ Pontes ativas atualizadas em <strong>' + projName + '</strong>: ' + updatedList + preservedNote);

        if (window.VAULT) await window.VAULT.init();
        if (currentView === 'project-workspace') {
            await openProjectWorkspace(projName, 'overview');
        }
    } catch (err) {
        alert('Erro ao atualizar pontes ativas: ' + err.message);
    }
}
window.updateActiveAiBridges = updateActiveAiBridges;

async function deleteAiBridge(projectName, engineKey, displayLabel) {
    const projName = projectName || (currentProjectData ? currentProjectData.name : currentProject);
    if (!projName) return;

    if (!isLocalEnvironment()) {
        showOnlineDemoNotice('excluir arquivos de ponte de IA do disco local');
        return;
    }

    const isAll = engineKey === 'universal';
    const targetText = isAll ? 'todas as pontes de IA' : `a ponte <strong>${displayLabel || engineKey}</strong>`;
    const confirmed = await showBrainConfirm({
        title: isAll ? 'Remover Todas as Pontes de IA?' : 'Remover Ponte de IA?',
        badge: 'HIGIENIZAÇÃO DE PONTES',
        icon: '🗑️',
        danger: true,
        okText: isAll ? '🗑️ Remover Todas' : '🗑️ Excluir Ponte',
        message: `Deseja remover ${targetText} do projeto <strong>${projName}</strong>?<br><br><span style="font-size:12px; color:#94a3b8;">Os contratos principais (PROJECT.md, ARCHITECTURE.md, CURRENT_STATE.md, DECISIONS) permanecerão intactos e você poderá recriar a ponte a qualquer momento em 1 clique.</span>`
    });
    if (!confirmed) return;

    try {
        const resp = await fetch('/api/projects/' + encodeURIComponent(projName) + '/bridges', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ action: 'delete', engine: engineKey })
        });
        const data = await resp.json();
        if (!resp.ok || data.error) throw new Error(data.error || 'Falha ao remover ponte.');
        const removedList = (data.deleted && data.deleted.length) ? data.deleted.join(', ') : (displayLabel || engineKey);
        showSecondBrainToast('🗑️ Ponte(s) removida(s) de <strong>' + projName + '</strong>: ' + removedList);

        if (window.VAULT) await window.VAULT.init();
        if (currentView === 'project-workspace') {
            await openProjectWorkspace(projName, 'overview');
        }
    } catch (err) {
        alert('Erro ao remover ponte de IA: ' + err.message);
    }
}
window.deleteAiBridge = deleteAiBridge;

// ── Universal Brain Dialog System (Confirmations & Prompts) ────
let _brainConfirmResolver = null;

/**
 * Diálogo Universal de Alta Fidelidade para Confirmações e Respostas do Usuário
 */
function showBrainConfirm(options = {}) {
    return new Promise((resolve) => {
        _brainConfirmResolver = resolve;

        const modal = document.getElementById('brainConfirmModal');
        if (!modal) {
            const ok = window.confirm(options.message ? options.message.replace(/<[^>]*>?/gm, '') : (options.title || 'Confirmar?'));
            resolve(ok);
            return;
        }

        const card = modal.querySelector('.brain-dialog-card');
        const iconWrap = document.getElementById('brainConfirmIconWrap');
        const iconEl = document.getElementById('brainConfirmIcon');
        const badgeEl = document.getElementById('brainConfirmBadge');
        const titleEl = document.getElementById('brainConfirmTitle');
        const messageEl = document.getElementById('brainConfirmMessage');
        const inputWrap = document.getElementById('brainConfirmInputWrap');
        const inputEl = document.getElementById('brainConfirmInput');
        const cancelBtn = document.getElementById('brainConfirmCancelBtn');
        const okBtn = document.getElementById('brainConfirmOkBtn');

        const isDanger = options.danger !== false;
        const withInput = !!options.withInput;

        if (card) {
            card.className = `brain-dialog-card ${isDanger ? 'dialog-danger' : 'dialog-primary'}`;
        }

        if (iconWrap) {
            if (options.noIconBox || options.iconSvg) {
                iconWrap.classList.add('no-box');
            } else {
                iconWrap.classList.remove('no-box');
            }
        }

        if (iconEl) {
            if (options.iconSvg) {
                iconEl.innerHTML = `<img src="${options.iconSvg}" class="brain-dialog-svg-icon" alt="${options.iconAlt || 'Atualizando'}">`;
            } else {
                iconEl.textContent = options.icon || (withInput ? '💬' : (isDanger ? '🗑️' : '❓'));
            }
        }

        if (badgeEl) {
            let badgeText = '';
            if (options.badge === false || options.badge === null || options.badge === '') {
                badgeText = '';
            } else if (typeof options.badge === 'string') {
                // Remove qualquer emoji repetido no início do badge
                badgeText = options.badge.replace(/^[\p{Emoji}\p{Extended_Pictographic}\s•·&middot;]+/u, '').trim();
            } else {
                badgeText = withInput ? 'ENTRADA REQUERIDA' : '';
            }

            if (badgeText) {
                badgeEl.innerHTML = badgeText;
                badgeEl.style.display = 'inline-block';
            } else {
                badgeEl.innerHTML = '';
                badgeEl.style.display = 'none';
            }
        }

        if (titleEl) {
            titleEl.textContent = options.title || 'Confirmar Ação';
        }

        if (messageEl) {
            messageEl.innerHTML = options.message || 'Tem certeza que deseja prosseguir com esta ação?';
        }

        if (cancelBtn) {
            cancelBtn.textContent = options.cancelText || 'Cancelar';
            cancelBtn.style.display = options.singleButton ? 'none' : 'inline-flex';
        }

        if (okBtn) {
            okBtn.textContent = options.confirmText || (isDanger ? 'Excluir' : 'Confirmar');
            okBtn.className = `btn btn-dialog ${isDanger ? 'btn-danger-glow' : 'btn-primary-glow'}`;
        }

        if (inputWrap && inputEl) {
            if (withInput) {
                inputWrap.style.display = 'block';
                inputEl.value = options.defaultValue || '';
                inputEl.placeholder = options.inputPlaceholder || 'Digite sua resposta...';
                setTimeout(() => {
                    inputEl.focus();
                    if (inputEl.value) inputEl.select();
                }, 100);
            } else {
                inputWrap.style.display = 'none';
                inputEl.value = '';
            }
        }

        modal.style.display = 'flex';
        document.body.style.overflow = 'hidden';

        const handleKeyDown = (e) => {
            if (e.key === 'Escape') {
                document.removeEventListener('keydown', handleKeyDown);
                resolveBrainConfirm(withInput ? null : false);
            } else if (e.key === 'Enter' && (!inputWrap || inputWrap.style.display === 'none' || document.activeElement === inputEl)) {
                e.preventDefault();
                document.removeEventListener('keydown', handleKeyDown);
                onBrainConfirmOkClicked();
            }
        };
        modal._keyHandler = handleKeyDown;
        document.addEventListener('keydown', handleKeyDown);
    });
}

function onBrainConfirmOkClicked() {
    const inputWrap = document.getElementById('brainConfirmInputWrap');
    const inputEl = document.getElementById('brainConfirmInput');
    if (inputWrap && inputWrap.style.display !== 'none' && inputEl) {
        resolveBrainConfirm(inputEl.value.trim());
    } else {
        resolveBrainConfirm(true);
    }
}

function resolveBrainConfirm(result) {
    const modal = document.getElementById('brainConfirmModal');
    if (modal) {
        if (modal._keyHandler) {
            document.removeEventListener('keydown', modal._keyHandler);
            modal._keyHandler = null;
        }
        modal.style.display = 'none';
        const iconWrap = document.getElementById('brainConfirmIconWrap');
        if (iconWrap) {
            iconWrap.classList.remove('no-box');
        }
        const qsModal = document.getElementById('quickstartModal');
        const isQuickstartOpen = qsModal && qsModal.style.display !== 'none';
        document.body.style.overflow = isQuickstartOpen ? 'hidden' : '';
    }
    if (_brainConfirmResolver) {
        const r = _brainConfirmResolver;
        _brainConfirmResolver = null;
        r(result);
    }
}

function handleBrainConfirmBackdropClick(e) {
    if (e.target && e.target.id === 'brainConfirmModal') {
        triggerModalStaticFeedback(e.target);
    }
}

function showBrainAlert(options = {}) {
    return showBrainConfirm({
        title: options.title || 'Aviso do Sistema',
        message: options.message || '',
        badge: options.badge || 'INFORMAÇÃO',
        icon: options.icon || (options.type === 'error' ? '⚠️' : 'ℹ️'),
        confirmText: options.okText || 'Entendido',
        danger: options.type === 'error',
        singleButton: true
    });
}

// Substitui alert nativo do navegador por Toast elegante e não-intrusivo
window.alert = function (msg) {
    if (typeof showToast === 'function') {
        const text = String(msg || '');
        const isError = /erro|falha|error|failed|incorreto|obrigat|atenção|não encontrad/i.test(text);
        showToast(text, isError ? 'error' : 'info', 4500);
    } else {
        console.warn('[SecondBrain Alert]', msg);
    }
};

// ── Synaptic Boot HUD Controller (Efeito UAU) ───────
function updateBootProgress(percent, message, activeDotId) {
    const fill = document.getElementById('brainBootProgressFill');
    const stepText = document.getElementById('brainBootStepText');
    const pctText = document.getElementById('brainBootPercentText');

    if (fill) fill.style.width = `${Math.min(100, Math.max(0, percent))}%`;
    if (stepText && message) stepText.textContent = message;
    if (pctText) pctText.textContent = `${Math.round(percent)}%`;

    if (activeDotId) {
        const dot = document.getElementById(activeDotId);
        if (dot) dot.classList.add('active');
    }
}

async function dismissBootScreen() {
    const overlay = document.getElementById('brainBootOverlay');
    if (!overlay) return;

    updateBootProgress(100, 'Sinapses prontas. Bem-vindo!', 'bootTelDotAI');
    await new Promise(r => setTimeout(r, 260));

    overlay.classList.add('boot-fade-out');
    setTimeout(() => {
        if (overlay && overlay.parentNode) {
            overlay.style.display = 'none';
        }
    }, 550);
}

// ── Initialize ────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
    // 0. Synaptic Boot HUD (Feedback imediato com estética premium)
    try {
        const _cachedVer = localStorage.getItem('ai_second_brain_system_version');
        if (_cachedVer) applyVersionToUI({ version: _cachedVer });
    } catch (_) { }
    initSystemVersionCheck();
    updateBootProgress(20, 'Carregando cofre neural e contratos...');

    // 1. Instant Pre-Render (0ms) a partir do Snapshot em memória
    // Menu e Projetos são montados imediatamente por trás do HUD, eliminando qualquer tela em branco
    if (window.VAULT && window.VAULT.data) {
        buildSidebar();
        buildStats();
        renderDashboardProjects();
    }

    // 2. Conexão ao vivo com o servidor (/api/vault)
    if (window.VAULT) {
        updateBootProgress(55, 'Conectando ao cofre ao vivo (/api/vault)...', 'bootTelDotVault');
        await window.VAULT.init();
        window.VAULT.onVaultUpdated = (info) => {
            console.log('🔄 [App] Recarregando interface após atualização do Vault:', info);
            refreshApp();
        };
        if (typeof refreshProactiveGovernanceAlerts === 'function') {
            refreshProactiveGovernanceAlerts();
        }
    }

    // 3. Atualiza componentes com os dados mais recentes do disco
    updateBootProgress(85, 'Sincronizando projetos sob governança e telemetria...', 'bootTelDotContracts');
    buildSidebar();
    buildStats();
    renderDashboardProjects();
    initGraph();
    setupEventListeners();
    setupSearch();

    try {
        const engineRes = await fetch('/api/engine/current');
        if (engineRes.ok) {
            const engineConfig = await engineRes.json();
            if (engineConfig && engineConfig.activeEngine) {
                localStorage.setItem('selectedAiEngine', engineConfig.activeEngine);
            }
        }
    } catch (e) { }
    onAiEngineChange(getSelectedAiEngine(), true);

    if (window.location.hash === '#graph' || window.location.search.includes('view=graph')) {
        showView('graph');
    } else {
        showDashboard();
    }

    // 4. Conclui com animação cinematográfica suave
    await dismissBootScreen();
});

// ── Sidebar ───────────────────────────────────────
function isAnyChildActive(item, activePath) {
    if (!item || !item.children || !activePath) return false;
    return item.children.some(c => {
        if (c.path === activePath) return true;
        if (c.isGroup && c.children) return isAnyChildActive(c, activePath);
        return false;
    });
}

function renderNavItem(item, depth = 0) {
    if (item.isGroup && Array.isArray(item.children) && item.children.length > 0) {
        const isChildActive = currentPath && isAnyChildActive(item, currentPath);
        const isTopProject = item.isProject || depth === 0;
        const count = item.childrenCount !== undefined ? item.childrenCount : item.children.length;
        const isCollapsed = (item.startCollapsed !== undefined ? item.startCollapsed : true) && !isChildActive;

        // Ação ao clicar no título da pasta/grupo
        let titleAction = '';
        if (isTopProject) {
            titleAction = `onclick="event.stopPropagation(); openProjectWorkspace('${escapeHtml(item.label)}', 'overview')" title="Abrir Workspace de ${escapeHtml(item.label)}"`;
        } else if (item.isSubfolder) {
            titleAction = `onclick="toggleTreeGroup('${item.id}', event)" title="Expandir/Recolher ${escapeHtml(item.title || item.label)}"`;
        } else if (item.path) {
            titleAction = `onclick="event.stopPropagation(); navigateTo('${escapeHtml(item.path)}')" title="${escapeHtml(item.title || item.label)}"`;
        } else {
            titleAction = `onclick="toggleTreeGroup('${item.id}', event)" title="${escapeHtml(item.title || item.label)}"`;
        }

        let displayLabel = item.label || '';
        if (item.icon && displayLabel.startsWith(item.icon)) {
            displayLabel = displayLabel.slice(item.icon.length).trim();
        }

        return `
            <div class="nav-tree-group tree-level-${depth} ${isChildActive ? 'has-active' : ''}" id="tree-group-${item.id}">
                <div class="nav-tree-header ${depth > 0 ? 'subfolder-header' : ''}" onclick="toggleTreeGroup('${item.id}', event)">
                    <svg class="tree-chevron ${isCollapsed ? 'collapsed' : ''}" id="chevron-${item.id}" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M5.7 13.7l5-5a1 1 0 000-1.4l-5-5a1 1 0 00-1.4 1.4L8.58 8l-4.3 4.3a1 1 0 001.42 1.4z"/>
                    </svg>
                    <span class="nav-item-icon">${item.icon || (depth > 0 ? '📁' : '🚀')}</span>
                    <span class="nav-item-label tree-folder-title" ${titleAction}>
                        ${escapeHtml(displayLabel)}
                    </span>
                    ${isTopProject ? `
                        <div class="nav-project-actions">
                            <button class="nav-act-btn" onclick="event.stopPropagation(); openProjectWorkspace('${escapeHtml(item.label)}', 'graph')" title="Grafo Neural">🔮</button>
                            <button class="nav-act-btn" onclick="event.stopPropagation(); openProjectWorkspace('${escapeHtml(item.label)}', 'settings')" title="Gerenciar Projeto">⚙️</button>
                        </div>
                    ` : ''}
                    <span class="nav-item-badge count" title="${count} arquivos">${count}</span>
                </div>
                <div class="nav-tree-children ${isCollapsed ? 'collapsed' : ''}" id="tree-children-${item.id}">
                    ${item.children.map(child => renderNavItem(child, depth + 1)).join('')}
                </div>
            </div>
        `;
    }

    let leafLabel = item.label || item.title || item.name || '';
    if (item.icon && leafLabel.startsWith(item.icon)) {
        leafLabel = leafLabel.slice(item.icon.length).trim();
    }

    return `
        <div class="nav-item nav-tree-child ${currentPath === item.path ? 'active' : ''}" data-path="${item.path}" onclick="navigateTo('${item.path}')" title="${escapeHtml(item.title || item.label)}">
            <span class="nav-item-icon">${item.icon || '📄'}</span>
            <span class="nav-item-label">${escapeHtml(leafLabel)}</span>
            ${item.status ? `<span class="nav-item-badge count" style="width:8px;height:8px;padding:0;border-radius:50;background:var(--${item.status === 'yellow' ? 'warning' : 'danger'})"></span>` : ''}
        </div>
    `;
}


function buildSidebar() {
    const nav = document.getElementById('sidebarNav');
    if (!nav) return;

    const sections = (window.VAULT && window.VAULT.data && window.VAULT.data.sections) || [];
    const projectSection = sections.find(s => s.id === 'projects');
    const frameworkSections = sections.filter(s => s.id !== 'projects');

    let html = '';

    // ── MUNDO 1: MEUS PROJETOS (Destaque Primário) ────
    const projectsCount = (projectSection && projectSection.badge !== undefined)
        ? projectSection.badge
        : (projectSection ? projectSection.items.filter(i => i.isGroup).length : 0);

    html += `
        <div class="sidebar-world-header">
            <span class="world-title">🚀 MEUS PROJETOS <span class="nav-item-badge count" style="margin-left:4px">${projectsCount}</span></span>
            <button class="world-add-btn" onclick="openQuickstartWizard()" title="Conectar ou Criar Novo Projeto">+ Novo</button>
        </div>
    `;

    if (projectSection && projectSection.items && projectSection.items.length > 0) {
        html += `
            <div class="nav-section-items" id="section-projects" style="margin-bottom: 8px;">
                ${projectSection.items.map(item => renderNavItem(item)).join('')}
            </div>
        `;
    } else {
        html += `
            <div style="padding: 10px 16px; font-size: 12px; color: var(--text-tertiary);">
                Nenhum projeto conectado.<br>
                <a href="javascript:void(0)" onclick="openQuickstartWizard()" style="color: var(--accent-tertiary); font-weight: 600;">+ Adicionar com Quickstart</a>
            </div>
        `;
    }

    // ── DIVISOR: CÉREBRO & FRAMEWORK ──────────────────
    html += `
        <div class="sidebar-divider">
            <span class="divider-label">CÉREBRO & GOVERNANÇA</span>
            <span class="divider-line"></span>
        </div>
    `;

    // ── MUNDO 2: CÉREBRO / FRAMEWORK (Secundário) ─────
    for (const section of frameworkSections) {
        if (!section.items || section.items.length === 0) continue;
        const badgeCount = section.badge !== undefined ? section.badge : section.items.length;
        const isChildActive = currentPath && isAnyChildActive(section, currentPath);
        const isCollapsed = (section.startCollapsed !== undefined ? section.startCollapsed : true) && !isChildActive;
        html += `
            <div class="nav-section nav-tree-group ${isChildActive ? 'has-active' : ''}" data-section="${section.id}" id="tree-group-sec_${section.id}">
                <div class="nav-section-header nav-tree-header" onclick="toggleSection('${section.id}')">
                    <svg class="tree-chevron ${isCollapsed ? 'collapsed' : ''}" id="chevron-sec_${section.id}" viewBox="0 0 16 16" fill="currentColor">
                        <path d="M5.7 13.7l5-5a1 1 0 000-1.4l-5-5a1 1 0 00-1.4 1.4L8.58 8l-4.3 4.3a1 1 0 001.42 1.4z"/>
                    </svg>
                    <span class="nav-item-icon">${section.icon}</span>
                    <span class="nav-item-label tree-folder-title">${escapeHtml(section.label)}</span>
                    ${badgeCount !== undefined ? `<span class="nav-item-badge count">${badgeCount}</span>` : ''}
                </div>
                <div class="nav-section-items nav-tree-children ${isCollapsed ? 'collapsed' : ''}" id="section-${section.id}">
                    ${section.items.map(item => renderNavItem(item, 1)).join('')}
                </div>
            </div>
        `;
    }

    nav.innerHTML = html;
}

function buildStats() {
    const statsEl = document.getElementById('brainStats');
    const s = (window.VAULT && window.VAULT.data && window.VAULT.data.stats) || {
        totalFiles: 40,
        skillsCount: 8,
        projectsCount: 9,
        rulesCount: 7,
        knowledgeCount: 5,
        decisionsCount: 1,
        memoryCount: 2
    };

    if (statsEl) {
        statsEl.innerHTML = `
            <div class="stat">
                <span class="stat-value">${s.totalFiles || 40}</span>
                <span class="stat-label">Arquivos</span>
            </div>
            <div class="stat">
                <span class="stat-value">${s.skillsCount || 8}</span>
                <span class="stat-label">Skills</span>
            </div>
            <div class="stat">
                <span class="stat-value">${s.projectsCount || 9}</span>
                <span class="stat-label">Projetos</span>
            </div>
        `;
    }

    // Dashboard Hero Metrics
    const setMetric = (id, val) => {
        const el = document.getElementById(id);
        if (el && val !== undefined) el.textContent = val;
    };

    setMetric('metricRules', s.rulesCount || 5);
    setMetric('metricSkills', s.skillsCount || 8);
    setMetric('metricProjects', s.projectsCount || 0);
    setMetric('metricKnowledge', s.knowledgeCount || 6);
    setMetric('metricDecisions', s.decisionsCount || 1);
    setMetric('metricMemory', s.memoryCount || 2);
}

// ── Criador Interativo de ADR (Architecture Decision Record) ─
async function createNewDecisionRecord(projectName) {
    const projName = projectName || (currentProjectData ? currentProjectData.name : currentProject);
    if (!projName) return;

    const today = new Date().toISOString().split('T')[0];

    // Numeração sequencial determinística: nunca sobrescreve um ADR existente
    let existingDecisions = [];
    if (currentProjectData && currentProjectData.name === projName && Array.isArray(currentProjectData.decisions)) {
        existingDecisions = currentProjectData.decisions.map(d => d.name);
    } else if (isLocalEnvironment()) {
        try {
            const resDet = await fetch(`/api/projects/${encodeURIComponent(projName)}/details`);
            if (resDet.ok) {
                const det = await resDet.json();
                existingDecisions = (det.decisions || []).map(d => d.name);
            }
        } catch (e) { }
    }
    const maxAdrNum = existingDecisions.reduce((max, n) => {
        const m = /^(?:ADR-)?(\d+)/i.exec(n);
        return m ? Math.max(max, parseInt(m[1], 10)) : max;
    }, 0);
    const isFirstAdr = maxAdrNum === 0;
    const adrNum = String(maxAdrNum + 1).padStart(3, '0');
    const adrFileName = isFirstAdr ? '001-stack-inicial.md' : `${adrNum}-nova-decisao.md`;

    const nextAdrTemplate = `# ADR-${adrNum}: [Título da decisão]

> **Projeto**: ${projName}  
> **Data**: ${today}  
> **Status**: Proposta  

## Contexto
[Qual problema ou necessidade motivou esta decisão?]

## Decisão
[O que foi decidido?]

## Consequências
- **Positivas**: 
- **Trade-offs / Riscos**: 

## Alternativas Consideradas
- 
`;

    const defaultTemplate = !isFirstAdr ? nextAdrTemplate : `# ADR-001: Escolha da Stack e Padrões Iniciais de Arquitetura

> **Projeto**: ${projName}  
> **Data**: ${today}  
> **Status**: Aceita (Decidido)  

## Contexto
O projeto necessita de uma fundação tecnológica clara, modular e alinhada com as diretrizes do ecossistema AI Second Brain.
Precisamos garantir que qualquer agente de Inteligência Artificial ou desenvolvedor conheça os motivos das escolhas técnicas sem desconstruir o código legado.

## Decisão
Foi decidido adotar a stack e os padrões documentados em \`PROJECT.md\` e \`ARCHITECTURE.md\`.
Quaisquer decisões futuras que alterem bibliotecas essenciais, conexões de banco de dados ou provedores de IA devem ser registradas em novos ADRs numerados nesta mesma pasta.

## Consequências
- **Positivas**: Padronização técnica, contratos vivos respeitados por agentes de IA e previsibilidade do roadmap.
- **Trade-offs / Riscos**: Exige manutenção disciplinada do arquivo \`CURRENT_STATE.md\` e documentação de novos ADRs a cada grande mudança.

## Alternativas Consideradas
- **Desenvolvimento sem contratos**: Rejeitado por gerar alucinações em agentes de IA e perda de memória de arquitetura entre sessões.
`;

    // Abre o editor markdown direto para salvar
    openFileEditor(`projects/${projName}/DECISIONS/${adrFileName}`, defaultTemplate, async () => {
        showSecondBrainToast('⚖️ Decisão arquitetural registrada com sucesso no disco!');
        if (currentView === 'project-workspace') {
            await openProjectWorkspace(projName, 'overview');
        } else {
            renderDashboardProjects();
        }
    });
}
window.createNewDecisionRecord = createNewDecisionRecord;

// ── Explainer de Governança do Projeto ────────────
function showGovernanceExplainer(folderName, govPercent, hasProjectMd, hasCurrentState, hasArchitecture, hasDecisions) {
    const contracts = [
        { name: 'PROJECT.md', desc: 'Identidade, visão do produto, proposta de valor e stack técnica.', ok: hasProjectMd, weight: 25 },
        { name: 'CURRENT_STATE.md', desc: 'Status atual do desenvolvimento, backlog e próximos passos imediatos.', ok: hasCurrentState, weight: 25 },
        { name: 'ARCHITECTURE.md', desc: 'Desenho de arquitetura, contratos técnicos e fluxos do sistema.', ok: hasArchitecture, weight: 25 },
        { name: 'DECISIONS/ (ADRs)', desc: 'Registro formal de decisões técnicas tomadas (ex.: escolha de libs, banco, arquitetura).', ok: hasDecisions, weight: 25 }
    ];

    const listHtml = contracts.map(c => `
        <div style="display: flex; align-items: flex-start; gap: 10px; padding: 10px 12px; margin-bottom: 8px; border-radius: 8px; background: ${c.ok ? 'rgba(16, 185, 129, 0.08)' : 'rgba(245, 158, 11, 0.08)'}; border: 1px solid ${c.ok ? 'rgba(16, 185, 129, 0.2)' : 'rgba(245, 158, 11, 0.25)'};">
            <span style="font-size: 16px; line-height: 1;">${c.ok ? '✅' : '⚠️'}</span>
            <div style="flex: 1;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 2px;">
                    <strong style="color: ${c.ok ? '#34d399' : '#fbbf24'}; font-size: 13px; font-family: var(--font-mono, monospace);">${c.name}</strong>
                    <span style="font-size: 11px; font-weight: 700; color: ${c.ok ? '#10b981' : 'var(--text-tertiary)'};">+${c.weight}% (${c.ok ? 'Ativo' : 'Pendente'})</span>
                </div>
                <p style="margin: 0; font-size: 12px; color: var(--text-secondary); line-height: 1.4;">${c.desc}</p>
            </div>
        </div>
    `).join('');

    const message = `
        <div style="text-align: left; font-size: 13px; line-height: 1.5;">
            <p style="margin-top: 0; color: var(--text-secondary);">
                A <strong>Governança de Arquitetura</strong> representa o nível de conformidade e clareza estrutural do projeto.
                Ela garante que agentes de Inteligência Artificial e desenvolvedores operem com <strong>contexto exato</strong>, sem alucinações e sem retrabalho.
            </p>
            <div style="margin: 14px 0 8px 0; font-size: 12px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.5px; color: var(--text-tertiary);">
                Composição do Score (${govPercent}% Conforme):
            </div>
            ${listHtml}
            ${!hasDecisions ? `
                <div style="margin-top: 14px; text-align: center;">
                    <button type="button" class="btn" onclick="resolveBrainConfirm(true); createNewDecisionRecord('${folderName}');" style="padding: 10px 20px; font-size: 12px; font-weight: 700; background: linear-gradient(135deg, #6366f1, #8b5cf6); border: none; border-radius: 8px; color: #fff; cursor: pointer; box-shadow: 0 4px 14px rgba(99, 102, 241, 0.4); display: inline-flex; align-items: center; gap: 8px;">
                        <span>➕</span> Registrar Decisão Inicial (ADR-001) para 100%
                    </button>
                </div>
            ` : ''}
            <p style="margin-bottom: 0; margin-top: 12px; font-size: 12px; color: var(--text-tertiary); background: rgba(255, 255, 255, 0.04); padding: 8px 12px; border-radius: 6px;">
                💡 <em>Dica: As decisões são salvas em <code>projects/${folderName}/DECISIONS/</code> como Architecture Decision Records (ADRs).</em>
            </p>
        </div>
    `;

    showBrainConfirm({
        title: `Governança de ${folderName}`,
        badge: 'GOVERNANÇA & CONTRATOS VIVOS',
        icon: '🛡️',
        danger: false,
        singleButton: true,
        confirmText: 'Entendido',
        message: message
    });
}
window.showGovernanceExplainer = showGovernanceExplainer;

// ── Dynamic Projects Dashboard Rendering & Filtering ──────
let allDashboardProjects = [];
let projectFilterState = {
    search: '',
    status: 'all',
    stack: 'all',
    governance: 'all',
    sort: 'name_asc'
};

// ── Fonte Única da Verdade para Status de Projetos ──────
const DEFAULT_PROJECT_STATUSES = [
    {
        id: "planning",
        label: "Planejamento",
        fullText: "🟢 Em Planejamento / Ativo",
        icon: "🟢",
        color: "yellow",
        badgeClass: "planning",
        description: "Fase inicial de concepção e especificação de requisitos",
        aliases: ["planejamento", "planeja", "planning", "em planejamento"]
    },
    {
        id: "active",
        label: "Desenvolvimento",
        fullText: "🚀 Em Desenvolvimento Ativo",
        icon: "🚀",
        color: "green",
        badgeClass: "active",
        description: "Em desenvolvimento ativo de código e features",
        aliases: ["desenvolvimento", "desenvolv", "development", "dev"]
    },
    {
        id: "testing",
        label: "Testes",
        fullText: "🟡 Em Testes / Homologação",
        icon: "🟡",
        color: "blue",
        badgeClass: "testing",
        description: "Fase de QA, homologação e testes de regressão",
        aliases: ["testes", "teste", "homologação", "homologaç", "qa", "staging"]
    },
    {
        id: "production",
        label: "Concluído",
        fullText: "✅ Em Produção / Concluído",
        icon: "✅",
        color: "green",
        badgeClass: "active",
        description: "Entregue em produção e operacional",
        aliases: ["produção", "produç", "concluído", "conclu", "done", "finished"]
    },
    {
        id: "paused",
        label: "Pausado",
        fullText: "⏸️ Pausado",
        icon: "⏸️",
        color: "amber",
        badgeClass: "paused",
        description: "Projeto temporariamente pausado ou em espera",
        aliases: ["pausado", "pausa", "paused", "standby", "hold"]
    }
];

function getProjectStatuses() {
    if (window.VAULT && window.VAULT.data && Array.isArray(window.VAULT.data.projectStatuses) && window.VAULT.data.projectStatuses.length > 0) {
        return window.VAULT.data.projectStatuses;
    }
    if (window.VAULT_SNAPSHOT && Array.isArray(window.VAULT_SNAPSHOT.projectStatuses) && window.VAULT_SNAPSHOT.projectStatuses.length > 0) {
        return window.VAULT_SNAPSHOT.projectStatuses;
    }
    return DEFAULT_PROJECT_STATUSES;
}

function resolveProjectStatus(rawStatus, fallbackContent = '') {
    const statuses = getProjectStatuses();
    const str = (rawStatus || '').trim();
    const lower = str.toLowerCase();

    if (lower) {
        // 1. Tenta match por alias específico
        for (const st of statuses) {
            if (st.aliases && st.aliases.some(a => lower.includes(a.toLowerCase()))) {
                return st;
            }
        }
        // 2. Tenta match por fullText, label ou id
        for (const st of statuses) {
            if (lower.includes(st.label.toLowerCase()) || lower.includes(st.id.toLowerCase()) || lower.includes(st.fullText.toLowerCase())) {
                return st;
            }
        }
    }

    // 3. Fallback procurando termos no corpo se não houver linha explícita de status
    if (fallbackContent) {
        const contentLower = fallbackContent.toLowerCase();
        for (const st of statuses) {
            if (st.aliases && st.aliases.some(a => contentLower.includes(a.toLowerCase()))) {
                return st;
            }
        }
    }

    // 4. Se houver um status customizado novo, limpa emojis e formata dinamicamente
    if (str) {
        const clean = str
            .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE00}-\u{FE0F}]/gu, '')
            .replace(/^[^\w\u00C0-\u00FF]+/g, '')
            .trim();
        if (clean) {
            return {
                id: clean.toLowerCase().replace(/\s+/g, '-'),
                label: clean.split('/')[0].trim(),
                fullText: str,
                icon: '🟢',
                color: 'green',
                badgeClass: 'active',
                description: str
            };
        }
    }

    // 5. Default
    return statuses.find(s => s.id === 'active') || statuses[0] || DEFAULT_PROJECT_STATUSES[1];
}

function populateProjectStatusFilterSelect() {
    const select = document.getElementById('projStatusFilter');
    if (!select) return;
    const statuses = getProjectStatuses();
    const currentVal = projectFilterState.status || 'all';

    let html = `<option value="all">Todos os Status</option>`;
    statuses.forEach(s => {
        const isSelected = currentVal === s.id ? 'selected' : '';
        const displayText = s.fullText.includes(s.icon) ? s.fullText : `${s.icon} ${s.fullText}`;
        html += `<option value="${escapeHtml(s.id)}" ${isSelected}>${escapeHtml(displayText)}</option>`;
    });
    select.innerHTML = html;
}

function renderDashboardProjects() {
    const slot = document.getElementById('dynamicProjectsSlot');
    if (!slot) return;

    const files = (window.VAULT && window.VAULT.data && window.VAULT.data.files) || [];

    // Identifica projetos reais em projects/<pasta>/...
    const projectFiles = files.filter(f => {
        if (!f.path.startsWith('projects/')) return false;
        const parts = f.path.split('/');
        return parts.length > 2 && parts[parts.length - 1].toLowerCase() === 'project.md';
    });

    let projectsMap = new Map();
    if (projectFiles.length > 0) {
        projectFiles.forEach(f => {
            const folderName = f.path.split('/')[1];
            projectsMap.set(folderName, f);
        });
    } else {
        files.filter(f => f.path.startsWith('projects/') && f.path.split('/').length > 2).forEach(f => {
            const folderName = f.path.split('/')[1];
            if (!projectsMap.has(folderName)) {
                projectsMap.set(folderName, f);
            }
        });
    }

    const projectsList = Array.from(projectsMap.values());

    const countBadge = document.getElementById('dashProjectsCountBadge');
    if (countBadge) {
        countBadge.textContent = projectsList.length;
    }

    const toolbar = document.getElementById('projToolbarWrap');

    if (projectsList.length === 0) {
        allDashboardProjects = [];
        if (toolbar) toolbar.style.display = 'none';

        // Nenhum projeto conectado:
        slot.innerHTML = `
            <div class="dash-card status-card" onclick="openQuickstartWizard()" style="cursor: pointer; grid-column: 1 / -1; border: 1px dashed rgba(99, 102, 241, 0.45); padding: 32px;">
                <div class="status-indicator" style="background: var(--accent-primary); box-shadow: 0 0 10px rgba(99, 102, 241, 0.4);"></div>
                <div class="card-content">
                    <h3 style="margin: 0 0 6px 0; font-size: 16px;">Nenhum Projeto Conectado</h3>
                    <p style="margin-bottom: 12px; color: var(--text-secondary); font-size: 13px;">O workspace está limpo e agnóstico. Use o Quickstart Studio para criar ou conectar um projeto agora mesmo.</p>
                    <span class="status-badge" style="background: rgba(99, 102, 241, 0.15); color: #818cf8; border: 1px solid rgba(99, 102, 241, 0.3);">
                        ✨ Clique aqui para iniciar o Quickstart de 3 minutos
                    </span>
                </div>
                <div class="card-icon" style="opacity: 0.8; font-size: 32px;">🚀</div>
            </div>
        `;
        return;
    }

    if (toolbar) toolbar.style.display = 'flex';

    // Popula o select de Status dinamicamente a partir da Fonte Única da Verdade (JSON)
    populateProjectStatusFilterSelect();

    // Mapeia e enriquece todos os projetos
    allDashboardProjects = projectsList.map(proj => {
        const folderName = proj.path.split('/')[1];
        const title = proj.title || folderName;

        // Estatísticas e arquivos do projeto
        const projPrefix = `projects/${folderName}/`;
        const projFiles = files.filter(f => f.path.startsWith(projPrefix));
        const totalDocs = projFiles.length;

        // Extrai status, descrição e stack de forma resiliente dos contratos do projeto
        const currentStateFile = projFiles.find(f => f.path.toLowerCase().endsWith('/current_state.md'));
        const archFile = projFiles.find(f => f.path.toLowerCase().endsWith('/architecture.md'));
        const rawStatus = extractProjectStatus(proj.content, currentStateFile?.content);

        // Resolução determinística baseada na configuração JSON de status
        const resolved = resolveProjectStatus(rawStatus, proj.content);
        const statusBadge = resolved.label;
        const statusClass = resolved.badgeClass;
        const statusColor = resolved.color;
        const statusId = resolved.id;
        const statusFullText = resolved.fullText;

        const extractedDesc = extractProjectOverview(proj.content);
        const desc = extractedDesc ? rmCleanText(extractedDesc) : 'Projeto arquitetado e governado pelos contratos do AI Second Brain.';

        const extractedStack = extractProjectStack(proj.content, archFile?.content, currentStateFile?.content);
        const stack = extractedStack || 'Livre';

        // Stack icon
        let stackIcon = '💻';
        const stackLower = stack.toLowerCase();
        if (stackLower.includes('node') || stackLower.includes('type') || stackLower.includes('ts') || stackLower.includes('js') || stackLower.includes('script')) {
            stackIcon = '⚡';
        } else if (stackLower.includes('python') || stackLower.includes('fastapi') || stackLower.includes('django') || stackLower.includes('flask')) {
            stackIcon = '🐍';
        } else if (stackLower.includes('react') || stackLower.includes('next') || stackLower.includes('vue') || stackLower.includes('angular')) {
            stackIcon = '⚛️';
        } else if (stackLower.includes('go') || stackLower.includes('golang')) {
            stackIcon = '🐹';
        } else if (stackLower.includes('rust')) {
            stackIcon = '🦀';
        } else if (stackLower.includes('c#') || stackLower.includes('.net') || stackLower.includes('csharp')) {
            stackIcon = '🎯';
        } else if (stackLower.includes('java') || stackLower.includes('kotlin')) {
            stackIcon = '☕';
        }

        // Labs de Pesquisa
        const researchFiles = projFiles.filter(f => f.path.toLowerCase().includes('/research/'));
        const researchSlugs = new Set();
        researchFiles.forEach(f => {
            const sub = f.path.substring((projPrefix + 'RESEARCH/').length);
            const labPart = sub.split('/')[0];
            if (labPart) researchSlugs.add(labPart.replace(/\.md$/i, ''));
        });
        const totalLabs = researchSlugs.size;

        // Contratos de Governança
        const hasProjectMd = projFiles.some(f => f.path.toLowerCase().endsWith('/project.md'));
        const hasCurrentState = projFiles.some(f => f.path.toLowerCase().endsWith('/current_state.md'));
        const hasArchitecture = projFiles.some(f => f.path.toLowerCase().endsWith('/architecture.md'));
        const decisionFiles = projFiles.filter(f => f.path.toLowerCase().includes('/decisions/') && f.path.toLowerCase().endsWith('.md') && !f.path.toLowerCase().endsWith('readme.md'));
        const hasDecisions = decisionFiles.length > 0 || projFiles.some(f => f.path.toLowerCase().includes('/decisions/'));

        const contractsFound = (hasProjectMd ? 1 : 0) + (hasCurrentState ? 1 : 0) + (hasArchitecture ? 1 : 0) + (hasDecisions ? 1 : 0);
        const govPercent = Math.round((contractsFound / 4) * 100);

        let govBarColor = 'linear-gradient(90deg, #6366f1, #10b981)';
        if (govPercent < 50) {
            govBarColor = 'linear-gradient(90deg, #f59e0b, #ef4444)';
        } else if (govPercent < 75) {
            govBarColor = 'linear-gradient(90deg, #6366f1, #06b6d4)';
        }

        return {
            folderName,
            title,
            statusBadge,
            statusClass,
            statusColor,
            statusId,
            statusFullText,
            desc,
            stack,
            stackIcon,
            totalDocs,
            totalLabs,
            hasProjectMd,
            hasCurrentState,
            hasArchitecture,
            hasDecisions,
            contractsFound,
            govPercent,
            govBarColor
        };
    });

    // Popula o select de Stacks de forma dinâmica
    updateProjectStacksFilterSelect();

    // Aplica filtros e renderiza
    applyDashboardProjectFilters();
}

function updateProjectStacksFilterSelect() {
    const stackSelect = document.getElementById('projStackFilter');
    if (!stackSelect) return;

    const stackCounts = new Map();
    allDashboardProjects.forEach(p => {
        const s = p.stack || 'Livre';
        stackCounts.set(s, (stackCounts.get(s) || 0) + 1);
    });

    const sortedStacks = Array.from(stackCounts.keys()).sort((a, b) => a.localeCompare(b));
    const currentVal = projectFilterState.stack;

    let html = `<option value="all">Todas as Stacks (${allDashboardProjects.length})</option>`;
    sortedStacks.forEach(s => {
        const count = stackCounts.get(s);
        const isSelected = currentVal === s ? 'selected' : '';
        html += `<option value="${escapeHtml(s)}" ${isSelected}>${escapeHtml(s)} (${count})</option>`;
    });

    stackSelect.innerHTML = html;
}

let projectsViewMode = (typeof localStorage !== 'undefined' && localStorage.getItem('asb-projects-view-mode') === 'list') ? 'list' : 'grid';

function setProjectsViewMode(mode) {
    projectsViewMode = mode === 'list' ? 'list' : 'grid';
    try { localStorage.setItem('asb-projects-view-mode', projectsViewMode); } catch (_) {}
    document.querySelectorAll('#projViewModeToggle .proj-vt-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.mode === projectsViewMode);
    });
    applyDashboardProjectFilters();
}
window.setProjectsViewMode = setProjectsViewMode;

function renderSingleProjectCardHtml(p) {
    return `
        <div class="dash-card proj-dashboard-card proj-card-clean" onclick="openProjectWorkspace('${p.folderName}')">
            <div class="proj-clean-top">
                <div class="proj-card-title-row">
                    <h3 class="proj-card-title" title="${escapeHtml(p.title)} · projects/${p.folderName}/">${escapeHtml(p.title)}</h3>
                    <span class="proj-status-chip ${p.statusClass}">
                        <span class="proj-pulse-dot ${p.statusColor}"></span>
                        ${p.statusBadge}
                    </span>
                </div>
                <div class="proj-clean-stack-row">
                    <span class="proj-stack-chip proj-stack-clean" title="${escapeHtml(p.stack)} · projects/${p.folderName}/">
                        <span>${p.stackIcon}</span> <span class="proj-stack-text">${escapeHtml(p.stack)}</span>
                    </span>
                </div>
                <p class="proj-card-desc proj-desc-clean" title="${escapeHtml(p.desc)}">
                    ${escapeHtml(p.desc)}
                </p>
            </div>

            <!-- Governança Clean em 1 linha + barra fina -->
            <div class="proj-gov-clean" onclick="event.stopPropagation(); showGovernanceExplainer('${p.folderName}', ${p.govPercent}, ${p.hasProjectMd}, ${p.hasCurrentState}, ${p.hasArchitecture}, ${p.hasDecisions})" title="Clique para ver o detalhamento do cálculo de governança">
                <div class="proj-gov-clean-head">
                    <span class="proj-gov-clean-label">🛡️ Governança</span>
                    <span class="proj-gov-val ${p.govPercent === 100 ? 'is-100' : 'is-partial'}">${p.govPercent}%</span>
                </div>
                <div class="proj-gov-track proj-gov-track-thin">
                    <div class="proj-gov-fill" style="width: ${p.govPercent}%; background: ${p.govBarColor};"></div>
                </div>
                <div class="proj-gov-inline-chips">
                    <span class="gov-mini-chip ${p.hasProjectMd ? 'valid' : 'pending'}" onclick="event.stopPropagation(); ${p.hasProjectMd ? `navigateTo('projects/${p.folderName}/PROJECT.md')` : `initializeContract('PROJECT.md')`}" title="${p.hasProjectMd ? '✓ PROJECT.md ativo (Clique para abrir)' : '⚠️ Clique para inicializar PROJECT.md'}">${p.hasProjectMd ? '✓' : '+'} PROJ</span>
                    <span class="gov-mini-chip ${p.hasCurrentState ? 'valid' : 'pending'}" onclick="event.stopPropagation(); ${p.hasCurrentState ? `navigateTo('projects/${p.folderName}/CURRENT_STATE.md')` : `initializeContract('CURRENT_STATE.md')`}" title="${p.hasCurrentState ? '✓ CURRENT_STATE.md ativo (Clique para abrir)' : '⚠️ Clique para inicializar CURRENT_STATE.md'}">${p.hasCurrentState ? '✓' : '+'} STATE</span>
                    <span class="gov-mini-chip ${p.hasArchitecture ? 'valid' : 'pending'}" onclick="event.stopPropagation(); ${p.hasArchitecture ? `navigateTo('projects/${p.folderName}/ARCHITECTURE.md')` : `initializeContract('ARCHITECTURE.md')`}" title="${p.hasArchitecture ? '✓ ARCHITECTURE.md ativo (Clique para abrir)' : '⚠️ Clique para inicializar ARCHITECTURE.md'}">${p.hasArchitecture ? '✓' : '+'} ARCH</span>
                    <span class="gov-mini-chip ${p.hasDecisions ? 'valid' : 'pending'}" onclick="event.stopPropagation(); ${p.hasDecisions ? `openProjectWorkspace('${p.folderName}', 'overview')` : `createNewDecisionRecord('${p.folderName}')`}" title="${p.hasDecisions ? '✓ Decisões (ADRs) registradas' : '⚠️ Clique para registrar a primeira decisão (ADR-001)'}">${p.hasDecisions ? '✓' : '+'} ADR</span>
                </div>
            </div>

            <!-- Rodapé Unificado: Métricas discretas + Ações sutis -->
            <div class="proj-clean-footer">
                <div class="proj-clean-metrics">
                    <span title="Documentos e especificações indexados">📄 <strong>${p.totalDocs}</strong></span>
                    <span class="proj-metric-sep">·</span>
                    <span title="Pesquisas no Research Lab">🔬 <strong>${p.totalLabs}</strong></span>
                </div>
                <div class="proj-clean-actions">
                    <button class="proj-icon-act" onclick="event.stopPropagation(); openProjectWorkspace('${p.folderName}', 'graph')" title="Explorar Grafo Neural 3D" aria-label="Grafo 3D">🔮</button>
                    ${p.totalLabs > 0 ? `<button class="proj-icon-act" onclick="event.stopPropagation(); openProjectWorkspace('${p.folderName}', 'research')" title="Abrir Research Lab (${p.totalLabs})" aria-label="Research Lab">🔬</button>` : ''}
                    <button class="proj-icon-act" onclick="event.stopPropagation(); openProjectWorkspace('${p.folderName}', 'settings')" title="Gerenciar Projeto" aria-label="Gerenciar">⚙️</button>
                    <button class="proj-open-link" onclick="event.stopPropagation(); openProjectWorkspace('${p.folderName}', 'overview')" title="Abrir Workspace">Abrir →</button>
                </div>
            </div>
        </div>
    `;
}

function renderSingleProjectListRowHtml(p) {
    const missing = [];
    if (!p.hasProjectMd) missing.push('PROJ');
    if (!p.hasCurrentState) missing.push('STATE');
    if (!p.hasArchitecture) missing.push('ARCH');
    if (!p.hasDecisions) missing.push('ADR');
    const missingText = missing.length > 0 ? ` · falta ${missing.join(', ')}` : '';

    return `
        <div class="proj-list-row" onclick="openProjectWorkspace('${p.folderName}')">
            <div class="proj-list-main">
                <div class="proj-list-title-wrap">
                    <div class="proj-list-title" title="${escapeHtml(p.title)} · projects/${p.folderName}/">${escapeHtml(p.title)}</div>
                    <div class="proj-list-desc" title="${escapeHtml(p.desc)}">${escapeHtml(p.desc)}</div>
                </div>
            </div>
            <div class="proj-list-stack-cell">
                <span class="proj-stack-chip proj-stack-clean proj-list-stack" title="${escapeHtml(p.stack)}">
                    <span>${p.stackIcon}</span><span class="proj-stack-text">${escapeHtml(p.stack)}</span>
                </span>
            </div>
            <div class="proj-list-status-cell">
                <span class="proj-status-chip ${p.statusClass} proj-list-status">
                    <span class="proj-pulse-dot ${p.statusColor}"></span>${p.statusBadge}
                </span>
            </div>
            <div class="proj-list-gov" onclick="event.stopPropagation(); showGovernanceExplainer('${p.folderName}', ${p.govPercent}, ${p.hasProjectMd}, ${p.hasCurrentState}, ${p.hasArchitecture}, ${p.hasDecisions})" title="Governança de Arquitetura: ${p.govPercent}%${missingText} (Clique para detalhar)">
                <div class="proj-gov-track proj-gov-track-thin" style="width:56px;">
                    <div class="proj-gov-fill" style="width: ${p.govPercent}%; background: ${p.govBarColor};"></div>
                </div>
                <span class="proj-gov-val ${p.govPercent === 100 ? 'is-100' : 'is-partial'}" style="font-size:11.5px;">${p.govPercent}%</span>
                ${missing.length > 0 ? `<span class="proj-list-missing">+${missing[0]}</span>` : ''}
            </div>
            <div class="proj-list-metrics">
                <span title="Documentos indexados">📄 ${p.totalDocs}</span>
                <span title="Research Labs">🔬 ${p.totalLabs}</span>
            </div>
            <div class="proj-clean-actions">
                <button class="proj-icon-act" onclick="event.stopPropagation(); openProjectWorkspace('${p.folderName}', 'graph')" title="Grafo Neural 3D" aria-label="Grafo 3D">🔮</button>
                <button class="proj-icon-act" onclick="event.stopPropagation(); openProjectWorkspace('${p.folderName}', 'settings')" title="Gerenciar Projeto" aria-label="Gerenciar">⚙️</button>
                <button class="proj-open-link" onclick="event.stopPropagation(); openProjectWorkspace('${p.folderName}', 'overview')" title="Abrir Workspace">Abrir →</button>
            </div>
        </div>
    `;
}

function applyDashboardProjectFilters() {
    const slot = document.getElementById('dynamicProjectsSlot');
    if (!slot) return;

    if (allDashboardProjects.length === 0) return;

    const query = (projectFilterState.search || '').trim().toLowerCase();
    const statusFilter = projectFilterState.status || 'all';
    const stackFilter = projectFilterState.stack || 'all';
    const govFilter = projectFilterState.governance || 'all';
    const sortVal = projectFilterState.sort || 'name_asc';

    // 1. Filtragem
    let filtered = allDashboardProjects.filter(p => {
        // Busca textual
        if (query) {
            const matchTitle = (p.title || '').toLowerCase().includes(query);
            const matchFolder = (p.folderName || '').toLowerCase().includes(query);
            const matchDesc = (p.desc || '').toLowerCase().includes(query);
            const matchStack = (p.stack || '').toLowerCase().includes(query);
            if (!matchTitle && !matchFolder && !matchDesc && !matchStack) {
                return false;
            }
        }

        // Filtro por Status
        if (statusFilter !== 'all') {
            if (p.statusId !== statusFilter && p.statusClass !== statusFilter) return false;
        }

        // Filtro por Stack
        if (stackFilter !== 'all') {
            if (p.stack !== stackFilter) return false;
        }

        // Filtro por Governança
        if (govFilter === '100') {
            if (p.govPercent !== 100) return false;
        } else if (govFilter === 'partial') {
            if (p.govPercent >= 100) return false;
        } else if (govFilter === 'labs') {
            if (p.totalLabs <= 0) return false;
        }

        return true;
    });

    // 2. Ordenação
    filtered.sort((a, b) => {
        if (sortVal === 'name_asc') {
            return (a.title || a.folderName).localeCompare(b.title || b.folderName);
        } else if (sortVal === 'name_desc') {
            return (b.title || b.folderName).localeCompare(a.title || a.folderName);
        } else if (sortVal === 'gov_desc') {
            if (b.govPercent !== a.govPercent) return b.govPercent - a.govPercent;
            return (a.title || a.folderName).localeCompare(b.title || b.folderName);
        } else if (sortVal === 'docs_desc') {
            if (b.totalDocs !== a.totalDocs) return b.totalDocs - a.totalDocs;
            return (a.title || a.folderName).localeCompare(b.title || b.folderName);
        } else if (sortVal === 'labs_desc') {
            if (b.totalLabs !== a.totalLabs) return b.totalLabs - a.totalLabs;
            return (a.title || a.folderName).localeCompare(b.title || b.folderName);
        }
        return 0;
    });

    // 3. Atualização dos Contadores e Controles na UI
    const totalCount = allDashboardProjects.length;
    const filteredCount = filtered.length;
    const isFiltered = query !== '' || statusFilter !== 'all' || stackFilter !== 'all' || govFilter !== 'all';

    const countBadge = document.getElementById('dashProjectsCountBadge');
    if (countBadge) {
        countBadge.textContent = isFiltered ? `${filteredCount} / ${totalCount}` : totalCount;
    }

    const counterEl = document.getElementById('projResultsCounter');
    if (counterEl) {
        if (isFiltered) {
            counterEl.innerHTML = `Exibindo <strong>${filteredCount}</strong> de <strong>${totalCount}</strong> projetos`;
        } else {
            counterEl.innerHTML = `Total de <strong>${totalCount}</strong> projetos conectados`;
        }
    }

    const resetBtn = document.getElementById('btnProjResetFilters');
    if (resetBtn) {
        resetBtn.style.display = (isFiltered || sortVal !== 'name_asc') ? 'inline-flex' : 'none';
    }

    const clearSearchBtn = document.getElementById('projSearchClearBtn');
    const searchKbdHint = document.getElementById('projSearchKbdHint');
    if (clearSearchBtn && searchKbdHint) {
        if (query) {
            clearSearchBtn.style.display = 'inline-flex';
            searchKbdHint.style.display = 'none';
        } else {
            clearSearchBtn.style.display = 'none';
            searchKbdHint.style.display = 'inline-block';
        }
    }

    // 4. Renderização dos Cards ou Empty State
    if (filtered.length === 0) {
        slot.innerHTML = `
            <div class="dash-projects-empty-card" style="grid-column: 1 / -1;">
                <div class="proj-empty-icon">🔍</div>
                <h3 class="proj-empty-title">Nenhum projeto encontrado</h3>
                <p class="proj-empty-desc">
                    Nenhum workspace sob governança corresponde aos termos ou filtros selecionados.
                </p>
                <div class="proj-empty-actions">
                    <button type="button" class="btn-proj-reset-filters" onclick="resetProjectFilters()" style="display: inline-flex;">
                        <span>↺</span> Limpar Filtros e Ver Todos (${totalCount})
                    </button>
                </div>
            </div>
        `;
        return;
    }

    // Sincroniza estado visual do toggle Grid/Lista
    document.querySelectorAll('#projViewModeToggle .proj-vt-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.mode === projectsViewMode);
    });
    slot.classList.toggle('proj-list-mode', projectsViewMode === 'list');

    let html = '';
    filtered.forEach(p => {
        html += projectsViewMode === 'list'
            ? renderSingleProjectListRowHtml(p)
            : renderSingleProjectCardHtml(p);
    });

    slot.innerHTML = html;
}

function handleProjectFilterChange() {
    const statusSelect = document.getElementById('projStatusFilter');
    const stackSelect = document.getElementById('projStackFilter');
    const govSelect = document.getElementById('projGovFilter');
    const sortSelect = document.getElementById('projSortSelect');

    if (statusSelect) projectFilterState.status = statusSelect.value;
    if (stackSelect) projectFilterState.stack = stackSelect.value;
    if (govSelect) projectFilterState.governance = govSelect.value;
    if (sortSelect) projectFilterState.sort = sortSelect.value;

    applyDashboardProjectFilters();
}

function handleProjectSearchInput(e) {
    projectFilterState.search = e ? e.target.value : '';
    applyDashboardProjectFilters();
}

function clearProjectSearch() {
    const input = document.getElementById('projSearchInput');
    if (input) {
        input.value = '';
        projectFilterState.search = '';
        input.focus();
    }
    applyDashboardProjectFilters();
}

function resetProjectFilters() {
    projectFilterState = {
        search: '',
        status: 'all',
        stack: 'all',
        governance: 'all',
        sort: 'name_asc'
    };

    const input = document.getElementById('projSearchInput');
    const statusSelect = document.getElementById('projStatusFilter');
    const stackSelect = document.getElementById('projStackFilter');
    const govSelect = document.getElementById('projGovFilter');
    const sortSelect = document.getElementById('projSortSelect');

    if (input) input.value = '';
    if (statusSelect) statusSelect.value = 'all';
    if (stackSelect) stackSelect.value = 'all';
    if (govSelect) govSelect.value = 'all';
    if (sortSelect) sortSelect.value = 'name_asc';

    applyDashboardProjectFilters();
}

window.handleProjectFilterChange = handleProjectFilterChange;
window.handleProjectSearchInput = handleProjectSearchInput;
window.clearProjectSearch = clearProjectSearch;
window.resetProjectFilters = resetProjectFilters;
window.renderDashboardProjects = renderDashboardProjects;
window.applyDashboardProjectFilters = applyDashboardProjectFilters;

function toggleSection(sectionId) {
    const items = document.getElementById(`section-${sectionId}`);
    if (!items) return;
    const chevron = document.getElementById(`chevron-sec_${sectionId}`) || (items.previousElementSibling ? items.previousElementSibling.querySelector('.tree-chevron, .chevron') : null);

    if (items.classList.contains('collapsed')) {
        items.classList.remove('collapsed');
        if (chevron) chevron.classList.remove('collapsed');
    } else {
        items.classList.add('collapsed');
        if (chevron) chevron.classList.add('collapsed');
    }
}

function toggleTreeGroup(groupId, event) {
    if (event) event.stopPropagation();
    const children = document.getElementById(`tree-children-${groupId}`);
    const chevron = document.getElementById(`chevron-${groupId}`);
    if (!children) return;

    if (children.classList.contains('collapsed')) {
        children.classList.remove('collapsed');
        if (chevron) chevron.classList.remove('collapsed');
    } else {
        children.classList.add('collapsed');
        if (chevron) chevron.classList.add('collapsed');
    }
}

// ── Navigation ────────────────────────────────────
function navigateTo(path) {
    currentPath = path;

    // Se houver busca ativa no menu lateral, limpa o filtro e restaura a árvore completa canônica
    const searchInput = document.getElementById('searchInput');
    if (searchInput && searchInput.value.trim() !== '') {
        const dropdown = document.getElementById('searchResultsDropdown');
        const clearBtn = document.getElementById('btnSidebarSearchClear');
        searchInput.value = '';
        if (dropdown) dropdown.style.display = 'none';
        if (clearBtn) clearBtn.style.display = 'none';
        buildSidebar();
    }

    // Update active state in sidebar
    document.querySelectorAll('.nav-item').forEach(el => {
        el.classList.toggle('active', el.dataset.path === path);
    });

    // Auto-expand all parent tree groups recursively if navigating to a nested item
    const activeItem = document.querySelector(`.nav-item[data-path="${path}"]`);
    if (activeItem) {
        let parentGroup = activeItem.closest('.nav-tree-group');
        while (parentGroup) {
            parentGroup.classList.add('has-active');
            const children = parentGroup.querySelector('.nav-tree-children');
            const chevron = parentGroup.querySelector('.tree-chevron');
            if (children && children.classList.contains('collapsed')) {
                children.classList.remove('collapsed');
                if (chevron) chevron.classList.remove('collapsed');
            }
            parentGroup = parentGroup.parentElement ? parentGroup.parentElement.closest('.nav-tree-group') : null;
        }
        try {
            activeItem.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        } catch (_) { }
    }


    // Special paths
    if (path === 'dashboard') {
        showDashboard();
        return;
    }

    if (path === 'graph') {
        showView('graph');
        return;
    }

    if (path === 'solution-docs') {
        showSolutionDocs();
        return;
    }

    if (path === 'ai-usage') {
        showUsageView();
        return;
    }

    if (typeof path === 'string' && path.startsWith('workspace:')) {
        const wsParts = path.split(':');
        const projName = wsParts[1];
        const tabId = wsParts[2] || null;
        if (projName && typeof openProjectWorkspace === 'function') {
            openProjectWorkspace(projName).then(() => {
                if (tabId && typeof switchProjectTab === 'function') {
                    switchProjectTab(tabId);
                }
            }).catch(() => {});
            return;
        }
    }

    // 1. Exact File Lookup first (NUNCA faz fuzzy match em caminho de pasta!)
    const normNavPath = String(path || '').replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
    const normNavLower = normNavPath.toLowerCase();

    if (window.VAULT) {
        const byPath = window.VAULT.filesByPath;
        const byId = window.VAULT.filesById;
        const exactFile = (byPath && (
            byPath.get(normNavPath) ||
            byPath.get(normNavLower) ||
            byPath.get(normNavPath + '.md') ||
            byPath.get(normNavLower + '.md')
        )) || (byId && byId.get(path));

        if (exactFile) {
            showDynamicDocument(exactFile);
            return;
        }
    }

    // 2. Roteamento Inteligente de Pastas Estruturais (abre a tela nativa correspondente do Cockpit)
    if (normNavLower === 'projects') {
        showDashboard();
        return;
    }

    const projRootMatch = /^projects\/([^/]+)$/i.exec(normNavPath);
    if (projRootMatch && typeof openProjectWorkspace === 'function') {
        openProjectWorkspace(projRootMatch[1]).catch(() => {});
        return;
    }

    const projResearchMatch = /^projects\/([^/]+)\/research$/i.exec(normNavPath);
    if (projResearchMatch && typeof openProjectWorkspace === 'function') {
        openProjectWorkspace(projResearchMatch[1]).then(() => {
            if (typeof switchProjectTab === 'function') switchProjectTab('research');
        }).catch(() => {});
        return;
    }

    const projMemoryMatch = /^projects\/([^/]+)\/memory$/i.exec(normNavPath);
    if (projMemoryMatch && typeof openProjectWorkspace === 'function') {
        openProjectWorkspace(projMemoryMatch[1]).then(() => {
            if (typeof switchProjectTab === 'function') switchProjectTab('memory');
        }).catch(() => {});
        return;
    }

    // 3. Verifica se é uma pasta real do Vault (impede que _fuzzyFindFile abra o 1º arquivo aleatório da pasta)
    const allVaultFiles = (window.VAULT && window.VAULT.data && window.VAULT.data.files) || [];
    const folderPrefix = normNavLower + '/';
    const isVaultFolder = allVaultFiles.some(f => {
        const fp = String(f.path || '').replace(/\\/g, '/').toLowerCase();
        return fp.startsWith(folderPrefix) || String(f.category || '').toLowerCase() === normNavLower;
    });

    if (isVaultFolder) {
        showGenericPage(normNavPath);
        return;
    }

    // 4. Fallback fuzzy apenas para wikilinks soltos que não correspondem a nenhuma pasta
    if (window.VAULT) {
        const fuzzyFile = window.VAULT.getFile(path);
        if (fuzzyFile) {
            showDynamicDocument(fuzzyFile);
            return;
        }
    }

    // 5. Página exploradora de pasta / seção
    showGenericPage(normNavPath || path);
}

function showDashboard() {
    currentView = 'dashboard';
    document.getElementById('dashboardOverlay')?.classList.add('active');
    document.getElementById('graphView')?.classList.remove('active');
    document.getElementById('docView')?.classList.remove('active');
    document.getElementById('projectWorkspaceView')?.classList.remove('active');
    document.getElementById('solutionDocsView')?.classList.remove('active');
    document.getElementById('usageView')?.classList.remove('active');
    document.getElementById('viewToggle')?.classList.remove('active');
    updateBreadcrumbs([{ label: '🧠 Visão Geral', path: 'dashboard' }]);
}

function showView(view) {
    if (view === 'graph') {
        currentView = 'graph';
        document.getElementById('dashboardOverlay')?.classList.remove('active');
        document.getElementById('graphView')?.classList.add('active');
        document.getElementById('docView')?.classList.remove('active');
        document.getElementById('projectWorkspaceView')?.classList.remove('active');
        document.getElementById('solutionDocsView')?.classList.remove('active');
        document.getElementById('usageView')?.classList.remove('active');
        document.getElementById('viewToggle')?.classList.add('active');
        updateBreadcrumbs([
            { label: '🧠 Visão Geral', path: 'dashboard' },
            { label: '🔮 Grafo Neural', path: 'graph' }
        ]);

        // Resize graph canvas
        if (graph) {
            setTimeout(() => graph._setupCanvas(), 100);
        }
    }
}

/**
 * Recuperação resiliente de diagramas arquiteturais com fallbacks de caminho
 * Garante que imagens SVG carreguem em qualquer ambiente: file:///, localhost, live-server ou subdiretórios
 */
function handleDiagramImgError(img, baseName) {
    if (!img) return;
    const isEn = (img.src && img.src.includes('-eng.svg')) || (window.currentLang === 'en');
    const finalFile = isEn ? baseName.replace(/\.svg$/, '-eng.svg') : baseName;
    const step = parseInt(img.dataset.retryStep || '0', 10);
    const candidates = [
        `assets/diagrams/${finalFile}`,
        `docs/brain-ui/assets/diagrams/${finalFile}`,
        `brain-ui/assets/diagrams/${finalFile}`,
        `/assets/diagrams/${finalFile}`,
        `./assets/diagrams/${finalFile}`
    ];
    if (step < candidates.length) {
        img.dataset.retryStep = String(step + 1);
        img.src = candidates[step];
    }
}

function showSolutionDocs() {
    currentView = 'docs';
    document.getElementById('dashboardOverlay')?.classList.remove('active');
    document.getElementById('graphView')?.classList.remove('active');
    document.getElementById('docView')?.classList.remove('active');
    document.getElementById('projectWorkspaceView')?.classList.remove('active');
    document.getElementById('usageView')?.classList.remove('active');
    document.getElementById('viewToggle')?.classList.remove('active');

    const sdocs = document.getElementById('solutionDocsView');
    if (sdocs) {
        sdocs.classList.add('active');
        sdocs.scrollTop = 0;
    }
    const bodyScroll = document.getElementById('sdocBodyScroll');
    if (bodyScroll) {
        bodyScroll.scrollTop = 0;
    }

    // Update active state in sidebar
    document.querySelectorAll('.nav-item').forEach(el => {
        el.classList.toggle('active', el.dataset.path === 'solution-docs');
    });

    updateBreadcrumbs([
        { label: '🧠 Visão Geral', path: 'dashboard' },
        { label: '📘 Documentação da Solução', path: 'solution-docs' }
    ]);

    // Setup scroll spy for TOC highlighting
    setupDocScrollSpy();
}

let _docScrollSpyInitialized = false;
function setupDocScrollSpy() {
    if (_docScrollSpyInitialized) return;
    const bodyScroll = document.getElementById('sdocBodyScroll');
    const sdocs = document.getElementById('solutionDocsView');
    const scrollTarget = (sdocs && sdocs.scrollHeight > sdocs.clientHeight) ? sdocs : bodyScroll;
    if (!scrollTarget) return;

    _docScrollSpyInitialized = true;
    scrollTarget.addEventListener('scroll', () => {
        const chapters = document.querySelectorAll('.sdoc-chapter');
        const tocLinks = document.querySelectorAll('.sdoc-toc-link');
        if (!chapters.length || !tocLinks.length) return;

        let currentCapId = '';
        chapters.forEach(ch => {
            const rect = ch.getBoundingClientRect();
            if (rect.top <= 200 && rect.bottom >= 80) {
                currentCapId = ch.id;
            }
        });

        if (currentCapId) {
            tocLinks.forEach(link => {
                link.classList.toggle('active', link.getAttribute('href') === `#${currentCapId}`);
            });
        }
    }, { passive: true });
}

function scrollToDocCap(capId, event) {
    if (event) event.preventDefault();
    const target = document.getElementById(capId);
    if (!target) return;

    // Highlight active link in TOC
    document.querySelectorAll('.sdoc-toc-link').forEach(link => {
        const href = link.getAttribute('href');
        if (href === `#${capId}`) {
            link.classList.add('active');
        } else {
            link.classList.remove('active');
        }
    });

    // Smooth scroll inside sdocBodyScroll, solutionDocsView or document
    const bodyScroll = document.getElementById('sdocBodyScroll');
    const sdocs = document.getElementById('solutionDocsView');

    if (bodyScroll && bodyScroll.scrollHeight > bodyScroll.clientHeight) {
        const topPos = target.offsetTop - bodyScroll.offsetTop - 16;
        bodyScroll.scrollTo({ top: Math.max(0, topPos), behavior: 'smooth' });
    } else if (sdocs && sdocs.scrollHeight > sdocs.clientHeight) {
        const topPos = target.offsetTop - sdocs.offsetTop - 16;
        sdocs.scrollTo({ top: Math.max(0, topPos), behavior: 'smooth' });
    } else {
        target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
}

let _lastOpenedDocPath = '';
let _currentFolderExplorerPath = '';

function stripLeadingTitleEmoji(rawTitle, icon) {
    let t = String(rawTitle || '').trim();
    if (!t) return '';
    if (icon) {
        const ic = String(icon).trim();
        if (ic && t.startsWith(ic)) {
            t = t.slice(ic.length).trim();
        }
    }
    const stripped = t.replace(/^(?:[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]\uFE0F?\s*)+/u, '').trim();
    return stripped || String(rawTitle || '').trim();
}

function showDynamicDocument(file) {
    currentView = 'doc';
    _currentFolderExplorerPath = '';
    if (file && file.path) {
        _lastOpenedDocPath = String(file.path).replace(/\\/g, '/');
    }
    document.getElementById('dashboardOverlay')?.classList.remove('active');
    document.getElementById('graphView')?.classList.remove('active');
    document.getElementById('docView')?.classList.add('active');
    document.getElementById('projectWorkspaceView')?.classList.remove('active');
    document.getElementById('solutionDocsView')?.classList.remove('active');
    document.getElementById('usageView')?.classList.remove('active');
    document.getElementById('viewToggle')?.classList.remove('active');

    const container = document.getElementById('docContainer');
    const renderedContent = window.VAULT.renderMarkdown(file.content, file.path);
    const sizeKb = (file.size / 1024).toFixed(1);

    container.innerHTML = `
        <div class="doc-meta">
            <span class="doc-meta-item">${file.icon} ${(file.category || 'DOC').toUpperCase()}</span>
            <span class="doc-meta-item">📁 ${file.path}</span>
            <span class="doc-meta-item">⚡ ${sizeKb} KB</span>
            ${file.mtime ? `<span class="doc-meta-item">🕒 ${new Date(file.mtime).toLocaleDateString('pt-BR')}</span>` : ''}
            <button class="btn-edit-glow" style="margin-left: auto; padding: 4px 12px; font-size: 11px;" onclick="openFileEditor('${file.path}', null, () => navigateTo('${file.path}'))">
                ✏️ Editar este Arquivo
            </button>
        </div>
        <div class="doc-markdown-body">
            ${renderedContent}
        </div>
    `;

    // Breadcrumbs
    const parts = file.path.split('/');
    const breadcrumbs = [{ label: '🧠 Visão Geral', path: 'dashboard' }];
    let accum = '';
    for (let i = 0; i < parts.length; i++) {
        accum += (i > 0 ? '/' : '') + parts[i];
        breadcrumbs.push({
            label: parts[i],
            path: accum
        });
    }
    updateBreadcrumbs(breadcrumbs);

    // Scroll to top
    document.getElementById('docView').scrollTop = 0;
}


function showGenericPage(path) {
    currentView = 'doc';
    document.getElementById('dashboardOverlay')?.classList.remove('active');
    document.getElementById('graphView')?.classList.remove('active');
    document.getElementById('docView')?.classList.add('active');
    document.getElementById('projectWorkspaceView')?.classList.remove('active');
    document.getElementById('solutionDocsView')?.classList.remove('active');
    document.getElementById('usageView')?.classList.remove('active');
    document.getElementById('viewToggle')?.classList.remove('active');

    const isEn = typeof getActiveCockpitLang === 'function' && getActiveCockpitLang() === 'en';
    const cleanPath = String(path || '').replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
    _currentFolderExplorerPath = cleanPath;
    const cleanLower = cleanPath.toLowerCase();
    const parts = cleanPath.split('/').filter(Boolean);
    const name = parts[parts.length - 1] || cleanPath;
    const folderIcon = getBreadcrumbSegmentIcon(name, cleanPath);

    // Separa subpastas diretas vs. arquivos diretos desta pasta
    const allFiles = (window.VAULT && window.VAULT.data && window.VAULT.data.files) || [];
    const prefix = cleanLower ? cleanLower + '/' : '';
    const subfolderMap = new Map();
    const directFiles = [];

    allFiles.forEach((f) => {
        const fp = String(f.path || '').replace(/\\/g, '/');
        const fpLower = fp.toLowerCase();
        if (cleanLower && fpLower.startsWith(prefix)) {
            const rel = fp.slice(prefix.length);
            const slashIdx = rel.indexOf('/');
            if (slashIdx === -1) {
                directFiles.push(f);
            } else {
                const subName = rel.slice(0, slashIdx);
                const subKey = subName.toLowerCase();
                if (!subfolderMap.has(subKey)) {
                    subfolderMap.set(subKey, {
                        name: subName,
                        path: `${cleanPath}/${subName}`,
                        count: 0,
                        containsLastRead: false
                    });
                }
                const entry = subfolderMap.get(subKey);
                entry.count++;
                if (_lastOpenedDocPath && _lastOpenedDocPath.toLowerCase() === fpLower) {
                    entry.containsLastRead = true;
                }
            }
        } else if (String(f.category || '').toLowerCase() === cleanLower) {
            directFiles.push(f);
        }
    });

    const subfolders = Array.from(subfolderMap.values()).sort((a, b) => a.name.localeCompare(b.name));
    directFiles.sort((a, b) => String(a.path || '').localeCompare(String(b.path || '')));

    // Fallback caso venha de seção virtual
    if (subfolders.length === 0 && directFiles.length === 0) {
        const fallbackItems = getItemsForPath(cleanPath);
        fallbackItems.forEach(item => {
            directFiles.push({
                path: item.path,
                title: item.label || item.title || item.name,
                icon: item.icon || '📄',
                size: item.size || 0
            });
        });
    }

    // Ações contextuais no topo do explorador de pasta (só mostra 'Voltar' se o arquivo ainda existir no Vault)
    const actionBtns = [];
    const lastDocStillExists = _lastOpenedDocPath && (
        !window.VAULT ||
        !window.VAULT.filesByPath ||
        window.VAULT.filesByPath.has(_lastOpenedDocPath) ||
        window.VAULT.filesByPath.has(_lastOpenedDocPath.toLowerCase())
    );
    if (lastDocStillExists) {
        const prevFileName = _lastOpenedDocPath.split('/').pop();
        actionBtns.push(`
            <button type="button" class="folder-explorer-btn is-back" data-bc-path="${escapeBreadcrumbAttr(_lastOpenedDocPath)}" onclick="navigateFromBreadcrumb(this)" title="${escapeBreadcrumbAttr(_lastOpenedDocPath)}">
                <span>←</span>
                <span>${isEn ? 'Back to' : 'Voltar para'} <strong>${escapeBreadcrumbAttr(prevFileName)}</strong></span>
            </button>
        `);
    }

    const projMatch = /^projects\/([^/]+)(?:\/(research))?/i.exec(cleanPath);
    if (projMatch) {
        const projName = projMatch[1];
        const isInsideResearch = Boolean(projMatch[2]);
        if (isInsideResearch) {
            actionBtns.push(`
                <button type="button" class="folder-explorer-btn" data-bc-path="${escapeBreadcrumbAttr(`workspace:${projName}:research`)}" onclick="navigateFromBreadcrumb(this)">
                    <span>🔬</span>
                    <span>${isEn ? 'Open Research Lab' : 'Abrir Research Lab'}</span>
                </button>
            `);
        } else {
            actionBtns.push(`
                <button type="button" class="folder-explorer-btn" data-bc-path="${escapeBreadcrumbAttr(`workspace:${projName}`)}" onclick="navigateFromBreadcrumb(this)">
                    <span>🚀</span>
                    <span>${isEn ? 'Project Workspace' : 'Painel do Projeto'}</span>
                </button>
            `);
        }
    }

    const totalNestedCount = directFiles.length + subfolders.reduce((acc, s) => acc + s.count, 0);
    const summaryLabel = isEn
        ? `${subfolders.length} subfolder(s) · ${directFiles.length} direct file(s) (${totalNestedCount} total)`
        : `${subfolders.length} subpasta(s) · ${directFiles.length} arquivo(s) direto(s) (${totalNestedCount} no total)`;

    const subfoldersHtml = subfolders.length > 0 ? `
        <div class="folder-section-heading">📂 ${isEn ? 'Subfolders' : 'Subpastas'} (${subfolders.length})</div>
        <div class="folder-cards-grid">
            ${subfolders.map((sf) => {
                const sfIcon = getBreadcrumbSegmentIcon(sf.name, sf.path);
                return `
                    <div class="folder-item-card is-subfolder ${sf.containsLastRead ? 'is-last-read' : ''}" data-bc-path="${escapeBreadcrumbAttr(sf.path)}" onclick="navigateFromBreadcrumb(this)">
                        <div class="folder-item-top">
                            <div class="folder-item-title">${sfIcon} ${escapeBreadcrumbAttr(sf.name)}</div>
                            ${sf.containsLastRead
                                ? `<span class="folder-item-pill">👁️ ${isEn ? 'Current branch' : 'Contém arquivo atual'}</span>`
                                : `<span class="folder-item-meta">${sf.count} ${isEn ? 'files' : 'arquivos'} →</span>`}
                        </div>
                        <div class="folder-item-meta">${escapeBreadcrumbAttr(sf.path)}/</div>
                    </div>
                `;
            }).join('')}
        </div>
    ` : '';

    const filesHtml = directFiles.length > 0 ? `
        <div class="folder-section-heading">📄 ${isEn ? 'Markdown Files in this Folder' : 'Arquivos Markdown nesta Pasta'} (${directFiles.length})</div>
        <div class="folder-cards-grid">
            ${directFiles.map((item) => {
                const itemPath = String(item.path || '').replace(/\\/g, '/');
                const fileName = itemPath.split('/').pop();
                const itemIcon = item.icon || '📄';
                const rawTitle = item.title || item.label || item.name || fileName;
                const displayTitle = stripLeadingTitleEmoji(rawTitle, itemIcon);
                const isLastRead = _lastOpenedDocPath && _lastOpenedDocPath.toLowerCase() === itemPath.toLowerCase();
                return `
                    <div class="folder-item-card ${isLastRead ? 'is-last-read' : ''}" data-bc-path="${escapeBreadcrumbAttr(itemPath)}" onclick="navigateFromBreadcrumb(this)">
                        <div class="folder-item-top">
                            <div class="folder-item-title">${itemIcon} ${escapeBreadcrumbAttr(displayTitle)}</div>
                            ${isLastRead ? `<span class="folder-item-pill">👁️ ${isEn ? 'Just read' : 'Lido agora'}</span>` : ''}
                        </div>
                        <div class="folder-item-meta">${escapeBreadcrumbAttr(fileName)}</div>
                    </div>
                `;
            }).join('')}
        </div>
    ` : (subfolders.length === 0 ? `
        <div style="padding: 24px; border-radius: 12px; background: rgba(255,255,255,0.025); border: 1px solid rgba(255,255,255,0.07); color: var(--text-tertiary); font-size: 13.5px;">
            ${isEn ? 'No Markdown files found in this folder.' : 'Nenhum arquivo Markdown encontrado diretamente nesta pasta.'}
        </div>
    ` : '');

    const container = document.getElementById('docContainer');
    container.innerHTML = `
        <div class="folder-explorer-hero">
            <div class="folder-explorer-top">
                <span class="folder-explorer-badge">📂 ${isEn ? 'Folder Explorer' : 'Explorador de Pasta'} · ${escapeBreadcrumbAttr(summaryLabel)}</span>
                <div class="folder-explorer-actions">${actionBtns.join('')}</div>
            </div>
            <h1 class="folder-explorer-title"><span class="folder-explorer-icon">${folderIcon}</span><span class="folder-explorer-name">${escapeBreadcrumbAttr(name)}</span></h1>
            <div class="folder-explorer-path">${escapeBreadcrumbAttr(cleanPath)}/</div>
        </div>
        ${subfoldersHtml}
        ${filesHtml}
    `;

    const breadcrumbs = [{ label: '🧠 Visão Geral', path: 'dashboard' }];
    let accum = '';
    for (let i = 0; i < parts.length; i++) {
        accum += (i > 0 ? '/' : '') + parts[i];
        breadcrumbs.push({ label: parts[i], path: accum });
    }
    updateBreadcrumbs(breadcrumbs);
    const docViewEl = document.getElementById('docView');
    if (docViewEl) docViewEl.scrollTop = 0;
}

function getItemsForPath(path) {
    if (!path) return [];
    const clean = path.toLowerCase().replace(/\\/g, '/');

    // Check in dynamic vault files
    if (window.VAULT && window.VAULT.data && window.VAULT.data.files) {
        const matches = window.VAULT.data.files.filter(f => {
            const p = f.path.toLowerCase().replace(/\\/g, '/');
            return p.startsWith(clean) || f.category.toLowerCase() === clean;
        });
        if (matches.length > 0) {
            return matches.map(f => ({
                path: f.path,
                label: f.title,
                icon: f.icon,
                size: f.size
            }));
        }
    }

    // Fallback to sections
    const sections = (window.VAULT && window.VAULT.data && window.VAULT.data.sections) || [];
    for (const section of sections) {
        if (section.id === path || section.items.some(i => i.path.startsWith(path))) {
            return section.items;
        }
    }
    return [];
}

let _lastBreadcrumbItems = null;
let _breadcrumbResizeTimer = null;

function escapeBreadcrumbAttr(val) {
    return String(val == null ? '' : val)
        .replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

function getBreadcrumbSegmentIcon(label, segPath) {
    const clean = String(label || '').toLowerCase();
    const p = String(segPath || '').toLowerCase();
    if (clean === 'projects' || p === 'projects') return '📦';
    if (clean === 'research' || p.endsWith('/research')) return '🔬';
    if (clean === 'decisions' || p.endsWith('/decisions')) return '⚖️';
    if (clean === 'memory' || p.endsWith('/memory')) return '💾';
    if (clean === 'knowledge') return '📘';
    if (clean === 'actionable') return '🛠️';
    if (clean === 'docs') return '📖';
    return '📁';
}

function getBreadcrumbDestinationKind(segPath, isEn) {
    const p = String(segPath || '').replace(/\\/g, '/').replace(/^\/+|\/+$/g, '');
    if (/^projects$/i.test(p)) return isEn ? 'Dashboard' : 'Painel';
    if (/^projects\/[^/]+$/i.test(p)) return isEn ? 'Project' : 'Projeto';
    if (/^projects\/[^/]+\/research$/i.test(p)) return 'Research Lab';
    if (/^projects\/[^/]+\/memory$/i.test(p)) return isEn ? 'Memory' : 'Memória';
    return isEn ? 'Folder' : 'Pasta';
}

function closeBreadcrumbPopover() {
    const pop = document.getElementById('breadcrumbPopover');
    const btn = document.getElementById('breadcrumbEllipsisBtn');
    if (pop) pop.classList.remove('open');
    if (btn) {
        btn.classList.remove('open');
        btn.setAttribute('aria-expanded', 'false');
    }
}

function toggleBreadcrumbPopover(event) {
    if (event) {
        event.stopPropagation();
        event.preventDefault();
    }
    const pop = document.getElementById('breadcrumbPopover');
    const btn = document.getElementById('breadcrumbEllipsisBtn');
    if (!pop || !btn) return;
    const willOpen = !pop.classList.contains('open');
    pop.classList.toggle('open', willOpen);
    btn.classList.toggle('open', willOpen);
    btn.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
}

function navigateFromBreadcrumb(el, closePop = false) {
    if (closePop) closeBreadcrumbPopover();
    const targetPath = el && el.dataset ? el.dataset.bcPath : '';
    if (targetPath) navigateTo(targetPath);
}

function copyBreadcrumbPath(btn) {
    if (!btn || !btn.dataset || !btn.dataset.bcPath) return;
    const targetPath = btn.dataset.bcPath;
    const isEn = typeof getActiveCockpitLang === 'function' && getActiveCockpitLang() === 'en';
    navigator.clipboard.writeText(targetPath).then(() => {
        const prevHtml = btn.innerHTML;
        btn.classList.add('copied');
        btn.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';
        setTimeout(() => {
            btn.classList.remove('copied');
            btn.innerHTML = prevHtml;
        }, 1600);
        if (typeof showSecondBrainToast === 'function') {
            showSecondBrainToast(isEn ? `📋 Path copied: <code>${escapeBreadcrumbAttr(targetPath)}</code>` : `📋 Caminho copiado: <code>${escapeBreadcrumbAttr(targetPath)}</code>`);
        }
    }).catch(() => {});
}

function updateBreadcrumbs(items) {
    const el = document.getElementById('breadcrumbs');
    if (!el || !Array.isArray(items) || items.length === 0) return;
    _lastBreadcrumbItems = items;

    const isEn = typeof getActiveCockpitLang === 'function' && getActiveCockpitLang() === 'en';

    // Caso 1: Home / Dashboard (1 item)
    if (items.length === 1) {
        el.innerHTML = `<span class="breadcrumb-item active" title="${escapeBreadcrumbAttr(items[0].label)}">${escapeBreadcrumbAttr(items[0].label)}</span>`;
        return;
    }

    const vw = (typeof window !== 'undefined' && window.innerWidth) ? window.innerWidth : 1440;
    const n = items.length;
    const rootItem = items[0];
    const lastItem = items[n - 1];

    let anchorItem = null;
    let parentItem = null;
    let hiddenItems = [];
    let middleVisible = [];

    if (n <= 3 || (n === 4 && vw > 1100)) {
        // Caminhos curtos: exibe todos os segmentos abertos em linha única
        middleVisible = items.slice(1, n - 1);
    } else if (vw <= 860) {
        // Janela muito estreita: 🧠 › ••• › arquivo.md
        hiddenItems = items.slice(1, n - 1);
    } else if (items[1] && items[1].path === 'projects' && n >= 5) {
        // Caminho profundo dentro de projeto: destaca o NOME DO PROJETO como âncora
        anchorItem = items[2];
        if (vw > 1240 && n >= 6) {
            parentItem = items[n - 2];
            hiddenItems = [items[1], ...items.slice(3, n - 2)];
        } else {
            hiddenItems = [items[1], ...items.slice(3, n - 1)];
        }
    } else {
        // Outros caminhos profundos: destaca o 1º segmento como âncora
        anchorItem = items[1];
        if (vw > 1240 && n >= 5) {
            parentItem = items[n - 2];
            hiddenItems = items.slice(2, n - 2);
        } else {
            hiddenItems = items.slice(2, n - 1);
        }
    }

    const sep = '<span class="breadcrumb-separator" aria-hidden="true">›</span>';
    const partsHtml = [];

    // 1. Raiz compacta (🧠)
    partsHtml.push(
        `<button type="button" class="breadcrumb-root-btn" data-bc-path="${escapeBreadcrumbAttr(rootItem.path)}" onclick="navigateFromBreadcrumb(this)" title="${isEn ? 'Back to Overview' : 'Voltar à Visão Geral'}" aria-label="${isEn ? 'Back to Overview' : 'Voltar à Visão Geral'}">🧠</button>`
    );

    // 2. Caminho curto sem colapso
    if (middleVisible.length > 0) {
        middleVisible.forEach((seg, idx) => {
            const cls = idx === 0 ? 'breadcrumb-item is-anchor' : 'breadcrumb-item is-parent';
            partsHtml.push(sep);
            partsHtml.push(
                `<span class="${cls}" data-bc-path="${escapeBreadcrumbAttr(seg.path)}" onclick="navigateFromBreadcrumb(this)" title="${escapeBreadcrumbAttr(seg.path)}">${escapeBreadcrumbAttr(seg.label)}</span>`
            );
        });
    } else {
        // 2a. Âncora principal (ex: nome do projeto)
        if (anchorItem) {
            partsHtml.push(sep);
            partsHtml.push(
                `<span class="breadcrumb-item is-anchor" data-bc-path="${escapeBreadcrumbAttr(anchorItem.path)}" onclick="navigateFromBreadcrumb(this)" title="${escapeBreadcrumbAttr(anchorItem.path)}">${escapeBreadcrumbAttr(anchorItem.label)}</span>`
            );
        }

        // 2b. Menu Popover ••• com os diretórios intermediários colapsados (com indentação hierárquica e badge de destino)
        if (hiddenItems.length > 0) {
            const hiddenListHtml = hiddenItems.map((h, idx) => {
                const icon = (/^projects\/[^/]+$/i.test(String(h.path || '')))
                    ? '🚀'
                    : getBreadcrumbSegmentIcon(h.label, h.path);
                const kindLabel = getBreadcrumbDestinationKind(h.path, isEn);
                const indentPx = 10 + Math.min(idx, 4) * 8;
                return `
                    <button type="button" class="breadcrumb-popover-item" style="padding-left:${indentPx}px;" data-bc-path="${escapeBreadcrumbAttr(h.path)}" onclick="navigateFromBreadcrumb(this, true)" title="${escapeBreadcrumbAttr(h.path)}">
                        <span class="breadcrumb-popover-icon">${icon}</span>
                        <span class="breadcrumb-popover-label">${escapeBreadcrumbAttr(h.label)}</span>
                        <span class="breadcrumb-popover-kind">${escapeBreadcrumbAttr(kindLabel)}</span>
                    </button>
                `;
            }).join('');

            const hiddenTooltip = hiddenItems.map(h => h.label).join(' › ');
            partsHtml.push(sep);
            partsHtml.push(`
                <span class="breadcrumb-ellipsis-wrap">
                    <button type="button" id="breadcrumbEllipsisBtn" class="breadcrumb-ellipsis-btn" onclick="toggleBreadcrumbPopover(event)" aria-haspopup="true" aria-expanded="false" title="${escapeBreadcrumbAttr((isEn ? 'Intermediate folders: ' : 'Pastas intermediárias: ') + hiddenTooltip)}">•••</button>
                    <div id="breadcrumbPopover" class="breadcrumb-popover" role="menu">
                        <div class="breadcrumb-popover-header">${isEn ? 'Path Folders' : 'Pastas do Caminho'} (${hiddenItems.length})</div>
                        ${hiddenListHtml}
                    </div>
                </span>
            `);
        }

        // 2c. Pasta pai imediata (em telas largas)
        if (parentItem) {
            partsHtml.push(sep);
            partsHtml.push(
                `<span class="breadcrumb-item is-parent" data-bc-path="${escapeBreadcrumbAttr(parentItem.path)}" onclick="navigateFromBreadcrumb(this)" title="${escapeBreadcrumbAttr(parentItem.path)}">${escapeBreadcrumbAttr(parentItem.label)}</span>`
            );
        }
    }

    // 3. Item ativo (documento/visão atual — maior prioridade visual)
    const isRealVaultPath = lastItem.path &&
        !['dashboard', 'graph', 'solution-docs', 'ai-usage'].includes(lastItem.path) &&
        !String(lastItem.path).startsWith('workspace:');

    partsHtml.push(sep);
    partsHtml.push(
        `<span class="breadcrumb-item active" title="${escapeBreadcrumbAttr(isRealVaultPath ? lastItem.path : lastItem.label)}">${escapeBreadcrumbAttr(lastItem.label)}</span>`
    );

    // 4. Botão discreto de copiar caminho relativo completo (padrão GitHub / VS Code)
    if (isRealVaultPath) {
        partsHtml.push(`
            <button type="button" class="breadcrumb-copy-btn" data-bc-path="${escapeBreadcrumbAttr(lastItem.path)}" onclick="copyBreadcrumbPath(this)" title="${escapeBreadcrumbAttr((isEn ? 'Copy path: ' : 'Copiar caminho: ') + lastItem.path)}" aria-label="${isEn ? 'Copy path' : 'Copiar caminho'}">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                    <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                    <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
                </svg>
            </button>
        `);
    }

    el.innerHTML = partsHtml.join('');
}

if (typeof window !== 'undefined') {
    window.toggleBreadcrumbPopover = toggleBreadcrumbPopover;
    window.navigateFromBreadcrumb = navigateFromBreadcrumb;
    window.copyBreadcrumbPath = copyBreadcrumbPath;

    document.addEventListener('click', (e) => {
        const wrap = e.target && e.target.closest ? e.target.closest('.breadcrumb-ellipsis-wrap') : null;
        if (!wrap) closeBreadcrumbPopover();
    });

    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') closeBreadcrumbPopover();
    });

    window.addEventListener('resize', () => {
        if (!_lastBreadcrumbItems || _lastBreadcrumbItems.length <= 2) return;
        clearTimeout(_breadcrumbResizeTimer);
        _breadcrumbResizeTimer = setTimeout(() => {
            updateBreadcrumbs(_lastBreadcrumbItems);
        }, 140);
    });

    window.addEventListener('cockpit:langchange', () => {
        if (_lastBreadcrumbItems && _lastBreadcrumbItems.length > 0) {
            updateBreadcrumbs(_lastBreadcrumbItems);
        }
        if (currentView === 'doc' && _currentFolderExplorerPath) {
            showGenericPage(_currentFolderExplorerPath);
        }
    });
}

// ── Dynamic Graph Category & Color Customization Panel ─────────
function setupGraphCategoryPanel(opts) {
    const wrap = document.getElementById(opts.wrapId);
    const trigger = document.getElementById(opts.triggerId);
    const triggerLabel = document.getElementById(opts.triggerLabelId);
    const triggerBadge = document.getElementById(opts.triggerBadgeId);
    const dropdown = document.getElementById(opts.dropdownId);
    const list = document.getElementById(opts.listId);
    const resetBtn = document.getElementById(opts.resetBtnId);
    const closeBtn = document.getElementById(opts.closeBtnId);
    const searchInput = document.getElementById(opts.searchInputId);
    const searchBadge = document.getElementById(opts.searchBadgeId);
    const countEl = document.getElementById(opts.nodeCountElId);
    const getGraph = opts.getGraphInstance;

    if (!wrap || !trigger || !dropdown || !list) return;

    const g = (typeof getGraph === 'function') ? getGraph() : getGraph;
    if (!g || typeof g.getDynamicCategories !== 'function') return;

    const { totalDocs, categories } = g.getDynamicCategories();

    // Toggle dropdown
    trigger.onclick = (e) => {
        e.stopPropagation();
        const isOpen = dropdown.style.display !== 'none';
        dropdown.style.display = isOpen ? 'none' : 'flex';
        wrap.classList.toggle('open', !isOpen);
    };

    if (closeBtn) {
        closeBtn.onclick = (e) => {
            e.stopPropagation();
            dropdown.style.display = 'none';
            wrap.classList.remove('open');
            if (typeof g.clearCategoryHighlight === 'function') g.clearCategoryHighlight();
        };
    }

    // Fechar ao clicar fora
    if (!wrap._docClickHandler) {
        wrap._docClickHandler = (e) => {
            if (!wrap.contains(e.target)) {
                dropdown.style.display = 'none';
                wrap.classList.remove('open');
                if (typeof g.clearCategoryHighlight === 'function') g.clearCategoryHighlight();
            }
        };
        document.addEventListener('click', wrap._docClickHandler);
    }

    // Botão Resetar Cores
    if (resetBtn) {
        resetBtn.onclick = (e) => {
            e.stopPropagation();
            if (typeof g.clearCategoryHighlight === 'function') g.clearCategoryHighlight();
            try {
                if (window.resetToDefaultColors) {
                    window.resetToDefaultColors();
                } else {
                    localStorage.removeItem('ai_second_brain_graph_colors');
                }
                const palette = window.HIERARCHY_PALETTE || {};
                categories.forEach(cat => {
                    const defaultFill = (palette[cat.key] && palette[cat.key].fill) || '#8b5cf6';
                    g.updateGroupColor(cat.key, defaultFill);
                    cat.color = defaultFill;
                });
                renderList();
                showToast('🎨 Cores restauradas para o padrão original!', 'success', 2500);
            } catch (err) { }
        };
    }

    function renderList() {
        const activeKey = g.currentCategory || 'all';

        // Atualiza trigger
        if (activeKey !== 'all') {
            const activeCat = categories.find(c => c.key === activeKey);
            trigger.classList.add('is-filtering');
            if (triggerLabel) triggerLabel.textContent = activeCat ? `${activeCat.icon} ${activeCat.label}` : 'Filtrado';
            if (triggerBadge) triggerBadge.textContent = activeCat ? activeCat.docCount : 0;
        } else {
            trigger.classList.remove('is-filtering');
            if (triggerLabel) triggerLabel.textContent = 'Camadas';
            if (triggerBadge) triggerBadge.textContent = categories.length;
        }

        // Gera HTML
        let html = `
            <div class="cat-item ${activeKey === 'all' ? 'is-active' : ''}" data-key="all">
                <div class="cat-item-left">
                    <span class="cat-item-icon">🌌</span>
                    <span class="cat-item-name">Todos os Documentos</span>
                </div>
                <span class="cat-item-count">${totalDocs}</span>
            </div>
        `;

        categories.forEach(cat => {
            const isActive = activeKey === cat.key;
            const curColor = (g.groupColors && g.groupColors[cat.key] && g.groupColors[cat.key].fill) || cat.color;

            html += `
                <div class="cat-item ${isActive ? 'is-active' : ''}" data-key="${cat.key}">
                    <div class="cat-item-left">
                        <div class="cat-item-color-box" title="Clique para trocar a cor desta camada">
                            <input type="color" class="cat-color-input" value="${curColor}" data-group="${cat.key}">
                            <span class="cat-color-swatch" style="background-color: ${curColor}; box-shadow: 0 0 8px ${curColor}55;"></span>
                        </div>
                        <span class="cat-item-icon">${cat.icon}</span>
                        <span class="cat-item-name">${cat.label}</span>
                    </div>
                    <span class="cat-item-count">${cat.docCount}</span>
                </div>
            `;
        });

        list.innerHTML = html;

        // Limpa destaque caso o cursor saia de toda a lista
        list.onmouseleave = () => {
            if (typeof g.clearCategoryHighlight === 'function') g.clearCategoryHighlight();
        };

        // Binds de hover e clique para filtrar
        list.querySelectorAll('.cat-item').forEach(itemEl => {
            const key = itemEl.getAttribute('data-key');

            itemEl.onmouseenter = () => {
                if (key !== 'all') {
                    if (typeof g.highlightCategory === 'function') g.highlightCategory(key);
                } else {
                    if (typeof g.clearCategoryHighlight === 'function') g.clearCategoryHighlight();
                }
            };
            itemEl.onmouseleave = () => {
                if (typeof g.clearCategoryHighlight === 'function') g.clearCategoryHighlight();
            };

            itemEl.onclick = (e) => {
                if (e.target.closest('.cat-item-color-box')) return;

                if (typeof g.clearCategoryHighlight === 'function') g.clearCategoryHighlight();
                const nextKey = (g.currentCategory === key || key === 'all') ? null : key;
                const filterRes = g.setCategoryFilter(nextKey);

                renderList();

                if (filterRes.isFiltering) {
                    if (searchBadge) {
                        searchBadge.textContent = `${filterRes.matchedCount} de ${filterRes.totalCount}`;
                        searchBadge.style.display = 'inline-block';
                    }
                    if (countEl) countEl.textContent = `${filterRes.matchedCount} de ${filterRes.totalCount}`;
                } else {
                    if (searchBadge && (!searchInput || !searchInput.value.trim())) {
                        searchBadge.style.display = 'none';
                    }
                    if (countEl) countEl.textContent = `${filterRes.totalCount}`;
                }
            };
        });

        // Binds do seletor de cor interativo
        list.querySelectorAll('.cat-color-input').forEach(colorInput => {
            const groupKey = colorInput.getAttribute('data-group');
            const swatch = colorInput.nextElementSibling;

            const handleColorChange = (e) => {
                e.stopPropagation();
                const newHex = colorInput.value;
                if (swatch) {
                    swatch.style.backgroundColor = newHex;
                    swatch.style.boxShadow = `0 0 8px ${newHex}55`;
                }

                const cat = categories.find(c => c.key === groupKey);
                if (cat) cat.color = newHex;
                if (window.HIERARCHY_PALETTE && window.HIERARCHY_PALETTE[groupKey]) {
                    window.HIERARCHY_PALETTE[groupKey].fill = newHex;
                    window.HIERARCHY_PALETTE[groupKey].stroke = newHex;
                }

                g.updateGroupColor(groupKey, newHex);

                try {
                    const saved = JSON.parse(localStorage.getItem('ai_second_brain_graph_colors') || '{}');
                    saved[groupKey] = newHex;
                    localStorage.setItem('ai_second_brain_graph_colors', JSON.stringify(saved));
                } catch (err) { }
            };

            colorInput.oninput = handleColorChange;
            colorInput.onchange = handleColorChange;
        });
    }

    renderList();
}

function initGraph() {
    const canvas = document.getElementById('graphCanvas');
    const tooltip = document.getElementById('graphTooltip');
    if (!canvas) return;

    graph = new BrainGraph(canvas, tooltip);

    let nodes = (window.VAULT && window.VAULT.data && window.VAULT.data.graphNodes) || [];
    let edges = (window.VAULT && window.VAULT.data && window.VAULT.data.graphEdges) || [];
    let colors = (window.VAULT && window.VAULT.data && window.VAULT.data.groupColors) || {};

    const allFiles = (window.VAULT && window.VAULT.data && window.VAULT.data.files) || [];
    if (typeof window.buildHierarchyGraph === 'function' && allFiles.length > 0) {
        const hg = window.buildHierarchyGraph(allFiles, {
            rootId: 'brain',
            rootLabel: 'AI Second Brain',
            rootIcon: '🧠',
            fileLabel: 'title'
        });
        nodes = hg.nodes;
        edges = hg.edges;
        colors = hg.colors;
    }

    graph.loadData(nodes, edges, colors);

    // Inicializa painel dinâmico de categorias e cores
    setupGraphCategoryPanel({
        wrapId: 'graphCatPanelWrap',
        triggerId: 'graphCatTrigger',
        triggerLabelId: 'graphCatTriggerLabel',
        triggerBadgeId: 'graphCatTriggerBadge',
        dropdownId: 'graphCatDropdown',
        listId: 'graphCatList',
        resetBtnId: 'btnGraphResetColors',
        closeBtnId: 'btnGraphCloseCat',
        searchInputId: 'graphSearchInput',
        searchBadgeId: 'graphSearchBadge',
        nodeCountElId: 'hudNodeCount',
        getGraphInstance: () => graph
    });

    if (typeof updateNodeStyleUI === 'function') {
        updateNodeStyleUI(graph.nodeStyle);
    }

    // Update HUD Node Count
    const nodeCountEl = document.getElementById('hudNodeCount');
    if (nodeCountEl) {
        nodeCountEl.textContent = nodes.length;
    }

    // Auto-órbita ativada por padrão
    const orbitBtn = document.getElementById('btnAutoOrbit');
    if (orbitBtn) orbitBtn.classList.add('active');
    const rotEl = document.getElementById('hudRotationPill');
    if (rotEl) {
        rotEl.textContent = '🪐 Em Órbita';
        rotEl.style.color = '#38bdf8';
    }

    // Camera update callback for HUD
    graph.onCameraChange = (state) => {
        const zoomEl = document.getElementById('hudZoomPill');
        const rEl = document.getElementById('hudRotationPill');
        const oBtn = document.getElementById('btnAutoOrbit');

        if (zoomEl) zoomEl.textContent = `🔍 ${state.zoomPercent}%`;
        const isOrbit = Boolean(state.autoRotate || state.autoOrbit);
        if (rEl) {
            if (isOrbit) {
                rEl.textContent = '🪐 Em Órbita';
                rEl.style.color = '#38bdf8';
            } else {
                rEl.textContent = '🌍 3D Planeta';
                rEl.style.color = '';
            }
        }
        if (oBtn) oBtn.classList.toggle('active', isOrbit);
    };

    // Single click: highlight
    graph.onNodeClick = (node) => {
        const hudNode = document.getElementById('hudSelectedNode');
        if (!hudNode) return;
        if (node) {
            hudNode.textContent = `🎯 ${node.label} (duplo-clique para abrir)`;
            hudNode.style.color = '#38bdf8';
        } else {
            hudNode.textContent = `⚡ Duplo-clique para abrir`;
            hudNode.style.color = '#c4b5fd';
        }
    };

    // Double click: open document or focus folder
    graph.onNodeDblClick = (node) => {
        if (!node) return;
        if (node.isFolder) {
            graph.focusNode(node);
            return;
        }
        if (node.path) {
            navigateTo(node.path);
        } else if (node.id) {
            navigateTo(node.id);
        }
    };

    graph.start();
}

// ── Graph Fullscreen Helpers ───────────────────────
function setupFullscreenButton(btnId, containerEl, getGraphInstance) {
    const btn = document.getElementById(btnId);
    if (!btn || !containerEl) return;

    btn.onclick = () => {
        const isFs = document.fullscreenElement === containerEl || containerEl.classList.contains('is-fullscreen');
        if (isFs) {
            if (document.fullscreenElement) {
                document.exitFullscreen().catch(() => { });
            }
            containerEl.classList.remove('is-fullscreen');
            btn.classList.remove('fullscreen-active');
        } else {
            if (containerEl.requestFullscreen) {
                containerEl.requestFullscreen().catch(() => {
                    containerEl.classList.add('is-fullscreen');
                    btn.classList.add('fullscreen-active');
                });
            } else {
                containerEl.classList.add('is-fullscreen');
                btn.classList.add('fullscreen-active');
            }
        }
        setTimeout(() => {
            const g = (typeof getGraphInstance === 'function') ? getGraphInstance() : getGraphInstance;
            if (g && typeof g.resize === 'function') g.resize();
        }, 100);
    };
}

// Escuta mudanças de fullscreen para sincronizar ícones e redimensionar Three.js
document.addEventListener('fullscreenchange', () => {
    const fsEl = document.fullscreenElement;
    const globalView = document.getElementById('graphView');
    const pwWrap = document.querySelector('.pw-graph-wrapper');
    const btnFs = document.getElementById('btnFullscreen');
    const btnPwFs = document.getElementById('btnPwFullscreen');

    if (btnFs) btnFs.classList.toggle('fullscreen-active', fsEl === globalView);
    if (btnPwFs) btnPwFs.classList.toggle('fullscreen-active', fsEl === pwWrap);

    setTimeout(() => {
        if (graph && typeof graph.resize === 'function') graph.resize();
        if (projectGraph && typeof projectGraph.resize === 'function') projectGraph.resize();
    }, 80);
});

// ── Graph Real-time Document Search Helper ────────
function setupGraphSearch(inputId, clearBtnId, badgeId, countElId, getGraphInstance) {
    const input = document.getElementById(inputId);
    const clearBtn = document.getElementById(clearBtnId);
    const badge = document.getElementById(badgeId);
    const countEl = document.getElementById(countElId);

    if (!input) return;

    const performFilter = () => {
        const g = (typeof getGraphInstance === 'function') ? getGraphInstance() : getGraphInstance;
        if (!g || typeof g.filterNodes !== 'function') return;

        const val = input.value || '';
        const hasText = val.trim().length > 0;

        if (clearBtn) clearBtn.style.display = hasText ? 'flex' : 'none';

        const res = g.filterNodes(val);

        if (res.isFiltering) {
            if (badge) {
                badge.textContent = `${res.matchedCount} encontrado${res.matchedCount === 1 ? '' : 's'}`;
                badge.style.display = 'inline-block';
            }
            if (countEl) {
                countEl.textContent = `${res.matchedCount} de ${res.totalCount}`;
            }
        } else {
            if (badge) badge.style.display = 'none';
            if (countEl) {
                countEl.textContent = `${res.totalCount}`;
            }
        }
    };

    input.addEventListener('input', performFilter);

    input.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            input.value = '';
            performFilter();
            input.blur();
        }
    });

    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            input.value = '';
            performFilter();
            input.focus();
        });
    }
}

function refreshApp() {
    buildSidebar();
    buildStats();
    renderDashboardProjects();
    if (typeof refreshProactiveGovernanceAlerts === 'function') {
        refreshProactiveGovernanceAlerts();
    }

    if (graph) {
        let nodes = (window.VAULT && window.VAULT.data && window.VAULT.data.graphNodes) || [];
        let edges = (window.VAULT && window.VAULT.data && window.VAULT.data.graphEdges) || [];
        let colors = (window.VAULT && window.VAULT.data && window.VAULT.data.groupColors) || {};

        const allFiles = (window.VAULT && window.VAULT.data && window.VAULT.data.files) || [];
        if (typeof window.buildHierarchyGraph === 'function' && allFiles.length > 0) {
            const hg = window.buildHierarchyGraph(allFiles, {
                rootId: 'brain',
                rootLabel: 'AI Second Brain',
                rootIcon: '🧠',
                fileLabel: 'title'
            });
            nodes = hg.nodes;
            edges = hg.edges;
            colors = hg.colors;
        }

        graph.loadData(nodes, edges, colors);

        setupGraphCategoryPanel({
            wrapId: 'graphCatPanelWrap',
            triggerId: 'graphCatTrigger',
            triggerLabelId: 'graphCatTriggerLabel',
            triggerBadgeId: 'graphCatTriggerBadge',
            dropdownId: 'graphCatDropdown',
            listId: 'graphCatList',
            resetBtnId: 'btnGraphResetColors',
            closeBtnId: 'btnGraphCloseCat',
            searchInputId: 'graphSearchInput',
            searchBadgeId: 'graphSearchBadge',
            nodeCountElId: 'hudNodeCount',
            getGraphInstance: () => graph
        });

        const nodeCountEl = document.getElementById('hudNodeCount');
        if (nodeCountEl) nodeCountEl.textContent = nodes.length;
    }

    if (currentPath && currentView === 'doc') {
        navigateTo(currentPath);
    }
}

// ── Search & Filters ──────────────────────────────
function clearSidebarFilter() {
    const searchInput = document.getElementById('searchInput');
    const dropdown = document.getElementById('searchResultsDropdown');
    const clearBtn = document.getElementById('btnSidebarSearchClear');

    if (searchInput) searchInput.value = '';
    if (dropdown) dropdown.style.display = 'none';
    if (clearBtn) clearBtn.style.display = 'none';

    // Reconstroi completamente a barra lateral no seu formato original e estruturado
    buildSidebar();

    // Se houver um documento ativo, garante destaque e expansão das pastas ancestrais
    if (currentPath) {
        document.querySelectorAll('.nav-item').forEach(el => {
            el.classList.toggle('active', el.dataset.path === currentPath);
        });
        const activeItem = document.querySelector(`.nav-item[data-path="${currentPath}"]`);
        if (activeItem) {
            let parentGroup = activeItem.closest('.nav-tree-group');
            while (parentGroup) {
                parentGroup.classList.add('has-active');
                const children = parentGroup.querySelector('.nav-tree-children');
                const chevron = parentGroup.querySelector('.tree-chevron');
                if (children && children.classList.contains('collapsed')) {
                    children.classList.remove('collapsed');
                    if (chevron) chevron.classList.remove('collapsed');
                }
                parentGroup = parentGroup.parentElement ? parentGroup.parentElement.closest('.nav-tree-group') : null;
            }
        }
    }
}
window.clearSidebarFilter = clearSidebarFilter;

function onSearchResultClick(path) {
    clearSidebarFilter();
    navigateTo(path);
}
window.onSearchResultClick = onSearchResultClick;

function setupSearch() {
    const searchInput = document.getElementById('searchInput');
    if (!searchInput) return;

    const clearBtn = document.getElementById('btnSidebarSearchClear');
    if (clearBtn) {
        clearBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            clearSidebarFilter();
            searchInput.focus();
        });
    }

    let dropdown = document.getElementById('searchResultsDropdown');
    if (!dropdown) {
        dropdown = document.createElement('div');
        dropdown.id = 'searchResultsDropdown';
        dropdown.className = 'search-dropdown';
        searchInput.parentElement.parentElement.appendChild(dropdown);
    }

    searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            clearSidebarFilter();
            searchInput.blur();
        }
    });

    searchInput.addEventListener('input', (e) => {
        const query = e.target.value.trim();

        if (!query) {
            clearSidebarFilter();
            return;
        }

        if (clearBtn) clearBtn.style.display = 'flex';
        filterSidebar(query.toLowerCase());

        const results = window.VAULT ? window.VAULT.search(query) : [];
        if (results.length === 0) {
            dropdown.innerHTML = `<div style="padding: 12px; color: var(--text-tertiary); font-size: 13px;">Nenhum arquivo encontrado para "${escapeHtml(query)}"</div>`;
            dropdown.style.display = 'block';
            return;
        }

        dropdown.innerHTML = results.map(r => `
            <div class="search-result-item" onclick="onSearchResultClick('${escapeHtml(r.file.path)}')">
                <div class="search-result-title">${r.file.icon || '📄'} ${escapeHtml(stripLeadingTitleEmoji(r.file.title, r.file.icon))}</div>
                <div class="search-result-path">${escapeHtml(r.file.path)}</div>
                <div class="search-result-snippet">${r.snippet}</div>
            </div>
        `).join('');
        dropdown.style.display = 'block';
    });

    document.addEventListener('click', (e) => {
        if (!searchInput.contains(e.target) && !dropdown.contains(e.target) && (!clearBtn || !clearBtn.contains(e.target))) {
            dropdown.style.display = 'none';
        }
    });
}

function filterSidebar(query) {
    if (!query) {
        clearSidebarFilter();
        return;
    }

    const clearBtn = document.getElementById('btnSidebarSearchClear');
    if (clearBtn) clearBtn.style.display = 'flex';

    // 1. Filtra itens folhas (arquivos navegáveis)
    const leafItems = document.querySelectorAll('#sidebarNav .nav-item:not(.nav-tree-header)');
    leafItems.forEach(item => {
        const label = (item.querySelector('.nav-item-label')?.textContent || item.textContent || '').toLowerCase();
        const match = label.includes(query);
        item.style.display = match ? '' : 'none';
    });

    // 2. Filtra grupos em árvore de baixo para cima (maior profundidade primeiro)
    const treeGroups = Array.from(document.querySelectorAll('#sidebarNav .nav-tree-group'));
    treeGroups.sort((a, b) => {
        const depthA = parseInt((a.className.match(/tree-level-(\d+)/) || [0, 0])[1], 10) || 0;
        const depthB = parseInt((b.className.match(/tree-level-(\d+)/) || [0, 0])[1], 10) || 0;
        return depthB - depthA;
    });

    treeGroups.forEach(group => {
        const headerLabel = (group.querySelector(':scope > .nav-tree-header .nav-item-label')?.textContent || '').toLowerCase();
        const headerMatch = headerLabel.includes(query);

        // Verifica se há nós filhos (arquivos ou subgrupos) visíveis
        const hasVisibleChild = Array.from(group.querySelectorAll(':scope > .nav-tree-children > .nav-item, :scope > .nav-tree-children > .nav-tree-group'))
            .some(el => el.style.display !== 'none');

        const hasVisible = headerMatch || hasVisibleChild;

        if (headerMatch) {
            // Se o nome da pasta corresponde à busca, exibe seus itens filhos
            group.querySelectorAll('.nav-item, .nav-tree-group').forEach(el => el.style.display = '');
        }

        group.style.display = hasVisible ? '' : 'none';

        if (hasVisible) {
            const childrenContainer = group.querySelector(':scope > .nav-tree-children');
            const chevron = group.querySelector(':scope > .nav-tree-header .tree-chevron');
            if (childrenContainer) childrenContainer.classList.remove('collapsed');
            if (chevron) chevron.classList.remove('collapsed');
        }
    });

    // 3. Filtra seções principais de governança (.nav-section)
    const sections = document.querySelectorAll('#sidebarNav .nav-section');
    sections.forEach(sec => {
        const hasVisible = Array.from(sec.querySelectorAll('.nav-item, .nav-tree-group'))
            .some(el => el.style.display !== 'none');
        sec.style.display = hasVisible ? '' : 'none';
        if (hasVisible) {
            const items = sec.querySelector('.nav-section-items');
            const chevron = sec.querySelector('.tree-chevron, .chevron');
            if (items) items.classList.remove('collapsed');
            if (chevron) chevron.classList.remove('collapsed');
        }
    });

    // 4. Cabeçalho de projetos e divisores
    const projectsSec = document.getElementById('section-projects');
    const projectsVisible = projectsSec && Array.from(projectsSec.querySelectorAll('.nav-tree-group, .nav-item'))
        .some(el => el.style.display !== 'none');
    if (projectsSec) projectsSec.style.display = projectsVisible ? '' : 'none';

    const worldHeader = document.querySelector('.sidebar-world-header');
    if (worldHeader) worldHeader.style.display = projectsVisible ? '' : 'none';

    const divider = document.querySelector('.sidebar-divider');
    const frameworkVisible = Array.from(sections).some(s => s.style.display !== 'none');
    if (divider) divider.style.display = frameworkVisible ? '' : 'none';
}

// ── Event Listeners ───────────────────────────────
function setupEventListeners() {
    // Blindagem de formulários do Quickstart contra submissão involuntária por Enter ao digitar
    if (typeof setupQuickstartFormKeyguards === 'function') {
        setupQuickstartFormKeyguards();
    }

    // Sidebar toggle
    const sidebarToggle = document.getElementById('sidebarToggle');
    if (sidebarToggle) {
        sidebarToggle.addEventListener('click', () => {
            const sidebar = document.getElementById('sidebar');
            sidebarCollapsed = !sidebarCollapsed;
            sidebar.classList.toggle('collapsed', sidebarCollapsed);

            setTimeout(() => {
                if (graph) graph._setupCanvas();
            }, 450);
        });
    }

    // View toggle
    const viewToggle = document.getElementById('viewToggle');
    if (viewToggle) {
        viewToggle.addEventListener('click', () => {
            if (currentView === 'graph') {
                showDashboard();
            } else {
                showView('graph');
            }
        });
    }

    // Folder connect button
    const btnConnect = document.getElementById('btnConnectFolder');
    const folderInput = document.getElementById('folderPickerInput');
    if (btnConnect && folderInput) {
        btnConnect.addEventListener('click', () => folderInput.click());
        folderInput.addEventListener('change', async function () {
            if (window.VAULT) {
                await window.VAULT.connectFolderFromInput(this);
                refreshApp();
            }
        });
    }

    // ── Graph HUD Buttons ─────────────────────────────
    const btnZoomIn = document.getElementById('btnZoomIn');
    const btnZoomOut = document.getElementById('btnZoomOut');
    const btnRotateLeft = document.getElementById('btnRotateLeft');
    const btnRotateRight = document.getElementById('btnRotateRight');
    const btnAutoOrbit = document.getElementById('btnAutoOrbit');
    const btnShake = document.getElementById('btnShake');
    const btnResetView = document.getElementById('btnResetView');

    if (btnZoomIn) btnZoomIn.addEventListener('click', () => graph && graph.zoomIn());
    if (btnZoomOut) btnZoomOut.addEventListener('click', () => graph && graph.zoomOut());
    if (btnRotateLeft) btnRotateLeft.addEventListener('click', () => graph && graph.rotateBy(-Math.PI / 8));
    if (btnRotateRight) btnRotateRight.addEventListener('click', () => graph && graph.rotateBy(Math.PI / 8));
    if (btnAutoOrbit) btnAutoOrbit.addEventListener('click', () => {
        if (graph) {
            const isActive = graph.toggleAutoOrbit();
            btnAutoOrbit.classList.toggle('active', isActive);
        }
    });
    if (btnShake) btnShake.addEventListener('click', () => {
        if (graph) {
            if (typeof graph.pulseSurge === 'function') graph.pulseSurge();
            else graph.reheat(1.0);
        }
    });
    if (btnResetView) btnResetView.addEventListener('click', () => graph && graph.resetView());

    // Fullscreen do Grafo Global
    setupFullscreenButton('btnFullscreen', document.getElementById('graphView'), () => graph);

    // Pesquisa de documentos em tempo real no Grafo Global
    setupGraphSearch('graphSearchInput', 'btnGraphSearchClear', 'graphSearchBadge', 'hudNodeCount', () => graph);

    // Node Style Toggle (Esferas vs Neurônios)
    function updateNodeStyleUI(style) {
        const isNeuron = style === 'neuron';
        const iconEl = document.getElementById('nodeStyleIcon');
        const pwIconEl = document.getElementById('pwNodeStyleIcon');
        const btn = document.getElementById('btnToggleNodeStyle');
        const pwBtn = document.getElementById('btnPwToggleNodeStyle');

        if (iconEl) iconEl.textContent = isNeuron ? '🧠' : '🪐';
        if (pwIconEl) pwIconEl.textContent = isNeuron ? '🧠' : '🪐';
        if (btn) btn.title = isNeuron ? 'Estilo atual: 🧠 Neurônios (clique para Esferas)' : 'Estilo atual: 🪐 Esferas (clique para Neurônios)';
        if (pwBtn) pwBtn.title = isNeuron ? 'Estilo atual: 🧠 Neurônios (clique para Esferas)' : 'Estilo atual: 🪐 Esferas (clique para Neurônios)';
    }
    window.updateNodeStyleUI = updateNodeStyleUI;

    const btnToggleNodeStyle = document.getElementById('btnToggleNodeStyle');
    if (btnToggleNodeStyle) {
        btnToggleNodeStyle.addEventListener('click', () => {
            if (graph) {
                const next = graph.toggleNodeStyle();
                if (projectGraph) projectGraph.setNodeStyle(next);
                updateNodeStyleUI(next);
            }
        });
    }

    // Icon Toggle
    const toggleIcons = document.getElementById('toggleIcons');
    if (toggleIcons) {
        toggleIcons.addEventListener('change', (e) => {
            if (graph) {
                graph.setShowIcons(e.target.checked);
            }
        });
    }

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        const searchInput = document.getElementById('searchInput');

        if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
            e.preventDefault();
            if (searchInput) searchInput.focus();
            return;
        }

        if (searchInput && document.activeElement === searchInput) {
            if (e.key === 'Escape') {
                searchInput.value = '';
                searchInput.blur();
                filterSidebar('');
                const dropdown = document.getElementById('searchResultsDropdown');
                if (dropdown) dropdown.style.display = 'none';
            }
            return;
        }

        // Nunca interceptar teclas enquanto o usuário digita em qualquer campo editável
        // (pesquisa do grafo, editor Markdown, formulários) ou compõe acentos (dead keys / IME)
        const ae = document.activeElement;
        const isEditable = ae && (
            ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT' || ae.isContentEditable
        );
        if (isEditable || e.isComposing || e.key === 'Dead' || e.keyCode === 229) {
            return;
        }

        if (currentView === 'graph' && graph) {
            if (e.key === '+' || e.key === '=') {
                e.preventDefault();
                graph.zoomIn();
            } else if (e.key === '-' || e.key === '_') {
                e.preventDefault();
                graph.zoomOut();
            } else if (e.key === '0') {
                e.preventDefault();
                graph.resetView();
            } else if (e.key.toLowerCase() === 'r') {
                e.preventDefault();
                graph.rotateBy(e.shiftKey ? -Math.PI / 8 : Math.PI / 8);
            } else if (e.key.toLowerCase() === 'o') {
                e.preventDefault();
                const isActive = graph.toggleAutoOrbit();
                if (btnAutoOrbit) btnAutoOrbit.classList.toggle('active', isActive);
            } else if (e.code === 'Space') {
                e.preventDefault();
                graph.reheat(1.0);
            } else if (e.key.toLowerCase() === 'n') {
                e.preventDefault();
                let next = 'sphere';
                if (graph) {
                    next = graph.toggleNodeStyle();
                    if (projectGraph) projectGraph.setNodeStyle(next);
                } else if (projectGraph) {
                    next = projectGraph.toggleNodeStyle();
                }
                updateNodeStyleUI(next);
            } else if (e.key.toLowerCase() === 'i') {
                e.preventDefault();
                if (toggleIcons) {
                    toggleIcons.checked = !toggleIcons.checked;
                    graph.setShowIcons(toggleIcons.checked);
                }
            }
        }

        if (e.key === 'Escape') {
            const confirmModal = document.getElementById('qsConfirmExitModal');
            if (confirmModal && confirmModal.style.display !== 'none') {
                cancelQuickstartExit();
                return;
            }

            const valModal = document.getElementById('qsGrillValidationModal');
            if (valModal && valModal.style.display !== 'none') {
                closeGrillValidationModal(true);
                return;
            }

            const clarifyModal = document.getElementById('qsClarificationModal');
            if (clarifyModal && clarifyModal.style.display !== 'none') {
                closeClarificationModal();
                return;
            }

            const fileEditorModal = document.getElementById('fileEditorModal');
            if (fileEditorModal && fileEditorModal.style.display !== 'none') {
                if (typeof requestCloseFileEditor === 'function') {
                    requestCloseFileEditor();
                } else {
                    closeFileEditor();
                }
                return;
            }

            const rlModal = document.getElementById('researchModal');
            if (rlModal && rlModal.style.display !== 'none') {
                const topicInput = document.getElementById('rlTopicInput');
                if (topicInput && topicInput.value.trim().length > 0) {
                    showBrainConfirm({
                        title: 'Descartar pesquisa em andamento?',
                        icon: '⚠️',
                        message: 'Você possui um tema ou definição preenchida. Deseja realmente descartar?',
                        okText: 'Descartar',
                        cancelText: 'Continuar',
                        type: 'warning'
                    }).then(discard => {
                        if (discard) closeResearchModal();
                    });
                } else {
                    closeResearchModal();
                }
                return;
            }

            const aiErrModal = document.getElementById('aiErrorModal');
            if (aiErrModal && aiErrModal.style.display !== 'none') {
                closeAiErrorModal();
                return;
            }

            const qsModal = document.getElementById('quickstartModal');
            if (qsModal && qsModal.style.display !== 'none') {
                requestCloseQuickstartWizard();
                return;
            }
            if (currentView !== 'dashboard') {
                showDashboard();
            }
        }
    });

    // Setup Stack Chips for Quickstart Studio
    const chipsContainer = document.getElementById('qsStackChips');
    if (chipsContainer) {
        chipsContainer.querySelectorAll('.qs-chip').forEach(chip => {
            chip.addEventListener('click', () => {
                chipsContainer.querySelectorAll('.qs-chip').forEach(c => c.classList.remove('active'));
                chip.classList.add('active');
                const stackVal = chip.dataset.stack || chip.textContent.trim();
                const stackInput = document.getElementById('qsNewStack');
                if (stackInput) {
                    stackInput.value = stackVal;
                    if (stackVal === 'Livre / Multi-stack') {
                        stackInput.focus();
                        stackInput.select();
                    }
                }
            });
        });
    }
}

// ═══════════════════════════════════════════════════
// QUICKSTART STUDIO CONTROLLER
// ═══════════════════════════════════════════════════
let quickstartMode = 'new';
let quickstartStep = 1;
let pathValidationTimer = null;

function onQuickstartDescInput(val) {
    const nudge = document.getElementById('qsDescNudge');
    if (!nudge) return;
    const text = (val || '').trim();
    if (text.length >= 8) {
        nudge.classList.add('filled');
        nudge.innerHTML = `
            <span class="qs-nudge-icon">✨</span>
            <span class="qs-nudge-text">
                <strong>Contexto registrado!</strong> A Sabatina da IA usará este objetivo para calibrar perguntas e contratos sob medida.
            </span>
        `;
    } else {
        nudge.classList.remove('filled');
        nudge.innerHTML = `
            <span class="qs-nudge-icon">💡</span>
            <span class="qs-nudge-text">
                <strong>Dica:</strong> Uma breve descrição (ex: <em>"App de receitas de bolos"</em> ou <em>"Microsserviço de pagamentos"</em>) ajuda o Grill Studio a entender o domínio de negócio e gerar contratos cirúrgicos sem suposições.
            </span>
        `;
    }
}

function openQuickstartWizard(defaultMode = null) {
    const modal = document.getElementById('quickstartModal');
    if (!modal) return;

    // Registra listener de mousedown no modal para prevenir fechamento involuntário ao arrastar o mouse entre campos
    if (!modal.dataset.backdropGuarded) {
        modal.dataset.backdropGuarded = 'true';
        modal.addEventListener('mousedown', (e) => {
            qsBackdropMouseDownTarget = e.target;
        });
    }

    // Protege os formulários do Quickstart contra submissão involuntária por Enter ao digitar
    setupQuickstartFormKeyguards();

    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';

    // Reset fields
    const nameInput = document.getElementById('qsNewName');
    const descInput = document.getElementById('qsNewDesc');
    const linkNameInput = document.getElementById('qsLinkName');
    const linkPathInput = document.getElementById('qsLinkPath');

    if (nameInput) nameInput.value = '';
    if (descInput) {
        descInput.value = '';
        onQuickstartDescInput('');
    }
    if (linkNameInput) linkNameInput.value = '';
    if (linkPathInput) linkPathInput.value = '';

    const feedback = document.getElementById('qsPathFeedback');
    if (feedback) {
        feedback.style.display = 'none';
        feedback.className = 'qs-path-feedback';
        feedback.innerHTML = '';
    }

    // Reset Sabatina / Grill state
    currentGrillQuestions = [];
    currentGrillProjectInfo = null;
    currentGrillValidationIssue = null;
    resetQuickstartTech();
    resetQuickstartSpecs();
    const grillListEl = document.getElementById('qsGrillQuestionsList');
    if (grillListEl) grillListEl.innerHTML = '';
    const grillContainerEl = document.getElementById('qsGrillQuestionsContainer');
    if (grillContainerEl) grillContainerEl.style.display = 'none';

    if (defaultMode) {
        selectQuickstartMode(defaultMode);
    } else {
        goToQuickstartStep(1);
    }
}

let qsBackdropMouseDownTarget = null;

/**
 * Fornece feedback visual elegante (shake) quando o usuário clica no backdrop
 * de um modal interativo protegido, garantindo que o modal nunca feche sem ação explícita.
 */
function triggerModalStaticFeedback(modalEl) {
    if (!modalEl) return;
    const card = modalEl.querySelector(
        '.quickstart-modal-card, .editor-modal-card, .ai-settings-card, ' +
        '.research-modal-card, .ask-brain-modal-card, .qs-val-modal-card, ' +
        '.brain-dialog-card, .changelog-modal-box, .locale-modal-box, ' +
        '.ai-welcome-card, .ai-quota-card, [role="dialog"]'
    ) || modalEl.firstElementChild;
    if (card) {
        card.classList.remove('modal-static-shake');
        void card.offsetWidth; // Força reflow para reiniciar animação
        card.classList.add('modal-static-shake');
        setTimeout(() => {
            card.classList.remove('modal-static-shake');
        }, 400);
    }
}
window.triggerModalStaticFeedback = triggerModalStaticFeedback;

/**
 * Previne que pressionar a tecla Enter em campos de texto nos formulários do Quickstart
 * submeta prematuramente os formulários enquanto o usuário digita.
 */
function setupQuickstartFormKeyguards() {
    const formNew = document.getElementById('qsFormNew');
    if (formNew && !formNew.dataset.enterGuarded) {
        formNew.dataset.enterGuarded = 'true';
        formNew.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && e.target && e.target.tagName === 'INPUT' && e.target.type !== 'submit') {
                e.preventDefault();
                if (e.target.id === 'qsNewName') {
                    const desc = document.getElementById('qsNewDesc');
                    if (desc) desc.focus();
                }
            }
        });
    }

    const formLink = document.getElementById('qsFormLink');
    if (formLink && !formLink.dataset.enterGuarded) {
        formLink.dataset.enterGuarded = 'true';
        formLink.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && e.target && e.target.tagName === 'INPUT' && e.target.type !== 'submit') {
                e.preventDefault();
                if (e.target.id === 'qsLinkPath') {
                    if (typeof validatePathLive === 'function') validatePathLive();
                    const linkName = document.getElementById('qsLinkName');
                    if (linkName) linkName.focus();
                }
            }
        });
    }
}
window.setupQuickstartFormKeyguards = setupQuickstartFormKeyguards;

function hasQuickstartProgress() {
    // 1. Se o usuário está no Passo 3 ("Conectado!"), os arquivos já foram
    // gravados com sucesso no disco pelo botão verde ("💾 Aprovar e Criar Projeto no Disco"). Não há risco de perda.
    if (typeof quickstartStep !== 'undefined' && quickstartStep === 3) return false;

    // 2. Se avançou para o Passo 2 (formulário Greenfield/Brownfield, sabatina, síntese ou revisão de contratos),
    // o usuário já avançou e está preenchendo etapas ativas.
    if (typeof quickstartStep !== 'undefined' && quickstartStep === 2) return true;

    // 3. Se por qualquer motivo está no Passo 1, mas já possui dados preenchidos
    const nameVal = document.getElementById('qsNewName')?.value?.trim() ||
        document.getElementById('qsLinkName')?.value?.trim();
    if (nameVal) return true;

    const descVal = document.getElementById('qsNewDesc')?.value?.trim();
    if (descVal) return true;

    const pathVal = document.getElementById('qsLinkPath')?.value?.trim();
    if (pathVal) return true;

    const customStackVal = document.getElementById('qsNewStackCustom')?.value?.trim();
    if (customStackVal) return true;

    const pasteTextVal = document.getElementById('qsPasteTextarea')?.value?.trim();
    if (pasteTextVal) return true;

    if (typeof attachedSpecsFiles !== 'undefined' && Array.isArray(attachedSpecsFiles) && attachedSpecsFiles.length > 0) return true;
    if (typeof currentGrillQuestions !== 'undefined' && Array.isArray(currentGrillQuestions) && currentGrillQuestions.length > 0) return true;
    if (typeof currentGrillDraft !== 'undefined' && currentGrillDraft && (currentGrillDraft.projectMd || currentGrillDraft.architectureMd || currentGrillDraft.currentStateMd)) return true;

    return false;
}

function requestCloseQuickstartWizard() {
    const modal = document.getElementById('quickstartModal');
    if (!modal || modal.style.display === 'none') return;

    if (!hasQuickstartProgress()) {
        forceCloseQuickstartWizard();
    } else {
        openQuickstartExitConfirm();
    }
}

function openQuickstartExitConfirm() {
    const confirmModal = document.getElementById('qsConfirmExitModal');
    if (confirmModal) {
        confirmModal.style.display = 'flex';
        const cancelBtn = document.getElementById('btnCancelQuickstartExit');
        if (cancelBtn) cancelBtn.focus();
    } else {
        const confirmed = window.confirm(
            'Deseja realmente sair? Todas as informações preenchidas e contratos em elaboração serão descartados.'
        );
        if (confirmed) {
            forceCloseQuickstartWizard();
        }
    }
}

function cancelQuickstartExit() {
    const confirmModal = document.getElementById('qsConfirmExitModal');
    if (confirmModal) {
        confirmModal.style.display = 'none';
    }
}

function confirmQuickstartExit() {
    cancelQuickstartExit();
    forceCloseQuickstartWizard();
}

function handleConfirmExitBackdrop(e) {
    if (e.target && e.target.id === 'qsConfirmExitModal') {
        cancelQuickstartExit();
    }
}

function forceCloseQuickstartWizard() {
    cancelQuickstartExit();
    const modal = document.getElementById('quickstartModal');
    if (modal) {
        modal.style.display = 'none';
        document.body.style.overflow = '';
        const card = modal.querySelector('.quickstart-modal-card');
        if (card) {
            card.classList.remove('wide', 'grill-mode', 'draft-mode');
        }
    }
    const headerBackBtn = document.getElementById('qsHeaderBackBtn');
    if (headerBackBtn) headerBackBtn.style.display = 'none';
    resetQuickstartTech();
    resetQuickstartSpecs();
    resetQuickstartGrillPanes();
    quickstartStep = 1;
}

function closeQuickstartWizard(force = false) {
    if (force || !hasQuickstartProgress()) {
        forceCloseQuickstartWizard();
    } else {
        requestCloseQuickstartWizard();
    }
}

function handleModalBackdropClick(e) {
    // Backdrop estático: nunca fecha o modal de criação de projeto ao clicar fora.
    // Oferece feedback visual de pulso/shake para indicar que o modal está ativo.
    if (e.target && e.target.id === 'quickstartModal') {
        triggerModalStaticFeedback(e.target);
    }
    qsBackdropMouseDownTarget = null;
}

window.requestCloseQuickstartWizard = requestCloseQuickstartWizard;
window.forceCloseQuickstartWizard = forceCloseQuickstartWizard;
window.cancelQuickstartExit = cancelQuickstartExit;
window.confirmQuickstartExit = confirmQuickstartExit;
window.handleConfirmExitBackdrop = handleConfirmExitBackdrop;
window.hasQuickstartProgress = hasQuickstartProgress;

function onHeaderBackClick() {
    const dPane = document.getElementById('qsGrillDraftPane');
    const qPane = document.getElementById('qsGrillQuestionsPane');

    if (dPane && dPane.style.display !== 'none') {
        backToGrillQuestions();
    } else if (qPane && qPane.style.display !== 'none') {
        backFromGrillQuestions();
    } else {
        goToQuickstartStep(1);
    }
}

function goToQuickstartStep(step) {
    quickstartStep = step;
    resetQuickstartGrillPanes();

    const modalCard = document.querySelector('.quickstart-modal-card');
    if (modalCard) {
        modalCard.classList.toggle('wide', step === 2);
        if (step !== 2) {
            modalCard.classList.remove('grill-mode');
        }
    }

    // Stepper indicators
    for (let i = 1; i <= 3; i++) {
        const ind = document.getElementById(`qsStepIndicator${i}`);
        const line = document.getElementById(`qsStepLine${i}`);
        if (ind) {
            ind.classList.toggle('active', i === step);
            ind.classList.toggle('completed', i < step);
        }
        if (line) {
            line.classList.toggle('active', i < step);
        }
    }

    // Panes
    document.querySelectorAll('.qs-step-pane').forEach(p => p.classList.remove('active'));
    const targetPane = document.getElementById(`qsPaneStep${step}`);
    if (targetPane) targetPane.classList.add('active');

    const titleEl = document.getElementById('qsTitle');
    if (titleEl) {
        if (step === 1) {
            titleEl.textContent = 'Adicionar Projeto ao AI Second Brain';
        } else if (step === 2) {
            titleEl.textContent = quickstartMode === 'new'
                ? 'Criando Projeto do Zero'
                : 'Vincular Repositório Existente';
        } else if (step === 3) {
            titleEl.textContent = 'Projeto Conectado com Sucesso!';
        }
    }

    const headerBackBtn = document.getElementById('qsHeaderBackBtn');
    if (headerBackBtn) {
        headerBackBtn.style.display = (step === 2) ? 'inline-flex' : 'none';
        headerBackBtn.textContent = '← Trocar modo';
    }
}

function selectQuickstartMode(mode) {
    quickstartMode = mode;
    const formNew = document.getElementById('qsFormNew');
    const formLink = document.getElementById('qsFormLink');

    if (mode === 'new') {
        if (formNew) formNew.style.display = 'flex';
        if (formLink) formLink.style.display = 'none';
        goToQuickstartStep(2);
        setTimeout(() => document.getElementById('qsNewName')?.focus(), 100);
    } else {
        if (formNew) formNew.style.display = 'none';
        if (formLink) formLink.style.display = 'flex';
        goToQuickstartStep(2);
        setTimeout(() => document.getElementById('qsLinkPath')?.focus(), 100);
    }
}

async function pasteClipboardPath() {
    try {
        const text = await navigator.clipboard.readText();
        if (text) {
            const pathInput = document.getElementById('qsLinkPath');
            if (pathInput) {
                pathInput.value = text.trim();
                validatePathLive();
            }
        }
    } catch (err) {
        const pathInput = document.getElementById('qsLinkPath');
        if (pathInput) pathInput.focus();
    }
}

function debounceValidatePath() {
    clearTimeout(pathValidationTimer);
    pathValidationTimer = setTimeout(validatePathLive, 350);
}

async function validatePathLive() {
    const input = document.getElementById('qsLinkPath');
    const feedback = document.getElementById('qsPathFeedback');
    const nameInput = document.getElementById('qsLinkName');
    if (!input || !feedback) return;

    const val = input.value.trim().replace(/^["']|["']$/g, '');
    if (!val) {
        feedback.style.display = 'none';
        return;
    }

    feedback.style.display = 'flex';
    feedback.className = 'qs-path-feedback';
    feedback.innerHTML = '<span class="status-dot snapshot" style="margin-right:6px"></span> Verificando caminho no computador...';

    try {
        const res = await fetch('/api/projects/validate-path', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ path: val })
        });
        const data = await res.json();

        if (data.valid) {
            feedback.className = 'qs-path-feedback valid';
            let extra = '';
            if (data.hasGit) extra += ' • Git';
            if (data.hasPackageJson) extra += ' • Node.js';
            if (data.hasCsproj) extra += ' • .NET';
            feedback.innerHTML = `✓ Pasta válida (${data.fileCount} itens)${extra}`;

            // Preenche nome sugerido se vazio
            if (nameInput && !nameInput.value.trim() && data.suggestedName) {
                nameInput.value = data.suggestedName;
            }
        } else {
            feedback.className = 'qs-path-feedback invalid';
            feedback.innerHTML = `✕ ${data.message || 'Pasta não encontrada no disco.'}`;
        }
    } catch (err) {
        feedback.className = 'qs-path-feedback invalid';
        feedback.innerHTML = `✕ Não foi possível conectar ao servidor local.`;
    }
}

// ============================================================
// QUICKSTART GRILL ENGINE & DUAL-MODE LOGIC
// ============================================================

let quickstartSubMode = 'assisted'; // 'assisted' | 'express'
let currentGrillProjectInfo = null;
let currentGrillQuestions = [];
let currentGrillDraft = { projectMd: '', architectureMd: '', currentStateMd: '', adrMd: '' };
let previousGrillDraft = null; // Snapshot para Desfazer (Undo)
let activeClarificationContext = null; // Contexto de Clarificação ativa (Human-in-the-Loop)
let currentActiveContract = 'projectMd';
let currentQsContractMode = 'preview'; // 'preview' | 'write'
let currentQsContractZoom = 80; // Escala padrão: 80%
let isQuickstartEditorActive = false;

function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function setQuickstartSubMode(mode) {
    quickstartSubMode = mode;
    const cardAssisted = document.getElementById('cardModeAssisted');
    const cardExpress = document.getElementById('cardModeExpress');
    if (cardAssisted) cardAssisted.classList.toggle('active', mode === 'assisted');
    if (cardExpress) cardExpress.classList.toggle('active', mode === 'express');
}

/* ==========================================================================
   Quickstart: Tech Accordion (Stack & Git)
   ========================================================================== */
function toggleQuickstartTechAccordion() {
    const accordion = document.getElementById('qsTechAccordion');
    const body = document.getElementById('qsTechBody');
    const toggleText = document.getElementById('qsTechToggleText');
    if (!accordion || !body) return;

    const isOpen = accordion.classList.toggle('open');
    body.style.display = isOpen ? 'block' : 'none';
    if (toggleText) {
        toggleText.textContent = isOpen ? 'Recolher −' : 'Expandir +';
    }
}

function onQuickstartStackSelectChange(val) {
    const customWrap = document.getElementById('qsCustomStackWrap');
    const customInput = document.getElementById('qsNewStackCustom');
    if (val === 'custom') {
        if (customWrap) customWrap.style.display = 'block';
        if (customInput) customInput.focus();
    } else {
        if (customWrap) customWrap.style.display = 'none';
    }
    updateTechAccordionBadge();
}

function onQuickstartCustomStackInput(val) {
    updateTechAccordionBadge();
}

function getSelectedStackValue() {
    const select = document.getElementById('qsNewStackSelect');
    if (!select) return 'Node.js / TypeScript';
    if (select.value === 'custom') {
        const customInput = document.getElementById('qsNewStackCustom');
        return customInput ? customInput.value.trim() : '';
    }
    return select.value;
}

function updateTechAccordionBadge() {
    const badge = document.getElementById('qsTechBadge');
    if (!badge) return;
    const select = document.getElementById('qsNewStackSelect');
    const isCustom = select && select.value === 'custom';
    const customInput = document.getElementById('qsNewStackCustom');
    const customVal = customInput ? customInput.value.trim() : '';
    const gitCheckbox = document.getElementById('qsNewInitGit');
    const isGit = gitCheckbox ? gitCheckbox.checked : true;

    let shortStack = '';
    if (isCustom) {
        shortStack = customVal ? customVal : 'Definir Stack *';
    } else {
        shortStack = select ? select.value : 'Node.js / TypeScript';
    }

    if (shortStack.length > 20) shortStack = shortStack.substring(0, 18) + '...';

    badge.textContent = `${shortStack} • Git ${isGit ? '✓' : '✕'}`;

    if (isCustom && !customVal) {
        badge.style.borderColor = 'rgba(244, 63, 94, 0.4)';
        badge.style.color = '#fb7185';
        badge.style.background = 'rgba(244, 63, 94, 0.1)';
    } else {
        badge.style.borderColor = '';
        badge.style.color = '';
        badge.style.background = '';
    }
}

function resetQuickstartTech() {
    const select = document.getElementById('qsNewStackSelect');
    if (select) select.value = 'Node.js / TypeScript';

    const customWrap = document.getElementById('qsCustomStackWrap');
    if (customWrap) customWrap.style.display = 'none';

    const customInput = document.getElementById('qsNewStackCustom');
    if (customInput) customInput.value = '';

    const gitCheckbox = document.getElementById('qsNewInitGit');
    if (gitCheckbox) gitCheckbox.checked = true;

    const accordion = document.getElementById('qsTechAccordion');
    const body = document.getElementById('qsTechBody');
    const toggleText = document.getElementById('qsTechToggleText');
    if (accordion) accordion.classList.remove('open');
    if (body) body.style.display = 'none';
    if (toggleText) toggleText.textContent = 'Expandir +';

    updateTechAccordionBadge();
}

/* ==========================================================================
   Quickstart: SPECS Accordion & Attachment Management
   ========================================================================== */
let attachedSpecsFiles = []; // { filename: string, content: string, size: number }

function toggleQuickstartSpecsAccordion() {
    const accordion = document.getElementById('qsSpecsAccordion');
    const body = document.getElementById('qsSpecsBody');
    const toggleText = document.getElementById('qsSpecsToggleText');
    if (!accordion || !body) return;

    const isOpen = accordion.classList.toggle('open');
    body.style.display = isOpen ? 'block' : 'none';
    if (toggleText) {
        toggleText.textContent = isOpen ? 'Recolher −' : 'Expandir +';
    }
}

function switchSpecsTab(tab) {
    const btnUpload = document.getElementById('btnSpecsTabUpload');
    const btnPaste = document.getElementById('btnSpecsTabPaste');
    const paneUpload = document.getElementById('paneSpecsTabUpload');
    const panePaste = document.getElementById('paneSpecsTabPaste');

    if (btnUpload) btnUpload.classList.toggle('active', tab === 'upload');
    if (btnPaste) btnPaste.classList.toggle('active', tab === 'paste');
    if (paneUpload) paneUpload.style.display = tab === 'upload' ? 'block' : 'none';
    if (panePaste) panePaste.style.display = tab === 'paste' ? 'block' : 'none';
}

function handleSpecsDragOver(e) {
    e.preventDefault();
    e.stopPropagation();
    const dropzone = document.getElementById('qsSpecsDropzone');
    if (dropzone) dropzone.classList.add('drag-active');
}

function handleSpecsDragLeave(e) {
    e.preventDefault();
    e.stopPropagation();
    const dropzone = document.getElementById('qsSpecsDropzone');
    if (dropzone) dropzone.classList.remove('drag-active');
}

function handleSpecsDrop(e) {
    e.preventDefault();
    e.stopPropagation();
    const dropzone = document.getElementById('qsSpecsDropzone');
    if (dropzone) dropzone.classList.remove('drag-active');
    if (e.dataTransfer && e.dataTransfer.files) {
        processSpecsFiles(e.dataTransfer.files);
    }
}

function handleSpecsFileInputChange(e) {
    if (e.target && e.target.files) {
        processSpecsFiles(e.target.files);
        e.target.value = ''; // permite re-selecionar o mesmo arquivo se quiser
    }
}

function formatFileSize(bytes) {
    if (!bytes || bytes < 1024) return (bytes || 0) + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
}

async function processSpecsFiles(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length) return;

    const allowedExtensions = ['.md', '.txt', '.json'];
    const maxFiles = 5;
    const maxTotalBytes = 1024 * 1024; // 1MB

    let currentTotalBytes = attachedSpecsFiles.reduce((acc, f) => acc + (f.size || 0), 0);

    for (const file of files) {
        if (attachedSpecsFiles.length >= maxFiles) {
            const msg = `Limite de até ${maxFiles} arquivos de especificação atingido.`;
            if (typeof showToast === 'function') showToast(msg, 'warning', 4000);
            else alert(msg);
            break;
        }

        const ext = '.' + file.name.split('.').pop().toLowerCase();
        if (!allowedExtensions.includes(ext)) {
            const msg = `Arquivo "${file.name}" ignorado. Formatos aceitos: .md, .txt, .json`;
            if (typeof showToast === 'function') showToast(msg, 'warning', 4000);
            else alert(msg);
            continue;
        }

        if (currentTotalBytes + file.size > maxTotalBytes) {
            const msg = `Arquivo "${file.name}" ultrapassa o limite total de 1 MB de especificações.`;
            if (typeof showToast === 'function') showToast(msg, 'warning', 4000);
            else alert(msg);
            break;
        }

        // Evita duplicata com mesmo nome
        const existingIdx = attachedSpecsFiles.findIndex(f => f.filename.toLowerCase() === file.name.toLowerCase());
        try {
            const content = await readFileAsText(file);
            const specItem = {
                filename: file.name,
                content: content,
                size: file.size
            };
            if (existingIdx >= 0) {
                currentTotalBytes -= attachedSpecsFiles[existingIdx].size;
                attachedSpecsFiles[existingIdx] = specItem;
            } else {
                attachedSpecsFiles.push(specItem);
            }
            currentTotalBytes += file.size;
        } catch (err) {
            console.error('Erro ao ler arquivo de especificação:', err);
        }
    }

    renderSpecsChips();
}

function readFileAsText(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsText(file);
    });
}

function removeSpecsFile(index) {
    if (index >= 0 && index < attachedSpecsFiles.length) {
        attachedSpecsFiles.splice(index, 1);
        renderSpecsChips();
    }
}

function onSpecsPasteInput() {
    updateSpecsCounter();
}

function renderSpecsChips() {
    const chipsContainer = document.getElementById('qsSpecsFileChips');
    if (!chipsContainer) return;

    if (!attachedSpecsFiles.length) {
        chipsContainer.innerHTML = '';
        chipsContainer.style.display = 'none';
        updateSpecsCounter();
        return;
    }

    chipsContainer.style.display = 'flex';
    chipsContainer.innerHTML = attachedSpecsFiles.map((file, idx) => {
        const icon = file.filename.endsWith('.json') ? '🔧' : (file.filename.endsWith('.txt') ? '📝' : '📄');
        return `
            <div class="qs-spec-chip" title="${escapeHtml(file.filename)} (${formatFileSize(file.size)})">
                <span class="qs-spec-chip-icon">${icon}</span>
                <span class="qs-spec-chip-name">${escapeHtml(file.filename)}</span>
                <span class="qs-spec-chip-size">${formatFileSize(file.size)}</span>
                <button type="button" class="qs-spec-chip-remove" onclick="removeSpecsFile(${idx})" title="Remover arquivo">✕</button>
            </div>
        `;
    }).join('');

    updateSpecsCounter();
}

function updateSpecsCounter() {
    const counter = document.getElementById('qsSpecsCounter');
    if (!counter) return;

    const totalSpecs = getCollectedSpecs();
    if (totalSpecs.length > 0) {
        counter.style.display = 'inline-block';
        counter.textContent = `${totalSpecs.length} ${totalSpecs.length === 1 ? 'arquivo' : 'arquivos'}`;
    } else {
        counter.style.display = 'none';
        counter.textContent = '0 arquivos';
    }
}

function getCollectedSpecs() {
    const list = [...attachedSpecsFiles];

    // Verifica se há texto colado na aba Colar
    const pasteTextarea = document.getElementById('qsPasteTextarea');
    const pasteFilenameInput = document.getElementById('qsPasteFilename');
    if (pasteTextarea && pasteTextarea.value.trim().length > 0) {
        const rawName = (pasteFilenameInput && pasteFilenameInput.value.trim()) || 'requisitos.md';
        let safeName = rawName.replace(/[^a-zA-Z0-9._-]/g, '_');
        if (!safeName.match(/\.(md|txt|json)$/i)) safeName += '.md';

        const content = pasteTextarea.value.trim();
        const exists = list.some(f => f.filename.toLowerCase() === safeName.toLowerCase());
        if (!exists) {
            list.push({
                filename: safeName,
                content: content,
                size: new Blob([content]).size
            });
        }
    }

    return list;
}

function resetQuickstartSpecs() {
    attachedSpecsFiles = [];
    const fileInput = document.getElementById('qsSpecsFileInput');
    if (fileInput) fileInput.value = '';

    const pasteTextarea = document.getElementById('qsPasteTextarea');
    if (pasteTextarea) pasteTextarea.value = '';

    const pasteFilename = document.getElementById('qsPasteFilename');
    if (pasteFilename) pasteFilename.value = 'requisitos.md';

    const accordion = document.getElementById('qsSpecsAccordion');
    const body = document.getElementById('qsSpecsBody');
    const toggleText = document.getElementById('qsSpecsToggleText');
    if (accordion) accordion.classList.remove('open');
    if (body) body.style.display = 'none';
    if (toggleText) toggleText.textContent = 'Expandir +';

    switchSpecsTab('upload');
    renderSpecsChips();
}

/* ==========================================================================
   Quickstart: Expanded Specs Document Editor Modal
   ========================================================================== */
let isQuickstartSpecsEditorActive = false;

function openExpandedSpecsEditor() {
    isQuickstartSpecsEditorActive = true;
    const modal = document.getElementById('fileEditorModal');
    if (!modal) return;

    const pasteTextarea = document.getElementById('qsPasteTextarea');
    const filenameInput = document.getElementById('qsPasteFilename');
    const rawName = (filenameInput && filenameInput.value.trim()) || 'requisitos.md';
    let safeName = rawName.replace(/[^a-zA-Z0-9._-]/g, '_');
    if (!safeName.match(/\.(md|txt|json)$/i)) safeName += '.md';
    const content = pasteTextarea ? pasteTextarea.value : '';

    activeEditingPath = 'SPECS/' + safeName;
    currentEditorTab = 'write';

    modal.classList.add('on-top');
    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';

    // Oculta seções do Grill/Contratos e exibe ações de Specs
    const qsTabsWrap = document.getElementById('editorQuickstartTabsWrap');
    const qsRefineBox = document.getElementById('editorQuickstartRefineBox');
    const stdActions = document.getElementById('editorStandardActions');
    const qsActions = document.getElementById('editorQuickstartActions');
    const specsActions = document.getElementById('editorSpecsActions');

    if (qsTabsWrap) qsTabsWrap.style.display = 'none';
    if (qsRefineBox) qsRefineBox.style.display = 'none';
    if (stdActions) stdActions.style.display = 'none';
    if (qsActions) qsActions.style.display = 'none';
    if (specsActions) specsActions.style.display = 'flex';

    // Header info
    const titleEl = document.getElementById('editorModalTitle');
    const badgeEl = document.getElementById('editorBadgeText');
    const pathEl = document.getElementById('editorFilePath');
    const statusText = document.getElementById('editorStatusText');
    const textarea = document.getElementById('editorTextarea');

    if (titleEl) titleEl.textContent = `Documento de Especificação: ${safeName}`;
    if (badgeEl) badgeEl.textContent = '📄 SPECS & REQUISITOS';
    if (pathEl) pathEl.textContent = `SPECS/${safeName}`;
    if (statusText) statusText.innerHTML = '<span class="status-dot" style="background:#6366f1"></span> Editando documento em tela cheia (Ctrl+S para concluir)';

    if (textarea) {
        textarea.value = content;
        textarea.placeholder = 'Cole ou digite aqui os requisitos de sistema, histórias de usuário ou PRD em Markdown, Texto ou JSON...';

        textarea.onkeydown = (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 's') {
                e.preventDefault();
                applyExpandedSpecsEditor();
                return;
            }
            if (e.key === 'Tab') {
                e.preventDefault();
                const start = textarea.selectionStart;
                const end = textarea.selectionEnd;
                textarea.value = textarea.value.substring(0, start) + '  ' + textarea.value.substring(end);
                textarea.selectionStart = textarea.selectionEnd = start + 2;
            }
        };
    }

    switchEditorTab('write');
    applyEditorZoom(currentEditorZoom || 80);
}

function applyExpandedSpecsEditor() {
    const editorTextarea = document.getElementById('editorTextarea');
    const pasteTextarea = document.getElementById('qsPasteTextarea');
    if (editorTextarea && pasteTextarea) {
        pasteTextarea.value = editorTextarea.value;
        onSpecsPasteInput();
    }
    closeExpandedSpecsEditor();
    if (typeof showToast === 'function') {
        showToast('✓ Especificação atualizada com sucesso!', 'success', 2500);
    }
}

function closeExpandedSpecsEditor() {
    isQuickstartSpecsEditorActive = false;
    const modal = document.getElementById('fileEditorModal');
    if (modal) {
        modal.classList.remove('on-top');
        modal.style.display = 'none';
    }

    const qsModal = document.getElementById('quickstartModal');
    const isQsOpen = qsModal && qsModal.style.display !== 'none';
    document.body.style.overflow = isQsOpen ? 'hidden' : '';

    const stdActions = document.getElementById('editorStandardActions');
    const specsActions = document.getElementById('editorSpecsActions');
    if (stdActions) stdActions.style.display = 'flex';
    if (specsActions) specsActions.style.display = 'none';

    const pasteTextarea = document.getElementById('qsPasteTextarea');
    if (pasteTextarea) {
        setTimeout(() => pasteTextarea.focus(), 80);
    }
}

/* ==========================================================================
   Quickstart: Expanded Project Description Editor Modal
   ========================================================================== */
let isQuickstartDescEditorActive = false;

function openExpandedDescEditor() {
    isQuickstartDescEditorActive = true;
    const modal = document.getElementById('fileEditorModal');
    if (!modal) return;

    const descInput = document.getElementById('qsNewDesc');
    const nameInput = document.getElementById('qsNewName');
    const projectName = (nameInput && nameInput.value.trim()) || 'Novo Projeto';
    const content = descInput ? descInput.value : '';

    activeEditingPath = 'PROJECT.md';
    currentEditorTab = 'write';

    modal.classList.add('on-top');
    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';

    // Oculta seções do Grill e exibe ações
    const qsTabsWrap = document.getElementById('editorQuickstartTabsWrap');
    const qsRefineBox = document.getElementById('editorQuickstartRefineBox');
    const stdActions = document.getElementById('editorStandardActions');
    const qsActions = document.getElementById('editorQuickstartActions');
    const specsActions = document.getElementById('editorSpecsActions');

    if (qsTabsWrap) qsTabsWrap.style.display = 'none';
    if (qsRefineBox) qsRefineBox.style.display = 'none';
    if (stdActions) stdActions.style.display = 'none';
    if (qsActions) qsActions.style.display = 'none';
    if (specsActions) specsActions.style.display = 'flex';

    // Header info
    const titleEl = document.getElementById('editorModalTitle');
    const badgeEl = document.getElementById('editorBadgeText');
    const pathEl = document.getElementById('editorFilePath');
    const statusText = document.getElementById('editorStatusText');
    const textarea = document.getElementById('editorTextarea');

    if (titleEl) titleEl.textContent = `Descrição: ${projectName}`;
    if (badgeEl) badgeEl.textContent = '📝 DESCRIÇÃO DO PROJETO';
    if (pathEl) pathEl.textContent = `PROJECT.md (Visão Geral & Domínio)`;
    if (statusText) statusText.innerHTML = '<span class="status-dot" style="background:#6366f1"></span> Editando descrição em tela cheia (Ctrl+S para concluir)';

    if (textarea) {
        textarea.value = content;
        textarea.placeholder = 'Descreva os objetivos de negócio, problemas a resolver, funcionalidades chave ou arquitetura esperada para guiar o Arquiteto IA...';

        textarea.onkeydown = (e) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 's') {
                e.preventDefault();
                applyExpandedDescEditor();
                return;
            }
            if (e.key === 'Tab') {
                e.preventDefault();
                const start = textarea.selectionStart;
                const end = textarea.selectionEnd;
                textarea.value = textarea.value.substring(0, start) + '  ' + textarea.value.substring(end);
                textarea.selectionStart = textarea.selectionEnd = start + 2;
            }
        };
    }

    switchEditorTab('write');
    applyEditorZoom(currentEditorZoom || 80);
}

function applyExpandedDescEditor() {
    const editorTextarea = document.getElementById('editorTextarea');
    const descInput = document.getElementById('qsNewDesc');
    if (editorTextarea && descInput) {
        descInput.value = editorTextarea.value.trim();
        onQuickstartDescInput(descInput.value);
    }
    closeExpandedDescEditor();
    if (typeof showToast === 'function') {
        showToast('✓ Descrição atualizada com sucesso!', 'success', 2500);
    }
}

function closeExpandedDescEditor() {
    isQuickstartDescEditorActive = false;
    const modal = document.getElementById('fileEditorModal');
    if (modal) {
        modal.classList.remove('on-top');
        modal.style.display = 'none';
    }

    const qsModal = document.getElementById('quickstartModal');
    const isQsOpen = qsModal && qsModal.style.display !== 'none';
    document.body.style.overflow = isQsOpen ? 'hidden' : '';

    const stdActions = document.getElementById('editorStandardActions');
    const specsActions = document.getElementById('editorSpecsActions');
    if (stdActions) stdActions.style.display = 'flex';
    if (specsActions) specsActions.style.display = 'none';

    const descInput = document.getElementById('qsNewDesc');
    if (descInput) {
        setTimeout(() => descInput.focus(), 80);
    }
}

function onEditorSpecsActionsCancel() {
    if (isQuickstartDescEditorActive) {
        closeExpandedDescEditor();
    } else if (isQuickstartSpecsEditorActive) {
        closeExpandedSpecsEditor();
    }
}

function onEditorSpecsActionsApply() {
    if (isQuickstartDescEditorActive) {
        applyExpandedDescEditor();
    } else if (isQuickstartSpecsEditorActive) {
        applyExpandedSpecsEditor();
    }
}

async function triggerQuickstartChoice(mode) {
    quickstartSubMode = mode;
    const nameInput = document.getElementById('qsNewName');
    const descInput = document.getElementById('qsNewDesc');
    const initGitCheckbox = document.getElementById('qsNewInitGit');

    const name = nameInput ? nameInput.value.trim() : '';
    const desc = descInput ? descInput.value.trim() : '';
    const initGit = initGitCheckbox ? initGitCheckbox.checked : true;
    const specs = getCollectedSpecs();

    if (!name) {
        if (nameInput) {
            nameInput.focus();
            nameInput.classList.add('input-error-shake');
            setTimeout(() => nameInput.classList.remove('input-error-shake'), 600);
        }
        if (typeof showToast === 'function') {
            showToast('Por favor, informe o nome do projeto para prosseguir.', 'warning', 4500);
        } else {
            alert('Por favor, digite um nome para o projeto.');
        }
        return;
    }

    const select = document.getElementById('qsNewStackSelect');
    const isCustom = select && select.value === 'custom';
    const customInput = document.getElementById('qsNewStackCustom');
    const customVal = customInput ? customInput.value.trim() : '';

    if (isCustom && !customVal) {
        const techAccordion = document.getElementById('qsTechAccordion');
        const techBody = document.getElementById('qsTechBody');
        const techToggleText = document.getElementById('qsTechToggleText');
        if (techAccordion && techBody && techBody.style.display === 'none') {
            techAccordion.classList.add('open');
            techBody.style.display = 'block';
            if (techToggleText) techToggleText.textContent = 'Recolher −';
        }

        if (customInput) {
            customInput.classList.add('input-error-shake');
            setTimeout(() => customInput.classList.remove('input-error-shake'), 600);
        }

        await showBrainAlert({
            title: 'Stack Tecnológica Obrigatória',
            badge: 'PREENCHIMENTO REQUERIDO',
            icon: '✏️',
            message: 'Você selecionou a opção <strong>Outra / Stack Personalizada</strong>.<br><br>Por favor, informe a linguagem, framework ou stack tecnológica do projeto no campo correspondente antes de continuar.',
            okText: 'Informar Stack',
            type: 'warning'
        });

        setTimeout(() => {
            if (customInput) customInput.focus();
        }, 100);
        return;
    }

    const stack = getSelectedStackValue();

    if (!isLocalEnvironment()) {
        showOnlineDemoNotice('criar projetos no disco rígido');
        return;
    }

    if (mode === 'assisted') {
        const spAssisted = document.getElementById('spinnerModeAssisted');
        if (spAssisted) spAssisted.style.display = 'inline-block';
        startGrillQuestionsFlow({ name, stack, description: desc, initGit, specs });
        return;
    }

    if (mode === 'express') {
        const cardExpress = document.getElementById('cardModeExpress');
        const spinnerExpress = document.getElementById('spinnerModeExpress');
        const textExpress = document.getElementById('textModeExpress');
        const origText = textExpress ? textExpress.innerHTML : '⚡ Criar Projeto Imediato (50ms) →';

        if (cardExpress) cardExpress.classList.add('disabled');
        if (spinnerExpress) spinnerExpress.style.display = 'inline-block';
        if (textExpress) textExpress.textContent = 'Criando projeto (Express)...';

        try {
            const res = await fetch('/api/projects/new', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, stack, description: desc, initGit, specs })
            });
            const data = await res.json();

            if (!res.ok) {
                alert(data.error || 'Erro ao criar projeto.');
                if (cardExpress) cardExpress.classList.remove('disabled');
                if (spinnerExpress) spinnerExpress.style.display = 'none';
                if (textExpress) textExpress.innerHTML = origText;
                return;
            }

            renderQuickstartSuccess({
                name: data.name,
                path: data.path,
                mode: 'new',
                stack: stack
            });
        } catch (err) {
            alert('Erro ao conectar com servidor local: ' + err.message);
            if (cardExpress) cardExpress.classList.remove('disabled');
            if (spinnerExpress) spinnerExpress.style.display = 'none';
            if (textExpress) textExpress.innerHTML = origText;
        }
    }
}

function resetQuickstartGrillPanes() {
    const modal = document.getElementById('quickstartModal');
    const modalCard = modal ? modal.querySelector('.quickstart-modal-card') : document.querySelector('.quickstart-modal-card');
    if (modalCard) modalCard.classList.remove('grill-mode', 'draft-mode', 'wide', 'is-loading-questions');

    const qsBody = document.querySelector('.qs-body');
    if (qsBody) qsBody.classList.remove('grill-active');

    const formNew = document.getElementById('qsFormNew');
    const qPane = document.getElementById('qsGrillQuestionsPane');
    const dPane = document.getElementById('qsGrillDraftPane');
    const spAssisted = document.getElementById('spinnerModeAssisted');
    const spExpress = document.getElementById('spinnerModeExpress');
    const cardExpress = document.getElementById('cardModeExpress');
    const textExpress = document.getElementById('textModeExpress');
    if (spAssisted) spAssisted.style.display = 'none';
    if (spExpress) spExpress.style.display = 'none';
    if (cardExpress) cardExpress.classList.remove('disabled');
    if (textExpress) textExpress.textContent = '⚡ Criar Projeto Imediato (50ms) →';

    if (formNew && quickstartMode === 'new') formNew.style.display = 'flex';
    if (qPane) qPane.style.display = 'none';
    if (dPane) dPane.style.display = 'none';
    switchQsContractMode('preview');
    if (quickstartStep === 2) {
        const headerBackBtn = document.getElementById('qsHeaderBackBtn');
        if (headerBackBtn) {
            headerBackBtn.style.display = 'inline-flex';
            headerBackBtn.textContent = '← Trocar modo';
        }
        const titleEl = document.getElementById('qsTitle');
        if (titleEl) {
            titleEl.textContent = quickstartMode === 'new'
                ? 'Criando Projeto do Zero'
                : 'Vincular Repositório Existente';
        }
    }
}

function backFromGrillQuestions() {
    // 1. Cancela qualquer requisição in-flight de formulação de perguntas com IA
    if (window._currentGrillQuestionsAbortController) {
        try { window._currentGrillQuestionsAbortController.abort(); } catch (_) { }
        window._currentGrillQuestionsAbortController = null;
    }

    const modal = document.getElementById('quickstartModal');
    const modalCard = modal ? modal.querySelector('.quickstart-modal-card') : document.querySelector('.quickstart-modal-card');
    if (modalCard) {
        modalCard.classList.remove('grill-mode', 'is-loading-questions', 'draft-mode');
        if (quickstartStep === 2) {
            modalCard.classList.add('wide');
        } else {
            modalCard.classList.remove('wide');
        }
    }

    const qsBody = document.querySelector('.qs-body');
    if (qsBody) qsBody.classList.remove('grill-active');

    const formNew = document.getElementById('qsFormNew');
    const qPane = document.getElementById('qsGrillQuestionsPane');
    const loadingEl = document.getElementById('qsGrillLoadingQuestions');
    const containerEl = document.getElementById('qsGrillQuestionsContainer');
    const actionCardsEl = document.getElementById('qsGrillActionCards');
    const spAssisted = document.getElementById('spinnerModeAssisted');
    const spExpress = document.getElementById('spinnerModeExpress');
    const cardExpress = document.getElementById('cardModeExpress');
    const textExpress = document.getElementById('textModeExpress');

    // Desativa elementos de carregamento e spinners
    if (loadingEl) loadingEl.style.display = 'none';
    if (containerEl) containerEl.style.display = 'none';
    if (actionCardsEl) actionCardsEl.style.display = 'none';
    if (spAssisted) spAssisted.style.display = 'none';
    if (spExpress) spExpress.style.display = 'none';
    if (cardExpress) cardExpress.classList.remove('disabled');
    if (textExpress) textExpress.textContent = '⚡ Criar Projeto Imediato (50ms) →';

    if (formNew) formNew.style.display = 'flex';
    if (qPane) qPane.style.display = 'none';
    const headerBackBtn = document.getElementById('qsHeaderBackBtn');
    if (headerBackBtn) {
        headerBackBtn.style.display = 'inline-flex';
        headerBackBtn.textContent = '← Trocar modo';
    }
    const titleEl = document.getElementById('qsTitle');
    if (titleEl) {
        titleEl.textContent = quickstartMode === 'new'
            ? 'Criando Projeto do Zero'
            : 'Vincular Repositório Existente';
    }
}

function backToGrillQuestions() {
    if (qsSynthInterval) {
        clearInterval(qsSynthInterval);
        qsSynthInterval = null;
    }
    const modal = document.getElementById('quickstartModal');
    const modalCard = modal ? modal.querySelector('.quickstart-modal-card') : document.querySelector('.quickstart-modal-card');
    if (modalCard) modalCard.classList.remove('draft-mode');

    const qPane = document.getElementById('qsGrillQuestionsPane');
    const dPane = document.getElementById('qsGrillDraftPane');
    if (qPane) qPane.style.display = 'flex';
    if (dPane) dPane.style.display = 'none';
    const headerBackBtn = document.getElementById('qsHeaderBackBtn');
    if (headerBackBtn) {
        headerBackBtn.style.display = 'inline-flex';
        headerBackBtn.textContent = '← Voltar aos dados';
    }
    const titleEl = document.getElementById('qsTitle');
    if (titleEl) {
        titleEl.textContent = '🎯 Sabatina Técnica com IA (Grill Studio)';
    }
}

function onQsContractTextareaInput() {
    const textarea = document.getElementById('qsContractTextarea');
    if (textarea && currentActiveContract && currentGrillDraft) {
        currentGrillDraft[currentActiveContract] = textarea.value;
    }
}

function switchQsContractMode(mode) {
    const prevMode = currentQsContractMode;
    currentQsContractMode = mode;
    const btnPreview = document.getElementById('btnQsContractTabPreview');
    const btnWrite = document.getElementById('btnQsContractTabWrite');
    const previewPane = document.getElementById('qsContractPreviewPane');
    const textarea = document.getElementById('qsContractTextarea');

    if (btnPreview) btnPreview.classList.toggle('active', mode === 'preview');
    if (btnWrite) btnWrite.classList.toggle('active', mode === 'write');

    if (mode === 'preview') {
        if (prevMode === 'write' && textarea && currentActiveContract && currentGrillDraft) {
            currentGrillDraft[currentActiveContract] = textarea.value;
        }
        if (textarea) textarea.style.display = 'none';
        if (previewPane) {
            previewPane.style.display = 'block';
            updateQsContractPreviewContent();
        }
    } else {
        if (previewPane) previewPane.style.display = 'none';
        if (textarea) {
            textarea.style.display = 'block';
            textarea.value = (currentGrillDraft && currentGrillDraft[currentActiveContract]) || '';
            textarea.focus();
        }
    }
}

function updateQsContractPreviewContent() {
    const previewPane = document.getElementById('qsContractPreviewPane');
    if (!previewPane || !currentGrillDraft || !currentActiveContract) return;

    const rawMarkdown = currentGrillDraft[currentActiveContract] || '';
    const fakePath = `projects/${(currentGrillProjectInfo && currentGrillProjectInfo.name) || 'projeto'}/${currentActiveContract}.md`;

    let renderedHtml = '';
    if (window.VAULT && typeof window.VAULT.renderMarkdown === 'function') {
        renderedHtml = window.VAULT.renderMarkdown(rawMarkdown, fakePath);
    } else if (typeof marked !== 'undefined' && typeof marked.parse === 'function') {
        renderedHtml = marked.parse(rawMarkdown);
    } else {
        renderedHtml = `<pre>${escapeHtml(rawMarkdown)}</pre>`;
    }

    previewPane.innerHTML = `<div class="doc-preview-inner">${renderedHtml}</div>`;
}

function applyQsContractZoom(zoomPercent) {
    const clamped = Math.min(150, Math.max(50, Math.round(zoomPercent)));
    currentQsContractZoom = clamped;

    const valEl = document.getElementById('qsContractZoomVal');
    if (valEl) valEl.textContent = clamped + '%';

    const btnPlus = document.getElementById('btnQsZoomPlus');
    const btnMinus = document.getElementById('btnQsZoomMinus');
    if (btnPlus) btnPlus.disabled = clamped >= 150;
    if (btnMinus) btnMinus.disabled = clamped <= 50;

    const ratio = clamped / 100;
    const card = document.querySelector('.qs-contract-viewer-card');
    if (card) {
        card.style.setProperty('--qs-contract-zoom', ratio);
    }

    const previewPane = document.getElementById('qsContractPreviewPane');
    const textarea = document.getElementById('qsContractTextarea');

    if (previewPane) {
        previewPane.style.zoom = ratio;
        previewPane.style.maxHeight = Math.round(340 / ratio) + 'px';
        previewPane.style.minHeight = Math.round(180 / ratio) + 'px';
    }
    if (textarea) {
        textarea.style.zoom = ratio;
        textarea.style.maxHeight = Math.round(340 / ratio) + 'px';
        textarea.style.minHeight = Math.round(180 / ratio) + 'px';
    }

    try {
        localStorage.setItem('qs_contract_zoom', String(clamped));
    } catch (_) { }
}

function adjustQsContractZoom(delta) {
    applyQsContractZoom((currentQsContractZoom || 80) + delta);
}

function resetQsContractZoom() {
    applyQsContractZoom(80);
}

function initQsContractZoomControls() {
    try {
        const saved = localStorage.getItem('qs_contract_zoom');
        if (saved) {
            const parsed = parseInt(saved, 10);
            if (!isNaN(parsed) && parsed >= 50 && parsed <= 150) {
                currentQsContractZoom = parsed;
            }
        }
    } catch (_) { }

    applyQsContractZoom(currentQsContractZoom || 80);

    const handleWheelZoom = (e) => {
        if (e.ctrlKey) {
            e.preventDefault();
            adjustQsContractZoom(e.deltaY < 0 ? 10 : -10);
        }
    };

    const preview = document.getElementById('qsContractPreviewPane');
    const textarea = document.getElementById('qsContractTextarea');
    if (preview) preview.addEventListener('wheel', handleWheelZoom, { passive: false });
    if (textarea) textarea.addEventListener('wheel', handleWheelZoom, { passive: false });
}

let currentEditorZoom = 80;

function applyEditorZoom(zoomPercent) {
    const clamped = Math.min(150, Math.max(50, Math.round(zoomPercent)));
    currentEditorZoom = clamped;

    const valEl = document.getElementById('editorZoomVal');
    if (valEl) valEl.textContent = clamped + '%';

    const btnPlus = document.getElementById('btnEditorZoomPlus');
    const btnMinus = document.getElementById('btnEditorZoomMinus');
    if (btnPlus) btnPlus.disabled = clamped >= 150;
    if (btnMinus) btnMinus.disabled = clamped <= 50;

    const ratio = clamped / 100;
    const modal = document.getElementById('fileEditorModal');
    if (modal) {
        modal.style.setProperty('--editor-zoom', ratio);
    }

    const previewPane = document.getElementById('editorPreviewPane');
    const textarea = document.getElementById('editorTextarea');

    if (previewPane) {
        previewPane.style.zoom = ratio;
        previewPane.style.width = '100%';
        previewPane.style.height = '100%';
    }
    if (textarea) {
        textarea.style.zoom = '';
        textarea.style.fontSize = (14 * ratio).toFixed(1) + 'px';
        textarea.style.width = '100%';
        textarea.style.height = '100%';
    }

    try {
        localStorage.setItem('editor_zoom', String(clamped));
    } catch (_) { }
}

function adjustEditorZoom(delta) {
    applyEditorZoom((currentEditorZoom || 80) + delta);
}

function resetEditorZoom() {
    applyEditorZoom(80);
}

function initEditorZoomControls() {
    try {
        const saved = localStorage.getItem('editor_zoom');
        if (saved) {
            const parsed = parseInt(saved, 10);
            if (!isNaN(parsed) && parsed >= 50 && parsed <= 150) {
                currentEditorZoom = parsed;
            }
        }
    } catch (_) { }

    applyEditorZoom(currentEditorZoom || 80);

    const handleWheelZoom = (e) => {
        if (e.ctrlKey) {
            e.preventDefault();
            adjustEditorZoom(e.deltaY < 0 ? 10 : -10);
        }
    };

    const preview = document.getElementById('editorPreviewPane');
    const textarea = document.getElementById('editorTextarea');
    if (preview) preview.addEventListener('wheel', handleWheelZoom, { passive: false });
    if (textarea) textarea.addEventListener('wheel', handleWheelZoom, { passive: false });
}

function openExpandedContractModal() {
    if (!currentGrillDraft || !currentActiveContract) return;

    // Save any draft edits from quickstart textarea
    const qsTextarea = document.getElementById('qsContractTextarea');
    if (qsTextarea) {
        currentGrillDraft[currentActiveContract] = qsTextarea.value;
    }

    isQuickstartEditorActive = true;
    const modal = document.getElementById('fileEditorModal');
    if (!modal) return;

    modal.classList.add('on-top');
    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';

    // Show Quickstart specific elements in fileEditorModal
    const qsTabsWrap = document.getElementById('editorQuickstartTabsWrap');
    const qsRefineBox = document.getElementById('editorQuickstartRefineBox');
    const stdActions = document.getElementById('editorStandardActions');
    const qsActions = document.getElementById('editorQuickstartActions');

    if (qsTabsWrap) qsTabsWrap.style.display = 'block';
    if (qsRefineBox) qsRefineBox.style.display = 'flex';
    if (stdActions) stdActions.style.display = 'none';
    if (qsActions) qsActions.style.display = 'flex';

    updateEditorContractTabs(currentActiveContract);
    loadContractIntoEditor(currentActiveContract, currentQsContractMode || 'preview');
    applyEditorZoom(currentQsContractZoom || currentEditorZoom || 80);
}

function closeExpandedContractModal() {
    isQuickstartEditorActive = false;
    const modal = document.getElementById('fileEditorModal');
    if (modal) {
        modal.classList.remove('on-top');
        modal.style.display = 'none';
    }

    // Save editor textarea to currentGrillDraft
    const editorTextarea = document.getElementById('editorTextarea');
    if (editorTextarea && currentActiveContract && currentGrillDraft) {
        currentGrillDraft[currentActiveContract] = editorTextarea.value;
    }

    // Restore standard fileEditorModal elements
    const qsTabsWrap = document.getElementById('editorQuickstartTabsWrap');
    const qsRefineBox = document.getElementById('editorQuickstartRefineBox');
    const stdActions = document.getElementById('editorStandardActions');
    const qsActions = document.getElementById('editorQuickstartActions');

    if (qsTabsWrap) qsTabsWrap.style.display = 'none';
    if (qsRefineBox) qsRefineBox.style.display = 'none';
    if (stdActions) stdActions.style.display = 'flex';
    if (qsActions) qsActions.style.display = 'none';

    // Sync back to Quickstart card
    const qsTextarea = document.getElementById('qsContractTextarea');
    if (qsTextarea && currentGrillDraft) {
        qsTextarea.value = currentGrillDraft[currentActiveContract] || '';
    }
    updateQsContractPreviewContent();
    switchQsContractMode(currentEditorTab || 'preview');
    applyQsContractZoom(currentEditorZoom || currentQsContractZoom || 80);

    // Keep body overflow hidden because quickstartModal is still open
    document.body.style.overflow = 'hidden';
}

function selectEditorContractTab(contractKey) {
    const editorTextarea = document.getElementById('editorTextarea');
    if (editorTextarea && currentActiveContract && currentGrillDraft) {
        currentGrillDraft[currentActiveContract] = editorTextarea.value;
    }

    currentActiveContract = contractKey;
    updateEditorContractTabs(contractKey);

    // Also update Quickstart tabs in background
    document.querySelectorAll('.qs-contract-tab').forEach(t => {
        t.classList.toggle('active', t.getAttribute('data-contract') === contractKey);
    });

    const badge = document.getElementById('qsContractViewerBadge');
    const names = {
        projectMd: 'VISUALIZANDO PROJECT.md (Visão & Escopo)',
        architectureMd: 'VISUALIZANDO ARCHITECTURE.md (Padrões & Camadas)',
        currentStateMd: 'VISUALIZANDO CURRENT_STATE.md (Roadmap Ativo)',
        adrMd: 'VISUALIZANDO ADR-0001 (Decisão de Stack Inicial)'
    };
    if (badge) badge.textContent = names[contractKey] || 'CONTRATO DE GOVERNANÇA';

    loadContractIntoEditor(contractKey, currentEditorTab || 'preview');
}

function updateEditorContractTabs(contractKey) {
    const tabsContainer = document.getElementById('editorContractTabs');
    if (tabsContainer) {
        tabsContainer.querySelectorAll('.qs-contract-tab').forEach(t => {
            t.classList.toggle('active', t.getAttribute('data-contract') === contractKey);
        });
    }
}

function loadContractIntoEditor(contractKey, mode = 'preview') {
    const editorTextarea = document.getElementById('editorTextarea');
    const titleEl = document.getElementById('editorModalTitle');
    const badgeEl = document.getElementById('editorBadgeText');
    const pathEl = document.getElementById('editorFilePath');
    const statusText = document.getElementById('editorStatusText');

    const fileMap = {
        projectMd: 'PROJECT.md',
        architectureMd: 'ARCHITECTURE.md',
        currentStateMd: 'CURRENT_STATE.md',
        adrMd: 'DECISIONS/0001-stack-inicial.md'
    };
    const filename = fileMap[contractKey] || 'DOCUMENTO.md';
    const projName = (currentGrillProjectInfo && currentGrillProjectInfo.name) || 'projeto';
    const filePath = `projects/${projName}/${filename}`;

    activeEditingPath = filePath;
    if (pathEl) pathEl.textContent = filePath;
    if (titleEl) titleEl.textContent = `Contrato de Governança: ${filename}`;
    if (badgeEl) badgeEl.textContent = mode === 'write' ? '✏️ EDITOR DE CONTRATO' : '👁️ PRÉ-VISUALIZAÇÃO DE CONTRATO';
    if (statusText) statusText.innerHTML = '<span class="status-dot snapshot"></span> Rascunho assistido por IA (Grill Studio)';

    const content = (currentGrillDraft && currentGrillDraft[contractKey]) || '';
    if (editorTextarea) editorTextarea.value = content;

    switchEditorTab(mode);
}

// ============================================================
// JEV FIRST & SURGICAL REFINEMENT HELPERS (PROMPT VIVO)
// ============================================================

function docToContractKey(docName) {
    if (!docName) return null;
    const lower = String(docName).toLowerCase();
    if (lower.includes('architecture')) return 'architectureMd';
    if (lower.includes('project')) return 'projectMd';
    if (lower.includes('current_state') || lower.includes('current-state')) return 'currentStateMd';
    if (lower.includes('adr') || lower.includes('decisions')) return 'adrMd';
    return null;
}

function handleClarificationModalBackdrop(e) {
    if (e && e.target && e.target.id === 'qsClarificationModal') {
        triggerModalStaticFeedback(e.target);
    }
}

function closeClarificationModal() {
    const modal = document.getElementById('qsClarificationModal');
    if (modal) modal.style.display = 'none';
    activeClarificationContext = null;
}

function selectClarifyOption(val) {
    const input = document.getElementById('qsClarifyAnswerInput');
    if (input) {
        input.value = val;
        onClarifyInputChange();
        input.focus();
    }
}

function onClarifyInputChange() {
    const input = document.getElementById('qsClarifyAnswerInput');
    const err = document.getElementById('qsClarifyInputError');
    if (input && input.value.trim().length > 0) {
        input.classList.remove('error');
        if (err) err.style.display = 'none';
    }
}

function openClarificationModal(data, sourceModal) {
    activeClarificationContext = {
        feedback: data.feedback || (sourceModal === 'expanded' ? (document.getElementById('editorQsRefineInput') || {}).value : (document.getElementById('qsRefineInput') || {}).value) || '',
        sourceModal: sourceModal,
        question: data.question || 'A IA precisa de mais detalhes para prosseguir.',
        reason: data.reason || ''
    };

    const origFbEl = document.getElementById('qsClarifyOriginalFeedback');
    const qTextEl = document.getElementById('qsClarifyQuestionText');
    const reasonTextEl = document.getElementById('qsClarifyReasonText');
    const reasonRowEl = document.getElementById('qsClarifyReasonRow');
    const optionsRowEl = document.getElementById('qsClarifyOptionsRow');
    const optionsContainer = document.getElementById('qsClarifyOptionsContainer');
    const answerInput = document.getElementById('qsClarifyAnswerInput');
    const inputError = document.getElementById('qsClarifyInputError');

    const reasonText = data.reason || data.rationale || '';
    if (origFbEl) origFbEl.textContent = `"${activeClarificationContext.feedback}"`;
    if (qTextEl) qTextEl.textContent = data.question || 'A IA precisa de mais informações para refinar.';
    if (reasonTextEl) reasonTextEl.textContent = reasonText;
    if (reasonRowEl) reasonRowEl.style.display = reasonText ? 'flex' : 'none';

    if (optionsContainer) {
        optionsContainer.innerHTML = '';
        const opts = data.suggestedOptions || data.options || [];
        if (Array.isArray(opts) && opts.length > 0) {
            opts.forEach(opt => {
                const chip = document.createElement('span');
                chip.className = 'qs-clarify-chip';
                chip.textContent = opt;
                chip.onclick = () => selectClarifyOption(opt);
                optionsContainer.appendChild(chip);
            });
            if (optionsRowEl) optionsRowEl.style.display = 'flex';
        } else {
            if (optionsRowEl) optionsRowEl.style.display = 'none';
        }
    }

    if (answerInput) {
        answerInput.value = '';
        answerInput.classList.remove('error');
    }
    if (inputError) inputError.style.display = 'none';

    const modal = document.getElementById('qsClarificationModal');
    if (modal) {
        modal.style.display = 'flex';
        setTimeout(() => {
            if (answerInput) answerInput.focus();
        }, 100);
    }
}

async function submitClarificationAndRefine() {
    if (!activeClarificationContext) return;
    const input = document.getElementById('qsClarifyAnswerInput');
    const err = document.getElementById('qsClarifyInputError');
    const btn = document.getElementById('btnSubmitClarification');
    const answer = input ? input.value.trim() : '';

    if (!answer) {
        if (input) {
            input.classList.add('error');
            input.focus();
        }
        if (err) err.style.display = 'block';
        return;
    }

    const { feedback, sourceModal } = activeClarificationContext;
    const origText = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<span class="btn-spinner" style="display:inline-block"></span> Processando...';

    try {
        const res = await fetch('/api/projects/quickstart/refine', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                ...currentGrillProjectInfo,
                contracts: currentGrillDraft,
                feedback: feedback,
                clarification: answer
            })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            const err = new Error(data.error || 'Erro ao refinar contratos.');
            err.statusCode = res.status;
            err.quotaExceeded = data.quotaExceeded;
            err.isRateLimit = data.isRateLimit;
            err.authError = data.authError;
            err.retryAfter = data.retryAfter;
            err.providerName = data.providerName;
            throw err;
        }

        if (data.status === 'needs_clarification') {
            openClarificationModal({ ...data, feedback }, sourceModal);
            return;
        }

        closeClarificationModal();
        handleRefineSuccess(data, sourceModal);
    } catch (err) {
        showAiErrorModal(err, { context: 'quickstart-clarification' });
    } finally {
        btn.disabled = false;
        btn.innerHTML = origText;
    }
}

function handleRefineSuccess(data, sourceModal) {
    // 1. Snapshot do rascunho anterior para Desfazer (Undo)
    previousGrillDraft = JSON.parse(JSON.stringify(currentGrillDraft));

    // 2. Atualizar rascunho ativo
    currentGrillDraft = data.contracts;

    // 3. Exibir botões de Desfazer
    const btnUndo = document.getElementById('btnUndoGrillRefine');
    const btnEditorUndo = document.getElementById('btnEditorUndoGrillRefine');
    if (btnUndo) btnUndo.style.display = 'inline-flex';
    if (btnEditorUndo) btnEditorUndo.style.display = 'inline-flex';

    // 4. Identificar documento prioritário para auto-switch de aba
    const targetDocs = data.targetDocs || data.modifiedDocs || [];
    let switchKey = null;
    if (targetDocs.length > 0) {
        switchKey = docToContractKey(targetDocs[0]);
    }

    // 5. Aplicar auto-switch de aba com animação de destaque (flash)
    if (sourceModal === 'expanded') {
        if (switchKey && typeof selectEditorContractTab === 'function') {
            selectEditorContractTab(switchKey);
        } else {
            loadContractIntoEditor(currentActiveContract, currentEditorTab || 'preview');
        }
        const activeTabEl = document.querySelector('#editorContractTabs .qs-contract-tab.active');
        if (activeTabEl) {
            activeTabEl.classList.remove('tab-flash-active');
            void activeTabEl.offsetWidth; // trigger reflow
            activeTabEl.classList.add('tab-flash-active');
            setTimeout(() => activeTabEl.classList.remove('tab-flash-active'), 1200);
        }
        // Sincronizar textarea e preview em segundo plano
        const qsTextarea = document.getElementById('qsContractTextarea');
        if (qsTextarea) qsTextarea.value = currentGrillDraft[currentActiveContract] || '';
        updateQsContractPreviewContent();
    } else {
        if (switchKey && typeof selectContractTab === 'function') {
            selectContractTab(switchKey);
        } else {
            const textarea = document.getElementById('qsContractTextarea');
            if (textarea) textarea.value = currentGrillDraft[currentActiveContract] || '';
            updateQsContractPreviewContent();
        }
        const activeTabEl = document.querySelector('.qs-contract-preview-box .qs-contract-tab.active');
        if (activeTabEl) {
            activeTabEl.classList.remove('tab-flash-active');
            void activeTabEl.offsetWidth; // trigger reflow
            activeTabEl.classList.add('tab-flash-active');
            setTimeout(() => activeTabEl.classList.remove('tab-flash-active'), 1200);
        }
    }

    // 6. Limpar campos de input
    const inputEl = document.getElementById('qsRefineInput');
    const editorInputEl = document.getElementById('editorQsRefineInput');
    if (inputEl) inputEl.value = '';
    if (editorInputEl) editorInputEl.value = '';

    // 7. Notificar sucesso cirúrgico
    let successMsg = '✨ Contratos refinados com sucesso!';
    if (targetDocs && targetDocs.length > 0) {
        successMsg = `✨ IA refinou cirurgicamente: ${targetDocs.join(', ')}`;
    }
    if (typeof showToast === 'function') {
        showToast(successMsg);
    } else {
        alert(successMsg);
    }
}

function undoGrillRefine() {
    if (!previousGrillDraft) return;

    // Alternar entre rascunho anterior e atual
    const temp = currentGrillDraft;
    currentGrillDraft = previousGrillDraft;
    previousGrillDraft = temp;

    // Atualizar UI
    if (isQuickstartEditorActive) {
        loadContractIntoEditor(currentActiveContract, currentEditorTab || 'preview');
        const qsTextarea = document.getElementById('qsContractTextarea');
        if (qsTextarea) qsTextarea.value = currentGrillDraft[currentActiveContract] || '';
        updateQsContractPreviewContent();
    } else {
        const textarea = document.getElementById('qsContractTextarea');
        if (textarea) textarea.value = currentGrillDraft[currentActiveContract] || '';
        updateQsContractPreviewContent();
    }

    if (typeof showToast === 'function') {
        showToast('↺ Ajuste da IA desfeito com sucesso!');
    } else {
        alert('↺ Ajuste da IA desfeito com sucesso!');
    }
}

async function submitExpandedGrillRefine() {
    const inputEl = document.getElementById('editorQsRefineInput');
    const btn = document.getElementById('btnEditorGrillRefine');
    const editorTextarea = document.getElementById('editorTextarea');
    const fb = inputEl ? inputEl.value.trim() : '';

    if (!fb) {
        alert('Por favor, digite o que você gostaria de melhorar nos contratos.');
        if (inputEl) inputEl.focus();
        return;
    }

    if (editorTextarea && currentActiveContract && currentGrillDraft) {
        currentGrillDraft[currentActiveContract] = editorTextarea.value;
    }

    const origText = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<span class="btn-spinner" style="display:inline-block"></span> Refinando...';

    try {
        const res = await fetch('/api/projects/quickstart/refine', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                ...currentGrillProjectInfo,
                contracts: currentGrillDraft,
                feedback: fb
            })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            const err = new Error(data.error || 'Erro ao refinar contratos.');
            err.statusCode = res.status;
            err.quotaExceeded = data.quotaExceeded;
            err.isRateLimit = data.isRateLimit;
            err.authError = data.authError;
            err.retryAfter = data.retryAfter;
            err.providerName = data.providerName;
            throw err;
        }

        if (data.status === 'needs_clarification') {
            openClarificationModal({ ...data, feedback: fb }, 'expanded');
            return;
        }

        handleRefineSuccess(data, 'expanded');
    } catch (err) {
        showAiErrorModal(err, { context: 'quickstart-refine-expanded' });
    } finally {
        btn.disabled = false;
        btn.innerHTML = origText;
    }
}

function commitFromExpandedModal() {
    const editorTextarea = document.getElementById('editorTextarea');
    if (editorTextarea && currentActiveContract && currentGrillDraft) {
        currentGrillDraft[currentActiveContract] = editorTextarea.value;
    }
    closeExpandedContractModal();
    commitGrillProject();
}

let currentGrillValidationIssue = null;

async function confirmResetGrillQuestions() {
    if (!currentGrillProjectInfo) return;
    const hasAnswers = (currentGrillQuestions || []).some((q, idx) => {
        const qid = String(q.id || `q${idx + 1}`);
        const el = document.getElementById(`qsInput_${qid}`);
        return el && el.value.trim().length > 0;
    });

    const ok = await showBrainConfirm({
        title: hasAnswers ? 'Descartar respostas e refazer sabatina?' : 'Formular novas perguntas com IA?',
        icon: hasAnswers ? '⚠️' : null,
        iconSvg: hasAnswers ? null : 'assets/icon-refresh-animated.svg',
        noIconBox: !hasAnswers,
        badge: false, // Sem badge repetitivo: título limpo e alinhado perfeitamente ao ícone
        message: hasAnswers
            ? 'Você já preencheu respostas para as perguntas atuais deste projeto.<br><br>Deseja realmente <strong>descartar as respostas</strong> e solicitar que o Arquiteto de IA formule <strong>4 novas perguntas</strong>?'
            : 'Deseja solicitar que o Arquiteto de IA analise a stack e formule <strong>4 novas perguntas cirúrgicas</strong> para este projeto?',
        confirmText: hasAnswers ? 'Descartar e Refazer' : 'Sim, Formular Novas',
        cancelText: 'Manter Atuais',
        danger: hasAnswers
    });

    if (ok) {
        startGrillQuestionsFlow(currentGrillProjectInfo, true);
    }
}

async function startGrillQuestionsFlow(projectInfo, forceRegenerate = false) {
    const spAssisted = document.getElementById('spinnerModeAssisted');
    if (spAssisted) spAssisted.style.display = 'none';

    // 1. Salva respostas existentes preenchidas pelo usuário para não perder ao navegar
    const currentAnswersMap = {};
    (currentGrillQuestions || []).forEach((q, idx) => {
        const qid = String(q.id || `q${idx + 1}`);
        const el = document.getElementById(`qsInput_${qid}`);
        if (el && el.value.trim()) {
            currentAnswersMap[qid] = el.value.trim();
        }
    });

    // 2. Verifica se é exatamente o mesmo projeto
    const isSameProject = currentGrillProjectInfo &&
        currentGrillProjectInfo.name === projectInfo.name &&
        currentGrillProjectInfo.stack === projectInfo.stack &&
        (currentGrillProjectInfo.description || '') === (projectInfo.description || '') &&
        JSON.stringify(currentGrillProjectInfo.specs || []) === JSON.stringify(projectInfo.specs || []);

    const hasExistingQuestions = Array.isArray(currentGrillQuestions) && currentGrillQuestions.length > 0;

    currentGrillProjectInfo = projectInfo;
    currentGrillValidationIssue = null;

    const modal = document.getElementById('quickstartModal');
    const modalCard = modal ? modal.querySelector('.quickstart-modal-card') : document.querySelector('.quickstart-modal-card');
    if (modalCard) modalCard.classList.add('wide', 'grill-mode');

    const qsBody = document.querySelector('.qs-body');
    if (qsBody) qsBody.classList.add('grill-active');

    const formNew = document.getElementById('qsFormNew');
    const qPane = document.getElementById('qsGrillQuestionsPane');
    const loadingEl = document.getElementById('qsGrillLoadingQuestions');
    const containerEl = document.getElementById('qsGrillQuestionsContainer');
    const actionCardsEl = document.getElementById('qsGrillActionCards');
    const bannerEl = document.getElementById('qsGrillSummaryBanner');

    if (formNew) formNew.style.display = 'none';
    if (qPane) qPane.style.display = 'flex';

    const headerBackBtn = document.getElementById('qsHeaderBackBtn');
    if (headerBackBtn) {
        headerBackBtn.style.display = 'inline-flex';
        headerBackBtn.textContent = '← Voltar aos dados';
    }
    const titleEl = document.getElementById('qsTitle');
    if (titleEl) {
        titleEl.textContent = '🎯 Sabatina Técnica com IA (Grill Studio)';
    }

    if (bannerEl) {
        bannerEl.innerHTML = `
            <div class="qs-grill-summary-tags">
                <span class="qs-grill-summary-item"><strong>Projeto:</strong> ${escapeHtml(projectInfo.name)}</span>
                <span class="qs-grill-summary-item"><strong>Stack:</strong> ${escapeHtml(projectInfo.stack)}</span>
                ${projectInfo.description ? `<span class="qs-grill-summary-item"><strong>Foco:</strong> ${escapeHtml(projectInfo.description)}</span>` : ''}
                ${projectInfo.specs && projectInfo.specs.length > 0 ? `<span class="qs-grill-summary-item" style="color: #a5b4fc; border-color: rgba(99, 102, 241, 0.4);"><strong>SPECS:</strong> ${projectInfo.specs.length} ${projectInfo.specs.length === 1 ? 'doc' : 'docs'}</span>` : ''}
            </div>
            <button type="button" class="qs-grill-reset-btn" id="qsGrillResetBtn" onclick="confirmResetGrillQuestions()" title="Descartar respostas e formular novas perguntas com IA" style="display: none;">
                🔄 Refazer perguntas com IA
            </button>
        `;
    }

    const resetBtn = document.getElementById('qsGrillResetBtn');

    // 3. Cache Inteligente de Token: se NÃO foi forçado a regenerar E é o mesmo projeto E já temos perguntas
    if (!forceRegenerate && isSameProject && hasExistingQuestions) {
        if (loadingEl) loadingEl.style.display = 'none';
        if (containerEl) containerEl.style.display = 'flex';
        if (actionCardsEl) actionCardsEl.style.display = 'grid';
        if (resetBtn) resetBtn.style.display = 'inline-flex';
        renderGrillQuestions(currentGrillQuestions, currentAnswersMap);
        updateGrillActionCardsState();
        return;
    }

    // 4. Fluxo de chamada com IA (primeira vez, projeto alterado ou refazer explícito)
    if (loadingEl) loadingEl.style.display = 'flex';
    if (containerEl) containerEl.style.display = 'none';
    if (actionCardsEl) actionCardsEl.style.display = 'none';
    if (resetBtn) resetBtn.style.display = 'none';
    if (modalCard) modalCard.classList.add('is-loading-questions');

    // Limpa a lista de cards no DOM para que nada fique visível sob o spinner de carregamento
    const listEl = document.getElementById('qsGrillQuestionsList');
    if (listEl) listEl.innerHTML = '';

    if (window._currentGrillQuestionsAbortController) {
        try { window._currentGrillQuestionsAbortController.abort(); } catch (_) { }
    }
    window._currentGrillQuestionsAbortController = new AbortController();

    try {
        const res = await fetch('/api/projects/quickstart/questions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(projectInfo),
            signal: window._currentGrillQuestionsAbortController.signal
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            const err = new Error(data.error || 'Erro ao formular perguntas.');
            err.statusCode = res.status;
            err.quotaExceeded = data.quotaExceeded;
            err.isRateLimit = data.isRateLimit;
            err.authError = data.authError;
            err.retryAfter = data.retryAfter;
            err.providerName = data.providerName;
            throw err;
        }

        currentGrillQuestions = data.questions || [];
        renderGrillQuestions(currentGrillQuestions);
    } catch (err) {
        if (err.name === 'AbortError') return;
        showAiErrorModal(err, { context: 'quickstart-questions' });
        backFromGrillQuestions();
    } finally {
        if (loadingEl) loadingEl.style.display = 'none';
        if (modalCard) modalCard.classList.remove('is-loading-questions');
        if (qPane && qPane.style.display !== 'none') {
            if (containerEl) containerEl.style.display = 'flex';
            if (actionCardsEl) actionCardsEl.style.display = 'grid';
            if (resetBtn) resetBtn.style.display = 'inline-flex';
            updateGrillActionCardsState();
        }
    }
}

function updateGrillActionCardsState() {
    const cardMore = document.getElementById('cardGrillMoreQuestions');
    const badgeMore = document.getElementById('badgeMoreQuestions');
    const textMore = document.getElementById('textMoreQuestions');

    if (!cardMore) return;
    if (currentGrillQuestions && currentGrillQuestions.length >= 8) {
        if (badgeMore) badgeMore.textContent = 'Máx 8';
        if (textMore) textMore.textContent = '✓ Sabatina completa (8 perguntas)';
        cardMore.classList.add('disabled');
    } else {
        const remaining = 8 - (currentGrillQuestions ? currentGrillQuestions.length : 0);
        if (badgeMore) badgeMore.textContent = `Até +${Math.min(4, remaining)}`;
        if (textMore) textMore.textContent = '🎯 Gerar mais perguntas com IA →';
        cardMore.classList.remove('disabled');
    }
}

function formatGrillCategory(cat) {
    if (!cat || typeof cat !== 'string') return 'Decisão';
    const raw = cat.trim();
    if (!raw) return 'Decisão';

    // Normaliza para análise semântica: sem acentos, maiúsculo
    const clean = raw
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toUpperCase();

    const hasWord = (w) => new RegExp(`(^|[^A-Z0-9])${w}([^A-Z0-9]|$)`).test(clean);

    // 1. Detecção Semântica por Domínio de Arquitetura (cobre variações dinâmicas de IA)
    // Arquitetura e Protocolos (deve vir antes de UI para não casar 'UI' em 'ARQUITETURA')
    if (clean.includes('ARQUITET') || clean.includes('ESTILO') || clean.includes('MICROSSERV') || hasWord('API') || hasWord('REST') || hasWord('GRAPHQL') || hasWord('GRPC')) return 'Arquitetura';
    if (clean.includes('ERRO') || clean.includes('RESILIEN') || clean.includes('FALLBACK') || clean.includes('CIRCUIT')) return 'Resiliência';
    if (clean.includes('LOG') || clean.includes('METRIC') || clean.includes('OBSERV') || clean.includes('TELEMETR') || clean.includes('MONITOR')) return 'Logs & Métricas';
    if (clean.includes('CACHE') || clean.includes('PERF') || clean.includes('LATEN') || clean.includes('ESCALAB')) return 'Cache & Perf';
    if (clean.includes('BANCO') || clean.includes('DADO') || clean.includes('PERSIST') || clean.includes('SQL') || clean.includes('STORAGE') || clean.includes('ORM')) return 'Persistência';
    if (clean.includes('AUTENTIC') || clean.includes('AUTORIZ') || clean.includes('LOGIN') || clean.includes('TOKEN') || hasWord('AUTH') || hasWord('JWT') || clean.includes('PERMISS')) return 'Autenticação';
    if (clean.includes('SEGURAN') || clean.includes('SECURITY') || clean.includes('CRIPTO') || clean.includes('VAULT')) return 'Segurança';
    if (clean.includes('FILA') || clean.includes('MENSAG') || clean.includes('QUEUE') || clean.includes('EVENT') || clean.includes('STREAM') || clean.includes('KAFKA') || clean.includes('RABBIT')) return 'Mensageria';
    if (clean.includes('TEST') || clean.includes('QUALID') || hasWord('QA') || clean.includes('MOCK') || clean.includes('COVERAGE')) return 'Testes & QA';
    if (clean.includes('DEPLOY') || clean.includes('CI/CD') || clean.includes('CI-CD') || clean.includes('DOCKER') || clean.includes('CONTAINER') || clean.includes('KUBERNET') || clean.includes('INFRA') || clean.includes('DEVOPS')) return 'Deploy & CI/CD';
    if (clean.includes('FRONTEND') || clean.includes('FRONT-END') || clean.includes('FRONT') || clean.includes('LAYOUT') || clean.includes('INTERFACE') || clean.includes('MOBILE') || hasWord('UI') || hasWord('UX') || hasWord('TELA')) return 'Frontend / UI';
    if (clean.includes('INTEGRA') || clean.includes('WEBHOOK') || clean.includes('TERCEIR') || clean.includes('PAGAMENT') || clean.includes('GATEWAY')) return 'Integrações';
    if (clean.includes('DOMIN') || clean.includes('PROPOS') || clean.includes('ESCOPO') || clean.includes('NEGOCIO') || clean.includes('MVP') || clean.includes('OBJETIV')) return 'Domínio & Foco';

    // 2. Se já for uma palavra curta (<= 14 chars), formata em Title Case suave
    if (raw.length <= 14) {
        return raw.charAt(0).toUpperCase() + raw.slice(1);
    }

    // 3. Fallback inteligente para termos desconhecidos: divide por separadores
    const words = raw.split(/[\s&/+\-]+/).filter(w => w.length > 2 && !['para', 'com', 'dos', 'das', 'uma', 'seu', 'sua', 'the', 'and', 'for'].includes(w.toLowerCase()));
    if (words.length > 0) {
        const first = words[0];
        if (first.length <= 14) {
            return first.charAt(0).toUpperCase() + first.slice(1).toLowerCase();
        }
        return first.slice(0, 12) + '...';
    }

    return raw.slice(0, 12) + '...';
}

let currentGrillActiveQid = null;

function renderGrillQuestions(questions, prefilledAnswers = {}) {
    const listEl = document.getElementById('qsGrillQuestionsList');
    if (!listEl) return;
    listEl.innerHTML = '';

    // Garante que cada pergunta possua ID único e estritamente sequencial (q1, q2, ...)
    (questions || []).forEach((q, idx) => {
        q.id = `q${idx + 1}`;
    });

    // Determina qual deve ser a primeira pergunta aberta (a primeira vazia, ou a primeira se todas preenchidas)
    let firstUnansweredQid = null;
    for (let i = 0; i < questions.length; i++) {
        const qid = String(questions[i].id || `q${i + 1}`);
        const val = (prefilledAnswers[qid] || prefilledAnswers[`q${i + 1}`] || prefilledAnswers[i] || '').trim();
        if (!val && firstUnansweredQid === null) {
            firstUnansweredQid = qid;
            break;
        }
    }
    currentGrillActiveQid = firstUnansweredQid !== null ? firstUnansweredQid : String(questions[0]?.id || 'q1');

    questions.forEach((q, idx) => {
        const qid = String(q.id || `q${idx + 1}`);
        const existingVal = (prefilledAnswers[qid] || prefilledAnswers[`q${idx + 1}`] || prefilledAnswers[idx] || '').trim();
        const isActive = (qid === currentGrillActiveQid);
        const isAnswered = existingVal.length > 0;
        const questionText = String(q.question || q.pergunta || q.title || q.texto || '').trim();
        const rawCategoryText = String(q.category || q.categoria || 'Decisão').trim();
        const categoryText = formatGrillCategory(rawCategoryText);

        const card = document.createElement('div');
        card.className = `qs-grill-q-card ${isActive ? 'is-active' : 'is-collapsed'}`;
        card.id = `qsQCard_${qid}`;

        const rawOptions = q.options || q.opcoes || [];
        const optionsHtml = (Array.isArray(rawOptions) ? rawOptions : []).map((opt) => {
            const isSelected = existingVal && (existingVal.toLowerCase() === String(opt).toLowerCase());
            return `
                <button type="button" class="qs-q-chip ${isSelected ? 'selected' : ''}" data-qid="${qid}" data-val="${escapeHtml(opt)}" onclick="selectGrillChip('${qid}', '${escapeHtml(opt)}')">
                    ${escapeHtml(opt)}
                </button>
            `;
        }).join('');

        card.innerHTML = `
            <div class="qs-acc-header" onclick="toggleGrillAccordion('${qid}')" role="button" tabindex="0" onkeydown="if(event.key==='Enter'||event.key===' '){event.preventDefault();toggleGrillAccordion('${qid}');}">
                <div class="qs-acc-header-left">
                    <span class="qs-acc-status-icon ${isAnswered ? 'is-done' : (isActive ? 'is-current' : 'is-pending')}" id="qsAccIcon_${qid}">
                        ${isAnswered ? '✓' : (idx + 1)}
                    </span>
                    <span class="qs-grill-q-cat" title="${escapeHtml(rawCategoryText)}">${escapeHtml(categoryText)}</span>
                    <div class="qs-acc-preview-wrap">
                        <span class="${isAnswered ? 'qs-acc-ans-text' : 'qs-acc-pending-text'}" id="qsAccPreview_${qid}">
                            ${isAnswered ? escapeHtml(existingVal) : escapeHtml(questionText || 'Decisão Arquitetural')}
                        </span>
                    </div>
                </div>
                <div class="qs-acc-header-right">
                    <span class="qs-acc-badge done" id="qsAccBadge_${qid}" style="${isAnswered ? '' : 'display: none;'}">
                        ✓ Definido
                    </span>
                    <span class="qs-acc-toggle-icon">▼</span>
                </div>
            </div>
            <div class="qs-acc-body" id="qsAccBody_${qid}">
                <h4 class="qs-grill-q-title">${escapeHtml(questionText || 'Decisão Arquitetural')}</h4>
                ${optionsHtml ? `<div class="qs-grill-q-chips" id="qsChips_${qid}">${optionsHtml}</div>` : ''}
                <div class="qs-acc-input-wrap">
                    <input type="text" class="qs-q-input" id="qsInput_${qid}" 
                        value="${escapeHtml(existingVal)}"
                        placeholder="${escapeHtml(q.placeholder || q.exemplo || 'Digite sua resposta customizada...')}"
                        oninput="onGrillInputTyped('${qid}')"
                        onkeydown="onGrillInputKeydown(event, '${qid}')">
                    <button type="button" class="btn-acc-advance" onclick="advanceGrillAccordion('${qid}')" title="Confirmar e avançar">
                        Avançar ↵
                    </button>
                </div>
            </div>
        `;
        listEl.appendChild(card);
    });

    updateGrillAccordionProgress();
}

function setGrillAccordionActive(targetQid, focusInput = false) {
    currentGrillActiveQid = String(targetQid);
    if (!currentGrillQuestions) return;

    currentGrillQuestions.forEach((q, idx) => {
        const qid = String(q.id || `q${idx + 1}`);
        const card = document.getElementById(`qsQCard_${qid}`);
        const icon = document.getElementById(`qsAccIcon_${qid}`);
        const inputEl = document.getElementById(`qsInput_${qid}`);
        const val = inputEl ? inputEl.value.trim() : '';
        const isAnswered = val.length > 0;
        const isActive = (qid === currentGrillActiveQid);

        if (card) {
            card.classList.toggle('is-active', isActive);
            card.classList.toggle('is-collapsed', !isActive);
        }
        if (icon) {
            icon.className = `qs-acc-status-icon ${isAnswered ? 'is-done' : (isActive ? 'is-current' : 'is-pending')}`;
            icon.textContent = isAnswered ? '✓' : (idx + 1);
        }
    });

    // Rola suavemente APENAS dentro da lista de perguntas (qsGrillQuestionsList),
    // mantendo o cabeçalho, categoria e botão de toggle sempre 100% visíveis no enquadramento
    const listEl = document.getElementById('qsGrillQuestionsList');
    const activeCard = document.getElementById(`qsQCard_${targetQid}`);
    if (listEl && activeCard) {
        setTimeout(() => {
            const cardTop = activeCard.offsetTop - listEl.offsetTop;
            const cardBottom = cardTop + activeCard.offsetHeight;
            const scrollPos = listEl.scrollTop;
            const listHeight = listEl.clientHeight;

            if (cardTop < scrollPos) {
                listEl.scrollTo({ top: Math.max(0, cardTop - 6), behavior: 'smooth' });
            } else if (cardBottom > scrollPos + listHeight) {
                listEl.scrollTo({ top: cardBottom - listHeight + 8, behavior: 'smooth' });
            }
        }, 40);
    }

    if (focusInput) {
        setTimeout(() => {
            const inputEl = document.getElementById(`qsInput_${targetQid}`);
            if (inputEl) {
                inputEl.focus({ preventScroll: true });
            }
        }, 80);
    }

    updateGrillAccordionProgress();
}

function toggleGrillAccordion(qid) {
    qid = String(qid);
    if (currentGrillActiveQid === qid) {
        currentGrillActiveQid = null;
        const card = document.getElementById(`qsQCard_${qid}`);
        if (card) {
            card.classList.remove('is-active');
            card.classList.add('is-collapsed');
        }
        const icon = document.getElementById(`qsAccIcon_${qid}`);
        if (icon) {
            const inputEl = document.getElementById(`qsInput_${qid}`);
            const isAnswered = inputEl && inputEl.value.trim().length > 0;
            const idx = (currentGrillQuestions || []).findIndex((x, i) => String(x.id || `q${i + 1}`) === qid);
            icon.className = `qs-acc-status-icon ${isAnswered ? 'is-done' : 'is-pending'}`;
            icon.textContent = isAnswered ? '✓' : (idx + 1);
        }
        updateGrillAccordionProgress();
    } else {
        setGrillAccordionActive(qid, true);
    }
}

function selectGrillChip(qid, val) {
    qid = String(qid);
    const chipsWrap = document.getElementById(`qsChips_${qid}`);
    const inputEl = document.getElementById(`qsInput_${qid}`);
    if (chipsWrap) {
        chipsWrap.querySelectorAll('.qs-q-chip').forEach(c => {
            c.classList.toggle('selected', c.getAttribute('data-val') === val);
        });
    }
    if (inputEl) {
        inputEl.value = val;
    }

    updateGrillCardPreview(qid, val);
    updateGrillAccordionProgress();

    // Transição suave para a próxima pergunta
    setTimeout(() => {
        advanceGrillAccordion(qid);
    }, 220);
}

function onGrillInputTyped(qid) {
    qid = String(qid);
    const inputEl = document.getElementById(`qsInput_${qid}`);
    const chipsWrap = document.getElementById(`qsChips_${qid}`);
    const val = inputEl ? inputEl.value.trim() : '';

    if (chipsWrap) {
        const valLower = val.toLowerCase();
        chipsWrap.querySelectorAll('.qs-q-chip').forEach(c => {
            const chipVal = (c.getAttribute('data-val') || '').toLowerCase();
            c.classList.toggle('selected', chipVal === valLower);
        });
    }

    updateGrillCardPreview(qid, val);
    updateGrillAccordionProgress();
}

function onGrillInputKeydown(e, qid) {
    if (e.key === 'Enter') {
        e.preventDefault();
        advanceGrillAccordion(qid);
    }
}

function advanceGrillAccordion(currentQid) {
    currentQid = String(currentQid);
    if (!currentGrillQuestions || currentGrillQuestions.length === 0) return;

    const currentIdx = currentGrillQuestions.findIndex((q, i) => String(q.id || `q${i + 1}`) === currentQid);

    // Procura próxima pergunta vazia após a atual
    let nextQid = null;
    for (let i = currentIdx + 1; i < currentGrillQuestions.length; i++) {
        const qid = String(currentGrillQuestions[i].id || `q${i + 1}`);
        const inputEl = document.getElementById(`qsInput_${qid}`);
        if (!inputEl || !inputEl.value.trim()) {
            nextQid = qid;
            break;
        }
    }

    // Se não encontrou após a atual, busca desde o começo
    if (!nextQid) {
        for (let i = 0; i < currentIdx; i++) {
            const qid = String(currentGrillQuestions[i].id || `q${i + 1}`);
            const inputEl = document.getElementById(`qsInput_${qid}`);
            if (!inputEl || !inputEl.value.trim()) {
                nextQid = qid;
                break;
            }
        }
    }

    if (nextQid) {
        setGrillAccordionActive(nextQid, true);
    } else {
        // Todas estão respondidas: colapsa todas para visão geral e foca no botão de gerar contratos
        currentGrillActiveQid = null;
        currentGrillQuestions.forEach((q, idx) => {
            const qid = String(q.id || `q${idx + 1}`);
            const card = document.getElementById(`qsQCard_${qid}`);
            if (card) {
                card.classList.remove('is-active');
                card.classList.add('is-collapsed');
            }
        });
        updateGrillAccordionProgress();
    }
}

function updateGrillCardPreview(qid, val) {
    qid = String(qid);
    const previewEl = document.getElementById(`qsAccPreview_${qid}`);
    const badgeEl = document.getElementById(`qsAccBadge_${qid}`);
    const iconEl = document.getElementById(`qsAccIcon_${qid}`);
    const isAnswered = val && val.trim().length > 0;

    const q = (currentGrillQuestions || []).find((x, i) => String(x.id || `q${i + 1}`) === qid);
    const qTitle = q ? (q.question || q.pergunta || 'Decisão Arquitetural') : 'Decisão Arquitetural';

    if (previewEl) {
        previewEl.className = isAnswered ? 'qs-acc-ans-text' : 'qs-acc-pending-text';
        previewEl.textContent = isAnswered ? val.trim() : qTitle;
    }
    if (badgeEl) {
        badgeEl.className = 'qs-acc-badge done';
        badgeEl.textContent = '✓ Definido';
        badgeEl.style.display = isAnswered ? 'inline-flex' : 'none';
    }
    if (iconEl) {
        const isActive = (qid === currentGrillActiveQid);
        iconEl.className = `qs-acc-status-icon ${isAnswered ? 'is-done' : (isActive ? 'is-current' : 'is-pending')}`;
        const idx = (currentGrillQuestions || []).findIndex((x, i) => String(x.id || `q${i + 1}`) === qid);
        iconEl.textContent = isAnswered ? '✓' : (idx + 1);
    }
}

function updateGrillAccordionProgress() {
    if (!currentGrillQuestions || currentGrillQuestions.length === 0) return;

    let answeredCount = 0;
    const total = currentGrillQuestions.length;

    currentGrillQuestions.forEach((q, idx) => {
        const qid = String(q.id !== undefined ? q.id : idx);
        const inputEl = document.getElementById(`qsInput_${qid}`);
        if (inputEl && inputEl.value.trim().length > 0) {
            answeredCount++;
        }
    });

    const percent = Math.round((answeredCount / total) * 100);
    const progressWrap = document.getElementById('qsGrillProgressWrap');
    const counterEl = document.getElementById('qsGrillProgressCounter');
    const barEl = document.getElementById('qsGrillProgressBar');
    const cardGen = document.getElementById('cardGrillGenerateContracts');

    if (progressWrap) progressWrap.style.display = 'block';
    if (barEl) barEl.style.width = `${percent}%`;

    if (counterEl) {
        if (answeredCount === total) {
            counterEl.className = 'qs-grill-progress-counter all-done';
            counterEl.innerHTML = `✓ Todas as ${total} decisões tomadas! (100%)`;
        } else {
            counterEl.className = 'qs-grill-progress-counter';
            counterEl.textContent = `${answeredCount} de ${total} decisões tomadas (${percent}%)`;
        }
    }

    if (cardGen) {
        cardGen.classList.toggle('ready-to-generate', answeredCount === total);
    }
}

async function requestMoreGrillQuestions() {
    if (!currentGrillProjectInfo || !currentGrillQuestions) return;
    const cardMore = document.getElementById('cardGrillMoreQuestions');
    const spinnerMore = document.getElementById('spinnerMoreQuestions');
    const textMore = document.getElementById('textMoreQuestions');

    if (currentGrillQuestions.length >= 8) {
        showToast('⚠️ Limite de 8 perguntas atingido. Prossiga para a geração dos contratos.');
        return;
    }

    // Salvar respostas preenchidas até agora para não perder
    const currentAnswersMap = {};
    currentGrillQuestions.forEach((q, idx) => {
        const qid = String(q.id || `q${idx + 1}`);
        const el = document.getElementById(`qsInput_${qid}`);
        if (el && el.value.trim()) {
            currentAnswersMap[qid] = el.value.trim();
        }
    });

    if (spinnerMore) spinnerMore.style.display = 'inline-block';
    if (textMore) textMore.textContent = 'Formulando +4 perguntas com IA...';
    if (cardMore) cardMore.classList.add('disabled');

    try {
        const res = await fetch('/api/projects/quickstart/questions', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                ...currentGrillProjectInfo,
                existingQuestions: currentGrillQuestions
            })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            const err = new Error(data.error || 'Erro ao formular perguntas adicionais.');
            err.statusCode = res.status;
            err.quotaExceeded = data.quotaExceeded;
            err.isRateLimit = data.isRateLimit;
            err.authError = data.authError;
            err.retryAfter = data.retryAfter;
            err.providerName = data.providerName;
            throw err;
        }

        const rawIncoming = Array.isArray(data.questions) ? data.questions : [];
        const normalizedIncoming = rawIncoming.map((nq, idx) => {
            const questionText = String(nq.question || nq.pergunta || nq.title || nq.texto || '').trim();
            const categoryText = String(nq.category || nq.categoria || 'Decisão Técnica').trim();
            const rawOpts = nq.options || nq.opcoes || [];
            const opts = Array.isArray(rawOpts) && rawOpts.length > 0
                ? rawOpts.map(o => String(o).trim())
                : ['Padrão da Stack', 'Customizado', 'Não aplicável no MVP'];
            const ph = String(nq.placeholder || nq.exemplo || 'Descreva sua abordagem técnica...').trim();
            const nextIdx = currentGrillQuestions.length + idx + 1;
            return {
                id: `q${nextIdx}`,
                category: categoryText,
                question: questionText,
                options: opts,
                placeholder: ph
            };
        }).filter(nq => nq.question && nq.question.length > 3);

        // Filtra para não adicionar perguntas com texto idêntico ao já existente
        let newQuestions = normalizedIncoming.filter(nq =>
            !currentGrillQuestions.some(eq => {
                const eqText = String(eq.question || eq.pergunta || eq.title || '').toLowerCase().trim();
                const nqText = nq.question.toLowerCase().trim();
                return eqText === nqText;
            })
        );

        // Fallback defensivo no cliente se a IA não gerou perguntas novas válidas
        if (newQuestions.length === 0) {
            const baseIdx = currentGrillQuestions.length + 1;
            const clientFallback = [
                {
                    id: `q${baseIdx}`,
                    category: 'Performance & Cache',
                    question: 'Qual será a estratégia de cache e otimização de latência?',
                    options: ['Redis Distribuído', 'Cache em Memória Local', 'CDN / Edge Cache', 'Sem cache inicial'],
                    placeholder: 'Ex: Redis para sessões e consultas frequentes'
                },
                {
                    id: `q${baseIdx + 1}`,
                    category: 'Observabilidade & Logs',
                    question: 'Como serão estruturados os logs e métricas de diagnóstico?',
                    options: ['Logs estruturados JSON (Pino/Winston)', 'OpenTelemetry + Grafana', 'Sentry (Error Tracking)', 'Console simples'],
                    placeholder: 'Ex: Pino com logs JSON estruturados'
                },
                {
                    id: `q${baseIdx + 2}`,
                    category: 'CI/CD & Containers',
                    question: 'Qual o ambiente de execução e pipeline de entrega contínua?',
                    options: ['Docker + GitHub Actions', 'Kubernetes / Helm', 'Serverless / Lambdas', 'Deploy direto na VM'],
                    placeholder: 'Ex: Dockerfile multi-stage com GitHub Actions'
                },
                {
                    id: `q${baseIdx + 3}`,
                    category: 'Resiliência & Falhas',
                    question: 'Como a aplicação lidará com falhas de dependências externas?',
                    options: ['Retries com Exponential Backoff', 'Circuit Breaker', 'Dead Letter Queue', 'Fail fast com erro 500'],
                    placeholder: 'Ex: Retries com backoff exponencial'
                }
            ];
            const maxNeeded = Math.max(0, 8 - currentGrillQuestions.length);
            newQuestions = clientFallback.slice(0, Math.min(4, maxNeeded));
        }

        // Garante que não ultrapasse o limite de 8 perguntas e renumera estritamente os IDs
        const remainingSlots = Math.max(0, 8 - currentGrillQuestions.length);
        const toAdd = newQuestions.slice(0, remainingSlots).map((nq, idx) => {
            const newIndex = currentGrillQuestions.length + idx + 1;
            return {
                ...nq,
                id: `q${newIndex}`
            };
        });

        if (toAdd.length > 0) {
            const firstNewId = toAdd[0].id;
            currentGrillQuestions = currentGrillQuestions.concat(toAdd);
            renderGrillQuestions(currentGrillQuestions, currentAnswersMap);
            showToast(`✨ +${toAdd.length} perguntas adicionadas à sabatina!`);

            setTimeout(() => {
                const firstNewEl = document.getElementById(`qsQCard_${firstNewId}`);
                if (firstNewEl) {
                    firstNewEl.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                    firstNewEl.classList.add('newly-added');
                    setTimeout(() => firstNewEl.classList.remove('newly-added'), 1800);
                }
            }, 100);
        }
    } catch (err) {
        showAiErrorModal(err, { context: 'quickstart-more-questions' });
    } finally {
        if (spinnerMore) spinnerMore.style.display = 'none';
        updateGrillActionCardsState();
    }
}

async function submitGrillAnswers() {
    if (!currentGrillQuestions || currentGrillQuestions.length === 0) return;

    // 1. Coleta das respostas e validação de preenchimento obrigatório
    const answers = [];
    let emptyQuestion = null;

    for (let idx = 0; idx < currentGrillQuestions.length; idx++) {
        const q = currentGrillQuestions[idx];
        const qid = q.id || idx;
        const inputEl = document.getElementById(`qsInput_${qid}`);
        const val = inputEl ? inputEl.value.trim() : '';

        if (!val) {
            emptyQuestion = { q, idx, qid };
            break;
        }

        answers.push({
            id: qid,
            category: q.category,
            question: q.question,
            answer: val
        });
    }

    // Se houver pergunta vazia, interrompe imediatamente e apresenta modal no padrão do projeto
    if (emptyQuestion) {
        setGrillAccordionActive(emptyQuestion.qid, true);
        const sample = emptyQuestion.q.options && emptyQuestion.q.options[0]
            ? emptyQuestion.q.options[0]
            : (emptyQuestion.q.placeholder || 'uma resposta descritiva');
        openGrillValidationModal({
            questionId: emptyQuestion.qid,
            questionTitle: emptyQuestion.q.question,
            category: emptyQuestion.q.category || 'Decisão Técnica',
            invalidAnswer: '(não respondida)',
            reason: `A Pergunta ${emptyQuestion.idx + 1} precisa ser respondida antes de avançar. Todas as perguntas são obrigatórias para que a IA gere contratos sólidos e sem ambiguidades.`,
            suggestion: `Você pode escolher uma das opções sugeridas (ex: "${sample}") ou descrever a estratégia técnica desejada.`
        });
        return;
    }

    // 2. Validação Semântica de cada resposta via Backend / IA
    const cardGen = document.getElementById('cardGrillGenerateContracts');
    const spinnerGen = document.getElementById('spinnerGenerateContracts');
    const textGen = document.getElementById('textGenerateContracts');

    if (spinnerGen) spinnerGen.style.display = 'inline-block';
    if (textGen) textGen.textContent = 'Auditando coerência com IA...';
    if (cardGen) cardGen.classList.add('disabled');

    try {
        const valRes = await fetch('/api/projects/quickstart/validate-answers', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                projectInfo: currentGrillProjectInfo,
                questions: currentGrillQuestions,
                answers
            })
        });
        const valData = await valRes.json();

        if (valData && valData.valid === false && valData.issue) {
            // Resposta incorreta ou fora de contexto detectada!
            if (valData.issue.questionId !== undefined) {
                setGrillAccordionActive(valData.issue.questionId, true);
            }
            openGrillValidationModal(valData.issue);
            return;
        }
    } catch (valErr) {
        console.warn('⚠️ Falha ao auditar respostas com IA, prosseguindo com fallback:', valErr.message);
    } finally {
        if (spinnerGen) spinnerGen.style.display = 'none';
        if (textGen) textGen.textContent = '✨ Sintetizar contratos vivos →';
        if (cardGen) cardGen.classList.remove('disabled');
    }

    // 3. Todas as respostas válidas -> Gerar Contratos com IA
    await executeGenerateDraftFlow(answers);
}

// ═════════════════════════════════════════════════════════════════════════════
// QUICKSTART AI SYNTHESIS COCKPIT CONTROLLER
// ═════════════════════════════════════════════════════════════════════════════
let qsSynthInterval = null;
let qsSynthStartTime = 0;
let qsSynthProgress = 8;
let qsSynthCurrentStage = 1;

function formatSynthTime(ms) {
    const totalSec = Math.floor(ms / 1000);
    const m = String(Math.floor(totalSec / 60)).padStart(2, '0');
    const s = String(totalSec % 60).padStart(2, '0');
    return `${m}:${s}`;
}

function appendQuickstartConsoleLog(msg, type = 'info') {
    const logBox = document.getElementById('qsSynthConsoleLog');
    if (!logBox) return;

    const elapsed = qsSynthStartTime ? formatSynthTime(Date.now() - qsSynthStartTime) : '00:00';
    const line = document.createElement('div');
    line.className = `qs-synth-log-line ${type === 'done' ? 'is-done' : type === 'highlight' ? 'is-highlight' : ''}`;

    const ts = document.createElement('span');
    ts.className = 'qs-synth-log-ts';
    ts.textContent = `[${elapsed}]`;

    const txt = document.createElement('span');
    txt.className = 'qs-synth-log-msg';
    txt.textContent = msg;

    line.appendChild(ts);
    line.appendChild(txt);
    logBox.appendChild(line);

    logBox.scrollTop = logBox.scrollHeight;
}

function startQuickstartSynthesisCockpit(projectInfo, answers) {
    if (qsSynthInterval) {
        clearInterval(qsSynthInterval);
        qsSynthInterval = null;
    }

    qsSynthStartTime = Date.now();
    qsSynthProgress = 8;
    qsSynthCurrentStage = 1;

    // 1. Cronômetro e barra
    const timerVal = document.getElementById('qsSynthTimerVal');
    if (timerVal) timerVal.textContent = '00:00';

    const bar = document.getElementById('qsSynthProgressBar');
    const pct = document.getElementById('qsSynthProgressPct');
    if (bar) bar.style.width = '8%';
    if (pct) pct.textContent = '8%';

    const stepText = document.getElementById('qsSynthCurrentStepText');
    if (stepText) stepText.textContent = 'Iniciando análise de especificações...';

    const stageBadge = document.getElementById('qsSynthStageBadge');
    if (stageBadge) stageBadge.textContent = 'Etapa 1 de 4';

    // 2. Contexto do Modelo e Especificações para Telemetria
    const provName = window.AI_GATEWAY_CONFIG?.providerName ||
        (window.AI_GATEWAY_CONFIG?.provider ? window.AI_GATEWAY_CONFIG.provider.toUpperCase() : 'IA Neural');
    const activeModel = window.AI_GATEWAY_CONFIG?.model || 'Ativo';

    const specs = Array.isArray(projectInfo?.specs) ? projectInfo.specs : [];
    const hasSpecs = specs.length > 0;

    // 4. Reset dos 4 cards de pipeline
    const cardSpecs = document.getElementById('qsSynthCardSpecs');
    const badgeSpecs = document.getElementById('qsSynthBadgeSpecs');
    const metricsSpecs = document.getElementById('qsSynthMetricsSpecs');

    const cardProj = document.getElementById('qsSynthCardProject');
    const badgeProj = document.getElementById('qsSynthBadgeProject');
    const metricsProj = document.getElementById('qsSynthMetricsProject');

    const cardArch = document.getElementById('qsSynthCardArch');
    const badgeArch = document.getElementById('qsSynthBadgeArch');
    const metricsArch = document.getElementById('qsSynthMetricsArch');

    const cardGov = document.getElementById('qsSynthCardGov');
    const badgeGov = document.getElementById('qsSynthBadgeGov');
    const metricsGov = document.getElementById('qsSynthMetricsGov');

    if (hasSpecs) {
        if (cardSpecs) { cardSpecs.className = 'qs-synth-card live-active'; }
        if (badgeSpecs) { badgeSpecs.className = 'qs-synth-badge active'; badgeSpecs.innerHTML = '<span class="qs-synth-mini-spinner"></span> Analisando'; }
        if (metricsSpecs) metricsSpecs.textContent = 'Processando documento...';
    } else {
        if (cardSpecs) { cardSpecs.className = 'qs-synth-card live-completed'; }
        if (badgeSpecs) { badgeSpecs.className = 'qs-synth-badge completed'; badgeSpecs.textContent = '✓ Dispensado'; }
        if (metricsSpecs) metricsSpecs.textContent = 'Sem anexo (Geração direta)';
    }

    if (cardProj) { cardProj.className = 'qs-synth-card live-pending'; }
    if (badgeProj) { badgeProj.className = 'qs-synth-badge pending'; badgeProj.textContent = '⏳ Na fila'; }
    if (metricsProj) metricsProj.textContent = 'Aguardando...';

    if (cardArch) { cardArch.className = 'qs-synth-card live-pending'; }
    if (badgeArch) { badgeArch.className = 'qs-synth-badge pending'; badgeArch.textContent = '⏳ Na fila'; }
    if (metricsArch) metricsArch.textContent = 'Aguardando...';

    if (cardGov) { cardGov.className = 'qs-synth-card live-pending'; }
    if (badgeGov) { badgeGov.className = 'qs-synth-badge pending'; badgeGov.textContent = '⏳ Na fila'; }
    if (metricsGov) metricsGov.textContent = 'Aguardando...';

    // 5. Console de Telemetria
    const logBox = document.getElementById('qsSynthConsoleLog');
    if (logBox) logBox.innerHTML = '';

    appendQuickstartConsoleLog(`🚀 Pipeline de governança ativado para o projeto "${projectInfo?.name || 'projeto'}" (${projectInfo?.stack || 'Geral'})`, 'highlight');
    if (hasSpecs) {
        const specKb = Math.round(((specs[0]?.content?.length || 0) / 1024) * 10) / 10;
        appendQuickstartConsoleLog(`📄 Especificação técnica vinculada: ${specs[0]?.name || 'especificação.md'} (${specKb} KB)`, 'info');
        appendQuickstartConsoleLog(`🔍 Extraindo requisitos funcionais (RFs), regras de negócio (RNs) e modelo relacional...`, 'info');
    }
    appendQuickstartConsoleLog(`🧠 Modelo neural conectado: ${provName} (${activeModel})`, 'info');

    // 6. Cronômetro progressivo em tempo real
    let ticks = 0;
    qsSynthInterval = setInterval(() => {
        const elapsedMs = Date.now() - qsSynthStartTime;
        if (timerVal) timerVal.textContent = formatSynthTime(elapsedMs);
        ticks++;

        // Simulação preditiva de fallback suave para garantir dinamismo caso SSE oscile
        if (hasSpecs) {
            if (ticks === 12 && qsSynthCurrentStage === 1) {
                handleQuickstartLiveProgress({
                    step: 'project-start',
                    stage: 2,
                    totalStages: 4,
                    pct: 28,
                    detail: 'Sintetizando PROJECT.md: Escopo MVP, RF-001..RF-012 e critérios de aceite...',
                    log: '✍️ [Passo 1/3] Sintetizando PROJECT.md com mapeamento de requisitos funcionais...'
                });
            } else if (ticks === 45 && qsSynthCurrentStage === 2) {
                handleQuickstartLiveProgress({
                    step: 'arch-start',
                    stage: 3,
                    totalStages: 4,
                    pct: 58,
                    detail: 'Arquitetando ARCHITECTURE.md: Dicionário SQL Server, contratos REST e concorrência...',
                    log: '🏗️ [Passo 2/3] Projetando schema relacional SQL, endpoints REST e concorrência otimista...'
                });
            } else if (ticks === 85 && qsSynthCurrentStage === 3) {
                handleQuickstartLiveProgress({
                    step: 'gov-start',
                    stage: 4,
                    totalStages: 4,
                    pct: 82,
                    detail: 'Formalizando CURRENT_STATE.md e ADR-0001 no padrão MADR...',
                    log: '⚖️ [Passo 3/3] Estruturando roadmap com 3 marcos práticos e decisão de arquitetura...'
                });
            } else if (ticks === 120 && qsSynthCurrentStage === 4) {
                appendQuickstartConsoleLog('⚡ Consolidando validações e revisando contratos de governança com IA...', 'info');
            }
        } else {
            if (ticks === 8 && qsSynthCurrentStage === 1) {
                handleQuickstartLiveProgress({
                    step: 'synthesis-start',
                    stage: 1,
                    totalStages: 2,
                    pct: 35,
                    detail: 'Sintetizando PROJECT.md, ARCHITECTURE.md, CURRENT_STATE.md e ADR-0001...',
                    log: '⚡ Consultando IA para formalização dos 4 contratos de governança...'
                });
            }
        }
    }, 1000);
}

function handleQuickstartLiveProgress(info) {
    if (!info) return;

    if (info.stage) qsSynthCurrentStage = info.stage;

    // Atualiza barra de progresso
    if (typeof info.pct === 'number') {
        qsSynthProgress = Math.max(qsSynthProgress, info.pct);
        const bar = document.getElementById('qsSynthProgressBar');
        const pct = document.getElementById('qsSynthProgressPct');
        if (bar) bar.style.width = `${qsSynthProgress}%`;
        if (pct) pct.textContent = `${qsSynthProgress}%`;
    }

    // Badge de estágio
    const stageBadge = document.getElementById('qsSynthStageBadge');
    if (stageBadge && info.stage && info.totalStages) {
        stageBadge.textContent = `Etapa ${info.stage} de ${info.totalStages}`;
    }

    // Texto do passo atual
    const stepText = document.getElementById('qsSynthCurrentStepText');
    if (stepText && (info.detail || info.title)) {
        stepText.textContent = info.detail || info.title;
    }

    // Atualiza cards específicos de acordo com o step
    const cardSpecs = document.getElementById('qsSynthCardSpecs');
    const badgeSpecs = document.getElementById('qsSynthBadgeSpecs');
    const metricsSpecs = document.getElementById('qsSynthMetricsSpecs');

    const cardProj = document.getElementById('qsSynthCardProject');
    const badgeProj = document.getElementById('qsSynthBadgeProject');
    const metricsProj = document.getElementById('qsSynthMetricsProject');

    const cardArch = document.getElementById('qsSynthCardArch');
    const badgeArch = document.getElementById('qsSynthBadgeArch');
    const metricsArch = document.getElementById('qsSynthMetricsArch');

    const cardGov = document.getElementById('qsSynthCardGov');
    const badgeGov = document.getElementById('qsSynthBadgeGov');
    const metricsGov = document.getElementById('qsSynthMetricsGov');

    if (info.step === 'specs-start') {
        if (cardSpecs) cardSpecs.className = 'qs-synth-card live-active';
        if (badgeSpecs) { badgeSpecs.className = 'qs-synth-badge active'; badgeSpecs.innerHTML = '<span class="qs-synth-mini-spinner"></span> Analisando'; }
        if (metricsSpecs) metricsSpecs.textContent = 'Mapeando entidades e RFs...';
    } else if (info.step === 'project-start') {
        if (cardSpecs) cardSpecs.className = 'qs-synth-card live-completed';
        if (badgeSpecs) { badgeSpecs.className = 'qs-synth-badge completed'; badgeSpecs.textContent = '✓ Mapeado'; }
        if (metricsSpecs) metricsSpecs.textContent = 'RFs e RNs extraídos';

        if (cardProj) cardProj.className = 'qs-synth-card live-active';
        if (badgeProj) { badgeProj.className = 'qs-synth-badge active'; badgeProj.innerHTML = '<span class="qs-synth-mini-spinner"></span> Sintetizando'; }
        if (metricsProj) metricsProj.textContent = 'Escrevendo escopo e RFs...';
    } else if (info.step === 'project-done') {
        if (cardProj) cardProj.className = 'qs-synth-card live-completed';
        if (badgeProj) { badgeProj.className = 'qs-synth-badge completed'; badgeProj.textContent = '✓ Concluído'; }
        if (metricsProj && info.chars) metricsProj.textContent = `${Math.round(info.chars / 1024 * 10) / 10} KB gerados`;
    } else if (info.step === 'arch-start') {
        if (cardProj) cardProj.className = 'qs-synth-card live-completed';
        if (badgeProj) { badgeProj.className = 'qs-synth-badge completed'; badgeProj.textContent = '✓ Concluído'; }

        if (cardArch) cardArch.className = 'qs-synth-card live-active';
        if (badgeArch) { badgeArch.className = 'qs-synth-badge active'; badgeArch.innerHTML = '<span class="qs-synth-mini-spinner"></span> Modelando'; }
        if (metricsArch) metricsArch.textContent = 'Dicionário SQL e REST...';
    } else if (info.step === 'arch-done') {
        if (cardArch) cardArch.className = 'qs-synth-card live-completed';
        if (badgeArch) { badgeArch.className = 'qs-synth-badge completed'; badgeArch.textContent = '✓ Concluído'; }
        if (metricsArch && info.chars) metricsArch.textContent = `${Math.round(info.chars / 1024 * 10) / 10} KB gerados`;
    } else if (info.step === 'gov-start') {
        if (cardArch) cardArch.className = 'qs-synth-card live-completed';
        if (badgeArch) { badgeArch.className = 'qs-synth-badge completed'; badgeArch.textContent = '✓ Concluído'; }

        if (cardGov) cardGov.className = 'qs-synth-card live-active';
        if (badgeGov) { badgeGov.className = 'qs-synth-badge active'; badgeGov.innerHTML = '<span class="qs-synth-mini-spinner"></span> Formalizando'; }
        if (metricsGov) metricsGov.textContent = 'Roadmap e ADR-0001...';
    } else if (info.step === 'completed') {
        if (cardGov) cardGov.className = 'qs-synth-card live-completed';
        if (badgeGov) { badgeGov.className = 'qs-synth-badge completed'; badgeGov.textContent = '✓ Concluído'; }
        if (metricsGov) metricsGov.textContent = 'Pronto para revisão';
    }

    if (info.log) {
        appendQuickstartConsoleLog(info.log, info.step === 'completed' ? 'done' : 'info');
    }
}

async function completeQuickstartSynthesisCockpit(data) {
    if (qsSynthInterval) {
        clearInterval(qsSynthInterval);
        qsSynthInterval = null;
    }

    // Progresso 100%
    const bar = document.getElementById('qsSynthProgressBar');
    const pct = document.getElementById('qsSynthProgressPct');
    const stepText = document.getElementById('qsSynthCurrentStepText');
    const stageBadge = document.getElementById('qsSynthStageBadge');

    if (bar) bar.style.width = '100%';
    if (pct) pct.textContent = '100%';
    if (stepText) stepText.textContent = '✨ Todos os contratos de governança foram sintetizados com sucesso!';
    if (stageBadge) stageBadge.textContent = 'Concluído';

    // Todos os cards concluídos
    const markDone = (cardId, badgeId, metricsId, text) => {
        const card = document.getElementById(cardId);
        const badge = document.getElementById(badgeId);
        const metrics = document.getElementById(metricsId);
        if (card) card.className = 'qs-synth-card live-completed';
        if (badge) { badge.className = 'qs-synth-badge completed'; badge.textContent = '✓ Concluído'; }
        if (metrics && text) metrics.textContent = text;
    };

    const c = data.contracts || {};
    markDone('qsSynthCardSpecs', 'qsSynthBadgeSpecs', 'qsSynthMetricsSpecs', 'Análise profunda concluída');
    markDone('qsSynthCardProject', 'qsSynthBadgeProject', 'qsSynthMetricsProject', `${Math.round(((c.projectMd || '').length / 1024) * 10) / 10} KB`);
    markDone('qsSynthCardArch', 'qsSynthBadgeArch', 'qsSynthMetricsArch', `${Math.round(((c.architectureMd || '').length / 1024) * 10) / 10} KB`);
    markDone('qsSynthCardGov', 'qsSynthBadgeGov', 'qsSynthMetricsGov', `${Math.round((((c.currentStateMd || '').length + (c.adrMd || '').length) / 1024) * 10) / 10} KB`);

    appendQuickstartConsoleLog('✨ Todos os 4 contratos de governança foram sintetizados com sucesso! Carregando painel de revisão e governança...', 'done');

    // Pausa suave de 600ms para o dev ver a conclusão
    await new Promise(r => setTimeout(r, 600));
}

window.handleQuickstartLiveProgress = handleQuickstartLiveProgress;

async function executeGenerateDraftFlow(answers) {
    const modal = document.getElementById('quickstartModal');
    const modalCard = modal ? modal.querySelector('.quickstart-modal-card') : document.querySelector('.quickstart-modal-card');
    if (modalCard) modalCard.classList.add('draft-mode');

    const qPane = document.getElementById('qsGrillQuestionsPane');
    const dPane = document.getElementById('qsGrillDraftPane');
    const loadingEl = document.getElementById('qsGrillLoadingDraft');
    const wrapEl = document.getElementById('qsGrillDraftContentWrap');
    const btnCommit = document.getElementById('btnCommitGrill');
    const draftActions = document.querySelector('#qsGrillDraftPane .qs-form-actions');

    if (qPane) qPane.style.display = 'none';
    if (dPane) dPane.style.display = 'flex';
    if (loadingEl) loadingEl.style.display = 'flex';
    if (wrapEl) wrapEl.style.display = 'none';
    if (draftActions) draftActions.style.display = 'none';
    if (btnCommit) btnCommit.disabled = true;

    const headerBackBtn = document.getElementById('qsHeaderBackBtn');
    if (headerBackBtn) {
        headerBackBtn.style.display = 'inline-flex';
        headerBackBtn.textContent = '← Ajustar respostas';
    }
    const titleEl = document.getElementById('qsTitle');
    if (titleEl) {
        titleEl.textContent = '⚡ Síntese Neural de Governança';
    }
    const subtitleEl = document.getElementById('qsSubtitle');
    const originalSubtitle = subtitleEl ? subtitleEl.textContent : '';
    if (subtitleEl) {
        subtitleEl.textContent = 'O Arquiteto de IA está processando requisitos e consolidando os contratos vivos...';
    }

    // Inicia Cockpit interativo
    startQuickstartSynthesisCockpit(currentGrillProjectInfo, answers);

    try {
        const res = await fetch('/api/projects/quickstart/draft', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                ...currentGrillProjectInfo,
                answers
            })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            const err = new Error(data.error || 'Erro ao gerar contratos.');
            err.statusCode = res.status;
            err.quotaExceeded = data.quotaExceeded;
            err.isRateLimit = data.isRateLimit;
            err.authError = data.authError;
            err.retryAfter = data.retryAfter;
            err.providerName = data.providerName;
            throw err;
        }

        const rawContracts = data.contracts || {};
        currentGrillDraft = {
            projectMd: rawContracts.projectMd || rawContracts['PROJECT.md'] || rawContracts['project.md'] || rawContracts.project || '',
            architectureMd: rawContracts.architectureMd || rawContracts['ARCHITECTURE.md'] || rawContracts['architecture.md'] || rawContracts.architecture || '',
            currentStateMd: rawContracts.currentStateMd || rawContracts['CURRENT_STATE.md'] || rawContracts['current_state.md'] || rawContracts.currentState || '',
            adrMd: rawContracts.adrMd || rawContracts['ADR-0001'] || rawContracts['ADR-0001.md'] || rawContracts.adr || ''
        };

        // Finaliza Cockpit
        await completeQuickstartSynthesisCockpit(data);

        const badge = document.getElementById('qsGrillDraftModelBadge');
        if (badge) badge.textContent = `✨ ${data.provider ? data.provider.toUpperCase() : 'IA'} (${data.model || 'ativo'})`;

        if (titleEl) titleEl.textContent = '📄 Contratos Prontos para Revisão';
        if (subtitleEl) subtitleEl.textContent = originalSubtitle || 'Governança, decisões de arquitetura e memória persistente em menos de 3 minutos.';

        if (loadingEl) loadingEl.style.display = 'none';
        if (wrapEl) wrapEl.style.display = 'flex';
        if (draftActions) draftActions.style.display = 'flex';
        if (btnCommit) btnCommit.disabled = false;

        currentActiveContract = 'projectMd';
        currentQsContractMode = 'preview';
        const qsTextarea = document.getElementById('qsContractTextarea');
        if (qsTextarea) {
            qsTextarea.value = currentGrillDraft.projectMd || '';
        }
        selectContractTab('projectMd');
        switchQsContractMode('preview');
        applyQsContractZoom(currentQsContractZoom || 80);
    } catch (err) {
        if (qsSynthInterval) { clearInterval(qsSynthInterval); qsSynthInterval = null; }
        showAiErrorModal(err, { context: 'quickstart-draft' });
        backToGrillQuestions();
    } finally {
        if (qsSynthInterval) { clearInterval(qsSynthInterval); qsSynthInterval = null; }
        if (loadingEl && wrapEl && wrapEl.style.display === 'flex') {
            loadingEl.style.display = 'none';
        }
        const dPane = document.getElementById('qsGrillDraftPane');
        if (dPane && dPane.style.display !== 'none' && wrapEl && wrapEl.style.display === 'flex') {
            if (draftActions) draftActions.style.display = 'flex';
            if (btnCommit) btnCommit.disabled = false;
        }
    }
}

function openGrillValidationModal(issue) {
    currentGrillValidationIssue = issue;
    const modal = document.getElementById('qsGrillValidationModal');
    if (!modal) return;

    const qText = document.getElementById('qsValQuestionText');
    const aText = document.getElementById('qsValAnswerText');
    const rText = document.getElementById('qsValReasonText');
    const sText = document.getElementById('qsValSuggestionText');

    if (qText) qText.textContent = `[${issue.category || 'Decisão Técnica'}] ${issue.questionTitle || ''}`;
    if (aText) aText.textContent = `"${issue.invalidAnswer || ''}"`;
    if (rText) rText.textContent = issue.reason || 'A resposta informada não define uma estratégia técnica válida para o projeto.';
    if (sText) sText.textContent = issue.suggestion || 'Defina uma tecnologia, biblioteca ou abordagem arquitetural compatível.';

    modal.style.display = 'flex';
}

function closeGrillValidationModal(focusInput = false) {
    const modal = document.getElementById('qsGrillValidationModal');
    if (modal) modal.style.display = 'none';

    if (focusInput && currentGrillValidationIssue && currentGrillValidationIssue.questionId !== undefined) {
        const qid = currentGrillValidationIssue.questionId;
        setGrillAccordionActive(qid, true);
        setTimeout(() => {
            const cardEl = document.getElementById(`qsQCard_${qid}`);
            const inputEl = document.getElementById(`qsInput_${qid}`);
            if (cardEl) {
                cardEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
                cardEl.classList.add('qs-q-card-alert');
                setTimeout(() => cardEl.classList.remove('qs-q-card-alert'), 2400);
            }
            if (inputEl) {
                inputEl.focus();
                inputEl.select();
            }
        }, 80);
    }
}

function handleGrillValModalBackdrop(e) {
    if (e.target && e.target.id === 'qsGrillValidationModal') {
        triggerModalStaticFeedback(e.target);
    }
}

function applyGrillSuggestion() {
    if (!currentGrillValidationIssue || currentGrillValidationIssue.questionId === undefined) {
        closeGrillValidationModal();
        return;
    }
    const qid = currentGrillValidationIssue.questionId;
    const sug = currentGrillValidationIssue.suggestion || '';

    let cleanVal = sug;
    const quoteMatch = sug.match(/"([^"]+)"/);
    if (quoteMatch) {
        cleanVal = quoteMatch[1];
    } else if (sug.includes('ex:')) {
        cleanVal = sug.split('ex:')[1].trim().replace(/\.$/, '');
    } else if (sug.includes(':')) {
        cleanVal = sug.split(':')[1].trim().replace(/\.$/, '');
    }

    setGrillAccordionActive(qid, false);
    const inputEl = document.getElementById(`qsInput_${qid}`);
    if (inputEl) {
        inputEl.value = cleanVal;
        onGrillInputTyped(qid);
    }

    closeGrillValidationModal(false);
    showToast('✓ Sugestão recomendada aplicada à resposta!');

    setTimeout(() => {
        advanceGrillAccordion(qid);
    }, 250);
}

function selectContractTab(contractKey) {
    const textarea = document.getElementById('qsContractTextarea');
    if (currentQsContractMode === 'write' && textarea && currentActiveContract && currentGrillDraft) {
        currentGrillDraft[currentActiveContract] = textarea.value;
    }

    currentActiveContract = contractKey;
    document.querySelectorAll('.qs-contract-tab').forEach(t => {
        t.classList.toggle('active', t.getAttribute('data-contract') === contractKey);
    });

    const badge = document.getElementById('qsContractViewerBadge');
    const names = {
        projectMd: 'VISUALIZANDO PROJECT.md (Visão & Escopo)',
        architectureMd: 'VISUALIZANDO ARCHITECTURE.md (Padrões & Camadas)',
        currentStateMd: 'VISUALIZANDO CURRENT_STATE.md (Roadmap Ativo)',
        adrMd: 'VISUALIZANDO ADR-0001 (Decisão de Stack Inicial)'
    };
    if (badge) badge.textContent = names[contractKey] || 'CONTRATO DE GOVERNANÇA';

    if (textarea) {
        textarea.value = (currentGrillDraft && currentGrillDraft[contractKey]) || '';
    }
    updateQsContractPreviewContent();
}

async function submitGrillRefine() {
    const inputEl = document.getElementById('qsRefineInput');
    const btn = document.getElementById('btnGrillRefine');
    const textarea = document.getElementById('qsContractTextarea');
    const fb = inputEl ? inputEl.value.trim() : '';

    if (!fb) {
        alert('Por favor, digite o que você gostaria de melhorar nos contratos.');
        if (inputEl) inputEl.focus();
        return;
    }

    if (textarea && currentActiveContract && currentGrillDraft) {
        currentGrillDraft[currentActiveContract] = textarea.value;
    }

    const origText = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<span class="btn-spinner" style="display:inline-block"></span> Refinando...';

    try {
        const res = await fetch('/api/projects/quickstart/refine', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                ...currentGrillProjectInfo,
                contracts: currentGrillDraft,
                feedback: fb
            })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            const err = new Error(data.error || 'Erro ao refinar contratos.');
            err.statusCode = res.status;
            err.quotaExceeded = data.quotaExceeded;
            err.isRateLimit = data.isRateLimit;
            err.authError = data.authError;
            err.retryAfter = data.retryAfter;
            err.providerName = data.providerName;
            throw err;
        }

        if (data.status === 'needs_clarification') {
            openClarificationModal({ ...data, feedback: fb }, 'compact');
            return;
        }

        handleRefineSuccess(data, 'compact');
    } catch (err) {
        showAiErrorModal(err, { context: 'quickstart-refine' });
    } finally {
        btn.disabled = false;
        btn.innerHTML = origText;
    }
}

async function commitGrillProject() {
    const btn = document.getElementById('btnCommitGrill');
    const textarea = document.getElementById('qsContractTextarea');
    if (textarea && currentActiveContract) {
        currentGrillDraft[currentActiveContract] = textarea.value;
    }

    const origText = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<span class="btn-spinner" style="display:inline-block"></span> Criando no disco...';

    try {
        const res = await fetch('/api/projects/quickstart/commit', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                ...currentGrillProjectInfo,
                contracts: currentGrillDraft,
                activeEngine: (typeof getSelectedAiEngine === 'function') ? getSelectedAiEngine() : null
            })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Erro ao gravar projeto.');

        const dPane = document.getElementById('qsGrillDraftPane');
        if (dPane) dPane.style.display = 'none';

        renderQuickstartSuccess({
            name: data.name,
            path: data.path,
            mode: 'new',
            stack: currentGrillProjectInfo.stack
        });
    } catch (err) {
        alert('Erro ao gravar projeto no disco: ' + err.message);
        btn.disabled = false;
        btn.innerHTML = origText;
    }
}

async function submitQuickstartNew(e) {
    if (e && e.preventDefault) e.preventDefault();
    await triggerQuickstartChoice(quickstartSubMode || 'assisted');
}

async function submitQuickstartLink(e) {
    e.preventDefault();
    const btn = document.getElementById('btnSubmitLink');
    const nameInput = document.getElementById('qsLinkName');
    const pathInput = document.getElementById('qsLinkPath');

    const name = nameInput ? nameInput.value.trim() : '';
    const pathVal = pathInput ? pathInput.value.trim() : '';

    if (!name || !pathVal) {
        alert('Por favor, informe o nome e a pasta de origem.');
        return;
    }

    if (!isLocalEnvironment()) {
        showOnlineDemoNotice('vincular repositórios locais do seu computador');
        return;
    }

    const originalText = btn.innerHTML;
    btn.disabled = true;
    btn.innerHTML = '<span class="status-dot snapshot" style="margin-right:6px"></span> Vinculando repositório...';

    try {
        const res = await fetch('/api/projects/link', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, targetPath: pathVal })
        });
        const data = await res.json();

        if (!res.ok) {
            alert(data.error || 'Erro ao vincular repositório.');
            btn.disabled = false;
            btn.innerHTML = originalText;
            return;
        }

        renderQuickstartSuccess({
            name: data.name,
            path: data.path,
            mode: 'link'
        });
    } catch (err) {
        alert('Erro ao conectar com servidor local: ' + err.message);
        btn.disabled = false;
        btn.innerHTML = originalText;
    }
}

function renderQuickstartSuccess(info) {
    resetQuickstartGrillPanes();
    goToQuickstartStep(3);

    const titleEl = document.getElementById('qsSuccessTitle');
    const msgEl = document.getElementById('qsSuccessMsg');
    const artifactsEl = document.getElementById('qsSuccessArtifacts');
    const openDocBtn = document.getElementById('btnOpenProjectDoc');

    if (titleEl) titleEl.textContent = `Projeto '${info.name}' Conectado!`;
    if (msgEl) {
        msgEl.innerHTML = info.mode === 'new'
            ? `A estrutura completa do projeto foi inicializada em <code>projects/${info.name}</code> com governança, stack <strong>${info.stack || 'Livre'}</strong> e memória de sessões.`
            : `O repositório foi vinculado via junção nativa em <code>projects/${info.name}</code> sem mover seus arquivos de lugar. O Segundo Cérebro agora governa este projeto em tempo real.`;
    }

    if (artifactsEl) {
        const activeEngineKey = (typeof getSelectedAiEngine === 'function') ? getSelectedAiEngine() : 'copilot';
        const activeEngine = (typeof AI_ENGINES !== 'undefined' && AI_ENGINES[activeEngineKey]) ? AI_ENGINES[activeEngineKey] : { icon: '🐙', label: 'GitHub Copilot', bridgeFile: '.github/copilot-instructions.md' };
        const bridgeDisplayFile = (activeEngine.bridgeFile && activeEngine.bridgeFile !== 'UNIVERSAL') ? activeEngine.bridgeFile : 'AGENTS.md';

        artifactsEl.innerHTML = `
            <div class="qs-artifact-item">
                <span class="qs-artifact-icon">📄</span>
                <span><code>projects/${info.name}/PROJECT.md</code></span>
                <span class="qs-artifact-tag">Visão Geral & Contratos</span>
            </div>
            <div class="qs-artifact-item">
                <span class="qs-artifact-icon">💾</span>
                <span><code>projects/${info.name}/CURRENT_STATE.md</code></span>
                <span class="qs-artifact-tag">Estado Atual</span>
            </div>
            <div class="qs-artifact-item">
                <span class="qs-artifact-icon">${activeEngine.icon || '⚡'}</span>
                <span><code>projects/${info.name}/${bridgeDisplayFile}</code></span>
                <span class="qs-artifact-tag">Ponte de IA (${activeEngine.label || 'Ativa'})</span>
            </div>
            ${info.mode === 'new' ? `
            <div class="qs-artifact-item">
                <span class="qs-artifact-icon">🏗️</span>
                <span><code>projects/${info.name}/ARCHITECTURE.md</code></span>
                <span class="qs-artifact-tag">Arquitetura</span>
            </div>
            <div class="qs-artifact-item">
                <span class="qs-artifact-icon">⚖️</span>
                <span><code>projects/${info.name}/DECISIONS/</code></span>
                <span class="qs-artifact-tag">Decisões Técnicas</span>
            </div>
            <div class="qs-artifact-item">
                <span class="qs-artifact-icon">🧮</span>
                <span><code>projects/${info.name}/MEMORY/sessions/</code></span>
                <span class="qs-artifact-tag">Memória de Sessões</span>
            </div>
            ` : ''}
        `;
    }

    if (openDocBtn) {
        openDocBtn.onclick = () => {
            closeQuickstartWizard();
            navigateTo(info.path);
        };
    }

    // Atualiza imediatamente a interface e o visualizador
    if (window.VAULT) {
        window.VAULT.refresh().then(() => {
            refreshApp();
        });
    }

    // Dispara convite gentil e discreto de Star no momento de sucesso
    if (typeof checkAndTriggerStarToast === 'function') {
        checkAndTriggerStarToast(1500);
    }
}

// ═══════════════════════════════════════════════════
// PROJECT DEDICATED WORKSPACE (PROJECT HUB) CONTROLLER
// ═══════════════════════════════════════════════════
let currentProject = null;
let currentProjectData = null;
let currentProjectTab = 'overview';
let projectGraph = null;

async function openProjectWorkspace(projectName, defaultTab = 'overview') {
    currentProject = projectName;
    currentView = 'project-workspace';

    // Ajusta visibilidade das telas
    document.getElementById('dashboardOverlay')?.classList.remove('active');
    document.getElementById('graphView')?.classList.remove('active');
    document.getElementById('docView')?.classList.remove('active');
    document.getElementById('solutionDocsView')?.classList.remove('active');
    document.getElementById('usageView')?.classList.remove('active');
    document.getElementById('viewToggle')?.classList.remove('active');

    const pwView = document.getElementById('projectWorkspaceView');
    if (pwView) {
        pwView.classList.add('active');
        pwView.scrollTop = 0;
    }

    // Preenche placeholders iniciais
    const titleEl = document.getElementById('pwTitle');
    const pathEl = document.getElementById('pwRealPath');
    const badgeType = document.getElementById('pwTypeBadge');
    const badgeStack = document.getElementById('pwStackBadge');
    const badgeStatus = document.getElementById('pwStatusBadge');

    if (titleEl) titleEl.textContent = projectName;
    if (pathEl) pathEl.textContent = 'Carregando detalhes do projeto...';
    if (badgeType) badgeType.textContent = 'Carregando...';

    updateBreadcrumbs([
        { label: '🧠 Visão Geral', path: 'dashboard' },
        { label: `🚀 ${projectName}`, path: `workspace:${projectName}` }
    ]);

    // Busca detalhes completos no backend
    try {
        const savedBridgePrefix = getProjectBridgePrefix(projectName);
        const detailsQuery = savedBridgePrefix ? `?bridgePrefix=${encodeURIComponent(savedBridgePrefix)}` : '';
        const res = await fetch(`/api/projects/${encodeURIComponent(projectName)}/details${detailsQuery}`);
        if (!res.ok) throw new Error('Não foi possível obter dados do projeto.');
        currentProjectData = await res.json();

        if (titleEl) titleEl.textContent = currentProjectData.name;
        if (pathEl) pathEl.textContent = currentProjectData.realPath || 'Caminho local';
        if (badgeType) {
            badgeType.textContent = currentProjectData.isJunction ? 'Brownfield 🔗 (Vínculo Externo)' : 'Greenfield 🚀 (Nativo)';
        }
        if (badgeStack) badgeStack.textContent = currentProjectData.stack || 'Livre';
        if (badgeStatus) badgeStatus.textContent = currentProjectData.status || 'Ativo';

        updateIdeMainButtonUI();

        const openDocBtn = document.getElementById('btnPwOpenDoc');
        if (openDocBtn) {
            openDocBtn.onclick = () => navigateTo(`projects/${projectName}/PROJECT.md`);
        }

        // Atualiza contador de pesquisas no badge da aba
        fetch(`/api/projects/${encodeURIComponent(projectName)}/research`)
            .then(r => r.json())
            .then(data => {
                const badge = document.getElementById('pwResearchTabBadge');
                if (badge && data && data.researches) {
                    badge.textContent = data.researches.length;
                    badge.style.display = data.researches.length > 0 ? 'inline-block' : 'none';
                }
            })
            .catch(() => { });

        switchProjectTab(defaultTab);

    } catch (err) {
        // Modo offline (index.html aberto via file:// ou servidor indisponível):
        // monta os dados mínimos do projeto a partir do snapshot embutido, para o grafo funcionar.
        try {
            const snap = ((window.VAULT && window.VAULT.data && window.VAULT.data.files) || [])
                .filter(f => f.path && f.path.startsWith(`projects/${projectName}/`));
            if (snap.length) {
                console.warn('Backend indisponível — usando snapshot embutido do projeto:', projectName);
                currentProjectData = {
                    name: projectName, realPath: 'Modo offline (snapshot embutido)', isJunction: false,
                    stack: 'Livre', status: 'Offline', decisions: [], sessions: [], sessionsCount: 0,
                    governanceFiles: [], missingContracts: [], memorySizeKb: 0, decisionsCount: 0,
                    archivedCount: 0, totalProjectFiles: snap.length, projectMd: null, currentStateMd: null
                };
                if (titleEl) titleEl.textContent = projectName;
                if (pathEl) pathEl.textContent = currentProjectData.realPath;
                if (badgeType) badgeType.textContent = 'Greenfield 🚀 (Offline)';
                if (badgeStack) badgeStack.textContent = 'Livre';
                if (badgeStatus) badgeStatus.textContent = 'Offline';
                const openDocBtn = document.getElementById('btnPwOpenDoc');
                if (openDocBtn) openDocBtn.onclick = () => navigateTo(`projects/${projectName}/PROJECT.md`);
                switchProjectTab(defaultTab);
                return;
            }
        } catch (offlineErr) {
            console.error('Falha no modo offline do projeto:', offlineErr);
        }
        console.error('Erro ao carregar projeto:', err);
        if (pathEl) pathEl.textContent = 'Erro ao conectar ao projeto.';
        const overviewEl = document.getElementById('pwOverviewContent');
        if (overviewEl) {
            overviewEl.innerHTML = `
                <div class="pw-card" style="border-color: var(--danger);">
                    <h3 style="color:var(--danger)">Erro ao carregar detalhes do projeto</h3>
                    <p>${err.message}</p>
                    <button class="btn btn-secondary" onclick="showDashboard()">Voltar ao Dashboard</button>
                </div>
            `;
        }
    }
}

function switchProjectTab(tabId) {
    currentProjectTab = tabId;

    // Atualiza botões das abas
    document.querySelectorAll('#pwTabs .pw-tab').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.tab === tabId);
    });

    // Atualiza painéis
    document.querySelectorAll('.pw-tab-pane').forEach(pane => {
        pane.classList.remove('active');
    });

    const targetPaneMap = {
        'overview': 'pwPaneOverview',
        'research': 'pwPaneResearch',
        'memory': 'pwPaneMemory',
        'graph': 'pwPaneGraph',
        'backup': 'pwPaneBackup',
        'settings': 'pwPaneSettings'
    };

    const targetId = targetPaneMap[tabId];
    if (targetId) {
        document.getElementById(targetId)?.classList.add('active');
    }

    const tabLabels = {
        'overview': 'Visão Geral',
        'research': '🔬 Research Lab',
        'memory': 'Memória & Saúde',
        'graph': 'Grafo Neural',
        'backup': 'Backup & Exportação',
        'settings': 'Gerenciar & Desvincular'
    };

    updateBreadcrumbs([
        { label: '🧠 Visão Geral', path: 'dashboard' },
        { label: `🚀 ${currentProject}`, path: `workspace:${currentProject}` },
        { label: tabLabels[tabId] || 'Aba', path: `workspace:${currentProject}:${tabId}` }
    ]);

    if (!currentProjectData) return;

    if (tabId === 'overview') renderProjectOverviewTab();
    if (tabId === 'research') renderProjectResearchTab();
    if (tabId === 'memory') renderProjectMemoryTab();
    if (tabId === 'graph') renderProjectGraphTab();
    if (tabId === 'backup') renderProjectBackupTab();
    if (tabId === 'settings') renderProjectSettingsTab();
}


let isOverviewEditing = false;

function toggleOverviewQuickEdit(enable) {
    isOverviewEditing = enable;
    renderProjectOverviewTab();
}

function onPwQuickEditStackChange(val) {
    const wrap = document.getElementById('pwEditStackCustomWrap');
    const input = document.getElementById('pwEditStackCustom');
    if (wrap) {
        wrap.style.display = val === 'custom' ? 'block' : 'none';
        if (val === 'custom' && input) input.focus();
    }
}
window.onPwQuickEditStackChange = onPwQuickEditStackChange;

function buildPwStackSelectHtml(currentStack) {
    const raw = (currentStack && !META_PLACEHOLDER_RE.test(currentStack)) ? String(currentStack).trim() : 'Node.js / TypeScript';
    const groups = [
        {
            label: '🌐 Web & Fullstack',
            options: [
                { value: 'Node.js / TypeScript', text: 'Node.js / TypeScript (Padrão)' },
                { value: 'React / Next.js', text: 'React / Next.js (App Router)' },
                { value: 'Vue / Nuxt', text: 'Vue / Nuxt' }
            ]
        },
        {
            label: '⚡ Backend & APIs',
            options: [
                { value: 'Python', text: 'Python (FastAPI / Django / Flask)' },
                { value: 'C# / .NET', text: 'C# / .NET (C# 12 / .NET 9)' },
                { value: 'Java / Spring Boot', text: 'Java / Spring Boot' },
                { value: 'Go', text: 'Go (Golang)' },
                { value: 'Rust', text: 'Rust (Actix / Axum)' },
                { value: 'PHP / Laravel', text: 'PHP / Laravel' },
                { value: 'Ruby on Rails', text: 'Ruby on Rails' },
                { value: 'Elixir / Phoenix', text: 'Elixir / Phoenix' }
            ]
        },
        {
            label: '📱 Mobile & Multiplataforma',
            options: [
                { value: 'React Native / Expo', text: 'React Native / Expo' },
                { value: 'Flutter / Dart', text: 'Flutter / Dart' },
                { value: '.NET MAUI', text: '.NET MAUI (Microsoft / C#)' },
                { value: 'Kotlin (Android / KMP)', text: 'Kotlin (Android / KMP)' }
            ]
        }
    ];
    const allValues = groups.flatMap(g => g.options.map(o => o.value));
    const matchedPreset = allValues.find(v => v.toLowerCase() === raw.toLowerCase());
    const isCustom = Boolean(raw && !matchedPreset);
    const selectedVal = matchedPreset || (isCustom ? 'custom' : 'Node.js / TypeScript');

    const groupsHtml = groups.map(g => `
        <optgroup label="${escapeHtml(g.label)}">
            ${g.options.map(o => `<option value="${escapeHtml(o.value)}" ${o.value === selectedVal ? 'selected' : ''}>${escapeHtml(o.text)}</option>`).join('')}
        </optgroup>
    `).join('');

    return `
        <select id="pwEditStack" class="pw-form-select" onchange="onPwQuickEditStackChange(this.value)">
            ${groupsHtml}
            <optgroup label="✏️ Personalizada">
                <option value="custom" ${selectedVal === 'custom' ? 'selected' : ''}>✏️ Outra / Stack Personalizada...</option>
            </optgroup>
        </select>
        <div id="pwEditStackCustomWrap" style="display: ${isCustom ? 'block' : 'none'}; margin-top: 8px;">
            <input type="text" id="pwEditStackCustom" class="pw-form-input" placeholder="Digite a stack personalizada (ex: C# / .NET 8, Fastify + TypeScript + PostgreSQL...)" value="${isCustom ? escapeHtml(raw) : ''}">
        </div>
    `;
}

async function saveOverviewQuickEdit() {
    if (!currentProjectData) return;
    const vision = (document.getElementById('pwEditVision')?.value || '').trim();
    const stackSelectVal = (document.getElementById('pwEditStack')?.value || '').trim();
    const stackCustomVal = (document.getElementById('pwEditStackCustom')?.value || '').trim();
    const stack = (stackSelectVal === 'custom' ? stackCustomVal : stackSelectVal).trim();
    const status = (document.getElementById('pwEditStatus')?.value || '').trim();

    let projectMd = currentProjectData.projectMd || `# ${currentProjectData.name}\n\n`;

    // Atualiza ou insere Visão Geral preservando tags legítimas (<strong>, <code>, etc.) do original
    const origOverview = extractProjectOverview(projectMd);
    const restoredVision = rmRestoreInlineTags(vision, origOverview);
    if (vision && vision !== rmStripFormattingForInput(origOverview)) {
        if (/##\s+(?:\d+\.\s*)?Vis[ãa]o Geral[^\r\n]*/i.test(projectMd)) {
            projectMd = projectMd.replace(/(##\s+(?:\d+\.\s*)?Vis[ãa]o Geral[^\r\n]*\r?\n+)([^#]+)/i, `$1${restoredVision}\n\n`);
        } else {
            projectMd = projectMd.replace(/(#[^\n\r]+)/, `$1\n\n## Visão Geral\n${restoredVision}\n`);
        }
    }

    // Garante seção Informações Gerais se Stack ou Status forem definidos e não houver marcador no PROJECT.md
    if ((stack || status) && !/-\s+\*\*(?:Stack|Status)/i.test(projectMd) && !/##\s+Informações Gerais/i.test(projectMd)) {
        const infoBlock = `\n\n## Informações Gerais${stack ? `\n- **Stack Tecnológica**: ${stack}` : ''}${status ? `\n- **Status**: ${status}` : ''}\n`;
        projectMd = projectMd.replace(/(#[^\n\r]+)/, `$1${infoBlock}`);
    } else {
        if (stack) {
            if (/-\s+\*\*Stack[^*]*\*\*:[^\n\r]*/i.test(projectMd)) {
                projectMd = projectMd.replace(/-\s+\*\*Stack[^*]*\*\*:[^\n\r]*/i, `- **Stack Tecnológica**: ${stack}`);
            } else if (/##\s+Informações Gerais/i.test(projectMd)) {
                projectMd = projectMd.replace(/(##\s+Informações Gerais[^\n\r]*)/i, `$1\n- **Stack Tecnológica**: ${stack}`);
            }
        }
        if (status) {
            if (/-\s+\*\*Status\*\*:[^\n\r]*/i.test(projectMd)) {
                projectMd = projectMd.replace(/-\s+\*\*Status\*\*:[^\n\r]*/i, `- **Status**: ${status}`);
            } else if (/##\s+Informações Gerais/i.test(projectMd)) {
                projectMd = projectMd.replace(/(##\s+Informações Gerais[^\n\r]*)/i, `$1\n- **Status**: ${status}`);
            }
        }
    }

    // Sincroniza Status no CURRENT_STATE.md
    let currentStateMd = currentProjectData.currentStateMd || '';
    if (currentStateMd && status) {
        if (/##\s+Status:\s*[^\n\r]*/i.test(currentStateMd)) {
            currentStateMd = currentStateMd.replace(/##\s+Status:\s*[^\n\r]*/i, `## Status: ${status}`);
        } else {
            currentStateMd = currentStateMd.replace(/(#[^\n\r]+)/, `$1\n\n## Status: ${status}\n`);
        }
    }

    try {
        const resProject = await fetch('/api/file/save', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                path: `projects/${currentProjectData.name}/PROJECT.md`,
                content: projectMd
            })
        });
        if (!resProject.ok) throw new Error('Falha ao salvar PROJECT.md no disco.');

        if (currentStateMd && status) {
            const resState = await fetch('/api/file/save', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    path: `projects/${currentProjectData.name}/CURRENT_STATE.md`,
                    content: currentStateMd
                })
            });
            if (!resState.ok) throw new Error('Falha ao sincronizar CURRENT_STATE.md no disco.');
            currentProjectData.currentStateMd = currentStateMd;
        }

        currentProjectData.projectMd = projectMd;
        if (stack) currentProjectData.stack = stack;
        if (status) currentProjectData.status = status;

        if (window.VAULT && window.VAULT.data && window.VAULT.data.files) {
            const pFile = window.VAULT.data.files.find(f => f.path === `projects/${currentProjectData.name}/PROJECT.md`);
            if (pFile) pFile.content = projectMd;
            const sFile = window.VAULT.data.files.find(f => f.path === `projects/${currentProjectData.name}/CURRENT_STATE.md`);
            if (sFile && currentStateMd) sFile.content = currentStateMd;
        }
        renderDashboardProjects();

        const badgeStack = document.getElementById('pwStackBadge');
        if (badgeStack && stack) badgeStack.textContent = stack;
        const badgeStatus = document.getElementById('pwStatusBadge');
        if (badgeStatus && status) badgeStatus.textContent = status;

        isOverviewEditing = false;
        renderProjectOverviewTab();
        showSecondBrainToast('✨ Visão Geral e Status atualizados com sucesso no disco!');
    } catch (err) {
        alert('Erro ao salvar: ' + err.message);
    }
}

// Helpers para Estado Atual, Roadmap & Extração Inteligente de Metadados
// ─────────────────────────────────────────────────────────────────────────────
// Parser inteligente e NÃO destrutivo do CURRENT_STATE.md e PROJECT.md.
// Reconhece o roadmap e metadados independentemente de como foram escritos:
//   • Checkboxes em qualquer indentação: "- [x]" = concluído, "- [ ]" = pendente.
//   • Marcadores com emoji: "✅ / ✔️ / ☑️" = concluído, "☐ / 🔲 / ⏳" = pendente.
//   • Seções por sinônimos (qualquer nível de título, linha em negrito ou texto):
//       concluído → "O que já foi definido", "O que já foi Formalizado e Especificado",
//                   "Concluído", "Entregue", "Feito", "Done", "Completed"...
//       pendente  → "Próximos Passos", "Roadmap", "Marco", "Fase", "Sprint", "Backlog",
//                   "Pendências", "To-do", "Em andamento", "Next steps", "Milestones"...
//   • Subtítulos ou bullets de marco (ex.: "Marco 1 – Fundamentos") agrupam as tarefas.
//   • Sub-bullets descritivos (ex.: rotas GET/POST abaixo de uma tarefa) e blocos de código
//     são preservados no bloco do item pai sem virar tarefas duplicadas.
// Todas as edições alteram APENAS as linhas afetadas, preservando o restante do documento.
// ─────────────────────────────────────────────────────────────────────────────
const RM_DONE_RE = /(j[áa]\s+(foi\s+|foram\s+)?(definid|feit|conclu|entreg|implement|formalizad|especificad|estabelecid|aprovad|fechad|decidid|arquitetad|modelad|consolidad)|o\s+que\s+(j[áa]\s+)?(temos|existe|fizemos|foi\s+feito)|conclu[íi]d|finalizad|entregue|realizad|formalizad|especificad|estabelecid|consolidad|\bfeito|\bdone\b|completed|finished|achievements|implementad[oa]s|delivered)/i;
const RM_NEXT_RE = /(pr[óo]xim|pendent|pend[êe]ncia|backlog|roadmap|cronograma|to-?do|tarefa|next\s*steps?|em\s+andamento|in\s+progress|a\s+fazer|planejad|planejamento|\bmarco|milestone|sprint|\bfase\b|\betapa|plano\s+de\s+(a[çc][ãa]o|implementa|entrega|trabalho)|objetivos?\s+imediat|upcoming|planned|action\s+items?|entregas?\s+previst)/i;
const RM_IGNORE_RE = /(^status\b|requisito|n[ãa]o[- ]funciona|\bsla\b|acordo\s+de\s+n[íi]vel|pol[íi]tica\s+de|diretriz|risco|bloqueio|impedimento|observa[çc]|refer[êe]ncia|restri[çc]|premissa)/i;
const RM_MILESTONE_LINE_RE = /^(?:marco|milestone|fase|phase|sprint|etapa)\s+\d+\b/i;
const RM_ITEM_RE = /^(\s*)(?:([-*+]|\d+[.)])\s+(?:\[([ xX~\-])\]\s+|([✅✔☑️☐🔲⏳])\s+)?|\[([ xX~\-])\]\s+|([☐🔲])\s+)(.*\S)\s*$/;

function rmCleanText(t) {
    return String(t || '')
        .replace(/<\s*br\s*\/?\s*>/gi, ' ')
        .replace(/<\/?(?:strong|b|em|i|code|span|mark|u)\b[^>]*>/gi, '')
        .replace(/\*\*(.+?)\*\*/g, '$1')
        .replace(/__(.+?)__/g, '$1')
        .replace(/~~(.+?)~~/g, '$1')
        .trim();
}

function rmClassifyHeading(title) {
    const t = rmCleanText(title).replace(/^[#|>\s]+|[#`]+$/g, '').trim();
    if (/^status\b/i.test(t)) return 'ignore';
    if (RM_DONE_RE.test(t)) return 'done';
    if (RM_NEXT_RE.test(t)) return 'next';
    if (RM_IGNORE_RE.test(t)) return 'ignore';
    return null;
}

function rmIndent(ws) {
    return String(ws || '').replace(/\t/g, '    ').length;
}

function rmMatchLine(line) {
    const m = line.match(RM_ITEM_RE);
    if (!m) return null;
    const indent = rmIndent(m[1]);
    const marker = m[2] || '-';
    const boxChar = m[3] !== undefined ? m[3] : m[5];
    const emojiChar = m[4] || m[6];
    const hasBox = boxChar !== undefined || emojiChar !== undefined;
    let boxDone = false;
    if (boxChar !== undefined) boxDone = /[xX]/.test(boxChar);
    else if (emojiChar) boxDone = /[✅✔☑️]/.test(emojiChar);
    return {
        indent,
        marker,
        hasExplicitBox: boxChar !== undefined,
        hasEmojiBox: Boolean(emojiChar),
        hasBox,
        boxDone,
        rawText: m[7],
        text: rmCleanText(m[7])
    };
}

function rmParseModel(md) {
    const raw = md || '';
    const eol = raw.includes('\r\n') ? '\r\n' : '\n';
    const lines = raw.split(/\r?\n/);
    const items = [];
    const stack = []; // { level, cls, title }
    let inFence = false;
    let baseListIndent = null;

    const ctx = () => {
        for (let i = stack.length - 1; i >= 0; i--) {
            if (stack[i].cls) return stack[i].cls;
        }
        return null;
    };
    const group = () => (stack.length ? stack[stack.length - 1].title : '');

    const pushHeading = (level, rawTitle) => {
        const title = rmCleanText(rawTitle).replace(/:$/, '').trim();
        while (stack.length && stack[stack.length - 1].level >= level) stack.pop();
        stack.push({ level, cls: rmClassifyHeading(title), title });
        baseListIndent = null;
    };

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (/^\s*(```|~~~)/.test(line)) { inFence = !inFence; continue; }
        if (inFence) continue;

        // 1. Títulos Markdown (# .. ######), estilo "| Título", linha em negrito ou linha de Marco
        const h = line.match(/^(#{1,6})\s+(.+?)\s*#*\s*$/) || line.match(/^(\|)\s*(\d+\.\s+.+?|\S.+?)\s*$/);
        const b = !h && line.match(/^\s*\*\*([^*].*?)\*\*\s*:?\s*$/);
        const plainHeader = !h && !b && !RM_ITEM_RE.test(line) && (
            line.match(/^\s*((?:marco|milestone|fase|phase|sprint|etapa)\s+\d+[^\r\n]*?)\s*:?\s*$/i) ||
            (line.match(/^\s*([A-ZÁÉÍÓÚÂÊÔÃÕÇ][^\r\n:]{2,60}):\s*$/) && (RM_DONE_RE.test(line) || RM_NEXT_RE.test(line)))
        );
        if (h && !/^\|.*\|/.test(line.trim())) {
            pushHeading(h[1] === '|' ? 2 : h[1].length, h[2]);
            continue;
        }
        if (b) {
            pushHeading(7, b[1]);
            continue;
        }
        if (plainHeader) {
            pushHeading(7, plainHeader[1]);
            continue;
        }

        const parsed = rmMatchLine(line);
        if (!parsed) continue;

        const context = ctx();
        // Se é um bullet sem checkbox que representa um cabeçalho de Marco/Fase (ou pai de checkboxes indentados)
        if (!parsed.hasBox) {
            const nextNonEmpty = lines.slice(i + 1).find(x => x.trim());
            const nextParsed = nextNonEmpty ? rmMatchLine(nextNonEmpty) : null;
            const hasCheckboxChildren = nextParsed && nextParsed.hasBox && nextParsed.indent > parsed.indent;
            if (RM_MILESTONE_LINE_RE.test(parsed.text) || hasCheckboxChildren) {
                pushHeading(8, parsed.text);
                continue;
            }
        }

        if (!parsed.hasBox && (context === 'ignore' || (context !== 'done' && context !== 'next'))) {
            continue;
        }

        // Controle de indentação para listas sem checkbox (ignora sub-bullets aninhados)
        if (!parsed.hasBox) {
            if (baseListIndent === null || parsed.indent < baseListIndent) {
                baseListIndent = parsed.indent;
            } else if (parsed.indent > baseListIndent + 1) {
                continue;
            }
        }

        const done = parsed.hasBox ? parsed.boxDone : context === 'done';

        // Bloco do item: absorve apenas sub-linhas mais indentadas que NÃO sejam outra tarefa com checkbox
        let end = i;
        for (let j = i + 1; j < lines.length; j++) {
            const l = lines[j];
            if (!l.trim()) {
                const nxtIdx = lines.slice(j + 1).findIndex(x => x.trim());
                if (nxtIdx >= 0) {
                    const nxtLine = lines[j + 1 + nxtIdx];
                    const nxtIndent = rmIndent((nxtLine.match(/^\s*/) || [''])[0]);
                    const nxtMatch = rmMatchLine(nxtLine);
                    if (nxtIndent > parsed.indent && !(nxtMatch && nxtMatch.hasBox)) continue;
                }
                break;
            }
            const subIndent = rmIndent((l.match(/^\s*/) || [''])[0]);
            const subMatch = rmMatchLine(l);
            if (subIndent > parsed.indent && !(subMatch && subMatch.hasBox)) {
                end = j;
                continue;
            }
            break;
        }

        items.push({
            line: i,
            end,
            indent: parsed.indent,
            marker: parsed.marker,
            hasBox: parsed.hasBox,
            hasExplicitBox: parsed.hasExplicitBox,
            hasEmojiBox: parsed.hasEmojiBox,
            done,
            text: parsed.text,
            group: group(),
            context
        });
        i = end;
    }

    const status = extractProjectStatus('', raw) || '🟢 Ativo / Em Desenvolvimento';
    return { raw, eol, lines, items, status };
}

function parseCurrentStateSections(md) {
    const model = rmParseModel(md);
    const definedMeta = model.items.filter(it => it.done);
    const nextMeta = model.items.filter(it => !it.done);
    return {
        status: model.status,
        definedItems: definedMeta.map(it => it.text),
        nextSteps: nextMeta.map(it => it.text),
        definedMeta,
        nextMeta
    };
}

// Renderização segura: reconhece tags legítimas (<strong>, <b>, <em>, <i>, <code>, <br>) e Markdown inline,
// escapando qualquer outra tag HTML para proteção contra XSS.
function rmRenderText(text, opts = {}) {
    let s = String(text || '');
    s = s
        .replace(/<\s*(?:strong|b)\b[^>]*>([\s\S]*?)<\s*\/\s*(?:strong|b)\s*>/gi, '\u0001B_OPEN\u0002$1\u0001B_CLOSE\u0002')
        .replace(/<\s*(?:em|i)\b[^>]*>([\s\S]*?)<\s*\/\s*(?:em|i)\s*>/gi, '\u0001I_OPEN\u0002$1\u0001I_CLOSE\u0002')
        .replace(/<\s*code\b[^>]*>([\s\S]*?)<\s*\/\s*code\s*>/gi, '\u0001C_OPEN\u0002$1\u0001C_CLOSE\u0002')
        .replace(/<\s*br\s*\/?\s*>/gi, '\u0001BR\u0002');
    s = s
        .replace(/\*\*(.+?)\*\*/g, '\u0001B_OPEN\u0002$1\u0001B_CLOSE\u0002')
        .replace(/__(.+?)__/g, '\u0001B_OPEN\u0002$1\u0001B_CLOSE\u0002')
        .replace(/`([^`]+)`/g, '\u0001C_OPEN\u0002$1\u0001C_CLOSE\u0002')
        .replace(/(^|[\s(])\*([^*]+?)\*(?=[\s).,;:!?]|$)/g, '$1\u0001I_OPEN\u0002$2\u0001I_CLOSE\u0002');
    const esc = (typeof escapeHtml === 'function')
        ? escapeHtml(s)
        : s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const boldAttr = opts.pillHighlight ? ' class="pw-vision-highlight"' : '';
    return esc
        .replace(/\u0001B_OPEN\u0002([\s\S]*?)\u0001B_CLOSE\u0002/g, `<strong${boldAttr}>$1</strong>`)
        .replace(/\u0001I_OPEN\u0002([\s\S]*?)\u0001I_CLOSE\u0002/g, '<em>$1</em>')
        .replace(/\u0001C_OPEN\u0002([\s\S]*?)\u0001C_CLOSE\u0002/g, '<code class="pw-inline-code">$1</code>')
        .replace(/\u0001BR\u0002/g, '<br>');
}

function rmRenderVisionHtml(text) {
    const raw = String(text || '').trim();
    if (!raw) return 'Projeto conectado e governado pelo AI Second Brain.';
    const splitRe = /^([\s\S]+?\.)\s+((?:O\s+(?:produto|projeto|sistema|m[óo]dulo|servi[çc]o|aplicativo|backend)\s+)?(?:ser[áa]\s+|foi\s+|é\s+)?(?:desenvolvid[oa]|implementad[oa]|constru[íi]d[oa]|arquitetad[oa]|basead[oa])\b[\s\S]+)$/i;
    const m = raw.match(splitRe);
    if (m) {
        const leadHtml = rmRenderText(m[1].trim(), { pillHighlight: true });
        const techHtml = rmRenderText(m[2].trim(), { pillHighlight: true });
        return `<div class="pw-vision-lead">${leadHtml}</div><div class="pw-vision-tech"><span class="pw-vision-tech-icon">⚙️</span><span>${techHtml}</span></div>`;
    }
    return `<div class="pw-vision-lead">${rmRenderText(raw, { pillHighlight: true })}</div>`;
}

// Remove tags HTML e marcadores Markdown apenas para exibição limpa dentro de <input>/<textarea>
function rmStripFormattingForInput(text) {
    return String(text || '')
        .replace(/<\s*br\s*\/?\s*>/gi, '\n')
        .replace(/<\/?(?:strong|b|em|i|code|span|mark|u)\b[^>]*>/gi, '')
        .replace(/\*\*(.+?)\*\*/g, '$1')
        .replace(/__(.+?)__/g, '$1')
        .replace(/`([^`]+)`/g, '$1')
        .trim();
}

// Reaplica tags inline originais (<strong/b/em/i/code>) nos termos que permaneceram no texto após edição rápida
function rmRestoreInlineTags(editedPlain, originalRaw) {
    let res = String(editedPlain || '');
    const orig = String(originalRaw || '');
    if (!res || !orig) return res;
    const tagRe = /<(strong|b|em|i|code)\b[^>]*>([^<]+)<\/\1>/gi;
    const seen = new Set();
    let m;
    while ((m = tagRe.exec(orig)) !== null) {
        const tag = m[1];
        const term = m[2].trim();
        if (!term || seen.has(term)) continue;
        seen.add(term);
        const escTerm = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        res = res.replace(new RegExp(`(?<!<[^>]*)${escTerm}`, 'g'), `<${tag}>${term}</${tag}>`);
    }
    return res;
}

function rmRenderGroupLabel(meta, idx) {
    const cur = meta && meta[idx] && meta[idx].group;
    const prev = idx > 0 && meta ? meta[idx - 1].group : null;
    if (!cur || cur === prev || /estado atual/i.test(cur)) return '';
    return `<div style="font-size:10px; font-weight:700; text-transform:uppercase; letter-spacing:0.05em; color:var(--text-tertiary); margin:10px 0 4px;">${rmRenderText(cur)}</div>`;
}

// ── Extração Universal de Metadados (PROJECT.md / ARCHITECTURE.md / CURRENT_STATE.md) ──
const META_PLACEHOLDER_RE = /^(n[ãa]o\s+(especificad[oa]|definid[oa]|informad[oa])|a\s+definir|tbd|livre|none|null|-|\?+)$/i;

function cleanMetaValue(val) {
    return String(val || '')
        .replace(/<\/?(?:strong|b|em|i|code|span|mark|u)\b[^>]*>/gi, '')
        .replace(/\*\*(.+?)\*\*/g, '$1')
        .replace(/__(.+?)__/g, '$1')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/^[\s\-–—:|]+|[\s\-–—:|]+$/g, '')
        .trim();
}

function isValidMetaValue(val) {
    const v = cleanMetaValue(val);
    return Boolean(v && v.length <= 140 && !META_PLACEHOLDER_RE.test(v));
}

function extractProjectStack(projectMd, archMd, currentStateMd) {
    const stripTags = s => String(s || '').replace(/<\/?(?:strong|b|em|i|code|span|mark|u)\b[^>]*>/gi, '');
    const p = stripTags(projectMd);
    const a = stripTags(archMd);
    const c = stripTags(currentStateMd);

    const bulletPatterns = [
        /^\s*[-*+]\s+\*\*(?:Stack[^*:]*|Tech\s*Stack|Tecnologias?\s*Principa(?:l|is)|Linguagem\s*(?:\/\s*Framework)?)\*\*\s*:\s*([^\r\n]+)/im,
        /^\s*\*\*(?:Stack[^*:]*|Tech\s*Stack|Tecnologias?\s*Principa(?:l|is)|Linguagem\s*(?:\/\s*Framework)?)\*\*\s*:\s*([^\r\n]+)/im,
        /^\s*(?:Stack(?:\s+Tecnol[óo]gica|\s+Principal|\s+Inicial|\s+Oficial)?|Tech\s+Stack)\s*:\s*([^\r\n]+)/im
    ];
    for (const re of bulletPatterns) {
        const m = p.match(re);
        if (m && isValidMetaValue(m[1])) return cleanMetaValue(m[1]);
    }

    const tableMatch = p.match(/\|\s*\*?\*?(?:Stack[^|*:]*|Tech\s*Stack|Linguagem\s*(?:\/\s*Framework)?)\*?\*?\s*\|\s*([^|\r\n]+)\|/i);
    if (tableMatch && isValidMetaValue(tableMatch[1])) return cleanMetaValue(tableMatch[1]);

    const secMatch = p.match(/^#{1,4}\s+(?:\d+[\.\)]\s*)?(?:Stack\s+Tecnol[óo]gica|Technical\s+Stack|Stack\s+do\s+Projeto|Tecnologias)\b[^\r\n]*\r?\n+([\s\S]*?)(?=^#{1,4}\s|$)/im);
    if (secMatch && secMatch[1]) {
        const lines = secMatch[1].split(/\r?\n/).map(l => l.trim()).filter(Boolean);
        const parts = [];
        for (const line of lines.slice(0, 5)) {
            if (/^\|/.test(line)) continue;
            const kv = line.match(/^[-*+]\s+\*\*([^*]+)\*\*\s*:\s*(.+)$/);
            if (kv && isValidMetaValue(kv[2])) parts.push(cleanMetaValue(kv[2]));
            else if (/^[-*+]\s+/.test(line)) {
                const v = cleanMetaValue(line.replace(/^[-*+]\s+/, ''));
                if (isValidMetaValue(v)) parts.push(v);
            } else if (!line.startsWith('#') && !line.startsWith('>') && isValidMetaValue(line)) {
                parts.push(cleanMetaValue(line));
            }
            if (parts.length >= 2) break;
        }
        if (parts.length) return parts.join(' · ');
    }

    const proseMatch = p.match(/(?:desenvolvid[oa]|implementad[oa]|constru[íi]d[oa]|arquitetad[oa]|basead[oa])\s+(?:em|com|sobre)\s+([A-Za-z0-9_#\+\.\/\s\-]+?)(?:\.\s|\.\r?\n|,|\s+utilizando|\s+usando|\s+sobre|\s+com\s+banco|\s+seguindo|\s+e\s+expondo|\r?\n|$)/i);
    if (proseMatch && isValidMetaValue(proseMatch[1])) return cleanMetaValue(proseMatch[1]).replace(/\s+com\s+/gi, ' / ');
    if (c) {
        const csMatch = c.match(/stack(?:\s+selecionada)?\s*(?::|\()\s*([^\r\n)]+)/i);
        if (csMatch && isValidMetaValue(csMatch[1])) return cleanMetaValue(csMatch[1]);
    }

    if (a) {
        for (const re of bulletPatterns) {
            const m = a.match(re);
            if (m && isValidMetaValue(m[1])) return cleanMetaValue(m[1]);
        }
        const archTable = a.match(/\|\s*\*?\*?(?:Stack[^|*:]*|Linguagem[^|*:]*|Backend)\*?\*?\s*\|\s*([^|\r\n]+)\|/i);
        if (archTable && isValidMetaValue(archTable[1])) return cleanMetaValue(archTable[1]);
        const archProse = a.match(/(?:desenvolvid[oa]|implementad[oa]|constru[íi]d[oa]|arquitetad[oa]|basead[oa])\s+(?:em|com|sobre)\s+([A-Za-z0-9_#\+\.\/\s\-]+?)(?:\.\s|\.\r?\n|,|\s+utilizando|\s+usando|\s+sobre|\s+com\s+banco|\s+seguindo|\r?\n|$)/i);
        if (archProse && isValidMetaValue(archProse[1])) return cleanMetaValue(archProse[1]);
    }
    return '';
}

function extractProjectStatus(projectMd, currentStateMd) {
    const p = String(projectMd || '');
    const c = String(currentStateMd || '');
    const patterns = [
        /^\s*[-*+]\s+\*\*Status(?:\s+Operacional|\s+Atual|\s+Inicial)?\*\*\s*:\s*([^\r\n]+)/im,
        /^\s*\*\*Status(?:\s+Operacional|\s+Atual|\s+Inicial)?\*\*\s*:\s*([^\r\n]+)/im,
        /\|\s*\*?\*?Status(?:\s+Atual)?\*?\*?\s*\|\s*([^|\r\n]+)\|/i,
        /^#{1,6}\s+Status(?:\s+Atual|\s+Inicial|\s+do\s+Projeto)?\s*:\s*([^\r\n]+)/im,
        /^#{1,6}\s+Status(?:\s+Atual|\s+Inicial|\s+do\s+Projeto)?\s*\r?\n+\s*(?:[-*+]\s+)?([^\r\n#<|]+)/im
    ];
    for (const src of [p, c]) {
        if (!src) continue;
        for (const re of patterns) {
            const m = src.match(re);
            if (m && isValidMetaValue(m[1])) return cleanMetaValue(m[1]);
        }
    }
    return '';
}

function extractFirstParagraph(text) {
    const lines = String(text || '').split(/\r?\n/);
    const buf = [];
    let inFence = false;
    for (let i = 0; i < lines.length; i++) {
        const l = lines[i].trim();
        if (/^(```|~~~)/.test(l)) { inFence = !inFence; continue; }
        if (inFence) continue;
        if (!l) {
            if (buf.length) break;
            continue;
        }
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
    const result = buf.join(' ').trim();
    if (!result || /^Projeto\s+(conectado|arquitetado|criado)\b/i.test(result)) return '';
    return result;
}

function extractProjectOverview(projectMd) {
    const p = String(projectMd || '');
    if (!p.trim()) return '';
    const headingRe = /^(#{1,6}|\|)\s*(?:\d+[\.\)]\s*)?(?:Vis[ãa]o\s+Geral(?:\s+Executiva|\s+do\s+Projeto|\s+do\s+Produto)?|Objetivo(?:s)?(?:\s+do\s+Projeto|\s+Geral)?|Resumo\s+Executivo|Sobre\s+o\s+Projeto|Descri[çc][ãa]o(?:\s+Geral|\s+do\s+Projeto)?|Contexto(?:\s+e\s+Objetivo)?|Overview|Executive\s+Summary|Project\s+Vision)\b[^\r\n]*$/im;
    const hm = headingRe.exec(p);
    if (hm) {
        const para = extractFirstParagraph(p.slice(hm.index + hm[0].length));
        if (para) return para;
    }
    return extractFirstParagraph(p) || '';
}

// ── Mutações cirúrgicas (preservam todo o restante do documento) ──
function rmJoin(model, lines) {
    return lines.join(model.eol);
}

function rmRemoveBlock(model, item) {
    const lines = model.lines.slice();
    lines.splice(item.line, item.end - item.line + 1);
    return rmJoin(model, lines);
}

function rmToggleBox(model, item, done) {
    const lines = model.lines.slice();
    if (item.hasExplicitBox) {
        lines[item.line] = lines[item.line].replace(/\[([ xX~\-])\]/, done ? '[x]' : '[ ]');
    } else if (item.hasEmojiBox) {
        lines[item.line] = lines[item.line].replace(/[✅✔☑️☐🔲⏳]/, done ? '✅' : '☐');
    }
    return rmJoin(model, lines);
}

function rmInsertItem(md, kind, text, projectName) {
    let base = md || '';
    if (!base.trim()) {
        base = `# ${projectName || 'Projeto'} — Estado Atual\n\n> Última atualização: ${new Date().toISOString().split('T')[0]}\n`;
    }
    const model = rmParseModel(base);
    const lines = model.lines.slice();
    const wantDone = kind === 'done';
    const sameKind = model.items.filter(it => it.done === wantDone);

    if (sameKind.length) {
        const ref = sameKind[sameKind.length - 1];
        const indentWs = (lines[ref.line].match(/^\s*/) || [''])[0];
        let marker = ref.marker;
        if (/^\d+/.test(marker)) {
            const n = parseInt(marker, 10) + 1;
            marker = `${n}${marker.replace(/^\d+/, '')}`;
        }
        const box = ref.hasBox ? (wantDone ? '[x] ' : '[ ] ') : '';
        lines.splice(ref.end + 1, 0, `${indentWs}${marker} ${box}${text}`);
        return rmJoin(model, lines);
    }

    let headingIdx = -1;
    let inFence = false;
    for (let i = 0; i < lines.length; i++) {
        if (/^\s*(```|~~~)/.test(lines[i])) { inFence = !inFence; continue; }
        if (inFence) continue;
        const h = lines[i].match(/^#{1,6}\s+(.+)$/);
        if (h && rmClassifyHeading(h[1]) === (wantDone ? 'done' : 'next')) { headingIdx = i; break; }
    }
    const newLine = `- ${wantDone ? '[x]' : '[ ]'} ${text}`;
    if (headingIdx >= 0) {
        lines.splice(headingIdx + 1, 0, newLine);
        return rmJoin(model, lines);
    }

    while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
    lines.push('', `## ${wantDone ? 'O que já foi definido' : 'Próximos Passos'}`, newLine, '');
    return rmJoin(model, lines);
}

function rmSetStatus(md, newStatus, projectName) {
    const model = rmParseModel(md || `# ${projectName || 'Projeto'} — Estado Atual\n`);
    const lines = model.lines.slice();
    const idx = lines.findIndex(l => /^#{1,6}\s+Status:/i.test(l));
    if (idx >= 0) {
        lines[idx] = lines[idx].replace(/(^#{1,6}\s+Status:\s*).*/i, `$1${newStatus}`);
    } else {
        const h1 = lines.findIndex(l => /^#\s+/.test(l));
        lines.splice(h1 >= 0 ? h1 + 1 : 0, 0, '', `## Status: ${newStatus}`);
    }
    return rmJoin(model, lines);
}

// Mantido por compatibilidade (geração de um CURRENT_STATE.md novo do zero)
function buildCurrentStateMarkdown(projectName, status, definedItems, nextSteps) {
    const today = new Date().toISOString().split('T')[0];
    let md = `# ${projectName} — Estado Atual\n\n`;
    md += `> Última atualização: ${today}\n\n`;
    md += `## Status: ${status}\n\n`;
    md += `## O que já foi definido\n`;
    (definedItems.length ? definedItems : ['Inicialização no AI Second Brain com governança ativa.'])
        .forEach(item => { md += `- [x] ${item}\n`; });
    md += `\n## Próximos Passos\n`;
    (nextSteps.length ? nextSteps : ['Definir os próximos passos do projeto.'])
        .forEach(step => { md += `- [ ] ${step}\n`; });
    return md + `\n`;
}

async function saveCurrentStateChanges(newMd, successMsg = '💾 Estado Atual atualizado no disco!') {
    if (!currentProjectData) return;
    try {
        const res = await fetch('/api/file/save', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                path: `projects/${currentProjectData.name}/CURRENT_STATE.md`,
                content: newMd
            })
        });
        if (!res.ok) throw new Error('Falha ao salvar no disco.');

        currentProjectData.currentStateMd = newMd;
        renderProjectOverviewTab();
        showSecondBrainToast(successMsg);
    } catch (err) {
        alert('Erro ao atualizar: ' + err.message);
    }
}

async function updateCurrentStateStatus(newStatus) {
    if (!currentProjectData) return;
    const newMd = rmSetStatus(currentProjectData.currentStateMd, newStatus, currentProjectData.name);
    currentProjectData.status = newStatus;
    const badgeStatus = document.getElementById('pwStatusBadge');
    if (badgeStatus) badgeStatus.textContent = newStatus;
    await saveCurrentStateChanges(newMd, `🟢 Status alterado para: ${newStatus}`);
}

async function addNewNextStep() {
    const input = document.getElementById('pwNewStepInput');
    const val = (input?.value || '').trim();
    if (!val || !currentProjectData) return;
    const newMd = rmInsertItem(currentProjectData.currentStateMd, 'next', val, currentProjectData.name);
    await saveCurrentStateChanges(newMd, '🎯 Novo próximo passo adicionado ao Roadmap!');
}

async function completeNextStep(index) {
    if (!currentProjectData) return;
    const model = rmParseModel(currentProjectData.currentStateMd);
    const item = model.items.filter(it => !it.done)[index];
    if (!item) return;
    let newMd;
    if (item.hasBox) {
        newMd = rmToggleBox(model, item, true);
    } else {
        newMd = rmInsertItem(rmRemoveBlock(model, item), 'done', item.text, currentProjectData.name);
    }
    await saveCurrentStateChanges(newMd, '🎉 Passo concluído e movido para "O que já foi definido"!');
}

async function deleteNextStep(index) {
    if (!currentProjectData) return;
    const model = rmParseModel(currentProjectData.currentStateMd);
    const item = model.items.filter(it => !it.done)[index];
    if (!item) return;
    const ok = await showBrainConfirm({
        title: 'Excluir Próximo Passo',
        badge: '🎯 ROADMAP &middot; EXCLUSÃO',
        icon: '🗑️',
        message: `Tem certeza que deseja remover este próximo passo do roadmap?<br><br><em>"${escapeHtml(item.text)}"</em>`,
        confirmText: 'Excluir Passo',
        cancelText: 'Cancelar',
        danger: true
    });
    if (!ok) return;
    await saveCurrentStateChanges(rmRemoveBlock(model, item), '🗑️ Próximo passo removido.');
}

async function demoteDefinedItem(index) {
    if (!currentProjectData) return;
    const model = rmParseModel(currentProjectData.currentStateMd);
    const item = model.items.filter(it => it.done)[index];
    if (!item) return;
    let newMd;
    if (item.hasBox) {
        newMd = rmToggleBox(model, item, false);
    } else {
        newMd = rmInsertItem(rmRemoveBlock(model, item), 'next', item.text, currentProjectData.name);
    }
    await saveCurrentStateChanges(newMd, '↩️ Item retornado para Próximos Passos.');
}

async function deleteDefinedItem(index) {
    if (!currentProjectData) return;
    const model = rmParseModel(currentProjectData.currentStateMd);
    const item = model.items.filter(it => it.done)[index];
    if (!item) return;
    const ok = await showBrainConfirm({
        title: 'Excluir Item Definido',
        badge: '✓ CHECKLIST &middot; EXCLUSÃO',
        icon: '🗑️',
        message: `Tem certeza que deseja remover este item concluído?<br><br><em>"${escapeHtml(item.text)}"</em>`,
        confirmText: 'Excluir Item',
        cancelText: 'Cancelar',
        danger: true
    });
    if (!ok) return;
    await saveCurrentStateChanges(rmRemoveBlock(model, item), '🗑️ Item definido removido.');
}

async function addNewDefinedItem() {
    const input = document.getElementById('pwNewDefinedInput');
    const val = (input?.value || '').trim();
    if (!val || !currentProjectData) return;
    const newMd = rmInsertItem(currentProjectData.currentStateMd, 'done', val, currentProjectData.name);
    await saveCurrentStateChanges(newMd, '✓ Marco adicionado aos itens definidos!');
}

function showSecondBrainToast(message) {
    let toast = document.getElementById('sbGlobalToast');
    if (!toast) {
        toast = document.createElement('div');
        toast.id = 'sbGlobalToast';
        toast.style.cssText = `
            position: fixed;
            bottom: 24px;
            right: 24px;
            background: rgba(17, 17, 27, 0.95);
            border: 1px solid rgba(99, 102, 241, 0.4);
            border-radius: 10px;
            padding: 12px 18px;
            color: #ffffff;
            font-size: 13px;
            font-weight: 600;
            box-shadow: 0 10px 30px rgba(0, 0, 0, 0.6), 0 0 20px rgba(99, 102, 241, 0.25);
            z-index: 99999;
            display: flex;
            align-items: center;
            gap: 10px;
            transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
            opacity: 0;
            transform: translateY(12px);
            pointer-events: none;
        `;
        document.body.appendChild(toast);
    }

    toast.innerHTML = message;
    toast.style.opacity = '1';
    toast.style.transform = 'translateY(0)';

    clearTimeout(toast._timeout);
    toast._timeout = setTimeout(() => {
        toast.style.opacity = '0';
        toast.style.transform = 'translateY(12px)';
    }, 2800);
}

function renderProjectOverviewTab() {
    const el = document.getElementById('pwOverviewContent');
    if (!el || !currentProjectData) return;

    const d = currentProjectData;

    // Extrai a descrição da Visão Geral de forma resiliente (qualquer título ou parágrafo inicial)
    const extractedVision = extractProjectOverview(d.projectMd) || (d.description && !/^Projeto\s+(no|conectado)/i.test(d.description) ? d.description : '');
    const visionText = extractedVision ? rmRenderVisionHtml(extractedVision) : 'Projeto conectado e governado pelo AI Second Brain.';
    const visionInputText = extractedVision ? escapeHtml(rmStripFormattingForInput(extractedVision)) : '';
    const resolvedStack = (d.stack && !META_PLACEHOLDER_RE.test(d.stack)) ? d.stack : (extractProjectStack(d.projectMd, d.archMd, d.currentStateMd) || 'Não especificada');
    d.stack = resolvedStack;
    const topStackBadge = document.getElementById('pwStackBadge');
    if (topStackBadge) topStackBadge.textContent = resolvedStack;

    // Extrai dados do CURRENT_STATE.md
    const { status: currentStatusText, definedItems, nextSteps, definedMeta, nextMeta } = parseCurrentStateSections(d.currentStateMd);
    const activeProjectStatus = d.status || currentStatusText || '🟢 Em Planejamento / Ativo';
    const statusOptions = getProjectStatuses();
    const resolvedActiveStatus = resolveProjectStatus(activeProjectStatus, d.projectMd);

    el.innerHTML = `
        <div class="pw-metrics-row">
            <div class="pw-metric-card">
                <div class="pw-metric-icon">📊</div>
                <div>
                    <div class="pw-metric-val">${d.totalProjectFiles}</div>
                    <div class="pw-metric-lbl">Arquivos no Projeto</div>
                </div>
            </div>
            <div class="pw-metric-card">
                <div class="pw-metric-icon">💾</div>
                <div>
                    <div class="pw-metric-val">${d.memorySizeKb} KB</div>
                    <div class="pw-metric-lbl">Tamanho da Governança</div>
                </div>
            </div>
            <div class="pw-metric-card">
                <div class="pw-metric-icon">⚖️</div>
                <div>
                    <div class="pw-metric-val">${d.decisionsCount}</div>
                    <div class="pw-metric-lbl">Decisões Registradas</div>
                </div>
            </div>
            <div class="pw-metric-card">
                <div class="pw-metric-icon">🧮</div>
                <div>
                    <div class="pw-metric-val">${d.sessionsCount}</div>
                    <div class="pw-metric-lbl">Sessões de Memória</div>
                </div>
            </div>
        </div>

        <div id="pwProactiveGovernanceSlotOverview" class="gov-sentinel-slot" data-no-i18n></div>

        <div class="pw-overview-grid">
            <!-- Card 1: Visão Geral & Contratos -->
            <div class="pw-card">
                <div class="pw-card-header">
                    <span class="pw-card-title">📄 Visão Geral & Contratos</span>
                    <div style="display:flex; gap:8px;">
                        <button class="btn-edit-glow" onclick="toggleOverviewQuickEdit(!isOverviewEditing)">
                            ${isOverviewEditing ? '✕ Cancelar' : '⚡ Edição Rápida'}
                        </button>
                        <button class="btn-edit-glow" style="background: rgba(255,255,255,0.06); border-color: rgba(255,255,255,0.15);" onclick="editProjectMd()">
                            📝 Editor Markdown
                        </button>
                    </div>
                </div>

                ${isOverviewEditing ? `
                    <!-- Modo de Edição Rápida da Visão Geral -->
                    <div class="pw-edit-form-wrap">
                        <div class="pw-form-group">
                            <label class="pw-form-label">Objetivo / Missão do Projeto</label>
                            <textarea id="pwEditVision" class="pw-form-textarea" rows="9" placeholder="Descreva os objetivos principais deste projeto...">${visionInputText}</textarea>
                        </div>

                        <div class="pw-form-row">
                            <div class="pw-form-group">
                                <label class="pw-form-label">Stack Tecnológica</label>
                                ${buildPwStackSelectHtml(d.stack)}
                            </div>
                            <div class="pw-form-group">
                                <label class="pw-form-label">Status Operacional</label>
                                <select id="pwEditStatus" class="pw-form-select">
                                    ${statusOptions.map(opt => {
        const isSelected = (opt.id === resolvedActiveStatus.id) ? 'selected' : '';
        const displayText = opt.fullText.includes(opt.icon) ? opt.fullText : `${opt.icon} ${opt.fullText}`;
        return `<option value="${escapeHtml(opt.fullText)}" ${isSelected}>${escapeHtml(displayText)}</option>`;
    }).join('')}
                                </select>
                            </div>
                        </div>

                        <div class="pw-form-actions">
                            <button class="btn btn-primary" onclick="saveOverviewQuickEdit()">
                                💾 Salvar Visão Geral & Status
                            </button>
                            <button class="btn btn-secondary" onclick="toggleOverviewQuickEdit(false)">
                                Cancelar
                            </button>
                        </div>
                    </div>
                ` : `
                    <!-- Box da Visão Geral / Missão do Sistema -->
                    <div class="pw-vision-box">
                        <div class="pw-vision-title">Objetivo do Projeto</div>
                        <div class="pw-vision-text">${visionText}</div>
                    </div>

                    <!-- Grid de Especificações Rápidas -->
                    <div class="pw-specs-grid">
                        <div class="pw-spec-item">
                            <span class="pw-spec-label">Stack Tecnológica</span>
                            <span class="pw-spec-value" style="color:#34d399;">${d.stack}</span>
                        </div>
                        <div class="pw-spec-item">
                            <span class="pw-spec-label">Tipo de Integração</span>
                            <span class="pw-spec-value" style="color:#818cf8;">${d.isJunction ? 'Brownfield (Externo)' : 'Greenfield (Nativo)'}</span>
                        </div>
                        <div class="pw-spec-item">
                            <span class="pw-spec-label">Status Operacional</span>
                            <span class="pw-spec-value" style="color:#38bdf8;">${activeProjectStatus}</span>
                        </div>
                        <div class="pw-spec-item">
                            <span class="pw-spec-label">Repositório Físico</span>
                            <span class="pw-spec-value" style="font-family:var(--font-mono); font-size:11px; color:#cbd5e1;" title="${d.realPath}">
                                ${d.realPath.length > 25 ? '...' + d.realPath.slice(-22) : d.realPath}
                            </span>
                        </div>
                    </div>

                    <!-- Contratos e Documentos de Governança Dinâmicos -->
                    <div style="margin-top: 14px;">
                        <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom: 6px;">
                            <span style="font-size: 11px; font-weight: 700; text-transform: uppercase; color: var(--text-tertiary); letter-spacing: 0.05em;">
                                Contratos de Governança (${(d.governanceFiles || []).length})
                            </span>
                            <span style="font-size: 10px; color: var(--text-tertiary);">Verificados no disco</span>
                        </div>
                        <div class="pw-gov-artifacts">
                            ${(d.governanceFiles || []).length === 0 ? `
                                <div style="font-size: 12px; color: var(--text-tertiary); font-style: italic; padding: 6px 0;">
                                    Nenhum contrato de governança detectado na pasta deste projeto.
                                </div>
                            ` : (d.governanceFiles || []).map(file => `
                                <div class="pw-gov-chip">
                                    <div class="pw-gov-chip-left">
                                        <span class="pw-gov-chip-title">${file.icon} ${file.name}</span>
                                        <span class="pw-gov-chip-sub">(${file.title})</span>
                                        <span class="pw-gov-chip-badge">${file.sizeKb} KB</span>
                                    </div>
                                    <div class="pw-gov-chip-actions">
                                        <button type="button" class="btn-gov" onclick="navigateTo('${file.path}')">👁️ Ver</button>
                                        <button type="button" class="btn-gov primary" onclick="openFileEditor('${file.path}', null, () => openProjectWorkspace('${d.name}', 'overview'), 'write')">✏️ Editar</button>
                                        ${file.isBridge ? `<button type="button" class="btn-gov" onclick="deleteAiBridge('${d.name}', '${file.bridgeKey}', '${file.name}')" title="Excluir arquivo de ponte do disco" style="color:#f87171; border-color:rgba(248,113,113,0.3);">🗑️ Excluir</button>` : ''}
                                    </div>
                                </div>
                            `).join('')}
                        </div>

                        ${(d.missingContracts || []).length > 0 ? `
                            <div style="margin-top: 12px; display:flex; flex-direction:column; gap:6px;">
                                <span style="font-size: 10px; font-weight: 700; text-transform: uppercase; color: var(--text-tertiary); letter-spacing: 0.05em;">
                                    Contratos Recomendados Disponíveis
                                </span>
                                ${d.missingContracts.map(mc => `
                                    <div class="pw-gov-chip-missing">
                                        <div class="pw-gov-chip-left">
                                            <span class="pw-gov-chip-title" style="color:var(--text-secondary);">${mc.icon} ${mc.name}</span>
                                            <span class="pw-gov-chip-sub">(${mc.title})</span>
                                            <span class="pw-gov-chip-badge" style="color:#94a3b8;">Não criado</span>
                                        </div>
                                        <div class="pw-gov-chip-actions">
                                            <button type="button" class="btn-gov create" onclick="initializeContract('${mc.name}')">
                                                + Inicializar ${mc.name}
                                            </button>
                                        </div>
                                    </div>
                                `).join('')}
                            </div>
                        ` : ''}

                        <!-- Seção de Decisões Arquiteturais (ADRs) -->
                        <div style="margin-top: 16px; padding-top: 12px; border-top: 1px solid rgba(255, 255, 255, 0.06);">
                            <div style="display:flex; align-items:center; justify-content:space-between; margin-bottom: 8px;">
                                <span style="font-size: 11px; font-weight: 700; text-transform: uppercase; color: var(--text-tertiary); letter-spacing: 0.05em;">
                                    Decisões Arquiteturais / ADRs (${(d.decisions || []).length})
                                </span>
                                <button type="button" class="btn-gov create" onclick="createNewDecisionRecord('${d.name}')" style="font-size: 10px; padding: 3px 8px;">
                                    + Nova Decisão (ADR)
                                </button>
                            </div>
                            <div class="pw-gov-artifacts">
                                ${(d.decisions || []).length === 0 ? `
                                    <div class="pw-gov-chip-missing">
                                        <div class="pw-gov-chip-left">
                                            <span class="pw-gov-chip-title" style="color:var(--text-secondary);">⚖️ Nenhuma decisão registrada</span>
                                            <span class="pw-gov-chip-sub">projects/${d.name}/DECISIONS/</span>
                                            <span class="pw-gov-chip-badge" style="color:#fbbf24;">Pendente (+25%)</span>
                                        </div>
                                        <div class="pw-gov-chip-actions">
                                            <button type="button" class="btn-gov create" onclick="createNewDecisionRecord('${d.name}')">
                                                + Registrar Decisão (ADR-001)
                                            </button>
                                        </div>
                                    </div>
                                ` : (d.decisions || []).map(dec => `
                                    <div class="pw-gov-chip">
                                        <div class="pw-gov-chip-left">
                                            <span class="pw-gov-chip-title">⚖️ ${dec.name}</span>
                                            <span class="pw-gov-chip-sub">(Decisão Arquitetural)</span>
                                            <span class="pw-gov-chip-badge">${(dec.size / 1024).toFixed(1)} KB</span>
                                        </div>
                                        <div class="pw-gov-chip-actions">
                                            <button type="button" class="btn-gov" onclick="navigateTo('projects/${d.name}/DECISIONS/${dec.name}')">👁️ Ver</button>
                                            <button type="button" class="btn-gov primary" onclick="openFileEditor('projects/${d.name}/DECISIONS/${dec.name}', null, () => openProjectWorkspace('${d.name}', 'overview'), 'write')">✏️ Editar</button>
                                        </div>
                                    </div>
                                `).join('')}
                            </div>
                        </div>

                        <!-- Seção de Pontes de Contexto para IDEs (Agnosticidade Real) -->
                        <div style="margin-top: 16px; padding-top: 12px; border-top: 1px solid rgba(255, 255, 255, 0.06);">
                            <div class="pw-bridges-header">
                                <div class="pw-bridges-title-wrap">
                                    <div style="display:flex; align-items:center; gap: 6px;">
                                        <span style="font-size: 11px; font-weight: 700; text-transform: uppercase; color: #38bdf8; letter-spacing: 0.05em;">
                                            🔌 Pontes de IA para IDEs
                                        </span>
                                        <button type="button" class="ai-engine-help-btn mini" onclick="openAiEngineHelpModal()" title="Como funcionam as pontes de IA no disco?">?</button>
                                    </div>
                                    <span style="font-size: 10px; color: var(--text-tertiary); display: block; margin-top: 2px;">
                                        Conecta este projeto à sua IDE para leitura automática dos contratos
                                    </span>
                                </div>
                                <div class="pw-bridges-actions">
                                    ${(d.bridgeHealth && d.bridgeHealth.summary && d.bridgeHealth.summary.needsUpdateCount > 0) ? `
                                    <button type="button" class="btn-gov" onclick="updateActiveAiBridges('${d.name}', ${d.bridgeHealth.summary.anyManualEdits ? 'true' : 'false'})" style="font-size: 10px; padding: 4px 8px; color:#fbbf24; border-color:rgba(251,191,36,0.42); background:rgba(251,191,36,0.12);" title="Atualiza apenas as pontes já ativas neste projeto (preservando seções customizadas finais)">
                                        ↻ Atualizar ativas (${d.bridgeHealth.summary.needsUpdateCount})
                                    </button>
                                    ` : ''}
                                    <button type="button" class="btn-gov" onclick="generateAiBridge('${d.name}', 'universal')" style="font-size: 10px; padding: 4px 8px;" title="Gera arquivos de pontes para todas as IDEs suportadas simultaneamente">
                                        🌐 Todas
                                    </button>
                                    <button type="button" class="btn-gov" onclick="deleteAiBridge('${d.name}', 'universal', 'todas as pontes de IA')" style="font-size: 10px; padding: 4px 8px; color:#f87171; border-color:rgba(248,113,113,0.3);" title="Remove todos os arquivos de ponte deste projeto (mantendo os contratos intactos)">
                                        🗑️ Limpar
                                    </button>
                                    <button type="button" class="btn-gov" onclick="togglePwBridgePrefixRow()" style="font-size: 10px; padding: 4px 8px;" title="Configurar prefixo customizado dos caminhos dentro das pontes">
                                        📁 Prefixo ⚙️
                                    </button>
                                </div>
                            </div>
                            <!-- Grid Uniforme 2 Colunas (Ativas no Topo) -->
                            <div class="pw-bridges-grid" id="pwBridgesList">
                                ${renderProjectBridgesChips(d.name)}
                            </div>
                            <div id="pwBridgePrefixRow" style="display:${getProjectBridgePrefix(d.name) ? 'flex' : 'none'}; align-items:center; gap:8px; margin-top:10px; flex-wrap:wrap; padding:8px 10px; background:rgba(15,23,42,0.55); border:1px solid rgba(148,163,184,0.16); border-radius:7px;">
                                <label for="pwBridgePrefix" style="font-size:10.5px; color: var(--text-secondary);" title="Prefixo dos caminhos escritos dentro das pontes deste projeto. Vazio = auto-detectado (./ para repositórios externos vinculados ou projects/${d.name}/ para projetos internos)">
                                    📁 Prefixo dos caminhos nas pontes:
                                </label>
                                <input type="text" id="pwBridgePrefix" placeholder="${(d.bridgeHealth && d.bridgeHealth.defaultPrefix) ? d.bridgeHealth.defaultPrefix : (d.isJunction ? './' : 'projects/' + d.name + '/')} (padrão)" value="${getProjectBridgePrefix(d.name).replace(/"/g, '&quot;')}" onchange="onProjectBridgePrefixChange('${d.name}', this.value)" style="flex:1; min-width:180px; font-size:11px; padding:5px 8px; background: rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.14); border-radius:6px; color: inherit;">
                            </div>
                        </div>
                    </div>
                `}
            </div>

            <!-- Card 2: Roadmap Ativo -->
            <div class="pw-card">
                <div class="pw-card-header">
                    <span class="pw-card-title">🎯 Roadmap Ativo</span>
                    <button class="btn-edit-glow" onclick="editCurrentStateMd()">
                        📝 Editor Markdown Completo
                    </button>
                </div>

                <!-- O que já foi definido (Checklist Interativo) -->
                <div>
                    <div style="display:flex; align-items:center; justify-content:space-between;">
                        <span style="font-size: 11px; font-weight: 700; text-transform: uppercase; color: var(--accent-tertiary); letter-spacing: 0.05em;">
                            ✓ O que já foi definido (${definedItems.length})
                        </span>
                        <span style="font-size:10px; color:var(--text-tertiary);">Clique no ✓ para retornar ao roadmap</span>
                    </div>
                    <div class="pw-roadmap-list">
                        ${definedItems.map((item, idx) => `
                            ${rmRenderGroupLabel(definedMeta, idx)}
                            <div class="pw-roadmap-item">
                                <button type="button" class="pw-roadmap-check interactive" title="Clique para mover de volta para Próximos Passos" onclick="demoteDefinedItem(${idx})">✓</button>
                                <span style="color:#e2e8f0; flex:1;">${rmRenderText(item)}</span>
                                <button type="button" class="pw-item-del-btn" title="Excluir este item" onclick="deleteDefinedItem(${idx})">✕</button>
                            </div>
                        `).join('')}
                    </div>
                    <div class="pw-add-row" style="margin-top: 8px;">
                        <input type="text" id="pwNewDefinedInput" class="pw-inline-input" placeholder="+ Adicionar marco concluído..." onkeydown="if(event.key==='Enter') addNewDefinedItem()">
                        <button type="button" class="btn btn-secondary btn-sm" onclick="addNewDefinedItem()">Adicionar</button>
                    </div>
                </div>

                <!-- Próximos Passos (Roadmap Interativo) -->
                <div style="margin-top: 18px;">
                    <div style="display:flex; align-items:center; justify-content:space-between;">
                        <span style="font-size: 11px; font-weight: 700; text-transform: uppercase; color: #f59e0b; letter-spacing: 0.05em;">
                            🎯 Próximos Passos (${nextSteps.length})
                        </span>
                        <span style="font-size:10px; color:var(--text-tertiary);">Ações imediatas</span>
                    </div>
                    <div class="pw-roadmap-list">
                        ${nextSteps.length === 0 ? `
                            <div style="font-size:12px; color:var(--text-tertiary); font-style:italic; padding:8px 0;">Nenhum próximo passo pendente. Parabéns! Adicione novos abaixo.</div>
                        ` : nextSteps.map((step, idx) => `
                            ${rmRenderGroupLabel(nextMeta, idx)}
                            <div class="pw-roadmap-item" style="border-left: 2px solid #f59e0b;">
                                <span class="pw-roadmap-step">${idx + 1}</span>
                                <span style="color:#f8fafc; font-weight: 500; flex:1;">${rmRenderText(step)}</span>
                                <button type="button" class="btn-step-done" title="Concluir passo (move para 'O que já foi definido')" onclick="completeNextStep(${idx})">✓ Concluir</button>
                                <button type="button" class="pw-item-del-btn" title="Excluir passo" onclick="deleteNextStep(${idx})">✕</button>
                            </div>
                        `).join('')}
                    </div>

                    <!-- Input interativo para adicionar novo passo -->
                    <div class="pw-add-row">
                        <input type="text" id="pwNewStepInput" class="pw-inline-input" placeholder="Digite uma nova meta / próximo passo e pressione Enter..." onkeydown="if(event.key==='Enter') addNewNextStep()">
                        <button type="button" class="btn btn-primary btn-sm" onclick="addNewNextStep()">+ Adicionar Passo</button>
                    </div>
                </div>
            </div>
        </div>
    `;
    if (typeof renderProactiveGovernanceSlots === 'function') {
        renderProactiveGovernanceSlots();
    }
}

function editProjectMd() {
    if (!currentProjectData) return;
    openFileEditor(`projects/${currentProjectData.name}/PROJECT.md`, currentProjectData.projectMd, onProjectMdSaved);
}

function editCurrentStateMd() {
    if (!currentProjectData) return;
    openFileEditor(`projects/${currentProjectData.name}/CURRENT_STATE.md`, currentProjectData.currentStateMd, onCurrentStateSaved);
}

function editArchMd() {
    if (!currentProjectData) return;
    openFileEditor(`projects/${currentProjectData.name}/ARCHITECTURE.md`, currentProjectData.archMd, onArchMdSaved);
}

function onProjectMdSaved(newContent) {
    if (currentProjectData) {
        currentProjectData.projectMd = newContent;
        // Atualiza stack e status se alterados
        const newStack = extractProjectStack(newContent, currentProjectData.archMd);
        if (newStack) currentProjectData.stack = newStack;
        const newStatus = extractProjectStatus(newContent, currentProjectData.currentStateMd);
        if (newStatus) currentProjectData.status = newStatus;
        const newDesc = extractProjectOverview(newContent);
        if (newDesc) currentProjectData.description = newDesc;

        const badgeStack = document.getElementById('pwStackBadge');
        if (badgeStack) badgeStack.textContent = currentProjectData.stack;
        const badgeStatus = document.getElementById('pwStatusBadge');
        if (badgeStatus) badgeStatus.textContent = currentProjectData.status;

        renderProjectOverviewTab();
    }
}

function onCurrentStateSaved(newContent) {
    if (currentProjectData) {
        currentProjectData.currentStateMd = newContent;
        renderProjectOverviewTab();
    }
}

function onArchMdSaved(newContent) {
    if (currentProjectData) {
        currentProjectData.archMd = newContent;
        currentProjectData.hasArchitecture = true;
        renderProjectOverviewTab();
    }
}

async function initializeContract(contractName) {
    if (!currentProjectData) return;
    const safeName = currentProjectData.name;
    const today = new Date().toISOString().split('T')[0];
    let template = '';

    if (contractName === 'ARCHITECTURE.md') {
        template = `# ${safeName} — Arquitetura da Solução\n\n> Visão arquitetural, padrões e design do sistema.\n> Inicializado em: ${today}\n\n## 1. Visão Geral da Arquitetura\nDescreva a estrutura, camadas e componentes principais da solução.\n\n## 2. Stack Tecnológica\n- **Linguagem / Framework**: ${currentProjectData.stack || 'Não especificada'}\n\n## 3. Padrões & Princípios Adotados\n- Código idiomático e desacoplado.\n- Se utilizar IA: aplicar o AI Decision Gate (\`.agents/rules/01-ai-decision.md\`).\n\n## 4. Estrutura de Diretórios\n\`\`\`\nsrc/\n  api/\n  services/\n\`\`\`\n`;
    } else {
        template = `# ${safeName} — ${contractName.replace(/\.md$/i, '')}\n\n> Documento de governança criado em: ${today}\n\n## Conteúdo\n`;
    }

    try {
        const res = await fetch('/api/file/save', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                path: `projects/${safeName}/${contractName}`,
                content: template
            })
        });
        if (!res.ok) throw new Error('Falha ao criar o arquivo no disco.');

        showSecondBrainToast(`✨ ${contractName} inicializado com sucesso no disco!`);
        // Recarrega os dados reais atualizados do projeto
        await openProjectWorkspace(safeName, 'overview');
        // Abre imediatamente o editor para permitir personalização
        openFileEditor(`projects/${safeName}/${contractName}`, template, () => openProjectWorkspace(safeName, 'overview'));
    } catch (err) {
        alert('Erro ao criar contrato: ' + err.message);
    }
}

function renderProjectMemoryTab() {
    const el = document.getElementById('pwMemoryContent');
    if (!el || !currentProjectData) return;

    const d = currentProjectData;

    el.innerHTML = `
        <div class="pw-metrics-row">
            <div class="pw-metric-card">
                <div class="pw-metric-icon">🧮</div>
                <div>
                    <div class="pw-metric-val">${d.memorySizeKb} KB</div>
                    <div class="pw-metric-lbl">Memória & Governança Total</div>
                </div>
            </div>
            <div class="pw-metric-card">
                <div class="pw-metric-icon">⏱️</div>
                <div>
                    <div class="pw-metric-val">${d.sessionsCount}</div>
                    <div class="pw-metric-lbl">Sessões Ativas em MEMORY/</div>
                </div>
            </div>
            <div class="pw-metric-card">
                <div class="pw-metric-icon">📦</div>
                <div>
                    <div class="pw-metric-val">${d.archivedCount}</div>
                    <div class="pw-metric-lbl">Sessões Arquivadas (.archive)</div>
                </div>
            </div>
            <div class="pw-metric-card">
                <div class="pw-metric-icon">⚖️</div>
                <div>
                    <div class="pw-metric-val">${d.decisionsCount}</div>
                    <div class="pw-metric-lbl">Decisões Arquiteturais</div>
                </div>
            </div>
        </div>

        <div id="pwProactiveGovernanceSlot" class="gov-sentinel-slot" data-no-i18n></div>

        <div class="pw-card sc-launch-card" style="margin-bottom: 20px;">
            <div class="pw-card-header">
                <span class="pw-card-title">🧠 Registrar Sessão com IA</span>
                <span class="sc-ai-chip">✨ IA</span>
            </div>
            <p style="color: var(--text-secondary); margin-bottom: 12px; font-size: 13px;">
                Terminou de trabalhar? A IA lê seus commits, os arquivos alterados e suas notas e propõe o registro da sessão, as atualizações do roadmap e as lições aprendidas. Você revisa item a item antes de gravar.
            </p>
            <div class="pw-action-box">
                <div class="pw-action-info">
                    <h4>Memória sem esforço manual</h4>
                    <p>Gera <code>MEMORY/sessions/</code>, atualiza o <code>CURRENT_STATE.md</code> e sugere entradas para <code>LESSONS_LEARNED.md</code>. Nada é gravado sem sua confirmação.</p>
                </div>
                <button class="btn btn-primary" id="btnOpenSessionCapture" onclick="openSessionCaptureModal()">
                    🧠 Registrar Sessão
                </button>
            </div>
        </div>

        <div class="pw-card" style="margin-bottom: 20px;">
            <div class="pw-card-header">
                <span class="pw-card-title">🧹 Otimização & Limpeza de Memória</span>
            </div>
            <p style="color: var(--text-secondary); margin-bottom: 12px; font-size: 13px;">
                À medida que você trabalha com as IAs (LLMs), o histórico de sessões anteriores cresce. Para economizar tokens de contexto sem perder nada, você pode arquivar sessões antigas com 1 clique.
            </p>
            <div class="pw-action-box">
                <div class="pw-action-info">
                    <h4>Arquivar Sessões Antigas com Segurança</h4>
                    <p>Move as sessões de <code>MEMORY/sessions/</code> para <code>MEMORY/.archive/</code> com timestamp e registra no <code>CURRENT_STATE.md</code>.</p>
                </div>
                <button class="btn btn-secondary" onclick="clearProjectMemory()" id="btnClearMemoryBtn" ${d.sessionsCount === 0 ? 'disabled' : ''}>
                    🧹 Arquivar ${d.sessionsCount} Sessões
                </button>
            </div>
        </div>

        <div class="pw-overview-grid">
            <div class="pw-card">
                <div class="pw-card-header">
                    <span class="pw-card-title">🕒 Histórico de Sessões Recentes</span>
                </div>
                ${d.sessions && d.sessions.length > 0 ? `
                    <div style="display:flex; flex-direction:column; gap:8px;">
                        ${d.sessions.map(s => `
                            <div style="display:flex; align-items:center; justify-content:space-between; padding:8px 12px; background:rgba(255,255,255,0.03); border-radius:6px; font-size:12px;">
                                <span style="font-family:var(--font-mono); color:#c4b5fd;">📄 ${s.name}</span>
                                <span style="color:var(--text-tertiary);">${(s.size / 1024).toFixed(1)} KB</span>
                            </div>
                        `).join('')}
                    </div>
                ` : `
                    <div style="color:var(--text-tertiary); font-size:13px; padding:12px 0;">
                        Nenhuma sessão de trabalho registrada ainda em <code>MEMORY/sessions/</code>.
                    </div>
                `}
            </div>

            <div class="pw-card">
                <div class="pw-card-header">
                    <span class="pw-card-title">⚖️ Decisões Registradas (DECISIONS/)</span>
                </div>
                ${d.decisions && d.decisions.length > 0 ? `
                    <div style="display:flex; flex-direction:column; gap:8px;">
                        ${d.decisions.map(dec => `
                            <div style="display:flex; align-items:center; justify-content:space-between; padding:8px 12px; background:rgba(255,255,255,0.03); border-radius:6px; font-size:12px;">
                                <span style="font-family:var(--font-mono); color:#34d399;">⚖️ ${dec.name}</span>
                                <span style="color:var(--text-tertiary);">${(dec.size / 1024).toFixed(1)} KB</span>
                            </div>
                        `).join('')}
                    </div>
                ` : `
                    <div style="color:var(--text-tertiary); font-size:13px; padding:12px 0;">
                        Nenhuma decisão registrada ainda em <code>DECISIONS/</code>. Use o template de Decisões para adicionar.
                    </div>
                `}
            </div>
        </div>
    `;
    if (typeof renderProactiveGovernanceSlots === 'function') {
        renderProactiveGovernanceSlots();
    }
    if (typeof refreshProactiveGovernanceAlerts === 'function') {
        refreshProactiveGovernanceAlerts();
    }
}

function renderProjectGraphTab() {
    const canvas = document.getElementById('projectGraphCanvas');
    const tooltip = document.getElementById('projectGraphTooltip');
    if (!canvas || !currentProjectData) return;

    if (!projectGraph) {
        projectGraph = new BrainGraph(canvas, tooltip);

        const btnZoomIn = document.getElementById('btnPwZoomIn');
        const btnZoomOut = document.getElementById('btnPwZoomOut');
        const btnRotateLeft = document.getElementById('btnPwRotateLeft');
        const btnRotateRight = document.getElementById('btnPwRotateRight');
        const btnAutoOrbit = document.getElementById('btnPwAutoOrbit');
        const btnShake = document.getElementById('btnPwShake');
        const btnReset = document.getElementById('btnPwResetView');
        const toggleIcons = document.getElementById('togglePwIcons');

        if (btnZoomIn) btnZoomIn.onclick = () => projectGraph && projectGraph.zoomIn();
        if (btnZoomOut) btnZoomOut.onclick = () => projectGraph && projectGraph.zoomOut();
        if (btnRotateLeft) btnRotateLeft.onclick = () => projectGraph && projectGraph.rotateBy(-Math.PI / 8);
        if (btnRotateRight) btnRotateRight.onclick = () => projectGraph && projectGraph.rotateBy(Math.PI / 8);
        if (btnAutoOrbit) {
            btnAutoOrbit.onclick = () => {
                if (!projectGraph) return;
                const running = projectGraph.toggleAutoOrbit();
                btnAutoOrbit.classList.toggle('active', running);
            };
        }
        if (btnShake) btnShake.onclick = () => {
            if (projectGraph) {
                if (typeof projectGraph.pulseSurge === 'function') projectGraph.pulseSurge();
                else projectGraph.reheat(1.0);
            }
        };
        if (btnReset) btnReset.onclick = () => projectGraph && projectGraph.resetView();
        if (toggleIcons) {
            toggleIcons.onchange = (e) => {
                if (projectGraph) projectGraph.setShowIcons(e.target.checked);
            };
        }
        const btnPwToggleStyle = document.getElementById('btnPwToggleNodeStyle');
        if (btnPwToggleStyle) {
            btnPwToggleStyle.onclick = () => {
                if (!projectGraph) return;
                const next = projectGraph.toggleNodeStyle();
                if (graph) graph.setNodeStyle(next);
                if (typeof updateNodeStyleUI === 'function') updateNodeStyleUI(next);
            };
        }

        // Fullscreen do Grafo do Projeto
        setupFullscreenButton('btnPwFullscreen', document.querySelector('.pw-graph-wrapper'), () => projectGraph);

        // Pesquisa de documentos em tempo real no Grafo do Projeto
        setupGraphSearch('pwGraphSearchInput', 'btnPwGraphSearchClear', 'pwGraphSearchBadge', 'pwGraphNodeCount', () => projectGraph);

        projectGraph.onCameraChange = (state) => {
            const zEl = document.getElementById('pwHudZoomPill');
            if (zEl) zEl.textContent = `🔍 ${state.zoomPercent}%`;
            const rEl = document.getElementById('pwHudRotationPill');
            const oBtn = document.getElementById('btnPwAutoOrbit');
            const isOrbit = Boolean(state.autoRotate || state.autoOrbit);

            if (rEl) {
                if (isOrbit) {
                    rEl.textContent = '🪐 Em Órbita';
                    rEl.style.color = '#38bdf8';
                } else {
                    rEl.textContent = '🌍 3D Planeta';
                    rEl.style.color = '';
                }
            }
            if (oBtn) oBtn.classList.toggle('active', isOrbit);
        };

        projectGraph.onNodeDblClick = (node) => {
            if (!node) return;
            if (node.isFolder) {
                projectGraph.focusNode(node);
                return;
            }
            if (node.path) navigateTo(node.path);
        };
    }

    // Monta o grafo orbital 3D hierárquico estritamente com os documentos locais do projeto
    const projectName = currentProjectData.name;
    const allFiles = (window.VAULT && window.VAULT.data && window.VAULT.data.files) || [];

    // Nós estritamente locais do projeto (arquivos dentro de projects/<projectName>/)
    const localFiles = allFiles.filter(f => f.path.startsWith(`projects/${projectName}/`));

    let nodes = [];
    let edges = [];
    let colors = {};

    if (typeof window.buildHierarchyGraph === 'function' && localFiles.length > 0) {
        const hg = window.buildHierarchyGraph(localFiles, {
            rootId: `proj_${projectName}`,
            rootLabel: projectName,
            rootIcon: '🚀',
            rootPrefix: `projects/${projectName}/`,
            fileLabel: 'name'
        });
        nodes = hg.nodes;
        edges = hg.edges;
        colors = hg.colors;
    } else {
        nodes = [
            {
                id: `proj_${projectName}`,
                label: projectName,
                group: 'projects',
                size: 32,
                icon: '🚀',
                path: `projects/${projectName}/PROJECT.md`,
                isCentral: true
            }
        ];
        localFiles.forEach(f => {
            nodes.push({
                id: f.id,
                label: f.name || f.title,
                group: 'projects',
                size: 14,
                icon: f.icon || '📄',
                path: f.path
            });
            edges.push({ from: `proj_${projectName}`, to: f.id });
        });
        colors = (window.VAULT && window.VAULT.data && window.VAULT.data.groupColors) || {};
    }

    projectGraph.loadData(nodes, edges, colors);
    projectGraph.start();

    // Inicializa painel dinâmico de categorias e cores no Grafo do Projeto
    setupGraphCategoryPanel({
        wrapId: 'pwGraphCatPanelWrap',
        triggerId: 'pwGraphCatTrigger',
        triggerLabelId: 'pwGraphCatTriggerLabel',
        triggerBadgeId: 'pwGraphCatTriggerBadge',
        dropdownId: 'pwGraphCatDropdown',
        listId: 'pwGraphCatList',
        resetBtnId: 'btnPwGraphResetColors',
        closeBtnId: 'btnPwGraphCloseCat',
        searchInputId: 'pwGraphSearchInput',
        searchBadgeId: 'pwGraphSearchBadge',
        nodeCountElId: 'pwGraphNodeCount',
        getGraphInstance: () => projectGraph
    });

    // Sincroniza estado inicial dos botões e do toggle de ícones
    const toggleIcons = document.getElementById('togglePwIcons');
    if (toggleIcons && projectGraph) {
        projectGraph.setShowIcons(toggleIcons.checked);
    }
    if (typeof updateNodeStyleUI === 'function' && projectGraph) {
        updateNodeStyleUI(projectGraph.nodeStyle);
    }
    const btnAutoOrbit = document.getElementById('btnPwAutoOrbit');
    if (btnAutoOrbit && projectGraph) {
        btnAutoOrbit.classList.add('active');
    }
    const rEl = document.getElementById('pwHudRotationPill');
    if (rEl) {
        rEl.textContent = '🪐 Em Órbita';
        rEl.style.color = '#38bdf8';
    }

    // Reseta o campo de pesquisa do projeto ao abrir
    const searchInput = document.getElementById('pwGraphSearchInput');
    const searchClear = document.getElementById('btnPwGraphSearchClear');
    const searchBadge = document.getElementById('pwGraphSearchBadge');
    if (searchInput) searchInput.value = '';
    if (searchClear) searchClear.style.display = 'none';
    if (searchBadge) searchBadge.style.display = 'none';

    const countEl = document.getElementById('pwGraphNodeCount');
    if (countEl) countEl.textContent = nodes.length;

    setTimeout(() => {
        if (projectGraph) {
            projectGraph._setupCanvas();
            projectGraph.resetView();
        }
    }, 150);
}

async function renderProjectBackupTab() {
    const el = document.getElementById('pwBackupContent');
    if (!el || !currentProjectData) return;

    el.innerHTML = `
        <div class="pw-card" style="margin-bottom: 20px; border-left: 4px solid var(--accent-primary);">
            <div class="pw-card-header">
                <span class="pw-card-title">📦 Gerar & Exportar Dossiê de Governança</span>
                <span class="pw-badge" id="pwBackupDiskBadge" style="background: rgba(16, 185, 129, 0.15); color: #34d399; border: 1px solid rgba(16, 185, 129, 0.3);">
                    ● Sincronizando com o Disco...
                </span>
            </div>
            <p style="color: var(--text-secondary); margin-bottom: 16px; font-size: 13px;">
                Exporte todo o conhecimento, decisões, arquitetura e estado atual do projeto em formatos padronizados para backup ou compartilhamento com outras IAs.
            </p>

            <div id="pwBackupDiskDetails" style="margin-bottom: 18px;">
                <div style="background: rgba(255,255,255,0.03); border: 1px solid var(--border-color); border-radius: 8px; padding: 14px 16px; display: flex; align-items: center; justify-content: center; color: var(--text-tertiary); font-size: 13px;">
                    <span class="status-dot snapshot" style="margin-right: 8px;"></span> Gravando arquivos na pasta BACKUPS...
                </div>
            </div>

            <div id="pwBackupActionsGrid" style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 14px;">
                <!-- Preenchido dinamicamente com os caminhos dos arquivos -->
            </div>
        </div>

        <div class="pw-card">
            <div class="pw-card-header">
                <span class="pw-card-title">📄 Pré-visualização do Dossiê Consolidado</span>
                <span style="font-size:12px; color:var(--text-tertiary);" id="pwBackupStatus">Gerando dados...</span>
            </div>
            <div id="pwBackupPreview" style="max-height: 400px; overflow-y: auto; background: rgba(0,0,0,0.3); padding: 16px; border-radius: 8px; font-family: var(--font-mono); font-size: 12px; color: var(--text-secondary); white-space: pre-wrap;">
                Carregando prévia do dossiê...
            </div>
        </div>
    `;

    try {
        const res = await fetch(`/api/projects/${encodeURIComponent(currentProjectData.name)}/backup`, { method: 'POST' });
        const backupData = await res.json();
        if (!res.ok) throw new Error(backupData.error || 'Erro ao gerar backup');

        const previewEl = document.getElementById('pwBackupPreview');
        const statusEl = document.getElementById('pwBackupStatus');
        const badgeEl = document.getElementById('pwBackupDiskBadge');
        const diskDetailsEl = document.getElementById('pwBackupDiskDetails');
        const actionsGridEl = document.getElementById('pwBackupActionsGrid');

        const localFiles = backupData.localFiles || {};
        const backupsDir = localFiles.backupsDir || '';
        const mdFile = localFiles.markdown || {};
        const jsonFile = localFiles.json || {};

        if (badgeEl) {
            badgeEl.textContent = '● Gravado Fisicamente no Disco';
        }

        if (statusEl) {
            statusEl.textContent = `${Object.keys(backupData.files || {}).length} arquivos de governança empacotados`;
        }

        if (previewEl) {
            previewEl.textContent = backupData.consolidatedMarkdown || JSON.stringify(backupData, null, 2);
        }

        // Renderiza detalhes da pasta no disco
        if (diskDetailsEl && backupsDir) {
            const safeDir = backupsDir.replace(/\\/g, '\\\\').replace(/'/g, "\\'");
            diskDetailsEl.innerHTML = `
                <div style="background: rgba(255,255,255,0.03); border: 1px solid var(--border-color); border-radius: 8px; padding: 14px 16px;">
                    <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 8px; flex-wrap: wrap; gap: 8px;">
                        <div style="font-size: 13px; font-weight: 600; color: #fff; display: flex; align-items: center; gap: 8px;">
                            <span>📁 Pasta de Destino no Computador:</span>
                        </div>
                        <button class="btn btn-secondary btn-sm" onclick="openSystemFolder('${safeDir}')" title="Abrir pasta no Windows Explorer">
                            📂 Abrir Pasta no Windows Explorer
                        </button>
                    </div>
                    <div style="background: rgba(0,0,0,0.3); border-radius: 6px; padding: 8px 12px; font-family: var(--font-mono); font-size: 12px; color: #a78bfa; word-break: break-all; display: flex; align-items: center; justify-content: space-between; gap: 10px;">
                        <span>${backupsDir}</span>
                        <button class="btn btn-ghost btn-xs" onclick="copyToClipboard('${safeDir}')" title="Copiar caminho da pasta">📋 Copiar</button>
                    </div>
                </div>
            `;
        }

        // Renderiza cards dos 2 arquivos
        if (actionsGridEl) {
            const mdSafePath = (mdFile.path || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
            const jsonSafePath = (jsonFile.path || '').replace(/\\/g, '\\\\').replace(/'/g, "\\'");
            const mdSizeKb = mdFile.size ? `${(mdFile.size / 1024).toFixed(1)} KB` : '';
            const jsonSizeKb = jsonFile.size ? `${(jsonFile.size / 1024).toFixed(1)} KB` : '';

            actionsGridEl.innerHTML = `
                <!-- Card Markdown -->
                <div style="background: rgba(255,255,255,0.02); border: 1px solid var(--border-color); border-radius: 8px; padding: 14px;">
                    <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px;">
                        <strong style="color: #60a5fa; font-size: 13px;">📄 Dossiê Consolidado (.md)</strong>
                        <span style="font-size: 11px; color: var(--text-tertiary);">${mdSizeKb}</span>
                    </div>
                    <div style="font-family: var(--font-mono); font-size: 11px; color: var(--text-secondary); margin-bottom: 12px; word-break: break-all;">
                        ${mdFile.filename || `dossie_governanca_${currentProjectData.name}.md`}
                    </div>
                    <div style="display: flex; flex-direction: column; gap: 8px;">
                        <div style="display: flex; gap: 8px;">
                            <button class="btn btn-primary btn-sm" style="flex: 1;" onclick="downloadProjectBackup('markdown')">
                                📥 Baixar para Downloads
                            </button>
                            <button class="btn btn-secondary btn-sm" onclick="openSystemFile('${mdSafePath}')" title="Abrir arquivo no computador">
                                📄 Abrir Arquivo
                            </button>
                        </div>
                        <button class="btn btn-ghost btn-xs" onclick="copyToClipboard('${mdSafePath}')" style="color: var(--text-tertiary); text-align: left;">
                            📋 Copiar caminho do arquivo .md
                        </button>
                    </div>
                </div>

                <!-- Card JSON -->
                <div style="background: rgba(255,255,255,0.02); border: 1px solid var(--border-color); border-radius: 8px; padding: 14px;">
                    <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px;">
                        <strong style="color: #34d399; font-size: 13px;">📦 Pacote Completo (.json)</strong>
                        <span style="font-size: 11px; color: var(--text-tertiary);">${jsonSizeKb}</span>
                    </div>
                    <div style="font-family: var(--font-mono); font-size: 11px; color: var(--text-secondary); margin-bottom: 12px; word-break: break-all;">
                        ${jsonFile.filename || `backup_governanca_${currentProjectData.name}.json`}
                    </div>
                    <div style="display: flex; flex-direction: column; gap: 8px;">
                        <div style="display: flex; gap: 8px;">
                            <button class="btn btn-secondary btn-sm" style="flex: 1;" onclick="downloadProjectBackup('json')">
                                📥 Baixar para Downloads
                            </button>
                            <button class="btn btn-secondary btn-sm" onclick="openSystemFile('${jsonSafePath}')" title="Abrir arquivo no computador">
                                📄 Abrir Arquivo
                            </button>
                        </div>
                        <button class="btn btn-ghost btn-xs" onclick="copyToClipboard('${jsonSafePath}')" style="color: var(--text-tertiary); text-align: left;">
                            📋 Copiar caminho do arquivo .json
                        </button>
                    </div>
                </div>
            `;
        }
    } catch (err) {
        const previewEl = document.getElementById('pwBackupPreview');
        if (previewEl) previewEl.textContent = 'Erro ao gerar pré-visualização: ' + err.message;
        showToast('Erro ao sincronizar backup: ' + err.message, 'error');
    }
}

function renderProjectSettingsTab() {
    const el = document.getElementById('pwSettingsContent');
    if (!el || !currentProjectData) return;

    const d = currentProjectData;

    el.innerHTML = `
        <div class="pw-card" style="margin-bottom: 20px;">
            <div class="pw-card-header">
                <span class="pw-card-title">⚙️ Propriedades do Repositório</span>
            </div>
            <div style="display:flex; flex-direction:column; gap:12px; font-size:13px;">
                <div>
                    <span style="color:var(--text-tertiary);">Nome do Projeto:</span>
                    <strong style="color:#fff; margin-left:8px;">${d.name}</strong>
                </div>
                <div>
                    <span style="color:var(--text-tertiary);">Tipo de Integração:</span>
                    <span style="margin-left:8px;" class="pw-badge">${d.isJunction ? 'Brownfield 🔗 (Junção NTFS)' : 'Greenfield 🚀 (Pasta Nativa)'}</span>
                </div>
                <div>
                    <span style="color:var(--text-tertiary);">Caminho Original:</span>
                    <code style="margin-left:8px; color:#c4b5fd;">${d.realPath}</code>
                </div>
                <div>
                    <span style="color:var(--text-tertiary);">Stack Declarada:</span>
                    <span style="margin-left:8px; color:#34d399;">${d.stack}</span>
                </div>
            </div>
        </div>

        <div class="pw-card pw-danger-card">
            <div class="pw-card-header">
                <span class="pw-card-title">⚠️ Zona de Gerenciamento & Desvinculação</span>
            </div>
            <p style="color: #fca5a5; font-size: 13px; margin-bottom: 16px;">
                ${d.isJunction
            ? 'Este projeto está conectado via Junção NTFS. Desvincular irá apenas desconectar o projeto do AI Second Brain. <strong>Nenhum arquivo ou linha de código da sua pasta original será apagado.</strong>'
            : 'Este projeto foi criado na pasta local do Segundo Cérebro. Desvincular irá movê-lo com segurança para a lixeira (.trash/).'}
            </p>
            <div class="pw-action-box" style="border-color: rgba(239, 68, 68, 0.3);">
                <div class="pw-action-info">
                    <h4 style="color:#fca5a5;">Desvincular '${d.name}' do Segundo Cérebro</h4>
                    <p style="color:var(--text-secondary);">Remove a junção e o monitoramento em tempo real. Seus arquivos em <code>${d.realPath}</code> permanecem intactos.</p>
                </div>
                <button class="btn-danger-outline" onclick="unlinkProject()">
                    🔗 Desfazer Vínculo do Projeto
                </button>
            </div>
        </div>
    `;
}

// ── Project Action Handlers ───────────────────────
function openProjectFolder(e) {
    if (e) {
        e.preventDefault();
        e.stopPropagation();
    }
    openProjectInIde('explorer');
}

function copyProjectPath() {
    if (!currentProjectData || !currentProjectData.realPath) return;
    navigator.clipboard.writeText(currentProjectData.realPath).then(() => {
        const btn = document.getElementById('btnPwCopyPath');
        if (btn) {
            const original = btn.textContent;
            btn.textContent = '✓ Copiado!';
            setTimeout(() => btn.textContent = original, 2000);
        }
    }).catch(() => {
        alert('Caminho: ' + currentProjectData.realPath);
    });
}

const IDE_REGISTRY = {
    'code': { label: 'VS Code', icon: '💻', cmd: 'code' },
    'cursor': { label: 'Cursor', icon: '⚡', cmd: 'cursor' },
    'antigravity': { label: 'Antigravity', icon: '🪐', cmd: 'antigravity' },
    'windsurf': { label: 'Windsurf', icon: '🌊', cmd: 'windsurf' },
    'idea': { label: 'JetBrains', icon: '🧩', cmd: 'idea' },
    'explorer': { label: 'Pasta', icon: '📂', cmd: 'explorer' }
};

function getPreferredIde() {
    return localStorage.getItem('sb_preferred_ide') || 'code';
}

function setPreferredIde(ide) {
    if (!IDE_REGISTRY[ide]) ide = 'code';
    localStorage.setItem('sb_preferred_ide', ide);
    updateIdeMainButtonUI(ide);
}

function updateIdeMainButtonUI(ide = getPreferredIde()) {
    const info = IDE_REGISTRY[ide] || IDE_REGISTRY['code'];
    const iconEl = document.getElementById('pwIdeMainIcon');
    const labelEl = document.getElementById('pwIdeMainLabel');
    const mainBtn = document.getElementById('pwIdeMainBtn');
    if (iconEl) iconEl.textContent = info.icon;
    if (labelEl) labelEl.textContent = info.label;
    if (mainBtn) mainBtn.title = `Abrir projeto no ${info.label}${ide === 'code' ? ' (Padrão)' : ''}`;

    document.querySelectorAll('.pw-ide-menu-item').forEach(item => {
        const itemIde = item.getAttribute('data-ide');
        item.classList.toggle('active', itemIde === ide);
    });
}

function triggerPreferredIde() {
    const ide = getPreferredIde();
    openProjectInIde(ide);
}

function toggleIdeDropdown(e) {
    if (e) e.stopPropagation();
    const menu = document.getElementById('pwIdeMenu');
    const arrowBtn = document.getElementById('pwIdeArrowBtn');
    if (!menu) return;
    const isShown = menu.style.display !== 'none';
    menu.style.display = isShown ? 'none' : 'block';
    if (arrowBtn) arrowBtn.setAttribute('aria-expanded', !isShown ? 'true' : 'false');
}

function closeIdeDropdown() {
    const menu = document.getElementById('pwIdeMenu');
    const arrowBtn = document.getElementById('pwIdeArrowBtn');
    if (menu) menu.style.display = 'none';
    if (arrowBtn) arrowBtn.setAttribute('aria-expanded', 'false');
}

function selectAndLaunchIde(ide, icon, label) {
    const chk = document.getElementById('pwSaveIdeAsDefaultCheckbox');
    if (chk && chk.checked) {
        setPreferredIde(ide);
    }
    closeIdeDropdown();
    openProjectInIde(ide);
}

document.addEventListener('click', (e) => {
    const wrap = document.getElementById('pwIdeDropdownWrap');
    if (wrap && !wrap.contains(e.target)) {
        closeIdeDropdown();
    }
});

async function openProjectInIde(ide = 'code') {
    const project = currentProjectData ? currentProjectData.name : currentProject;
    if (!project) return;

    if (!isLocalEnvironment()) {
        showOnlineDemoNotice(`abrir o projeto no editor (${ide.toUpperCase()})`);
        return;
    }

    try {
        const res = await fetch('/api/system/open-ide', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ projectName: project, ide })
        });
        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
            showToast(`⚠️ ${data.error || 'Não foi possível disparar o editor.'}`, 'warning', 4000);
            return;
        }

        const editorNames = {
            'code': 'VS Code',
            'cursor': 'Cursor AI',
            'antigravity': 'Google Antigravity',
            'windsurf': 'Windsurf',
            'idea': 'JetBrains',
            'explorer': 'Explorador de Arquivos'
        };
        const editorName = editorNames[ide] || 'VS Code';
        showToast(`💻 Projeto aberto no ${editorName}!`, 'success', 3500);
    } catch (err) {
        showToast(`❌ Falha ao comunicar com o servidor: ${err.message}`, 'error', 4000);
    }
}
window.openProjectInIde = openProjectInIde;
window.triggerPreferredIde = triggerPreferredIde;
window.toggleIdeDropdown = toggleIdeDropdown;
window.closeIdeDropdown = closeIdeDropdown;
window.selectAndLaunchIde = selectAndLaunchIde;
window.updateIdeMainButtonUI = updateIdeMainButtonUI;

async function copySessionStartPrompt() {
    const d = currentProjectData;
    if (!d) return;

    const btn = document.getElementById('btnPwCopyPrompt');
    const projectName = d.name;
    const realPath = d.realPath || `C:\\Projetos\\...\\${projectName}`;
    const stack = d.stack || 'Não especificada';

    const promptText = `Você está atuando no projeto **${projectName}**, governado pelas regras e memória do AI Second Brain.
Stack Principal: ${stack}
Diretório do Projeto: ${realPath}

ANTES DE EXECUTAR QUALQUER TAREFA:
1. Consulte a visão geral e arquitetura em: \`PROJECT.md\`
2. Consulte o estado atual e tarefas ativas em: \`CURRENT_STATE.md\`
3. Consulte as decisões arquiteturais consolidadas em: \`DECISIONS/\`
4. Consulte as lições aprendidas em: \`memory/lessons-learned.md\` e \`LESSONS_LEARNED.md\`
5. REGRAS ABSOLUTAS:
   - Prioridade Determinística: SEMPRE utilize código puro/regras de negócio antes de recorrer a LLMs.
   - Zero Fabricação: NUNCA invente contexto ou especificações que não existem na documentação.
   - Catálogos 100% Dinâmicos: NUNCA crie listas fixas de modelos no código ou HTML.
   - Respeito a Decisões: Não altere a arquitetura sem registrar um novo ADR em \`DECISIONS/\`.

Me apresente um resumo rápido de onde o projeto parou e qual é o próximo passo recomendado para continuarmos.`;

    try {
        await navigator.clipboard.writeText(promptText);
        showToast(`✨ Prompt de início para o agente copiado para a área de transferência!`, 'success', 4000);
        if (btn) {
            const originalText = btn.innerHTML;
            btn.classList.add('copied');
            btn.innerHTML = '✓ Prompt Copiado!';
            setTimeout(() => {
                btn.classList.remove('copied');
                btn.innerHTML = originalText;
            }, 2500);
        }
    } catch (err) {
        showToast(`Não foi possível copiar o prompt: ${err.message}`, 'error');
    }
}
window.copySessionStartPrompt = copySessionStartPrompt;

async function clearProjectMemory() {
    if (!currentProject) return;
    const conf = await showBrainConfirm({
        title: 'Arquivar Memórias do Projeto',
        badge: '📦 SESSÕES DE MEMÓRIA',
        icon: '📦',
        message: `Deseja arquivar as sessões de memória do projeto <strong>'${escapeHtml(currentProject)}'</strong>?<br><br>Todas as sessões serão salvas com segurança em <code>MEMORY/.archive/</code> com carimbo de data/hora.`,
        confirmText: 'Sim, Arquivar Sessões',
        cancelText: 'Cancelar',
        danger: false
    });
    if (!conf) return;

    if (!isLocalEnvironment()) {
        showOnlineDemoNotice('arquivar arquivos de memória no disco');
        return;
    }

    const btn = document.getElementById('btnClearMemoryBtn');
    if (btn) {
        btn.disabled = true;
        btn.textContent = 'Arquivando...';
    }

    try {
        const res = await fetch(`/api/projects/${encodeURIComponent(currentProject)}/clear-memory`, { method: 'POST' });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Erro ao arquivar sessões.');

        showToast(`✓ Sucesso! ${data.movedCount} sessões foram arquivadas em .archive/.`, 'success', 4000);
        // Recarrega detalhes do projeto
        await openProjectWorkspace(currentProject, 'memory');
    } catch (err) {
        showToast('Erro ao arquivar memória: ' + err.message, 'error', 5000);
        if (btn) btn.disabled = false;
    }
}

async function downloadProjectBackup(type = 'markdown') {
    if (!currentProject) return;
    try {
        showToast('Iniciando geração do download...', 'info', 2000);
        const res = await fetch(`/api/projects/${encodeURIComponent(currentProject)}/backup`, { method: 'POST' });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Erro ao gerar backup');

        let blob, filename;
        if (type === 'markdown') {
            blob = new Blob([data.consolidatedMarkdown || ''], { type: 'text/markdown;charset=utf-8' });
            filename = data.localFiles?.markdown?.filename || `dossie_governanca_${currentProject}.md`;
        } else {
            blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
            filename = data.localFiles?.json?.filename || `backup_governanca_${currentProject}.json`;
        }

        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();

        // IMPORTANTE: Não revogar o blob imediatamente! O Chromium precisa de alguns segundos para
        // iniciar o stream de download para a pasta Downloads do sistema operacional.
        setTimeout(() => {
            if (document.body.contains(a)) document.body.removeChild(a);
            URL.revokeObjectURL(url);
        }, 10000);

        showToast(`✓ Download de '${filename}' iniciado! Verifique a pasta Downloads.`, 'success', 5000);
    } catch (err) {
        showToast('Erro ao baixar backup: ' + err.message, 'error', 4000);
        alert('Erro ao baixar backup: ' + err.message);
    }
}

async function openSystemFolder(targetPath) {
    if (!targetPath) return;
    if (!isLocalEnvironment()) {
        showOnlineDemoNotice('abrir pastas no Windows Explorer');
        return;
    }
    try {
        showToast('📂 Solicitando abertura no Windows Explorer...', 'info', 2500);
        const res = await fetch('/api/system/open-folder', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ path: targetPath })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Erro ao abrir pasta no sistema');
        showToast('✓ Pasta aberta com sucesso no Windows Explorer!', 'success', 3500);
    } catch (err) {
        showToast('Falha ao abrir pasta: ' + err.message, 'error', 4000);
    }
}

async function openSystemFile(targetPath) {
    if (!targetPath) return;
    if (!isLocalEnvironment()) {
        showOnlineDemoNotice('abrir arquivos no computador');
        return;
    }
    try {
        showToast('📄 Abrindo arquivo no computador...', 'info', 2500);
        const res = await fetch('/api/system/open-file', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ path: targetPath })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Erro ao abrir arquivo');
        showToast('✓ Arquivo aberto no aplicativo padrão do Windows!', 'success', 3500);
    } catch (err) {
        showToast('Falha ao abrir arquivo: ' + err.message, 'error', 4000);
    }
}

async function copyToClipboard(text) {
    if (!text) return;
    try {
        await navigator.clipboard.writeText(text);
        showToast('✓ Caminho copiado para a área de transferência!', 'success', 3000);
    } catch (err) {
        await showBrainConfirm({
            title: 'Copiar Caminho',
            badge: 'ÁREA DE TRANSFERÊNCIA',
            icon: '📋',
            message: 'Não foi possível copiar automaticamente. Selecione e copie o caminho abaixo:',
            withInput: true,
            defaultValue: text,
            confirmText: 'Concluído',
            singleButton: true,
            danger: false
        });
    }
}

async function unlinkProject() {
    if (!currentProject) return;
    const confirmName = await showBrainConfirm({
        title: 'Desvincular Projeto',
        badge: '⚠️ AÇÃO CRÍTICA &middot; DESVINCULAR',
        icon: '⚠️',
        message: `Esta ação desvinculará o projeto <strong>${escapeHtml(currentProject)}</strong> deste cérebro. Seus arquivos locais no disco permanecerão intactos.<br><br>Para confirmar, digite exatamente o nome do projeto (<strong>${escapeHtml(currentProject)}</strong>) abaixo:`,
        confirmText: 'Confirmar Desvinculação',
        cancelText: 'Cancelar',
        danger: true,
        withInput: true,
        inputPlaceholder: `Digite "${currentProject}" para confirmar`
    });
    if (!confirmName) return; // cancelado

    if (confirmName !== currentProject) {
        showToast('Nome digitado não confere. Desvinculação cancelada.', 'error', 4000);
        return;
    }

    if (!isLocalEnvironment()) {
        showOnlineDemoNotice('desvincular repositórios no disco rígido');
        return;
    }

    try {
        const res = await fetch(`/api/projects/${encodeURIComponent(currentProject)}/unlink`, { method: 'POST' });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Erro ao desvincular projeto.');

        showToast(data.message || 'Projeto desvinculado com sucesso.', 'success', 4000);
        showDashboard();
        if (window.VAULT) {
            await window.VAULT.refresh();
            refreshApp();
        }
    } catch (err) {
        showToast('Erro ao desvincular: ' + err.message, 'error', 5000);
    }
}

// ═══════════════════════════════════════════════════
// LIVE MARKDOWN EDITOR CONTROLLER
// ═══════════════════════════════════════════════════
let activeEditingPath = null;
let onEditorSavedCallback = null;
let currentEditorTab = 'preview';

async function openFileEditor(filePath, initialContent = null, onSaved = null, defaultTab = 'preview') {
    activeEditingPath = filePath;
    onEditorSavedCallback = onSaved;
    currentEditorTab = defaultTab;

    const modal = document.getElementById('fileEditorModal');
    const pathEl = document.getElementById('editorFilePath');
    const titleEl = document.getElementById('editorModalTitle');
    const badgeEl = document.getElementById('editorBadgeText');
    const textarea = document.getElementById('editorTextarea');
    const statusText = document.getElementById('editorStatusText');
    const btnSave = document.getElementById('btnSaveFile');

    if (!modal || !textarea) return;

    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
    applyEditorZoom(currentEditorZoom || 80);

    const filename = filePath.split('/').pop();
    if (titleEl) titleEl.textContent = defaultTab === 'write' ? `Editando: ${filename}` : `Visualizando: ${filename}`;
    if (badgeEl) badgeEl.textContent = defaultTab === 'write' ? '✏️ EDITOR INTEGRADO' : '👁️ PRÉ-VISUALIZAÇÃO';
    if (pathEl) pathEl.textContent = filePath;
    if (statusText) statusText.innerHTML = '<span class="status-dot snapshot"></span> Carregando conteúdo...';
    if (btnSave) {
        btnSave.disabled = false;
        btnSave.innerHTML = '<span>💾 Salvar no Disco</span>';
    }

    if (initialContent !== null && initialContent !== undefined) {
        textarea.value = initialContent;
        switchEditorTab(defaultTab);
    } else {
        try {
            const res = await fetch(`/api/file?path=${encodeURIComponent(filePath)}`);
            if (!res.ok) throw new Error('Não foi possível ler o arquivo.');
            const text = await res.text();
            textarea.value = text;
            switchEditorTab(defaultTab);
        } catch (err) {
            textarea.value = `# ${filename}\n\n`;
            switchEditorTab('write');
            if (statusText) statusText.innerHTML = `<span class="status-dot" style="background:#f59e0b"></span> Arquivo novo ou vazio. Pronto para criar.`;
        }
    }

    // Configura atalhos no textarea: Ctrl+S para salvar e Tab para indentação
    textarea.onkeydown = (e) => {
        if ((e.ctrlKey || e.metaKey) && e.key === 's') {
            e.preventDefault();
            saveFileContent();
            return;
        }
        if (e.key === 'Tab') {
            e.preventDefault();
            const start = textarea.selectionStart;
            const end = textarea.selectionEnd;
            textarea.value = textarea.value.substring(0, start) + '  ' + textarea.value.substring(end);
            textarea.selectionStart = textarea.selectionEnd = start + 2;
        }
    };
}

function switchEditorTab(tab) {
    currentEditorTab = tab;
    const btnWrite = document.getElementById('btnEditorTabWrite');
    const btnPrev = document.getElementById('btnEditorTabPreview');
    const textarea = document.getElementById('editorTextarea');
    const preview = document.getElementById('editorPreviewPane');
    const toolbar = document.getElementById('editorToolbar');
    const statusText = document.getElementById('editorStatusText');
    const titleEl = document.getElementById('editorModalTitle');
    const badgeEl = document.getElementById('editorBadgeText');
    const filename = (activeEditingPath || '').split('/').pop();

    if (btnWrite) btnWrite.classList.toggle('active', tab === 'write');
    if (btnPrev) btnPrev.classList.toggle('active', tab === 'preview');

    if (tab === 'write') {
        if (textarea) textarea.style.display = 'block';
        if (preview) preview.style.display = 'none';
        if (toolbar) toolbar.style.display = 'flex';
        if (badgeEl) {
            badgeEl.textContent = isQuickstartDescEditorActive
                ? '📝 DESCRIÇÃO DO PROJETO'
                : (isQuickstartSpecsEditorActive ? '📄 SPECS & REQUISITOS' : '✏️ EDITOR INTEGRADO');
        }
        if (titleEl && filename) titleEl.textContent = `Editando: ${filename}`;
        if (statusText) statusText.innerHTML = (isQuickstartDescEditorActive || isQuickstartSpecsEditorActive)
            ? '<span class="status-dot" style="background:#6366f1"></span> Editando documento (Ctrl+S para concluir)'
            : '<span class="status-dot" style="background:#10b981"></span> Modo de Edição (Ctrl+S para salvar)';
        if (textarea) {
            if (textarea.selectionStart === textarea.value.length && textarea.value.length > 0) {
                textarea.setSelectionRange(0, 0);
            }
            textarea.focus({ preventScroll: true });
            textarea.scrollTop = 0;
            if (textarea.parentElement) textarea.parentElement.scrollTop = 0;
        }
    } else {
        if (textarea) textarea.style.display = 'none';
        if (preview) {
            preview.style.display = 'block';
            preview.scrollTop = 0;
            const val = textarea ? textarea.value : '';
            const html = window.VAULT && window.VAULT.renderMarkdown
                ? window.VAULT.renderMarkdown(val, activeEditingPath)
                : `<pre>${val.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</pre>`;
            preview.innerHTML = `<div class="doc-preview-inner">${html}</div>`;
        }
        if (toolbar) toolbar.style.display = 'none';
        if (badgeEl) {
            badgeEl.textContent = isQuickstartDescEditorActive
                ? '👁️ PRÉ-VISUALIZAÇÃO DESCRIÇÃO'
                : (isQuickstartSpecsEditorActive ? '👁️ PRÉ-VISUALIZAÇÃO SPECS' : '👁️ PRÉ-VISUALIZAÇÃO');
        }
        if (titleEl && filename) titleEl.textContent = `Visualizando: ${filename}`;
        if (statusText) statusText.innerHTML = '<span class="status-dot" style="background:#10b981"></span> Modo de Pré-visualização (clique em "Escrever" para editar)';
    }
}

function insertEditorSyntax(type) {
    const textarea = document.getElementById('editorTextarea');
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const sel = textarea.value.substring(start, end);
    let insert = '';
    let cursorOffset = 0;

    switch (type) {
        case 'h2':
            insert = `\n## ${sel || 'Título'}\n`;
            cursorOffset = insert.length;
            break;
        case 'h3':
            insert = `\n### ${sel || 'Subtítulo'}\n`;
            cursorOffset = insert.length;
            break;
        case 'bold':
            insert = `**${sel || 'texto em negrito'}**`;
            cursorOffset = insert.length;
            break;
        case 'italic':
            insert = `*${sel || 'texto em itálico'}*`;
            cursorOffset = insert.length;
            break;
        case 'bullet':
            insert = `\n- ${sel || 'Item da lista'}`;
            cursorOffset = insert.length;
            break;
        case 'task':
            insert = `\n- [ ] ${sel || 'Nova tarefa'}`;
            cursorOffset = insert.length;
            break;
        case 'code':
            insert = sel ? `\`${sel}\`` : `\n\`\`\`javascript\n// seu código aqui\n\`\`\`\n`;
            cursorOffset = insert.length;
            break;
        case 'quote':
            insert = `\n> ${sel || 'Citação ou nota de governança'}\n`;
            cursorOffset = insert.length;
            break;
    }

    textarea.value = textarea.value.substring(0, start) + insert + textarea.value.substring(end);
    textarea.selectionStart = textarea.selectionEnd = start + cursorOffset;
    textarea.focus();
}

async function saveFileContent() {
    if (!activeEditingPath) return;

    const textarea = document.getElementById('editorTextarea');
    const btnSave = document.getElementById('btnSaveFile');
    const statusText = document.getElementById('editorStatusText');
    const content = textarea ? textarea.value : '';

    if (!isLocalEnvironment()) {
        showOnlineDemoNotice('salvar alterações diretamente no disco rígido');
        if (statusText) {
            statusText.innerHTML = `<span class="status-dot snapshot"></span> 🌐 Modo Demo: edições não são salvas no disco em produção.`;
        }
        return;
    }

    if (btnSave) {
        btnSave.disabled = true;
        btnSave.innerHTML = '<span class="status-dot snapshot"></span> Salvando no disco...';
    }

    try {
        const res = await fetch('/api/file/save', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                path: activeEditingPath,
                content: content
            })
        });

        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Erro ao salvar arquivo.');

        if (statusText) {
            statusText.innerHTML = `<span class="status-dot" style="background:#10b981"></span> ✓ Salvo no disco às ${new Date().toLocaleTimeString('pt-BR')}`;
        }

        if (btnSave) {
            btnSave.innerHTML = '<span>✓ Salvo!</span>';
            setTimeout(() => {
                btnSave.disabled = false;
                btnSave.innerHTML = '<span>💾 Salvar no Disco</span>';
            }, 1200);
        }

        // Executa callback se houver
        if (typeof onEditorSavedCallback === 'function') {
            onEditorSavedCallback(content);
        }

        // Notifica o Vault para atualizar arquivos locais se necessário
        if (window.VAULT && window.VAULT.data && window.VAULT.data.files) {
            const targetFile = window.VAULT.data.files.find(f => f.path === activeEditingPath);
            if (targetFile) targetFile.content = content;
        }

    } catch (err) {
        alert('Erro ao salvar no disco: ' + err.message);
        if (btnSave) {
            btnSave.disabled = false;
            btnSave.innerHTML = '<span>💾 Salvar no Disco</span>';
        }
        if (statusText) {
            statusText.innerHTML = `<span class="status-dot" style="background:#ef4444"></span> Erro ao salvar: ${err.message}`;
        }
    }
}

function closeFileEditor() {
    if (isQuickstartDescEditorActive) {
        applyExpandedDescEditor();
        return;
    }
    if (isQuickstartSpecsEditorActive) {
        applyExpandedSpecsEditor();
        return;
    }
    if (isQuickstartEditorActive) {
        closeExpandedContractModal();
        return;
    }
    const modal = document.getElementById('fileEditorModal');
    if (modal) {
        modal.classList.remove('on-top');
        modal.style.display = 'none';
        const qsModal = document.getElementById('quickstartModal');
        const isQsOpen = qsModal && qsModal.style.display !== 'none';
        document.body.style.overflow = isQsOpen ? 'hidden' : '';
    }
}

async function requestCloseFileEditor() {
    const modal = document.getElementById('fileEditorModal');
    if (!modal || modal.style.display === 'none') return;

    if (isQuickstartDescEditorActive) {
        const textarea = document.getElementById('editorTextarea');
        const origDesc = document.getElementById('qsNewDesc')?.value || '';
        const isDirty = textarea && textarea.value.trim() !== origDesc.trim();
        if (isDirty) {
            const discard = await showBrainConfirm({
                title: 'Descartar alterações na descrição?',
                icon: '⚠️',
                message: 'Você possui alterações não aplicadas no editor de descrição. Deseja realmente descartar?',
                okText: 'Descartar',
                cancelText: 'Continuar Editando',
                type: 'warning'
            });
            if (!discard) return;
        }
        closeExpandedDescEditor();
        return;
    }

    if (isQuickstartSpecsEditorActive) {
        const textarea = document.getElementById('editorTextarea');
        const origSpecs = document.getElementById('qsPasteTextarea')?.value || '';
        const isDirty = textarea && textarea.value.trim() !== origSpecs.trim();
        if (isDirty) {
            const discard = await showBrainConfirm({
                title: 'Descartar alterações nas especificações?',
                icon: '⚠️',
                message: 'Você possui alterações não aplicadas nas especificações. Deseja realmente descartar?',
                okText: 'Descartar',
                cancelText: 'Continuar Editando',
                type: 'warning'
            });
            if (!discard) return;
        }
        closeExpandedSpecsEditor();
        return;
    }

    if (isQuickstartEditorActive) {
        const discard = await showBrainConfirm({
            title: 'Descartar edições do contrato?',
            icon: '⚠️',
            message: 'Deseja fechar o editor do contrato sem salvar as alterações?',
            okText: 'Fechar sem salvar',
            cancelText: 'Continuar Editando',
            type: 'warning'
        });
        if (!discard) return;
        closeExpandedContractModal();
        return;
    }

    const discard = await showBrainConfirm({
        title: 'Fechar editor de arquivo?',
        icon: '⚠️',
        message: 'Deseja fechar o editor? Alterações não salvas no disco serão descartadas.',
        okText: 'Fechar sem salvar',
        cancelText: 'Continuar Editando',
        type: 'warning'
    });
    if (discard) {
        modal.classList.remove('on-top');
        modal.style.display = 'none';
        const qsModal = document.getElementById('quickstartModal');
        const isQsOpen = qsModal && qsModal.style.display !== 'none';
        document.body.style.overflow = isQsOpen ? 'hidden' : '';
    }
}
window.requestCloseFileEditor = requestCloseFileEditor;

function handleEditorBackdropClick(e) {
    // Backdrop estático: não fecha o editor ao clicar fora. Oferece feedback visual.
    if (e.target && e.target.id === 'fileEditorModal') {
        triggerModalStaticFeedback(e.target);
    }
}

/* ═══════════════════════════════════════════════════
   RESEARCH LAB — CONTROLLERS & IA INTERACTIONS
   ═══════════════════════════════════════════════════ */

function escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

let currentResearchesList = [];
let activeResearchSlug = null;
let lastRefinedPromptText = '';


/**
 * Renderiza a aba principal do Research Lab
 */
async function renderProjectResearchTab() {
    const container = document.getElementById('pwResearchContent');
    if (!container || !currentProject) return;

    container.innerHTML = `
        <div style="text-align:center; padding: 40px 20px; color: var(--text-tertiary);">
            <div class="ai-sparkles" style="font-size:32px; margin-bottom:12px; display:inline-block;">🔬</div>
            <div>Carregando laboratório de conhecimento e inteligência...</div>
        </div>
    `;

    try {
        // Busca pesquisas e status da IA em paralelo
        const [researchRes, aiStatusRes] = await Promise.all([
            fetch(`/api/projects/${encodeURIComponent(currentProject)}/research`),
            fetch('/api/ai/status')
        ]);

        const researchData = researchRes.ok ? await researchRes.json() : { researches: [] };
        const aiStatus = aiStatusRes.ok ? await aiStatusRes.json() : { ready: false, model: 'openai/gpt-oss-120b' };

        currentResearchesList = researchData.researches || [];

        // Atualiza pílula da aba
        const tabBadge = document.getElementById('pwResearchTabBadge');
        if (tabBadge) {
            tabBadge.textContent = currentResearchesList.length;
            tabBadge.style.display = currentResearchesList.length > 0 ? 'inline-block' : 'none';
        }

        // Calcula métricas
        let totalKnowledge = 0;
        let totalActionable = 0;
        currentResearchesList.forEach(r => {
            totalKnowledge += (r.knowledgeFiles || []).length;
            totalActionable += (r.actionableFiles || []).length;
        });

        // Monta o Hero Banner dinâmico com o provedor de IA ativo
        const activeProvName = window.AI_GATEWAY_CONFIG?.providerName || aiStatus.providerName || (aiStatus.provider ? aiStatus.provider.toUpperCase() : 'IA');
        const activeModelName = window.AI_GATEWAY_CONFIG?.model || aiStatus.model || 'Ativo';
        const isReady = (aiStatus.configured !== false && aiStatus.ready !== false && (aiStatus.hasKey || aiStatus.provider === 'ollama' || aiStatus.configured));

        const aiBadgeHtml = isReady
            ? `<span class="rl-ai-status-pill rl-ai-clickable" onclick="openAiSettingsModal()" role="button" tabindex="0" title="IA Conectada: ${escapeHtml(activeProvName)} (${escapeHtml(activeModelName)}). Clique para alternar ou configurar."><span class="pulse-dot"></span> ${escapeHtml(activeProvName)} Conectado (${escapeHtml(activeModelName)}) <span class="ai-pill-gear">⚙️</span></span>`
            : `<span class="rl-ai-status-pill rl-ai-clickable rl-ai-missing" onclick="openAiSettingsModal()" role="button" tabindex="0" style="border-color:rgba(245,158,11,0.3); color:#fcd34d;" title="Chave ${escapeHtml(activeProvName)} ausente no .env. Clique para configurar."><span class="pulse-dot" style="background:#f59e0b; box-shadow:0 0 8px #f59e0b;"></span> Chave ${escapeHtml(activeProvName)} Ausente (.env) <span class="ai-pill-gear">⚙️</span></span>`;

        let html = `
            <!-- Hero Banner do Research Lab -->
            <div class="rl-hero-banner">
                <div class="rl-hero-content">
                    <div class="rl-hero-text">
                        <div class="rl-hero-badge-row">
                            <span class="rl-hero-badge">🔬 LABORATÓRIO DE CONHECIMENTO</span>
                            ${aiBadgeHtml}
                        </div>
                        <h2 class="rl-hero-title">
                            <span>Laboratório de Pesquisa Autônoma</span>
                        </h2>
                        <p class="rl-hero-desc">
                            Pesquise temas profundos, consulte a IA conectada para refinar briefings com o contexto real de <strong>${escapeHtml(currentProject)}</strong>, decomponha em subtópicos e catalogue tudo em arquivos <code>.md</code> de conhecimento e ação.
                        </p>
                    </div>
                    <button class="btn-new-research-glow" onclick="openResearchModal()">
                        <span class="ai-sparkles">✨</span>
                        <span>Nova Pesquisa no Lab</span>
                    </button>
                </div>
            </div>

            <!-- Métricas Rápidas -->
            <div class="rl-metrics-row">
                <div class="rl-metric-card">
                    <div class="rl-metric-icon">🔬</div>
                    <div>
                        <div class="rl-metric-val">${currentResearchesList.length}</div>
                        <div class="rl-metric-lbl">Pesquisas Ativas</div>
                    </div>
                </div>
                <div class="rl-metric-card">
                    <div class="rl-metric-icon">📘</div>
                    <div>
                        <div class="rl-metric-val">${totalKnowledge}</div>
                        <div class="rl-metric-lbl">Docs em knowledge/</div>
                    </div>
                </div>
                <div class="rl-metric-card">
                    <div class="rl-metric-icon">🛠️</div>
                    <div>
                        <div class="rl-metric-val">${totalActionable}</div>
                        <div class="rl-metric-lbl">Specs em actionable/</div>
                    </div>
                </div>
                <div class="rl-metric-card">
                    <div class="rl-metric-icon">⚡</div>
                    <div>
                        <div class="rl-metric-val">~1.5s</div>
                        <div class="rl-metric-lbl">Latência de Inferência (${escapeHtml(activeProvName)})</div>
                    </div>
                </div>
            </div>
        `;

        // Renderiza lista de pesquisas ou empty state
        if (currentResearchesList.length === 0) {
            html += `
                <div class="rl-empty-state">
                    <div class="rl-empty-orb">🔬</div>
                    <h3 class="rl-empty-title">Nenhum laboratório criado para este projeto ainda</h3>
                    <p class="rl-empty-desc">
                        Crie pesquisas autônomas para mapear tecnologias, arquiteturas, padrões de projeto ou regras de negócio complexas. A IA gerará a documentação estruturada diretamente no disco.
                    </p>

                    <div class="rl-quick-prompts-title">💡 Ideias rápidas para começar agora</div>
                    <div class="rl-quick-prompts-grid">
                        <button type="button" class="rl-quick-prompt-btn" onclick="startQuickResearch('Arquitetura de Microsserviços e Event-Driven com Filas', 'Quero mapear os melhores padrões para mensageria resiliente, filas RabbitMQ/Kafka, idempotência e dead-letter queues adaptadas para nossa stack.')">
                            ⚡ Arquitetura Event-Driven & Filas
                        </button>
                        <button type="button" class="rl-quick-prompt-btn" onclick="startQuickResearch('Segurança, JWT com Refresh Tokens e OAuth2', 'Pesquise sobre as melhores práticas de autenticação segura, rotação de chaves JWT, prevenção de replay attacks e proteção contra vazamento.')">
                            🛡️ Autenticação Segura & Tokens
                        </button>
                        <button type="button" class="rl-quick-prompt-btn" onclick="startQuickResearch('Estratégias de Caching Distribuído e Resiliência', 'Quero entender padrões de caching distribuído (Cache-Aside, Write-Through), estratégias de invalidação, controle de concorrência e Redis.')">
                            🚀 Caching Distribuído & Redis
                        </button>
                    </div>

                    <button class="btn btn-primary" onclick="openResearchModal()" style="padding: 12px 24px; font-weight:700;">
                        ✨ Criar Primeira Pesquisa com IA
                    </button>
                </div>
            `;
        } else {
            html += renderResearchExplorerShellHtml();
        }

        container.innerHTML = html;
        if (currentResearchesList.length > 0) {
            updateResearchExplorerView();
        }

    } catch (err) {
        console.error('Erro ao renderizar aba de pesquisa:', err);
        container.innerHTML = `
            <div class="pw-card" style="border-color: var(--danger);">
                <h3 style="color:var(--danger)">Erro ao carregar o Research Lab</h3>
                <p>${escapeHtml(err.message)}</p>
                <button class="btn btn-secondary" onclick="renderProjectResearchTab()">Tentar Novamente</button>
            </div>
        `;
    }
}

/**
 * Renderiza o HTML de um Card de Pesquisa individual com as 5 melhorias visuais
 */
const rlExplorerState = {
    viewMode: (function () {
        try {
            const saved = localStorage.getItem('asb_research_view_mode');
            return saved === 'list' ? 'list' : 'cards';
        } catch (_) { return 'cards'; }
    })(),
    query: '',
    status: 'all',
    layer: 'all',
    sort: 'recent'
};

function getResearchItemInfo(r) {
    const isEn = typeof getActiveCockpitLang === 'function' && getActiveCockpitLang() === 'en';
    const meta = r.meta || {};
    const topic = r.topic || meta.topic || r.slug;
    const definition = r.definition || meta.definition || (isEn ? 'No definition set.' : 'Sem definição cadastrada.');
    const history = meta.definitionHistory || [];
    const versionNum = history.length > 0 ? history.length : 1;
    const knowledgeCount = (r.knowledgeFiles || []).length;
    const actionableCount = (r.actionableFiles || []).length;
    const diskSubtopicDocs = knowledgeCount + actionableCount;
    const plannedSubtopics = (meta.subtopics || []).length;
    const isFailed = r.status === 'failed';
    const isPartial = isFailed || (r.status !== 'completed' && diskSubtopicDocs > 0 && (plannedSubtopics === 0 || diskSubtopicDocs < plannedSubtopics));
    const totalDocs = diskSubtopicDocs + (r.hasOverview ? 1 : 0);
    const sizeNum = parseFloat(r.totalSizeKb) || 0;
    const sizeFormatted = sizeNum > 0 ? `${r.totalSizeKb} KB` : '0 KB';
    const statusKey = r.status === 'completed' ? 'completed' : (isPartial ? 'partial' : 'active');
    const progressPct = r.status === 'completed'
        ? 100
        : (plannedSubtopics > 0 ? Math.min(99, Math.round((diskSubtopicDocs / plannedSubtopics) * 100)) : (diskSubtopicDocs > 0 ? 50 : 0));

    const statusBadgeClass = statusKey === 'completed' ? 'completed' : (statusKey === 'partial' ? 'partial' : '');
    const statusBadgeText = statusKey === 'completed'
        ? (isEn ? '✓ Done' : '✓ Concluído')
        : (statusKey === 'partial'
            ? `⚠️ ${isEn ? 'Partial' : 'Parcial'}${plannedSubtopics > 0 ? ` (${diskSubtopicDocs}/${plannedSubtopics})` : ''}`
            : (isEn ? '🟢 Active' : '🟢 Ativo'));

    const primaryActionIcon = statusKey === 'completed' ? '🔄' : '▶️';
    const primaryActionLabel = statusKey === 'completed'
        ? (isEn ? 'Update' : 'Atualizar')
        : (statusKey === 'partial' ? (isEn ? 'Resume' : 'Retomar') : (isEn ? 'Run Now' : 'Pesquisar'));

    const updatedMs = Date.parse(meta.updatedAt || meta.createdAt || r.updatedAt || '') || 0;

    return {
        isEn, meta, topic, definition, versionNum,
        knowledgeCount, actionableCount, diskSubtopicDocs, plannedSubtopics,
        isFailed, isPartial, totalDocs, sizeNum, sizeFormatted,
        statusKey, statusBadgeClass, statusBadgeText, progressPct,
        primaryActionIcon, primaryActionLabel, updatedMs
    };
}

function getFilteredResearchesList() {
    const q = (rlExplorerState.query || '').trim().toLowerCase();
    const list = (currentResearchesList || []).filter(r => {
        const info = getResearchItemInfo(r);
        if (rlExplorerState.status !== 'all' && info.statusKey !== rlExplorerState.status) return false;
        if (rlExplorerState.layer === 'knowledge' && info.knowledgeCount === 0) return false;
        if (rlExplorerState.layer === 'actionable' && info.actionableCount === 0) return false;
        if (rlExplorerState.layer === 'empty' && info.totalDocs > 0) return false;
        if (q) {
            const subtopicsText = ((info.meta.subtopics || []).map(s => s.title || s.slug || '').join(' '));
            const filesText = [...(r.knowledgeFiles || []), ...(r.actionableFiles || [])].join(' ');
            const haystack = `${info.topic} ${r.slug} ${info.definition} ${subtopicsText} ${filesText}`.toLowerCase();
            if (!haystack.includes(q)) return false;
        }
        return true;
    });

    list.sort((a, b) => {
        const ia = getResearchItemInfo(a);
        const ib = getResearchItemInfo(b);
        switch (rlExplorerState.sort) {
            case 'name-asc':
                return ia.topic.localeCompare(ib.topic, undefined, { sensitivity: 'base' });
            case 'docs-desc':
                return ib.totalDocs - ia.totalDocs || ia.topic.localeCompare(ib.topic);
            case 'size-desc':
                return ib.sizeNum - ia.sizeNum || ia.topic.localeCompare(ib.topic);
            case 'partial-first': {
                const rank = k => (k === 'partial' ? 0 : k === 'active' ? 1 : 2);
                return rank(ia.statusKey) - rank(ib.statusKey) || ib.updatedMs - ia.updatedMs;
            }
            case 'recent':
            default:
                return ib.updatedMs - ia.updatedMs || ia.topic.localeCompare(ib.topic);
        }
    });
    return list;
}

function renderResearchExplorerShellHtml() {
    const isEn = typeof getActiveCockpitLang === 'function' && getActiveCockpitLang() === 'en';
    const total = currentResearchesList.length;
    const isList = rlExplorerState.viewMode === 'list';

    return `
        <div class="rl-explorer-bar">
            <div class="rl-explorer-top">
                <div class="rl-search-wrap">
                    <span class="rl-search-icon">🔍</span>
                    <input type="text" id="rlSearchInput" class="rl-search-input"
                        value="${escapeHtml(rlExplorerState.query)}"
                        placeholder="${isEn ? 'Search by topic, prompt, subtopic or file... (Press / to focus)' : 'Buscar por tema, prompt, subtópico ou arquivo... (Pressione / para focar)'}"
                        oninput="onResearchSearchInput(this.value)" autocomplete="off" spellcheck="false">
                    <button type="button" id="rlSearchClear" class="rl-search-clear" onclick="onResearchSearchInput('')" style="display:${rlExplorerState.query ? 'inline-flex' : 'none'};" title="${isEn ? 'Clear search' : 'Limpar busca'}">✕</button>
                    <kbd class="rl-search-kbd">/</kbd>
                </div>
                <div class="rl-explorer-right">
                    <span id="rlExplorerCount" class="rl-explorer-count"></span>
                    <div class="rl-view-toggle" role="group" aria-label="${isEn ? 'View mode' : 'Modo de visualização'}">
                        <button type="button" id="rlBtnViewCards" class="rl-view-btn ${!isList ? 'active' : ''}" onclick="setResearchViewMode('cards')" title="${isEn ? 'Cards view' : 'Visualização em Cards'}">⊞ ${isEn ? 'Cards' : 'Cards'}</button>
                        <button type="button" id="rlBtnViewList" class="rl-view-btn ${isList ? 'active' : ''}" onclick="setResearchViewMode('list')" title="${isEn ? 'Compact list view' : 'Visualização em Lista Compacta'}">☰ ${isEn ? 'List' : 'Lista'}</button>
                    </div>
                </div>
            </div>
            <div class="rl-explorer-filters">
                <label class="rl-filter-group">
                    <span class="rl-filter-lbl">🚦 ${isEn ? 'STATUS' : 'STATUS'}</span>
                    <select id="rlFilterStatus" class="rl-filter-select" onchange="onResearchFilterChange('status', this.value)">
                        <option value="all" ${rlExplorerState.status === 'all' ? 'selected' : ''}>${isEn ? `All Status (${total})` : `Todos os Status (${total})`}</option>
                        <option value="completed" ${rlExplorerState.status === 'completed' ? 'selected' : ''}>${isEn ? '✓ Done' : '✓ Concluído'}</option>
                        <option value="partial" ${rlExplorerState.status === 'partial' ? 'selected' : ''}>${isEn ? '⚠️ Partial' : '⚠️ Parcial'}</option>
                        <option value="active" ${rlExplorerState.status === 'active' ? 'selected' : ''}>${isEn ? '🟢 Active' : '🟢 Ativo'}</option>
                    </select>
                </label>
                <label class="rl-filter-group">
                    <span class="rl-filter-lbl">📚 ${isEn ? 'LAYERS' : 'CAMADAS'}</span>
                    <select id="rlFilterLayer" class="rl-filter-select" onchange="onResearchFilterChange('layer', this.value)">
                        <option value="all" ${rlExplorerState.layer === 'all' ? 'selected' : ''}>${isEn ? 'All Layers' : 'Todas as Camadas'}</option>
                        <option value="knowledge" ${rlExplorerState.layer === 'knowledge' ? 'selected' : ''}>${isEn ? '📘 With knowledge/' : '📘 Com knowledge/'}</option>
                        <option value="actionable" ${rlExplorerState.layer === 'actionable' ? 'selected' : ''}>${isEn ? '🛠️ With actionable/' : '🛠️ Com actionable/'}</option>
                        <option value="empty" ${rlExplorerState.layer === 'empty' ? 'selected' : ''}>${isEn ? 'No files yet' : 'Sem arquivos ainda'}</option>
                    </select>
                </label>
                <label class="rl-filter-group">
                    <span class="rl-filter-lbl">⇅ ${isEn ? 'SORT' : 'ORDENAR'}</span>
                    <select id="rlFilterSort" class="rl-filter-select" onchange="onResearchFilterChange('sort', this.value)">
                        <option value="recent" ${rlExplorerState.sort === 'recent' ? 'selected' : ''}>${isEn ? 'Most recent' : 'Mais recentes'}</option>
                        <option value="name-asc" ${rlExplorerState.sort === 'name-asc' ? 'selected' : ''}>${isEn ? 'Name (A → Z)' : 'Nome (A → Z)'}</option>
                        <option value="docs-desc" ${rlExplorerState.sort === 'docs-desc' ? 'selected' : ''}>${isEn ? 'Most files' : 'Mais arquivos'}</option>
                        <option value="size-desc" ${rlExplorerState.sort === 'size-desc' ? 'selected' : ''}>${isEn ? 'Largest size (KB)' : 'Maior tamanho (KB)'}</option>
                        <option value="partial-first" ${rlExplorerState.sort === 'partial-first' ? 'selected' : ''}>${isEn ? 'Partial first' : 'Parciais primeiro'}</option>
                    </select>
                </label>
            </div>
        </div>
        <div id="rlExplorerItems"></div>
    `;
}

function onResearchSearchInput(val) {
    rlExplorerState.query = val || '';
    const input = document.getElementById('rlSearchInput');
    if (input && input.value !== rlExplorerState.query) input.value = rlExplorerState.query;
    const clearBtn = document.getElementById('rlSearchClear');
    if (clearBtn) clearBtn.style.display = rlExplorerState.query ? 'inline-flex' : 'none';
    updateResearchExplorerView();
}

function onResearchFilterChange(key, val) {
    rlExplorerState[key] = val;
    updateResearchExplorerView();
}

function setResearchViewMode(mode) {
    rlExplorerState.viewMode = mode === 'list' ? 'list' : 'cards';
    try { localStorage.setItem('asb_research_view_mode', rlExplorerState.viewMode); } catch (_) {}
    const btnC = document.getElementById('rlBtnViewCards');
    const btnL = document.getElementById('rlBtnViewList');
    if (btnC) btnC.classList.toggle('active', rlExplorerState.viewMode === 'cards');
    if (btnL) btnL.classList.toggle('active', rlExplorerState.viewMode === 'list');
    updateResearchExplorerView();
}

function clearResearchFilters() {
    rlExplorerState.query = '';
    rlExplorerState.status = 'all';
    rlExplorerState.layer = 'all';
    const inp = document.getElementById('rlSearchInput');
    if (inp) inp.value = '';
    const clr = document.getElementById('rlSearchClear');
    if (clr) clr.style.display = 'none';
    const st = document.getElementById('rlFilterStatus');
    if (st) st.value = 'all';
    const ly = document.getElementById('rlFilterLayer');
    if (ly) ly.value = 'all';
    updateResearchExplorerView();
}

function updateResearchExplorerView() {
    const itemsEl = document.getElementById('rlExplorerItems');
    if (!itemsEl) return;
    const isEn = typeof getActiveCockpitLang === 'function' && getActiveCockpitLang() === 'en';
    const total = currentResearchesList.length;
    const filtered = getFilteredResearchesList();

    const countEl = document.getElementById('rlExplorerCount');
    if (countEl) {
        if (filtered.length === total) {
            countEl.innerHTML = isEn
                ? `Total: <strong>${total}</strong> ${total === 1 ? 'research lab' : 'research labs'}`
                : `Total de <strong>${total}</strong> ${total === 1 ? 'pesquisa' : 'pesquisas'}`;
        } else {
            countEl.innerHTML = isEn
                ? `Showing <strong>${filtered.length}</strong> of <strong>${total}</strong>`
                : `Exibindo <strong>${filtered.length}</strong> de <strong>${total}</strong>`;
        }
    }

    if (filtered.length === 0) {
        itemsEl.innerHTML = `
            <div class="rl-no-results">
                <div style="font-size:28px; margin-bottom:8px;">🔎</div>
                <div style="font-weight:700; color:#e2e8f0; margin-bottom:4px;">${isEn ? 'No research labs match your filters' : 'Nenhuma pesquisa encontrada com esses filtros'}</div>
                <div style="font-size:13px; color:#94a3b8; margin-bottom:14px;">${isEn ? 'Try another term or reset the active filters.' : 'Tente outro termo ou limpe os filtros ativos.'}</div>
                <button type="button" class="btn btn-secondary" onclick="clearResearchFilters()">${isEn ? 'Clear filters' : 'Limpar filtros'}</button>
            </div>
        `;
        return;
    }

    if (rlExplorerState.viewMode === 'list') {
        itemsEl.innerHTML = `
            <div class="rl-list">
                ${filtered.map(r => renderResearchListRowHtml(r)).join('')}
            </div>
        `;
    } else {
        itemsEl.innerHTML = `
            <div class="rl-grid rl-grid-clean">
                ${filtered.map(r => renderResearchCardHtml(r)).join('')}
            </div>
        `;
    }
}

document.addEventListener('keydown', function (e) {
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = (document.activeElement && document.activeElement.tagName || '').toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select' || (document.activeElement && document.activeElement.isContentEditable)) return;
    const rlInput = document.getElementById('rlSearchInput');
    if (rlInput && rlInput.offsetParent !== null) {
        e.preventDefault();
        rlInput.focus();
    }
});

function stripMarkdownPreview(text) {
    return String(text || '')
        .replace(/^#{1,6}\s+/gm, '')
        .replace(/\*\*(.*?)\*\*/g, '$1')
        .replace(/__(.*?)__/g, '$1')
        .replace(/\*(.*?)\*/g, '$1')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/^\s*[-*>]\s+/gm, '')
        .replace(/\s+/g, ' ')
        .trim();
}

/**
 * Renderiza o HTML de um Card Clean de Pesquisa
 */
function renderResearchCardHtml(r) {
    const info = getResearchItemInfo(r);
    const safeSlug = escapeHtml(r.slug);
    const safeTopic = escapeHtml(info.topic);
    const safeTopicJs = safeTopic.replace(/'/g, "\\'");
    const cleanDef = stripMarkdownPreview(info.definition);
    const safeDef = escapeHtml(cleanDef);
    const safeDefJs = safeDef.replace(/'/g, "\\'");
    const fullPath = `projects/${escapeHtml(currentProject)}/RESEARCH/${safeSlug}`;
    const openPrimaryDoc = r.hasOverview ? `openOverviewDoc('${safeSlug}')` : `openDecomposeModal('${safeSlug}')`;

    const statusLabelClean = info.statusKey === 'completed'
        ? (info.isEn ? 'Completed' : 'Concluído')
        : (info.statusKey === 'partial'
            ? `${info.isEn ? 'Partial' : 'Parcial'}${info.plannedSubtopics > 0 ? ` · ${info.diskSubtopicDocs}/${info.plannedSubtopics}` : ''}`
            : (info.isEn ? 'Active' : 'Ativo'));

    const ctaSymbol = info.statusKey === 'completed' ? '↻' : '▶';

    return `
        <div class="rl-card rl-card-clean rl-state-${info.statusKey}" id="card-research-${safeSlug}">
            <div class="rl-card-shimmer-bar" id="shimmer-research-${safeSlug}"></div>

            <div class="rl-clean-body">
                <h3 class="rl-clean-title" onclick="${openPrimaryDoc}" title="${safeTopic} — ${fullPath}">${safeTopic}</h3>
                <p class="rl-clean-desc" title="${safeDef}">${safeDef}</p>

                <div class="rl-telemetry-row">
                    <div class="rl-telemetry-left">
                        <span class="rl-status-pill ${info.statusKey}" id="status-badge-${safeSlug}">
                            <span class="rl-status-led"></span>
                            <span>${statusLabelClean}</span>
                        </span>
                        <button type="button" class="rl-ver-tag" onclick="openPromptVivoModal('${safeSlug}')" title="${info.isEn ? 'Open Live Prompt history & editor' : 'Abrir histórico e editor do Prompt Vivo'}">
                            Prompt v${info.versionNum}
                        </button>
                    </div>
                    ${info.isPartial && info.plannedSubtopics > 0
                        ? `<span class="rl-telemetry-pct">${info.progressPct}%</span>`
                        : (info.statusKey === 'completed' ? `<span class="rl-telemetry-indexed">100%</span>` : '')}
                </div>

                ${info.isPartial && info.plannedSubtopics > 0 ? `
                    <div class="rl-clean-progress" title="${info.diskSubtopicDocs}/${info.plannedSubtopics} ${info.isEn ? 'subtopics generated' : 'subtópicos gerados'}">
                        <div class="rl-clean-progress-track"><div class="rl-clean-progress-fill" style="width:${info.progressPct}%"></div></div>
                    </div>
                ` : ''}

                <div class="rl-clean-metrics">
                    <button type="button" class="rl-metric-link" onclick="openDecomposeModal('${safeSlug}')" title="${info.isEn ? `Explore ${info.knowledgeCount} conceptual docs in knowledge/` : `Explorar ${info.knowledgeCount} arquivos em knowledge/`}">
                        <span class="rl-m-dot blue"></span><strong>${info.knowledgeCount}</strong> Knowledge
                    </button>
                    <span class="rl-clean-metric-sep">·</span>
                    <button type="button" class="rl-metric-link" onclick="openDecomposeModal('${safeSlug}')" title="${info.isEn ? `Explore ${info.actionableCount} practical specs in actionable/` : `Explorar ${info.actionableCount} specs em actionable/`}">
                        <span class="rl-m-dot emerald"></span><strong>${info.actionableCount}</strong> Actionable
                    </button>
                    <span class="rl-clean-metric-sep">·</span>
                    <span class="rl-clean-metric-meta" title="${info.isEn ? 'Total files and disk size' : 'Total de arquivos e tamanho em disco'}">${info.totalDocs} docs · ${info.sizeFormatted}</span>
                </div>
            </div>

            <div class="rl-clean-footer">
                <div class="rl-clean-footer-left">
                    <button type="button" class="rl-foot-icon" onclick="openPromptVivoModal('${safeSlug}')" title="${info.isEn ? 'Tune Live Prompt' : 'Ajustar Prompt Vivo'}">✏️</button>
                    <button type="button" class="rl-foot-icon" onclick="openDecomposeModal('${safeSlug}')" title="${info.isEn ? 'Subtopics & Files' : 'Subtópicos & Arquivos'}">🧩</button>
                    <button type="button" class="rl-foot-icon"
                        onclick="openOverviewDoc('${safeSlug}')"
                        onmouseenter="showOverviewPreview(event, '${safeSlug}', '${safeTopicJs}', '${safeDefJs}', ${info.knowledgeCount}, ${info.actionableCount}, '${info.sizeFormatted}')"
                        onmouseleave="hideOverviewPreview()"
                        title="${info.isEn ? 'Open OVERVIEW.md' : 'Abrir OVERVIEW.md'}">📄</button>
                    <button type="button" class="rl-foot-icon" onclick="switchProjectTab('graph')" title="${info.isEn ? 'View in 3D Neural Graph' : 'Ver no Grafo Neural 3D'}">🔮</button>
                    <button type="button" class="rl-foot-icon" onclick="openResearchFolderInExplorer('${safeSlug}')" title="${info.isEn ? 'Open folder in Explorer' : 'Abrir pasta no Explorer'}">📂</button>
                    <span class="rl-foot-divider" aria-hidden="true"></span>
                    <button type="button" class="rl-foot-icon danger" onclick="confirmDeleteResearchLab('${safeSlug}', '${safeTopicJs}')" title="${info.isEn ? 'Delete research lab' : 'Excluir laboratório de pesquisa'}">🗑️</button>
                </div>
                <button type="button" class="rl-foot-cta ${info.isPartial ? 'resume' : ''}" onclick="startResearchExecution('${safeSlug}')">
                    <span class="rl-cta-sym">${ctaSymbol}</span> ${info.primaryActionLabel}
                </button>
            </div>
        </div>
    `;
}

/**
 * Renderiza uma linha da Lista Compacta de Pesquisas
 */
function renderResearchListRowHtml(r) {
    const info = getResearchItemInfo(r);
    const safeSlug = escapeHtml(r.slug);
    const safeTopic = escapeHtml(info.topic);
    const safeTopicJs = safeTopic.replace(/'/g, "\\'");
    const cleanDef = stripMarkdownPreview(info.definition);
    const safeDef = escapeHtml(cleanDef);
    const safeDefJs = safeDef.replace(/'/g, "\\'");
    const fullPath = `projects/${escapeHtml(currentProject)}/RESEARCH/${safeSlug}`;
    const openPrimaryDoc = r.hasOverview ? `openOverviewDoc('${safeSlug}')` : `openDecomposeModal('${safeSlug}')`;

    const statusLabelClean = info.statusKey === 'completed'
        ? (info.isEn ? 'Completed' : 'Concluído')
        : (info.statusKey === 'partial'
            ? `${info.isEn ? 'Partial' : 'Parcial'}${info.plannedSubtopics > 0 ? ` · ${info.diskSubtopicDocs}/${info.plannedSubtopics}` : ''}`
            : (info.isEn ? 'Active' : 'Ativo'));

    const ctaSymbol = info.statusKey === 'completed' ? '↻' : '▶';

    return `
        <div class="rl-list-row rl-state-${info.statusKey}" id="card-research-${safeSlug}">
            <div class="rl-card-shimmer-bar" id="shimmer-research-${safeSlug}"></div>
            <div class="rl-row-main"
                onclick="${openPrimaryDoc}"
                onmouseenter="showOverviewPreview(event, '${safeSlug}', '${safeTopicJs}', '${safeDefJs}', ${info.knowledgeCount}, ${info.actionableCount}, '${info.sizeFormatted}')"
                onmouseleave="hideOverviewPreview()"
                title="${safeTopic} — ${fullPath}">
                <div class="rl-row-text">
                    <div class="rl-row-title">${safeTopic}</div>
                    <div class="rl-row-desc" title="${safeDef}">${safeDef}</div>
                </div>
            </div>
            <div class="rl-row-ver-col">
                <button type="button" class="rl-ver-tag rl-ver-tag-sm" onclick="openPromptVivoModal('${safeSlug}')" title="${info.isEn ? 'Edit Live Prompt' : 'Ajustar Prompt Vivo'}">v${info.versionNum}</button>
            </div>
            <div class="rl-row-status">
                <span class="rl-status-pill ${info.statusKey}" id="status-badge-${safeSlug}">
                    <span class="rl-status-led"></span>
                    <span>${statusLabelClean}</span>
                </span>
            </div>
            <div class="rl-row-metrics" title="${info.isEn ? 'Knowledge / Actionable / Size' : 'Knowledge / Actionable / Tamanho'}">
                <span class="rl-row-m-item"><span class="rl-m-dot blue"></span><strong>${info.knowledgeCount}</strong></span>
                <span class="rl-row-m-item"><span class="rl-m-dot emerald"></span><strong>${info.actionableCount}</strong></span>
                <span class="rl-row-size">${info.sizeFormatted}</span>
            </div>
            <div class="rl-row-actions">
                <button type="button" class="rl-foot-icon" onclick="openPromptVivoModal('${safeSlug}')" title="${info.isEn ? 'Tune Live Prompt' : 'Ajustar Prompt Vivo'}">✏️</button>
                <button type="button" class="rl-foot-icon" onclick="openDecomposeModal('${safeSlug}')" title="${info.isEn ? 'Subtopics & Files' : 'Subtópicos & Arquivos'}">🧩</button>
                <button type="button" class="rl-foot-icon" onclick="switchProjectTab('graph')" title="${info.isEn ? '3D Neural Graph' : 'Grafo Neural 3D'}">🔮</button>
                <button type="button" class="rl-foot-icon" onclick="openResearchFolderInExplorer('${safeSlug}')" title="${info.isEn ? 'Open folder' : 'Abrir pasta'}">📂</button>
                <span class="rl-foot-divider" aria-hidden="true"></span>
                <button type="button" class="rl-foot-icon danger" onclick="confirmDeleteResearchLab('${safeSlug}', '${safeTopicJs}')" title="${info.isEn ? 'Delete research lab' : 'Excluir laboratório'}">🗑️</button>
                <button type="button" class="rl-foot-cta rl-row-cta ${info.isPartial ? 'resume' : ''}" onclick="startResearchExecution('${safeSlug}')">
                    <span class="rl-cta-sym">${ctaSymbol}</span> ${info.primaryActionLabel}
                </button>
            </div>
        </div>
    `;
}

// ── Melhoria 4: Popover de Prévia Rápida do OVERVIEW.md ────────
let overviewPreviewTimeout = null;

function showOverviewPreview(e, slug, topic, definition, knowledgeCount, actionableCount, sizeFormatted) {
    clearTimeout(overviewPreviewTimeout);
    let popover = document.getElementById('rlOverviewPreviewPopover');
    if (!popover) {
        popover = document.createElement('div');
        popover.id = 'rlOverviewPreviewPopover';
        popover.className = 'rl-overview-preview-popover';
        document.body.appendChild(popover);
    }

    const shortDef = (definition && definition !== 'Sem definição cadastrada.')
        ? (definition.length > 130 ? definition.substring(0, 130) + '...' : definition)
        : 'Visão executiva e mapa neural consolidado dos tópicos deste laboratório.';

    popover.innerHTML = `
        <div class="rl-opp-header">
            <span class="rl-opp-badge">📄 OVERVIEW.md</span>
            <span class="rl-opp-topic">${escapeHtml(topic)}</span>
        </div>
        <div class="rl-opp-body">${escapeHtml(shortDef)}</div>
        <div class="rl-opp-footer">
            <span>📘 <strong>${knowledgeCount}</strong> knowledge</span>
            <span class="rl-opp-dot">•</span>
            <span>🛠️ <strong>${actionableCount}</strong> actionable</span>
            <span class="rl-opp-dot">•</span>
            <span>💾 <strong>${sizeFormatted}</strong></span>
        </div>
        <div class="rl-opp-hint">👆 Clique para abrir no Editor Markdown</div>
    `;

    const target = e.currentTarget || e.target;
    const rect = target.getBoundingClientRect();
    popover.style.display = 'block';

    const popWidth = 280;
    let left = rect.left + (rect.width / 2) - (popWidth / 2);
    if (left < 10) left = 10;
    if (left + popWidth > window.innerWidth - 10) left = window.innerWidth - popWidth - 10;

    let top = rect.top - popover.offsetHeight - 8;
    if (top < 10) {
        top = rect.bottom + 8;
    }

    popover.style.left = `${left}px`;
    popover.style.top = `${top}px`;
}

function hideOverviewPreview() {
    overviewPreviewTimeout = setTimeout(() => {
        const popover = document.getElementById('rlOverviewPreviewPopover');
        if (popover) popover.style.display = 'none';
    }, 150);
}

async function startResearchExecution(slug) {
    if (!currentProject || !slug) return;
    const research = (currentResearchesList || []).find(r => r.slug === slug);
    const topic = research ? (research.topic || research.meta?.topic || slug) : slug;

    // Melhoria 3: Ativa estado gerando no card de fundo
    const card = document.getElementById(`card-research-${slug}`);
    if (card) {
        card.classList.add('is-generating');
        const badge = document.getElementById(`status-badge-${slug}`);
        if (badge) {
            badge.className = 'rl-card-status-badge generating';
            badge.innerHTML = `<span class="rl-pulse-dot"></span> ⚡ Sintetizando...`;
        }
    }

    await startLiveResearchFromModal(slug, topic);
}



/**
 * Atalho rápido do empty state
 */
function startQuickResearch(topic, definition) {
    openResearchModal();
    const topicInput = document.getElementById('rlTopicInput');
    const defInput = document.getElementById('rlDefinitionInput');
    if (topicInput) topicInput.value = topic;
    if (defInput) defInput.value = definition;
}

/**
 * Abre o modal de criação de pesquisa
 */
function openResearchModal() {
    const modal = document.getElementById('researchModal');
    if (!modal) return;

    // Reseta form
    document.getElementById('rlCreateForm')?.reset();
    document.getElementById('rlRefineSplitView').style.display = 'none';
    document.getElementById('rlDecomposeResults').style.display = 'none';
    document.getElementById('rlDecomposeResults').innerHTML = '';

    const sub = document.getElementById('researchModalSub');
    if (sub) {
        sub.innerHTML = `A IA contextualizará sua pesquisa com os contratos e arquitetura de <strong>${escapeHtml(currentProject)}</strong>.`;
    }

    const statusEl = document.getElementById('rlModalStatus');
    if (statusEl) {
        statusEl.innerHTML = `<span class="status-dot snapshot"></span> Pronto para criar laboratório`;
    }

    const refineBtnText = document.querySelector('#btnAiRefine .ai-btn-text');
    if (refineBtnText) {
        const pName = window.AI_GATEWAY_CONFIG?.providerName || (window.AI_GATEWAY_CONFIG?.provider ? window.AI_GATEWAY_CONFIG.provider.toUpperCase() : '');
        refineBtnText.textContent = pName ? `Melhorar com IA (${pName})` : 'Melhorar com IA';
    }

    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
    setTimeout(() => document.getElementById('rlTopicInput')?.focus(), 100);
}

function closeResearchModal() {
    const modal = document.getElementById('researchModal');
    if (modal) {
        modal.style.display = 'none';
        document.body.style.overflow = '';
    }
}

function handleResearchBackdropClick(e) {
    if (e.target && e.target.id === 'researchModal') {
        triggerModalStaticFeedback(e.target);
    }
}

function applyTopicPreset(topicText) {
    const input = document.getElementById('rlTopicInput');
    if (input) {
        input.value = topicText;
        document.getElementById('rlDefinitionInput')?.focus();
    }
}

/**
 * Aciona o refinamento de prompt com IA Conectada ao Projeto
 */
async function triggerAiRefinePrompt() {
    const topic = (document.getElementById('rlTopicInput')?.value || '').trim();
    const rawPrompt = (document.getElementById('rlDefinitionInput')?.value || '').trim();
    const btn = document.getElementById('btnAiRefine');
    const statusEl = document.getElementById('rlModalStatus');

    if (!rawPrompt) {
        alert('Por favor, digite uma ideia ou intenção inicial no campo abaixo antes de pedir ajuda à IA.');
        document.getElementById('rlDefinitionInput')?.focus();
        return;
    }

    const activeProvName = window.AI_GATEWAY_CONFIG?.providerName || (window.AI_GATEWAY_CONFIG?.provider ? window.AI_GATEWAY_CONFIG.provider.toUpperCase() : 'IA');

    if (!isLocalEnvironment()) {
        showOnlineDemoNotice(`consultar a API de IA (${activeProvName})`);
        return;
    }

    if (btn) {
        btn.classList.add('loading');
        btn.querySelector('.ai-btn-text').textContent = `Consultando ${activeProvName}...`;
        btn.querySelector('.ai-spinner').style.display = 'inline-block';
    }

    if (statusEl) {
        statusEl.innerHTML = `<span class="pulse-dot"></span> ${escapeHtml(activeProvName)} analisando contexto de ${escapeHtml(currentProject)}...`;
    }

    try {
        const uiLang = getActiveCockpitLang();
        const res = await fetch('/api/ai/refine-prompt', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Brain-Lang': uiLang
            },
            body: JSON.stringify({
                prompt: rawPrompt,
                projectName: currentProject,
                topic: topic,
                lang: uiLang
            })
        });

        if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            const errObj = buildAiErrorFromResponse(
                res,
                errData,
                'Falha ao consultar a API de IA.',
                'Failed to query the AI API.'
            );
            markAiInferenceError(errObj, { context: 'refine-prompt' });
            if (res.status === 429 || res.status === 402 || errData.quotaExceeded) {
                const canAutoRetry = !!(errObj.autoRetry && errObj.autoRetry.enabled);
                if (!canAutoRetry) {
                    showQuotaExceededModal(errObj);
                }
                if (statusEl) {
                    statusEl.innerHTML = renderFriendlyAiErrorCard(errObj, {
                        onRetryClick: 'triggerAiRefinePrompt()'
                    });
                }
                return;
            }
            throw errObj;
        }

        const data = await res.json();
        if (window.AiAutoRetryManager) window.AiAutoRetryManager.recordProgress('triggerAiRefinePrompt()');
        lastRefinedPromptText = data.refinedPrompt || '';

        // Exibe no Split View
        document.getElementById('rlOriginalText').textContent = rawPrompt;
        document.getElementById('rlRefinedText').textContent = lastRefinedPromptText;
        document.getElementById('rlRefineSplitView').style.display = 'block';

        if (statusEl) {
            statusEl.innerHTML = `<span class="status-dot" style="background:#10b981"></span> Sugestão da IA pronta em ${data.inferenceMs || 1500}ms!`;
        }

        showSecondBrainToast('✨ Briefing enriquecido pela IA com base nos contratos do projeto!');

    } catch (err) {
        const friendly = normalizeClientAiError(err);
        if (statusEl) {
            statusEl.innerHTML = renderFriendlyAiErrorCard(friendly, {
                onRetryClick: 'triggerAiRefinePrompt()'
            });
        }
        showToast(`${friendly.icon} ${friendly.title}`, 'error', 6500);
    } finally {
        if (btn) {
            btn.classList.remove('loading');
            const pName = window.AI_GATEWAY_CONFIG?.providerName || (window.AI_GATEWAY_CONFIG?.provider ? window.AI_GATEWAY_CONFIG.provider.toUpperCase() : 'IA');
            btn.querySelector('.ai-btn-text').textContent = `Melhorar com IA (${pName})`;
            btn.querySelector('.ai-spinner').style.display = 'none';
        }
    }
}

function acceptRefinedPrompt() {
    if (!lastRefinedPromptText) return;
    const defInput = document.getElementById('rlDefinitionInput');
    if (defInput) defInput.value = lastRefinedPromptText;
    document.getElementById('rlRefineSplitView').style.display = 'none';
    showSecondBrainToast('✓ Sugestão da IA aplicada com sucesso ao Prompt Vivo!');
}

function acceptAndEditRefinedPrompt() {
    acceptRefinedPrompt();
    document.getElementById('rlDefinitionInput')?.focus();
}

function dismissRefinedPrompt() {
    document.getElementById('rlRefineSplitView').style.display = 'none';
}

/**
 * Pré-visualiza a decomposição de tópicos com IA antes de criar
 */
async function triggerPreviewDecompose() {
    const topic = (document.getElementById('rlTopicInput')?.value || '').trim();
    const definition = (document.getElementById('rlDefinitionInput')?.value || '').trim();
    const resultsContainer = document.getElementById('rlDecomposeResults');
    const btn = document.getElementById('btnPreviewDecompose');

    if (!topic || !definition) {
        alert('Preencha o tema e a intenção da pesquisa antes de visualizar a decomposição.');
        return;
    }

    if (btn) {
        btn.disabled = true;
        btn.querySelector('span:first-child').textContent = 'Decompondo com IA...';
        btn.querySelector('.ai-spinner').style.display = 'inline-block';
    }

    try {
        const uiLang = getActiveCockpitLang();
        const res = await fetch('/api/ai/decompose', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Brain-Lang': uiLang
            },
            body: JSON.stringify({ topic, definition, projectName: currentProject, lang: uiLang })
        });

        if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            const errObj = buildAiErrorFromResponse(
                res,
                errData,
                'Erro na decomposição.',
                'Error decomposing topic.'
            );
            markAiInferenceError(errObj, { context: 'decompose' });
            if (res.status === 429 || res.status === 402 || errData.quotaExceeded) {
                const canAutoRetry = !!(errObj.autoRetry && errObj.autoRetry.enabled);
                if (!canAutoRetry) {
                    showQuotaExceededModal(errObj);
                }
                if (resultsContainer) {
                    resultsContainer.innerHTML = renderFriendlyAiErrorCard(errObj, {
                        onRetryClick: 'triggerPreviewDecompose()'
                    });
                    resultsContainer.style.display = 'block';
                }
                return;
            }
            throw errObj;
        }

        const data = await res.json();
        if (window.AiAutoRetryManager) window.AiAutoRetryManager.recordProgress('triggerPreviewDecompose()');
        const subtopics = data.subtopics || [];

        if (subtopics.length === 0) {
            resultsContainer.innerHTML = `<div style="color:var(--text-tertiary); font-size:12px;">Nenhum subtópico gerado.</div>`;
        } else {
            resultsContainer.innerHTML = `
                <div class="rl-subtopic-list">
                    ${subtopics.map(st => `
                        <div class="rl-subtopic-item">
                            <div class="rl-subtopic-top">
                                <span class="rl-subtopic-name">${escapeHtml(st.title || st.name)}</span>
                                <span class="rl-subtopic-layer-badge ${st.layer === 'actionable' ? 'actionable' : 'knowledge'}">
                                    ${st.layer === 'actionable' ? '🛠️ Actionable' : '📘 Knowledge'}
                                </span>
                            </div>
                            <div class="rl-subtopic-desc">${escapeHtml(st.description || st.goal || '')}</div>
                        </div>
                    `).join('')}
                </div>
            `;
        }

        resultsContainer.style.display = 'block';
        showSecondBrainToast(`🔮 ${subtopics.length} subtópicos mapeados em duas camadas!`);

    } catch (err) {
        const friendly = normalizeClientAiError(err);
        if (resultsContainer) {
            resultsContainer.innerHTML = renderFriendlyAiErrorCard(friendly, {
                onRetryClick: 'triggerPreviewDecompose()'
            });
            resultsContainer.style.display = 'block';
        }
        showToast(`${friendly.icon} ${friendly.title}`, 'error', 6500);
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.querySelector('span:first-child').textContent = '🔮 Pré-visualizar Subtópicos';
            btn.querySelector('.ai-spinner').style.display = 'none';
        }
    }
}

/**
 * Cria o laboratório físico no disco
 */
async function submitCreateResearch(e) {
    e.preventDefault();
    const topic = (document.getElementById('rlTopicInput')?.value || '').trim();
    const definition = (document.getElementById('rlDefinitionInput')?.value || '').trim();
    const btnSubmit = document.getElementById('btnSubmitResearch');
    const statusEl = document.getElementById('rlModalStatus');

    if (!topic || !definition) {
        alert('Preencha todos os campos obrigatórios.');
        return;
    }

    if (btnSubmit) {
        btnSubmit.disabled = true;
        btnSubmit.querySelector('.btn-spinner').style.display = 'inline-block';
        btnSubmit.querySelector('span:last-child').textContent = 'Criando no Disco...';
    }

    if (statusEl) {
        statusEl.innerHTML = `<span class="pulse-dot"></span> Gravando pastas e contratos físicos no disco...`;
    }

    try {
        const uiLang = getActiveCockpitLang();
        const res = await fetch(`/api/projects/${encodeURIComponent(currentProject)}/research`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Brain-Lang': uiLang
            },
            body: JSON.stringify({ topic, definition, lang: uiLang })
        });

        if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            throw new Error(errData.error || 'Falha ao criar laboratório.');
        }

        const data = await res.json();
        closeResearchModal();
        showSecondBrainToast(`🚀 Laboratório "${escapeHtml(topic)}" criado com sucesso no disco!`);

        // Recarrega a aba
        await renderProjectResearchTab();

    } catch (err) {
        alert('Erro ao criar pesquisa: ' + err.message);
        if (statusEl) {
            statusEl.innerHTML = `<span class="status-dot" style="background:#ef4444"></span> Erro: ${escapeHtml(err.message)}`;
        }
    } finally {
        if (btnSubmit) {
            btnSubmit.disabled = false;
            btnSubmit.querySelector('.btn-spinner').style.display = 'none';
            btnSubmit.querySelector('span:last-child').textContent = '🚀 Inicializar Laboratório';
        }
    }
}

const pvModalState = {
    history: [],
    pendingSuggestion: null,
    activeTab: 'current',
    expanded: false,
    previewIdx: -1
};

function updatePvWordStats() {
    const el = document.getElementById('pvWordStats');
    const ta = document.getElementById('pvTextarea');
    if (!el || !ta) return;
    const isEn = typeof getActiveCockpitLang === 'function' && getActiveCockpitLang() === 'en';
    const text = (ta.value || '').trim();
    const words = text ? text.split(/\s+/).length : 0;
    const chars = text.length;
    el.textContent = isEn
        ? `${words} words · ${chars} chars`
        : `${words} palavras · ${chars} caracteres`;
}

function togglePromptVivoExpand() {
    const card = document.getElementById('pvModalCard');
    const btn = document.getElementById('btnPvExpand');
    if (!card) return;
    pvModalState.expanded = !pvModalState.expanded;
    card.classList.toggle('pv-expanded', pvModalState.expanded);
    if (btn) {
        const isEn = typeof getActiveCockpitLang === 'function' && getActiveCockpitLang() === 'en';
        btn.textContent = pvModalState.expanded
            ? (isEn ? '🗗 Collapse' : '🗗 Reduzir')
            : (isEn ? '⛶ Expand' : '⛶ Expandir');
    }
}

function formatCompactPvDate(ts) {
    if (!ts) return '';
    try {
        const d = new Date(ts);
        if (Number.isNaN(d.getTime())) return '';
        const dd = String(d.getDate()).padStart(2, '0');
        const mm = String(d.getMonth() + 1).padStart(2, '0');
        const hh = String(d.getHours()).padStart(2, '0');
        const mi = String(d.getMinutes()).padStart(2, '0');
        return `${dd}/${mm} ${hh}:${mi}`;
    } catch (_) { return ''; }
}

function renderPvHistoryChips() {
    const timelineList = document.getElementById('pvTimelineList');
    if (!timelineList) return;
    const isEn = typeof getActiveCockpitLang === 'function' && getActiveCockpitLang() === 'en';
    const rev = pvModalState.history.slice().reverse();

    if (rev.length === 0) {
        timelineList.innerHTML = `<span class="pv-ver-chip current">● v1 · ${isEn ? 'Initial' : 'Inicial'}</span>`;
        return;
    }

    timelineList.innerHTML = rev.map((h, idx) => {
        const ver = h.version || (rev.length - idx);
        const isCurrent = idx === 0;
        const isSelected = pvModalState.previewIdx === idx;
        const dateStr = formatCompactPvDate(h.timestamp);
        return `
            <button type="button" class="pv-ver-chip ${isCurrent ? 'current' : ''} ${isSelected ? 'selected' : ''}"
                onclick="previewPvHistoryVersion(${idx})"
                title="${isEn ? 'Click to preview version' : 'Clique para visualizar a versão'} v${ver}">
                <span>${isCurrent ? '● ' : ''}v${ver}${isCurrent ? (isEn ? ' · Current' : ' · Atual') : ''}</span>
                ${!isCurrent && dateStr ? `<span class="pv-ver-chip-date">${dateStr}</span>` : ''}
            </button>
        `;
    }).join('');
}

function previewPvHistoryVersion(revIdx) {
    const rev = pvModalState.history.slice().reverse();
    const item = rev[revIdx];
    const box = document.getElementById('pvVersionPreview');
    const titleEl = document.getElementById('pvVersionPreviewTitle');
    const textEl = document.getElementById('pvVersionPreviewText');
    const restoreBtn = document.getElementById('btnPvRestoreVer');
    if (!item || !box) return;

    if (pvModalState.previewIdx === revIdx) {
        closePvHistoryPreview();
        return;
    }

    pvModalState.previewIdx = revIdx;
    const isEn = typeof getActiveCockpitLang === 'function' && getActiveCockpitLang() === 'en';
    const ver = item.version || (rev.length - revIdx);
    const fullDate = item.timestamp ? new Date(item.timestamp).toLocaleString(isEn ? 'en-US' : 'pt-BR') : '';
    if (titleEl) titleEl.textContent = `${isEn ? 'Version' : 'Versão'} ${ver}${fullDate ? ` · ${fullDate}` : ''}`;
    const itemText = item.text || item.definition || '';
    if (textEl) textEl.textContent = itemText || (isEn ? '(Empty version)' : '(Versão sem texto)');
    if (restoreBtn) {
        restoreBtn.style.display = revIdx === 0 ? 'none' : 'inline-flex';
        restoreBtn.textContent = isEn ? '↺ Restore this version' : '↺ Restaurar esta versão';
    }
    box.style.display = 'block';
    renderPvHistoryChips();
}

function closePvHistoryPreview() {
    pvModalState.previewIdx = -1;
    const box = document.getElementById('pvVersionPreview');
    if (box) box.style.display = 'none';
    renderPvHistoryChips();
}

function restorePvHistoryVersion() {
    const rev = pvModalState.history.slice().reverse();
    const item = rev[pvModalState.previewIdx];
    const ta = document.getElementById('pvTextarea');
    if (!item || !ta) return;
    discardPvAiRefinement(true);
    const itemText = (item.text || item.definition || '').trim();
    if (!itemText) {
        const isEn = typeof getActiveCockpitLang === 'function' && getActiveCockpitLang() === 'en';
        showToast(isEn ? 'This historical version has no saved text.' : 'Esta versão histórica não possui texto salvo.', 'warning');
        return;
    }
    ta.value = itemText;
    updatePvWordStats();
    closePvHistoryPreview();
    const isEn = typeof getActiveCockpitLang === 'function' && getActiveCockpitLang() === 'en';
    showSecondBrainToast(isEn ? '↺ Version restored into editor (click Save to persist).' : '↺ Versão restaurada no editor (clique em Salvar para gravar).');
}

function computeWordDiffHtml(oldText, newText) {
    const tok = (s) => String(s || '').match(/\S+|\s+/g) || [];
    const a = tok(oldText);
    const b = tok(newText);

    // Fallback para textos gigantes (>2200 tokens): diff por linha
    if (a.length * b.length > 1800000) {
        const la = String(oldText || '').split('\n');
        const lb = String(newText || '').split('\n');
        const setA = new Set(la.map(x => x.trim()).filter(Boolean));
        const setB = new Set(lb.map(x => x.trim()).filter(Boolean));
        const leftHtml = la.map(l => !l.trim() || setB.has(l.trim()) ? escapeHtml(l) : `<mark class="pv-diff-del">${escapeHtml(l)}</mark>`).join('\n');
        const rightHtml = lb.map(l => !l.trim() || setA.has(l.trim()) ? escapeHtml(l) : `<mark class="pv-diff-add">${escapeHtml(l)}</mark>`).join('\n');
        return { leftHtml, rightHtml };
    }

    const n = a.length, m = b.length;
    const dp = new Uint16Array((n + 1) * (m + 1));
    const stride = m + 1;
    for (let i = n - 1; i >= 0; i--) {
        const row = i * stride;
        const nextRow = (i + 1) * stride;
        for (let j = m - 1; j >= 0; j--) {
            if (a[i] === b[j]) {
                dp[row + j] = dp[nextRow + j + 1] + 1;
            } else {
                const down = dp[nextRow + j];
                const right = dp[row + j + 1];
                dp[row + j] = down >= right ? down : right;
            }
        }
    }

    const leftParts = [];
    const rightParts = [];
    let i = 0, j = 0;
    const pushPart = (arr, type, val) => {
        if (arr.length && arr[arr.length - 1].type === type) {
            arr[arr.length - 1].val += val;
        } else {
            arr.push({ type, val });
        }
    };

    while (i < n && j < m) {
        if (a[i] === b[j]) {
            pushPart(leftParts, 'eq', a[i]);
            pushPart(rightParts, 'eq', b[j]);
            i++; j++;
        } else if (dp[(i + 1) * stride + j] >= dp[i * stride + j + 1]) {
            pushPart(leftParts, 'del', a[i]);
            i++;
        } else {
            pushPart(rightParts, 'add', b[j]);
            j++;
        }
    }
    while (i < n) { pushPart(leftParts, 'del', a[i++]); }
    while (j < m) { pushPart(rightParts, 'add', b[j++]); }

    const renderParts = (parts, cls) => parts.map(p => {
        const safe = escapeHtml(p.val);
        if (p.type === 'eq' || !p.val.trim()) return safe;
        return `<mark class="${cls}">${safe}</mark>`;
    }).join('');

    return {
        leftHtml: renderParts(leftParts, 'pv-diff-del'),
        rightHtml: renderParts(rightParts, 'pv-diff-add')
    };
}

function renderPvCompareDiff() {
    const curText = document.getElementById('pvTextarea')?.value || '';
    const sugText = pvModalState.pendingSuggestion || '';
    const cmpCur = document.getElementById('pvCompareCurrent');
    const cmpDiff = document.getElementById('pvCompareDiffView');
    const cmpTa = document.getElementById('pvCompareSuggested');
    const toggleBtn = document.getElementById('btnPvToggleCompareEdit');
    const isEn = typeof getActiveCockpitLang === 'function' && getActiveCockpitLang() === 'en';

    const { leftHtml, rightHtml } = computeWordDiffHtml(curText, sugText);
    if (cmpCur) cmpCur.innerHTML = leftHtml;
    if (cmpDiff) cmpDiff.innerHTML = rightHtml;
    if (cmpTa) cmpTa.value = sugText;

    const editing = !!pvModalState.compareEditMode;
    if (cmpDiff) cmpDiff.style.display = editing ? 'none' : 'block';
    if (cmpTa) cmpTa.style.display = editing ? 'block' : 'none';
    if (toggleBtn) {
        toggleBtn.textContent = editing
            ? (isEn ? '✨ View Highlights' : '✨ Ver Destaques')
            : (isEn ? '✏️ Edit' : '✏️ Editar');
    }
}

function togglePvCompareEditMode() {
    pvModalState.compareEditMode = !pvModalState.compareEditMode;
    renderPvCompareDiff();
}

function setPvActiveTab(tab) {
    pvModalState.activeTab = tab;
    const paneCur = document.getElementById('pvPaneCurrent');
    const paneSug = document.getElementById('pvPaneSuggested');
    const paneCmp = document.getElementById('pvPaneCompare');
    const tabCur = document.getElementById('pvTabCurrent');
    const tabSug = document.getElementById('pvTabSuggested');
    const tabCmp = document.getElementById('pvTabCompare');

    if (paneCur) paneCur.style.display = tab === 'current' ? 'flex' : 'none';
    if (paneSug) paneSug.style.display = tab === 'suggested' ? 'flex' : 'none';
    if (paneCmp) paneCmp.style.display = tab === 'compare' ? 'grid' : 'none';

    if (tabCur) tabCur.classList.toggle('active', tab === 'current');
    if (tabSug) tabSug.classList.toggle('active', tab === 'suggested');
    if (tabCmp) tabCmp.classList.toggle('active', tab === 'compare');

    if (tab === 'compare') {
        pvModalState.compareEditMode = false;
        renderPvCompareDiff();
    } else if (tab === 'suggested') {
        const sugTa = document.getElementById('pvSuggestedTextarea');
        if (sugTa) sugTa.value = pvModalState.pendingSuggestion || '';
    }
}

function syncPvSuggestedFromTab(val) {
    pvModalState.pendingSuggestion = val;
    const cmpSug = document.getElementById('pvCompareSuggested');
    if (cmpSug && cmpSug.value !== val) cmpSug.value = val;
}

function syncPvSuggestedFromCompare(val) {
    pvModalState.pendingSuggestion = val;
    const sugTa = document.getElementById('pvSuggestedTextarea');
    if (sugTa && sugTa.value !== val) sugTa.value = val;
}

function formatPlainPromptText(raw) {
    return String(raw || '')
        .replace(/\r\n/g, '\n')
        .replace(/```[a-zA-Z0-9_-]*\n?/g, '')
        .replace(/^\s*[-*_]{3,}\s*$/gm, '')
        .replace(/^\s*#{1,6}\s+/gm, '')
        .replace(/\*\*(.*?)\*\*/g, '$1')
        .replace(/__(.*?)__/g, '$1')
        .replace(/`([^`]+)`/g, '$1')
        .replace(/^(\s*)\*\s+/gm, '$1- ')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
}

function showPvAiReviewState(refinedText) {
    const isEn = typeof getActiveCockpitLang === 'function' && getActiveCockpitLang() === 'en';
    const curText = (document.getElementById('pvTextarea')?.value || '').trim();
    const cleanRefined = formatPlainPromptText(refinedText);
    pvModalState.pendingSuggestion = cleanRefined;
    refinedText = cleanRefined;

    const tabsBar = document.getElementById('pvRefineTabsBar');
    const approvalBar = document.getElementById('pvApprovalBar');
    const deltaEl = document.getElementById('pvRefineDelta');
    const sugTa = document.getElementById('pvSuggestedTextarea');
    const cmpCur = document.getElementById('pvCompareCurrent');
    const cmpSug = document.getElementById('pvCompareSuggested');
    const submitBtn = document.getElementById('btnSubmitPv');
    const statusEl = document.getElementById('pvModalStatus');

    if (sugTa) sugTa.value = refinedText;
    if (cmpCur) cmpCur.textContent = curText;
    if (cmpSug) cmpSug.value = refinedText;

    const curWords = curText ? curText.split(/\s+/).length : 0;
    const newWords = refinedText.trim() ? refinedText.trim().split(/\s+/).length : 0;
    const diff = newWords - curWords;
    if (deltaEl) {
        const sign = diff >= 0 ? '+' : '';
        deltaEl.textContent = isEn ? `${sign}${diff} words` : `${sign}${diff} palavras`;
    }

    if (tabsBar) tabsBar.style.display = 'flex';
    if (approvalBar) approvalBar.style.display = 'flex';
    if (submitBtn) submitBtn.disabled = true;
    if (statusEl) {
        statusEl.innerHTML = isEn
            ? '<span class="status-dot" style="background:#10b981;"></span> Approve or discard the AI suggestion before saving'
            : '<span class="status-dot" style="background:#10b981;"></span> Aprove ou descarte a sugestão da IA antes de salvar';
    }

    // Abre direto em ✨ Sugestão da IA, deixando o usuário alternar para ◫ Comparar Lado a Lado ou 📄 Texto Atual
    setPvActiveTab('suggested');
}

function approvePvAiRefinement() {
    const ta = document.getElementById('pvTextarea');
    if (ta && pvModalState.pendingSuggestion !== null) {
        ta.value = pvModalState.pendingSuggestion;
    }
    discardPvAiRefinement(true);
    updatePvWordStats();
    const isEn = typeof getActiveCockpitLang === 'function' && getActiveCockpitLang() === 'en';
    showSecondBrainToast(isEn ? '✓ AI refinement approved! Click Save to create the new version.' : '✓ Refinamento aprovado! Clique em Salvar para gravar a nova versão.');
}

function discardPvAiRefinement(silent) {
    pvModalState.pendingSuggestion = null;
    const tabsBar = document.getElementById('pvRefineTabsBar');
    const approvalBar = document.getElementById('pvApprovalBar');
    const submitBtn = document.getElementById('btnSubmitPv');
    const statusEl = document.getElementById('pvModalStatus');
    const isEn = typeof getActiveCockpitLang === 'function' && getActiveCockpitLang() === 'en';

    if (tabsBar) tabsBar.style.display = 'none';
    if (approvalBar) approvalBar.style.display = 'none';
    if (submitBtn) submitBtn.disabled = false;
    if (statusEl) {
        statusEl.innerHTML = isEn
            ? '<span class="status-dot snapshot"></span> Ready to save new version'
            : '<span class="status-dot snapshot"></span> Pronto para salvar nova versão';
    }
    setPvActiveTab('current');
    if (!silent) {
        showSecondBrainToast(isEn ? 'Suggestion discarded. Original text preserved.' : 'Sugestão descartada. Texto original mantido.');
    }
}

/**
 * Abre o modal de Prompt Vivo para ajustar briefing e ver histórico
 */
function openPromptVivoModal(slug) {
    activeResearchSlug = slug;
    const modal = document.getElementById('promptVivoModal');
    if (!modal) return;

    const research = currentResearchesList.find(r => r.slug === slug);
    if (!research) {
        alert('Pesquisa não encontrada.');
        return;
    }

    const meta = research.meta || {};
    const topic = research.topic || meta.topic || slug;
    const currentDef = research.definition || meta.definition || '';
    pvModalState.history = meta.definitionHistory || [];
    pvModalState.previewIdx = -1;

    const titleEl = document.getElementById('pvModalTitle');
    if (titleEl) titleEl.textContent = `Evolução: ${topic}`;

    const textarea = document.getElementById('pvTextarea');
    if (textarea) textarea.value = currentDef;

    discardPvAiRefinement(true);
    closePvHistoryPreview();
    renderPvHistoryChips();
    updatePvWordStats();

    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
}

function closePromptVivoModal() {
    const modal = document.getElementById('promptVivoModal');
    if (modal) {
        modal.style.display = 'none';
        document.body.style.overflow = '';
    }
}

function handlePromptVivoBackdropClick(e) {
    if (e.target && e.target.id === 'promptVivoModal') {
        triggerModalStaticFeedback(e.target);
    }
}

/**
 * Refina a definição atual no modal de Prompt Vivo com IA (com aprovação humana antes de aplicar)
 */
async function triggerPvAiRefine() {
    const textarea = document.getElementById('pvTextarea');
    const promptText = (textarea?.value || '').trim();
    const btn = document.getElementById('btnPvAiRefine');

    if (!promptText) return;

    const isEn = typeof getActiveCockpitLang === 'function' && getActiveCockpitLang() === 'en';
    if (btn) {
        btn.classList.add('loading');
        btn.querySelector('span:nth-child(2)').textContent = isEn ? 'Refining...' : 'Refinando...';
        btn.querySelector('.ai-spinner').style.display = 'inline-block';
    }

    try {
        const uiLang = getActiveCockpitLang();
        const res = await fetch('/api/ai/refine-prompt', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Brain-Lang': uiLang
            },
            body: JSON.stringify({
                prompt: promptText,
                projectName: currentProject,
                topic: activeResearchSlug,
                lang: uiLang
            })
        });

        if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            const errObj = buildAiErrorFromResponse(
                res,
                errData,
                'Falha ao refinar com IA.',
                'Failed to refine with AI.'
            );
            markAiInferenceError(errObj, { context: 'definition-refine' });
            throw errObj;
        }
        const data = await res.json();

        if (data.refinedPrompt) {
            showPvAiReviewState(data.refinedPrompt);
            showSecondBrainToast(isEn ? '✨ AI suggestion ready for review!' : '✨ Sugestão da IA pronta para revisão!');
        }
    } catch (err) {
        const friendly = normalizeClientAiError(err);
        showToast(`${friendly.icon} ${friendly.title}: ${friendly.message}`, 'error', 7500);
        if (friendly.quotaExceeded || friendly.isRateLimit) {
            showQuotaExceededModal(friendly);
        }
    } finally {
        if (btn) {
            btn.classList.remove('loading');
            btn.querySelector('span:nth-child(2)').textContent = isEn ? 'Refine with AI' : 'Refinar com IA';
            btn.querySelector('.ai-spinner').style.display = 'none';
        }
    }
}

/**
 * Salva a nova versão da definição (Prompt Vivo)
 */
async function submitPromptVivoUpdate(e) {
    e.preventDefault();
    if (!activeResearchSlug || !currentProject) return;

    const newDef = (document.getElementById('pvTextarea')?.value || '').trim();
    const btn = document.getElementById('btnSubmitPv');
    const statusEl = document.getElementById('pvModalStatus');

    if (!newDef) {
        alert('A definição não pode ficar vazia.');
        return;
    }

    if (btn) {
        btn.disabled = true;
        btn.querySelector('.btn-spinner').style.display = 'inline-block';
    }

    try {
        const res = await fetch(`/api/projects/${encodeURIComponent(currentProject)}/research/${encodeURIComponent(activeResearchSlug)}/definition`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ definition: newDef })
        });

        if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            throw new Error(errData.error || 'Falha ao atualizar definição.');
        }

        const data = await res.json();
        closePromptVivoModal();
        showSecondBrainToast(`✨ Prompt Vivo atualizado para versão ${data.version || ''}!`);

        // Recarrega a aba
        await renderProjectResearchTab();

    } catch (err) {
        alert('Erro ao salvar nova versão: ' + err.message);
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.querySelector('.btn-spinner').style.display = 'none';
        }
    }
}

/**
 * Busca a lista atualizada de pesquisas do disco para evitar estado stale em memória
 */
async function fetchFreshResearch(proj, slug) {
    if (!proj || !isLocalEnvironment()) {
        return (currentResearchesList || []).find(r => r.slug === slug) || null;
    }
    try {
        const res = await fetch(`/api/projects/${encodeURIComponent(proj)}/research`);
        if (res.ok) {
            const data = await res.json();
            currentResearchesList = data.researches || [];
        }
    } catch (_) { }
    return (currentResearchesList || []).find(r => r.slug === slug) || null;
}

/**
 * Abre o catálogo de subtópicos e documentos de uma pesquisa
 */
async function openDecomposeModal(slug) {
    const modal = document.getElementById('decomposeModal');
    if (!modal || !currentProject) return;

    activeResearchSlug = slug;

    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';

    // Se estiver em execução ao vivo ativa para esta mesma pesquisa, preserva a tela de live progress
    if (isResearchRunningLive && activeLiveSlug === slug) {
        return;
    }

    // Sempre sincroniza com o disco antes de abrir o catálogo (evita lista desatualizada após erro parcial)
    const research = await fetchFreshResearch(currentProject, slug);
    if (!research) {
        closeDecomposeModal();
        alert('Pesquisa não encontrada.');
        return;
    }

    renderDecomposeModalContent(research);
}

function formatTitleFromFilename(fn) {
    if (!fn) return '';
    return fn.replace(/^\d+-/, '')
        .replace(/\.md$/, '')
        .replace(/-/g, ' ')
        .replace(/\b\w/g, l => l.toUpperCase());
}

/**
 * Renderiza o conteúdo do modal de subtópicos e arquivos da pesquisa
 */
function renderDecomposeModalContent(research) {
    const titleEl = document.getElementById('decModalTitle');
    const subEl = document.getElementById('decModalSub');
    const contentEl = document.getElementById('decModalContent');
    if (!contentEl) return;

    const meta = research.meta || {};
    const slug = research.slug;
    const topic = research.topic || meta.topic || slug;
    const definition = research.definition || meta.definition || '';

    if (titleEl) titleEl.textContent = `Subtópicos & Arquivos: ${topic}`;

    // Reconcilia os arquivos reais no disco com os metadados de _meta.json (nunca esconde arquivos já salvos)
    const generated = meta.generatedFiles || [];
    const knowledgeFiles = research.knowledgeFiles || [];
    const actionableFiles = research.actionableFiles || [];
    const hasDiskListing = Array.isArray(research.knowledgeFiles) || Array.isArray(research.actionableFiles);
    const hasFiles = generated.length > 0 || knowledgeFiles.length > 0 || actionableFiles.length > 0;

    if (hasFiles) {
        const metaByPath = new Map();
        generated.forEach(g => {
            if (!g) return;
            const fileName = g.file || (g.path ? g.path.split('/').pop() : '');
            const relPath = g.path || (fileName ? `${g.layer === 'actionable' ? 'actionable' : 'knowledge'}/${fileName}` : '');
            if (relPath) {
                metaByPath.set(relPath, {
                    title: g.title || formatTitleFromFilename(fileName),
                    description: g.description || '',
                    layer: g.layer === 'actionable' ? 'actionable' : 'knowledge',
                    path: relPath,
                    file: fileName
                });
            }
        });

        const mergedByPath = new Map();
        knowledgeFiles.forEach(kf => {
            const relPath = `knowledge/${kf}`;
            const existing = metaByPath.get(relPath);
            mergedByPath.set(relPath, existing || {
                title: formatTitleFromFilename(kf),
                description: 'Documento conceitual em knowledge/',
                layer: 'knowledge',
                path: relPath,
                file: kf
            });
        });
        actionableFiles.forEach(af => {
            const relPath = `actionable/${af}`;
            const existing = metaByPath.get(relPath);
            mergedByPath.set(relPath, existing || {
                title: formatTitleFromFilename(af),
                description: 'Especificação técnica em actionable/',
                layer: 'actionable',
                path: relPath,
                file: af
            });
        });

        // Fallback para modo offline/demo caso o objeto não traga arrays de disco
        if (mergedByPath.size === 0 && !hasDiskListing) {
            metaByPath.forEach((v, k) => mergedByPath.set(k, v));
        }

        const allItems = Array.from(mergedByPath.values()).sort((a, b) =>
            (a.file || '').localeCompare(b.file || '', undefined, { numeric: true })
        );

        if (subEl) {
            subEl.innerHTML = `<strong>${allItems.length} documentos catalogados</strong> no disco em <code>knowledge/</code> e <code>actionable/</code>. Clique no nome do arquivo para ler e editar.`;
        }

        contentEl.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px; padding: 4px 2px; flex-wrap:wrap; gap:8px;">
                <div style="font-size:12px; color:var(--text-secondary);">
                    Local físico: <code style="font-size:11px; background:rgba(255,255,255,0.06); padding:2px 6px; border-radius:4px; font-family:var(--font-mono);">projects/${escapeHtml(currentProject)}/RESEARCH/${escapeHtml(slug)}/</code>
                </div>
                <div style="display:flex; gap:8px; align-items:center;">
                    <button class="btn-rl-action" onclick="openResearchFolderInExplorer('${escapeHtml(slug)}')">
                        <span>📂</span> Abrir Pasta no Explorer
                    </button>
                    <button class="btn-rl-action btn-rl-action-danger" onclick="confirmDeleteAllResearchFiles('${escapeHtml(slug)}', '${escapeHtml(topic).replace(/'/g, "\\'")}')" title="Excluir todos os arquivos gerados desta pesquisa">
                        <span>🗑️</span> Excluir Todos os Arquivos
                    </button>
                </div>
            </div>

            <div class="rl-subtopic-list">
                ${allItems.map(item => {
            const fullRelPath = `projects/${currentProject}/RESEARCH/${slug}/${item.path}`;
            const layerTooltip = item.layer === 'actionable'
                ? '🛠️ Actionable — Especificação prática e código adaptado à stack'
                : '📘 Knowledge — Conhecimento teórico e conceitual';
            return `
                        <div class="rl-subtopic-item live-doc-card">
                            <div class="rl-subtopic-top">
                                <div style="display:flex; align-items:flex-start; gap:10px; min-width:0; flex:1;">
                                    <span class="rl-layer-icon-tip" title="${layerTooltip}">
                                        ${item.layer === 'actionable' ? '🛠️' : '📘'}
                                    </span>
                                    <div style="min-width:0; flex:1;">
                                        <a class="rl-subtopic-link" onclick="openFileEditor('${escapeHtml(fullRelPath)}'); closeDecomposeModal();" title="Clique para ler ou editar este documento">
                                            ${escapeHtml(item.title)}
                                        </a>
                                        <div style="font-family:var(--font-mono); font-size:10px; color:var(--text-tertiary); margin-top:2px;">${escapeHtml(item.file)}</div>
                                    </div>
                                </div>
                                <button class="btn-subtopic-del" onclick="confirmDeleteResearchFile('${escapeHtml(slug)}', '${escapeHtml(item.path)}', '${escapeHtml(item.title).replace(/'/g, "\\'")}')" title="Excluir arquivo do disco">
                                    🗑️
                                </button>
                            </div>

                            <div class="rl-subtopic-desc" style="margin-top:6px;">${escapeHtml(item.description || 'Documento catalogado pela pesquisa autônoma.')}</div>
                        </div>
                    `;
        }).join('')}
            </div>
        `;
        return;
    }

    // Se NÃO tiver arquivos gerados ainda: exibe os subtópicos salvos no meta
    const subtopics = meta.subtopics || [];

    if (subtopics.length > 0) {
        if (subEl) {
            subEl.innerHTML = `Planejamento de <strong>${subtopics.length} subtópicos</strong> cadastrados. Clique em <em>Pesquisar Agora</em> para que a IA sintetize e gere os arquivos físicos.`;
        }

        contentEl.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px; flex-wrap:wrap; gap:8px;">
                <div style="font-size:12px; color:var(--text-secondary);">
                    Local físico: <code style="font-size:11px; background:rgba(255,255,255,0.06); padding:2px 6px; border-radius:4px; font-family:var(--font-mono);">projects/${escapeHtml(currentProject)}/RESEARCH/${escapeHtml(slug)}/</code>
                </div>
                <div style="display:flex; gap:8px; align-items:center;">
                    <button class="btn-rl-action" onclick="openResearchFolderInExplorer('${escapeHtml(slug)}')">
                        <span>📂</span> Abrir Pasta no Explorer
                    </button>
                    <button class="btn-decompose-preview" onclick="forceReDecompose('${escapeHtml(slug)}', '${escapeHtml(topic).replace(/'/g, "\\'")}', '${escapeHtml(definition).replace(/'/g, "\\'")}')" title="Pede à IA para gerar uma nova divisão temática de subtópicos">
                        <span>🔄 Re-decompor com IA</span>
                    </button>
                    <button class="btn-rl-action primary" onclick="startLiveResearchFromModal('${escapeHtml(slug)}', '${escapeHtml(topic).replace(/'/g, "\\'")}')" title="Executar pesquisa e gerar arquivos físicos no disco com acompanhamento ao vivo">
                        <span>▶️</span> Pesquisar Agora
                    </button>
                </div>
            </div>
            <div class="rl-subtopic-list">
                ${subtopics.map(st => {
            const layerTooltip = st.layer === 'actionable'
                ? '🛠️ Actionable — Especificação prática e código adaptado à stack'
                : '📘 Knowledge — Conhecimento teórico e conceitual';
            return `
                        <div class="rl-subtopic-item">
                            <div class="rl-subtopic-top">
                                <div style="display:flex; align-items:flex-start; gap:10px; min-width:0; flex:1;">
                                    <span class="rl-layer-icon-tip" title="${layerTooltip}">
                                        ${st.layer === 'actionable' ? '🛠️' : '📘'}
                                    </span>
                                    <div style="min-width:0; flex:1;">
                                        <div class="rl-subtopic-name" style="color:#ffffff; font-weight:700; font-size:13.5px;">${escapeHtml(st.title || st.name)}</div>
                                    </div>
                                </div>
                            </div>
                            <div class="rl-subtopic-desc" style="margin-top:6px;">${escapeHtml(st.description || st.goal || '')}</div>
                        </div>
                    `;
        }).join('')}
            </div>
        `;
        return;
    }

    // Caso não tenha nem arquivos e nem subtopics no meta: aciona a IA
    forceReDecompose(slug, topic, definition);
}

// ═══════════════════════════════════════════════════
// RESEARCH LAB — SÍNTESE EM TEMPO REAL & PROGRESSO AO VIVO
// ═══════════════════════════════════════════════════

let isResearchRunningLive = false;
let activeLiveSlug = null;

/**
 * Inicia a execução da pesquisa em modo ao vivo mantendo o modal aberto com animação
 */
async function startLiveResearchFromModal(slug, topic) {
    const proj = currentProject || (currentProjectData && currentProjectData.name);
    if (!proj || !slug) return;

    const modal = document.getElementById('decomposeModal');
    if (!modal) return;

    activeResearchSlug = slug;
    activeLiveSlug = slug;
    isResearchRunningLive = true;

    // Garante que o modal está visível
    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';

    // Sincroniza o estado real do disco antes de montar a tela ao vivo (evita lista vazia em Recalcular/Retomar)
    const freshResearch = await fetchFreshResearch(proj, slug);
    const research = freshResearch || (currentResearchesList || []).find(r => r.slug === slug) || { slug, topic };
    const meta = research.meta || {};
    const effectiveTopic = topic || research.topic || meta.topic || slug;
    const subtopics = meta.subtopics || [];
    const existingKnowledge = research.knowledgeFiles || [];
    const existingActionable = research.actionableFiles || [];

    const titleEl = document.getElementById('decModalTitle');
    const subEl = document.getElementById('decModalSub');
    const contentEl = document.getElementById('decModalContent');

    if (titleEl) titleEl.textContent = `Síntese em Tempo Real: ${effectiveTopic}`;
    if (subEl) subEl.innerHTML = `O motor neural está sintetizando e catalogando os documentos no disco. Acompanhe o progresso de cada tópico ao vivo.`;

    // Helper para identificar se o subtópico já possui arquivo físico no disco
    const findExistingDiskFile = (st, idx) => {
        const prefix = `${String(idx).padStart(2, '0')}-`;
        const isAct = st.layer === 'actionable' ||
            (st.title || '').toLowerCase().includes('implement') ||
            (st.title || '').toLowerCase().includes('código') ||
            (st.title || '').toLowerCase().includes('code') ||
            (st.title || '').toLowerCase().includes('schema');
        const primaryList = isAct ? existingActionable : existingKnowledge;
        const primaryFolder = isAct ? 'actionable' : 'knowledge';
        const matchPrimary = primaryList.find(f => f.startsWith(prefix));
        if (matchPrimary) return `${primaryFolder}/${matchPrimary}`;
        const secondaryList = isAct ? existingKnowledge : existingActionable;
        const secondaryFolder = isAct ? 'knowledge' : 'actionable';
        const matchSecondary = secondaryList.find(f => f.startsWith(prefix));
        if (matchSecondary) return `${secondaryFolder}/${matchSecondary}`;
        return null;
    };

    // Renderiza a interface de execução ao vivo com o painel de progresso e os cards (pré-marcando arquivos já no disco)
    let subtopicsHtml = '';
    let preExistingCount = 0;
    if (subtopics.length > 0) {
        subtopicsHtml = subtopics.map((st, i) => {
            const index = i + 1;
            const diskRelPath = findExistingDiskFile(st, index);
            const alreadyExists = !!diskRelPath;
            if (alreadyExists) preExistingCount++;
            const layerTooltip = st.layer === 'actionable'
                ? '🛠️ Actionable — Especificação prática e código adaptado à stack'
                : '📘 Knowledge — Conhecimento teórico e conceitual';
            return `
                <div id="rl-live-card-${index}" class="rl-subtopic-item ${alreadyExists ? 'live-completed' : 'live-pending'}" data-index="${index}">
                    <div class="rl-subtopic-top">
                        <div style="display:flex; align-items:flex-start; gap:10px; min-width:0; flex:1;">
                            <span class="rl-layer-icon-tip" title="${layerTooltip}">
                                ${st.layer === 'actionable' ? '🛠️' : '📘'}
                            </span>
                            <div style="min-width:0; flex:1;">
                                <div id="rl-live-card-title-${index}" class="rl-live-card-title" style="color:#ffffff; font-weight:700; font-size:13.5px;">${escapeHtml(st.title || st.name)}</div>
                                <div id="rl-live-card-file-${index}" style="font-family:var(--font-mono); font-size:10px; color:${alreadyExists ? '#6ee7b7' : 'var(--text-tertiary)'}; margin-top:2px;">
                                    ${alreadyExists ? escapeHtml(diskRelPath) : `${st.layer === 'actionable' ? 'actionable/' : 'knowledge/'}...`}
                                </div>
                            </div>
                        </div>
                        <span id="rl-live-badge-${index}" class="rl-live-badge ${alreadyExists ? 'completed' : 'pending'}">${alreadyExists ? '✅ Já no disco' : '⏳ Na Fila'}</span>
                    </div>
                    <div class="rl-subtopic-desc" style="margin-top:6px;">${escapeHtml(st.description || st.goal || '')}</div>
                </div>
            `;
        }).join('');
    } else {
        subtopicsHtml = `
            <div id="rl-live-loading-subtopics" style="text-align:center; padding:30px 20px; color:var(--text-tertiary);">
                <div class="rl-live-spinner" style="width:24px; height:24px; margin-bottom:10px;"></div>
                <div>Aguardando mapeamento de subtópicos pela IA...</div>
            </div>
        `;
    }

    const activeProvName = window.AI_GATEWAY_CONFIG?.providerName || (window.AI_GATEWAY_CONFIG?.provider ? window.AI_GATEWAY_CONFIG.provider.toUpperCase() : 'IA');
    const initialPct = subtopics.length > 0 ? Math.round((preExistingCount / subtopics.length) * 100) : 0;

    contentEl.innerHTML = `
        <div class="rl-live-progress-container">
            <div class="rl-live-progress-top">
                <div class="rl-live-engine-tag">
                    <span class="rl-live-dot-pulse"></span>
                    <span>${escapeHtml(activeProvName.toUpperCase())} &middot; Síntese Autônoma em Tempo Real</span>
                </div>
                <div id="rlLiveCounter" class="rl-live-counter">${preExistingCount} / ${subtopics.length || '?'} concluídos (${initialPct}%)</div>
            </div>
            <div id="rlLiveStatusHeadline" class="rl-live-headline">
                <span class="rl-live-spinner"></span>
                <span id="rlLiveStatusText">${preExistingCount > 0 ? `Retomando pesquisa (${preExistingCount} já no disco)...` : 'Inicializando motor de pesquisa com IA...'}</span>
            </div>
            <div id="rlLiveStatusSub" class="rl-live-sub">
                ${preExistingCount > 0 ? 'Reaproveitando arquivos existentes e sintetizando os pendentes no disco...' : 'Conectando ao modelo neural e preparando a síntese no disco...'}
            </div>
            <div class="rl-live-bar-track">
                <div id="rlLiveBarFill" class="rl-live-bar-fill" style="width: ${initialPct}%;"></div>
            </div>
            <div id="rlLiveCompletedActions" style="display:none; margin-top:14px;"></div>
        </div>

        <div id="rlLiveListContainer" class="rl-subtopic-list">
            ${subtopicsHtml}
        </div>
    `;

    if (!isLocalEnvironment()) {
        showOnlineDemoNotice(`executar o motor autônomo de síntese de IA (${activeProvName})`);
        isResearchRunningLive = false;
        return;
    }

    // Dispara a chamada ao servidor
    try {
        const uiLang = getActiveCockpitLang();
        const res = await fetch(`/api/projects/${encodeURIComponent(proj)}/research/${encodeURIComponent(slug)}/run`, {
            method: 'POST',
            headers: { 'X-Brain-Lang': uiLang }
        });

        if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            const errObj = buildAiErrorFromResponse(
                res,
                errData,
                'Falha ao iniciar motor de pesquisa.',
                'Failed to start research engine.'
            );
            markAiInferenceError(errObj, { context: 'research-run' });
            throw errObj;
        }

        const data = await res.json();
        console.log('✅ Pesquisa concluída com sucesso:', data);
        finalizeLiveResearch(slug, effectiveTopic, data);

    } catch (err) {
        console.error('❌ Erro na execução da pesquisa:', err);
        const friendly = normalizeClientAiError(err);
        const isEn = getActiveCockpitLang() === 'en';
        markAiInferenceError(friendly, { context: 'research-run' });

        // Para o spinner do card ativo e marca visualmente como interrompido
        const activeCard = document.querySelector('#rlLiveListContainer .rl-subtopic-item.live-active');
        if (activeCard) {
            activeCard.classList.remove('live-active');
            activeCard.style.borderColor = 'rgba(239, 68, 68, 0.55)';
            const idx = activeCard.getAttribute('data-index');
            const badge = idx ? document.getElementById(`rl-live-badge-${idx}`) : activeCard.querySelector('.rl-live-badge');
            if (badge) {
                badge.className = 'rl-live-badge pending';
                badge.style.color = '#fca5a5';
                badge.style.borderColor = 'rgba(239, 68, 68, 0.45)';
                badge.style.background = 'rgba(239, 68, 68, 0.14)';
                badge.textContent = isEn ? '⚠️ Interrupted' : '⚠️ Interrompido';
            }
        }
        const loadingSubtopicsEl = document.getElementById('rl-live-loading-subtopics');
        if (loadingSubtopicsEl) {
            loadingSubtopicsEl.innerHTML = `<div style="color:#fca5a5;">${escapeHtml(friendly.icon)} ${escapeHtml(friendly.title)}</div>`;
        }

        const headline = document.getElementById('rlLiveStatusHeadline');
        const sub = document.getElementById('rlLiveStatusSub');
        const retryCall = `startLiveResearchFromModal('${escapeHtml(slug)}', '${escapeHtml(effectiveTopic).replace(/'/g, "\\'")}')`;
        if (headline) {
            headline.innerHTML = `${friendly.icon} <span style="color:#f87171;">${escapeHtml(friendly.title)}</span>`;
        }
        if (sub) {
            sub.innerHTML = renderFriendlyAiErrorCard(friendly, {
                compact: true,
                onRetryClick: retryCall
            });
        }
        showToast(`${friendly.icon} ${friendly.title}`, 'error', 7000);
        // Atualiza a aba de pesquisa em segundo plano para destravar o card ("Sintetizando...") e refletir arquivos já salvos
        try {
            await fetchFreshResearch(proj, slug);
            renderProjectResearchTab();
        } catch (_) { }
    } finally {
        isResearchRunningLive = false;
    }
}

/**
 * Handler invocado via SSE em tempo real a cada evento do motor de pesquisa
 */
function handleResearchLiveProgress(info) {
    if (!info) return;
    console.log('⚡ [Live Research SSE]:', info);

    const headlineText = document.getElementById('rlLiveStatusText');
    const headline = document.getElementById('rlLiveStatusHeadline');
    const sub = document.getElementById('rlLiveStatusSub');
    const bar = document.getElementById('rlLiveBarFill');
    const counter = document.getElementById('rlLiveCounter');

    const activeProvName = window.AI_GATEWAY_CONFIG?.providerName || (window.AI_GATEWAY_CONFIG?.provider ? window.AI_GATEWAY_CONFIG.provider.toUpperCase() : 'IA');

    if (info.step === 'decomposing') {
        if (headlineText) headlineText.textContent = 'Mapeando árvore de subtópicos com IA...';
        if (sub) sub.textContent = `Consultando o modelo neural ${activeProvName} para taxonomia de conhecimento...`;
    }

    if (info.step === 'decomposed' && Array.isArray(info.subtopics)) {
        if (window.AiAutoRetryManager) window.AiAutoRetryManager.recordProgress();
        const listContainer = document.getElementById('rlLiveListContainer');
        if (listContainer) {
            listContainer.innerHTML = info.subtopics.map((st, i) => {
                const index = i + 1;
                const layerTooltip = st.layer === 'actionable'
                    ? '🛠️ Actionable — Especificação prática e código adaptado à stack'
                    : '📘 Knowledge — Conhecimento teórico e conceitual';
                return `
                    <div id="rl-live-card-${index}" class="rl-subtopic-item live-pending" data-index="${index}">
                        <div class="rl-subtopic-top">
                            <div style="display:flex; align-items:flex-start; gap:10px; min-width:0; flex:1;">
                                <span class="rl-layer-icon-tip" title="${layerTooltip}">
                                    ${st.layer === 'actionable' ? '🛠️' : '📘'}
                                </span>
                                <div style="min-width:0; flex:1;">
                                    <div id="rl-live-card-title-${index}" class="rl-live-card-title" style="color:#ffffff; font-weight:700; font-size:13.5px;">${escapeHtml(st.title || st.name)}</div>
                                    <div id="rl-live-card-file-${index}" style="font-family:var(--font-mono); font-size:10px; color:var(--text-tertiary); margin-top:2px;">
                                        ${st.layer === 'actionable' ? 'actionable/' : 'knowledge/'}...
                                    </div>
                                </div>
                            </div>
                            <span id="rl-live-badge-${index}" class="rl-live-badge pending">⏳ Na Fila</span>
                        </div>
                        <div class="rl-subtopic-desc" style="margin-top:6px;">${escapeHtml(st.description || st.goal || '')}</div>
                    </div>
                `;
            }).join('');
        }
        if (counter) counter.textContent = `0 / ${info.total} concluídos (0%)`;
    }

    if (info.step === 'synthesizing') {
        const curr = info.current || 1;
        const total = info.total || 8;
        const pct = Math.max(3, Math.round(((curr - 1) / total) * 100));

        if (headline) {
            headline.innerHTML = `<span class="rl-live-spinner"></span> <span>Sintetizando [${curr}/${total}]: ${escapeHtml(info.subtopic || '')}</span>`;
        }
        if (sub) {
            sub.textContent = `Pesquisando fundamentos, boas práticas e gerando documentação técnica em ${info.layer || 'knowledge'}/...`;
        }
        if (bar) bar.style.width = pct + '%';
        if (counter) counter.textContent = `${curr - 1} / ${total} concluídos (${pct}%)`;

        // Atualiza o card específico
        const card = document.getElementById(`rl-live-card-${curr}`);
        if (card) {
            card.classList.remove('live-pending');
            card.classList.remove('live-completed');
            card.classList.add('live-active');

            const badge = document.getElementById(`rl-live-badge-${curr}`);
            if (badge) {
                badge.className = 'rl-live-badge active';
                badge.innerHTML = `<span class="rl-live-spinner"></span> Sintetizando com IA...`;
            }
            card.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
    }

    if (info.step === 'file-generated') {
        // Progresso real (novo arquivo gravado no disco, não apenas reaproveitado) zera o contador de falhas consecutivas
        if (!info.reused && window.AiAutoRetryManager) {
            window.AiAutoRetryManager.recordProgress();
        }
        const curr = info.current || 1;
        const total = info.total || 8;
        const pct = Math.round((curr / total) * 100);

        if (headline) {
            headline.innerHTML = `<span>✓ [${curr}/${total}] Arquivo gerado: ${escapeHtml(info.file || '')}</span>`;
        }
        if (sub) {
            sub.textContent = `Gravação física realizada com sucesso no disco em ${escapeHtml(info.path || '')}.`;
        }
        if (bar) bar.style.width = pct + '%';
        if (counter) counter.textContent = `${curr} / ${total} concluídos (${pct}%)`;

        // Atualiza o card para completed
        const card = document.getElementById(`rl-live-card-${curr}`);
        if (card) {
            card.classList.remove('live-pending');
            card.classList.remove('live-active');
            card.classList.add('live-completed');

            const badge = document.getElementById(`rl-live-badge-${curr}`);
            if (badge) {
                badge.className = 'rl-live-badge completed';
                badge.innerHTML = `✅ Gerado ${info.reused ? '(Reaproveitado)' : ''}`;
            }

            const fileEl = document.getElementById(`rl-live-card-file-${curr}`);
            if (fileEl && info.path) {
                fileEl.style.color = '#34d399';
                fileEl.textContent = info.path;
            }

            const titleEl = document.getElementById(`rl-live-card-title-${curr}`);
            if (titleEl && info.path) {
                const fullRelPath = `projects/${currentProject}/RESEARCH/${info.slug || activeLiveSlug}/${info.path}`;
                titleEl.innerHTML = `<a class="rl-subtopic-link" onclick="openFileEditor('${escapeHtml(fullRelPath)}'); closeDecomposeModal();" title="Clique para ler ou editar este documento">${escapeHtml(info.subtopic || '')}</a>`;
            }
        }
    }

    if (info.step === 'completed') {
        finalizeLiveResearch(info.slug || activeLiveSlug, info.topic, info);
    }
}
window.handleResearchLiveProgress = handleResearchLiveProgress;

/**
 * Finaliza visualmente a pesquisa em tempo real com estado comemorativo e ações rápidas
 */
async function finalizeLiveResearch(slug, topic, data) {
    if (window.AiAutoRetryManager) window.AiAutoRetryManager.resetAll();
    if (typeof clearAiInferenceError === 'function') clearAiInferenceError();
    const headline = document.getElementById('rlLiveStatusHeadline');
    const sub = document.getElementById('rlLiveStatusSub');
    const bar = document.getElementById('rlLiveBarFill');
    const counter = document.getElementById('rlLiveCounter');
    const actionsBox = document.getElementById('rlLiveCompletedActions');

    if (headline) {
        headline.innerHTML = `🎉 <span>Síntese Concluída com Sucesso!</span>`;
    }
    if (sub) {
        const isEn = getActiveCockpitLang() === 'en';
        const count = data?.generatedCount || data?.total || 8;
        const totTok = Number(data?.totalTokens || 0);
        const reusedCount = Number(data?.reusedCount || 0);
        const reusedTok = Number(data?.reusedTokens || 0);
        let metricsNote = '';
        if (totTok > 0 || reusedCount > 0) {
            const parts = [];
            if (totTok > 0) parts.push(`${formatCompactTokens(totTok)} tokens`);
            if (reusedCount > 0) {
                parts.push(isEn
                    ? `${reusedCount} reused (${formatCompactTokens(reusedTok)} tokens saved)`
                    : `${reusedCount} reaproveitado(s) (${formatCompactTokens(reusedTok)} tokens economizados)`);
            }
            metricsNote = `<div style="margin-top:6px; font-size:12px; color:#6ee7b7;">💚 ${isEn ? 'This research' : 'Esta pesquisa'}: ${parts.join(' · ')} &nbsp;<a href="#" onclick="event.preventDefault(); closeDecomposeModal(); showUsageView();" style="color:#38bdf8; text-decoration:underline;">${isEn ? 'Open AI Economy ↗' : 'Ver Economia de IA ↗'}</a></div>`;
        }
        sub.innerHTML = (isEn
            ? `All <strong>${count} documents</strong> were synthesized and saved to disk under <code>knowledge/</code> and <code>actionable/</code>.`
            : `Todos os <strong>${count} documentos</strong> foram sintetizados e gravados no disco em <code>knowledge/</code> e <code>actionable/</code>.`) + metricsNote;
    }
    if (bar) {
        bar.style.width = '100%';
        bar.classList.add('completed-glow');
    }
    if (counter) {
        counter.textContent = `100% Concluído`;
    }

    if (actionsBox) {
        actionsBox.style.display = 'flex';
        actionsBox.style.gap = '10px';
        actionsBox.style.flexWrap = 'wrap';
        actionsBox.style.alignItems = 'center';
        actionsBox.innerHTML = `
            <button class="btn-rl-action" onclick="openResearchFolderInExplorer('${escapeHtml(slug)}')">
                <span>📂</span> Abrir Pasta no Explorer
            </button>
            <button class="btn-rl-action" onclick="openOverviewDoc('${escapeHtml(slug)}'); closeDecomposeModal();">
                <span>📄</span> Ver OVERVIEW.md
            </button>
            <button class="btn-rl-action primary" onclick="refreshAndRenderDecomposeModal('${escapeHtml(slug)}')">
                <span>✓</span> Ver Catálogo Completo &amp; Gerenciar
            </button>
        `;
    }

    showSecondBrainToast(`🎉 Pesquisa concluída! Arquivos salvos e prontos para navegação.`);

    // Recarrega lista e atualiza aba no background
    const proj = currentProject || (currentProjectData && currentProjectData.name);
    if (proj) {
        try {
            const rRes = await fetch(`/api/projects/${encodeURIComponent(proj)}/research`);
            if (rRes.ok) {
                const rData = await rRes.json();
                currentResearchesList = rData.researches || [];
                renderProjectResearchTab();
            }
        } catch (e) { }
    }
}

async function refreshAndRenderDecomposeModal(slug) {
    const proj = currentProject || (currentProjectData && currentProjectData.name);
    if (!proj) return;
    try {
        const rRes = await fetch(`/api/projects/${encodeURIComponent(proj)}/research`);
        if (rRes.ok) {
            const rData = await rRes.json();
            currentResearchesList = rData.researches || [];
            const updated = currentResearchesList.find(r => r.slug === slug);
            if (updated) {
                renderDecomposeModalContent(updated);
            }
        }
    } catch (e) { }
}

let currentProposedSubtopics = null;


/**
 * Consulta a IA para gerar novos subtópicos sob demanda
 */
async function forceReDecompose(slug, topic, definition) {
    const subEl = document.getElementById('decModalSub');
    const contentEl = document.getElementById('decModalContent');
    if (!contentEl) return;

    const activeProvName = window.AI_GATEWAY_CONFIG?.providerName || (window.AI_GATEWAY_CONFIG?.provider ? window.AI_GATEWAY_CONFIG.provider.toUpperCase() : 'IA');
    if (subEl) subEl.textContent = `Mapeando nova proposta de subtópicos com o modelo ${activeProvName}...`;

    contentEl.innerHTML = `
        <div style="text-align:center; padding: 40px 20px; color: var(--text-tertiary);">
            <div class="ai-sparkles" style="font-size:32px; margin-bottom:12px; display:inline-block;">🔮</div>
            <div>Consultando IA para mapear subtópicos estruturados...</div>
        </div>
    `;

    try {
        const uiLang = getActiveCockpitLang();
        const res = await fetch('/api/ai/decompose', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Brain-Lang': uiLang
            },
            body: JSON.stringify({ topic, definition, projectName: currentProject, lang: uiLang })
        });

        if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            const errObj = buildAiErrorFromResponse(
                res,
                errData,
                'Não foi possível decompor este tema.',
                'Could not decompose this topic.'
            );
            markAiInferenceError(errObj, { context: 'decompose-existing' });
            throw errObj;
        }
        const data = await res.json();
        if (window.AiAutoRetryManager) window.AiAutoRetryManager.recordProgress();
        const subtopics = data.subtopics || [];
        currentProposedSubtopics = subtopics;

        if (subEl) {
            subEl.innerHTML = `✨ A IA sugeriu <strong>${subtopics.length} novos subtópicos</strong>. Clique em <em>Aplicar Proposta</em> para salvar no contrato da pesquisa.`;
        }

        contentEl.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:14px; flex-wrap:wrap; gap:8px;">
                <div style="font-size:12px; color:var(--text-secondary);">
                    Local físico: <code style="font-size:11px; background:rgba(255,255,255,0.06); padding:2px 6px; border-radius:4px; font-family:var(--font-mono);">projects/${escapeHtml(currentProject)}/RESEARCH/${escapeHtml(slug)}/</code>
                </div>
                <div style="display:flex; gap:8px; align-items:center; flex-wrap:wrap;">
                    <button class="btn-rl-action" onclick="openResearchFolderInExplorer('${escapeHtml(slug)}')">
                        <span>📂</span> Abrir Pasta no Explorer
                    </button>
                    <button class="btn-decompose-preview" onclick="cancelProposedSubtopics('${escapeHtml(slug)}')" title="Descarta esta proposta e volta ao plano anterior">
                        <span>↩️</span> Manter Anterior
                    </button>
                    <button class="btn-decompose-preview" onclick="forceReDecompose('${escapeHtml(slug)}', '${escapeHtml(topic).replace(/'/g, "\\'")}', '${escapeHtml(definition).replace(/'/g, "\\'")}')" title="Pede para a IA gerar uma proposta diferente">
                        <span>🔄</span> Gerar Nova Proposta
                    </button>
                    <button class="btn-rl-action primary" onclick="applyProposedSubtopics('${escapeHtml(slug)}', '${escapeHtml(topic).replace(/'/g, "\\'")}')" title="Salva esta nova estrutura de subtópicos no contrato da pesquisa">
                        <span>✅</span> Aplicar Proposta
                    </button>
                </div>
            </div>
            <div class="rl-subtopic-list">
                ${subtopics.map(st => {
            const layerTooltip = st.layer === 'actionable'
                ? '🛠️ Actionable — Especificação prática e código adaptado à stack'
                : '📘 Knowledge — Conhecimento teórico e conceitual';
            return `
                        <div class="rl-subtopic-item">
                            <div class="rl-subtopic-top">
                                <div style="display:flex; align-items:flex-start; gap:10px; min-width:0; flex:1;">
                                    <span class="rl-layer-icon-tip" title="${layerTooltip}">
                                        ${st.layer === 'actionable' ? '🛠️' : '📘'}
                                    </span>
                                    <div style="min-width:0; flex:1;">
                                        <div class="rl-subtopic-name" style="color:#ffffff; font-weight:700; font-size:13.5px;">${escapeHtml(st.title || st.name)}</div>
                                    </div>
                                </div>
                            </div>
                            <div class="rl-subtopic-desc" style="margin-top:6px;">${escapeHtml(st.description || st.goal || '')}</div>
                        </div>
                    `;
        }).join('')}
            </div>
        `;
    } catch (err) {
        const friendly = normalizeClientAiError(err);
        const retryCall = `forceReDecompose('${escapeHtml(slug)}', '${escapeHtml(topic).replace(/'/g, "\\'")}', '${escapeHtml(definition).replace(/'/g, "\\'")}')`;
        contentEl.innerHTML = renderFriendlyAiErrorCard(friendly, {
            onRetryClick: retryCall
        });
    }
}

/**
 * Aplica os subtópicos propostos pela IA salvando-os no _meta.json do projeto
 */
async function applyProposedSubtopics(slug, topic) {
    if (!currentProposedSubtopics || currentProposedSubtopics.length === 0) return;
    const proj = currentProject || (currentProjectData && currentProjectData.name);
    try {
        const res = await fetch(`/api/projects/${encodeURIComponent(proj)}/research/${encodeURIComponent(slug)}/subtopics`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ subtopics: currentProposedSubtopics })
        });
        if (!res.ok) throw new Error('Falha ao salvar novos subtópicos.');

        showSecondBrainToast('✅ Nova estrutura de subtópicos salva no contrato da pesquisa!');

        // Atualiza a lista em memória
        const rRes = await fetch(`/api/projects/${encodeURIComponent(proj)}/research`);
        if (rRes.ok) {
            const data = await rRes.json();
            currentResearchesList = data.researches || [];
            const updated = currentResearchesList.find(r => r.slug === slug);
            if (updated) {
                renderDecomposeModalContent(updated);
            }
        }
    } catch (err) {
        showToast('Erro ao aplicar proposta: ' + err.message, 'error', 4000);
    }
}

/**
 * Descarta a proposta gerada e recarrega os subtópicos salvos no contrato
 */
async function cancelProposedSubtopics(slug) {
    const proj = currentProject || (currentProjectData && currentProjectData.name);
    const updated = (currentResearchesList || []).find(r => r.slug === slug);
    if (updated) {
        renderDecomposeModalContent(updated);
        showToast('↩️ Proposta descartada. Plano anterior preservado.', 'info', 3000);
    } else {
        closeDecomposeModal();
    }
}

/**
 * Exclui um documento individual da pesquisa
 */
async function confirmDeleteResearchFile(slug, relPath, title) {
    const ok = await showBrainConfirm({
        title: 'Excluir Documento',
        badge: '🗑️ EXCLUSÃO PERMANENTE',
        icon: '🗑️',
        message: `Tem certeza que deseja excluir o documento <strong>"${escapeHtml(title)}"</strong>?<br><br><span style="color:var(--text-tertiary); font-size:12px; font-family:var(--font-mono);">${escapeHtml(relPath)}</span><br><br>Esta ação removerá o arquivo físico do disco e atualizará o índice <code>OVERVIEW.md</code>.`,
        confirmText: 'Excluir Documento',
        cancelText: 'Cancelar',
        danger: true
    });
    if (!ok) return;

    if (!isLocalEnvironment()) {
        showOnlineDemoNotice('excluir arquivos físicos do disco');
        return;
    }

    try {
        const res = await fetch(`/api/projects/${encodeURIComponent(currentProject)}/research/${encodeURIComponent(slug)}/file/delete`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ relPath })
        });

        if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            throw new Error(errData.error || 'Erro ao excluir arquivo.');
        }

        showSecondBrainToast(`🗑️ Documento "${title}" excluído do disco com sucesso!`);

        // Recarrega pesquisas do projeto para sincronizar tudo
        const researchRes = await fetch(`/api/projects/${encodeURIComponent(currentProject)}/research`);
        if (researchRes.ok) {
            const data = await researchRes.json();
            currentResearchesList = data.researches || [];
            const updated = currentResearchesList.find(r => r.slug === slug);
            if (updated) {
                renderDecomposeModalContent(updated);
            } else {
                closeDecomposeModal();
            }
            // Atualiza contadores no card
            renderProjectResearchTab();
        }
    } catch (err) {
        showToast('Erro ao excluir: ' + err.message, 'error', 5000);
    }
}

/**
 * Exclui permanentemente um laboratório de pesquisa e todos os seus arquivos
 */
async function confirmDeleteResearchLab(slug, topic) {
    const ok = await showBrainConfirm({
        title: 'Excluir Laboratório de Pesquisa',
        badge: '⚠️ ATENÇÃO &middot; EXCLUSÃO TOTAL',
        icon: '⚠️',
        message: `Tem certeza que deseja excluir permanentemente o laboratório <strong>"${escapeHtml(topic)}"</strong>?<br><br>Todos os arquivos em <code>knowledge/</code> e <code>actionable/</code> desta pesquisa serão apagados do disco.`,
        confirmText: 'Excluir Laboratório e Arquivos',
        cancelText: 'Cancelar',
        danger: true
    });
    if (!ok) return;

    if (!isLocalEnvironment()) {
        showOnlineDemoNotice('excluir laboratórios de pesquisa no disco');
        return;
    }

    try {
        const res = await fetch(`/api/projects/${encodeURIComponent(currentProject)}/research/${encodeURIComponent(slug)}/delete`, {
            method: 'POST'
        });

        if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            throw new Error(errData.error || 'Erro ao excluir pesquisa.');
        }

        showSecondBrainToast(`🗑️ Laboratório "${topic}" excluído com sucesso!`);
        await renderProjectResearchTab();
    } catch (err) {
        showToast('Erro ao excluir laboratório: ' + err.message, 'error', 5000);
    }
}

function closeDecomposeModal() {
    if (window.AiAutoRetryManager) window.AiAutoRetryManager.cancelAll();
    const modal = document.getElementById('decomposeModal');
    if (modal) {
        modal.style.display = 'none';
        document.body.style.overflow = '';
    }
}

function handleDecomposeBackdropClick(e) {
    if (e.target && e.target.id === 'decomposeModal') {
        triggerModalStaticFeedback(e.target);
    }
}

/**
 * Abre o arquivo OVERVIEW.md da pesquisa no editor/visualizador do Brain UI
 */
function openOverviewDoc(slug) {
    const path = `projects/${currentProject}/RESEARCH/${slug}/OVERVIEW.md`;
    if (typeof navigateTo === 'function') {
        navigateTo(path);
    } else {
        openFileEditor(path);
    }
}

/**
 * Abre a pasta da pesquisa no Windows Explorer
 */
async function openResearchFolderInExplorer(slug) {
    const proj = currentProject || (currentProjectData && currentProjectData.name);
    if (!proj) {
        showToast('Projeto não selecionado.', 'error');
        return;
    }
    const folderPath = `projects/${proj}/RESEARCH/${slug}`;
    await openSystemFolder(folderPath);
}

/**
 * Exclui todos os arquivos gerados de uma pesquisa após confirmação explícita do usuário
 */
async function confirmDeleteAllResearchFiles(slug, topic) {
    const ok = await showBrainConfirm({
        title: 'Excluir Todos os Arquivos',
        badge: '⚠️ EXCLUSÃO EM MASSA',
        icon: '🗑️',
        message: `Tem certeza que deseja excluir <strong>TODOS os arquivos</strong> do laboratório <strong>"${escapeHtml(topic)}"</strong>?<br><br>Todos os documentos gerados em <code>knowledge/</code> e <code>actionable/</code> serão permanentemente excluídos do disco.<br><br><em>A definição, prompt vivo e histórico de versões serão preservados.</em>`,
        confirmText: 'Excluir Todos os Arquivos',
        cancelText: 'Cancelar',
        danger: true
    });
    if (!ok) return;

    if (!isLocalEnvironment()) {
        showOnlineDemoNotice('excluir arquivos gerados no disco');
        return;
    }

    try {
        const proj = currentProject || (currentProjectData && currentProjectData.name);
        const res = await fetch(`/api/projects/${encodeURIComponent(proj)}/research/${encodeURIComponent(slug)}/clear-files`, {
            method: 'POST'
        });

        if (!res.ok) {
            const errData = await res.json().catch(() => ({}));
            throw new Error(errData.error || 'Erro ao excluir arquivos.');
        }

        const data = await res.json();
        showSecondBrainToast(`🗑️ Todos os arquivos da pesquisa "${topic}" foram excluídos do disco!`);

        // Recarrega pesquisas do projeto para sincronizar tudo
        const researchRes = await fetch(`/api/projects/${encodeURIComponent(proj)}/research`);
        if (researchRes.ok) {
            const rData = await researchRes.json();
            currentResearchesList = rData.researches || [];
            const updated = currentResearchesList.find(r => r.slug === slug);
            if (updated) {
                renderDecomposeModalContent(updated);
            } else {
                closeDecomposeModal();
            }
            // Atualiza contadores no card
            renderProjectResearchTab();
        }
    } catch (err) {
        showToast('Erro ao excluir arquivos: ' + err.message, 'error', 5000);
    }
}

// ════════════════════════════════════════════════════════════
// AI GATEWAY MULTI-PROVEDOR (BYOK) — CONTROLLER COMPLETO
// Experiência UX/UI de Alta Fidelidade com Teste ao Vivo & Synaptic Pulse
// ════════════════════════════════════════════════════════════

const AI_PROVIDER_PRESETS = {
    gemini: {
        name: 'Google Gemini',
        icon: '✨',
        tag: 'Multimodal · 1M+ Contexto · Gratuito',
        placeholder: 'Cole sua chave de API Gemini aqui...',
        requiresKey: true,
        baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai'
    },
    groq: {
        name: 'Groq Cloud',
        icon: '🌐',
        tag: 'Gratuito & Ultra-rápido LPU',
        placeholder: 'Cole sua chave aqui...',
        requiresKey: true,
        baseUrl: 'https://api.groq.com/openai/v1'
    },
    openai: {
        name: 'OpenAI',
        icon: '🧠',
        tag: 'GPT & Raciocínio Avançado',
        placeholder: 'Cole sua chave aqui...',
        requiresKey: true,
        baseUrl: 'https://api.openai.com/v1'
    },
    anthropic: {
        name: 'Anthropic Claude',
        icon: '⚡',
        tag: 'Claude & Análise Profunda',
        placeholder: 'Cole sua chave aqui...',
        requiresKey: true,
        baseUrl: 'https://api.anthropic.com/v1'
    },
    openrouter: {
        name: 'OpenRouter',
        icon: '🚀',
        tag: 'Multi-modelos & Hub Unificado',
        placeholder: 'Cole sua chave aqui...',
        requiresKey: true,
        baseUrl: 'https://openrouter.ai/api/v1'
    },
    ollama: {
        name: 'Ollama Local',
        icon: '🦙',
        tag: '100% Local · Sem Nuvem · Zero Custo',
        placeholder: '(Não requer chave para Ollama local)',
        requiresKey: false,
        baseUrl: 'http://localhost:11434/v1'
    },
    custom: {
        name: 'Endpoint Customizado',
        icon: '⚙️',
        tag: 'OpenAI-Compatible REST API',
        placeholder: 'Cole sua chave aqui (se necessária)...',
        requiresKey: false,
        baseUrl: 'http://localhost:8000/v1'
    }
};

window.AI_GATEWAY_CONFIG = null;

/**
 * Carrega a configuração e status da IA e atualiza o badge na Topbar
 */
async function loadAiGatewayStatus() {
    try {
        const res = await fetch('/api/ai/config');
        if (!res.ok) throw new Error('Não foi possível obter configuração de IA.');
        const config = await res.json();
        window.AI_GATEWAY_CONFIG = config;
        updateAiGatewayPillUI(config);

        // Se a IA não estiver configurada e for a primeira vez no Cockpit, exibe onboarding suave
        if (!config.configured && !localStorage.getItem('ai_onboarding_shown') && isLocalEnvironment()) {
            localStorage.setItem('ai_onboarding_shown', '1');
            setTimeout(() => {
                openAiWelcomeModal();
            }, 800);
        }
    } catch (err) {
        console.warn('⚠️ [AI Gateway] Modo offline ou demo web:', err.message);
        // Fallback gracioso para modo demonstração
        const demoConfig = {
            configured: false,
            provider: 'groq',
            providerName: 'Groq Cloud',
            model: 'llama-3.3-70b-versatile'
        };
        window.AI_GATEWAY_CONFIG = demoConfig;
        updateAiGatewayPillUI(demoConfig);
    }
}

/**
 * Atualiza o Pill na Topbar (#btnAiGatewayModal)
 */
function updateAiGatewayPillUI(config) {
    const btn = document.getElementById('btnAiGatewayModal');
    const label = document.getElementById('aiStatusPillProvider');
    const dot = document.getElementById('aiStatusPillDot');
    if (!btn || !label) return;

    btn.classList.remove('connected', 'unconfigured', 'quota-exceeded');

    const quotaErr = (config && config.lastError && (config.lastError.isRateLimit || config.lastError.quotaExceeded)) ? config.lastError :
        (lastAiInferenceError && (lastAiInferenceError.isRateLimit || lastAiInferenceError.quotaExceeded)) ? lastAiInferenceError : null;

    if (quotaErr) {
        btn.classList.add('quota-exceeded');
        const prov = quotaErr.providerName || quotaErr.provider || config.providerName || config.provider || 'Anthropic Claude';
        const model = quotaErr.model || config.model || '';
        const shortModel = model ? model.split('/').pop() : '';
        label.textContent = `${prov} • ${shortModel || 'Cota Esgotada'}`;
        btn.title = `⚠️ Cota/Rate Limit (429) esgotado em ${prov}${shortModel ? ' (' + shortModel + ')' : ''}. Clique para abrir as configurações e trocar de modelo ou provedor.`;
        if (dot) dot.className = 'status-dot live';
        return;
    }

    if (config.configured) {
        btn.classList.add('connected');
        const shortModel = (config.model || '').split('/').pop();
        label.textContent = `${config.providerName || config.provider} • ${shortModel}`;
        btn.title = `Motor Ativo: ${config.providerName || config.provider} (${config.model || 'Padrão'}). Clique para configurar IA.`;
        if (dot) dot.className = 'status-dot live';
    } else {
        btn.classList.add('unconfigured');
        label.textContent = `Conectar IA`;
        btn.title = `Nenhuma IA configurada. Clique para conectar Groq, OpenAI, Claude ou Ollama.`;
        if (dot) dot.className = 'status-dot snapshot';
    }
}

/**
 * Dispara o Pulso Sináptico 3D no Three.js
 */
function triggerSynapticPulse() {
    console.log('⚡ [AI Gateway] Disparando pulso sináptico nos neurônios do Grafo 3D!');
    if (graph && typeof graph.pulseSurge === 'function') {
        graph.pulseSurge();
    }
    if (projectGraph && typeof projectGraph.pulseSurge === 'function') {
        projectGraph.pulseSurge();
    }
}
window.triggerSynapticPulse = triggerSynapticPulse;

/**
 * Modal 1: Onboarding / Boas-Vindas ("Conectar Cérebro Digital")
 */
function openAiWelcomeModal() {
    const modal = document.getElementById('aiWelcomeModal');
    if (modal) {
        modal.style.display = 'flex';
        document.body.style.overflow = 'hidden';
    }
}

function closeAiWelcomeModal() {
    const modal = document.getElementById('aiWelcomeModal');
    if (modal) {
        modal.style.display = 'none';
        document.body.style.overflow = '';
    }
}

function handleAiWelcomeBackdropClick(e) {
    if (e.target && e.target.id === 'aiWelcomeModal') {
        closeAiWelcomeModal();
    }
}

function proceedFromWelcomeToSettings() {
    closeAiWelcomeModal();
    openAiSettingsModal();
}

/**
 * Popula e sincroniza as opções do dropdown de modelos de IA
 */
function populateAiModelSelect(modelList, selectedModelId) {
    const modelSelect = document.getElementById('aiModelSelect');
    const customInput = document.getElementById('aiCustomModelInput');
    if (!modelSelect || !Array.isArray(modelList) || modelList.length === 0) return;

    const previousVal = selectedModelId || (isManualModelMode && customInput?.value.trim() ? customInput.value.trim() : modelSelect.value);
    modelSelect.innerHTML = '';

    // Agrupamento semântico dinâmico por finalidade
    const categoryLabels = {
        recommended: '🌟 Recomendados para Arquitetura & Raciocínio',
        fast: '⚡ Rápidos & Baixa Latência',
        code: '🛠️ Abertos & Código (Open-Weights)',
        general: '📦 Outros Modelos de Chat'
    };

    const groups = {};
    modelList.forEach(m => {
        let id = '';
        let name = '';
        let ctx = '';
        let category = 'general';

        if (typeof m === 'string') {
            id = m;
            name = m;
        } else if (m && typeof m === 'object') {
            id = m.id || m.name || m.value || '';
            name = m.name || m.label || m.displayName || m.display_name || id;
            ctx = m.contextWindow ? ` — ${Math.round(m.contextWindow / 1024)}k contexto` : '';
            category = m.category || 'general';
        }
        if (!id) return;

        if (!groups[category]) groups[category] = [];
        const label = (name && name !== id && !name.includes(id))
            ? `${name} (${id})${ctx}`
            : `${id}${ctx}`;

        groups[category].push({ id, label });
    });

    const categoryKeys = ['recommended', 'fast', 'code', 'general'].filter(k => groups[k] && groups[k].length > 0);
    const useOptGroups = categoryKeys.length > 1;

    if (useOptGroups) {
        categoryKeys.forEach(catKey => {
            const optgroup = document.createElement('optgroup');
            optgroup.label = categoryLabels[catKey] || catKey;
            groups[catKey].forEach(item => {
                const opt = document.createElement('option');
                opt.value = item.id;
                opt.textContent = item.label;
                optgroup.appendChild(opt);
            });
            modelSelect.appendChild(optgroup);
        });
    } else {
        (groups[categoryKeys[0]] || []).forEach(item => {
            const opt = document.createElement('option');
            opt.value = item.id;
            opt.textContent = item.label;
            modelSelect.appendChild(opt);
        });
    }

    const optionsArray = Array.from(modelSelect.options);
    if (previousVal && optionsArray.some(o => o.value === previousVal)) {
        modelSelect.value = previousVal;
    } else if (modelSelect.options.length > 0) {
        modelSelect.selectedIndex = 0;
    }

    if (customInput && (!customInput.value || !isManualModelMode)) {
        customInput.value = modelSelect.value;
    }
}

/**
 * Modal 2: Principal BYOK (Configuração de IA)
 */
async function openAiSettingsModal() {
    if (window.AiAutoRetryManager) window.AiAutoRetryManager.pauseAll();
    const modal = document.getElementById('aiSettingsModal');
    if (!modal) return;

    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';

    // Renderiza banner contextual de alerta se a cota/taxa foi esgotada
    if (typeof renderAiSettingsQuotaBanner === 'function') {
        renderAiSettingsQuotaBanner();
    }

    // Limpa feedbacks anteriores
    const feedback = document.getElementById('aiTestFeedback');
    if (feedback) {
        feedback.style.display = 'none';
        feedback.className = 'ai-test-feedback';
        feedback.innerHTML = '';
    }

    // Carrega dados frescos da configuração
    try {
        const res = await fetch('/api/ai/config');
        if (res.ok) {
            window.AI_GATEWAY_CONFIG = await res.json();
            updateAiGatewayPillUI(window.AI_GATEWAY_CONFIG);
            if (typeof renderAiSettingsQuotaBanner === 'function') {
                renderAiSettingsQuotaBanner();
            }
        }
    } catch (e) { }

    const cfg = window.AI_GATEWAY_CONFIG || { provider: 'groq' };

    const providerSelect = document.getElementById('aiProviderSelect');
    if (providerSelect && cfg.provider) {
        providerSelect.value = cfg.provider;
    }

    // Configura inputs baseado no provedor
    onProviderSelectChange();

    // Se já tiver chave configurada, insere máscara visual e exibe badge de conexão ativa
    const keyInput = document.getElementById('aiApiKeyInput');
    if (keyInput) {
        keyInput.value = cfg.apiKeyMasked || '';
        keyInput.dataset.isMasked = cfg.hasKey ? 'true' : 'false';
        if (!keyInput.dataset.hasInputKeyReset) {
            keyInput.dataset.hasInputKeyReset = 'true';
            keyInput.addEventListener('input', () => {
                keyInput.dataset.isMasked = 'false';
                setAiTestButtonStatus('idle');
                const prov = document.getElementById('aiProviderSelect')?.value || 'groq';
                updateAiTerminalStatus('idle', { provider: prov });
            });
        }
    }

    if (feedback) {
        feedback.style.display = 'none';
        feedback.className = 'ai-test-feedback';
        feedback.innerHTML = '';
    }

    const modelStepTitle = document.getElementById('aiModelStepTitle');
    if (modelStepTitle) {
        modelStepTitle.textContent = '3. Modelo de IA';
    }

    // Base URL
    const baseUrlInput = document.getElementById('aiBaseUrlInput');
    if (baseUrlInput) {
        baseUrlInput.value = cfg.baseUrl || '';
    }

    // Reseta modo de modelo para o padrão (dropdown dinâmico)
    setManualModelMode(false);

    // Sincroniza mudanças no dropdown com o input manual alternativo
    const modelSelect = document.getElementById('aiModelSelect');
    const customModelInput = document.getElementById('aiCustomModelInput');

    if (customModelInput && cfg.model) {
        customModelInput.value = cfg.model;
    }

    if (modelSelect && !modelSelect.dataset.hasInputSync) {
        modelSelect.dataset.hasInputSync = 'true';
        modelSelect.addEventListener('change', () => {
            const input = document.getElementById('aiCustomModelInput');
            if (input && modelSelect.value) {
                input.value = modelSelect.value;
            }
            if (lastAiInferenceError) {
                const hintEl = document.getElementById('aiQuotaBannerHint');
                const banner = document.getElementById('aiSettingsQuotaBanner');
                if (hintEl && banner && banner.style.display !== 'none') {
                    hintEl.innerHTML = `✨ <strong>Novo modelo selecionado (${escapeHtml(modelSelect.value)})!</strong> Clique em <em>Salvar e Ativar ⚡</em> abaixo para restabelecer a inferência imediata.`;
                }
            }
        });
    }

    // Sincroniza Parâmetros de Execução com a configuração real do .env
    const cacheInput = document.getElementById('aiCacheHoursInput');
    if (cacheInput) {
        const hours = (cfg.cacheHours !== undefined && cfg.cacheHours !== null && !isNaN(cfg.cacheHours))
            ? cfg.cacheHours
            : 24;
        cacheInput.value = `${hours}h`;
        cacheInput.closest('.ai-param-detail-input-wrap')?.classList.remove('input-error');
    }

    const retriesInput = document.getElementById('aiMaxRetriesInput');
    if (retriesInput) {
        const retries = (cfg.maxRetries !== undefined && cfg.maxRetries !== null && !isNaN(cfg.maxRetries))
            ? cfg.maxRetries
            : 2;
        retriesInput.value = retries;
        retriesInput.closest('.ai-param-detail-input-wrap')?.classList.remove('input-error');
    }

    // Inicializa restrições de digitação e validação contínua nos parâmetros
    setupAiParamsInputValidation();

    // Ao abrir a tela: se já configurado com chave válida (ou provedor local sem chave),
    // provoca automaticamente o botão testar para validar a conexão, medir a latência real
    // e carregar os modelos disponíveis diretamente da API em tempo real (zero listas fixas)
    const preset = AI_PROVIDER_PRESETS[cfg.provider] || AI_PROVIDER_PRESETS.groq;
    const canAutoTest = (cfg.hasKey && cfg.configured) || (!preset.requiresKey && cfg.configured);

    if (canAutoTest) {
        testCurrentAiConnection();
    } else {
        updateAiTerminalStatus('idle', {
            provider: cfg.provider || 'groq'
        });
    }
}

/**
 * Atualiza o estado visual do botão de teste de chave (ícone de chave com neon cintilante)
 * @param {'idle' | 'testing' | 'success' | 'valid' | 'error' | 'invalid'} status
 */
function setAiTestButtonStatus(status) {
    const btn = document.getElementById('btnTestAiConnection');
    if (!btn) return;

    btn.classList.remove('is-testing', 'is-valid', 'is-success', 'is-invalid', 'is-error');

    if (status === 'testing') {
        btn.classList.add('is-testing');
        btn.disabled = true;
        btn.title = 'Testando conexão e validando chave...';
    } else if (status === 'success' || status === 'valid') {
        btn.classList.add('is-valid');
        btn.disabled = false;
        btn.title = 'Provedor e chave validados com sucesso (Conectado)';
    } else if (status === 'error' || status === 'invalid') {
        btn.classList.add('is-invalid');
        btn.disabled = false;
        btn.title = 'Falha na validação da chave (Clique para tentar novamente)';
    } else {
        btn.disabled = false;
        btn.title = 'Testar e validar chave da API';
    }
}

/**
 * Atualiza o Console do Terminal ao Vivo no Modal de Configuração de IA
 * @param {'idle' | 'testing' | 'success' | 'error'} status 
 * @param {Object} details 
 */
function updateAiTerminalStatus(status, details = {}) {
    const term = document.getElementById('aiModalTerminalOutput');
    if (!term) return;

    // Sincroniza o botão da chave com o status
    setAiTestButtonStatus(status);

    const card = term.closest('.ai-card-terminal') || document.getElementById('aiModalTerminalCard');
    const providerRaw = details.provider || document.getElementById('aiProviderSelect')?.value || 'groq';
    const providerPreset = (window.AI_PROVIDER_PRESETS && window.AI_PROVIDER_PRESETS[providerRaw]) || {};
    const providerName = providerPreset.name || providerRaw.toUpperCase();
    const providerUpper = providerRaw.toUpperCase();

    // Remove todas as classes de estado anteriores
    const stateClasses = ['is-idle', 'is-testing', 'is-success', 'is-error'];
    if (card) {
        card.classList.remove(...stateClasses);
        card.classList.add(`is-${status}`);
    }
    term.classList.remove(...stateClasses);
    term.classList.add(`is-${status}`);

    if (status === 'idle') {
        term.innerHTML = `<code><span class="t-dim">$</span> ENGINE: ${escapeHtml(providerUpper)} [STANDBY]
<span class="t-amber">[IDLE]</span> Clique no botão da chave para validar a API Key
<span class="t-dim">LOCAL .ENV ENCRYPTION · ISOLADO</span></code>`;
    } else if (status === 'testing') {
        term.innerHTML = `<code><span class="t-cyan">$</span> CONNECTING TO ${escapeHtml(providerUpper)} ENGINE...
<span class="t-cyan">[WAIT]</span> Handshake HTTP e medição de latência...
<span class="t-cyan">[SCAN]</span> Descobrindo catálogo de modelos na conta...
<span class="t-dim">LOCAL .ENV ENCRYPTION</span></code>`;
    } else if (status === 'success') {
        const latency = details.latencyMs ? `${details.latencyMs}ms` : 'sub-100ms';
        const models = details.modelCount !== undefined ? details.modelCount : 0;
        const modelsText = models > 0 ? `${models} modelo${models > 1 ? 's' : ''} compatíve${models > 1 ? 'is' : 'l'}` : '0 modelos detectados';
        let quotaLine = '';
        if (details.rateLimit) {
            const rl = details.rateLimit;
            const parts = [];
            if (rl.tokensRemaining !== undefined) {
                const kTokens = Math.round(rl.tokensRemaining / 1000);
                const kLimit = rl.tokensLimit ? `/${Math.round(rl.tokensLimit / 1000)}k` : '';
                parts.push(`${kTokens}k${kLimit} tokens/min`);
            }
            if (rl.requestsRemaining !== undefined) {
                const rLimit = rl.requestsLimit ? `/${rl.requestsLimit}` : '';
                parts.push(`${rl.requestsRemaining}${rLimit} reqs/min`);
            }
            if (parts.length > 0) {
                quotaLine = `\n<span class="t-matrix">[QUOTA]</span> Cota disponível · ${escapeHtml(parts.join(' · '))}`;
            }
        }
        term.innerHTML = `<code><span class="t-matrix">$</span> CONNECTED TO ${escapeHtml(providerUpper)} [AUTHENTICATED]
<span class="t-matrix">[OK]</span> Conexão bem-sucedida · Latência: ${escapeHtml(latency)}
<span class="t-matrix">[OK]</span> Modelos detectados · ${escapeHtml(modelsText)}${quotaLine}
<span class="t-matrix">LOCAL .ENV ENCRYPTION · PRONTO PARA ATIVAR</span></code>`;
    } else if (status === 'error') {
        const errorMsg = details.error || `Informe uma API Key para o provedor ${providerName}`;
        term.innerHTML = `<code><span class="t-red">$</span> ERROR CONNECTING TO ${escapeHtml(providerUpper)} [FAILED]
<span class="t-red">[FAIL]</span> ${escapeHtml(errorMsg)}
<span class="t-red">LOCAL .ENV ENCRYPTION · VERIFIQUE A CHAVE</span></code>`;
    }
}

function closeAiSettingsModal() {
    const modal = document.getElementById('aiSettingsModal');
    if (modal) {
        modal.style.display = 'none';
        document.body.style.overflow = '';
    }
}

function handleAiSettingsBackdropClick(e) {
    if (e.target && e.target.id === 'aiSettingsModal') {
        triggerModalStaticFeedback(e.target);
    }
}

/**
 * Evento disparado ao trocar de Provedor
 */
function onProviderSelectChange() {
    const providerSelect = document.getElementById('aiProviderSelect');
    if (!providerSelect) return;

    const providerId = providerSelect.value;
    const preset = AI_PROVIDER_PRESETS[providerId] || AI_PROVIDER_PRESETS.groq;

    // Atualiza ícone do seletor
    const iconEl = document.getElementById('aiProviderIcon');
    if (iconEl) iconEl.textContent = preset.icon;

    // Atualiza campo e placeholder da API Key
    const keyInput = document.getElementById('aiApiKeyInput');
    const keyGroup = document.getElementById('aiApiKeyGroup');
    const keySubtitle = document.getElementById('aiKeySubtitle');
    if (keyInput) {
        keyInput.placeholder = preset.placeholder;
        if (window.AI_GATEWAY_CONFIG?.hasKey && window.AI_GATEWAY_CONFIG?.provider === providerId) {
            keyInput.value = window.AI_GATEWAY_CONFIG.apiKeyMasked || '';
            keyInput.dataset.isMasked = 'true';
        } else {
            keyInput.value = '';
            keyInput.dataset.isMasked = 'false';
        }
    }

    if (keySubtitle) {
        keySubtitle.innerHTML = preset.requiresKey
            ? `Sua chave é criptografada em repouso no <code>.env</code> local e usada apenas para processar suas pesquisas.`
            : `O provedor <strong>${preset.name}</strong> roda localmente e não requer autenticação na nuvem.`;
    }

    // Exibe Base URL se Ollama ou Custom
    const baseUrlGroup = document.getElementById('aiBaseUrlGroup');
    const baseUrlInput = document.getElementById('aiBaseUrlInput');
    if (baseUrlGroup) {
        const showUrl = providerId === 'ollama' || providerId === 'custom';
        baseUrlGroup.style.display = showUrl ? 'flex' : 'none';
        if (baseUrlInput) {
            if (showUrl) {
                baseUrlInput.value = (window.AI_GATEWAY_CONFIG?.provider === providerId ? window.AI_GATEWAY_CONFIG.baseUrl : '') || preset.baseUrl || '';
            } else {
                baseUrlInput.value = '';
            }
        }
    }

    // Popula modelos no Dropdown (100% dinâmico via API) — Restaura modelos se já carregados para este provedor
    const modelSelect = document.getElementById('aiModelSelect');
    const customModelInput = document.getElementById('aiCustomModelInput');
    const savedCfg = window.AI_GATEWAY_CONFIG;
    const isCurrentActiveProvider = savedCfg && savedCfg.provider === providerId && Array.isArray(savedCfg.models) && savedCfg.models.length > 0;

    if (modelSelect) {
        if (isCurrentActiveProvider) {
            populateAiModelSelect(savedCfg.models, savedCfg.model);
        } else {
            modelSelect.innerHTML = '';
            const opt = document.createElement('option');
            opt.value = '';
            opt.textContent = 'Clique no botão da chave acima para listar os modelos disponíveis...';
            modelSelect.appendChild(opt);
            if (customModelInput) customModelInput.value = '';
        }
    }

    // Ao mudar o provedor, zera completamente os textos de feedback e contadores
    const feedback = document.getElementById('aiTestFeedback');
    if (feedback) {
        feedback.style.display = 'none';
        feedback.className = 'ai-test-feedback';
        feedback.innerHTML = '';
    }

    const modelStepTitle = document.getElementById('aiModelStepTitle');
    if (modelStepTitle) {
        modelStepTitle.textContent = '3. Modelo de IA';
    }

    const badge = document.getElementById('aiModelCountBadge');
    if (badge) badge.style.display = 'none';

    // Atualiza o Mini Console: SUCCESS se é o provedor já autenticado, IDLE caso contrário
    if (isCurrentActiveProvider && savedCfg.hasKey && savedCfg.configured) {
        updateAiTerminalStatus('success', {
            provider: providerId,
            latencyMs: savedCfg.latencyMs,
            modelCount: savedCfg.models.length
        });
    } else {
        updateAiTerminalStatus('idle', { provider: providerId });
    }

    if (lastAiInferenceError && lastAiInferenceError.provider !== (preset.name || providerId)) {
        const hintEl = document.getElementById('aiQuotaBannerHint');
        const banner = document.getElementById('aiSettingsQuotaBanner');
        if (hintEl && banner && banner.style.display !== 'none') {
            hintEl.innerHTML = `✨ <strong>Novo provedor selecionado (${escapeHtml(preset.name || providerId)})!</strong> Digite ou confira a chave e clique em <em>Salvar e Ativar ⚡</em> para restabelecer a inferência.`;
        }
    }
}

/**
 * Alternância entre Seleção por Dropdown e Digitação Manual de Modelo
 */
let isManualModelMode = false;

function setManualModelMode(active) {
    isManualModelMode = !!active;
    const selectWrap = document.getElementById('aiModelSelectWrap');
    const customWrap = document.getElementById('aiCustomModelWrap');
    const toggleBtn = document.getElementById('btnToggleManualModel');
    const select = document.getElementById('aiModelSelect');
    const input = document.getElementById('aiCustomModelInput');

    if (isManualModelMode) {
        if (selectWrap) selectWrap.style.display = 'none';
        if (customWrap) customWrap.style.display = 'block';
        if (toggleBtn) toggleBtn.innerHTML = '📋 Selecionar da lista de modelos disponíveis';
        if (input && select && select.value && !input.value) {
            input.value = select.value;
        }
        if (input) input.focus();
    } else {
        if (selectWrap) selectWrap.style.display = 'block';
        if (customWrap) customWrap.style.display = 'none';
        if (toggleBtn) toggleBtn.innerHTML = '✏️ Digitar ID manualmente';
        if (input && input.value.trim() && select) {
            const val = input.value.trim();
            const exists = Array.from(select.options).some(o => o.value === val);
            if (!exists) {
                const opt = document.createElement('option');
                opt.value = val;
                opt.textContent = `${val} (Manual)`;
                select.appendChild(opt);
            }
            select.value = val;
        }
    }
}

function toggleManualModelMode() {
    setManualModelMode(!isManualModelMode);
}

/**
 * Alternar visibilidade da API Key (olho)
 */
function toggleAiKeyVisibility() {
    const input = document.getElementById('aiApiKeyInput');
    const btn = document.getElementById('btnToggleAiKeyVisibility');
    if (!input) return;

    if (input.type === 'password') {
        input.type = 'text';
        if (btn) btn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#38bdf8" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line></svg>`;
    } else {
        input.type = 'password';
        if (btn) btn.innerHTML = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#64748b" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`;
    }
}

/**
 * Testa a conexão com a API em tempo real (Ping BYOK)
 */
async function testCurrentAiConnection() {
    const provider = document.getElementById('aiProviderSelect')?.value || 'groq';
    let apiKey = document.getElementById('aiApiKeyInput')?.value || '';
    const keyInput = document.getElementById('aiApiKeyInput');
    const baseUrl = document.getElementById('aiBaseUrlInput')?.value || '';
    const model = document.getElementById('aiModelSelect')?.value || '';
    const providerPreset = AI_PROVIDER_PRESETS[provider] || AI_PROVIDER_PRESETS.groq;

    const isCurrentProvSaved = !!(window.AI_GATEWAY_CONFIG?.hasKey && window.AI_GATEWAY_CONFIG?.provider === provider);

    // Se o campo ainda tem a máscara de bolinhas ou se está vazio mas a chave já está salva no .env
    if ((keyInput && keyInput.dataset.isMasked === 'true' && apiKey.includes('••••')) || (!apiKey && isCurrentProvSaved)) {
        apiKey = ''; // O backend lerá a chave salva do process.env
    }

    const isEn = getActiveCockpitLang() === 'en';
    if (providerPreset.requiresKey && !apiKey && !isCurrentProvSaved) {
        updateAiTerminalStatus('error', {
            provider,
            error: isEn
                ? `Please enter an API Key for ${providerPreset.name || provider.toUpperCase()}`
                : `Informe uma API Key para o provedor ${providerPreset.name || provider.toUpperCase()}`
        });
        keyInput?.focus();
        return;
    }

    const btn = document.getElementById('btnTestAiConnection');
    setAiTestButtonStatus('testing');
    updateAiTerminalStatus('testing', { provider });

    try {
        const uiLang = getActiveCockpitLang();
        const res = await fetch('/api/ai/test', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Brain-Lang': uiLang
            },
            body: JSON.stringify({ provider, apiKey, baseUrl, model, lang: uiLang })
        });

        const data = await res.json();

        if (res.ok && data.success) {
            const modelList = Array.isArray(data.models) ? data.models : [];
            const modelCount = modelList.length;

            if (modelCount === 0) {
                updateAiTerminalStatus('error', {
                    provider,
                    error: isEn
                        ? `Connected, but no compatible chat models were detected for ${providerPreset.name || provider.toUpperCase()}.`
                        : `Conectado, mas nenhum modelo de chat compatível foi detectado para ${providerPreset.name || provider.toUpperCase()}.`
                });
                return;
            }

            updateAiTerminalStatus('success', {
                provider,
                latencyMs: data.latencyMs,
                modelCount
            });

            const modelStepTitle = document.getElementById('aiModelStepTitle');
            if (modelStepTitle) {
                modelStepTitle.textContent = '3. Modelo de IA';
            }

            const badge = document.getElementById('aiModelCountBadge');
            if (badge) badge.style.display = 'none';

            // Atualiza cache de modelos e latência na sessão
            if (window.AI_GATEWAY_CONFIG) {
                window.AI_GATEWAY_CONFIG.models = modelList;
                window.AI_GATEWAY_CONFIG.modelCount = modelCount;
                window.AI_GATEWAY_CONFIG.latencyMs = data.latencyMs;
            }

            // Popula os modelos retornados pela API se disponíveis
            const modelSelect = document.getElementById('aiModelSelect');
            const customInput = document.getElementById('aiCustomModelInput');
            if (modelSelect && modelCount > 0) {
                const configuredModel = window.AI_GATEWAY_CONFIG?.model || '';
                const previousVal = isManualModelMode && customInput?.value.trim()
                    ? customInput.value.trim()
                    : (modelSelect.value || configuredModel || model);
                populateAiModelSelect(modelList, previousVal);
            }
        } else {
            const modelStepTitle = document.getElementById('aiModelStepTitle');
            if (modelStepTitle) {
                modelStepTitle.textContent = '3. Modelo de IA';
            }

            const errObj = buildAiErrorFromResponse(
                res,
                data,
                `Informe uma API Key para o provedor ${providerPreset.name || provider.toUpperCase()}`,
                `Please enter a valid API Key for ${providerPreset.name || provider.toUpperCase()}`
            );

            updateAiTerminalStatus('error', {
                provider,
                error: errObj.message
            });

            if (data.quotaExceeded || res.status === 429 || res.status === 402) {
                setTimeout(() => {
                    closeAiSettingsModal();
                    showQuotaExceededModal(errObj);
                }, 1200);
            }
        }
    } catch (err) {
        const modelStepTitle = document.getElementById('aiModelStepTitle');
        if (modelStepTitle) {
            modelStepTitle.textContent = '3. Modelo de IA';
        }

        const friendly = normalizeClientAiError(err);
        updateAiTerminalStatus('error', {
            provider,
            error: friendly.message || (isEn ? 'Network failure while connecting' : 'Falha de rede ao conectar')
        });
    } finally {
        if (btn && !btn.classList.contains('is-testing')) {
            btn.disabled = false;
        }
    }
}

/**
 * Configura restrição de digitação, sanitização e normalização para os parâmetros de IA
 */
function setupAiParamsInputValidation() {
    const cacheInput = document.getElementById('aiCacheHoursInput');
    const retriesInput = document.getElementById('aiMaxRetriesInput');

    if (cacheInput && !cacheInput.dataset.hasValidation) {
        cacheInput.dataset.hasValidation = 'true';

        // Previne caracteres inválidos na digitação (permite apenas 0-9, h, H e teclas de navegação)
        cacheInput.addEventListener('keydown', (e) => {
            if (e.ctrlKey || e.metaKey || e.altKey) return;
            const allowedControlKeys = [
                'Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'Tab', 'Home', 'End', 'Enter', 'Escape'
            ];
            if (allowedControlKeys.includes(e.key)) return;

            // Permite 'h' ou 'H' se ainda não houver 'h' no campo
            if ((e.key === 'h' || e.key === 'H') && !cacheInput.value.toLowerCase().includes('h')) {
                return;
            }

            // Permite dígitos de 0 a 9
            if (/^[0-9]$/.test(e.key)) {
                return;
            }

            e.preventDefault();
        });

        // Limpa erros e caracteres espúrios no input (ex: colar via clipboard)
        cacheInput.addEventListener('input', () => {
            cacheInput.closest('.ai-param-detail-input-wrap')?.classList.remove('input-error');
            let val = cacheInput.value.replace(/[^0-9hH]/g, '');
            const digits = val.replace(/\D/g, '');
            const hasH = /h/i.test(val);
            cacheInput.value = hasH ? `${digits}h` : digits;
        });

        // No blur, normaliza o formato para ${horas}h e assegura intervalo permitido (1h a 720h)
        cacheInput.addEventListener('blur', () => {
            const wrap = cacheInput.closest('.ai-param-detail-input-wrap');
            const digits = cacheInput.value.replace(/\D/g, '');
            let hours = parseInt(digits, 10);
            if (isNaN(hours) || hours < 1) {
                hours = 1;
            } else if (hours > 720) {
                hours = 720;
            }
            cacheInput.value = `${hours}h`;
            wrap?.classList.remove('input-error');
        });
    }

    if (retriesInput && !retriesInput.dataset.hasValidation) {
        retriesInput.dataset.hasValidation = 'true';

        // Bloqueia teclas proibidas em input number: '-', '+', 'e', 'E', '.', ','
        retriesInput.addEventListener('keydown', (e) => {
            if (e.ctrlKey || e.metaKey || e.altKey) return;
            const allowedControlKeys = [
                'Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Tab', 'Home', 'End', 'Enter', 'Escape'
            ];
            if (allowedControlKeys.includes(e.key)) return;

            // Bloqueia expressamente sinais e notação científica
            if (['-', '+', 'e', 'E', '.', ','].includes(e.key)) {
                e.preventDefault();
                return;
            }

            // Permite dígitos de 0 a 9
            if (/^[0-9]$/.test(e.key)) {
                return;
            }

            e.preventDefault();
        });

        // Garante que o valor digitado fique estritamente entre 0 e 5
        retriesInput.addEventListener('input', () => {
            retriesInput.closest('.ai-param-detail-input-wrap')?.classList.remove('input-error');
            let val = retriesInput.value.replace(/\D/g, '');
            if (val !== '') {
                let n = parseInt(val, 10);
                if (n > 5) n = 5;
                if (n < 0) n = 0;
                retriesInput.value = n;
            }
        });

        retriesInput.addEventListener('blur', () => {
            const wrap = retriesInput.closest('.ai-param-detail-input-wrap');
            if (retriesInput.value === '' || isNaN(parseInt(retriesInput.value, 10))) {
                retriesInput.value = '2';
            } else {
                let n = parseInt(retriesInput.value, 10);
                if (n > 5) n = 5;
                if (n < 0) n = 0;
                retriesInput.value = n;
            }
            wrap?.classList.remove('input-error');
        });
    }
}

/**
 * Salvar e Ativar Configurações de IA
 */
async function handleSaveAiSettings(e) {
    if (e) e.preventDefault();

    const provider = document.getElementById('aiProviderSelect')?.value || 'groq';
    let apiKey = document.getElementById('aiApiKeyInput')?.value || '';
    const keyInput = document.getElementById('aiApiKeyInput');
    const baseUrl = document.getElementById('aiBaseUrlInput')?.value || '';
    let model = '';
    if (isManualModelMode) {
        model = (document.getElementById('aiCustomModelInput')?.value || '').trim();
    } else {
        model = (document.getElementById('aiModelSelect')?.value || '').trim();
    }
    if (!model) {
        model = (document.getElementById('aiModelSelect')?.value || document.getElementById('aiCustomModelInput')?.value || '').trim();
    }
    const preset = AI_PROVIDER_PRESETS[provider] || AI_PROVIDER_PRESETS.groq;
    const isCurrentProvSaved = !!(window.AI_GATEWAY_CONFIG?.hasKey && window.AI_GATEWAY_CONFIG?.provider === provider);

    if (preset.requiresKey && !apiKey && !isCurrentProvSaved) {
        updateAiTerminalStatus('error', {
            provider,
            error: `Informe uma API Key para o provedor ${preset.name || provider.toUpperCase()}`
        });
        keyInput?.focus();
        return;
    }

    if (!model) {
        updateAiTerminalStatus('error', {
            provider,
            error: 'Selecione ou informe um modelo de IA antes de salvar e ativar.'
        });
        const select = document.getElementById('aiModelSelect');
        select?.focus();
        return;
    }

    // Validação defensiva mandatória de Cache TTL (1h a 720h)
    const cacheInput = document.getElementById('aiCacheHoursInput');
    const cacheWrap = cacheInput?.closest('.ai-param-detail-input-wrap');
    const cacheDigits = (cacheInput?.value || '').replace(/\D/g, '');
    const cacheHours = parseInt(cacheDigits, 10);

    if (!cacheDigits || isNaN(cacheHours) || cacheHours < 1 || cacheHours > 720) {
        cacheWrap?.classList.add('input-error');
        updateAiTerminalStatus('error', {
            provider,
            error: 'Parâmetro inválido: Cache TTL deve ser um número inteiro entre 1h e 720h (máx. 30 dias).'
        });
        cacheInput?.focus();
        return;
    }

    // Validação defensiva mandatória de Retries (0 a 5)
    const retriesInput = document.getElementById('aiMaxRetriesInput');
    const retriesWrap = retriesInput?.closest('.ai-param-detail-input-wrap');
    const retriesRaw = (retriesInput?.value || '').trim();
    const retriesDigits = retriesRaw.replace(/\D/g, '');
    const maxRetries = parseInt(retriesDigits, 10);

    if (retriesRaw === '' || isNaN(maxRetries) || maxRetries < 0 || maxRetries > 5) {
        retriesWrap?.classList.add('input-error');
        updateAiTerminalStatus('error', {
            provider,
            error: 'Parâmetro inválido: Tentativas Automáticas (Retries) deve ser um número entre 0 e 5.'
        });
        retriesInput?.focus();
        return;
    }

    // Se estiver com máscara, não sobrepõe no .env
    if (keyInput && keyInput.dataset.isMasked === 'true' && apiKey.includes('••••')) {
        apiKey = '';
    }

    const btn = document.getElementById('btnSaveAiSettings');
    const spinner = document.getElementById('aiSaveSpinner');
    const btnText = document.getElementById('aiSaveBtnText');

    if (btn) btn.disabled = true;
    if (spinner) spinner.style.display = 'inline-block';
    if (btnText) btnText.textContent = 'Salvando e Ativando...';

    try {
        const res = await fetch('/api/ai/save', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                provider,
                apiKey,
                baseUrl,
                model,
                cacheHours,
                maxRetries
            })
        });

        const data = await res.json();

        if (!res.ok || !data.success) {
            throw new Error(data.error || 'Erro ao gravar configurações.');
        }

        window.AI_GATEWAY_CONFIG = data.config;
        lastAiInferenceError = null;
        dismissAiSettingsQuotaBanner();
        updateAiGatewayPillUI(data.config);

        closeAiSettingsModal();

        // Feedback UAU com Toast e Pulso Sináptico no Grafo 3D Three.js
        const provName = AI_PROVIDER_PRESETS[provider]?.name || provider;
        showToast(`⚡ Cérebro Digital Conectado: ${provName} ativado com sucesso!`, 'success', 5000);
        triggerSynapticPulse();

        // Se estiver no Research Lab, atualiza os cards
        if (currentView === 'project-workspace' && currentProjectTab === 'research') {
            renderProjectResearchTab();
        }

    } catch (err) {
        alert('Erro ao salvar configuração de IA: ' + err.message);
    } finally {
        if (btn) btn.disabled = false;
        if (spinner) spinner.style.display = 'none';
        if (btnText) btnText.textContent = 'Salvar e Ativar ⚡';
    }
}

/**
 * Modal Universal de Erro / Falta de Crédito de IA & Banner Contextual no Modal BYOK
 */
let currentAiErrorContext = null;
let lastAiInferenceError = null;

function getActiveCockpitLang() {
    if (window.COCKPIT_I18N && window.COCKPIT_I18N.lang) {
        return window.COCKPIT_I18N.lang === 'en' ? 'en' : 'pt';
    }
    try {
        if (localStorage.getItem('asb-lang') === 'en') return 'en';
    } catch (_) {}
    return 'pt';
}

function buildAiErrorFromResponse(res, errData = {}, fallbackPt = 'Erro ao consultar a IA.', fallbackEn = 'Failed to query AI.') {
    const isEn = getActiveCockpitLang() === 'en';
    const msg = errData.error || (isEn ? fallbackEn : fallbackPt);
    const errObj = new Error(msg);
    errObj.statusCode = errData.statusCode || res.status;
    errObj.title = errData.title || null;
    errObj.hint = errData.hint || null;
    errObj.icon = errData.icon || '⚠️';
    errObj.errorCode = errData.errorCode || null;
    errObj.ruleId = errData.ruleId || null;
    errObj.decision = errData.decision || null;
    errObj.targetActions = Array.isArray(errData.targetActions) ? errData.targetActions : null;
    errObj.rawError = errData.rawError || null;
    errObj.isRateLimit = res.status === 429 || res.status === 402 || !!errData.isRateLimit || !!errData.quotaExceeded;
    errObj.quotaExceeded = errObj.isRateLimit;
    errObj.authError = res.status === 401 || res.status === 403 || !!errData.authError;
    errObj.isModelNotFound = res.status === 404 || !!errData.isModelNotFound;
    errObj.isModelQualityIssue = !!errData.isModelQualityIssue;
    errObj.isContextLimit = res.status === 413 || !!errData.isContextLimit;
    errObj.isTimeout = res.status === 408 || !!errData.isTimeout;
    errObj.retryAfter = errData.retryAfter || null;
    errObj.autoRetry = errData.autoRetry || null;
    errObj.provider = errData.provider || null;
    errObj.providerName = errData.providerName || null;
    errObj.model = errData.model || null;
    return errObj;
}

function normalizeClientAiError(err) {
    const isEn = getActiveCockpitLang() === 'en';
    const rawMsg = (err && (err.rawError || err.message || err.error)) || String(err || '');

    // Se já veio classificado pelo motor JEV no backend, reutiliza diretamente
    if (err && err.ruleId && err.title) {
        return {
            ...err,
            message: err.message || rawMsg,
            title: err.title,
            hint: err.hint || '',
            icon: err.icon || '⚠️',
            targetActions: Array.isArray(err.targetActions) ? err.targetActions : ['OPEN_AI_SETTINGS', 'RETRY_RESEARCH'],
            autoRetry: err.autoRetry || null,
            rawError: err.rawError || rawMsg
        };
    }

    // Fallback determinístico no cliente (ex.: servidor offline / Failed to fetch)
    const isFetchNetwork = /failed to fetch|networkerror|load failed|err_connection/i.test(rawMsg);
    if (isFetchNetwork) {
        return {
            icon: '🌐',
            title: isEn ? 'Could not reach the local server' : 'Não foi possível conectar ao servidor local',
            message: isEn
                ? 'The connection to the AI Second Brain server was interrupted before the AI finished responding.'
                : 'A conexão com o servidor local do AI Second Brain foi interrompida antes da IA concluir a resposta.',
            hint: isEn
                ? 'Check if the local server is running and click Try Again.'
                : 'Verifique se o servidor local está em execução e clique em Tentar Novamente.',
            errorCode: 'CLIENT_NETWORK_ERROR',
            ruleId: 'JEV-ERR-CLIENT-NETWORK',
            targetActions: ['RETRY_RESEARCH'],
            autoRetry: {
                enabled: true,
                seconds: 15,
                maxAttempts: 3,
                source: 'client_policy',
                reason: 'transient_network'
            },
            rawError: rawMsg,
            isNetworkError: true
        };
    }

    return {
        icon: (err && err.icon) || '⚠️',
        title: (err && err.title) || (isEn ? 'AI execution error' : 'Erro na execução com IA'),
        message: (err && err.message) || (isEn ? 'An unexpected error occurred while running the AI request.' : 'Ocorreu um erro inesperado ao executar a requisição de IA.'),
        hint: (err && err.hint) || (isEn
            ? 'Try again or switch to another model/provider in AI Settings.'
            : 'Tente novamente ou alterne para outro modelo/provedor nas Configurações de IA.'),
        errorCode: (err && err.errorCode) || 'UNKNOWN_AI_ERROR',
        ruleId: (err && err.ruleId) || 'JEV-ERR-CLIENT-FALLBACK',
        targetActions: (err && Array.isArray(err.targetActions)) ? err.targetActions : ['OPEN_AI_SETTINGS', 'RETRY_RESEARCH'],
        rawError: rawMsg,
        isRateLimit: !!(err && (err.isRateLimit || err.quotaExceeded)),
        quotaExceeded: !!(err && (err.quotaExceeded || err.isRateLimit)),
        providerName: err && err.providerName,
        model: err && err.model
    };
}

// =============================================================================
// AI AUTO-RETRY COUNTDOWN MANAGER (Orbital HUD Clock + Safe Auto-Execution)
// =============================================================================
const AiAutoRetryManager = (() => {
    const CIRCUMFERENCE = 2 * Math.PI * 26; // r = 26 -> ~163.3628
    const MOUNT_GRACE_MS = 400;
    const MAX_REGISTERED_ACTIONS = 50;
    const activeTimers = new Map();
    const registeredActions = new Map();
    const attemptHistory = new Map();
    let seq = 0;

    function registerAction(id, actionCode, contextKey) {
        if (!id || !actionCode) return;
        registeredActions.set(id, { actionCode, contextKey });
        if (registeredActions.size > MAX_REGISTERED_ACTIONS) {
            const oldestKey = registeredActions.keys().next().value;
            if (oldestKey) registeredActions.delete(oldestKey);
        }
    }

    function resolvePolicy(info) {
        if (info && info.autoRetry && typeof info.autoRetry === 'object') {
            return {
                enabled: !!info.autoRetry.enabled && Number(info.autoRetry.seconds) > 0,
                seconds: Math.max(0, Math.ceil(Number(info.autoRetry.seconds) || 0)),
                maxAttempts: Math.max(1, Number(info.autoRetry.maxAttempts) || 3),
                source: info.autoRetry.source || 'jev_policy',
                reason: info.autoRetry.reason || ''
            };
        }

        const code = String((info && info.errorCode) || '').toUpperCase();
        const rule = String((info && info.ruleId) || '').toUpperCase();
        const retryAfter = Math.ceil(Number(info && info.retryAfter) || 0);

        if (retryAfter > 120) {
            return { enabled: false, seconds: 0, maxAttempts: 0, source: 'provider_header', reason: 'retry_after_too_long' };
        }

        const policyMap = {
            'JEV-ERR-OTPM-LIMIT': 45,
            'RATE_LIMIT': 30,
            'PROVIDER_OVERLOADED': 20,
            'NETWORK_ERROR': 15,
            'CLIENT_NETWORK_ERROR': 15,
            'TIMEOUT': 10
        };

        const defaultSecs = policyMap[rule] || policyMap[code] || 0;
        if (!defaultSecs) {
            return { enabled: false, seconds: 0, maxAttempts: 0, source: 'none', reason: 'manual_action_required' };
        }

        const seconds = retryAfter > 0 ? Math.max(5, retryAfter) : defaultSecs;
        return {
            enabled: true,
            seconds,
            maxAttempts: 3,
            source: retryAfter > 0 ? 'provider_header' : 'client_policy',
            reason: code || rule
        };
    }

    function nextId() {
        seq += 1;
        return `rl-retry-${Date.now()}-${seq}`;
    }

    function cancelByContext(contextKey) {
        for (const [id, entry] of activeTimers.entries()) {
            if (entry.contextKey === contextKey) {
                clearInterval(entry.intervalId);
                activeTimers.delete(id);
            }
        }
    }

    function cancel(id) {
        const entry = activeTimers.get(id);
        if (!entry) return;
        clearInterval(entry.intervalId);
        activeTimers.delete(id);
    }

    function cancelAll() {
        for (const entry of activeTimers.values()) {
            clearInterval(entry.intervalId);
        }
        activeTimers.clear();
    }

    function resetContext(contextKey) {
        if (contextKey) {
            attemptHistory.delete(contextKey);
            cancelByContext(contextKey);
        }
    }

    function resetAll() {
        cancelAll();
        attemptHistory.clear();
    }

    function recordProgress(contextKey) {
        if (contextKey) {
            attemptHistory.delete(contextKey);
        } else {
            attemptHistory.clear();
        }
        // Recuperação bem-sucedida limpa automaticamente o estado vermelho obsoleto do pill e do modal de IA
        if (typeof clearAiInferenceError === 'function') {
            clearAiInferenceError();
        }
    }

    function updateDom(entry) {
        const cardEl = document.getElementById(entry.cardId);
        const isMountedVisible = !!(cardEl && document.body.contains(cardEl) && cardEl.offsetParent !== null);
        if (!isMountedVisible) {
            if (!entry.mountedOnce && (Date.now() - entry.createdAt) < MOUNT_GRACE_MS) {
                return true;
            }
            cancel(entry.id);
            return false;
        }
        entry.mountedOnce = true;

        const isEn = getActiveCockpitLang() === 'en';
        const remainingMs = Math.max(0, entry.remainingMs);
        const totalMs = Math.max(1000, entry.totalMs);
        const remainingSec = Math.ceil(remainingMs / 1000);
        const fractionRemaining = Math.max(0, Math.min(1, remainingMs / totalMs));
        const fractionElapsed = 1 - fractionRemaining;

        const hudEl = cardEl.querySelector('.rl-auto-retry-hud');
        const valueEl = cardEl.querySelector('.rl-clock-value');
        const arcEl = cardEl.querySelector('.rl-clock-arc');
        const orbitEl = cardEl.querySelector('.rl-clock-orbit-group');
        const barFillEl = cardEl.querySelector('.rl-auto-retry-bar-fill');
        const titleEl = cardEl.querySelector('.rl-auto-retry-title');
        const subEl = cardEl.querySelector('.rl-auto-retry-sub');
        const toggleBtn = cardEl.querySelector('.rl-auto-retry-toggle');
        const retryBtnLabel = cardEl.querySelector('.rl-btn-retry-label');
        const retryBtnFill = cardEl.querySelector('.rl-btn-retry-fill');

        if (hudEl) {
            hudEl.classList.toggle('is-paused', entry.paused);
            hudEl.classList.toggle('is-imminent', !entry.paused && !entry.firing && remainingSec > 0 && remainingSec <= 5);
            hudEl.classList.toggle('is-firing', !!entry.firing);
        }

        if (valueEl) {
            valueEl.textContent = entry.firing ? 'GO' : `${remainingSec}s`;
            if (entry.lastDisplayedSec !== remainingSec && !entry.paused && !entry.firing) {
                entry.lastDisplayedSec = remainingSec;
                valueEl.classList.remove('tick-pop');
                void valueEl.offsetWidth;
                valueEl.classList.add('tick-pop');
            }
        }

        if (arcEl) {
            const offset = CIRCUMFERENCE * fractionElapsed;
            arcEl.style.strokeDashoffset = offset.toFixed(2);
            if (entry.firing) {
                arcEl.setAttribute('stroke', '#10b981');
            } else if (!entry.paused && remainingSec > 0 && remainingSec <= 5) {
                arcEl.setAttribute('stroke', `url(#${entry.id}-grad-imminent)`);
            } else {
                arcEl.setAttribute('stroke', `url(#${entry.id}-grad)`);
            }
        }

        if (orbitEl) {
            const angle = fractionElapsed * 360;
            orbitEl.setAttribute('transform', `rotate(${angle.toFixed(2)} 32 32)`);
        }

        if (barFillEl) {
            barFillEl.style.width = `${(fractionElapsed * 100).toFixed(1)}%`;
        }

        if (retryBtnFill) {
            retryBtnFill.style.width = `${(fractionElapsed * 100).toFixed(1)}%`;
        }

        if (titleEl) {
            if (entry.firing) {
                titleEl.textContent = isEn ? '⚡ Retrying automatically...' : '⚡ Retomando automaticamente...';
            } else if (entry.paused) {
                titleEl.textContent = isEn ? 'Auto-retry paused' : 'Retomada automática pausada';
            } else if (remainingSec <= 5) {
                titleEl.textContent = isEn ? 'Resuming momentarily...' : 'Retomando em instantes...';
            } else {
                titleEl.textContent = isEn ? 'Auto-retry scheduled' : 'Retomada automática programada';
            }
        }

        if (subEl) {
            const attemptBadge = isEn
                ? `Auto attempt ${entry.attemptNumber}/${entry.maxAttempts}`
                : `Tentativa auto ${entry.attemptNumber}/${entry.maxAttempts}`;
            if (entry.firing) {
                subEl.textContent = isEn
                    ? `Executing retry now · ${attemptBadge}`
                    : `Executando nova tentativa agora · ${attemptBadge}`;
            } else if (entry.paused) {
                subEl.textContent = isEn
                    ? `Click Resume or Try Now whenever ready · ${attemptBadge}`
                    : `Clique em Retomar ou Tentar Agora quando quiser · ${attemptBadge}`;
            } else {
                subEl.textContent = isEn
                    ? `Will retry automatically at 0s · ${attemptBadge}`
                    : `Tentando novamente automaticamente ao zerar · ${attemptBadge}`;
            }
        }

        if (toggleBtn) {
            if (entry.firing) {
                toggleBtn.style.display = 'none';
            } else {
                toggleBtn.textContent = entry.paused
                    ? (isEn ? '▶ Resume' : '▶ Retomar')
                    : (isEn ? '⏸ Pause' : '⏸ Pausar');
            }
        }

        if (retryBtnLabel) {
            if (entry.firing) {
                retryBtnLabel.textContent = isEn ? '⚡ Retrying...' : '⚡ Retomando...';
            } else if (entry.paused) {
                retryBtnLabel.textContent = isEn ? '🔄 Try Again' : '🔄 Tentar Novamente';
            } else {
                retryBtnLabel.textContent = isEn
                    ? `🔄 Try Now (${remainingSec}s)`
                    : `🔄 Tentar Agora (${remainingSec}s)`;
            }
        }

        return true;
    }

    function executeAction(actionCode) {
        if (!actionCode) return;
        try {
            const fn = new Function(actionCode);
            fn();
        } catch (err) {
            console.error('❌ [AiAutoRetryManager] Failed to execute retry action:', err);
        }
    }

    function start({ id, cardId, contextKey, actionCode, seconds, maxAttempts, attemptNumber }) {
        cancelByContext(contextKey);
        const totalMs = Math.max(5, seconds) * 1000;
        const entry = {
            id,
            cardId,
            contextKey,
            actionCode,
            totalMs,
            remainingMs: totalMs,
            createdAt: Date.now(),
            mountedOnce: false,
            lastTickAt: Date.now(),
            lastDisplayedSec: seconds,
            paused: false,
            firing: false,
            maxAttempts,
            attemptNumber,
            intervalId: null
        };

        entry.intervalId = setInterval(() => {
            const now = Date.now();
            const delta = now - entry.lastTickAt;
            entry.lastTickAt = now;

            if (entry.paused || entry.firing) {
                const cardEl = document.getElementById(entry.cardId);
                const stillVisible = !!(cardEl && document.body.contains(cardEl) && cardEl.offsetParent !== null);
                if (!stillVisible && (entry.mountedOnce || (now - entry.createdAt) >= MOUNT_GRACE_MS)) {
                    cancel(entry.id);
                }
                return;
            }

            entry.remainingMs = Math.max(0, entry.remainingMs - delta);
            const stillAlive = updateDom(entry);
            if (!stillAlive) return;

            if (entry.remainingMs <= 0) {
                entry.firing = true;
                updateDom(entry);
                cancel(entry.id);
                attemptHistory.set(contextKey, attemptNumber);
                setTimeout(() => {
                    executeAction(entry.actionCode);
                }, 260);
            }
        }, 120);

        activeTimers.set(id, entry);
        requestAnimationFrame(() => updateDom(entry));
    }

    function togglePause(id) {
        const entry = activeTimers.get(id);
        if (!entry || entry.firing) return;
        entry.paused = !entry.paused;
        entry.lastTickAt = Date.now();
        updateDom(entry);
    }

    function pauseAll() {
        for (const entry of activeTimers.values()) {
            if (!entry.paused && !entry.firing) {
                entry.paused = true;
                entry.lastTickAt = Date.now();
                updateDom(entry);
            }
        }
    }

    function triggerNow(id) {
        const entry = activeTimers.get(id);
        const reg = registeredActions.get(id);
        const actionCode = (entry && entry.actionCode) || (reg && reg.actionCode);
        const key = (entry && entry.contextKey) || (reg && reg.contextKey);
        if (entry) {
            cancel(id);
        }
        if (key) {
            attemptHistory.delete(key);
        }
        executeAction(actionCode);
    }

    function getAttempts(contextKey) {
        return attemptHistory.get(contextKey) || 0;
    }

    return {
        CIRCUMFERENCE,
        resolvePolicy,
        nextId,
        registerAction,
        start,
        togglePause,
        pauseAll,
        triggerNow,
        cancel,
        cancelAll,
        resetContext,
        resetAll,
        recordProgress,
        getAttempts
    };
})();
window.AiAutoRetryManager = AiAutoRetryManager;

function renderFriendlyAiErrorCard(err, options = {}) {
    const info = normalizeClientAiError(err);
    const isEn = getActiveCockpitLang() === 'en';
    const actions = Array.isArray(info.targetActions) ? info.targetActions : ['OPEN_AI_SETTINGS', 'RETRY_RESEARCH'];
    const showSettingsBtn = actions.includes('OPEN_AI_SETTINGS');
    const showRetryBtn = !!options.onRetryClick;
    const isCompact = !!options.compact;

    const btnSettingsLabel = isEn ? '⚙️ Switch Model / Provider' : '⚙️ Trocar Modelo / Provedor';
    const btnRetryLabel = isEn ? '🔄 Try Again' : '🔄 Tentar Novamente';
    const techSummaryLabel = isEn ? 'View technical details' : 'Ver detalhes técnicos';

    const retryId = AiAutoRetryManager.nextId();
    const cardId = `${retryId}-card`;
    const contextKey = options.retryContextKey || options.onRetryClick || info.ruleId || 'default';
    const autoPolicy = showRetryBtn ? AiAutoRetryManager.resolvePolicy(info) : { enabled: false, seconds: 0, maxAttempts: 0 };
    const previousAttempts = AiAutoRetryManager.getAttempts(contextKey);
    const limitReached = autoPolicy.enabled && previousAttempts >= autoPolicy.maxAttempts;
    const shouldAutoRetry = autoPolicy.enabled && !limitReached;
    const nextAttemptNumber = previousAttempts + 1;

    if (showRetryBtn) {
        AiAutoRetryManager.registerAction(retryId, options.onRetryClick, contextKey);
    }

    if (shouldAutoRetry) {
        setTimeout(() => {
            AiAutoRetryManager.start({
                id: retryId,
                cardId,
                contextKey,
                actionCode: options.onRetryClick,
                seconds: autoPolicy.seconds,
                maxAttempts: autoPolicy.maxAttempts,
                attemptNumber: nextAttemptNumber
            });
        }, 0);
    }

    const techLines = [
        info.ruleId ? `Rule: ${info.ruleId}` : '',
        info.errorCode ? `Code: ${info.errorCode}` : '',
        info.providerName ? `Provider: ${info.providerName}` : '',
        info.model ? `Model: ${info.model}` : '',
        autoPolicy.enabled ? `AutoRetry: ${autoPolicy.seconds}s (${autoPolicy.source}, ${Math.min(nextAttemptNumber, autoPolicy.maxAttempts)}/${autoPolicy.maxAttempts})` : '',
        info.rawError ? `Raw: ${info.rawError}` : ''
    ].filter(Boolean).join('\n');

    const circ = AiAutoRetryManager.CIRCUMFERENCE.toFixed(2);
    const gradId = `${retryId}-grad`;
    const gradImminentId = `${retryId}-grad-imminent`;

    const autoRetryHudHtml = shouldAutoRetry ? `
        <div class="rl-auto-retry-hud" role="status" aria-live="polite">
            <div class="rl-clock-wrap" title="${isEn ? 'Automatic retry countdown' : 'Contagem regressiva para retomada automática'}">
                <svg class="rl-clock-svg" viewBox="0 0 64 64" width="54" height="54" aria-hidden="true">
                    <defs>
                        <linearGradient id="${gradId}" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stop-color="#f59e0b" />
                            <stop offset="100%" stop-color="#fb7185" />
                        </linearGradient>
                        <linearGradient id="${gradImminentId}" x1="0%" y1="0%" x2="100%" y2="100%">
                            <stop offset="0%" stop-color="#a855f7" />
                            <stop offset="100%" stop-color="#38bdf8" />
                        </linearGradient>
                    </defs>
                    <circle class="rl-clock-ticks" cx="32" cy="32" r="30" fill="none" stroke-width="1.5" stroke-dasharray="1.5 6.35" />
                    <circle class="rl-clock-track" cx="32" cy="32" r="26" fill="none" stroke-width="3.5" />
                    <circle class="rl-clock-arc" cx="32" cy="32" r="26" fill="none" stroke="url(#${gradId})" stroke-width="3.8" stroke-linecap="round"
                        stroke-dasharray="${circ}" stroke-dashoffset="0" transform="rotate(-90 32 32)" />
                    <g class="rl-clock-orbit-group" transform="rotate(0 32 32)">
                        <circle class="rl-clock-orbit-dot" cx="32" cy="6" r="3.1" />
                    </g>
                </svg>
                <span class="rl-clock-value">${autoPolicy.seconds}s</span>
            </div>
            <div class="rl-auto-retry-info">
                <div class="rl-auto-retry-top">
                    <span class="rl-auto-retry-title">${isEn ? 'Auto-retry scheduled' : 'Retomada automática programada'}</span>
                    <button type="button" class="rl-auto-retry-toggle" onclick="window.AiAutoRetryManager.togglePause('${retryId}')">
                        ${isEn ? '⏸ Pause' : '⏸ Pausar'}
                    </button>
                </div>
                <div class="rl-auto-retry-sub">
                    ${isEn
                        ? `Will retry automatically at 0s · Auto attempt ${nextAttemptNumber}/${autoPolicy.maxAttempts}`
                        : `Tentando novamente automaticamente ao zerar · Tentativa auto ${nextAttemptNumber}/${autoPolicy.maxAttempts}`}
                </div>
                <div class="rl-auto-retry-bar">
                    <div class="rl-auto-retry-bar-fill" style="width:0%;"></div>
                </div>
            </div>
        </div>
    ` : (limitReached ? `
        <div class="rl-auto-retry-limit-note">
            🛑 ${isEn
                ? `Auto-retry limit reached (${autoPolicy.maxAttempts}/${autoPolicy.maxAttempts} consecutive attempts without progress). Click Try Again manually or switch model/provider.`
                : `Limite de retomadas automáticas atingido (${autoPolicy.maxAttempts}/${autoPolicy.maxAttempts} tentativas consecutivas sem avanço). Clique em Tentar Novamente manualmente ou troque de modelo/provedor.`}
        </div>
    ` : '');

    return `
        <div id="${cardId}" class="rl-jev-error-card" style="background:rgba(239,68,68,0.08); border:1px solid rgba(239,68,68,0.32); border-radius:10px; padding:${isCompact ? '12px 14px' : '16px'}; margin-top:8px; text-align:left; color:var(--text-primary);">
            ${!isCompact ? `
                <div style="display:flex; align-items:center; gap:8px; font-weight:700; font-size:13.5px; color:#fca5a5; margin-bottom:6px;">
                    <span>${escapeHtml(info.icon || '⚠️')}</span>
                    <span>${escapeHtml(info.title)}</span>
                </div>
            ` : ''}
            <div style="font-size:12.5px; line-height:1.5; color:#f1f5f9;">
                ${escapeHtml(info.message)}
            </div>
            ${info.hint ? `
                <div style="font-size:12px; line-height:1.45; color:#cbd5e1; margin-top:6px;">
                    💡 ${escapeHtml(info.hint)}
                </div>
            ` : ''}
            ${autoRetryHudHtml}
            <div style="display:flex; flex-wrap:wrap; gap:8px; margin-top:12px;">
                ${showSettingsBtn ? `
                    <button type="button" class="btn-rl-action primary" onclick="window.AiAutoRetryManager.pauseAll(); openAiSettingsModal();">
                        ${btnSettingsLabel}
                    </button>
                ` : ''}
                ${showRetryBtn ? `
                    <button type="button" class="btn-rl-action ${shouldAutoRetry ? 'rl-btn-retry-live' : ''}" onclick="window.AiAutoRetryManager.triggerNow('${retryId}')">
                        ${shouldAutoRetry ? '<span class="rl-btn-retry-fill" style="width:0%;"></span>' : ''}
                        <span class="rl-btn-retry-label">${shouldAutoRetry ? (isEn ? `🔄 Try Now (${autoPolicy.seconds}s)` : `🔄 Tentar Agora (${autoPolicy.seconds}s)`) : btnRetryLabel}</span>
                    </button>
                ` : ''}
            </div>
            ${techLines ? `
                <details style="margin-top:10px; font-size:11px; color:var(--text-tertiary);">
                    <summary style="cursor:pointer; user-select:none;">${techSummaryLabel}</summary>
                    <pre style="margin:6px 0 0; padding:8px; background:rgba(0,0,0,0.35); border-radius:6px; overflow-x:auto; white-space:pre-wrap; word-break:break-word; font-family:var(--font-mono); font-size:10.5px; color:#94a3b8;">${escapeHtml(techLines)}</pre>
                </details>
            ` : ''}
        </div>
    `;
}

function markAiInferenceError(err, options = {}) {
    if (!err) return;
    const isEn = getActiveCockpitLang() === 'en';
    const errMsg = (err && (err.message || err.error)) || String(err || (isEn ? 'Unknown error' : 'Erro desconhecido'));
    const statusCode = err && (err.statusCode || err.status);
    const isRateLimit = (err && (err.isRateLimit || err.quotaExceeded)) ||
        statusCode === 429 || statusCode === 402 ||
        /rate limit|quota|cota|crédito|credit|insufficient_quota|tpm|rpm/i.test(errMsg);
    const isAuth = (err && err.authError) || statusCode === 401 || statusCode === 403 || /api key|unauthorized|chave/i.test(errMsg);
    const isModelNotFound = (err && err.isModelNotFound) || statusCode === 404 || /modelo.*(não está disponível|descontinuado|not found)/i.test(errMsg);
    const isTimeout = (err && err.isTimeout) || statusCode === 408 || /timeout/i.test(errMsg);

    const activeProvider = (err && (err.providerName || err.provider)) || (window.AI_GATEWAY_CONFIG && (window.AI_GATEWAY_CONFIG.providerName || window.AI_GATEWAY_CONFIG.provider)) || 'AI';
    const activeModel = (err && err.model) || (window.AI_GATEWAY_CONFIG && window.AI_GATEWAY_CONFIG.model) || '';
    const shortModel = (activeModel || '').split('/').pop();

    lastAiInferenceError = {
        error: err,
        isRateLimit,
        isAuth,
        isModelNotFound,
        isTimeout,
        errorCode: err && err.errorCode,
        ruleId: err && err.ruleId,
        title: err && err.title,
        hint: err && err.hint,
        provider: activeProvider,
        providerName: activeProvider,
        model: activeModel,
        message: errMsg,
        retryAfter: err && err.retryAfter,
        timestamp: Date.now()
    };

    const btn = document.getElementById('btnAiGatewayModal');
    const dot = document.getElementById('aiStatusPillDot');
    const label = document.getElementById('aiStatusPillProvider');

    if (btn && isRateLimit) {
        btn.classList.remove('connected', 'unconfigured');
        btn.classList.add('quota-exceeded');
        btn.title = isEn
            ? `⚠️ Quota/Credits exhausted on ${activeProvider}${shortModel ? ' (' + shortModel + ')' : ''}. Click to open AI Settings and switch model or provider.`
            : `⚠️ Cota/Créditos esgotados em ${activeProvider}${shortModel ? ' (' + shortModel + ')' : ''}. Clique para abrir as configurações e trocar de modelo ou provedor.`;
        if (label) {
            label.textContent = `${activeProvider} • ${shortModel || (isEn ? 'Quota Exhausted' : 'Cota Esgotada')}`;
        }
        if (dot) {
            dot.className = 'status-dot live';
        }
    }

    if (typeof renderAiSettingsQuotaBanner === 'function') {
        renderAiSettingsQuotaBanner();
    }
}

function clearAiInferenceError() {
    const btn = document.getElementById('btnAiGatewayModal');
    const hadError = !!lastAiInferenceError ||
        !!(window.AI_GATEWAY_CONFIG && window.AI_GATEWAY_CONFIG.lastError) ||
        !!(btn && btn.classList.contains('quota-exceeded'));
    if (!hadError) return;

    lastAiInferenceError = null;
    if (window.AI_GATEWAY_CONFIG && window.AI_GATEWAY_CONFIG.lastError) {
        window.AI_GATEWAY_CONFIG.lastError = null;
    }

    if (window.AI_GATEWAY_CONFIG && typeof updateAiGatewayPillUI === 'function') {
        updateAiGatewayPillUI(window.AI_GATEWAY_CONFIG);
    } else if (btn) {
        btn.classList.remove('quota-exceeded');
        btn.classList.add('connected');
    }

    if (typeof renderAiSettingsQuotaBanner === 'function') {
        renderAiSettingsQuotaBanner();
    }
}
window.clearAiInferenceError = clearAiInferenceError;

function renderAiSettingsQuotaBanner() {
    const banner = document.getElementById('aiSettingsQuotaBanner');
    if (!banner) return;

    const isEn = getActiveCockpitLang() === 'en';
    const btn = document.getElementById('btnAiGatewayModal');
    const hasQuotaExceeded = btn && btn.classList.contains('quota-exceeded');
    const lastErr = lastAiInferenceError || (window.AI_GATEWAY_CONFIG && window.AI_GATEWAY_CONFIG.lastError);

    if (hasQuotaExceeded || (lastErr && (lastErr.isRateLimit || lastErr.quotaExceeded))) {
        const titleEl = document.getElementById('aiQuotaBannerTitle');
        const textEl = document.getElementById('aiQuotaBannerText');
        const hintEl = document.getElementById('aiQuotaBannerHint');

        const prov = (lastErr && (lastErr.providerName || lastErr.provider)) || window.AI_GATEWAY_CONFIG?.providerName || window.AI_GATEWAY_CONFIG?.provider || 'AI';
        const model = (lastErr && lastErr.model) || window.AI_GATEWAY_CONFIG?.model || '';
        const shortModel = model ? model.split('/').pop() : '';

        if (titleEl) {
            titleEl.textContent = (lastErr && lastErr.title)
                ? `⚠️ ${lastErr.title}`
                : (isEn
                    ? `⚠️ Inference Quota/Credits Exhausted on Model ${shortModel ? '"' + shortModel + '"' : ''}`
                    : `⚠️ Cota ou Créditos Esgotados no Modelo ${shortModel ? '"' + shortModel + '"' : 'Ativo'}`);
        }
        if (textEl) {
            textEl.innerHTML = (lastErr && lastErr.message)
                ? escapeHtml(lastErr.message)
                : (isEn
                    ? `Your API key is connected, but model <strong>${escapeHtml(shortModel || model || 'active')}</strong> reached its quota or credit limit on <strong>${escapeHtml(prov)}</strong>.`
                    : `Sua chave de API está conectada, mas o modelo <strong>${escapeHtml(shortModel || model || 'atual')}</strong> atingiu o limite de cota ou créditos em <strong>${escapeHtml(prov)}</strong>.`);
        }
        if (hintEl) {
            hintEl.innerHTML = (lastErr && lastErr.hint)
                ? `💡 ${escapeHtml(lastErr.hint)}`
                : (isEn
                    ? `💡 <strong>How to fix now:</strong> Pick another model with available quota in <strong>Step 3</strong> below or switch to another provider in <strong>Step 1</strong> and click <em>Save & Activate ⚡</em>.`
                    : `💡 <strong>Como Resolver Agora:</strong> Selecione outro modelo com cota livre no <strong>Passo 3</strong> abaixo ou alterne para outro provedor no <strong>Passo 1</strong> e clique em <em>Salvar e Ativar ⚡</em>.`);
        }
        banner.style.display = 'flex';
    } else {
        banner.style.display = 'none';
    }
}

function dismissAiSettingsQuotaBanner() {
    const banner = document.getElementById('aiSettingsQuotaBanner');
    if (banner) banner.style.display = 'none';
}

function showAiErrorModal(err, options = {}) {
    if (window.AiAutoRetryManager) window.AiAutoRetryManager.pauseAll();
    const info = normalizeClientAiError(err);
    const isEn = getActiveCockpitLang() === 'en';
    markAiInferenceError(info, options);

    const modal = document.getElementById('aiErrorModal');
    if (!modal) {
        showToast(`${info.icon} ${info.title}: ${info.message}`, 'error', 7000);
        return;
    }

    currentAiErrorContext = options;

    const statusCode = info.statusCode || (err && (err.statusCode || err.status));
    const isCredits = info.errorCode === 'INSUFFICIENT_CREDITS' || statusCode === 402;
    const isRateLimit = info.isRateLimit || info.quotaExceeded || statusCode === 429;
    const isAuth = info.authError || statusCode === 401 || statusCode === 403;
    const isModelNotFound = info.isModelNotFound || statusCode === 404;
    const isWeakModel = !!info.isModelQualityIssue || info.errorCode === 'WEAK_MODEL_OUTPUT';
    const isContextLimit = !!info.isContextLimit || info.errorCode === 'CONTEXT_OR_PAYLOAD_TOO_LARGE' || statusCode === 413;
    const isTimeout = !!info.isTimeout || statusCode === 408;

    const badgeEl = document.getElementById('aiErrorBadge');
    const titleEl = document.getElementById('aiErrorTitle');
    const subEl = document.getElementById('aiErrorSubtitle');
    const providerEl = document.getElementById('aiErrorProviderText');
    const reasonEl = document.getElementById('aiErrorReasonText');
    const retryRow = document.getElementById('aiErrorRetryRow');
    const retryText = document.getElementById('aiErrorRetryText');
    const solutionText = document.getElementById('aiErrorSolutionText');

    // Identifica provedor e modelo ativos
    const activeProvider = info.providerName || (window.AI_GATEWAY_CONFIG && (window.AI_GATEWAY_CONFIG.providerName || window.AI_GATEWAY_CONFIG.provider)) || 'AI';
    const activeModel = info.model || (window.AI_GATEWAY_CONFIG && window.AI_GATEWAY_CONFIG.model) || '';
    if (providerEl) {
        providerEl.textContent = `${String(activeProvider).toUpperCase()}${activeModel ? ' (' + activeModel + ')' : ''}`;
    }

    if (badgeEl) {
        if (isCredits) {
            badgeEl.className = 'qs-badge ai-error-badge warning';
            badgeEl.textContent = isEn ? '💳 INSUFFICIENT CREDITS (402)' : '💳 CRÉDITOS ESGOTADOS (402)';
        } else if (isRateLimit) {
            badgeEl.className = 'qs-badge ai-error-badge warning';
            badgeEl.textContent = isEn ? '⚠️ QUOTA / RATE LIMIT (429)' : '⚠️ COTA ESGOTADA / RATE LIMIT (429)';
        } else if (isContextLimit) {
            badgeEl.className = 'qs-badge ai-error-badge warning';
            badgeEl.textContent = isEn ? '📦 CONTEXT / TOKEN LIMIT (413)' : '📦 LIMITE DE CONTEXTO / TOKENS (413)';
        } else if (isWeakModel) {
            badgeEl.className = 'qs-badge ai-error-badge warning';
            badgeEl.textContent = isEn ? '🧠 MODEL OUTPUT ISSUE' : '🧠 FALHA DE ESTRUTURA DO MODELO';
        } else if (isAuth) {
            badgeEl.className = 'qs-badge ai-error-badge warning';
            badgeEl.textContent = isEn ? '🔑 INVALID API KEY (401)' : '🔑 CHAVE DE API INVÁLIDA (401)';
        } else if (isModelNotFound) {
            badgeEl.className = 'qs-badge ai-error-badge';
            badgeEl.textContent = isEn ? '🚫 MODEL UNAVAILABLE (404)' : '🚫 MODELO INDISPONÍVEL (404)';
        } else if (isTimeout) {
            badgeEl.className = 'qs-badge ai-error-badge warning';
            badgeEl.textContent = isEn ? '⏱️ REQUEST TIMEOUT (408)' : '⏱️ TIMEOUT DE RESPOSTA (408)';
        } else {
            badgeEl.className = 'qs-badge ai-error-badge';
            badgeEl.textContent = isEn ? '❌ AI PROVIDER ERROR' : '❌ FALHA NO PROVEDOR DE IA';
        }
    }

    if (titleEl) titleEl.textContent = info.title;
    if (subEl) subEl.textContent = info.message;
    if (solutionText) {
        solutionText.textContent = info.hint || (isEn
            ? 'Open AI Settings to switch model or provider, or try again.'
            : 'Abra as Configurações de IA para trocar de modelo ou provedor, ou tente novamente.');
    }
    if (reasonEl) {
        reasonEl.textContent = info.ruleId
            ? `[${info.ruleId}] ${info.rawError || info.message}`
            : (info.rawError || info.message);
    }

    // Janela de reset / retry-after
    const retryAfter = info.retryAfter || (err && err.retryAfter);
    if (retryAfter && retryAfter > 0) {
        if (retryRow) retryRow.style.display = 'flex';
        if (retryText) {
            const minutes = Math.ceil(retryAfter / 60);
            const timeDesc = retryAfter > 60
                ? (isEn ? `${retryAfter}s (~${minutes} min)` : `${retryAfter}s (~${minutes} minutos)`)
                : `${retryAfter}s`;
            retryText.textContent = isEn
                ? `Provider estimated quota reset in approximately ${timeDesc}.`
                : `A cota será restaurada pelo provedor em aproximadamente ${timeDesc}.`;
        }
    } else {
        if (retryRow) retryRow.style.display = 'none';
    }

    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';
}

function closeAiErrorModal() {
    const modal = document.getElementById('aiErrorModal');
    if (modal) {
        modal.style.display = 'none';
        document.body.style.overflow = '';
    }
}

function handleAiErrorModalBackdrop(e) {
    if (e.target && e.target.id === 'aiErrorModal') {
        closeAiErrorModal();
    }
}

function handleAiErrorOpenConfig() {
    closeAiErrorModal();
    if (typeof openAiSettingsModal === 'function') {
        openAiSettingsModal();
    }
}

/**
 * Modal 3: Alerta de Cota de IA Esgotada (429 Rate Limit) - Delega para showAiErrorModal
 */
function showQuotaExceededModal(customMsg) {
    const errObj = (typeof customMsg === 'object' && customMsg !== null)
        ? customMsg
        : new Error(customMsg || 'Cota de IA esgotada.');
    errObj.quotaExceeded = true;
    errObj.isRateLimit = true;
    showAiErrorModal(errObj);
}

function closeAiQuotaModal() {
    closeAiErrorModal();
    const modal = document.getElementById('aiQuotaModal');
    if (modal) {
        modal.style.display = 'none';
        document.body.style.overflow = '';
    }
}

function handleAiQuotaBackdropClick(e) {
    if (e.target && e.target.id === 'aiQuotaModal') {
        closeAiQuotaModal();
    }
}

function proceedFromQuotaToSettings() {
    closeAiQuotaModal();
    openAiSettingsModal();
}

// Fechamento de todos os modais via tecla ESC
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        const aiErr = document.getElementById('aiErrorModal');
        const welcome = document.getElementById('aiWelcomeModal');
        const settings = document.getElementById('aiSettingsModal');
        const quota = document.getElementById('aiQuotaModal');

        if (aiErr && aiErr.style.display === 'flex') {
            closeAiErrorModal();
            return;
        }
        if (quota && quota.style.display === 'flex') {
            closeAiQuotaModal();
            return;
        }
        if (settings && settings.style.display === 'flex') {
            const keyInput = document.getElementById('aiApiKeyInput');
            const customModel = document.getElementById('aiCustomModelInput');
            const hasDraft = (keyInput && keyInput.value && keyInput.value.trim().length > 0) ||
                             (customModel && customModel.value && customModel.value.trim().length > 0);
            if (hasDraft) {
                showBrainConfirm({
                    title: 'Descartar alterações de IA?',
                    icon: '⚠️',
                    message: 'Você possui alterações não salvas nas configurações de IA. Deseja realmente descartar e fechar?',
                    okText: 'Descartar',
                    cancelText: 'Continuar Editando',
                    type: 'warning'
                }).then(discard => {
                    if (discard) closeAiSettingsModal();
                });
            } else {
                closeAiSettingsModal();
            }
            return;
        }
        if (welcome && welcome.style.display === 'flex') {
            closeAiWelcomeModal();
            return;
        }
    }
});

// Exportações globais de controle
window.loadAiGatewayStatus = loadAiGatewayStatus;
window.openAiWelcomeModal = openAiWelcomeModal;
window.closeAiWelcomeModal = closeAiWelcomeModal;
window.handleAiWelcomeBackdropClick = handleAiWelcomeBackdropClick;
window.proceedFromWelcomeToSettings = proceedFromWelcomeToSettings;
window.openAiSettingsModal = openAiSettingsModal;
window.closeAiSettingsModal = closeAiSettingsModal;
window.handleAiSettingsBackdropClick = handleAiSettingsBackdropClick;
window.onProviderSelectChange = onProviderSelectChange;
window.toggleAiKeyVisibility = toggleAiKeyVisibility;
window.toggleManualModelMode = toggleManualModelMode;
window.setManualModelMode = setManualModelMode;
window.testCurrentAiConnection = testCurrentAiConnection;
window.updateAiTerminalStatus = updateAiTerminalStatus;
window.handleSaveAiSettings = handleSaveAiSettings;
window.showQuotaExceededModal = showQuotaExceededModal;
window.closeAiQuotaModal = closeAiQuotaModal;
window.handleAiQuotaBackdropClick = handleAiQuotaBackdropClick;
window.proceedFromQuotaToSettings = proceedFromQuotaToSettings;
window.showAiErrorModal = showAiErrorModal;
window.markAiInferenceError = markAiInferenceError;
window.closeAiErrorModal = closeAiErrorModal;
window.handleAiErrorModalBackdrop = handleAiErrorModalBackdrop;
window.handleAiErrorOpenConfig = handleAiErrorOpenConfig;
window.renderAiSettingsQuotaBanner = renderAiSettingsQuotaBanner;
window.dismissAiSettingsQuotaBanner = dismissAiSettingsQuotaBanner;

// ═══════════════════════════════════════════════════════════
// SESSION CAPTURE — Registrar Sessão com IA
// Fluxo: coleta determinística (git + contratos) → IA redige rascunho →
// revisão humana item a item → só então grava (sessão, CURRENT_STATE, lições).
// ═══════════════════════════════════════════════════════════
let sessionCaptureState = { project: null, notes: '', draft: null, model: '', busy: false };

function scEl(id) { return document.getElementById(id); }

function setSessionCaptureStep(step) {
    const map = { input: 'scStepInput', loading: 'scStepLoading', review: 'scStepReview' };
    Object.entries(map).forEach(([key, id]) => {
        const el = scEl(id);
        if (el) el.style.display = key === step ? 'block' : 'none';
    });
    const show = (id, visible) => { const el = scEl(id); if (el) el.style.display = visible ? '' : 'none'; };
    show('btnScGenerate', step === 'input');
    show('btnScRegenerate', step === 'review');
    show('btnScCommit', step === 'review');
    const sub = scEl('scModalSub');
    if (sub) {
        sub.textContent = step === 'review'
            ? 'Revise e ajuste o rascunho. Nada é gravado em disco até você confirmar.'
            : step === 'loading'
                ? 'A IA está lendo o contexto do projeto…'
                : 'A IA lê seus commits, arquivos alterados e notas e propõe o registro da sessão.';
    }
}

function setSessionCaptureStatus(html) {
    const el = scEl('scStatus');
    if (el) el.innerHTML = html || '';
}

function openSessionCaptureModal() {
    const project = currentProjectData ? currentProjectData.name : currentProject;
    if (!project) return;
    sessionCaptureState = { project, notes: '', draft: null, model: '', busy: false };

    const notesInput = scEl('scNotesInput');
    if (notesInput) notesInput.value = '';
    const projLabel = scEl('scProjectLabel');
    if (projLabel) projLabel.textContent = project;

    setSessionCaptureStep('input');
    setSessionCaptureStatus('');
    const modal = scEl('sessionCaptureModal');
    if (modal) modal.style.display = 'flex';
    setTimeout(() => notesInput && notesInput.focus(), 60);
}

async function closeSessionCaptureModal(force = false) {
    const st = sessionCaptureState;
    if (st.busy && !force) return;
    if (!force && st.draft) {
        const ok = await showBrainConfirm({
            title: 'Descartar rascunho da sessão?',
            badge: '🧠 SESSÃO',
            icon: '🧠',
            message: 'O rascunho gerado pela IA ainda não foi gravado e será perdido.',
            confirmText: 'Descartar',
            cancelText: 'Continuar revisando',
            danger: true
        });
        if (!ok) return;
    }
    const modal = scEl('sessionCaptureModal');
    if (modal) modal.style.display = 'none';
    sessionCaptureState = { project: null, notes: '', draft: null, model: '', busy: false };
}

function handleSessionCaptureBackdropClick(event) {
    if (event.target && event.target.id === 'sessionCaptureModal') {
        triggerModalStaticFeedback(event.target);
    }
}

async function generateSessionDraft(regenerate = false) {
    const st = sessionCaptureState;
    if (!st.project || st.busy) return;

    if (!regenerate) {
        st.notes = (scEl('scNotesInput')?.value || '').trim();
    }

    st.busy = true;
    setSessionCaptureStep('loading');
    setSessionCaptureStatus('<span class="pulse-dot"></span> Consultando a IA…');
    const btnGen = scEl('btnScGenerate');
    if (btnGen) btnGen.disabled = true;

    // Feedback visual dinâmico com mensagens rotativas
    let scLoadingMsgIdx = 0;
    const scLoadingMessages = [
        { msg: '🔍 Lendo commits e arquivos alterados no Git...', step: 1 },
        { msg: '📄 Cruzando com contratos (PROJECT.md, CURRENT_STATE.md)...', step: 2 },
        { msg: '⚖️ Consultando lições aprendidas e ADRs existentes...', step: 3 },
        { msg: '✨ Sintetizando resumo de governança com IA para sua revisão...', step: 4 }
    ];
    const updateScLoadingState = (idx) => {
        const item = scLoadingMessages[idx % scLoadingMessages.length];
        const liveMsg = scEl('scLoadingLiveMsg');
        if (liveMsg) liveMsg.textContent = item.msg;
        for (let i = 1; i <= 4; i++) {
            const stepEl = scEl(`scStep${i}`);
            if (stepEl) {
                stepEl.classList.toggle('active', i === item.step);
                stepEl.classList.toggle('completed', i < item.step);
            }
        }
    };
    updateScLoadingState(0);
    clearInterval(window._scLoadingTimer);
    window._scLoadingTimer = setInterval(() => {
        scLoadingMsgIdx++;
        updateScLoadingState(scLoadingMsgIdx);
    }, 2200);

    try {
        const res = await fetch(`/api/projects/${encodeURIComponent(st.project)}/session/draft`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ notes: st.notes, regenerate: !!regenerate })
        });
        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
            setSessionCaptureStep('input');
            const errObj = new Error(data.error || 'Falha ao gerar o rascunho.');
            errObj.statusCode = res.status;
            errObj.isRateLimit = res.status === 429 || !!data.isRateLimit || !!data.quotaExceeded;
            errObj.quotaExceeded = errObj.isRateLimit;
            errObj.retryAfter = data.retryAfter;
            errObj.providerName = data.providerName;
            markAiInferenceError(errObj, { context: 'session-draft' });

            if (res.status === 429 || data.quotaExceeded) {
                setSessionCaptureStatus('<span class="status-dot" style="background:#f59e0b"></span> Cota de IA esgotada.');
                showQuotaExceededModal(data.error);
                return;
            }
            const needsConfig = /Chave de API|modelo de IA|Nenhum modelo/i.test(data.error || '');
            setSessionCaptureStatus(
                `<span class="status-dot" style="background:#ef4444"></span> ${escapeHtml(data.error || 'Falha ao gerar o rascunho.')}` +
                (needsConfig ? ' <button type="button" class="sc-link-btn" onclick="openAiSettingsModal()">Abrir configurações de IA</button>' : '')
            );
            return;
        }

        st.draft = data.draft;
        st.model = data.model || '';
        renderSessionReview(data);
        setSessionCaptureStep('review');
        setSessionCaptureStatus(`<span class="status-dot" style="background:#10b981"></span> Rascunho pronto em ${data.inferenceMs || '?'}ms`);
    } catch (err) {
        setSessionCaptureStep('input');
        setSessionCaptureStatus(`<span class="status-dot" style="background:#ef4444"></span> ${escapeHtml(err.message)}`);
    } finally {
        if (window._scLoadingTimer) {
            clearInterval(window._scLoadingTimer);
            window._scLoadingTimer = null;
        }
        st.busy = false;
        if (btnGen) btnGen.disabled = false;
    }
}

function renderSessionReview(data) {
    const el = scEl('scStepReview');
    const d = data.draft;
    if (!el || !d) return;

    const git = data.git || {};
    const gitChip = git.available
        ? `🌿 ${escapeHtml(git.branch || 'git')} · ${git.commits} commit(s)${git.since ? ' desde ' + escapeHtml(git.since) : ''} · ${git.changedFiles} arquivo(s) não commitado(s)`
        : `⚠️ Git indisponível — baseado apenas nas suas notas`;
    const aiChip = `✨ ${escapeHtml(data.provider || 'ia')} · ${escapeHtml(data.model || '')}`;

    const itemRows = (items, cls) => items.map(text => `
        <label class="sc-item-row">
            <input type="checkbox" class="sc-chk ${cls}" checked>
            <input type="text" class="rl-form-input sc-item-input" value="${escapeHtml(text)}" maxlength="220">
        </label>`).join('');

    const completedHtml = d.completedSteps.length ? d.completedSteps.map(s => `
        <label class="sc-item-row">
            <input type="checkbox" class="sc-chk sc-completed" checked data-text="${escapeHtml(s.text)}">
            <span class="sc-item-text"><s>${escapeHtml(s.text)}</s> <em>→ mover para “Já definido”</em></span>
        </label>`).join('') : '<div class="sc-empty">Nenhum próximo passo concluído com evidência nesta sessão.</div>';

    const lessonsHtml = d.lessons.length ? d.lessons.map((l, i) => `
        <label class="sc-lesson">
            <input type="checkbox" class="sc-chk sc-lesson-chk" checked data-index="${i}">
            <span>
                <strong>${escapeHtml(l.title)}</strong>
                <span class="sc-lesson-text">${escapeHtml(l.learning)}</span>
                ${l.action ? `<span class="sc-lesson-action">Ação: ${escapeHtml(l.action)}</span>` : ''}
            </span>
        </label>`).join('') : '<div class="sc-empty">Nenhuma lição não óbvia identificada.</div>';

    const adrHtml = d.adrCandidates.length ? `
        <div class="sc-section">
            <div class="sc-section-title">⚖️ Possíveis decisões arquiteturais <span class="sc-badge">sugestão</span></div>
            <ul class="sc-adr-list">${d.adrCandidates.map(a => `<li><strong>${escapeHtml(a.title)}</strong>${a.reason ? ' — ' + escapeHtml(a.reason) : ''}</li>`).join('')}</ul>
            <span class="rl-hint">Registre-as depois em <code>DECISIONS/</code> pelo botão de decisão arquitetural do projeto.</span>
        </div>` : '';

    el.innerHTML = `
        <div class="sc-chips">
            <span class="sc-chip">${gitChip}</span>
            <span class="sc-chip sc-chip-ai">${aiChip}</span>
        </div>

        <div class="rl-form-group">
            <label class="rl-form-label" for="scTitleInput">Título da sessão</label>
            <input id="scTitleInput" class="rl-form-input" type="text" maxlength="90" value="${escapeHtml(d.title)}">
        </div>

        <div class="rl-form-group">
            <label class="rl-form-label" for="scSummaryInput">Registro da sessão <span class="rl-hint" style="display:inline;margin-left:6px;">(Markdown · editável) → <code>MEMORY/sessions/</code></span></label>
            <textarea id="scSummaryInput" class="rl-form-textarea sc-summary" rows="10">${escapeHtml(d.summaryMarkdown)}</textarea>
        </div>

        <div class="sc-section">
            <div class="sc-section-title">✅ Próximos passos concluídos</div>
            ${completedHtml}
        </div>

        <div class="sc-section">
            <div class="sc-section-title">📌 Novos itens “Já definido”</div>
            ${d.newDefinedItems.length ? itemRows(d.newDefinedItems, 'sc-defined') : '<div class="sc-empty">Nenhum item novo.</div>'}
        </div>

        <div class="sc-section">
            <div class="sc-section-title">🎯 Novos próximos passos <span class="sc-badge">somente pendências citadas</span></div>
            ${d.newNextSteps.length ? itemRows(d.newNextSteps, 'sc-next') : '<div class="sc-empty">Nenhuma pendência nova identificada.</div>'}
        </div>

        <div class="sc-section">
            <div class="sc-section-title">📚 Lições aprendidas <span class="sc-badge">→ LESSONS_LEARNED.md</span></div>
            ${lessonsHtml}
        </div>

        ${adrHtml}
    `;
}

async function commitSessionDraft() {
    const st = sessionCaptureState;
    if (!st.project || !st.draft || st.busy) return;

    const root = scEl('scStepReview');
    const checkedValues = cls => Array.from(root.querySelectorAll(`.${cls}:checked`))
        .map(chk => chk.closest('.sc-item-row')?.querySelector('.sc-item-input')?.value.trim() || '')
        .filter(Boolean);

    const payload = {
        title: (scEl('scTitleInput')?.value || '').trim(),
        summaryMarkdown: (scEl('scSummaryInput')?.value || '').trim(),
        completedSteps: Array.from(root.querySelectorAll('.sc-completed:checked')).map(chk => chk.dataset.text),
        newDefinedItems: checkedValues('sc-defined'),
        newNextSteps: checkedValues('sc-next'),
        lessons: Array.from(root.querySelectorAll('.sc-lesson-chk:checked')).map(chk => st.draft.lessons[parseInt(chk.dataset.index, 10)]).filter(Boolean),
        model: st.model
    };

    if (!payload.title || !payload.summaryMarkdown) {
        setSessionCaptureStatus('<span class="status-dot" style="background:#ef4444"></span> Título e registro da sessão não podem ficar vazios.');
        return;
    }

    const btn = scEl('btnScCommit');
    st.busy = true;
    if (btn) { btn.disabled = true; btn.textContent = 'Gravando…'; }

    try {
        const res = await fetch(`/api/projects/${encodeURIComponent(st.project)}/session/commit`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Falha ao gravar a sessão.');

        const project = st.project;
        const parts = [`sessão ${data.sessionFileName}`];
        if (data.movedSteps) parts.push(`${data.movedSteps} passo(s) concluído(s)`);
        if (data.addedSteps) parts.push(`${data.addedSteps} novo(s) passo(s)`);
        if (data.lessonsAdded) parts.push(`${data.lessonsAdded} lição(ões)`);
        showSecondBrainToast(`🧠 Memória atualizada: ${parts.join(' · ')}`);

        st.busy = false;
        await closeSessionCaptureModal(true);
        await openProjectWorkspace(project, 'memory');
    } catch (err) {
        setSessionCaptureStatus(`<span class="status-dot" style="background:#ef4444"></span> ${escapeHtml(err.message)}`);
    } finally {
        st.busy = false;
        if (btn) { btn.disabled = false; btn.textContent = '💾 Gravar na memória'; }
    }
}

window.openSessionCaptureModal = openSessionCaptureModal;
window.closeSessionCaptureModal = closeSessionCaptureModal;
window.handleSessionCaptureBackdropClick = handleSessionCaptureBackdropClick;
window.generateSessionDraft = generateSessionDraft;
window.commitSessionDraft = commitSessionDraft;

// ════════════════════════════════════════════════════════════
// FRICÇÃO 5: PERGUNTE AO CÉREBRO ("Ask the Brain")
// Busca Global Semântica e Q&A com Citações Clicáveis e Zero Fabricação
// ════════════════════════════════════════════════════════════

let askBrainActiveQuery = '';
let askBrainLastAnswerMarkdown = '';
let askBrainLoadingInterval = null;
let askBrainActiveCategory = 'all';
let askBrainCachedSources = null;
let askBrainCachedKey = '';
const ASK_BRAIN_RECENTS_KEY = 'brain_ask_recent_queries';

const ASK_BRAIN_LOADING_MESSAGES = [
    { title: 'Varrendo sinapses do cérebro...', sub: 'Recuperando contratos, ADRs e regras determinísticas' },
    { title: 'Calculando relevância semântica...', sub: 'Ranqueando lições aprendidas e estado dos projetos' },
    { title: 'Sintetizando com Zero Fabricação...', sub: 'Verificando citação estrita das fontes encontradas' },
    { title: 'Formatando resposta executiva...', sub: 'Organizando links clicáveis para navegação no vault' }
];

function setAskBrainCategory(cat) {
    askBrainActiveCategory = cat || 'all';
    const catSelect = document.getElementById('askBrainCategorySelect');
    if (catSelect && catSelect.value !== askBrainActiveCategory) {
        catSelect.value = askBrainActiveCategory;
    }

    // Se o input já tem texto, re-executa a busca para aplicar o filtro de categoria
    const input = document.getElementById('askBrainQueryInput');
    if (input && input.value.trim().length > 1) {
        submitAskBrainQuery();
    }
}

function getAskBrainRecents() {
    try {
        const raw = sessionStorage.getItem(ASK_BRAIN_RECENTS_KEY);
        return raw ? JSON.parse(raw) : [];
    } catch (e) {
        return [];
    }
}

function saveAskBrainRecent(query) {
    if (!query || query.trim().length < 2) return;
    const clean = query.trim();
    let recents = getAskBrainRecents();
    recents = recents.filter(q => q.toLowerCase() !== clean.toLowerCase());
    recents.unshift(clean);
    if (recents.length > 5) recents = recents.slice(0, 5);
    try {
        sessionStorage.setItem(ASK_BRAIN_RECENTS_KEY, JSON.stringify(recents));
    } catch (e) { }
    renderAskBrainRecents();
}

function clearAskBrainRecents() {
    try {
        sessionStorage.removeItem(ASK_BRAIN_RECENTS_KEY);
    } catch (e) { }
    renderAskBrainRecents();
}

function renderAskBrainRecents() {
    const row = document.getElementById('askBrainRecentsRow');
    const list = document.getElementById('askBrainRecentsList');
    if (!row || !list) return;

    const recents = getAskBrainRecents();
    if (!recents || recents.length === 0) {
        row.style.display = 'none';
        list.innerHTML = '';
        return;
    }

    row.style.display = 'flex';
    list.innerHTML = '';
    recents.forEach(q => {
        const pill = document.createElement('button');
        pill.type = 'button';
        pill.className = 'ask-recent-pill';
        pill.title = q;
        pill.textContent = q;
        pill.onclick = () => {
            askBrainFillQuery(q);
        };
        list.appendChild(pill);
    });
}

function openAskBrainModal(initialQuery = '') {
    const modal = document.getElementById('askBrainModal');
    if (!modal) return;

    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';

    // Popula select de escopo com projetos do vault se não populado
    const scopeSelect = document.getElementById('askBrainScopeSelect');
    if (scopeSelect && scopeSelect.options.length <= 1) {
        const files = (window.VAULT && window.VAULT.data && window.VAULT.data.files) ||
            (window.VAULT_SNAPSHOT && window.VAULT_SNAPSHOT.files) || [];
        const projectFolders = new Set();
        files.forEach(f => {
            const p = (f.path || '').replace(/\\/g, '/');
            if (p.startsWith('projects/')) {
                const parts = p.split('/');
                if (parts.length > 2 && parts[1]) {
                    projectFolders.add(parts[1]);
                }
            }
        });

        Array.from(projectFolders).sort().forEach(folderName => {
            const opt = document.createElement('option');
            opt.value = folderName;
            opt.textContent = `Projeto: ${folderName}`;
            scopeSelect.appendChild(opt);
        });
    }

    // Sincroniza seletor de categoria
    const catSelect = document.getElementById('askBrainCategorySelect');
    if (catSelect) {
        catSelect.value = askBrainActiveCategory || 'all';
    }

    // Renderiza buscas recentes da sessão
    renderAskBrainRecents();

    const input = document.getElementById('askBrainQueryInput');
    if (input) {
        if (initialQuery) {
            input.value = initialQuery;
        }
        setTimeout(() => {
            input.focus();
            input.select();
        }, 80);
    }
}

function closeAskBrainModal() {
    const modal = document.getElementById('askBrainModal');
    if (modal) {
        modal.style.display = 'none';
        document.body.style.overflow = '';
    }
    if (askBrainLoadingInterval) {
        clearInterval(askBrainLoadingInterval);
        askBrainLoadingInterval = null;
    }
    if (window.AiAutoRetryManager) {
        window.AiAutoRetryManager.cancel('ask-brain');
    }
}

function handleAskBrainBackdrop(e) {
    if (e.target && e.target.id === 'askBrainModal') {
        triggerModalStaticFeedback(e.target);
    }
}

function askBrainFillQuery(text) {
    const input = document.getElementById('askBrainQueryInput');
    if (input) {
        input.value = text;
        input.focus();
    }
    submitAskBrainQuery();
}

function copyAskBrainAnswer(btnElement) {
    if (!askBrainLastAnswerMarkdown) return;
    const btn = btnElement || document.querySelector('.ask-copy-answer-btn');
    navigator.clipboard.writeText(askBrainLastAnswerMarkdown).then(() => {
        if (btn) {
            const originalHtml = btn.innerHTML;
            btn.innerHTML = '✓ Copiada!';
            btn.classList.add('copied');
            setTimeout(() => {
                btn.innerHTML = originalHtml;
                btn.classList.remove('copied');
            }, 1800);
        }
        if (typeof showSecondBrainToast === 'function') {
            showSecondBrainToast('📋 Resposta copiada para a área de transferência!');
        } else if (typeof showToast === 'function') {
            showToast('Resposta copiada!', 'success');
        }
    }).catch(() => {
        if (typeof showToast === 'function') showToast('Não foi possível copiar.', 'error');
    });
}

function renderAskBrainSourcesSection(sources, query, meta = {}) {
    const isEn = typeof getActiveCockpitLang === 'function' && getActiveCockpitLang() === 'en';
    const metaTime = document.getElementById('askMetaTime');
    const metaSnippets = document.getElementById('askMetaSnippets');
    const metaScope = document.getElementById('askMetaScope');
    const sourcesCount = document.getElementById('askSourcesCount');

    const scope = meta.scope || '';
    const categoryFilter = meta.categoryFilter || 'all';
    let metaFilterLabel = 'Global';
    if (scope && categoryFilter !== 'all') {
        metaFilterLabel = `${scope} • ${categoryFilter.toUpperCase()}`;
    } else if (scope) {
        metaFilterLabel = `${isEn ? 'Project' : 'Projeto'}: ${scope}`;
    } else if (categoryFilter !== 'all') {
        metaFilterLabel = `${isEn ? 'Category' : 'Categoria'}: ${categoryFilter.toUpperCase()}`;
    }

    const safeSources = Array.isArray(sources) ? sources : [];
    const totalCount = safeSources.length;
    const synthCount = meta.synthesizedCount || Math.min(totalCount, 5);

    if (metaTime && meta.elapsed != null) {
        metaTime.textContent = meta.resumedFromStage1
            ? `⚡ ${meta.elapsed}s (${isEn ? 'resumed Stage 2' : 'retomado Etapa 2'})`
            : `⏱️ ${meta.elapsed}s`;
    }
    if (metaSnippets) {
        if (totalCount > synthCount) {
            metaSnippets.textContent = isEn
                ? `📄 ${synthCount} cited (${totalCount} in vault)`
                : `📄 ${synthCount} citadas (${totalCount} no cofre)`;
        } else {
            metaSnippets.textContent = isEn
                ? `📄 ${totalCount} sources retrieved`
                : `📄 ${totalCount} fontes consultadas`;
        }
    }
    if (metaScope) metaScope.textContent = `🎯 ${metaFilterLabel}`;
    if (sourcesCount) {
        if (totalCount > synthCount) {
            sourcesCount.textContent = isEn
                ? `(${synthCount} cited in synthesis • ${totalCount - synthCount} additional)`
                : `(${synthCount} citadas na síntese • ${totalCount - synthCount} adicionais)`;
        } else {
            sourcesCount.textContent = isEn
                ? `(${totalCount} citations found)`
                : `(${totalCount} citações encontradas)`;
        }
    }

    const sourcesList = document.getElementById('askSourcesList');
    if (sourcesList) {
        sourcesList.innerHTML = '';
        if (safeSources.length > 0) {
            const initialVisible = 6;
            const topSources = safeSources.slice(0, initialVisible);
            const extraSources = safeSources.slice(initialVisible);

            topSources.forEach((src, idx) => {
                const card = renderAskSourceCardElement(src, query, idx);
                sourcesList.appendChild(card);
            });

            if (extraSources.length > 0) {
                const extraContainer = document.createElement('div');
                extraContainer.id = 'askSourcesExtraContainer';
                extraContainer.className = 'ask-sources-extra-grid';
                extraContainer.style.display = 'none';

                extraSources.forEach((src, idx) => {
                    const card = renderAskSourceCardElement(src, query, initialVisible + idx);
                    extraContainer.appendChild(card);
                });
                sourcesList.appendChild(extraContainer);

                const toggleWrap = document.createElement('div');
                toggleWrap.className = 'ask-sources-toggle-wrap';
                toggleWrap.innerHTML = `
                    <button type="button" id="btnToggleMoreSources" class="btn-toggle-more-sources" onclick="toggleMoreAskSources(${extraSources.length})">
                        <span>📄 ${isEn ? `View ${extraSources.length} more sources found in vault` : `Ver mais ${extraSources.length} fontes encontradas no cofre`}</span>
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="6 9 12 15 18 9"/></svg>
                    </button>
                `;
                sourcesList.appendChild(toggleWrap);
            }
        } else {
            sourcesList.innerHTML = `<div class="ask-sources-empty-msg" style="color: var(--text-tertiary); font-size: 13px; padding: 12px; background: rgba(255,255,255,0.03); border-radius: 8px;">${isEn ? 'No relevant documents found for the selected filters.' : 'Nenhum documento relevante encontrado para os filtros selecionados.'}</div>`;
        }
    }
}

async function submitAskBrainQuery(options = {}) {
    const isResume = !!(options && options.isResume);
    const isEn = typeof getActiveCockpitLang === 'function' && getActiveCockpitLang() === 'en';
    const input = document.getElementById('askBrainQueryInput');
    const query = (input?.value || '').trim();
    if (!query) {
        input?.focus();
        return;
    }

    const scopeSelect = document.getElementById('askBrainScopeSelect');
    const scope = scopeSelect ? scopeSelect.value : '';

    const catSelect = document.getElementById('askBrainCategorySelect');
    const categoryFilter = catSelect ? catSelect.value : (askBrainActiveCategory || 'all');
    askBrainActiveCategory = categoryFilter;

    const queryKey = `${query}::${scope}::${categoryFilter}`;
    if (!isResume) {
        if (window.AiAutoRetryManager) {
            window.AiAutoRetryManager.cancel('ask-brain');
            window.AiAutoRetryManager.resetContext('ask-brain');
        }
        if (queryKey !== askBrainCachedKey) {
            askBrainCachedSources = null;
            askBrainCachedKey = '';
        }
    }

    const canResumeStage2 = isResume &&
        askBrainCachedKey === queryKey &&
        Array.isArray(askBrainCachedSources) &&
        askBrainCachedSources.length > 0;

    const emptyState = document.getElementById('askBrainEmptyState');
    const loadingState = document.getElementById('askBrainLoadingState');
    const resultsState = document.getElementById('askBrainResultsState');
    const submitBtn = document.getElementById('btnAskBrainSubmit');
    const bodyEl = document.getElementById('askBrainBody');

    if (emptyState) emptyState.style.display = 'none';
    if (resultsState) resultsState.style.display = 'none';
    if (loadingState) loadingState.style.display = 'block';
    if (submitBtn) submitBtn.disabled = true;
    if (bodyEl) bodyEl.scrollTop = 0;

    // Salva no histórico de buscas recentes da sessão
    saveAskBrainRecent(query);

    // Dispara pulso visual nos neurônios do Grafo 3D
    if (typeof triggerSynapticPulse === 'function') {
        triggerSynapticPulse();
    }

    // Rotação de mensagens do loading (com mensagem dedicada ao retomar da Etapa 2)
    let msgIdx = 0;
    const updateLoadingText = () => {
        const titleEl = document.getElementById('askLoadingTitle');
        const subEl = document.getElementById('askLoadingSubtitle');
        if (canResumeStage2 && msgIdx === 0) {
            if (titleEl) titleEl.textContent = isEn ? 'Resuming AI synthesis from Stage 2...' : 'Retomando síntese com IA da Etapa 2...';
            if (subEl) subEl.textContent = isEn
                ? `Reusing ${askBrainCachedSources.length} preserved vault source(s) without redoing search`
                : `Reaproveitando ${askBrainCachedSources.length} fonte(s) já recuperada(s) do cofre sem refazer a busca`;
            msgIdx++;
            return;
        }
        const item = ASK_BRAIN_LOADING_MESSAGES[msgIdx % ASK_BRAIN_LOADING_MESSAGES.length];
        if (titleEl) titleEl.textContent = item.title;
        if (subEl) subEl.textContent = item.sub;
        msgIdx++;
    };
    updateLoadingText();
    if (askBrainLoadingInterval) clearInterval(askBrainLoadingInterval);
    askBrainLoadingInterval = setInterval(updateLoadingText, 1400);

    const t0 = performance.now();

    try {
        const payload = {
            query,
            scope,
            categoryFilter,
            topK: 5
        };
        if (canResumeStage2) {
            payload.preRetrievedSources = askBrainCachedSources;
        }

        const res = await fetch('/api/brain/ask', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'X-Brain-Lang': isEn ? 'en' : 'pt'
            },
            body: JSON.stringify(payload)
        });

        const data = await res.json().catch(() => ({}));
        if (askBrainLoadingInterval) clearInterval(askBrainLoadingInterval);

        if (!res.ok || !data.success) {
            const errObj = buildAiErrorFromResponse(
                res,
                data,
                'Erro ao processar consulta cognitiva com o Cérebro.',
                'Error processing cognitive query with the Brain.'
            );
            if (Array.isArray(data.partialSources) && data.partialSources.length > 0) {
                errObj.partialSources = data.partialSources;
                errObj.totalFound = data.totalFound || data.partialSources.length;
                errObj.synthesizedCount = data.synthesizedCount || Math.min(data.partialSources.length, 5);
            } else if (canResumeStage2) {
                errObj.partialSources = askBrainCachedSources;
                errObj.totalFound = askBrainCachedSources.length;
                errObj.synthesizedCount = Math.min(askBrainCachedSources.length, 5);
            }
            markAiInferenceError(errObj, { context: 'ask-brain' });
            throw errObj;
        }

        // Recuperação bem-sucedida: limpa alertas pendentes e zera contador anti-loop
        if (typeof clearAiInferenceError === 'function') clearAiInferenceError();
        if (window.AiAutoRetryManager) {
            window.AiAutoRetryManager.recordProgress('ask-brain');
            window.AiAutoRetryManager.resetContext('ask-brain');
        }
        askBrainCachedSources = null;
        askBrainCachedKey = '';

        const elapsed = ((performance.now() - t0) / 1000).toFixed(1);
        const rawAnswerText = data.answer || data.answerMarkdown || '';
        askBrainLastAnswerMarkdown = rawAnswerText;

        // Renderiza Markdown da Resposta
        const answerContent = document.getElementById('askAnswerContent');
        if (answerContent) {
            let renderedHtml = '';
            try {
                if (window.marked && typeof window.marked.parse === 'function') {
                    renderedHtml = window.marked.parse(rawAnswerText);
                } else if (typeof window.marked === 'function') {
                    renderedHtml = window.marked(rawAnswerText);
                }
            } catch (parseErr) {
                console.warn('Erro ao processar markdown com marked.js:', parseErr);
            }
            if (!renderedHtml) {
                renderedHtml = `<p>${escapeHtml(rawAnswerText).replace(/\n\n/g, '</p><p>').replace(/\n/g, '<br>')}</p>`;
            }
            renderedHtml = renderedHtml.replace(/<li>\s*\[ \]\s*/gi, '<li class="task-list-item"><input type="checkbox" disabled> ');
            renderedHtml = renderedHtml.replace(/<li>\s*\[x\]\s*/gi, '<li class="task-list-item"><input type="checkbox" checked disabled> ');
            answerContent.innerHTML = renderedHtml;

            // Intercepta todos os links internos na resposta da IA para abrir no visualizador nativo do Cockpit
            answerContent.querySelectorAll('a').forEach(anchor => {
                const href = anchor.getAttribute('href') || '';
                if (href && !href.startsWith('http://') && !href.startsWith('https://') && !href.startsWith('mailto:') && !href.startsWith('#')) {
                    anchor.style.cursor = 'pointer';
                    anchor.title = `Abrir no Cockpit: ${href}`;
                    anchor.addEventListener('click', (e) => {
                        e.preventDefault();
                        openAskSourceDoc(href);
                    });
                } else {
                    anchor.setAttribute('target', '_blank');
                    anchor.setAttribute('rel', 'noopener noreferrer');
                }
            });
        }

        // Renderiza Metadados e Lista de Fontes com Citações Clicáveis
        renderAskBrainSourcesSection(data.sources, query, {
            scope,
            categoryFilter,
            elapsed,
            synthesizedCount: data.synthesizedCount,
            resumedFromStage1: !!data.resumedFromStage1
        });

        if (loadingState) loadingState.style.display = 'none';
        if (resultsState) resultsState.style.display = 'block';
        if (bodyEl) bodyEl.scrollTop = 0;
    } catch (err) {
        if (askBrainLoadingInterval) clearInterval(askBrainLoadingInterval);
        if (loadingState) loadingState.style.display = 'none';
        if (resultsState) resultsState.style.display = 'block';
        if (bodyEl) bodyEl.scrollTop = 0;

        const elapsed = ((performance.now() - t0) / 1000).toFixed(1);
        const preservedSources = Array.isArray(err.partialSources) && err.partialSources.length > 0
            ? err.partialSources
            : (canResumeStage2 ? askBrainCachedSources : []);

        if (preservedSources.length > 0) {
            askBrainCachedSources = preservedSources;
            askBrainCachedKey = queryKey;
        }

        renderAskBrainSourcesSection(preservedSources, query, {
            scope,
            categoryFilter,
            elapsed,
            synthesizedCount: err.synthesizedCount || Math.min(preservedSources.length, 5)
        });

        const answerContent = document.getElementById('askAnswerContent');
        if (answerContent) {
            const preservedNoticeHtml = preservedSources.length > 0 ? `
                <div style="display:flex;align-items:center;gap:8px;padding:10px 14px;margin-bottom:12px;border-radius:10px;background:rgba(16,185,129,0.10);border:1px solid rgba(16,185,129,0.32);color:#6ee7b7;font-size:12.5px;line-height:1.45;">
                    <span>✅</span>
                    <span>${isEn
                        ? `<strong>Stage 1 preserved:</strong> ${preservedSources.length} vault source(s) already retrieved below. Retrying will resume directly from <strong>Stage 2 (AI Synthesis)</strong> without losing progress.`
                        : `<strong>Etapa 1 preservada:</strong> ${preservedSources.length} fonte(s) do cofre já recuperada(s) abaixo. A retomada continuará direto da <strong>Etapa 2 (Síntese com IA)</strong> sem perder o progresso.`}</span>
                </div>
            ` : '';

            const friendlyCardHtml = typeof renderFriendlyAiErrorCard === 'function'
                ? renderFriendlyAiErrorCard(err, {
                    onRetryClick: 'submitAskBrainQuery({ isResume: true })',
                    retryContextKey: 'ask-brain'
                })
                : `<div style="background: rgba(239, 68, 68, 0.1); border: 1px solid rgba(239, 68, 68, 0.3); border-radius: 10px; padding: 14px; color: #f87171;">
                    <strong>⚠️ ${isEn ? 'Cognitive query failed:' : 'Falha na consulta cognitiva:'}</strong><br>
                    ${escapeHtml(err.message)}
                   </div>`;

            answerContent.innerHTML = preservedNoticeHtml + friendlyCardHtml;
        }
    } finally {
        if (submitBtn) submitBtn.disabled = false;
    }
}

function openAskSourceDoc(path) {
    if (!path) return;
    closeAskBrainModal();
    const cleanPath = decodeURIComponent(path).replace(/^\.?\/+/, '');
    if (typeof navigateTo === 'function') {
        navigateTo(cleanPath);
    } else if (typeof openFileEditor === 'function') {
        openFileEditor(cleanPath);
    }
}

function focusAskSourceGraph(path) {
    closeAskBrainModal();
    if (typeof showView === 'function') {
        showView('graph');
    }
    const input = document.getElementById('graphSearchInput');
    if (input) {
        const filename = path.split('/').pop().replace(/\.md$/i, '');
        input.value = filename;
        input.dispatchEvent(new Event('input', { bubbles: true }));
    }
    if (typeof triggerSynapticPulse === 'function') {
        triggerSynapticPulse();
    }
}

/**
 * Renderiza o Card de Fonte Citada com Alta Fidelidade (UX UAU)
 */
function renderAskSourceCardElement(src, query, index) {
    const card = document.createElement('div');
    const path = src.path || '';
    const normPath = path.toLowerCase();

    // Determina categoria, ícone e badge semântico
    let cat = 'project';
    let catBadge = 'PROJETO CONECTADO';
    let icon = src.icon || '📄';
    const fileName = normPath.split('/').pop() || '';

    if (normPath.includes('/research/') || normPath.startsWith('research/')) {
        cat = 'research';
        catBadge = 'RESEARCH LAB';
        icon = '🔬';
    } else if (normPath.includes('/decisions/') || normPath.startsWith('decisions/') || fileName.startsWith('adr-') || fileName.startsWith('adr_')) {
        cat = 'decision';
        catBadge = 'DECISÃO ARQUITETURAL';
        icon = '⚖️';
    } else if (normPath.includes('rules/') || normPath.endsWith('agents.md') || normPath.endsWith('gemini.md')) {
        cat = 'rules';
        catBadge = 'REGRA DETERMINÍSTICA';
        icon = '🛡️';
    } else if (normPath.includes('memory/') || normPath.includes('lessons')) {
        cat = 'memory';
        catBadge = 'MEMÓRIA & LIÇÕES';
        icon = '🧠';
    } else if (normPath.endsWith('project.md') || normPath.endsWith('current_state.md')) {
        cat = 'project';
        catBadge = 'CONTRATO PRINCIPAL';
        icon = '📦';
    }

    card.className = `ask-source-card cat-${cat}`;

    // Título legível (sem duplicar emoji que já aparece no badge de ícone ao lado)
    const rawSourceTitle = src.title || path.split('/').pop().replace(/\.md$/i, '');
    const displayTitle = stripLeadingTitleEmoji(rawSourceTitle, icon);

    // Relevância calculada / score
    let scoreBadgeHtml = '';
    if (src.score) {
        scoreBadgeHtml = `<span class="ask-source-score-badge">Relevância: ${Math.round(src.score)} pts</span>`;
    }

    // Badges de Sintetizada vs Adicional
    let synthBadgeHtml = '';
    if (src.isSynthesized === false) {
        synthBadgeHtml = `<span class="ask-source-badge-extra" title="Documento relevante encontrado no ranking geral do cofre">Fonte Adicional</span>`;
    } else if (src.isSynthesized === true) {
        synthBadgeHtml = `<span class="ask-source-badge-synth" title="Documento utilizado diretamente no contexto da síntese da IA">Citada na Síntese</span>`;
    }

    // Highlight e sanitização do snippet
    const rawSnippet = (src.snippet || '').trim();
    const snippetHtml = highlightSearchTerms(rawSnippet, query);
    const snippetLengthHint = `~${rawSnippet.length} caracteres`;

    card.innerHTML = `
        <div class="ask-source-header">
            <div class="ask-source-row-top">
                <div class="ask-source-identity">
                    <div class="ask-source-icon-wrap" title="${catBadge}">${icon}</div>
                    <div class="ask-source-title-meta">
                        <span class="ask-source-cat-badge cat-${cat}">${catBadge}</span>
                        <span class="ask-source-title">${escapeHtml(displayTitle)}</span>
                        ${synthBadgeHtml}
                        ${scoreBadgeHtml}
                    </div>
                </div>
                <div class="ask-source-actions">
                    <button type="button" class="ask-source-btn" onclick="openAskSourceDoc('${escapeHtml(path)}')" title="Abrir documento no leitor">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>
                        <span>Abrir Doc</span>
                    </button>
                    <button type="button" class="ask-source-btn graph" onclick="focusAskSourceGraph('${escapeHtml(path)}')" title="Localizar e focar este nó no Grafo 3D">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="12" cy="12" r="3"/><circle cx="19" cy="5" r="2"/><circle cx="5" cy="19" r="2"/><line x1="12" y1="9" x2="19" y2="5"/><line x1="12" y1="15" x2="5" y2="19"/></svg>
                        <span>No Grafo</span>
                    </button>
                    <button type="button" class="ask-source-btn ask-source-btn-icon-only" onclick="copyAskSourceCitation('${escapeHtml(path)}', '${escapeHtml(displayTitle)}', this)" title="Copiar citação Markdown [Título](caminho)">
                        📋
                    </button>
                </div>
            </div>
            <div class="ask-source-path-row" title="${escapeHtml(path)}">
                <span class="ask-source-path-icon">📁</span>
                <span>${escapeHtml(path)}</span>
            </div>
        </div>

        <div class="ask-source-snippet-box collapsed" id="askSnippetBox_${index}">
            <div class="ask-source-snippet-content">${snippetHtml}</div>
            <div class="ask-snippet-fade-overlay"></div>
        </div>

        <div class="ask-source-footer">
            <button type="button" class="btn-toggle-snippet" onclick="toggleAskSourceSnippet(${index})" id="btnToggleSnippet_${index}">
                <span class="toggle-icon">👁️</span>
                <span class="toggle-text">Expandir Trecho Completo</span>
            </button>
            <span class="ask-snippet-len-hint">${snippetLengthHint}</span>
        </div>
    `;

    return card;
}

function toggleAskSourceSnippet(index) {
    const box = document.getElementById(`askSnippetBox_${index}`);
    const btn = document.getElementById(`btnToggleSnippet_${index}`);
    if (!box || !btn) return;

    const isCollapsed = box.classList.contains('collapsed');
    if (isCollapsed) {
        box.classList.remove('collapsed');
        box.classList.add('expanded');
        btn.innerHTML = `<span class="toggle-icon">🔼</span><span class="toggle-text">Recolher Trecho</span>`;
    } else {
        box.classList.remove('expanded');
        box.classList.add('collapsed');
        btn.innerHTML = `<span class="toggle-icon">👁️</span><span class="toggle-text">Expandir Trecho Completo</span>`;
    }
}

function copyAskSourceCitation(path, title, btnElement) {
    const citation = `[${title}](${path})`;
    navigator.clipboard.writeText(citation).then(() => {
        if (btnElement) {
            const originalHtml = btnElement.innerHTML;
            btnElement.innerHTML = '✓';
            btnElement.classList.add('copied');
            setTimeout(() => {
                btnElement.innerHTML = originalHtml;
                btnElement.classList.remove('copied');
            }, 1800);
        }
        if (typeof showSecondBrainToast === 'function') {
            showSecondBrainToast(`📋 Citação copiada: ${citation}`);
        } else if (typeof showToast === 'function') {
            showToast('Citação copiada!', 'success');
        }
    }).catch(() => {
        if (typeof showToast === 'function') showToast('Não foi possível copiar.', 'error');
    });
}

function highlightSearchTerms(rawText, query) {
    if (!rawText) return '';
    let sanitized = escapeHtml(rawText);

    sanitized = sanitized.replace(/\|\s*-{3,}\s*\|/g, '');
    sanitized = sanitized.replace(/\|\s*:\s*-{3,}\s*:\s*\|/g, '');

    if (!query) return sanitized;

    const terms = query
        .toLowerCase()
        .split(/\s+/)
        .map(t => t.replace(/[^\w\u00C0-\u00FF]/g, '').trim())
        .filter(t => t.length >= 3 && !['qual', 'quais', 'onde', 'como', 'para', 'com', 'que', 'dos', 'das', 'uma', 'sobre', 'qualquer'].includes(t));

    if (terms.length === 0) return sanitized;

    try {
        const pattern = new RegExp(`(${terms.map(t => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
        return sanitized.replace(pattern, '<mark class="ask-kw-highlight">$1</mark>');
    } catch (e) {
        return sanitized;
    }
}

/**
 * Alterna a visibilidade das fontes adicionais do cofre
 */
function toggleMoreAskSources(extraCount) {
    const extraContainer = document.getElementById('askSourcesExtraContainer');
    const btn = document.getElementById('btnToggleMoreSources');
    if (!extraContainer || !btn) return;
    const isEn = typeof getActiveCockpitLang === 'function' && getActiveCockpitLang() === 'en';

    const isExpanded = extraContainer.style.display !== 'none';
    if (isExpanded) {
        extraContainer.style.display = 'none';
        btn.classList.remove('expanded');
        btn.innerHTML = `
            <span>📄 ${isEn ? `View ${extraCount} more sources found in vault` : `Ver mais ${extraCount} fontes encontradas no cofre`}</span>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="6 9 12 15 18 9"/></svg>
        `;
    } else {
        extraContainer.style.display = 'grid';
        btn.classList.add('expanded');
        btn.innerHTML = `
            <span>🔼 ${isEn ? 'Collapse additional sources' : 'Recolher fontes adicionais'}</span>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="6 9 12 15 18 9"/></svg>
        `;
    }
}

function openAskBrainHelpModal() {
    const modal = document.getElementById('askBrainHelpModal');
    if (modal) {
        modal.style.display = 'flex';
    }
}

function closeAskBrainHelpModal() {
    const modal = document.getElementById('askBrainHelpModal');
    if (modal) {
        modal.style.display = 'none';
    }
}

function handleAskBrainHelpBackdrop(event) {
    if (event.target && event.target.id === 'askBrainHelpModal') {
        closeAskBrainHelpModal();
    }
}

// Atalho de Teclado Global: Ctrl + K (ou Cmd + K) e Enter no input
window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && (e.key === 'k' || e.key === 'K')) {
        e.preventDefault();
        const helpModal = document.getElementById('askBrainHelpModal');
        if (helpModal && helpModal.style.display === 'flex') {
            closeAskBrainHelpModal();
        }
        const modal = document.getElementById('askBrainModal');
        if (modal && modal.style.display === 'flex') {
            closeAskBrainModal();
        } else {
            openAskBrainModal();
        }
        return;
    }

    if (e.key === 'Escape') {
        const changelogModal = document.getElementById('modalChangelog');
        if (changelogModal && changelogModal.style.display === 'flex') {
            closeChangelogModal();
            return;
        }
        const helpModal = document.getElementById('askBrainHelpModal');
        if (helpModal && helpModal.style.display === 'flex') {
            closeAskBrainHelpModal();
            return;
        }
        const modal = document.getElementById('askBrainModal');
        if (modal && modal.style.display === 'flex') {
            const queryInput = document.getElementById('askBrainQueryInput');
            if (queryInput && queryInput.value.trim().length > 0) {
                showBrainConfirm({
                    title: 'Fechar Busca Cognitiva?',
                    icon: '⚠️',
                    message: 'Deseja fechar e descartar a consulta digitada?',
                    okText: 'Descartar e Fechar',
                    cancelText: 'Continuar',
                    type: 'warning'
                }).then(discard => {
                    if (discard) closeAskBrainModal();
                });
            } else {
                closeAskBrainModal();
            }
        }
    }
});

// Listener de Enter no input
document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('askBrainQueryInput');
    if (input) {
        input.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
                e.preventDefault();
                submitAskBrainQuery();
            }
        });
    }
});

// --- Gerenciamento de Versão, Notificação de Atualização e Changelog ---
let _cachedChangelogMarkdown = null;

async function initSystemVersionCheck() {
    try {
        const res = await fetch('/api/system/version');
        if (res.ok) {
            const data = await res.json();
            applyVersionToUI(data);

            if (data.updateAvailable) {
                const targetVer = data.remoteVersion || 'update';
                const notified = sessionStorage.getItem('ai_second_brain_update_notified_' + targetVer);
                if (!notified) {
                    sessionStorage.setItem('ai_second_brain_update_notified_' + targetVer, 'true');
                    setTimeout(() => {
                        const verLabel = data.remoteVersion ? `v${data.remoteVersion}` : 'mais recente';
                        showSecondBrainToast(`🚀 <strong>Nova versão disponível (${verLabel})!</strong> <a href="#" onclick="openChangelogModal(); return false;" style="color:var(--accent); text-decoration:underline; font-weight:600; margin-left:6px;">Ver novidades e como atualizar →</a>`, 'info', 10000);
                    }, 2500);
                }
            }
            return;
        }
    } catch (e) {
        // Fallback silencioso
    }

    const cached = localStorage.getItem('ai_second_brain_system_version');
    if (cached) {
        applyVersionToUI({
            version: cached,
            updateAvailable: false,
            behindCommits: 0
        });
    }
}

function applyVersionToUI(data) {
    const rawVer = data?.version || data?.installedVersion || localStorage.getItem('ai_second_brain_system_version');
    if (!rawVer) return;
    const ver = String(rawVer).replace(/^v/i, '').trim();
    try { localStorage.setItem('ai_second_brain_system_version', ver); } catch (_) { }
    const hasUpdate = Boolean(data?.updateAvailable);

    // Boot Screen Badge
    const bootVer = document.getElementById('bootVersionText');
    if (bootVer) bootVer.textContent = `v${ver}`;

    // Sidebar Version Badge
    const sidebarText = document.getElementById('sidebarVersionText');
    if (sidebarText) sidebarText.textContent = `v${ver}`;

    const sidebarBadge = document.getElementById('sidebarVersionBadge');
    const sidebarAction = document.getElementById('sidebarVersionAction');
    const sidebarDot = document.getElementById('sidebarVersionDot');

    if (sidebarBadge) {
        if (hasUpdate) {
            sidebarBadge.classList.add('has-update');
            if (sidebarAction) sidebarAction.innerHTML = 'Atualização ⚡';
            if (sidebarDot) sidebarDot.className = 'version-dot update';
            sidebarBadge.title = `Nova versão disponível! Clique para ver novidades e atualizar.`;
        } else {
            sidebarBadge.classList.remove('has-update');
            if (sidebarAction) sidebarAction.innerHTML = 'Novidades ✨';
            if (sidebarDot) sidebarDot.className = 'version-dot';
            sidebarBadge.title = `AI Second Brain v${ver} • Clique para ver novidades e histórico`;
        }
    }

    // Topbar Version Pill
    const topTag = document.getElementById('topVersionTag');
    if (topTag) topTag.textContent = `v${ver}`;

    const btnTopVersion = document.getElementById('btnTopVersion');
    if (btnTopVersion) {
        if (hasUpdate) {
            btnTopVersion.classList.add('has-update');
            btnTopVersion.title = `⚡ Nova versão disponível no repositório! Clique para ver novidades.`;
        } else {
            btnTopVersion.classList.remove('has-update');
            btnTopVersion.title = `AI Second Brain v${ver} • Ver Novidades e Histórico`;
        }
    }

    // Modal Version Tag
    const modalTag = document.getElementById('changelogModalVersionTag');
    if (modalTag) modalTag.textContent = `v${ver}`;

    // Modal Update Banner
    const banner = document.getElementById('changelogUpdateBanner');
    if (banner) {
        if (hasUpdate) {
            banner.style.display = 'flex';
            const titleEl = document.getElementById('changelogUpdateTitle');
            const descEl = document.getElementById('changelogUpdateDesc');
            if (titleEl) {
                titleEl.textContent = data.remoteVersion
                    ? `Nova versão disponível: v${data.remoteVersion}`
                    : `Atualização disponível no repositório GitHub!`;
            }
            if (descEl) {
                const commits = data.behindCommits ? `${data.behindCommits} commits atrás` : 'novas melhorias disponíveis';
                descEl.innerHTML = `Seu workspace está ${commits}. Execute <code>git pull origin main</code> para atualizar.`;
            }
        } else {
            banner.style.display = 'none';
        }
    }
}

async function openChangelogModal() {
    const modal = document.getElementById('modalChangelog');
    if (!modal) return;
    modal.style.display = 'flex';
    document.body.style.overflow = 'hidden';

    const contentArea = document.getElementById('changelogContentArea');
    if (!contentArea) return;

    if (_cachedChangelogMarkdown) {
        renderChangelogMarkdown(_cachedChangelogMarkdown);
        return;
    }

    contentArea.innerHTML = `
        <div style="text-align: center; padding: 40px 20px; color: var(--text-tertiary);">
            <div class="ai-sparkles" style="font-size: 24px; margin-bottom: 8px;">✨</div>
            <div>Carregando histórico de versões e novidades...</div>
        </div>
    `;

    try {
        const res = await fetch('/api/system/changelog');
        if (res.ok) {
            const data = await res.json();
            const md = data?.content || data?.changelog || '';
            if (md) {
                _cachedChangelogMarkdown = md;
                renderChangelogMarkdown(md);
                return;
            }
        }
    } catch (e) {
        console.warn('Não foi possível carregar changelog via API:', e);
    }

    // 2. Se a API falhar (ex: rodando sem backend Node ou no GitHub Pages), busca do Vault em memória
    if (window.VAULT && typeof window.VAULT.getFile === 'function') {
        const file = window.VAULT.getFile('CHANGELOG.md');
        if (file && file.content) {
            _cachedChangelogMarkdown = file.content;
            renderChangelogMarkdown(file.content);
            return;
        }
    }

    // 3. Fallback de última contingência (HTML de emergência)
    renderChangelogFallback();
}

function closeChangelogModal() {
    const modal = document.getElementById('modalChangelog');
    if (modal) {
        modal.style.display = 'none';
        document.body.style.overflow = '';
    }
}

function copyGitPullCommand(btn) {
    const cmd = 'git pull origin main';
    navigator.clipboard.writeText(cmd).then(() => {
        if (btn) {
            const originalHTML = btn.innerHTML;
            btn.classList.add('copied');
            btn.innerHTML = '<span>✓ Comando Copiado!</span>';
            setTimeout(() => {
                btn.classList.remove('copied');
                btn.innerHTML = originalHTML;
            }, 2000);
        }
    }).catch(err => {
        console.error('Falha ao copiar:', err);
    });
}

function renderChangelogMarkdown(markdownText) {
    const contentArea = document.getElementById('changelogContentArea');
    if (!contentArea) return;

    if (window.marked && typeof window.marked.parse === 'function') {
        try {
            // Remove o H1 inicial (# Changelog — AI Second Brain) redundante com o título do modal
            let cleanMd = markdownText.replace(/^#\s+Changelog[^\n]*\n+/i, '');
            contentArea.innerHTML = window.marked.parse(cleanMd);

            // Garante que todos os links abram em uma nova aba com segurança
            contentArea.querySelectorAll('a').forEach(link => {
                link.setAttribute('target', '_blank');
                link.setAttribute('rel', 'noopener noreferrer');
            });

            if (!contentArea._hasTargetBlankDelegation) {
                contentArea._hasTargetBlankDelegation = true;
                contentArea.addEventListener('click', (e) => {
                    const link = e.target.closest('a');
                    if (link && link.href) {
                        link.target = '_blank';
                        link.rel = 'noopener noreferrer';
                    }
                });
            }
            return;
        } catch (e) {
            console.error('Erro no parser markdown:', e);
        }
    }

    renderChangelogFallback();
}

function renderChangelogFallback() {
    const contentArea = document.getElementById('changelogContentArea');
    if (!contentArea) return;

    contentArea.innerHTML = `
        <div class="changelog-release-card highlight">
            <div class="changelog-release-header">
                <span class="changelog-release-badge current">v1.3.0 • Versão Atual</span>
                <span class="changelog-release-date">21 de Outubro de 2026</span>
            </div>
            <div class="changelog-release-body">
                <h4>🚀 Adicionado</h4>
                <ul>
                    <li><strong>Cockpit de Síntese Neural em Tempo Real (Quickstart):</strong> Pipeline visual com 4 cards interativos (Extração de Requisitos, PROJECT.md, ARCHITECTURE.md, CURRENT_STATE.md & ADR-0001) com streaming Server-Sent Events (/api/vault/events), spinners animados, badges de status dinâmicos e console técnico de telemetria live.</li>
                    <li><strong>Guarda Anti-Fechamento Involuntário & Confirmação de Saída:</strong> Proteção inteligente (#qsConfirmExitModal) contra fechamentos acidentais por clique fora ou ESC quando há progresso preenchido, com bypass automático na etapa de gravação em disco.</li>
                    <li><strong>Sincronização Dinâmica de Versão & Validação no Doctor:</strong> Resolução de versão automática e síncrona sem flicker durante o boot, acompanhada de checagem automatizada no <code>npm run doctor</code>.</li>
                </ul>
                <h4>🛡️ Corrigido</h4>
                <ul>
                    <li><strong>Resiliência de Escopo:</strong> Prevenção de ReferenceError em verificações de progresso do assistente.</li>
                    <li><strong>Paridade Estrita 100%:</strong> Sincronismo total entre Cockpit local e modo demonstração web.</li>
                </ul>
            </div>
        </div>

        <div class="changelog-release-card">
            <div class="changelog-release-header">
                <span class="changelog-release-badge">v1.2.0</span>
                <span class="changelog-release-date">19 de Outubro de 2026</span>
            </div>
            <div class="changelog-release-body">
                <h4>🚀 Adicionado</h4>
                <ul>
                    <li><strong>Suporte Nativo ao Google Gemini:</strong> Integração direta no AI Gateway (BYOK) para <code>gemini-3.8-flash</code>, <code>gemini-flash-latest</code>, <code>gemini-3.5-flash-lite</code> e modelos de alto contexto (1M+ tokens).</li>
                    <li><strong>Curadoria e Agrupamento Semântico Dinâmico:</strong> Classificação inteligente sem listas hardcoded em Recomendados, Rápidos e Modelos de Código/Abertos.</li>
                    <li><strong>Telemetria de Cota Esgotada (HTTP 429):</strong> Botão de IA na Topbar passa a pulsar em vermelho e modal exibe banner explicativo com opções de troca imediata.</li>
                    <li><strong>Badge de Versão & Notificação de Atualização:</strong> Modal "O que há de novo?" integrado com checagem automática de <code>git pull</code> e release notes.</li>
                    <li><strong>Pasta de Exemplos de Entrada:</strong> Inclusão de <code>docs/Exemplos/</code> com briefings reais para testes guiados.</li>
                </ul>
                <h4>🛡️ Corrigido</h4>
                <ul>
                    <li><strong>Desacoplamento Universal do Research Lab:</strong> Remoção de qualquer texto fixo da Groq em sínteses e relatórios. O Research Lab agora reflete o provedor ativo com total transparência.</li>
                    <li><strong>Invalidação de Cache no Servidor Node.js:</strong> Alterações de rotas e credenciais refletem instantaneamente no servidor sem reinício.</li>
                    <li><strong>Paridade Estrita 100%:</strong> Paridade completa entre o Cockpit local e o modo demonstração Web.</li>
                </ul>
            </div>
        </div>

        <div class="changelog-release-card">
            <div class="changelog-release-header">
                <span class="changelog-release-badge">v1.1.0</span>
                <span class="changelog-release-date">18 de Outubro de 2026</span>
            </div>
            <div class="changelog-release-body">
                <h4>🚀 Adicionado</h4>
                <ul>
                    <li><strong>Streaming HTTP 206 Partial Content:</strong> Reprodução fluida de mídias e vídeos no servidor nativo.</li>
                    <li><strong>Player Vertical 9:16:</strong> Bento Grid com modo cinematográfico e suspensão de GPU do Three.js.</li>
                    <li><strong>Quickstart Studio em 3 Atos:</strong> Briefing, Sabatina Técnica e Contratos de Governança guiados.</li>
                </ul>
            </div>
        </div>

        <div class="changelog-release-card">
            <div class="changelog-release-header">
                <span class="changelog-release-badge">v1.0.0</span>
                <span class="changelog-release-date">03 de Outubro de 2026</span>
            </div>
            <div class="changelog-release-body">
                <h4>🚀 Lançamento Inicial</h4>
                <ul>
                    <li>Fundação da governança e desenvolvimento com IA agnóstica.</li>
                    <li>Cockpit Web com Grafo 3D Orbital e Spotlight "Pergunte ao Cérebro" (<code>Ctrl+K</code>).</li>
                    <li>AI Gateway agnóstico com suporte inicial Groq, OpenAI, Anthropic, OpenRouter e Ollama.</li>
                    <li>Linter de integridade estrutural e contratos de governança (<code>npm run doctor</code>).</li>
                </ul>
            </div>
        </div>
    `;
}

window.openAskBrainModal = openAskBrainModal;
window.closeAskBrainModal = closeAskBrainModal;
window.handleAskBrainBackdrop = handleAskBrainBackdrop;
window.openAskBrainHelpModal = openAskBrainHelpModal;
window.closeAskBrainHelpModal = closeAskBrainHelpModal;
window.handleAskBrainHelpBackdrop = handleAskBrainHelpBackdrop;
window.askBrainFillQuery = askBrainFillQuery;
window.toggleMoreAskSources = toggleMoreAskSources;
window.copyAskBrainAnswer = copyAskBrainAnswer;
window.submitAskBrainQuery = submitAskBrainQuery;
window.openAskSourceDoc = openAskSourceDoc;
window.focusAskSourceGraph = focusAskSourceGraph;
window.toggleAskSourceSnippet = toggleAskSourceSnippet;
window.copyAskSourceCitation = copyAskSourceCitation;
window.setAskBrainCategory = setAskBrainCategory;
window.clearAskBrainRecents = clearAskBrainRecents;
window.adjustQsContractZoom = adjustQsContractZoom;
window.resetQsContractZoom = resetQsContractZoom;
window.applyQsContractZoom = applyQsContractZoom;
window.adjustEditorZoom = adjustEditorZoom;
window.resetEditorZoom = resetEditorZoom;
window.applyEditorZoom = applyEditorZoom;
window.initSystemVersionCheck = initSystemVersionCheck;
window.applyVersionToUI = applyVersionToUI;
window.openChangelogModal = openChangelogModal;
window.closeChangelogModal = closeChangelogModal;
window.copyGitPullCommand = copyGitPullCommand;
window.renderChangelogMarkdown = renderChangelogMarkdown;
window.renderChangelogFallback = renderChangelogFallback;

// Carrega status da IA e versão automaticamente após carregar a interface
function initAppBootHooks() {
    loadAiGatewayStatus();
    initQsContractZoomControls();
    initEditorZoomControls();
    initSystemVersionCheck();

    // Rastreia sessões para convite contextual na 3ª sessão caso ainda não tenha avaliado
    try {
        const count = Number(localStorage.getItem('asb_session_count') || 0) + 1;
        localStorage.setItem('asb_session_count', String(count));
        if (count >= 3) {
            checkAndTriggerStarToast(3500);
        }
    } catch (e) {}
}

if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initAppBootHooks);
} else {
    initAppBootHooks();
}

// ═══════════════════════════════════════════════════
// GITHUB STAR FEEDBACK TOAST CONTROLLER
// ═══════════════════════════════════════════════════
function checkAndTriggerStarToast(delayMs = 1200) {
    try {
        const action = localStorage.getItem('asb_star_action');
        if (action === 'given' || action === 'already') {
            return;
        }
        const dismissedUntil = localStorage.getItem('asb_star_dismissed_until');
        if (dismissedUntil && Number(dismissedUntil) > Date.now()) {
            return;
        }

        setTimeout(() => {
            const toast = document.getElementById('starFeedbackToast');
            if (toast) {
                toast.classList.remove('closing');
                toast.style.display = 'flex';
            }
        }, delayMs);
    } catch (e) {
        // localStorage indisponível ou bloqueado
    }
}

function dismissStarToast(mode = 'later') {
    const toast = document.getElementById('starFeedbackToast');
    if (!toast) return;

    toast.classList.add('closing');
    setTimeout(() => {
        toast.style.display = 'none';
        toast.classList.remove('closing');
    }, 240);

    try {
        if (mode === 'later') {
            // Relembra apenas após 14 dias
            localStorage.setItem('asb_star_dismissed_until', String(Date.now() + 14 * 86400000));
        }
    } catch (e) {}
}

function onStarToastAction(actionType) {
    try {
        localStorage.setItem('asb_star_action', actionType);
    } catch (e) {}
    dismissStarToast('done');
}

window.checkAndTriggerStarToast = checkAndTriggerStarToast;
window.dismissStarToast = dismissStarToast;
window.onStarToastAction = onStarToastAction;







// ═══════════════════════════════════════════════════════════════════════════
// AI USAGE & ECONOMY DASHBOARD (FinOps Local · Zero Admin Key · PT ⇄ EN)
// ═══════════════════════════════════════════════════════════════════════════

const usageUiState = {
    period: '30d',
    project: 'all',
    provider: 'all',
    feedFilter: 'all',
    feedLimit: 15,
    currency: (typeof localStorage !== 'undefined' && localStorage.getItem('asb-usage-currency') === 'BRL') ? 'BRL' : 'USD',
    lastSummary: null,
    lastBalance: null,
    sseTimer: null
};

function formatCompactTokens(n) {
    const num = Number(n) || 0;
    if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
    if (num >= 1_000) return `${(num / 1_000).toFixed(1)}k`;
    return String(Math.round(num));
}

function formatUsageMoney(usdValue, brlRate = 5.5) {
    const usd = Number(usdValue) || 0;
    if (usageUiState.currency === 'BRL') {
        const brl = usd * (Number(brlRate) || 5.5);
        return brl > 0 && brl < 0.01 ? 'R$ <0,01' : `R$ ${brl.toFixed(2).replace('.', ',')}`;
    }
    return usd > 0 && usd < 0.01 ? 'US$ <0.01' : `US$ ${usd.toFixed(2)}`;
}

function toggleUsageCurrency() {
    usageUiState.currency = usageUiState.currency === 'BRL' ? 'USD' : 'BRL';
    try { localStorage.setItem('asb-usage-currency', usageUiState.currency); } catch (_) {}
    if (usageUiState.lastSummary) {
        renderUsageDashboard(usageUiState.lastSummary, usageUiState.lastBalance);
    }
    refreshUsageMiniWidget();
}

function setUsageFilter(key, value) {
    usageUiState[key] = value;
    usageUiState.feedLimit = 15;
    loadAndRenderUsageDashboard();
}

function resetUsageFilters() {
    usageUiState.period = '30d';
    usageUiState.project = 'all';
    usageUiState.provider = 'all';
    usageUiState.feedFilter = 'all';
    usageUiState.feedLimit = 15;
    loadAndRenderUsageDashboard();
}

function setUsageFeedFilter(filter) {
    usageUiState.feedFilter = filter || 'all';
    usageUiState.feedLimit = 15;
    if (usageUiState.lastSummary) {
        renderUsageDashboard(usageUiState.lastSummary, usageUiState.lastBalance);
    }
}

function showMoreUsageFeed() {
    usageUiState.feedLimit = (usageUiState.feedLimit || 15) + 20;
    if (usageUiState.lastSummary) {
        renderUsageDashboard(usageUiState.lastSummary, usageUiState.lastBalance);
    }
}

async function showUsageView() {
    currentView = 'ai-usage';
    document.getElementById('dashboardOverlay')?.classList.remove('active');
    document.getElementById('graphView')?.classList.remove('active');
    document.getElementById('docView')?.classList.remove('active');
    document.getElementById('projectWorkspaceView')?.classList.remove('active');
    document.getElementById('solutionDocsView')?.classList.remove('active');
    document.getElementById('viewToggle')?.classList.remove('active');

    const view = document.getElementById('usageView');
    if (view) {
        view.classList.add('active');
        view.scrollTop = 0;
    }

    document.querySelectorAll('.nav-item').forEach(el => {
        el.classList.toggle('active', el.dataset.path === 'ai-usage');
    });

    const isEn = getActiveCockpitLang() === 'en';
    updateBreadcrumbs([
        { label: isEn ? '🧠 Overview' : '🧠 Visão Geral', path: 'dashboard' },
        { label: isEn ? '💚 AI Economy' : '💚 Economia de IA', path: 'ai-usage' }
    ]);

    await loadAndRenderUsageDashboard();
}

function getClientTimeZone() {
    try {
        return Intl.DateTimeFormat().resolvedOptions().timeZone || '';
    } catch (_) {
        return '';
    }
}

async function loadAndRenderUsageDashboard() {
    const container = document.getElementById('usageDashboardContainer');
    if (!container) return;

    const isEn = getActiveCockpitLang() === 'en';
    if (!usageUiState.lastSummary) {
        container.innerHTML = `<div class="usage-empty">${isEn ? 'Loading local AI telemetry...' : 'Carregando telemetria local de IA...'}</div>`;
    }

    try {
        const clientTz = getClientTimeZone();
        const qs = new URLSearchParams({
            period: usageUiState.period,
            project: usageUiState.project,
            provider: usageUiState.provider,
            ...(clientTz ? { tz: clientTz } : {})
        }).toString();

        const [sumRes, balRes] = await Promise.all([
            fetch(`/api/usage/summary?${qs}`),
            fetch('/api/usage/balance').catch(() => null)
        ]);

        const summary = sumRes && sumRes.ok ? await sumRes.json() : null;
        const balance = balRes && balRes.ok ? await balRes.json() : null;
        if (summary && summary.success) {
            usageUiState.lastSummary = summary;
            usageUiState.lastBalance = balance;
            renderUsageDashboard(summary, balance);
            updateUsageMiniWidgetFromSummary(summary);
        } else {
            let errDetail = '';
            try {
                const errJson = sumRes ? await sumRes.json() : null;
                errDetail = errJson?.error || (sumRes ? `HTTP ${sumRes.status}` : '');
            } catch (_) {
                errDetail = sumRes ? `HTTP ${sumRes.status}` : '';
            }
            container.innerHTML = `
                <div class="usage-empty">
                    <div style="font-size:28px; margin-bottom:8px;">⚠️</div>
                    <div style="color:#fca5a5; font-weight:700; margin-bottom:6px;">
                        ${isEn ? 'Could not load AI telemetry' : 'Não foi possível carregar a telemetria de IA'}
                    </div>
                    <div style="font-size:12.5px; color:#94a3b8; margin-bottom:14px;">
                        ${escapeHtml(errDetail || (isEn ? 'Make sure the local server is up to date (restart start-brain.bat).' : 'Verifique se o servidor local foi reiniciado após a atualização (start-brain.bat).'))}
                    </div>
                    <button type="button" class="usage-btn accent" onclick="loadAndRenderUsageDashboard()">🔄 ${isEn ? 'Try Again' : 'Tentar Novamente'}</button>
                </div>
            `;
        }
    } catch (err) {
        container.innerHTML = `<div class="usage-empty">⚠️ ${escapeHtml(err.message)}</div>`;
    }
}

function humanizeUsageStage(stage, isEn) {
    const map = {
        synthesize: isEn ? 'Research Lab synthesis' : 'Síntese no Research Lab',
        decompose: isEn ? 'Topic decomposition' : 'Decomposição de subtópicos',
        refine: isEn ? 'Briefing refinement' : 'Refinamento de briefing',
        'research-reuse': isEn ? 'Research Lab reuse' : 'Reaproveitamento no Research Lab',
        'ask-brain': isEn ? 'Ask the Brain' : 'Pergunte ao Cérebro',
        'quickstart-clarify': isEn ? 'Quickstart JEV triage' : 'Triagem JEV no Quickstart',
        'quickstart-refine': isEn ? 'Quickstart contract isolation' : 'Isolamento cirúrgico no Quickstart',
        'session-capture': isEn ? 'Session Capture' : 'Captura de Sessão',
        'locale-translate': isEn ? 'Document translation' : 'Tradução de documento',
        'ide-mcp-get_project_context': isEn ? 'IDE surgical context' : 'Contexto cirúrgico na IDE',
        'ide-mcp-search_brain': isEn ? 'IDE brain search' : 'Busca no Cérebro via IDE',
        'ide-mcp-get_research_summary': isEn ? 'IDE research reuse' : 'Reaproveitamento de pesquisa na IDE',
        'ide-mcp-check_decision_gate': isEn ? 'IDE JEV decision gate' : 'AI Decision Gate na IDE',
        'ide-mcp-log_dev_session': isEn ? 'IDE dev session log' : 'Registro de sessão da IDE',
        'ide-acp-coding': isEn ? 'IDE coding session (ACP)' : 'Codificação na IDE (ACP)',
        general: isEn ? 'AI operation' : 'Operação com IA'
    };
    return map[stage] || stage || (isEn ? 'AI operation' : 'Operação com IA');
}

function humanizeUsageErrorCode(code, isEn) {
    const map = {
        CONTEXT_OR_PAYLOAD_TOO_LARGE: isEn ? 'Token-per-minute / size limit' : 'Limite de tokens/min atingido',
        INSUFFICIENT_CREDITS: isEn ? 'Insufficient credits' : 'Créditos esgotados',
        QUOTA_EXHAUSTED: isEn ? 'Usage quota exhausted' : 'Cota de uso esgotada',
        RATE_LIMIT: isEn ? 'Temporary rate limit' : 'Limite temporário de requisições',
        WEAK_MODEL_OUTPUT: isEn ? 'Model failed output format' : 'Modelo falhou no formato',
        AUTH_ERROR: isEn ? 'Authentication error' : 'Falha de autenticação',
        MODEL_NOT_FOUND: isEn ? 'Model unavailable' : 'Modelo indisponível',
        PROVIDER_OVERLOADED: isEn ? 'Provider overloaded' : 'Provedor temporariamente instável',
        OLLAMA_OFFLINE: isEn ? 'Local Ollama offline' : 'Ollama local desligado',
        TIMEOUT: isEn ? 'Request timed out' : 'Tempo limite excedido',
        NETWORK_ERROR: isEn ? 'Network error' : 'Erro de conexão'
    };
    return map[code] || code || (isEn ? 'Error' : 'Erro');
}

function humanizeRecoveryType(type, isEn) {
    const map = {
        'auto-max-tokens': isEn ? 'Auto max_tokens adjustment' : 'Auto-ajuste de max_tokens',
        'json-repair': isEn ? 'Automatic JSON repair' : 'Reparo automático de JSON'
    };
    return map[type] || type || (isEn ? 'Auto-recovery' : 'Recuperação automática');
}

function humanizeStrategyShort(strategy, isEn) {
    const map = {
        cache: isEn ? 'Response cache hit' : 'Resposta servida do cache',
        'research-reuse': isEn ? 'Reused file' : 'Arquivo reaproveitado',
        jev: isEn ? 'JEV local decision (0ms)' : 'Decisão local JEV (0ms)',
        'surgical-context': isEn ? 'Surgical context' : 'Contexto cirúrgico',
        'ide-mcp': isEn ? 'IDE via MCP' : 'IDE conectada (MCP)'
    };
    return map[strategy] || strategy;
}

function formatUsageHelpInline(raw) {
    let html = escapeHtml(String(raw || ''));
    html = html.replace(/\`([^\`]+)\`/g, '<code class="usage-help-code">$1</code>');
    html = html.replace(/\*\*([^*]+)\*\*/g, '<strong style="color:#f8fafc;">$1</strong>');
    return html;
}

function showUsageHelpDialog(title, lines, subtitle = '') {
    const isEn = getActiveCockpitLang() === 'en';
    const existing = document.getElementById('usageHelpModal');
    if (existing) existing.remove();

    const rawItems = Array.isArray(lines) ? lines : String(lines || '').split('\n');
    const itemsHtml = rawItems
        .filter(Boolean)
        .map(item => {
            if (typeof item === 'object' && item !== null) {
                const icon = item.icon || '💡';
                const tagHtml = item.tag
                    ? `<span class="usage-help-tag ${escapeHtml(item.tagTone || '')}">${escapeHtml(item.tag)}</span>`
                    : '';
                const noteHtml = item.note
                    ? `<div class="usage-help-note">${formatUsageHelpInline(item.note)}</div>`
                    : '';
                return `
                    <div class="usage-help-item">
                        <div class="usage-help-icon" aria-hidden="true">${escapeHtml(icon)}</div>
                        <div class="usage-help-body">
                            <div class="usage-help-head">
                                <span class="usage-help-item-title">${escapeHtml(item.title || '')}</span>
                                ${tagHtml}
                            </div>
                            <p class="usage-help-desc">${formatUsageHelpInline(item.desc || '')}</p>
                            ${noteHtml}
                        </div>
                    </div>
                `;
            }
            const clean = String(item).trim().replace(/^[•\-]\s*/, '');
            const colonIdx = clean.indexOf(':');
            if (colonIdx > 0 && colonIdx < 90) {
                let head = clean.slice(0, colonIdx).trim();
                const rest = clean.slice(colonIdx + 1).trim();
                const iconMatch = head.match(/^([\p{Emoji_Presentation}\p{Extended_Pictographic}\u2600-\u27BF]+(?:\uFE0F|\u200D[\p{Emoji_Presentation}\p{Extended_Pictographic}]+)*)\s+(.*)$/u);
                const icon = iconMatch ? iconMatch[1] : '•';
                const titleText = iconMatch ? iconMatch[2] : head;
                return `
                    <div class="usage-help-item">
                        <div class="usage-help-icon" aria-hidden="true">${escapeHtml(icon)}</div>
                        <div class="usage-help-body">
                            <div class="usage-help-head">
                                <span class="usage-help-item-title">${escapeHtml(titleText)}</span>
                            </div>
                            <p class="usage-help-desc">${formatUsageHelpInline(rest)}</p>
                        </div>
                    </div>
                `;
            }
            return `
                <div class="usage-help-item">
                    <div class="usage-help-icon" aria-hidden="true">💡</div>
                    <div class="usage-help-body">
                        <p class="usage-help-desc">${formatUsageHelpInline(clean)}</p>
                    </div>
                </div>
            `;
        }).join('');

    const cleanTitle = String(title || '').replace(/^❓\s*/, '');
    const closeModal = () => {
        const el = document.getElementById('usageHelpModal');
        if (el) el.remove();
        document.removeEventListener('keydown', onEsc);
    };
    const onEsc = (e) => { if (e.key === 'Escape') closeModal(); };
    document.addEventListener('keydown', onEsc);

    const overlay = document.createElement('div');
    overlay.id = 'usageHelpModal';
    overlay.className = 'usage-help-overlay';
    overlay.onclick = (e) => { if (e.target === overlay) closeModal(); };
    overlay.innerHTML = `
        <div role="dialog" aria-modal="true" class="usage-help-dialog">
            <div class="usage-help-header">
                <div>
                    <div class="usage-help-kicker">${isEn ? 'QUICK GUIDE · AI ECONOMY' : 'GUIA RÁPIDO · ECONOMIA DE IA'}</div>
                    <h3 class="usage-help-title">${escapeHtml(cleanTitle)}</h3>
                    ${subtitle ? `<p class="usage-help-subtitle">${escapeHtml(subtitle)}</p>` : ''}
                </div>
                <button type="button" class="usage-help-close" aria-label="${isEn ? 'Close' : 'Fechar'}">✕</button>
            </div>
            <div class="usage-help-list">
                ${itemsHtml}
            </div>
            <div class="usage-help-footer">
                <span class="usage-help-hint">${isEn ? 'Press Esc to close' : 'Pressione Esc para fechar'}</span>
                <button type="button" class="usage-btn accent usage-help-ok">${isEn ? 'Got it' : 'Entendi'}</button>
            </div>
        </div>
    `;
    overlay.querySelector('.usage-help-close').onclick = closeModal;
    overlay.querySelector('.usage-help-ok').onclick = closeModal;
    document.body.appendChild(overlay);
}

function openUsageSectionHelp(sectionId) {
    const isEn = getActiveCockpitLang() === 'en';
    const guides = {
        kpis: {
            title: isEn ? 'Understanding the Top Metrics' : 'Como entender os indicadores principais',
            subtitle: isEn ? 'Exact provider counts combined with conservative savings estimates.' : 'Medições exatas retornadas pelo provedor combinadas com estimativas conservadoras de economia.',
            body: isEn ? [
                { icon: '🔥', title: 'Consumed', tag: '🟢 Measured', tagTone: 'ok', desc: 'Exact token count returned by your AI provider. **Input** = prompt + context sent; **Output** = text generated by the AI (usually 2x–5x pricier per token).' },
                { icon: '💵', title: 'Estimated Cost', tag: '🟡 Reference', tagTone: 'warn', desc: 'Calculated as (Input × input price + Output × output price) using the editable table in `config/ai-pricing.json`. Local Ollama and `:free` models are always $0.00.' },
                { icon: '💚', title: 'Saved', tag: '🟢 + 🟡', tagTone: 'ok', desc: 'Tokens you did **not** have to pay for thanks to Response Cache, Research Lab file reuse, JEV local decisions, and Surgical Context.' },
                { icon: '⚡', title: 'Brain Efficiency', desc: 'Share of total tokens avoided: **Saved ÷ (Consumed + Saved)**. Higher means less spend for the same engineering output.' }
            ] : [
                { icon: '🔥', title: 'Consumido', tag: '🟢 Medido', tagTone: 'ok', desc: 'Total exato de tokens informado pelo seu provedor de IA. **Entrada** = prompt + contexto enviados; **Saída** = texto gerado pela IA (geralmente 2x a 5x mais caro por token).' },
                { icon: '💵', title: 'Custo Estimado', tag: '🟡 Referência', tagTone: 'warn', desc: 'Calculado com a tabela editável em `config/ai-pricing.json`. Modelos locais no Ollama e modelos `:free` aparecem sempre como **R$ 0,00 / US$ 0,00**.' },
                { icon: '💚', title: 'Economizado', tag: '🟢 + 🟡', tagTone: 'ok', desc: 'Tokens que você **não precisou pagar** graças ao Cache de respostas, Reaproveitamento no Research Lab, Decisões locais JEV e Contexto cirúrgico.' },
                { icon: '⚡', title: 'Eficiência do Cérebro', desc: 'Percentual do volume total evitado: **Economizado ÷ (Consumido + Economizado)**. Quanto maior, menos você gasta para entregar o mesmo resultado.' }
            ]
        },
        chart: {
            title: isEn ? 'Consumption vs. Savings Chart' : 'Como ler o gráfico Consumo vs. Economia',
            subtitle: isEn ? 'Compare what you paid against what the Brain avoided day by day.' : 'Compare o que foi pago com o que o Cérebro evitou gastar no seu fuso horário local.',
            body: isEn ? [
                { icon: '🔵', title: 'Blue · Consumed', desc: 'Tokens actually sent to and generated by your configured AI providers.' },
                { icon: '🟢', title: 'Green · Saved', desc: 'Tokens avoided via Response Cache, Research Lab Reuse, JEV local rules, and Surgical Context.' },
                { icon: '📊', title: 'Adaptive view (1–2 days)', desc: 'Displays a full-width proportional bar so you immediately see the split between paid and avoided tokens.' },
                { icon: '📈', title: 'Daily timeline (3+ days)', desc: 'Automatically switches to daily bars with gridlines and Y-axis scale to track trends over time.' }
            ] : [
                { icon: '🔵', title: 'Azul · Consumido', desc: 'Tokens realmente enviados e gerados nas chamadas aos seus provedores de IA.' },
                { icon: '🟢', title: 'Verde · Economizado', desc: 'Tokens evitados por Cache, Reaproveitamento no Research Lab, Decisões JEV e Contexto cirúrgico.' },
                { icon: '📊', title: 'Visualização adaptativa (1–2 dias)', desc: 'Exibe uma barra proporcional de largura total para mostrar imediatamente a relação entre gasto e economia.' },
                { icon: '📈', title: 'Série diária (3+ dias)', desc: 'Evolui automaticamente para o gráfico de barras por dia com escala no eixo Y e grade horizontal.' }
            ]
        },
        strategies: {
            title: isEn ? 'How Each Savings Strategy Works' : 'Como funciona cada estratégia de economia',
            subtitle: isEn ? 'Every mechanism that prevents unnecessary LLM calls.' : 'Cada camada que evita chamadas desnecessárias ou reduz o payload enviado à IA.',
            body: isEn ? [
                { icon: '♻️', title: 'Response Cache', tag: '🟢 Measured', tagTone: 'ok', desc: 'Identical prompts within the TTL window are served locally from memory or disk cache at **0 tokens**.' },
                { icon: '🔬', title: 'Research Lab Reuse', tag: '🟢 Measured', tagTone: 'ok', desc: 'Resuming a research skips already-generated `.md` files and counts their exact original tokens as saved.' },
                { icon: '⚡', title: 'JEV Decisions', tag: '🟡 Estimated', tagTone: 'warn', desc: 'Local 0ms rules resolve ambiguities and triage steps without calling an LLM.' },
                { icon: '🎯', title: 'Surgical Context', tag: '🟡 Estimated', tagTone: 'warn', desc: 'Ask the Brain and Quickstart send only relevant snippets or the target contract instead of full files.' },
                { icon: '🛟', title: 'Auto-recovered failures', tag: 'ℹ️ Indicator', tagTone: 'info', desc: 'Counts automatic `max_tokens` adjustments and JSON repairs — shown separately without dollar values so savings are never inflated.' }
            ] : [
                { icon: '♻️', title: 'Cache de respostas', tag: '🟢 Medido', tagTone: 'ok', desc: 'Chamadas idênticas dentro do prazo (TTL) são respondidas localmente da memória ou do disco com **0 tokens**.' },
                { icon: '🔬', title: 'Reaproveitamento no Research Lab', tag: '🟢 Medido', tagTone: 'ok', desc: 'Ao retomar uma pesquisa, arquivos `.md` já prontos não são gerados de novo e seus tokens originais entram como economia exata.' },
                { icon: '⚡', title: 'Decisões JEV', tag: '🟡 Estimado', tagTone: 'warn', desc: 'Regras locais em 0ms resolvem ambiguidades e triagens sem precisar chamar um LLM.' },
                { icon: '🎯', title: 'Contexto cirúrgico', tag: '🟡 Estimado', tagTone: 'warn', desc: 'O Pergunte ao Cérebro e o Quickstart enviam apenas trechos relevantes ou o contrato-alvo, em vez de arquivos inteiros.' },
                { icon: '🛟', title: 'Falhas recuperadas', tag: 'ℹ️ Indicador', tagTone: 'info', desc: 'Conta auto-ajustes de `max_tokens` e reparos de JSON resolvidos sozinhos — exibido sem valor em dinheiro para nunca inflar a economia.' }
            ]
        },
        quota: {
            title: isEn ? 'Quota Health, Budget & Disk Cache' : 'Saúde da Cota, Orçamento e Cache em Disco',
            subtitle: isEn ? 'Understand your live 1-minute provider headroom and local cache controls.' : 'Entenda sua folga de cota por minuto, alertas de gasto e o funcionamento do cache local.',
            body: isEn ? [
                {
                    icon: '🚦',
                    title: 'Available Tokens & Requests / min (TPM · RPM)',
                    tag: 'Resets every 60s',
                    tagTone: 'ok',
                    desc: 'Shows how much capacity is still **FREE** in your current 1-minute window — **not** how much you spent. Works with any standard API key.',
                    note: '🟢 **Healthy** (≥ 45% free) · 🟡 **Moderate** (20%–44%) · 🔴 **Near limit** (< 20%, auto-waits if exceeded)'
                },
                {
                    icon: '💳',
                    title: 'OpenRouter Key Balance',
                    tag: 'OpenRouter only',
                    tagTone: 'info',
                    desc: 'Shown automatically as a bonus only when **OpenRouter** is your active provider.'
                },
                {
                    icon: '🎯',
                    title: 'Monthly Budget Alert',
                    tag: 'Optional',
                    tagTone: 'warn',
                    desc: 'Set a monthly USD cap in **Prices & Budget**. A visual warning banner appears automatically once you reach **80%** of your cap.'
                },
                {
                    icon: '💾',
                    title: 'Persistent Disk Cache',
                    desc: 'Keeps cached AI responses across server restarts inside `.brain-telemetry/cache/` (ignored by Git).'
                },
                {
                    icon: '🗑️',
                    title: 'Clear Cache Button',
                    tag: 'Safe action',
                    tagTone: 'ok',
                    desc: 'Clears only temporary cached AI responses (RAM + `.brain-telemetry/cache/`) so repeated prompts fetch fresh answers.',
                    note: '🛡️ **Never deletes** your project or Research Lab `.md` files, your AI Economy history, or your API keys.'
                }
            ] : [
                {
                    icon: '🚦',
                    title: 'Tokens e Requisições disponíveis / min (TPM · RPM)',
                    tag: 'Renova a cada 60s',
                    tagTone: 'ok',
                    desc: 'Mostra quanto ainda está **LIVRE** na sua janela atual de 1 minuto — **não é** o quanto você gastou. Funciona com qualquer API Key comum, sem chave administrativa.',
                    note: '🟢 **Folga saudável** (≥ 45% livre) · 🟡 **Atenção** (20%–44%) · 🔴 **Perto do limite** (< 20%, aguarda automaticamente se estourar)'
                },
                {
                    icon: '💳',
                    title: 'Saldo OpenRouter',
                    tag: 'Apenas OpenRouter',
                    tagTone: 'info',
                    desc: 'Exibido automaticamente como bônus somente quando o provedor ativo for o **OpenRouter**.'
                },
                {
                    icon: '🎯',
                    title: 'Orçamento Mensal',
                    tag: 'Opcional',
                    tagTone: 'warn',
                    desc: 'Defina um teto mensal em USD no botão **Preços & Orçamento**. Um aviso visual aparece automaticamente ao atingir **80%** do teto.'
                },
                {
                    icon: '💾',
                    title: 'Cache em Disco',
                    desc: 'Mantém respostas cacheadas mesmo após reiniciar o servidor na pasta `.brain-telemetry/cache/` (já ignorada pelo Git).'
                },
                {
                    icon: '🗑️',
                    title: 'Botão Limpar Cache',
                    tag: 'Ação segura',
                    tagTone: 'ok',
                    desc: 'Apaga apenas as respostas temporárias em cache (RAM + `.brain-telemetry/cache/`) para forçar a IA a gerar respostas novas em prompts repetidos.',
                    note: '🛡️ **Nunca apaga** seus arquivos `.md` de projetos ou do Research Lab, nem o histórico de economia ou suas chaves de API.'
                }
            ]
        },
        models: {
            title: isEn ? 'Comparing Providers & Models' : 'Como comparar Provedores e Modelos',
            subtitle: isEn ? 'Spot which model drives cost, cache hits, or rate-limit errors.' : 'Identifique rapidamente qual modelo gera mais custo, acertos de cache ou erros de cota.',
            body: isEn ? [
                { icon: '📥', title: 'Input & Output Tokens', desc: 'Split into separate columns so you see whether cost comes from long prompts (**Input**) or long generated answers (**Output**).' },
                { icon: '♻️', title: 'Cache Column', tag: '0 tokens', tagTone: 'ok', desc: 'Number of requests answered locally from cache at zero API cost.' },
                { icon: '⚠️', title: 'Errors Column', desc: 'High error counts usually mean a tight free-tier rate limit or a smaller model struggling with structured output — try switching to a recommended model.' },
                { icon: '💵', title: 'Estimated Cost', desc: 'Estimated spend in USD or BRL calculated from `config/ai-pricing.json`.' }
            ] : [
                { icon: '📥', title: 'Tokens de Entrada e Saída', desc: 'Separados em duas colunas para você ver se o consumo vem de prompts grandes (**Entrada**) ou respostas longas (**Saída**).' },
                { icon: '♻️', title: 'Coluna Cache', tag: '0 tokens', tagTone: 'ok', desc: 'Quantidade de chamadas atendidas localmente sem gastar nenhum token da API.' },
                { icon: '⚠️', title: 'Coluna Erros', desc: 'Muitos erros em um modelo costumam indicar limite apertado do plano gratuito ou modelo pequeno com dificuldade estrutural — sinal de que vale testar outro modelo.' },
                { icon: '💵', title: 'Custo Estimado', desc: 'Estimativa em USD ou BRL baseada na tabela editável `config/ai-pricing.json`.' }
            ]
        },
        recent: {
            title: isEn ? 'Reading the Recent Activity Feed' : 'Como ler a Atividade Recente',
            subtitle: isEn ? 'Live chronological log of every AI call, saving, and auto-recovery.' : 'Linha do tempo das últimas chamadas, economias e recuperações automáticas no seu horário local.',
            body: isEn ? [
                { icon: '🔥', title: 'Consumed call', desc: 'Tokens spent and estimated cost for a live request sent to your AI provider.' },
                { icon: '♻️', title: 'Savings event (♻️ / 🔬 / ⚡ / 🎯)', tag: 'Saved', tagTone: 'ok', desc: 'Tokens avoided by Response Cache, Research Lab Reuse, JEV local decisions, or Surgical Context.' },
                { icon: '🛟', title: 'Auto-resolved', tag: 'Self-healing', tagTone: 'info', desc: 'Automatic recovery (such as `max_tokens` downscaling or JSON repair) that kept your task running without interruption.' },
                { icon: '⚠️', title: 'Error', desc: 'Failure translated into plain language by the JEV error engine (hover the row to inspect the technical code).' }
            ] : [
                { icon: '🔥', title: 'Chamada consumida', desc: 'Tokens gastos e custo estimado de uma requisição real enviada ao seu provedor de IA.' },
                { icon: '♻️', title: 'Evento de economia (♻️ / 🔬 / ⚡ / 🎯)', tag: 'Economizado', tagTone: 'ok', desc: 'Tokens evitados por Cache, Reaproveitamento, Decisões JEV ou Contexto cirúrgico.' },
                { icon: '🛟', title: 'Resolvido automaticamente', tag: 'Auto-cura', tagTone: 'info', desc: 'Ajuste automático (ex.: redução de `max_tokens` ou reparo de JSON) que evitou interromper sua tarefa.' },
                { icon: '⚠️', title: 'Erro', desc: 'Falha traduzida para linguagem clara pelo motor JEV (passe o mouse sobre a linha para ver o código técnico).' }
            ]
        }
    };

    const g = guides[sectionId] || guides.kpis;
    showUsageHelpDialog(g.title, g.body, g.subtitle || '');
}

function buildDailySvgChart(byDay, summary, isEn) {
    if (!Array.isArray(byDay) || byDay.length === 0) {
        return `<div style="text-align:center; padding:24px 0; color:#64748b; font-size:12.5px;">${isEn ? 'No daily data yet in this period.' : 'Ainda não há movimentação diária neste período.'}</div>`;
    }

    const brlRate = summary?.pricing?.brlRate || 5.5;
    const t = summary?.totals || {};

    // Visualização adaptativa: com 1 ou 2 dias de dados, usa Barra Proporcional 100% (zero espaço vazio!)
    if (byDay.length <= 2) {
        const cons = Number(t.consumedTokens || 0);
        const save = Number(t.savedTokens || 0);
        const total = Math.max(1, cons + save);
        const consPct = Math.round((cons / total) * 100);
        const savePct = 100 - consPct;
        const daysLabel = byDay.map(d => d.date).join(' · ');

        return `
            <div class="usage-comp-wrap">
                <div class="usage-comp-bar" role="img" aria-label="${isEn ? 'Proportional comparison of consumed vs saved tokens' : 'Comparativo proporcional entre tokens consumidos e economizados'}">
                    ${cons > 0 ? `<div class="usage-comp-seg-consumed" style="width:${Math.max(cons > 0 ? 6 : 0, consPct)}%;" title="${isEn ? 'Consumed' : 'Consumido'}: ${formatCompactTokens(cons)} tokens (${consPct}%)">${consPct >= 14 ? `${consPct}%` : ''}</div>` : ''}
                    ${save > 0 ? `<div class="usage-comp-seg-saved" style="width:${Math.max(save > 0 ? 6 : 0, savePct)}%;" title="${isEn ? 'Saved' : 'Economizado'}: ${formatCompactTokens(save)} tokens (${savePct}%)">${savePct >= 14 ? `${savePct}%` : ''}</div>` : ''}
                </div>
                <div class="usage-comp-legend">
                    <div class="usage-comp-pill">
                        <span><span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:#38bdf8;margin-right:7px;"></span><strong>${isEn ? 'Consumed' : 'Consumido'}</strong> (${consPct}%)</span>
                        <span><strong>${formatCompactTokens(cons)}</strong> tok · ~${formatUsageMoney(t.consumedCostUsd, brlRate)}</span>
                    </div>
                    <div class="usage-comp-pill" style="border-color:rgba(16,185,129,0.32); background:rgba(6,78,59,0.22);">
                        <span><span style="display:inline-block;width:10px;height:10px;border-radius:3px;background:#10b981;margin-right:7px;"></span><strong>${isEn ? 'Saved' : 'Economizado'}</strong> (${savePct}%)</span>
                        <span style="color:#6ee7b7;"><strong>${formatCompactTokens(save)}</strong> tok · ~${formatUsageMoney(t.savedCostUsd, brlRate)}</span>
                    </div>
                </div>
                <div style="font-size:11.5px; color:#64748b; display:flex; justify-content:space-between; flex-wrap:wrap; gap:6px;">
                    <span>📅 ${escapeHtml(daysLabel)}</span>
                    <span>${isEn ? 'Daily timeline bars unlock automatically from 3+ days of usage.' : 'O gráfico de barras por dia aparece automaticamente a partir de 3 dias de uso.'}</span>
                </div>
            </div>
        `;
    }

    // 3+ dias: gráfico diário com grade horizontal e escala Y
    const recentDays = byDay.slice(-14);
    const maxVal = Math.max(100, ...recentDays.map(d => Math.max(d.consumedTokens || 0, d.savedTokens || 0)));
    const w = 760;
    const h = 175;
    const padL = 46;
    const padR = 14;
    const padB = 26;
    const padT = 14;
    const plotH = h - padB - padT;
    const slotW = (w - padL - padR) / recentDays.length;
    const barW = Math.max(8, Math.min(22, slotW * 0.36));

    const gridLines = [0, 0.5, 1].map(frac => {
        const y = padT + plotH * (1 - frac);
        const valLabel = formatCompactTokens(Math.round(maxVal * frac));
        return `
            <line x1="${padL}" y1="${y.toFixed(1)}" x2="${w - padR}" y2="${y.toFixed(1)}" stroke="rgba(148,163,184,${frac === 0 ? '0.28' : '0.12'})" stroke-width="1" ${frac > 0 ? 'stroke-dasharray="3 3"' : ''} />
            <text x="${padL - 6}" y="${(y + 3).toFixed(1)}" text-anchor="end" fill="#64748b" font-size="9.5">${valLabel}</text>
        `;
    }).join('');

    const bars = recentDays.map((d, i) => {
        const cx = padL + i * slotW + slotW / 2;
        const hCons = Math.round(((d.consumedTokens || 0) / maxVal) * plotH);
        const hSave = Math.round(((d.savedTokens || 0) / maxVal) * plotH);
        const yCons = padT + (plotH - hCons);
        const ySave = padT + (plotH - hSave);
        const label = (d.date || '').slice(5);
        const tipCons = `${d.date}: ${formatCompactTokens(d.consumedTokens)} ${isEn ? 'consumed' : 'consumidos'} (~${formatUsageMoney(d.costUsd, brlRate)})`;
        const tipSave = `${d.date}: ${formatCompactTokens(d.savedTokens)} ${isEn ? 'saved' : 'economizados'} (~${formatUsageMoney(d.savedCostUsd, brlRate)})`;
        return `
            <g>
                <rect x="${(cx - barW - 1.5).toFixed(1)}" y="${yCons}" width="${barW.toFixed(1)}" height="${Math.max(2, hCons)}" rx="3" fill="#38bdf8" opacity="0.9">
                    <title>${escapeHtml(tipCons)}</title>
                </rect>
                <rect x="${(cx + 1.5).toFixed(1)}" y="${ySave}" width="${barW.toFixed(1)}" height="${Math.max(2, hSave)}" rx="3" fill="#10b981" opacity="0.92">
                    <title>${escapeHtml(tipSave)}</title>
                </rect>
                <text x="${cx.toFixed(1)}" y="${h - 7}" text-anchor="middle" fill="#94a3b8" font-size="10">${escapeHtml(label)}</text>
            </g>
        `;
    }).join('');

    return `
        <svg viewBox="0 0 ${w} ${h}" style="width:100%; height:175px; display:block;" role="img" aria-label="${isEn ? 'Daily token consumption vs savings' : 'Consumo vs economia diária de tokens'}">
            ${gridLines}
            ${bars}
        </svg>
        <div style="display:flex; gap:16px; justify-content:flex-end; font-size:11.5px; color:#94a3b8; margin-top:4px;">
            <span><span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:#38bdf8;margin-right:5px;"></span>${isEn ? 'Consumed' : 'Consumido'}</span>
            <span><span style="display:inline-block;width:10px;height:10px;border-radius:2px;background:#10b981;margin-right:5px;"></span>${isEn ? 'Saved (JEV / Cache / Reuse)' : 'Economizado (JEV / Cache / Reaproveitamento)'}</span>
        </div>
    `;
}

function buildEfficiencyDonutSvg(pct) {
    const clamped = Math.max(0, Math.min(100, Number(pct) || 0));
    const r = 20;
    const c = 2 * Math.PI * r;
    const dash = (clamped / 100) * c;
    return `
        <svg width="52" height="52" viewBox="0 0 52 52" style="flex-shrink:0;">
            <circle cx="26" cy="26" r="${r}" fill="none" stroke="rgba(148,163,184,0.18)" stroke-width="6" />
            <circle cx="26" cy="26" r="${r}" fill="none" stroke="#10b981" stroke-width="6"
                stroke-dasharray="${dash.toFixed(1)} ${c.toFixed(1)}" stroke-linecap="round"
                transform="rotate(-90 26 26)" />
            <text x="26" y="30" text-anchor="middle" fill="#f8fafc" font-size="11.5" font-weight="800">${clamped}%</text>
        </svg>
    `;
}

let usageQuotaTimerId = null;

function stopUsageQuotaCountdown() {
    if (usageQuotaTimerId) {
        clearInterval(usageQuotaTimerId);
        usageQuotaTimerId = null;
    }
}

function parseRateLimitResetMs(resetTime, baseTimestamp) {
    if (!resetTime) return 60000;
    const raw = String(resetTime).trim();
    if (!raw) return 60000;

    // ISO timestamp (e.g. Anthropic: "2026-12-16T02:36:00Z")
    if (raw.includes('T') || raw.includes('-')) {
        const parsed = Date.parse(raw);
        if (!isNaN(parsed)) {
            const ref = Number(baseTimestamp) || Date.now();
            const diff = parsed - ref;
            if (diff > 0) return Math.max(1000, Math.min(120000, diff));
        }
    }

    // Go-style duration (e.g. Groq/OpenAI: "35.4s", "1m2.5s", "450ms")
    let totalMs = 0;
    const minMatch = raw.match(/(\d+(?:\.\d+)?)m(?!s)/i);
    const secMatch = raw.match(/(\d+(?:\.\d+)?)s/i);
    const msMatch = raw.match(/(\d+(?:\.\d+)?)ms/i);
    if (minMatch) totalMs += parseFloat(minMatch[1]) * 60000;
    if (secMatch) totalMs += parseFloat(secMatch[1]) * 1000;
    if (msMatch) totalMs += parseFloat(msMatch[1]);
    if (totalMs > 0) return Math.max(1000, Math.min(120000, Math.round(totalMs)));

    // Plain numeric seconds
    const num = Number(raw);
    if (!isNaN(num) && num > 0) return Math.max(1000, Math.min(120000, Math.round(num * 1000)));

    return 60000;
}

function buildUsageQuotaLiveState(rl, activeProvName, isEn) {
    if (!rl || (rl.tokensRemaining === undefined && rl.requestsRemaining === undefined)) {
        return {
            html: `<div style="font-size:12px; color:#94a3b8;">${isEn ? 'No rate-limit reading yet in this session — make any AI call to see live headroom.' : 'Nenhuma leitura de cota ainda nesta sessão — faça uma chamada à IA para ver a folga em tempo real.'}</div>`,
            needsCountdown: false
        };
    }

    const numLocale = isEn ? 'en-US' : 'pt-BR';
    const fmtNum = (n) => Number(n || 0).toLocaleString(numLocale);

    const resetWindowMs = parseRateLimitResetMs(rl.resetTime, rl.timestamp);
    const elapsedMs = rl.timestamp ? Math.max(0, Date.now() - Number(rl.timestamp)) : 0;
    const remainingMs = rl.timestamp ? Math.max(0, resetWindowMs - elapsedMs) : 0;
    const isRenewed = !!rl.timestamp && remainingMs === 0;

    const effTokRem = isRenewed && rl.tokensLimit ? rl.tokensLimit : rl.tokensRemaining;
    const effReqRem = isRenewed && rl.requestsLimit ? rl.requestsLimit : rl.requestsRemaining;

    const tokPct = rl.tokensLimit ? Math.max(0, Math.min(100, Math.round((effTokRem / rl.tokensLimit) * 100))) : null;
    const reqPct = rl.requestsLimit ? Math.max(0, Math.min(100, Math.round((effReqRem / rl.requestsLimit) * 100))) : null;
    const pcts = [tokPct, reqPct].filter(v => v !== null);
    const minPct = pcts.length ? Math.min(...pcts) : null;

    const readAtStr = rl.timestamp
        ? new Date(rl.timestamp).toLocaleTimeString(numLocale, { hour: '2-digit', minute: '2-digit', hour12: false })
        : '';

    let statusClass = 'ok';
    let statusText = isEn ? 'Healthy' : 'Folga saudável';
    if (isRenewed) {
        statusClass = 'ok';
        statusText = isEn ? 'Quota refreshed (100%)' : 'Cota renovada (100%)';
    } else if (minPct !== null && minPct < 20) {
        statusClass = 'danger';
        statusText = isEn ? `Near limit (${minPct}%)` : `Perto do limite (${minPct}%)`;
    } else if (minPct !== null && minPct < 45) {
        statusClass = 'warn';
        statusText = isEn ? `Moderate (${minPct}%)` : `Atenção (${minPct}%)`;
    } else if (minPct !== null) {
        statusClass = 'ok';
        statusText = isEn ? `Healthy (${minPct}%)` : `Folga saudável (${minPct}%)`;
    }

    const barClass = (pct) => (pct < 20 ? 'danger' : (pct < 45 ? 'warn' : ''));
    const tokMeterHtml = rl.tokensLimit ? `
        <div class="usage-quota-meter" title="${escapeHtml(isEn ? 'TPM (Tokens Per Minute): how many tokens are still free in the current 1-minute window' : 'TPM (Tokens por Minuto): quantos tokens ainda estão livres na janela atual de 1 minuto')}">
            <div class="usage-quota-meter-top">
                <span class="usage-quota-label">${isEn ? 'Tokens available / min' : 'Tokens disponíveis / min'}</span>
                <span class="usage-quota-val"><strong>${fmtNum(effTokRem)}</strong> ${isEn ? 'free of' : 'livres de'} ${fmtNum(rl.tokensLimit)} <span class="usage-quota-pct">(${tokPct}%)</span></span>
            </div>
            <div class="usage-bar-track usage-quota-track"><div class="usage-bar-fill ${barClass(tokPct)}" style="width:${tokPct}%"></div></div>
        </div>
    ` : '';

    const reqMeterHtml = rl.requestsLimit ? `
        <div class="usage-quota-meter" title="${escapeHtml(isEn ? 'RPM (Requests Per Minute): how many API calls are still free in the current 1-minute window' : 'RPM (Requisições por Minuto): quantas chamadas à API ainda estão livres na janela atual de 1 minuto')}">
            <div class="usage-quota-meter-top">
                <span class="usage-quota-label">${isEn ? 'Requests available / min' : 'Requisições disponíveis / min'}</span>
                <span class="usage-quota-val"><strong>${fmtNum(effReqRem)}</strong> ${isEn ? 'free of' : 'livres de'} ${fmtNum(rl.requestsLimit)} <span class="usage-quota-pct">(${reqPct}%)</span></span>
            </div>
            <div class="usage-bar-track usage-quota-track"><div class="usage-bar-fill ${barClass(reqPct)}" style="width:${reqPct}%"></div></div>
        </div>
    ` : '';

    const remSec = Math.max(1, Math.ceil(remainingMs / 1000));
    const footText = isRenewed
        ? (isEn
            ? `✅ 1-min window refreshed · last live reading at ${readAtStr}`
            : `✅ Janela de 1 min renovada · última leitura real às ${readAtStr}`)
        : (isEn
            ? `⏱️ Window resets in ~${remSec}s${readAtStr ? ' · read at ' + readAtStr : ''}`
            : `⏱️ Janela renova em ~${remSec}s${readAtStr ? ' · leitura às ' + readAtStr : ''}`);

    return {
        html: `
            <div class="usage-quota-head">
                <strong class="usage-quota-prov">${escapeHtml(activeProvName)}</strong>
                <span class="usage-quota-pill ${statusClass}">● ${escapeHtml(statusText)}</span>
            </div>
            ${tokMeterHtml}
            ${reqMeterHtml}
            <div class="usage-quota-foot">${escapeHtml(footText)}</div>
        `,
        needsCountdown: !isRenewed && !!rl.timestamp && remainingMs > 0
    };
}

function startUsageQuotaCountdown(rl, activeProvName) {
    stopUsageQuotaCountdown();
    if (!rl || !rl.timestamp) return;

    usageQuotaTimerId = setInterval(() => {
        const box = document.getElementById('usageQuotaLiveBox');
        if (!box || currentView !== 'ai-usage') {
            stopUsageQuotaCountdown();
            return;
        }
        const isEn = getActiveCockpitLang() === 'en';
        const state = buildUsageQuotaLiveState(rl, activeProvName, isEn);
        box.innerHTML = state.html;
        if (!state.needsCountdown) {
            stopUsageQuotaCountdown();
        }
    }, 1000);
}

function renderUsageDashboard(summary, balance) {
    const container = document.getElementById('usageDashboardContainer');
    if (!container || !summary) return;

    const isEn = getActiveCockpitLang() === 'en';
    const t = summary.totals || {};
    const brlRate = summary.pricing?.brlRate || 5.5;
    const consoles = summary.pricing?.providerConsoles || {};
    const budget = summary.budget || {};
    const ideMcp = summary.ideMcp || { connected: false, totalCalls: 0, deliveredTokens: 0, savedTokens: 0, savedCostUsd: 0, clients: [], tools: [] };
    const ideAcp = summary.ideAcp || { connected: false, totalEvents: 0, totalTokens: 0, totalCostUsd: 0, projects: [], agents: [] };
    const isEmpty = (t.totalCalls || 0) === 0 && (t.savedTokens || 0) === 0 && (t.recoveryCount || 0) === 0 && (ideMcp.totalCalls || 0) === 0 && (ideAcp.totalEvents || 0) === 0;

    const periodOptions = [
        { v: 'today', l: isEn ? 'Today' : 'Hoje' },
        { v: '7d', l: isEn ? 'Last 7 days' : 'Últimos 7 dias' },
        { v: '30d', l: isEn ? 'Last 30 days' : 'Últimos 30 dias' },
        { v: '90d', l: isEn ? 'Last 90 days' : 'Últimos 90 dias' },
        { v: 'all', l: isEn ? 'All time' : 'Todo o histórico' }
    ];

    const projOpts = (summary.filters?.availableProjects || [])
        .map(p => `<option value="${escapeHtml(p)}" ${usageUiState.project === p ? 'selected' : ''}>${escapeHtml(p)}</option>`)
        .join('');
    const provOpts = (summary.filters?.availableProviders || [])
        .map(p => `<option value="${escapeHtml(p)}" ${usageUiState.provider === p ? 'selected' : ''}>${escapeHtml(p.toUpperCase())}</option>`)
        .join('');

    const isAllProjectsScope = !usageUiState.project || usageUiState.project === 'all';
    const hasAnyIdeActivity = Boolean(ideMcp.connected || ideAcp.connected);
    const ideProjectsList = Array.from(new Set([
        ...(Array.isArray(ideMcp.projects) ? ideMcp.projects : []),
        ...(Array.isArray(ideAcp.projects) ? ideAcp.projects : [])
    ])).sort();
    const toolbarIdeBtnLabel = hasAnyIdeActivity
        ? (isAllProjectsScope
            ? (isEn
                ? `IDEs (${ideProjectsList.length || 1} ${ideProjectsList.length === 1 ? 'project' : 'projects'})`
                : `IDEs (${ideProjectsList.length || 1} ${ideProjectsList.length === 1 ? 'projeto' : 'projetos'})`)
            : (isEn ? 'IDE Connected' : 'IDE Conectada'))
        : (isEn ? 'Connect IDE (MCP)' : 'Conectar IDE (MCP)');

    const headerHtml = `
        <div class="usage-header">
            <div>
                <h1 class="usage-title"><span>💚</span> ${isEn ? 'AI Economy & Consumption' : 'Economia & Consumo de IA'}</h1>
                <p class="usage-subtitle">${isEn
                    ? '100% local BYOK telemetry · zero prompts stored · works with any standard API key'
                    : 'Telemetria BYOK 100% local · zero prompts gravados · funciona com qualquer chave de API comum'}</p>
            </div>
            <div class="usage-toolbar">
                <select class="usage-select" onchange="setUsageFilter('period', this.value)" aria-label="Period">
                    ${periodOptions.map(o => `<option value="${o.v}" ${usageUiState.period === o.v ? 'selected' : ''}>${o.l}</option>`).join('')}
                </select>
                <select class="usage-select" onchange="setUsageFilter('project', this.value)" aria-label="Project">
                    <option value="all">${isEn ? 'Project: All' : 'Projeto: Todos'}</option>
                    ${projOpts}
                </select>
                <select class="usage-select" onchange="setUsageFilter('provider', this.value)" aria-label="Provider">
                    <option value="all">${isEn ? 'Provider: All' : 'Provedor: Todos'}</option>
                    ${provOpts}
                </select>
                ${(usageUiState.period !== '30d' || usageUiState.project !== 'all' || usageUiState.provider !== 'all')
                    ? `<button type="button" class="usage-btn usage-clear-filter-btn" onclick="resetUsageFilters()" title="${isEn ? 'Reset period, project and provider filters' : 'Voltar para Últimos 30 dias · Todos'}">✕ ${isEn ? 'Clear filters' : 'Limpar filtros'}</button>`
                    : ''}
                <button type="button" class="usage-btn ide-connect-btn ${hasAnyIdeActivity ? 'connected' : ''}" onclick="openIdeMcpConnectModal()" title="${isEn ? 'Connect VS Code (Copilot), Visual Studio Pro, Claude, Antigravity, Cursor or Windsurf via local MCP / ACP' : 'Conectar VS Code (Copilot), Visual Studio Pro, Claude, Antigravity, Cursor ou Windsurf via MCP / ACP local'}">
                    ${hasAnyIdeActivity ? '🟢' : '🔌'} ${toolbarIdeBtnLabel}
                </button>
                <button type="button" class="usage-btn accent" onclick="toggleUsageCurrency()" title="${isEn ? 'Switch display currency (manual rate)' : 'Alternar moeda de exibição (taxa manual)'}">
                    💱 ${usageUiState.currency}
                </button>
                <button type="button" class="usage-btn" onclick="openUsagePricingModal()">⚙️ ${isEn ? 'Prices & Budget' : 'Preços & Orçamento'}</button>
                <button type="button" class="usage-btn" onclick="openUsageMethodologyModal()">ⓘ ${isEn ? 'How we calculate' : 'Como calculamos'}</button>
                <button type="button" class="usage-btn" onclick="exportUsageCsvNow()">⬇ CSV</button>
            </div>
        </div>
    `;

    const ideMcpIconSvg = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="16 18 22 12 16 6"></polyline><polyline points="8 6 2 12 8 18"></polyline><line x1="14" y1="4" x2="10" y2="20"></line></svg>`;
    const ideMcpBtnIconSvg = `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"></path><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"></path></svg>`;

    const formatCompactProjectList = (list, maxVisible = 2) => {
        const arr = Array.isArray(list) ? list.filter(Boolean) : [];
        if (arr.length === 0) return '';
        if (arr.length <= maxVisible) return arr.join(', ');
        const rest = arr.length - maxVisible;
        return `${arr.slice(0, maxVisible).join(', ')} +${rest} ${isEn ? (rest === 1 ? 'project' : 'projects') : (rest === 1 ? 'projeto' : 'projetos')}`;
    };
    const ideProjectsSummaryText = formatCompactProjectList(ideProjectsList, 2);
    const ideProjectsFullTitle = ideProjectsList.join(', ');

    const ideMcpBannerHtml = hasAnyIdeActivity ? `
        <div class="ide-mcp-banner connected">
            <div class="ide-mcp-banner-left">
                <div class="ide-mcp-banner-icon" aria-hidden="true">${ideMcpIconSvg}</div>
                <div>
                    <div class="ide-mcp-banner-title">
                        <span>${isAllProjectsScope
                            ? (isEn
                                ? `IDE Activity (${ideMcp.connected && ideAcp.connected ? 'MCP + ACP' : (ideAcp.connected ? 'ACP' : 'MCP')}) · ${ideProjectsList.length || 1} ${ideProjectsList.length === 1 ? 'connected project' : 'connected projects'}`
                                : `Atividade na IDE (${ideMcp.connected && ideAcp.connected ? 'MCP + ACP' : (ideAcp.connected ? 'ACP' : 'MCP')}) · ${ideProjectsList.length || 1} ${ideProjectsList.length === 1 ? 'projeto conectado' : 'projetos conectados'}`)
                            : (isEn
                                ? `Connected IDE Activity (${ideMcp.connected && ideAcp.connected ? 'MCP + ACP' : (ideAcp.connected ? 'ACP' : 'MCP')}) · ${escapeHtml(usageUiState.project)}`
                                : `Atividade na IDE Conectada (${ideMcp.connected && ideAcp.connected ? 'MCP + ACP' : (ideAcp.connected ? 'ACP' : 'MCP')}) · ${escapeHtml(usageUiState.project)}`)}</span>
                        ${ideMcp.connected ? `<span class="usage-badge measured">🟢 ${ideMcp.totalCalls} ${isEn ? (ideMcp.totalCalls === 1 ? 'query' : 'queries') : (ideMcp.totalCalls === 1 ? 'consulta' : 'consultas')}</span>` : ''}
                        ${ideMcp.connected ? `<span class="usage-badge estimated">🟡 +${formatCompactTokens(ideMcp.savedTokens)} ${isEn ? 'tokens saved' : 'tokens economizados'}</span>` : ''}
                        ${ideAcp.connected ? `<span class="usage-badge measured">⚡ ${formatCompactTokens(ideAcp.totalTokens)} ${isEn ? 'ACP tokens' : 'tokens ACP'}</span>` : ''}
                    </div>
                    <p class="ide-mcp-banner-desc">
                        ${isAllProjectsScope
                            ? (isEn
                                ? `Showing activity only from projects that already queried the Brain via MCP${ideProjectsSummaryText ? ` (<strong title="${escapeHtml(ideProjectsFullTitle)}">${escapeHtml(ideProjectsSummaryText)}</strong>)` : ''}, delivering <strong>${formatCompactTokens(ideMcp.deliveredTokens)}</strong> tokens of surgical context. Filter by a specific project above to check its individual status.`
                                : `Exibindo atividade apenas dos projetos que já consultaram o Cérebro via MCP${ideProjectsSummaryText ? ` (<strong title="${escapeHtml(ideProjectsFullTitle)}">${escapeHtml(ideProjectsSummaryText)}</strong>)` : ''}, entregando <strong>${formatCompactTokens(ideMcp.deliveredTokens)}</strong> tokens de contexto cirúrgico. Selecione um projeto específico no filtro acima para ver o status individual.`)
                            : (isEn
                                ? `Your coding IDE queried the AI Second Brain automatically for <strong>${escapeHtml(usageUiState.project)}</strong>, receiving <strong>${formatCompactTokens(ideMcp.deliveredTokens)}</strong> tokens of surgical context instead of scanning the whole repository.`
                                : `Sua IDE consultou o AI Second Brain durante a codificação em <strong>${escapeHtml(usageUiState.project)}</strong>, recebendo <strong>${formatCompactTokens(ideMcp.deliveredTokens)}</strong> tokens de contexto cirúrgico em vez de varrer todo o repositório.`)}
                    </p>
                    <div class="ide-mcp-clients-row">
                        ${(ideMcp.clients || []).map(c => {
                            const cProjs = Array.isArray(c.projects) ? c.projects.filter(Boolean) : [];
                            const cProjBadge = isAllProjectsScope && cProjs.length
                                ? (cProjs.length <= 2
                                    ? cProjs.join(', ')
                                    : `${cProjs.length} ${isEn ? 'projects' : 'projetos'}`)
                                : '';
                            return `
                                <span class="ide-mcp-client-chip" ${cProjs.length ? `title="${escapeHtml((isEn ? 'Projects: ' : 'Projetos: ') + cProjs.join(', '))}"` : ''}>
                                    <span class="ide-mcp-dot"></span>
                                    <strong>${escapeHtml(c.name)}</strong>
                                    ${cProjBadge ? `<span style="color:#94a3b8;">· ${escapeHtml(cProjBadge)}</span>` : ''}
                                    <span>· ${c.calls}x · +${formatCompactTokens(c.savedTokens)} tok</span>
                                </span>
                            `;
                        }).join('')}
                        ${(ideAcp.agents || []).map(a => {
                            const aProjs = Array.isArray(a.projects) ? a.projects.filter(Boolean) : [];
                            const aProjBadge = isAllProjectsScope && aProjs.length
                                ? (aProjs.length <= 2 ? aProjs.join(', ') : `${aProjs.length} ${isEn ? 'projects' : 'projetos'}`)
                                : '';
                            return `
                                <span class="ide-mcp-client-chip" style="border-color:rgba(129,140,248,0.4);" ${aProjs.length ? `title="${escapeHtml((isEn ? 'ACP Projects: ' : 'Projetos ACP: ') + aProjs.join(', '))}"` : ''}>
                                    <span class="ide-mcp-dot" style="background:#818cf8;box-shadow:0 0 8px rgba(129,140,248,0.8);"></span>
                                    <strong>${escapeHtml(a.name)}</strong>
                                    ${aProjBadge ? `<span style="color:#94a3b8;">· ${escapeHtml(aProjBadge)}</span>` : ''}
                                    <span>· ${formatCompactTokens(a.tokens)} tok${a.costUsd > 0 ? ` · ~${formatUsageMoney(a.costUsd, brlRate)}` : ''}</span>
                                </span>
                            `;
                        }).join('')}
                    </div>
                    <div class="ide-mcp-note">
                        ℹ️ ${isEn
                            ? 'Transparency note: closed-account IDEs like GitHub Copilot (VS Code / Visual Studio) do not expose raw code-generation tokens; the numbers above measure the context and decisions saved by AI Second Brain.'
                            : 'Nota de transparência: IDEs de conta fechada como GitHub Copilot (VS Code / Visual Studio) não expõem os tokens brutos de geração de código; os números acima medem o contexto e as decisões economizadas pelo AI Second Brain.'}
                    </div>
                </div>
            </div>
            <button type="button" class="usage-btn" onclick="openIdeMcpConnectModal()">⚙️ ${isEn ? 'Manage IDEs' : 'Gerenciar IDEs'}</button>
        </div>
    ` : `
        <div class="ide-mcp-banner">
            <div class="ide-mcp-banner-left">
                <div class="ide-mcp-banner-icon" aria-hidden="true">${ideMcpIconSvg}</div>
                <div>
                    <div class="ide-mcp-banner-title">
                        <span>${!isAllProjectsScope
                            ? (isEn ? `No IDE activity recorded yet for ${escapeHtml(usageUiState.project)}` : `Nenhuma atividade de IDE registrada ainda em ${escapeHtml(usageUiState.project)}`)
                            : (isEn ? 'Coding in VS Code, Visual Studio, Claude, Antigravity or Cursor?' : 'Codificando no VS Code, Visual Studio, Claude, Antigravity ou Cursor?')}</span>
                        <span class="usage-badge info">${isEn ? 'Not connected yet' : 'Ainda não conectado'}</span>
                    </div>
                    <p class="ide-mcp-banner-desc">
                        ${isEn
                            ? 'Today this panel only sees Hub actions (Research Lab, Quickstart, Ask Brain). Connect your IDE via local MCP in 1 click so your AI assistant queries the Second Brain automatically while coding — even with the Cockpit closed.'
                            : 'Hoje este painel enxerga apenas o que roda no Hub (Research Lab, Quickstart, Pergunte ao Cérebro). Conecte sua IDE via MCP local em 1 clique para que sua IA consulte o Cérebro automaticamente ao codar — mesmo com o Cockpit fechado.'}
                    </p>
                </div>
            </div>
            <button type="button" class="ide-mcp-primary-btn" onclick="openIdeMcpConnectModal()">${ideMcpBtnIconSvg} ${isEn ? 'Connect IDE in 1 click' : 'Conectar IDE em 1 clique'}</button>
        </div>
    `;

    const hasActiveFilters = usageUiState.period !== '30d' || usageUiState.project !== 'all' || usageUiState.provider !== 'all';

    if (isEmpty) {
        stopUsageQuotaCountdown();
        container.innerHTML = headerHtml + ideMcpBannerHtml + (hasActiveFilters ? `
            <div class="usage-empty">
                <div style="font-size:36px; margin-bottom:10px;">🔎</div>
                <h3 style="margin:0 0 8px; color:#f8fafc;">${isEn ? 'No activity matches this filter' : 'Nenhum registro encontrado para este filtro'}</h3>
                <p style="margin:0 auto 18px; max-width:520px; line-height:1.55;">
                    ${isEn
                        ? 'There are no AI calls or savings recorded for the selected period, project, or provider.'
                        : 'Não houve chamadas à IA nem economias registradas na combinação atual de período, projeto ou provedor.'}
                </p>
                <button type="button" class="usage-btn accent" onclick="resetUsageFilters()">✕ ${isEn ? 'Clear filters' : 'Limpar filtros'}</button>
            </div>
        ` : `
            <div class="usage-empty">
                <div style="font-size:38px; margin-bottom:10px;">💚⚡</div>
                <h3 style="margin:0 0 8px; color:#f8fafc;">${isEn ? 'No AI usage recorded yet' : 'Nenhum consumo de IA registrado ainda'}</h3>
                <p style="margin:0 auto 18px; max-width:520px; line-height:1.55;">
                    ${isEn
                        ? 'Run a research in the Research Lab, ask the Brain (Ctrl+K), or refine contracts with Quickstart to see exact token usage, estimated cost, and real savings from Cache & JEV.'
                        : 'Rode sua primeira pesquisa no Research Lab, use o Pergunte ao Cérebro (Ctrl+K) ou refine contratos no Quickstart para acompanhar aqui seu consumo exato e a economia gerada por Cache, Reaproveitamento e JEV.'}
                </p>
                <button type="button" class="usage-btn accent" onclick="showDashboard()">🚀 ${isEn ? 'Go to Projects' : 'Ir para Projetos'}</button>
            </div>
        `);
        return;
    }

    const budgetBannerHtml = budget.alertTriggered ? `
        <div class="usage-budget-banner">
            <span>⚠️ ${isEn
                ? `Monthly budget alert: you reached <strong>${budget.pct}%</strong> (${formatUsageMoney(budget.monthCostUsd, brlRate)} of ${formatUsageMoney(budget.monthlyBudgetUsd, brlRate)}).`
                : `Alerta de orçamento mensal: você atingiu <strong>${budget.pct}%</strong> (${formatUsageMoney(budget.monthCostUsd, brlRate)} de ${formatUsageMoney(budget.monthlyBudgetUsd, brlRate)}).`}</span>
            <button type="button" class="usage-btn" onclick="openUsagePricingModal()">${isEn ? 'Adjust budget' : 'Ajustar teto'}</button>
        </div>
    ` : '';

    const deltaHtml = t.costDeltaPct !== null && t.costDeltaPct !== undefined
        ? (t.costDeltaPct <= 0
            ? `<span style="color:#34d399;">▼ ${Math.abs(t.costDeltaPct)}% ${isEn ? 'vs previous period' : 'vs período anterior'}</span>`
            : `<span style="color:#fbbf24;">▲ ${t.costDeltaPct}% ${isEn ? 'vs previous period' : 'vs período anterior'}</span>`)
        : (isEn ? 'Based on editable reference prices' : 'Baseado na tabela editável de preços');

    // KPI Grid com tooltips e botão ? educativo
    const helpBtn = (sec, labelPt, labelEn) => `<button type="button" class="usage-help-btn" onclick="openUsageSectionHelp('${sec}')" title="${escapeHtml(isEn ? labelEn : labelPt)}" aria-label="${escapeHtml(isEn ? labelEn : labelPt)}">?</button>`;
    const tipMeasured = isEn ? 'Exact count directly measured from API responses or cached/reused files.' : 'Número exato medido diretamente nas respostas da API ou arquivos cacheados/reaproveitados.';
    const tipEstimated = isEn ? 'Conservative estimate calculated from reference prices or avoided context size.' : 'Estimativa conservadora baseada na tabela de preços ou no volume de contexto evitado.';

    const kpiHtml = `
        <div class="usage-kpi-grid">
            <div class="usage-kpi-card">
                <div class="usage-kpi-label"><span>🔥 ${isEn ? 'Consumed' : 'Consumido'}</span><span style="display:flex;align-items:center;gap:6px;"><span class="usage-badge measured" title="${escapeHtml(tipMeasured)}">🟢 ${isEn ? 'Measured' : 'Medido'}</span>${helpBtn('kpis', 'Entender os indicadores de consumo e custo', 'Understand consumption and cost metrics')}</span></div>
                <div class="usage-kpi-value">${formatCompactTokens(t.consumedTokens)} <span style="font-size:13px;font-weight:600;color:#94a3b8;">tokens</span></div>
                <div class="usage-kpi-meta" title="${isEn ? 'Input = prompt + context sent; Output = text generated by the AI' : 'Entrada = prompt + contexto enviados; Saída = texto gerado pela IA'}">${t.totalCalls || 0} ${isEn ? 'calls' : 'chamadas'} · ${formatCompactTokens(t.consumedInputTokens)} ${isEn ? 'in' : 'entr.'} / ${formatCompactTokens(t.consumedOutputTokens)} ${isEn ? 'out' : 'saída'}</div>
            </div>
            <div class="usage-kpi-card">
                <div class="usage-kpi-label"><span>💵 ${isEn ? 'Estimated Cost' : 'Custo Estimado'}</span><span class="usage-badge estimated" title="${escapeHtml(tipEstimated)}">🟡 ${isEn ? 'Ref.' : 'Est.'}</span></div>
                <div class="usage-kpi-value">~${formatUsageMoney(t.consumedCostUsd, brlRate)}</div>
                <div class="usage-kpi-meta">${deltaHtml}</div>
            </div>
            <div class="usage-kpi-card savings">
                <div class="usage-kpi-label"><span>💚 ${isEn ? 'Saved' : 'Economizado'}</span><span class="usage-badge measured" title="${isEn ? 'Combines 🟢 Measured (Cache + Reuse) and 🟡 Estimated (JEV + Surgical Context)' : 'Combina 🟢 Medido (Cache + Reaproveitamento) e 🟡 Estimado (JEV + Contexto cirúrgico)'}">🟢 ${isEn ? 'Meas.' : 'Medido'} + 🟡 ${isEn ? 'Est.' : 'Est.'}</span></div>
                <div class="usage-kpi-value">${formatCompactTokens(t.savedTokens)} <span style="font-size:13px;font-weight:600;color:#a7f3d0;">tokens</span></div>
                <div class="usage-kpi-meta">~${formatUsageMoney(t.savedCostUsd, brlRate)} · 🟢 ${formatCompactTokens(t.savedTokensMeasured)} ${isEn ? 'measured' : 'medido'} · 🟡 ${formatCompactTokens(t.savedTokensEstimated)} ${isEn ? 'est.' : 'est.'}</div>
            </div>
            <div class="usage-kpi-card">
                <div class="usage-kpi-label"><span>⚡ ${isEn ? 'Brain Efficiency' : 'Eficiência do Cérebro'}</span>${helpBtn('kpis', 'Como calculamos a eficiência', 'How efficiency is calculated')}</div>
                <div style="display:flex; align-items:center; gap:12px; margin-top:2px;">
                    ${buildEfficiencyDonutSvg(t.efficiencyPct)}
                    <div class="usage-kpi-meta" style="color:#e2e8f0;">
                        ${isEn
                            ? `Out of every 100 tokens, <strong>${t.efficiencyPct}%</strong> did not need to be paid.`
                            : `De cada 100 tokens, <strong>${t.efficiencyPct}%</strong> não precisaram ser pagos.`}
                    </div>
                </div>
            </div>
        </div>
    `;

    // Strategies breakdown
    const stratLabels = {
        cache: { icon: '♻️', pt: 'Cache de respostas', en: 'Response Cache' },
        'research-reuse': { icon: '🔬', pt: 'Reaproveitamento no Research Lab', en: 'Research Lab File Reuse' },
        jev: { icon: '⚡', pt: 'Decisões JEV (0ms, sem LLM)', en: 'JEV Decisions (0ms, zero LLM)' },
        'surgical-context': { icon: '🎯', pt: 'Contexto cirúrgico (snippets/isolamento)', en: 'Surgical Context (snippets/isolation)' },
        'ide-mcp': { icon: '💻', pt: 'Contexto cirúrgico na IDE (MCP)', en: 'IDE Surgical Context (MCP)' }
    };
    const maxStratTok = Math.max(1, ...(summary.strategies || []).map(s => s.tokens || 0));
    const stratRows = (summary.strategies || []).map(s => {
        const meta = stratLabels[s.id] || { icon: '✨', pt: s.id, en: s.id };
        const pct = Math.min(100, Math.round(((s.tokens || 0) / maxStratTok) * 100));
        const badge = s.confidence === 'measured'
            ? `<span class="usage-badge measured">🟢 ${isEn ? 'Measured' : 'Medido'}</span>`
            : `<span class="usage-badge estimated">🟡 ${isEn ? 'Estimated' : 'Estimado'}</span>`;
        return `
            <div class="usage-strat-row">
                <div class="usage-strat-top">
                    <span>${meta.icon} <strong>${isEn ? meta.en : meta.pt}</strong> ${badge}</span>
                    <span>${s.count}x · <strong>${formatCompactTokens(s.tokens)}</strong> (${formatUsageMoney(s.costUsd, brlRate)})</span>
                </div>
                <div class="usage-bar-track"><div class="usage-bar-fill" style="width:${pct}%"></div></div>
            </div>
        `;
    }).join('');

    // Provider Quota & Health Card (Zero Admin Key!)
    const activeProv = balance?.provider || window.AI_GATEWAY_CONFIG?.provider || 'groq';
    const activeProvName = balance?.providerName || window.AI_GATEWAY_CONFIG?.providerName || activeProv;
    const rl = balance?.rateLimit || null;
    const orBal = balance?.openRouterBalance || null;
    const consoleUrl = consoles[activeProv] || '';

    const rlState = buildUsageQuotaLiveState(rl, activeProvName, isEn);
    const rlHtml = `<div id="usageQuotaLiveBox">${rlState.html}</div>`;

    const orHtml = orBal ? `
        <div style="margin-top:12px; padding-top:12px; border-top:1px solid rgba(148,163,184,0.14); font-size:12.5px; color:#e2e8f0;">
            💳 <strong>OpenRouter (${isEn ? 'Key balance' : 'Saldo da chave'}):</strong>
            ${orBal.remainingUsd !== null ? formatUsageMoney(orBal.remainingUsd, brlRate) : '—'}
            ${orBal.limitUsd ? ` / ${formatUsageMoney(orBal.limitUsd, brlRate)}` : ''}
        </div>
    ` : '';

    const budgetCardHtml = budget.monthlyBudgetUsd > 0 ? `
        <div style="margin-top:12px; padding-top:12px; border-top:1px solid rgba(148,163,184,0.14);">
            <div class="usage-strat-top" style="margin-bottom:5px;">
                <span>🎯 ${isEn ? 'Monthly budget' : 'Orçamento mensal'}</span>
                <span><strong>${formatUsageMoney(budget.monthCostUsd, brlRate)}</strong> / ${formatUsageMoney(budget.monthlyBudgetUsd, brlRate)} (${budget.pct}%)</span>
            </div>
            <div class="usage-bar-track"><div class="usage-bar-fill ${budget.pct >= 90 ? 'danger' : (budget.pct >= 80 ? 'warn' : '')}" style="width:${Math.min(100, budget.pct)}%"></div></div>
        </div>
    ` : `
        <div style="margin-top:12px; padding-top:12px; border-top:1px solid rgba(148,163,184,0.14); font-size:12px; color:#94a3b8;">
            🎯 ${isEn ? 'Monthly budget alert: off' : 'Alerta de orçamento mensal: desativado'}
            · <a href="#" onclick="event.preventDefault(); openUsagePricingModal();" style="color:#38bdf8;">${isEn ? 'Configure' : 'Configurar'}</a>
        </div>
    `;

    // Model breakdown table
    const modelRows = (summary.byModel || []).map(m => `
        <tr>
            <td><strong>${escapeHtml(m.providerName || m.provider)}</strong></td>
            <td style="font-family:var(--font-mono); font-size:11.5px;">${escapeHtml(m.model)}</td>
            <td>${m.calls}</td>
            <td>${formatCompactTokens(m.inputTokens)}</td>
            <td>${formatCompactTokens(m.outputTokens)}</td>
            <td style="color:#34d399;">${m.cacheHits}</td>
            <td style="color:${m.errors > 0 ? '#f87171' : '#94a3b8'};">${m.errors}</td>
            <td><strong>${formatUsageMoney(m.costUsd, brlRate)}</strong></td>
        </tr>
    `).join('');

    // Recent activity feed (linguagem 100% humana, com filtro rápido + ver mais)
    const timeLocale = isEn ? 'en-US' : 'pt-BR';
    const allRecent = Array.isArray(summary.recent) ? summary.recent : [];
    const isConsumedEvent = (r) => r.kind !== 'saving' && r.kind !== 'ide-mcp' && r.kind !== 'recovery' && r.status !== 'error';
    const isSavingEvent = (r) => r.kind === 'saving' || r.kind === 'ide-mcp';
    const isAlertEvent = (r) => r.status === 'error' || r.kind === 'recovery';

    const recentCounts = {
        all: allRecent.length,
        consumed: allRecent.filter(isConsumedEvent).length,
        saving: allRecent.filter(isSavingEvent).length,
        alert: allRecent.filter(isAlertEvent).length
    };
    const activeFeedFilter = usageUiState.feedFilter || 'all';
    const filteredRecent = activeFeedFilter === 'consumed'
        ? allRecent.filter(isConsumedEvent)
        : activeFeedFilter === 'saving'
            ? allRecent.filter(isSavingEvent)
            : activeFeedFilter === 'alert'
                ? allRecent.filter(isAlertEvent)
                : allRecent;

    const feedLimit = usageUiState.feedLimit || 15;
    const remainingFeedCount = Math.max(0, filteredRecent.length - feedLimit);
    const feedFilterPillsHtml = allRecent.length > 0 ? `
        <div class="usage-feed-filters" role="tablist" aria-label="${isEn ? 'Filter recent activity' : 'Filtrar atividade recente'}">
            <button type="button" class="usage-feed-pill ${activeFeedFilter === 'all' ? 'active' : ''}" onclick="setUsageFeedFilter('all')">${isEn ? 'All' : 'Todos'} <span>${recentCounts.all}</span></button>
            <button type="button" class="usage-feed-pill ${activeFeedFilter === 'consumed' ? 'active' : ''}" onclick="setUsageFeedFilter('consumed')">🔥 ${isEn ? 'Consumed' : 'Consumo'} <span>${recentCounts.consumed}</span></button>
            <button type="button" class="usage-feed-pill ${activeFeedFilter === 'saving' ? 'active' : ''}" onclick="setUsageFeedFilter('saving')">💚 ${isEn ? 'Savings' : 'Economia'} <span>${recentCounts.saving}</span></button>
            ${recentCounts.alert > 0 ? `<button type="button" class="usage-feed-pill ${activeFeedFilter === 'alert' ? 'active' : ''}" onclick="setUsageFeedFilter('alert')">⚠️ ${isEn ? 'Alerts' : 'Alertas'} <span>${recentCounts.alert}</span></button>` : ''}
        </div>
    ` : '';

    const recentRows = filteredRecent.slice(0, feedLimit).map(r => {
        let hhmm = '--:--';
        let fullLocalTs = '';
        if (r.ts) {
            const dt = new Date(r.ts);
            if (!isNaN(dt.getTime())) {
                hhmm = dt.toLocaleTimeString(timeLocale, { hour: '2-digit', minute: '2-digit', hour12: false });
                fullLocalTs = dt.toLocaleString(timeLocale);
            } else {
                hhmm = String(r.ts).slice(11, 16) || '--:--';
            }
        }
        let icon = '🤖';
        let desc = '';
        let right = '';
        let rowTip = '';
        const stageHuman = humanizeUsageStage(r.stage, isEn);

        if (r.kind === 'ide-mcp') {
            icon = '💻';
            const clientLabel = r.client || r.providerName || 'IDE (MCP)';
            desc = `${clientLabel} · ${stageHuman}${r.project ? ' · ' + r.project : ''}${r.detail ? ' (' + r.detail + ')' : ''}`;
            right = `<span style="color:#38bdf8; font-weight:700;" title="${escapeHtml(isEn ? 'Surgical context delivered to your IDE via MCP' : 'Contexto cirúrgico entregue para sua IDE via MCP')}">+${formatCompactTokens(r.savedTokens || 0)} ${isEn ? 'tokens saved' : 'tokens economizados'}</span>`;
        } else if (r.kind === 'saving') {
            icon = r.strategy === 'cache' ? '♻️' : (r.strategy === 'research-reuse' ? '🔬' : (r.strategy === 'jev' ? '⚡' : '🎯'));
            const stratHuman = humanizeStrategyShort(r.strategy, isEn);
            desc = `${stratHuman} · ${stageHuman}${r.project ? ' · ' + r.project : ''}${r.detail ? ' (' + r.detail + ')' : ''}`;
            right = `<span style="color:#34d399; font-weight:700;" title="${escapeHtml(isEn ? 'Tokens avoided without paying the AI provider' : 'Tokens evitados sem precisar pagar ao provedor de IA')}">+${formatCompactTokens(r.savedTokens)} ${isEn ? 'tokens saved' : 'tokens economizados'}</span>`;
        } else if (r.kind === 'recovery') {
            icon = '🛟';
            const recHuman = humanizeRecoveryType(r.recoveryType, isEn);
            desc = `${recHuman} · ${r.model || r.provider}${r.detail ? ' (' + r.detail + ')' : ''}`;
            right = `<span class="usage-badge info" title="${escapeHtml(isEn ? 'Handled automatically by the AI Gateway without interrupting your task' : 'Resolvido automaticamente pelo AI Gateway sem interromper sua tarefa')}">${isEn ? 'Auto-resolved' : 'Resolvido automaticamente'}</span>`;
        } else {
            icon = r.status === 'error' ? '⚠️' : '🔥';
            const errHuman = r.errorCode ? humanizeUsageErrorCode(r.errorCode, isEn) : '';
            desc = `${stageHuman}${r.project ? ' · ' + r.project : ''} · ${r.model || r.provider}`;
            rowTip = r.errorCode ? `${r.errorCode}${r.ruleId ? ' (' + r.ruleId + ')' : ''}` : '';
            right = r.status === 'error'
                ? `<span style="color:#fca5a5; font-weight:600;" title="${escapeHtml(rowTip)}">${escapeHtml(errHuman)}</span>`
                : `<span>${formatCompactTokens(r.totalTokens)} tokens · ~${formatUsageMoney(r.costUsd, brlRate)}</span>`;
        }
        return `
            <div class="usage-feed-item" ${rowTip ? `title="${escapeHtml(rowTip)}"` : ''}>
                <span><code style="color:#94a3b8; margin-right:8px;" ${fullLocalTs ? `title="${escapeHtml(fullLocalTs)}"` : ''}>${escapeHtml(hhmm)}</code> ${icon} ${escapeHtml(desc)}</span>
                <span style="white-space:nowrap;">${right}</span>
            </div>
        `;
    }).join('');

    const chartTitle = (summary.byDay || []).length <= 2
        ? (isEn ? 'Consumption vs. Savings (Period Split)' : 'Consumo vs. Economia (Proporção do Período)')
        : (isEn ? 'Daily Consumption vs. Savings' : 'Consumo vs. Economia por dia');

    container.innerHTML = `
        ${headerHtml}
        ${budgetBannerHtml}
        ${ideMcpBannerHtml}
        ${kpiHtml}
        <div class="usage-panel">
            <h3 class="usage-panel-title">
                <span style="display:inline-flex;align-items:center;gap:10px;flex-wrap:wrap;">
                    <span>📈 ${chartTitle}</span>
                    ${summary.timeZone ? `<span style="font-size:11px;font-weight:500;color:#94a3b8;background:rgba(148,163,184,0.1);border:1px solid rgba(148,163,184,0.2);padding:2px 8px;border-radius:999px;" title="${escapeHtml((isEn ? 'Days are grouped automatically in your local timezone: ' : 'Os dias são agrupados automaticamente no seu fuso horário local: ') + summary.timeZone + (summary.timeZoneOffset ? ' (' + summary.timeZoneOffset + ')' : ''))}">🕒 ${isEn ? 'Local time' : 'Horário local'}${summary.timeZoneOffset ? ` (${escapeHtml(summary.timeZoneOffset)})` : ''}</span>` : ''}
                </span>
                ${helpBtn('chart', 'Entender este gráfico', 'Understand this chart')}
            </h3>
            ${buildDailySvgChart(summary.byDay, summary, isEn)}
        </div>
        <div class="usage-two-col">
            <div class="usage-panel">
                <h3 class="usage-panel-title">
                    <span>💚 ${isEn ? 'Savings by Strategy' : 'Economia por estratégia'}</span>
                    ${helpBtn('strategies', 'Como cada estratégia economiza tokens', 'How each strategy saves tokens')}
                </h3>
                ${stratRows}
                <div style="margin-top:10px; padding-top:10px; border-top:1px solid rgba(148,163,184,0.14); display:flex; justify-content:space-between; font-size:12.5px; color:#cbd5e1;" title="${escapeHtml(isEn ? 'Automatic recoveries (max_tokens / JSON repair) — not counted as dollar savings' : 'Recuperações automáticas (max_tokens / reparo de JSON) — não entram no valor em dinheiro')}">
                    <span>🛟 ${isEn ? 'Auto-recovered failures (max_tokens / JSON / retry)' : 'Falhas recuperadas automaticamente (max_tokens / JSON / retry)'}</span>
                    <span class="usage-badge info">ℹ️ ${t.recoveryCount || 0}</span>
                </div>
            </div>
            <div class="usage-panel">
                <h3 class="usage-panel-title">
                    <span>🚦 ${isEn ? 'Quota Health & Active Provider' : 'Saúde da Cota & Provedor Ativo'}</span>
                    <span style="display:flex;align-items:center;gap:8px;">
                        ${consoleUrl ? `<a href="${escapeHtml(consoleUrl)}" target="_blank" rel="noopener" style="font-size:11.5px; color:#38bdf8; text-decoration:none;">${isEn ? 'Provider console ↗' : 'Console do provedor ↗'}</a>` : ''}
                        ${helpBtn('quota', 'Entender cota, orçamento e cache em disco', 'Understand quota, budget, and disk cache')}
                    </span>
                </h3>
                ${rlHtml}
                ${orHtml}
                ${budgetCardHtml}
                <div style="margin-top:14px; padding-top:12px; border-top:1px solid rgba(148,163,184,0.14); display:flex; justify-content:space-between; align-items:center; gap:8px; font-size:12px; color:#94a3b8;">
                    <span>💾 ${isEn ? 'Disk cache' : 'Cache em disco'}: <strong style="color:#e2e8f0;">${summary.pricing?.persistCache ? (isEn ? 'Enabled' : 'Ativo') : (isEn ? 'Off' : 'Desativado')}</strong></span>
                    <button type="button" class="usage-btn" onclick="clearUsageCacheNow()">🗑️ ${isEn ? 'Clear Cache' : 'Limpar Cache'}</button>
                </div>
            </div>
        </div>
        <div class="usage-panel">
            <h3 class="usage-panel-title">
                <span>🧠 ${isEn ? 'Consumption by Provider & Model' : 'Consumo por provedor & modelo'}</span>
                ${helpBtn('models', 'Como interpretar esta tabela de modelos', 'How to read this model table')}
            </h3>
            <div class="usage-table-wrap">
                <table class="usage-table">
                    <thead>
                        <tr>
                            <th>${isEn ? 'Provider' : 'Provedor'}</th>
                            <th>${isEn ? 'Model' : 'Modelo'}</th>
                            <th title="${escapeHtml(isEn ? 'Total API requests sent to this model' : 'Total de requisições enviadas a este modelo')}">${isEn ? 'Calls' : 'Chamadas'}</th>
                            <th title="${escapeHtml(isEn ? 'Prompt + context tokens sent to the AI' : 'Tokens de prompt + contexto enviados para a IA')}">${isEn ? 'Input' : 'Entrada'}</th>
                            <th title="${escapeHtml(isEn ? 'Response tokens generated by the AI (usually higher unit price)' : 'Tokens gerados pela IA na resposta (geralmente preço unitário maior)')}">${isEn ? 'Output' : 'Saída'}</th>
                            <th title="${escapeHtml(isEn ? 'Requests served from local cache at zero cost' : 'Requisições atendidas pelo cache local com custo zero')}">Cache</th>
                            <th title="${escapeHtml(isEn ? 'Failed requests (rate limit, timeout, or format error)' : 'Requisições com falha (limite de cota, timeout ou erro de formato)')}">${isEn ? 'Errors' : 'Erros'}</th>
                            <th title="${escapeHtml(isEn ? 'Estimated cost based on config/ai-pricing.json' : 'Custo estimado com base em config/ai-pricing.json')}">${isEn ? 'Est. Cost' : 'Custo est.'}</th>
                        </tr>
                    </thead>
                    <tbody>${modelRows || `<tr><td colspan="8" style="text-align:center;color:#64748b;">—</td></tr>`}</tbody>
                </table>
            </div>
        </div>
        <div class="usage-panel">
            <h3 class="usage-panel-title" style="flex-wrap:wrap; gap:10px;">
                <span style="display:inline-flex; align-items:center; gap:12px; flex-wrap:wrap;">
                    <span>🕑 ${isEn ? 'Recent Activity' : 'Atividade recente'}</span>
                    ${feedFilterPillsHtml}
                </span>
                ${helpBtn('recent', 'O que significa cada ícone no histórico', 'What each icon in the feed means')}
            </h3>
            <div class="usage-feed">${recentRows || `<div style="color:#64748b;font-size:12.5px;padding:8px 0;">${isEn ? 'No events in this category.' : 'Nenhum evento nesta categoria.'}</div>`}</div>
            ${remainingFeedCount > 0 ? `
                <div style="display:flex; justify-content:center; margin-top:12px;">
                    <button type="button" class="usage-btn" onclick="showMoreUsageFeed()">
                        ↓ ${isEn ? `Show more (${remainingFeedCount} remaining)` : `Mostrar mais (${remainingFeedCount} restantes)`}
                    </button>
                </div>
            ` : ''}
        </div>
    `;

    if (rlState.needsCountdown) {
        startUsageQuotaCountdown(rl, activeProvName);
    } else {
        stopUsageQuotaCountdown();
    }
}

// ============================================================
// MODAL "CONECTAR SUA IDE (MCP)" — VS Code, Visual Studio, Claude, Cursor, Windsurf
// ============================================================
let ideMcpModalState = {
    mode: 'mcp', // 'mcp' | 'acp'
    data: null,
    acpData: null,
    selectedProject: '',
    selectedIdeId: 'vscode-copilot',
    selectedAcpId: 'zed-acp',
    activeTab: 'steps', // 'steps' | 'json' | 'tracking'
    openDropdown: null, // null | 'project' | 'ide'
    feedback: null,
    saving: false
};

function closeIdeMcpModal() {
    ideMcpModalState.openDropdown = null;
    const el = document.getElementById('ideMcpConnectModal');
    if (el) el.remove();
}

function toggleIdeMcpDropdown(which, ev) {
    if (ev) ev.stopPropagation();
    ideMcpModalState.openDropdown = ideMcpModalState.openDropdown === which ? null : which;
    ['project', 'ide'].forEach((key) => {
        const wrap = document.getElementById(key === 'project' ? 'ideMcpProjectWrap' : 'ideMcpSelectWrap');
        if (!wrap) return;
        const isOpen = ideMcpModalState.openDropdown === key;
        wrap.classList.toggle('open', isOpen);
        const btn = wrap.querySelector('.ide-mcp-select-trigger');
        if (btn) btn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    });
}

function closeIdeMcpDropdownIfOutside(ev) {
    if (!ideMcpModalState.openDropdown) return;
    const pWrap = document.getElementById('ideMcpProjectWrap');
    const iWrap = document.getElementById('ideMcpSelectWrap');
    if ((pWrap && pWrap.contains(ev.target)) || (iWrap && iWrap.contains(ev.target))) return;
    ideMcpModalState.openDropdown = null;
    [pWrap, iWrap].forEach((wrap) => {
        if (!wrap) return;
        wrap.classList.remove('open');
        const btn = wrap.querySelector('.ide-mcp-select-trigger');
        if (btn) btn.setAttribute('aria-expanded', 'false');
    });
}

function setIdeMcpActiveTab(tabId) {
    ideMcpModalState.activeTab = tabId;
    ideMcpModalState.openDropdown = null;
    if (ideMcpModalState.mode === 'acp') renderIdeAcpModalContent();
    else renderIdeMcpModalContent();
}

async function setIdeMcpModalMode(mode) {
    ideMcpModalState.mode = mode === 'acp' ? 'acp' : 'mcp';
    ideMcpModalState.activeTab = 'steps';
    ideMcpModalState.openDropdown = null;
    ideMcpModalState.feedback = null;
    await fetchAndRenderIdeMcpModal();
}

async function openIdeMcpConnectModal(preferredProject = '') {
    closeIdeMcpModal();
    ideMcpModalState.mode = 'mcp';
    ideMcpModalState.feedback = null;
    ideMcpModalState.saving = false;
    ideMcpModalState.activeTab = 'steps';
    ideMcpModalState.openDropdown = null;
    if (preferredProject) ideMcpModalState.selectedProject = preferredProject;
    else if (usageUiState.project && usageUiState.project !== 'all') ideMcpModalState.selectedProject = usageUiState.project;

    const overlay = document.createElement('div');
    overlay.id = 'ideMcpConnectModal';
    overlay.className = 'usage-help-overlay';
    overlay.onclick = (e) => { if (e.target === overlay) closeIdeMcpModal(); };
    overlay.innerHTML = `<div class="usage-help-dialog ide-mcp-dialog" id="ideMcpDialogInner"><div style="padding:36px;text-align:center;color:#94a3b8;">⏳ ${getActiveCockpitLang() === 'en' ? 'Loading IDE integration options...' : 'Carregando opções de integração com sua IDE...'}</div></div>`;
    document.body.appendChild(overlay);

    await fetchAndRenderIdeMcpModal();
}

async function fetchAndRenderIdeMcpModal() {
    const inner = document.getElementById('ideMcpDialogInner');
    if (!inner) return;
    const isEn = getActiveCockpitLang() === 'en';
    try {
        const qs = ideMcpModalState.selectedProject
            ? `?project=${encodeURIComponent(ideMcpModalState.selectedProject)}`
            : '';
        if (ideMcpModalState.mode === 'acp') {
            const res = await fetch(`/api/ide/acp/status${qs}`, { cache: 'no-store' });
            const data = await res.json();
            if (!data.success) throw new Error(data.error || 'Failed to load ACP status');
            ideMcpModalState.acpData = data;
            ideMcpModalState.selectedProject = data.activeProject || '';
            if (!data.presets || !data.presets[ideMcpModalState.selectedAcpId]) {
                ideMcpModalState.selectedAcpId = 'zed-acp';
            }
            renderIdeAcpModalContent();
            return;
        }
        const res = await fetch(`/api/ide/mcp/status${qs}`, { cache: 'no-store' });
        const data = await res.json();
        if (!data.success) throw new Error(data.error || 'Failed to load MCP status');
        ideMcpModalState.data = data;
        ideMcpModalState.selectedProject = data.activeProject || '';
        if (!data.presets || !data.presets[ideMcpModalState.selectedIdeId]) {
            ideMcpModalState.selectedIdeId = 'vscode-copilot';
        }
        renderIdeMcpModalContent();
    } catch (err) {
        inner.innerHTML = `
            <div class="usage-help-header">
                <div>
                    <h3 class="usage-help-title">${isEn ? 'Connect your IDE (MCP / ACP)' : 'Conectar sua IDE (MCP / ACP)'}</h3>
                </div>
                <button type="button" class="usage-help-close" onclick="closeIdeMcpModal()">✕</button>
            </div>
            <div class="ide-mcp-body">
                <div class="ide-mcp-status-msg err">⚠️ ${escapeHtml(err.message)}</div>
            </div>
        `;
    }
}

function getIdeMcpStepsForClient(ideId, fileRel, bridgeFile, isEn) {
    const bf = escapeHtml(bridgeFile || 'AGENTS.md');
    const fr = escapeHtml(fileRel || '.mcp.json');

    if (ideId === 'vscode-copilot') {
        return isEn ? [
            { title: 'Configure in 1 click', desc: `Click <strong>"Configure automatically"</strong> below to create or safely merge <code>${fr}</code> (preserving other MCP servers) and activate automatic MCP rules in <code>${bf}</code>.` },
            { title: 'Open VS Code in Agent Mode', desc: `Open your project folder in <strong>VS Code</strong> and switch <strong>GitHub Copilot Chat</strong> to <strong>Agent Mode</strong>.` },
            { title: 'Code normally (zero commands)', desc: `Ask anything (e.g. <em>"create a signup form"</em>). On the first prompt, click <strong>"Always allow for this workspace"</strong>.` },
            { title: 'Track live in AI Economy', desc: `Works even with this Cockpit closed — next time you open <strong>AI Economy</strong>, your IDE savings are already recorded.` }
        ] : [
            { title: 'Configure em 1 clique', desc: `Clique em <strong>"Configurar automaticamente"</strong> abaixo para criar ou mesclar com segurança <code>${fr}</code> (sem apagar outros servidores MCP) e ativar o gatilho automático em <code>${bf}</code>.` },
            { title: 'Abra o VS Code em Agent Mode', desc: `Abra a pasta do projeto no <strong>VS Code</strong> e coloque o chat do <strong>GitHub Copilot</strong> no modo <strong>Agent</strong>.` },
            { title: 'Programe normalmente', desc: `Peça qualquer tarefa (ex.: <em>"crie um formulário"</em>). Na 1ª vez, clique em <strong>"Sempre permitir neste workspace"</strong>.` },
            { title: 'Acompanhe na Economia de IA', desc: `Funciona <strong>mesmo com o Cockpit fechado</strong>. Ao voltar ao painel, suas consultas e economias já estarão lá.` }
        ];
    }
    if (ideId === 'visual-studio') {
        return isEn ? [
            { title: 'Generate .mcp.json', desc: `Click <strong>"Configure automatically"</strong> below to create or safely merge <code>${fr}</code> at your solution root and update <code>${bf}</code>.` },
            { title: 'Open in Visual Studio Pro', desc: `Open the solution in <strong>Visual Studio 2022 (17.14+)</strong> and switch Copilot Chat to <strong>Agent Mode</strong>.` },
            { title: 'Verify tools icon', desc: `Click the <strong>Tools</strong> icon in Copilot Chat to confirm <code>ai-second-brain</code> is checked.` },
            { title: 'Code with surgical context', desc: `Copilot will consult your project contracts automatically and log savings locally.` }
        ] : [
            { title: 'Gere o .mcp.json', desc: `Clique em <strong>"Configurar automaticamente"</strong> abaixo para criar ou mesclar com segurança <code>${fr}</code> na raiz da solução e atualizar <code>${bf}</code>.` },
            { title: 'Abra no Visual Studio Pro', desc: `Abra a solução no <strong>Visual Studio 2022 (17.14+)</strong> e coloque o Copilot Chat no modo <strong>Agent</strong>.` },
            { title: 'Confirme no ícone Tools', desc: `Clique no ícone de ferramentas (<strong>Tools</strong>) do Copilot Chat e confirme <code>ai-second-brain</code> marcado.` },
            { title: 'Programe no piloto automático', desc: `O Copilot consultará os contratos do projeto sozinho e registrará a economia localmente.` }
        ];
    }
    if (ideId === 'claude-code') {
        return isEn ? [
            { title: 'Save project MCP config', desc: `Click <strong>"Configure automatically"</strong> below to create or safely merge <code>${fr}</code> and activate automatic MCP rules in <code>${bf}</code>.` },
            { title: 'Open Claude Code or Desktop', desc: `Run <strong>Claude Code</strong> in the project folder (or copy the JSON tab into Claude Desktop's config).` },
            { title: 'Approve once', desc: `Approve <code>ai-second-brain</code> on first run so Claude can query contracts silently.` },
            { title: 'Zero-friction tracking', desc: `Every context lookup, research reuse, and JEV check is logged automatically.` }
        ] : [
            { title: 'Grave a config MCP', desc: `Clique em <strong>"Configurar automaticamente"</strong> abaixo para criar ou mesclar com segurança <code>${fr}</code> e ativar o gatilho automático em <code>${bf}</code>.` },
            { title: 'Abra Claude Code ou Desktop', desc: `Inicie o <strong>Claude Code</strong> na pasta do projeto (ou copie a aba <strong>Arquivo JSON</strong> para o Claude Desktop).` },
            { title: 'Aprove uma única vez', desc: `Autorize o servidor <code>ai-second-brain</code> na primeira execução.` },
            { title: 'Telemetria automática', desc: `Consultas de contexto, pesquisas do Lab e decisões JEV passam a aparecer no painel automaticamente.` }
        ];
    }
    if (ideId === 'antigravity') {
        return isEn ? [
            { title: 'Save MCP & GEMINI.md', desc: `Click <strong>"Configure automatically"</strong> below to register <code>ai-second-brain</code> in <code>${fr}</code> (preserving other MCP servers) and update <code>${bf}</code>.` },
            { title: 'Refresh MCP in Antigravity', desc: `In <strong>Google Antigravity</strong>, open <strong>Additional Options (...) → MCP Servers</strong> and click <strong>Refresh</strong> (or reload window) to confirm <code>ai-second-brain</code> with 5 tools.` },
            { title: 'Code naturally', desc: `Antigravity reads <code>${bf}</code> and calls <code>get_project_context</code> automatically before writing code.` },
            { title: '100% local telemetry', desc: `Every lookup and estimated savings appears in <strong>AI Economy</strong> with zero prompts stored.` }
        ] : [
            { title: 'Grave o MCP e o GEMINI.md', desc: `Clique em <strong>"Configurar automaticamente"</strong> abaixo para registrar <code>ai-second-brain</code> em <code>${fr}</code> (sem apagar outros servidores MCP) e atualizar <code>${bf}</code>.` },
            { title: 'Ative no Antigravity IDE', desc: `No <strong>Google Antigravity</strong>, abra <strong>Opções Adicionais (...) → MCP Servers</strong> e clique em <strong>Refresh</strong> (ou recarregue a janela) para confirmar <code>ai-second-brain</code> com 5 tools.` },
            { title: 'Programe naturalmente', desc: `O Antigravity lê <code>${bf}</code> e chama <code>get_project_context</code> automaticamente antes de alterar código.` },
            { title: 'Telemetria 100% local', desc: `Cada consulta e economia aparece no painel <strong>Economia de IA</strong> sem gravar prompts ou código.` }
        ];
    }
    if (ideId === 'cursor') {
        return isEn ? [
            { title: 'Generate .cursor/mcp.json', desc: `Click <strong>"Configure automatically"</strong> below to create or safely merge <code>${fr}</code> and activate automatic MCP rules in <code>${bf}</code>.` },
            { title: 'Enable in Cursor Settings', desc: `Open <strong>Settings → MCP</strong> in Cursor and toggle <code>ai-second-brain</code> on if prompted.` },
            { title: 'Use Agent Mode normally', desc: `Ask Cursor Agent to build or refactor features — no extra slash commands required.` },
            { title: 'Monitor savings locally', desc: `Check the <strong>AI Economy</strong> dashboard anytime to see context saved.` }
        ] : [
            { title: 'Gere o .cursor/mcp.json', desc: `Clique em <strong>"Configurar automaticamente"</strong> abaixo para criar ou mesclar com segurança <code>${fr}</code> e ativar o gatilho automático em <code>${bf}</code>.` },
            { title: 'Ative nas Configurações', desc: `No <strong>Cursor</strong>, abra <strong>Settings → MCP</strong> e ative <code>ai-second-brain</code> se solicitado.` },
            { title: 'Use o modo Agent normalmente', desc: `Peça features ou correções sem precisar lembrar de nenhum comando especial.` },
            { title: 'Acompanhe no painel', desc: `Consulte o painel <strong>Economia de IA</strong> sempre que quiser ver o contexto economizado.` }
        ];
    }
    if (ideId === 'windsurf') {
        return isEn ? [
            { title: 'Save MCP & .windsurfrules', desc: `Click <strong>"Configure automatically"</strong> below to create or safely merge <code>${fr}</code> and activate automatic MCP rules in <code>${bf}</code>.` },
            { title: 'Enable in Windsurf Cascade', desc: `Add or enable <code>ai-second-brain</code> in <strong>Windsurf MCP settings</strong> (copy from the <strong>JSON</strong> tab if needed).` },
            { title: 'Code with Cascade', desc: `Cascade reads <code>${bf}</code> and fetches surgical context automatically before editing.` },
            { title: '100% local telemetry', desc: `All context savings are recorded locally even when this Cockpit is closed.` }
        ] : [
            { title: 'Grave o MCP e .windsurfrules', desc: `Clique em <strong>"Configurar automaticamente"</strong> abaixo para criar ou mesclar com segurança <code>${fr}</code> e ativar o gatilho automático em <code>${bf}</code>.` },
            { title: 'Ative no Windsurf (Cascade)', desc: `Habilite <code>ai-second-brain</code> nas configurações MCP do <strong>Windsurf</strong> (ou copie da aba <strong>Arquivo JSON</strong>).` },
            { title: 'Programe com o Cascade', desc: `O Cascade lê <code>${bf}</code> e busca o contexto cirúrgico sozinho antes de editar arquivos.` },
            { title: 'Telemetria 100% local', desc: `Toda economia de contexto fica registrada localmente mesmo com o Cockpit fechado.` }
        ];
    }
    if (ideId === 'cline') {
        return isEn ? [
            { title: 'Save MCP & .clinerules', desc: `Click <strong>"Configure automatically"</strong> below to create or safely merge <code>${fr}</code> and activate automatic MCP rules in <code>${bf}</code>.` },
            { title: 'Connect in Cline / Roo Code', desc: `Open <strong>MCP Servers</strong> in Cline or Roo Code and enable <code>ai-second-brain</code> (or paste from the <strong>JSON</strong> tab).` },
            { title: 'Code naturally', desc: `Cline / Roo reads <code>${bf}</code> and queries <code>get_project_context</code> automatically.` },
            { title: '100% local telemetry', desc: `All metrics stay on your machine with zero prompts or source code stored.` }
        ] : [
            { title: 'Grave o MCP e .clinerules', desc: `Clique em <strong>"Configurar automaticamente"</strong> abaixo para criar ou mesclar com segurança <code>${fr}</code> e ativar o gatilho automático em <code>${bf}</code>.` },
            { title: 'Ative no Cline / Roo', desc: `Abra <strong>MCP Servers</strong> no Cline ou Roo Code e habilite <code>ai-second-brain</code> (ou cole da aba <strong>Arquivo JSON</strong>).` },
            { title: 'Programe naturalmente', desc: `O Cline / Roo lê <code>${bf}</code> e consulta <code>get_project_context</code> automaticamente.` },
            { title: 'Telemetria 100% local', desc: `Tudo fica na sua máquina, sem gravar prompts ou código-fonte.` }
        ];
    }
    return isEn ? [
        { title: 'Write MCP & AGENTS.md', desc: `Click <strong>"Configure automatically"</strong> below to create or safely merge <code>${fr}</code> and activate automatic MCP rules in <code>${bf}</code>.` },
        { title: 'Connect your AI agent', desc: `Enable <code>ai-second-brain</code> in any MCP-compatible IDE or agent (copy from the <strong>JSON</strong> tab if needed).` },
        { title: 'Code naturally', desc: `Your agent reads <code>${bf}</code> and calls <code>get_project_context</code> automatically before modifying code.` },
        { title: '100% local telemetry', desc: `All metrics stay on your machine with zero prompts or source code stored.` }
    ] : [
        { title: 'Grave o MCP e AGENTS.md', desc: `Clique em <strong>"Configurar automaticamente"</strong> abaixo para criar ou mesclar com segurança <code>${fr}</code> e ativar o gatilho automático em <code>${bf}</code>.` },
        { title: 'Ative no seu agente de IA', desc: `Habilite <code>ai-second-brain</code> em qualquer IDE ou agente compatível com MCP (ou copie da aba <strong>Arquivo JSON</strong>).` },
        { title: 'Programe naturalmente', desc: `Seu agente lê <code>${bf}</code> e consulta <code>get_project_context</code> automaticamente antes de alterar código.` },
        { title: 'Telemetria 100% local', desc: `Tudo fica na sua máquina, sem gravar prompts ou código-fonte.` }
    ];
}

function renderIdeMcpModalContent() {
    const inner = document.getElementById('ideMcpDialogInner');
    if (!inner || !ideMcpModalState.data) return;

    const isEn = getActiveCockpitLang() === 'en';
    const d = ideMcpModalState.data;
    const projects = d.projects || [];
    const presets = d.presets || {};
    const presetList = Object.values(presets);
    const activePreset = presets[ideMcpModalState.selectedIdeId] || presetList[0];
    const configuredInfo = (d.configuredFiles || {})[activePreset?.id] || { configured: false, file: activePreset?.file || '.mcp.json' };
    const jsonPreview = activePreset ? JSON.stringify(activePreset.config, null, 2) : '{}';
    const steps = activePreset ? getIdeMcpStepsForClient(activePreset.id, activePreset.file, activePreset.bridgeFile, isEn) : [];
    const tel = d.telemetry || {};
    const tab = ideMcpModalState.activeTab || 'steps';

    const projectOptionsHtml = projects.map(p => {
        const isSel = p === ideMcpModalState.selectedProject;
        return `
            <button type="button" class="ide-mcp-select-option ${isSel ? 'active' : ''}" role="option" aria-selected="${isSel ? 'true' : 'false'}" onclick="changeIdeMcpProject('${escapeHtml(p)}')">
                <span class="ide-mcp-select-trigger-main">
                    <span class="ide-mcp-select-text">
                        <span class="ide-mcp-select-name">${escapeHtml(p)}</span>
                    </span>
                </span>
                <span class="ide-mcp-select-right">
                    ${isSel ? `<span style="color:#38bdf8;font-weight:700;">●</span>` : ''}
                </span>
            </button>
        `;
    }).join('');

    const ideOptionsHtml = presetList.map(p => {
        const isSel = p.id === activePreset?.id;
        const isCfg = Boolean((d.configuredFiles || {})[p.id]?.configured);
        return `
            <button type="button" class="ide-mcp-select-option ${isSel ? 'active' : ''}" role="option" aria-selected="${isSel ? 'true' : 'false'}" onclick="selectIdeMcpPreset('${escapeHtml(p.id)}')">
                <span class="ide-mcp-select-trigger-main">
                    <span class="ide-mcp-select-text">
                        <span class="ide-mcp-select-name">${escapeHtml(p.name)}</span>
                        <span class="ide-mcp-select-sub">${escapeHtml(p.file)}${p.bridgeFile ? ` · ${escapeHtml(p.bridgeFile)}` : ''}</span>
                    </span>
                </span>
                <span class="ide-mcp-select-right">
                    ${isCfg ? `<span class="ide-mcp-configured-tag">✓ ${p.isGlobal ? (isEn ? 'Ready (Global)' : 'Configurado (Global)') : (isEn ? 'Ready' : 'Configurado')}</span>` : ''}
                    ${isSel ? `<span style="color:#38bdf8;font-weight:700;">●</span>` : ''}
                </span>
            </button>
        `;
    }).join('');

    const feedbackHtml = ideMcpModalState.feedback ? `
        <div class="ide-mcp-status-msg ${ideMcpModalState.feedback.ok ? 'ok' : 'err'}">
            ${ideMcpModalState.feedback.html}
        </div>
    ` : '';

    let tabPanelHtml = '';
    if (tab === 'json') {
        tabPanelHtml = `
            <div class="ide-mcp-code-wrap">
                <div class="ide-mcp-code-header">
                    <span class="ide-mcp-code-meta">
                        <span>📄 ${escapeHtml(activePreset?.file || '.mcp.json')}</span>
                        <span class="usage-badge info">${isEn ? 'Safe merge' : 'Mesclagem segura'}</span>
                    </span>
                    <button type="button" class="usage-btn" onclick="copyIdeMcpJson()">📋 ${isEn ? 'Copy JSON' : 'Copiar JSON'}</button>
                </div>
                <pre class="ide-mcp-code" id="ideMcpJsonPreview">${escapeHtml(jsonPreview)}</pre>
            </div>
        `;
    } else if (tab === 'tracking') {
        tabPanelHtml = `
            <div class="ide-mcp-track-grid">
                <div class="ide-mcp-track-card positive">
                    <div class="ide-mcp-track-title">✅ ${isEn ? 'Tracked automatically (all IDEs via MCP)' : 'Contabilizado automaticamente (todas as IDEs via MCP)'}</div>
                    ${isEn
                        ? 'Every time your IDE fetches surgical context (<code>get_project_context</code>), searches the Brain, reuses Research Lab studies, or checks the JEV Decision Gate, the call and estimated tokens saved are logged locally — even when this Cockpit is closed.'
                        : 'Toda vez que sua IDE busca contexto cirúrgico (<code>get_project_context</code>), pesquisa no Cérebro, reaproveita estudos do Research Lab ou consulta o AI Decision Gate (JEV), a chamada e os tokens economizados são registrados localmente — mesmo com este Cockpit fechado.'}
                </div>
                <div class="ide-mcp-track-card info">
                    <div class="ide-mcp-track-title">ℹ️ ${isEn ? 'Transparency about GitHub Copilot & Cursor' : 'Transparência sobre GitHub Copilot & Cursor'}</div>
                    ${isEn
                        ? 'Closed-account IDEs do not expose raw code-generation tokens (e.g. asking for a standalone form without reading project docs). Those tokens stay private inside Microsoft/Cursor; here we measure only what AI Second Brain genuinely delivered and saved.'
                        : 'IDEs de conta fechada não expõem os tokens brutos de geração de código (ex.: pedir um formulário isolado sem consultar os documentos do projeto). Aqui mostramos com honestidade apenas o que o AI Second Brain realmente entregou e economizou.'}
                </div>
            </div>
        `;
    } else {
        tabPanelHtml = `
            <div class="ide-mcp-steps-box">
                <div class="ide-mcp-code-header">
                    <span class="ide-mcp-code-meta">
                        <span>🧭 ${isEn ? 'Quick Guide' : 'Guia rápido'} · ${escapeHtml(activePreset?.name || '')}</span>
                    </span>
                    <span class="usage-badge info">${steps.length} ${isEn ? 'steps' : 'passos'}</span>
                </div>
                <div class="ide-mcp-stepper-grid">
                    ${steps.map((s, idx) => `
                        <div class="ide-mcp-step-card">
                            <div class="ide-mcp-step-badge">${idx + 1}</div>
                            <div>
                                <div class="ide-mcp-step-card-title">${escapeHtml(s.title)}</div>
                                <div class="ide-mcp-step-card-desc">${s.desc}</div>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    }

    const expectedClientName = activePreset?.config?.[activePreset?.rootKey]?.['ai-second-brain']?.env?.BRAIN_IDE_CLIENT || '';
    const matchedClientRow = (tel.clients || []).find(c =>
        expectedClientName && String(c.name || '').toLowerCase() === expectedClientName.toLowerCase()
    );
    const isExactPairConnected = Boolean(configuredInfo.configured && matchedClientRow && matchedClientRow.calls > 0);
    const exactPairCalls = matchedClientRow ? matchedClientRow.calls : 0;

    const liveLabel = isExactPairConnected
        ? (isEn ? `IDE Connected · ${exactPairCalls} ${exactPairCalls === 1 ? 'query' : 'queries'}` : `IDE Conectada · ${exactPairCalls} ${exactPairCalls === 1 ? 'consulta' : 'consultas'}`)
        : (isEn ? 'Waiting for 1st connection' : 'Aguardando 1ª conexão');

    inner.onclick = closeIdeMcpDropdownIfOutside;
    inner.innerHTML = `
        <div class="usage-help-header">
            <div>
                <div class="usage-help-kicker">${isEn ? 'LOCAL MCP · ZERO DEPENDENCIES' : 'MCP LOCAL · ZERO DEPENDÊNCIAS'}</div>
                <h3 class="usage-help-title">${isEn ? 'Connect your IDE to AI Second Brain' : 'Conectar sua IDE ao AI Second Brain'}</h3>
                <p class="usage-help-subtitle">
                    ${isEn
                        ? 'Connect once and code normally — your IDE queries the Brain automatically.'
                        : 'Conecte uma única vez e programe normalmente — sua IDE consulta o Cérebro sozinha.'}
                </p>
            </div>
            <div class="ide-mcp-header-right">
                <span class="ide-mcp-live-pill ${isExactPairConnected ? 'connected' : ''}">
                    <span class="ide-mcp-live-dot"></span>
                    ${escapeHtml(liveLabel)}
                </span>
                <button type="button" class="usage-help-close" onclick="closeIdeMcpModal()" aria-label="Close">✕</button>
            </div>
        </div>

        <div class="ide-mcp-body">
            <div class="ide-mcp-mode-bar" role="tablist" aria-label="${isEn ? 'Integration protocol' : 'Protocolo de integração'}">
                <button type="button" class="ide-mcp-mode-btn active" onclick="setIdeMcpModalMode('mcp')">
                    <span>MCP · ${isEn ? 'Context & Savings' : 'Contexto & Economia'}</span>
                    <span class="ide-mcp-mode-tag">${isEn ? 'All IDEs' : 'Todas as IDEs'}</span>
                </button>
                <button type="button" class="ide-mcp-mode-btn" onclick="setIdeMcpModalMode('acp')">
                    <span>ACP · ${isEn ? 'Real Coding Tokens' : 'Consumo Real de Código'}</span>
                    <span class="ide-mcp-mode-tag">Claude / Gemini / Zed</span>
                </button>
            </div>

            <div class="ide-mcp-top-grid">
                <div>
                    <div class="ide-mcp-step-label"><span class="ide-mcp-step-num">1</span> ${isEn ? 'Project' : 'Projeto'}</div>
                    <div class="ide-mcp-select-wrap ${ideMcpModalState.openDropdown === 'project' ? 'open' : ''}" id="ideMcpProjectWrap">
                        <button type="button" class="ide-mcp-select-trigger" aria-haspopup="listbox" aria-expanded="${ideMcpModalState.openDropdown === 'project' ? 'true' : 'false'}" onclick="toggleIdeMcpDropdown('project', event)" ${projects.length === 0 ? 'disabled' : ''}>
                            <span class="ide-mcp-select-trigger-main">
                                <span class="ide-mcp-select-text">
                                    <span class="ide-mcp-select-name">${escapeHtml(ideMcpModalState.selectedProject || (isEn ? 'No project created yet' : 'Nenhum projeto criado ainda'))}</span>
                                    <span class="ide-mcp-select-sub" title="${escapeHtml(d.projectRealPath || '')}">${escapeHtml(d.projectRealPath || (isEn ? 'Create a project first' : 'Crie um projeto primeiro'))}</span>
                                </span>
                            </span>
                            <span class="ide-mcp-select-right">
                                <span class="ide-mcp-select-chevron" aria-hidden="true">▼</span>
                            </span>
                        </button>
                        <div class="ide-mcp-select-menu" role="listbox" aria-label="${isEn ? 'Project' : 'Projeto'}">
                            ${projectOptionsHtml}
                        </div>
                    </div>
                </div>

                <div>
                    <div class="ide-mcp-step-label"><span class="ide-mcp-step-num">2</span> ${isEn ? 'IDE or AI Assistant' : 'IDE ou Assistente de IA'}</div>
                    <div class="ide-mcp-select-wrap ${ideMcpModalState.openDropdown === 'ide' ? 'open' : ''}" id="ideMcpSelectWrap">
                        <button type="button" class="ide-mcp-select-trigger" aria-haspopup="listbox" aria-expanded="${ideMcpModalState.openDropdown === 'ide' ? 'true' : 'false'}" onclick="toggleIdeMcpDropdown('ide', event)">
                            <span class="ide-mcp-select-trigger-main">
                                <span class="ide-mcp-select-text">
                                    <span class="ide-mcp-select-name">${escapeHtml(activePreset?.name || '')}</span>
                                    <span class="ide-mcp-select-sub">${escapeHtml(activePreset?.file || '')}${activePreset?.bridgeFile ? ` · ${escapeHtml(activePreset.bridgeFile)}` : ''}</span>
                                </span>
                            </span>
                            <span class="ide-mcp-select-right">
                                ${configuredInfo.configured ? `<span class="ide-mcp-configured-tag">✓ ${activePreset?.isGlobal ? (isEn ? 'Ready (Global)' : 'Configurado (Global)') : (isEn ? 'Ready' : 'Configurado')}</span>` : ''}
                                <span class="ide-mcp-select-chevron" aria-hidden="true">▼</span>
                            </span>
                        </button>
                        <div class="ide-mcp-select-menu" role="listbox" aria-label="${isEn ? 'IDE or AI Assistant' : 'IDE ou Assistente de IA'}">
                            ${ideOptionsHtml}
                        </div>
                    </div>
                </div>
            </div>

            ${feedbackHtml}

            <div class="ide-mcp-tabs-shell">
                <div class="ide-mcp-tabs-bar" role="tablist" aria-label="${isEn ? 'IDE setup details' : 'Detalhes da configuração'}">
                    <button type="button" role="tab" aria-selected="${tab === 'steps' ? 'true' : 'false'}" class="ide-mcp-tab-btn ${tab === 'steps' ? 'active' : ''}" onclick="setIdeMcpActiveTab('steps')">
                        🧭 ${isEn ? 'Step by step' : 'Passo a passo'}
                    </button>
                    <button type="button" role="tab" aria-selected="${tab === 'json' ? 'true' : 'false'}" class="ide-mcp-tab-btn ${tab === 'json' ? 'active' : ''}" onclick="setIdeMcpActiveTab('json')">
                        📄 ${isEn ? 'JSON File' : 'Arquivo JSON'}
                    </button>
                    <button type="button" role="tab" aria-selected="${tab === 'tracking' ? 'true' : 'false'}" class="ide-mcp-tab-btn ${tab === 'tracking' ? 'active' : ''}" onclick="setIdeMcpActiveTab('tracking')">
                        💡 ${isEn ? 'What gets tracked?' : 'O que é contabilizado?'}
                    </button>
                </div>
                <div class="ide-mcp-tab-panel" role="tabpanel">
                    ${tabPanelHtml}
                </div>
            </div>
        </div>

        <div class="ide-mcp-footer">
            <div class="ide-mcp-footer-meta">
                <span>🔒 ${isEn ? '100% local · Zero prompts or source code stored · Works even with Cockpit closed' : '100% local · Nenhum prompt ou código-fonte é gravado · Funciona mesmo com o Cockpit fechado'}</span>
            </div>
            <div class="ide-mcp-footer-actions">
                ${configuredInfo.configured ? `
                    <button type="button" class="ide-mcp-danger-btn" onclick="removeIdeMcpConfigNow()" ${ideMcpModalState.saving ? 'disabled' : ''}>
                        🗑️ ${isEn ? 'Remove MCP' : 'Remover MCP'}
                    </button>
                ` : ''}
                <button type="button" class="ide-mcp-primary-btn emerald ${configuredInfo.configured ? 'configured' : ''}" onclick="applyIdeMcpConfigNow()" ${(!ideMcpModalState.selectedProject || ideMcpModalState.saving) ? 'disabled' : ''}>
                    ${ideMcpModalState.saving
                        ? (isEn ? '⏳ Saving...' : '⏳ Gravando...')
                        : (configuredInfo.configured
                            ? (isEn ? '✓ Update configuration' : '✓ Atualizar configuração')
                            : (isEn ? '⚡ Configure automatically' : '⚡ Configurar automaticamente'))}
                </button>
            </div>
        </div>
    `;
}

async function selectIdeMcpPreset(ideId) {
    ideMcpModalState.selectedIdeId = ideId;
    ideMcpModalState.openDropdown = null;
    ideMcpModalState.feedback = null;
    await fetchAndRenderIdeMcpModal();
}

async function selectIdeAcpPreset(acpId) {
    ideMcpModalState.selectedAcpId = acpId;
    ideMcpModalState.openDropdown = null;
    ideMcpModalState.feedback = null;
    await fetchAndRenderIdeMcpModal();
}

function openAcpLearnMoreModal() {
    const isEn = getActiveCockpitLang() === 'en';
    const items = isEn ? [
        { icon: '🔌', title: 'What is ACP (Agent Client Protocol)?', tag: 'Open Standard', tagTone: 'info', desc: 'ACP is the open standard connecting **Code Editors** (Zed, JetBrains, Neovim) to **AI Coding Agents** (Claude Code, Gemini CLI, Codex CLI) over local `stdio`.' },
        { icon: '🧭', title: 'Why does ACP NOT create a file in your project folder?', tag: 'Global Editor Config', tagTone: 'info', desc: 'Unlike MCP (which configures per-project `.vscode/mcp.json`), ACP agents live in your **editor\'s global settings** (Zed `settings.json` or `~/.jetbrains/acp.json`). **You only configure once for all projects** — no project name is hardcoded, because the proxy auto-detects the open project from its workspace folder (`cwd`).' },
        { icon: '⚡', title: 'What do I do after configuring?', tag: 'Daily Usage', tagTone: 'ok', desc: 'Open your editor\'s AI chat panel and choose **`Claude Code (AI Second Brain)`** or **`Gemini CLI (AI Second Brain)`** from the agent list. Code normally — every prompt\'s real tokens and USD cost appear live in **AI Economy**.' },
        { icon: '🆚', title: 'MCP vs. ACP — which one should I use?', tag: 'Complementary', tagTone: 'warn', desc: 'Use **MCP** in all IDEs (including GitHub Copilot in VS Code / Visual Studio Pro) for surgical context and savings. Add **ACP** if you code with Zed, JetBrains, Claude Code, Gemini CLI, or Codex CLI to also measure raw coding spend.' },
        { icon: '🔒', title: 'Safe merge & 100% local privacy', tag: 'Zero Prompts', tagTone: 'ok', desc: 'Auto-configuration creates a `.ai-second-brain.bak` backup before merging and **never** records prompts or source code — only numeric token and cost deltas.' }
    ] : [
        { icon: '🔌', title: 'O que é ACP (Agent Client Protocol)?', tag: 'Padrão Aberto', tagTone: 'info', desc: 'É o protocolo aberto que conecta **Editores de Código** (Zed, JetBrains, Neovim) a **Agentes de IA** (Claude Code, Gemini CLI, Codex CLI) localmente via `stdio`.' },
        { icon: '🧭', title: 'Por que o ACP não cria arquivo na pasta do projeto?', tag: 'Config Global', tagTone: 'info', desc: 'Diferente do MCP (que grava `.vscode/mcp.json` no projeto), no ACP os agentes ficam nas **configurações globais do editor** (`settings.json` do Zed ou `~/.jetbrains/acp.json`). **Você configura 1 única vez para todos os projetos** — nenhum nome de projeto fica fixo no arquivo, pois o proxy detecta automaticamente o projeto aberto pela pasta (`cwd`).' },
        { icon: '⚡', title: 'O que faço depois de configurar?', tag: 'No dia a dia', tagTone: 'ok', desc: 'Abra o painel de chat de IA do seu editor e escolha **`Claude Code (AI Second Brain)`** ou **`Gemini CLI (AI Second Brain)`** na lista de agentes. Programe normalmente — tokens e custo reais de todo prompt aparecem ao vivo na **Economia de IA**.' },
        { icon: '🆚', title: 'MCP vs. ACP — qual devo usar?', tag: 'Complementares', tagTone: 'warn', desc: 'Use **MCP** em todas as IDEs (inclusive GitHub Copilot no VS Code / Visual Studio Pro) para contexto cirúrgico e economia. Use **ACP** se você programa com Zed, JetBrains, Claude Code, Gemini CLI ou Codex CLI para medir também o gasto bruto de código.' },
        { icon: '🔒', title: 'Mesclagem segura & privacidade 100% local', tag: 'Zero Prompts', tagTone: 'ok', desc: 'A configuração automática cria um backup `.ai-second-brain.bak` antes de mesclar e **nunca** grava prompts ou código-fonte — apenas deltas numéricos de tokens e custo.' }
    ];

    showUsageHelpDialog(
        isEn ? 'First time with ACP? Complete Guide' : 'Primeira vez com ACP? Guia Completo',
        items,
        isEn ? 'Everything you need to connect Zed, JetBrains, Claude Code, Gemini CLI or Codex CLI in under 1 minute.' : 'Tudo o que você precisa para conectar Zed, JetBrains, Claude Code, Gemini CLI ou Codex CLI em menos de 1 minuto.'
    );
}

function getIdeAcpStepsForPreset(preset, isEn) {
    const id = preset?.id || '';
    const fileLabel = escapeHtml(preset?.configFile || 'acp.json');

    if (id === 'zed-acp') {
        return isEn ? [
            { title: 'Configure Zed once (Global)', desc: `Click <strong>"Configure automatically"</strong> below to merge <code>agent_servers</code> into <code>${fileLabel}</code> (with <code>.bak</code> backup). One setup works for <strong>all projects</strong> — the proxy auto-detects the open project from its folder.` },
            { title: 'Select the agent in Zed', desc: `Open <strong>Zed</strong> → Agent Panel → choose <strong>"Claude Code (AI Second Brain)"</strong> or <strong>"Gemini CLI (AI Second Brain)"</strong>.` },
            { title: 'Code normally (zero commands)', desc: `Ask anything — even a simple form without reading any <code>.md</code>. <code>brain-acp-proxy.js</code> captures official <code>usage_update</code> deltas silently.` },
            { title: 'Track real spend live', desc: `Tokens and USD cost appear as <strong>Measured</strong> consumption in <strong>AI Economy</strong> — even when this Cockpit is closed.` }
        ] : [
            { title: 'Configure o Zed 1 vez (Global)', desc: `Clique em <strong>"Configurar automaticamente"</strong> abaixo para mesclar <code>agent_servers</code> em <code>${fileLabel}</code> (com backup <code>.bak</code>). Vale para <strong>todos os projetos</strong> — o proxy detecta o projeto pela pasta aberta.` },
            { title: 'Escolha o agente no Zed', desc: `Abra o <strong>Zed</strong> → painel de Agente → selecione <strong>"Claude Code (AI Second Brain)"</strong> ou <strong>"Gemini CLI (AI Second Brain)"</strong>.` },
            { title: 'Programe normalmente', desc: `Peça qualquer tarefa — até um formulário simples sem ler nenhum <code>.md</code>. O proxy escuta os eventos <code>usage_update</code> sem interferir nas respostas.` },
            { title: 'Acompanhe o gasto real ao vivo', desc: `Tokens e custo em USD aparecem como consumo <strong>Medido</strong> na <strong>Economia de IA</strong> — mesmo com o Cockpit fechado.` }
        ];
    }
    if (id === 'jetbrains-acp') {
        return isEn ? [
            { title: 'Configure JetBrains once (Global)', desc: `Click <strong>"Configure automatically"</strong> below to merge <code>agent_servers</code> into <code>${fileLabel}</code> (strict JSON + <code>.bak</code> backup). Works automatically for <strong>all projects</strong> via workspace folder detection.` },
            { title: 'Select agent in IntelliJ / Rider', desc: `Open your JetBrains IDE → AI Assistant / ACP Agents → select <strong>"Claude Code (AI Second Brain)"</strong> or <strong>"Gemini CLI (AI Second Brain)"</strong>.` },
            { title: 'Captures EVERY prompt', desc: `Listens passively to official ACP <code>usage_update</code> notifications for real tokens and cumulative USD cost.` },
            { title: 'Live in AI Economy', desc: `Metrics stay 100% local in <code>.brain-telemetry/</code> with zero prompts or source code stored.` }
        ] : [
            { title: 'Configure o JetBrains 1 vez (Global)', desc: `Clique em <strong>"Configurar automaticamente"</strong> abaixo para mesclar <code>agent_servers</code> em <code>${fileLabel}</code> (JSON estrito + backup <code>.bak</code>). Vale para <strong>todos os projetos</strong> automaticamente pela pasta aberta.` },
            { title: 'Selecione no IntelliJ / Rider', desc: `Abra sua IDE JetBrains → AI Assistant / ACP Agents → escolha <strong>"Claude Code (AI Second Brain)"</strong> ou <strong>"Gemini CLI (AI Second Brain)"</strong>.` },
            { title: 'Captura TODO prompt de código', desc: `Escuta passivamente as notificações oficiais <code>usage_update</code> do ACP medindo tokens e custo reais.` },
            { title: 'Ao vivo na Economia de IA', desc: `Tudo fica 100% local em <code>.brain-telemetry/</code> sem gravar prompts ou código-fonte.` }
        ];
    }
    return isEn ? [
        { title: 'Copy the ACP JSON or CLI command', desc: `Open the <strong>JSON / Command</strong> tab (or click <strong>"Copy ACP JSON"</strong> below). <em>Using Zed or JetBrains? Select them above for 1-click auto setup!</em>` },
        { title: 'Paste into your ACP editor', desc: `Paste into your ACP-compatible editor or plugin (Neovim, VS Code ACP extension, or custom terminal client).` },
        { title: 'Captures EVERY coding prompt', desc: `<code>brain-acp-proxy.js</code> wraps the agent transparently via <code>stdio</code> and listens passively to <code>usage_update</code>.` },
        { title: 'Live in AI Economy', desc: `Deltas are saved locally to <code>.brain-telemetry/</code> as <strong>Measured</strong> consumption — even with this Cockpit closed.` }
    ] : [
        { title: 'Copie o JSON ou comando CLI', desc: `Abra a aba <strong>JSON / Comando</strong> (ou clique em <strong>"Copiar JSON ACP"</strong> abaixo). <em>Usa Zed ou JetBrains? Selecione-os acima para configurar em 1 clique!</em>` },
        { title: 'Cole no seu editor ACP', desc: `Cole nas configurações do seu editor/plugin compatível com ACP (Neovim, extensão ACP no VS Code ou cliente CLI).` },
        { title: 'Captura TODO prompt de código', desc: `O <code>brain-acp-proxy.js</code> envolve o agente via <code>stdio</code> sem alterar respostas e escuta passivamente <code>usage_update</code>.` },
        { title: 'Ao vivo na Economia de IA', desc: `Os deltas são gravados localmente em <code>.brain-telemetry/</code> como consumo <strong>Medido</strong> — mesmo com o Cockpit fechado.` }
    ];
}

function renderIdeAcpModalContent() {
    const inner = document.getElementById('ideMcpDialogInner');
    if (!inner || !ideMcpModalState.acpData) return;

    const isEn = getActiveCockpitLang() === 'en';
    const d = ideMcpModalState.acpData;
    const projects = d.projects || [];
    const presets = d.presets || {};
    const presetList = Object.values(presets);
    const activePreset = presets[ideMcpModalState.selectedAcpId] || presetList[0];
    const configuredInfo = (d.configuredFiles || {})[activePreset?.id] || { configured: false, canAutoWrite: Boolean(activePreset?.canAutoWrite) };
    const jsonPreview = activePreset
        ? ((activePreset.supportsComments ? '// Configurado pelo AI Second Brain (Proxy ACP local — zero prompts gravados)\n' : '') + JSON.stringify(activePreset.config, null, 2))
        : '{}';
    const cmdLine = activePreset?.commandLine || '';
    const tel = d.telemetry || {};
    const tab = ideMcpModalState.activeTab || 'steps';

    const projectOptionsHtml = projects.map(p => {
        const isSel = p === ideMcpModalState.selectedProject;
        return `
            <button type="button" class="ide-mcp-select-option ${isSel ? 'active' : ''}" role="option" aria-selected="${isSel ? 'true' : 'false'}" onclick="changeIdeMcpProject('${escapeHtml(p)}')">
                <span class="ide-mcp-select-trigger-main">
                    <span class="ide-mcp-select-text">
                        <span class="ide-mcp-select-name">${escapeHtml(p)}</span>
                    </span>
                </span>
                <span class="ide-mcp-select-right">${isSel ? `<span style="color:#38bdf8;font-weight:700;">●</span>` : ''}</span>
            </button>
        `;
    }).join('');

    const acpOptionsHtml = presetList.map(p => {
        const isSel = p.id === activePreset?.id;
        const isCfg = Boolean((d.configuredFiles || {})[p.id]?.configured);
        return `
            <button type="button" class="ide-mcp-select-option ${isSel ? 'active' : ''}" role="option" aria-selected="${isSel ? 'true' : 'false'}" onclick="selectIdeAcpPreset('${escapeHtml(p.id)}')">
                <span class="ide-mcp-select-trigger-main">
                    <span class="ide-mcp-select-text">
                        <span class="ide-mcp-select-name">${escapeHtml(p.name)}</span>
                        <span class="ide-mcp-select-sub">${escapeHtml(p.configFile || '')}</span>
                    </span>
                </span>
                <span class="ide-mcp-select-right">
                    ${isCfg ? `<span class="ide-mcp-configured-tag">✓ ${p.isGlobal ? (isEn ? 'Ready (Global)' : 'Configurado (Global)') : (isEn ? 'Ready' : 'Configurado')}</span>` : ''}
                    ${isSel ? `<span style="color:#38bdf8;font-weight:700;">●</span>` : ''}
                </span>
            </button>
        `;
    }).join('');

    const acpSteps = getIdeAcpStepsForPreset(activePreset, isEn);

    const feedbackHtml = ideMcpModalState.feedback ? `
        <div class="ide-mcp-status-msg ${ideMcpModalState.feedback.ok ? 'ok' : 'err'}">
            ${ideMcpModalState.feedback.html}
        </div>
    ` : '';

    let tabPanelHtml = '';
    if (tab === 'json') {
        tabPanelHtml = `
            <div class="ide-mcp-cli-box">
                <div class="ide-mcp-code-header">
                    <span class="ide-mcp-code-meta"><span>⌨️ ${isEn ? 'CLI Wrapper Command' : 'Comando Wrapper CLI'}</span></span>
                    <button type="button" class="usage-btn" onclick="copyIdeAcpCommand()">📋 ${isEn ? 'Copy command' : 'Copiar comando'}</button>
                </div>
                <pre class="ide-mcp-cli-line" id="ideAcpCmdPreview">${escapeHtml(cmdLine)}</pre>
            </div>
            <div class="ide-mcp-code-wrap">
                <div class="ide-mcp-code-header">
                    <span class="ide-mcp-code-meta">
                        <span>📄 ${escapeHtml(activePreset?.configFile || 'acp.json')}</span>
                        <span class="usage-badge info">${activePreset?.supportsComments ? 'JSONC · Safe merge' : 'ACP stdio'}</span>
                    </span>
                    <button type="button" class="usage-btn" onclick="copyIdeMcpJson()">📋 ${isEn ? 'Copy JSON' : 'Copiar JSON'}</button>
                </div>
                <pre class="ide-mcp-code" id="ideMcpJsonPreview">${escapeHtml(jsonPreview)}</pre>
            </div>
        `;
    } else if (tab === 'tracking') {
        tabPanelHtml = `
            <div class="ide-mcp-track-grid">
                <div class="ide-mcp-track-card positive">
                    <div class="ide-mcp-track-title">✅ ${isEn ? 'Measured real coding tokens & cost (ACP)' : 'Tokens e custo reais de codificação (ACP)'}</div>
                    ${isEn
                        ? 'Captures official ACP <code>session/update</code> (<code>usage_update</code>) deltas per session: exact tokens consumed in the context window and cumulative USD cost across every coding prompt — even when no <code>.md</code> contract is queried.'
                        : 'Captura os deltas oficiais de <code>session/update</code> (<code>usage_update</code>) por sessão: tokens exatos consumidos e custo acumulado em USD de todo prompt de codificação — mesmo quando nenhum contrato <code>.md</code> é consultado.'}
                </div>
                <div class="ide-mcp-track-card info">
                    <div class="ide-mcp-track-title">ℹ️ ${isEn ? 'When to use MCP vs ACP?' : 'Quando usar MCP vs ACP?'}</div>
                    ${isEn
                        ? 'Use <strong>MCP</strong> in all IDEs (including GitHub Copilot in VS Code / Visual Studio Pro) for surgical context and savings. Add <strong>ACP</strong> when coding with open ACP agents (Claude Code, Gemini CLI, Codex CLI, Zed, JetBrains) to also track raw coding spend.'
                        : 'Use <strong>MCP</strong> em todas as IDEs (inclusive GitHub Copilot no VS Code / Visual Studio Pro) para contexto cirúrgico e economia. Use <strong>ACP</strong> com agentes abertos compatíveis (Claude Code, Gemini CLI, Codex CLI, Zed, JetBrains) para medir também o gasto bruto de código.'}
                </div>
            </div>
        `;
    } else {
        tabPanelHtml = `
            <div class="ide-mcp-steps-box">
                <div class="ide-mcp-code-header">
                    <span class="ide-mcp-code-meta">
                        <span>🧭 ${isEn ? 'Quick Guide' : 'Guia rápido'} · ${escapeHtml(activePreset?.name || '')}</span>
                    </span>
                    <div style="display:inline-flex;align-items:center;gap:8px;">
                        <button type="button" class="ide-mcp-learn-btn" onclick="openAcpLearnMoreModal()"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>${isEn ? 'First time with ACP? Learn more' : '1ª vez com ACP? Saber mais'}</button>
                        <span class="usage-badge info">${acpSteps.length} ${isEn ? 'steps' : 'passos'}</span>
                    </div>
                </div>
                <div class="ide-mcp-stepper-grid">
                    ${acpSteps.map((s, idx) => `
                        <div class="ide-mcp-step-card">
                            <div class="ide-mcp-step-badge">${idx + 1}</div>
                            <div>
                                <div class="ide-mcp-step-card-title">${escapeHtml(s.title)}</div>
                                <div class="ide-mcp-step-card-desc">${s.desc}</div>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    }

    const acpConnected = Boolean(tel.connected && tel.totalEvents > 0);
    const liveLabel = acpConnected
        ? (isEn ? `ACP Active · ${formatCompactTokens(tel.totalTokens)} tok` : `ACP Ativo · ${formatCompactTokens(tel.totalTokens)} tok`)
        : (isEn ? 'Waiting for 1st ACP event' : 'Aguardando 1º evento ACP');

    const footerActionsHtml = activePreset?.canAutoWrite ? `
        ${configuredInfo.configured ? `
            <button type="button" class="ide-mcp-danger-btn" onclick="removeIdeAcpConfigNow()" ${ideMcpModalState.saving ? 'disabled' : ''}>
                🗑️ ${isEn ? 'Remove ACP' : 'Remover ACP'}
            </button>
        ` : ''}
        <button type="button" class="ide-mcp-primary-btn emerald ${configuredInfo.configured ? 'configured' : ''}" onclick="applyIdeAcpConfigNow()" ${ideMcpModalState.saving ? 'disabled' : ''}>
            ${ideMcpModalState.saving
                ? (isEn ? '⏳ Saving...' : '⏳ Gravando...')
                : (configuredInfo.configured
                    ? (isEn ? '✓ Update configuration' : '✓ Atualizar configuração')
                    : (isEn ? '⚡ Configure automatically' : '⚡ Configurar automaticamente'))}
        </button>
    ` : `
        <button type="button" class="ide-mcp-primary-btn emerald" onclick="copyIdeAcpJsonDirect()">
            📋 ${isEn ? 'Copy ACP JSON' : 'Copiar JSON ACP'}
        </button>
    `;

    inner.onclick = closeIdeMcpDropdownIfOutside;
    inner.innerHTML = `
        <div class="usage-help-header">
            <div>
                <div class="usage-help-kicker">${isEn ? 'LOCAL ACP PROXY · ZERO DEPENDENCIES' : 'PROXY ACP LOCAL · ZERO DEPENDÊNCIAS'}</div>
                <h3 class="usage-help-title">${isEn ? 'Connect your IDE to AI Second Brain' : 'Conectar sua IDE ao AI Second Brain'}</h3>
                <p class="usage-help-subtitle">
                    ${isEn
                        ? 'Measure real coding tokens and cost from ACP-compatible agents (Zed, JetBrains, Claude Code, Gemini CLI, Codex CLI).'
                        : 'Meça tokens e custo reais de codificação em agentes compatíveis com ACP (Zed, JetBrains, Claude Code, Gemini CLI, Codex CLI).'}
                </p>
            </div>
            <div class="ide-mcp-header-right">
                <span class="ide-mcp-live-pill ${acpConnected ? 'connected' : ''}">
                    <span class="ide-mcp-live-dot"></span>
                    ${escapeHtml(liveLabel)}
                </span>
                <button type="button" class="usage-help-close" onclick="closeIdeMcpModal()" aria-label="Close">✕</button>
            </div>
        </div>

        <div class="ide-mcp-body">
            <div class="ide-mcp-mode-bar" role="tablist" aria-label="${isEn ? 'Integration protocol' : 'Protocolo de integração'}">
                <button type="button" class="ide-mcp-mode-btn" onclick="setIdeMcpModalMode('mcp')">
                    <span>MCP · ${isEn ? 'Context & Savings' : 'Contexto & Economia'}</span>
                    <span class="ide-mcp-mode-tag">${isEn ? 'All IDEs' : 'Todas as IDEs'}</span>
                </button>
                <button type="button" class="ide-mcp-mode-btn active" onclick="setIdeMcpModalMode('acp')">
                    <span>ACP · ${isEn ? 'Real Coding Tokens' : 'Consumo Real de Código'}</span>
                    <span class="ide-mcp-mode-tag">Zed / JetBrains / CLI</span>
                </button>
            </div>

            <div class="ide-mcp-top-grid">
                <div>
                    <div class="ide-mcp-step-label"><span class="ide-mcp-step-num">1</span> ${isEn ? 'Project' : 'Projeto'}</div>
                    <div class="ide-mcp-select-wrap ${ideMcpModalState.openDropdown === 'project' ? 'open' : ''}" id="ideMcpProjectWrap">
                        <button type="button" class="ide-mcp-select-trigger" aria-haspopup="listbox" aria-expanded="${ideMcpModalState.openDropdown === 'project' ? 'true' : 'false'}" onclick="toggleIdeMcpDropdown('project', event)" ${projects.length === 0 ? 'disabled' : ''}>
                            <span class="ide-mcp-select-trigger-main">
                                <span class="ide-mcp-select-text">
                                    <span class="ide-mcp-select-name">${escapeHtml(ideMcpModalState.selectedProject || (isEn ? 'No project created yet' : 'Nenhum projeto criado ainda'))}</span>
                                    <span class="ide-mcp-select-sub" title="${escapeHtml(d.projectRealPath || '')}">${escapeHtml(d.projectRealPath || '')}</span>
                                </span>
                            </span>
                            <span class="ide-mcp-select-right"><span class="ide-mcp-select-chevron" aria-hidden="true">▼</span></span>
                        </button>
                        <div class="ide-mcp-select-menu" role="listbox">${projectOptionsHtml}</div>
                    </div>
                </div>

                <div>
                    <div class="ide-mcp-step-label"><span class="ide-mcp-step-num">2</span> ${isEn ? 'ACP Editor or Agent' : 'Editor ou Agente ACP'}</div>
                    <div class="ide-mcp-select-wrap ${ideMcpModalState.openDropdown === 'ide' ? 'open' : ''}" id="ideMcpSelectWrap">
                        <button type="button" class="ide-mcp-select-trigger" aria-haspopup="listbox" aria-expanded="${ideMcpModalState.openDropdown === 'ide' ? 'true' : 'false'}" onclick="toggleIdeMcpDropdown('ide', event)">
                            <span class="ide-mcp-select-trigger-main">
                                <span class="ide-mcp-select-text">
                                    <span class="ide-mcp-select-name">${escapeHtml(activePreset?.name || '')}</span>
                                    <span class="ide-mcp-select-sub">${escapeHtml(activePreset?.configFile || '')}</span>
                                </span>
                            </span>
                            <span class="ide-mcp-select-right">
                                ${configuredInfo.configured ? `<span class="ide-mcp-configured-tag">✓ ${activePreset?.isGlobal ? (isEn ? 'Ready (Global)' : 'Configurado (Global)') : (isEn ? 'Ready' : 'Configurado')}</span>` : ''}
                                <span class="ide-mcp-select-chevron" aria-hidden="true">▼</span>
                            </span>
                        </button>
                        <div class="ide-mcp-select-menu" role="listbox">${acpOptionsHtml}</div>
                    </div>
                </div>
            </div>

            ${feedbackHtml}

            <div class="ide-mcp-tabs-shell">
                <div class="ide-mcp-tabs-bar" role="tablist">
                    <button type="button" role="tab" aria-selected="${tab === 'steps' ? 'true' : 'false'}" class="ide-mcp-tab-btn ${tab === 'steps' ? 'active' : ''}" onclick="setIdeMcpActiveTab('steps')">
                        🧭 ${isEn ? 'Step by step' : 'Passo a passo'}
                    </button>
                    <button type="button" role="tab" aria-selected="${tab === 'json' ? 'true' : 'false'}" class="ide-mcp-tab-btn ${tab === 'json' ? 'active' : ''}" onclick="setIdeMcpActiveTab('json')">
                        📄 ${isEn ? 'JSON / Command' : 'JSON / Comando'}
                    </button>
                    <button type="button" role="tab" aria-selected="${tab === 'tracking' ? 'true' : 'false'}" class="ide-mcp-tab-btn ${tab === 'tracking' ? 'active' : ''}" onclick="setIdeMcpActiveTab('tracking')">
                        💡 ${isEn ? 'What gets tracked?' : 'O que é contabilizado?'}
                    </button>
                </div>
                <div class="ide-mcp-tab-panel" role="tabpanel">${tabPanelHtml}</div>
            </div>
        </div>

        <div class="ide-mcp-footer">
            <div class="ide-mcp-footer-meta">
                <span>🔒 ${isEn ? '100% local · Zero prompts or source code stored · Works even with Cockpit closed' : '100% local · Nenhum prompt ou código-fonte é gravado · Funciona mesmo com o Cockpit fechado'}</span>
            </div>
            <div class="ide-mcp-footer-actions">
                ${footerActionsHtml}
            </div>
        </div>
    `;
}

async function applyIdeAcpConfigNow() {
    const isEn = getActiveCockpitLang() === 'en';
    if (ideMcpModalState.saving) return;
    ideMcpModalState.saving = true;
    ideMcpModalState.feedback = null;
    renderIdeAcpModalContent();

    try {
        const res = await fetch('/api/ide/acp/configure', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                project: ideMcpModalState.selectedProject,
                ideId: ideMcpModalState.selectedAcpId
            })
        });
        const rawText = await res.text();
        let result = null;
        try { result = JSON.parse(rawText); } catch (_) {}
        if (!res.ok || !result || !result.success) {
            if (res.status === 404) {
                throw new Error(isEn
                    ? 'Route /api/ide/acp/configure not found (HTTP 404). Please restart the local AI Second Brain server.'
                    : 'Rota /api/ide/acp/configure não encontrada (HTTP 404). Reinicie o servidor local do AI Second Brain.');
            }
            throw new Error((result && result.error) || `HTTP ${res.status}`);
        }
        ideMcpModalState.saving = false;
        ideMcpModalState.feedback = {
            ok: true,
            html: isEn
                ? `✅ <strong>Done!</strong> Saved <code>${escapeHtml(result.file)}</code>${result.backupCreated ? ' (backup <code>.ai-second-brain.bak</code> created)' : ''}. Open your editor and select <strong>"Claude Code (AI Second Brain)"</strong> or <strong>"Gemini CLI (AI Second Brain)"</strong> in the chat!`
                : `✅ <strong>Pronto!</strong> Arquivo <code>${escapeHtml(result.file)}</code> configurado${result.backupCreated ? ' (backup <code>.ai-second-brain.bak</code> criado)' : ''}. Agora abra o editor e selecione <strong>"Claude Code (AI Second Brain)"</strong> ou <strong>"Gemini CLI (AI Second Brain)"</strong> no chat!`
        };
        await fetchAndRenderIdeMcpModal();
    } catch (err) {
        ideMcpModalState.saving = false;
        ideMcpModalState.feedback = { ok: false, html: `⚠️ ${escapeHtml(err.message)}` };
        renderIdeAcpModalContent();
    }
}

async function removeIdeAcpConfigNow() {
    const isEn = getActiveCockpitLang() === 'en';
    if (ideMcpModalState.saving || !ideMcpModalState.acpData) return;

    const activePreset = (ideMcpModalState.acpData.presets || {})[ideMcpModalState.selectedAcpId];
    const ideName = activePreset?.name || ideMcpModalState.selectedAcpId;
    const fileLabel = activePreset?.configFile || 'acp.json';

    const confirmed = await showBrainConfirm({
        title: isEn ? 'Remove ACP proxy integration?' : 'Remover integração ACP?',
        badge: isEn ? 'SAFE REMOVAL' : 'REMOÇÃO SEGURA',
        icon: '🗑️',
        danger: true,
        confirmText: isEn ? 'Remove ACP' : 'Remover ACP',
        cancelText: isEn ? 'Cancel' : 'Cancelar',
        message: isEn
            ? `This will remove only the <strong>AI Second Brain</strong> entries from <code>${escapeHtml(fileLabel)}</code> (${escapeHtml(ideName)}).<br><br>All your other editor settings, other ACP agents, and recorded AI Economy history will be preserved.`
            : `Esta ação removerá apenas as entradas do <strong>AI Second Brain</strong> de <code>${escapeHtml(fileLabel)}</code> (${escapeHtml(ideName)}).<br><br>Todas as demais configurações do editor, outros agentes ACP e seu histórico de Economia de IA serão preservados.`
    });

    if (!confirmed) return;

    ideMcpModalState.saving = true;
    ideMcpModalState.feedback = null;
    renderIdeAcpModalContent();

    try {
        const res = await fetch('/api/ide/acp/remove', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                project: ideMcpModalState.selectedProject,
                ideId: ideMcpModalState.selectedAcpId
            })
        });
        const rawText = await res.text();
        let result = null;
        try { result = JSON.parse(rawText); } catch (_) {}
        if (!res.ok || !result || !result.success) {
            if (res.status === 404) {
                throw new Error(isEn
                    ? 'Route /api/ide/acp/remove not found (HTTP 404). Please restart the local AI Second Brain server.'
                    : 'Rota /api/ide/acp/remove não encontrada (HTTP 404). Reinicie o servidor local do AI Second Brain.');
            }
            throw new Error((result && result.error) || `HTTP ${res.status}`);
        }
        ideMcpModalState.saving = false;
        ideMcpModalState.feedback = {
            ok: true,
            html: isEn
                ? `✅ <strong>Removed!</strong> AI Second Brain ACP entries removed from <code>${escapeHtml(result.file)}</code> while preserving your other settings.`
                : `✅ <strong>Removido!</strong> Entradas ACP do AI Second Brain removidas de <code>${escapeHtml(result.file)}</code> preservando suas demais configurações.`
        };
        await fetchAndRenderIdeMcpModal();
    } catch (err) {
        ideMcpModalState.saving = false;
        ideMcpModalState.feedback = { ok: false, html: `⚠️ ${escapeHtml(err.message)}` };
        renderIdeAcpModalContent();
    }
}

async function copyIdeAcpJsonDirect() {
    const isEn = getActiveCockpitLang() === 'en';
    const activePreset = (ideMcpModalState.acpData?.presets || {})[ideMcpModalState.selectedAcpId];
    if (!activePreset) return;
    try {
        await navigator.clipboard.writeText(JSON.stringify(activePreset.config, null, 2));
        ideMcpModalState.feedback = {
            ok: true,
            html: isEn ? '📋 ACP JSON copied! Paste it into your editor ACP config.' : '📋 JSON ACP copiado! Cole nas configurações ACP do seu editor.'
        };
        renderIdeAcpModalContent();
    } catch (_) {
        ideMcpModalState.feedback = {
            ok: false,
            html: isEn ? 'Could not copy automatically — open the JSON / Command tab to copy.' : 'Não foi possível copiar automaticamente — abra a aba JSON / Comando para copiar.'
        };
        renderIdeAcpModalContent();
    }
}

async function copyIdeAcpCommand() {
    const isEn = getActiveCockpitLang() === 'en';
    const activePreset = (ideMcpModalState.acpData?.presets || {})[ideMcpModalState.selectedAcpId];
    if (!activePreset?.commandLine) return;
    try {
        await navigator.clipboard.writeText(activePreset.commandLine);
        ideMcpModalState.feedback = {
            ok: true,
            html: isEn ? '📋 CLI command copied!' : '📋 Comando CLI copiado!'
        };
        renderIdeAcpModalContent();
    } catch (_) {}
}

async function changeIdeMcpProject(projectName) {
    ideMcpModalState.selectedProject = projectName;
    ideMcpModalState.openDropdown = null;
    ideMcpModalState.feedback = null;
    await fetchAndRenderIdeMcpModal();
}

async function applyIdeMcpConfigNow() {
    const isEn = getActiveCockpitLang() === 'en';
    if (!ideMcpModalState.selectedProject || ideMcpModalState.saving) return;
    ideMcpModalState.saving = true;
    ideMcpModalState.feedback = null;
    renderIdeMcpModalContent();

    try {
        const res = await fetch('/api/ide/mcp/configure', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                project: ideMcpModalState.selectedProject,
                ideId: ideMcpModalState.selectedIdeId
            })
        });
        const rawText = await res.text();
        let result = null;
        try { result = JSON.parse(rawText); } catch (_) {}
        if (!res.ok || !result || !result.success) {
            if (res.status === 404) {
                throw new Error(isEn
                    ? 'Route /api/ide/mcp/configure not found (HTTP 404). Please restart the local AI Second Brain server.'
                    : 'Rota /api/ide/mcp/configure não encontrada (HTTP 404). Reinicie o servidor local do AI Second Brain (feche e abra o start-brain.bat / server.js).');
            }
            throw new Error((result && result.error) || `HTTP ${res.status}: ${rawText.slice(0, 120)}`);
        }
        ideMcpModalState.saving = false;
        ideMcpModalState.feedback = {
            ok: true,
            html: isEn
                ? `✅ <strong>Done!</strong> Saved <code>${escapeHtml(result.file)}</code>${result.merged ? ' (merged with existing servers)' : ''} and updated your project bridge. Open the project in your IDE and start coding!`
                : `✅ <strong>Pronto!</strong> Arquivo <code>${escapeHtml(result.file)}</code> gravado${result.merged ? ' (mesclado com seus servidores existentes)' : ''} e ponte do projeto atualizada. Agora é só abrir o projeto na sua IDE e programar normalmente!`
        };
        await fetchAndRenderIdeMcpModal();
    } catch (err) {
        ideMcpModalState.saving = false;
        ideMcpModalState.feedback = {
            ok: false,
            html: `⚠️ ${escapeHtml(err.message)}`
        };
        renderIdeMcpModalContent();
    }
}

async function removeIdeMcpConfigNow() {
    const isEn = getActiveCockpitLang() === 'en';
    if (!ideMcpModalState.selectedProject || ideMcpModalState.saving || !ideMcpModalState.data) return;

    const activePreset = (ideMcpModalState.data.presets || {})[ideMcpModalState.selectedIdeId];
    const ideName = activePreset?.name || ideMcpModalState.selectedIdeId;
    const fileRel = activePreset?.file || '.mcp.json';
    const bridgeFile = activePreset?.bridgeFile || '';

    const confirmed = await showBrainConfirm({
        title: isEn ? 'Remove MCP integration?' : 'Remover integração MCP?',
        badge: isEn ? 'SAFE REMOVAL' : 'REMOÇÃO SEGURA',
        icon: '🗑️',
        danger: true,
        confirmText: isEn ? 'Remove MCP' : 'Remover MCP',
        cancelText: isEn ? 'Cancel' : 'Cancelar',
        message: isEn
            ? `This will remove only the <strong>ai-second-brain</strong> entry from <code>${escapeHtml(fileRel)}</code> in project <strong>${escapeHtml(ideMcpModalState.selectedProject)}</strong> (${escapeHtml(ideName)}).<br><br>Other MCP servers in that file, your <code>${escapeHtml(bridgeFile || 'bridge')}</code> file, and your recorded AI Economy history will be preserved.`
            : `Esta ação removerá apenas a entrada <strong>ai-second-brain</strong> de <code>${escapeHtml(fileRel)}</code> no projeto <strong>${escapeHtml(ideMcpModalState.selectedProject)}</strong> (${escapeHtml(ideName)}).<br><br>Outros servidores MCP do arquivo, a ponte <code>${escapeHtml(bridgeFile || '.md')}</code> e seu histórico de Economia de IA serão preservados.`
    });

    if (!confirmed) return;

    ideMcpModalState.saving = true;
    ideMcpModalState.feedback = null;
    renderIdeMcpModalContent();

    try {
        const res = await fetch('/api/ide/mcp/remove', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                project: ideMcpModalState.selectedProject,
                ideId: ideMcpModalState.selectedIdeId
            })
        });
        const rawText = await res.text();
        let result = null;
        try { result = JSON.parse(rawText); } catch (_) {}
        if (!res.ok || !result || !result.success) {
            if (res.status === 404) {
                throw new Error(isEn
                    ? 'Route /api/ide/mcp/remove not found (HTTP 404). Please restart the local AI Second Brain server.'
                    : 'Rota /api/ide/mcp/remove não encontrada (HTTP 404). Reinicie o servidor local do AI Second Brain (feche e abra o start-brain.bat / server.js).');
            }
            throw new Error((result && result.error) || `HTTP ${res.status}: ${rawText.slice(0, 120)}`);
        }
        ideMcpModalState.saving = false;
        ideMcpModalState.feedback = {
            ok: true,
            html: isEn
                ? `✅ <strong>Removed!</strong> ${result.fileDeleted ? `Deleted empty file <code>${escapeHtml(result.file)}</code>.` : `Removed <code>ai-second-brain</code> from <code>${escapeHtml(result.file)}</code> while preserving your other MCP servers.`}`
                : `✅ <strong>Removido!</strong> ${result.fileDeleted ? `Arquivo vazio <code>${escapeHtml(result.file)}</code> removido com segurança.` : `Entrada <code>ai-second-brain</code> removida de <code>${escapeHtml(result.file)}</code> preservando seus outros servidores MCP.`}`
        };
        await fetchAndRenderIdeMcpModal();
    } catch (err) {
        ideMcpModalState.saving = false;
        ideMcpModalState.feedback = {
            ok: false,
            html: `⚠️ ${escapeHtml(err.message)}`
        };
        renderIdeMcpModalContent();
    }
}

async function copyIdeMcpJson() {
    const isEn = getActiveCockpitLang() === 'en';
    const pre = document.getElementById('ideMcpJsonPreview');
    if (!pre) return;
    const rerender = () => {
        if (ideMcpModalState.mode === 'acp') renderIdeAcpModalContent();
        else renderIdeMcpModalContent();
    };
    try {
        await navigator.clipboard.writeText(pre.textContent || '');
        ideMcpModalState.feedback = {
            ok: true,
            html: isEn ? '📋 JSON copied to clipboard!' : '📋 JSON copiado para a área de transferência!'
        };
        rerender();
    } catch (_) {
        ideMcpModalState.feedback = {
            ok: false,
            html: isEn ? 'Could not access clipboard — please select and copy the JSON manually.' : 'Não foi possível copiar automaticamente — selecione e copie o JSON acima.'
        };
        rerender();
    }
}

function updateUsageMiniWidgetFromSummary(summary) {
    const pill = document.getElementById('btnUsageMiniPill');
    const txt = document.getElementById('usageMiniPillText');
    if (!pill || !txt || !summary) return;

    const isEn = getActiveCockpitLang() === 'en';
    const todayTok = summary.today?.tokens || 0;
    const eff = summary.totals?.efficiencyPct || 0;

    if (todayTok > 0) {
        txt.innerHTML = `<span class="usage-mini-tok">${formatCompactTokens(todayTok)}</span><span class="usage-mini-sep"> · </span><span>${eff}%</span>`;
        pill.title = isEn
            ? `AI Economy: ${formatCompactTokens(todayTok)} tokens today · ${eff}% saved — click to open dashboard`
            : `Economia de IA: ${formatCompactTokens(todayTok)} tokens hoje · ${eff}% economizados — clique para abrir o painel`;
    } else if ((summary.totals?.savedTokens || 0) > 0) {
        txt.textContent = `${eff}%`;
        pill.title = isEn
            ? `AI Economy: ${eff}% efficiency — click to open dashboard`
            : `Economia de IA: ${eff}% de eficiência — clique para abrir o painel`;
    } else {
        txt.textContent = isEn ? 'Economy' : 'Economia';
        pill.title = isEn
            ? 'AI Consumption & Economy Dashboard (tokens, estimated cost, and JEV/Cache savings)'
            : 'Painel de Consumo & Economia de IA (tokens, custos estimados e economia JEV/Cache)';
    }

    pill.classList.toggle('budget-alert', !!(summary.budget && summary.budget.alertTriggered));
}

async function refreshUsageMiniWidget() {
    try {
        const clientTz = getClientTimeZone();
        const miniQs = new URLSearchParams({ period: '30d', ...(clientTz ? { tz: clientTz } : {}) }).toString();
        const res = await fetch(`/api/usage/summary?${miniQs}`);
        if (!res.ok) return;
        const summary = await res.json();
        if (summary && summary.success) {
            updateUsageMiniWidgetFromSummary(summary);
        }
    } catch (_) {}
}

function handleUsageTelemetryUpdated() {
    if (usageUiState.sseTimer) clearTimeout(usageUiState.sseTimer);
    usageUiState.sseTimer = setTimeout(() => {
        refreshUsageMiniWidget();
        if (currentView === 'ai-usage') {
            loadAndRenderUsageDashboard();
        }
    }, 450);
}

function openUsageMethodologyModal() {
    const isEn = getActiveCockpitLang() === 'en';
    const items = isEn ? [
        { icon: '🔥', title: 'Consumed tokens', tag: '🟢 Measured', tagTone: 'ok', desc: 'Read directly from the `usage` field returned by your AI provider on every API response.' },
        { icon: '♻️', title: 'Response Cache', tag: '🟢 Measured', tagTone: 'ok', desc: 'Counts the **exact tokens** of the original cached response avoided on cache hits.' },
        { icon: '🔬', title: 'Research Lab Reuse', tag: '🟢 Measured', tagTone: 'ok', desc: 'Counts the exact tokens saved in the `.md` frontmatter whenever an existing subtopic is reused.' },
        { icon: '⚡', title: 'JEV Decisions (0ms)', tag: '🟡 Estimated', tagTone: 'warn', desc: 'Uses a conservative average token count for the LLM stage avoided by local rules.' },
        { icon: '🎯', title: 'Surgical Context', tag: '🟡 Estimated', tagTone: 'warn', desc: 'Calculated conservatively as **(full matched doc chars − sent snippet chars) ÷ 4**.' },
        { icon: '💻', title: 'Connected IDE (MCP)', tag: '🟡 Estimated', tagTone: 'warn', desc: 'Measures surgical context delivered by `scripts/brain-mcp.js` vs. full project docs avoided. Closed IDEs (Copilot/Cursor) do not expose raw code-generation tokens.' },
        { icon: '⚡', title: 'IDE Coding Tokens (ACP)', tag: '🟢 Measured', tagTone: 'ok', desc: 'Captures incremental `usage_update` deltas (real tokens & USD cost) from ACP-compatible agents via `scripts/brain-acp-proxy.js`.' },
        { icon: '💵', title: 'Estimated Cost', tag: '🟡 Reference', tagTone: 'warn', desc: 'Calculated from your local editable unit price table in `config/ai-pricing.json`.' },
        { icon: '🔒', title: '100% Local Privacy', tag: 'Gitignored', tagTone: 'info', desc: 'Telemetry lives inside `.brain-telemetry/` (ignored by Git) and stores **zero prompts or source code**.' }
    ] : [
        { icon: '🔥', title: 'Tokens consumidos', tag: '🟢 Medido', tagTone: 'ok', desc: 'Lidos diretamente do campo `usage` retornado pelo seu provedor em cada resposta da API.' },
        { icon: '♻️', title: 'Cache de respostas', tag: '🟢 Medido', tagTone: 'ok', desc: 'Contabiliza os **tokens exatos** da resposta original evitada quando o cache local responde.' },
        { icon: '🔬', title: 'Reaproveitamento no Research Lab', tag: '🟢 Medido', tagTone: 'ok', desc: 'Contabiliza os tokens exatos gravados no frontmatter do `.md` quando um subtópico pronto é reaproveitado.' },
        { icon: '⚡', title: 'Decisões JEV (0ms)', tag: '🟡 Estimado', tagTone: 'warn', desc: 'Usa uma média conservadora de tokens da etapa de LLM que foi evitada por regras locais.' },
        { icon: '🎯', title: 'Contexto cirúrgico', tag: '🟡 Estimado', tagTone: 'warn', desc: 'Calculado de forma conservadora como **(caracteres completos − caracteres enviados) ÷ 4**.' },
        { icon: '💻', title: 'IDE Conectada (MCP)', tag: '🟡 Estimado', tagTone: 'warn', desc: 'Mede o contexto cirúrgico entregue por `scripts/brain-mcp.js` vs. leitura completa dos documentos. IDEs fechadas (Copilot/Cursor) não expõem tokens brutos de código.' },
        { icon: '⚡', title: 'Codificação na IDE (ACP)', tag: '🟢 Medido', tagTone: 'ok', desc: 'Captura deltas reais de `usage_update` (tokens e custo USD) em agentes compatíveis com ACP via `scripts/brain-acp-proxy.js`.' },
        { icon: '💵', title: 'Custo Estimado', tag: '🟡 Referência', tagTone: 'warn', desc: 'Calculado com base na sua tabela local editável de preços em `config/ai-pricing.json`.' },
        { icon: '🔒', title: 'Privacidade 100% local', tag: 'Ignorado no Git', tagTone: 'info', desc: 'A telemetria fica em `.brain-telemetry/` (no `.gitignore`) e guarda **zero prompts ou código-fonte**.' }
    ];

    showUsageHelpDialog(
        isEn ? 'How we calculate Consumption & Savings' : 'Como calculamos Consumo & Economia',
        items,
        isEn ? 'Transparent distinction between exact API measurements and conservative estimates.' : 'Separação transparente entre números exatos da API e estimativas conservadoras.'
    );
}

async function openUsageLocalPath(relPath, event) {
    if (event) {
        event.preventDefault();
        event.stopPropagation();
    }
    const isEn = getActiveCockpitLang() === 'en';
    try {
        const res = await fetch('/api/system/open-folder', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ path: relPath })
        });
        if (res.ok) {
            showToast(
                isEn ? `📂 Opened ${relPath} in file explorer.` : `📂 Aberto ${relPath} no explorador de arquivos.`,
                'info',
                3000
            );
            return;
        }
        if (res.status === 404 && relPath === '.brain-telemetry/cache') {
            showToast(
                isEn
                    ? '📂 Cache folder is still empty — it is created automatically on your first cached AI response.'
                    : '📂 A pasta de cache ainda está vazia — ela é criada automaticamente na primeira resposta salva em cache.',
                'info',
                4500
            );
            return;
        }
        const errData = await res.json().catch(() => ({}));
        showToast(errData.error || (isEn ? 'Could not open path.' : 'Não foi possível abrir o caminho.'), 'error', 4000);
    } catch (err) {
        showToast(err.message, 'error', 4000);
    }
}

async function openUsagePricingModal() {
    const isEn = getActiveCockpitLang() === 'en';
    let pricing = { brlRate: 5.5, monthlyBudgetUsd: 0, persistCache: true };
    try {
        const res = await fetch('/api/usage/pricing');
        if (res.ok) {
            const d = await res.json();
            if (d.pricing) pricing = d.pricing;
        }
    } catch (_) {}

    const existing = document.getElementById('usagePricingModal');
    if (existing) existing.remove();

    const closePricing = () => {
        const el = document.getElementById('usagePricingModal');
        if (el) el.remove();
        document.removeEventListener('keydown', onPricingEsc);
    };
    const onPricingEsc = (e) => { if (e.key === 'Escape') closePricing(); };
    document.addEventListener('keydown', onPricingEsc);

    const initRate = Number(pricing.brlRate ?? 5.5);
    const initBudget = Number(pricing.monthlyBudgetUsd ?? 0);

    const overlay = document.createElement('div');
    overlay.id = 'usagePricingModal';
    overlay.className = 'usage-help-overlay';
    overlay.onclick = (e) => { if (e.target === overlay) closePricing(); };
    overlay.innerHTML = `
        <div role="dialog" aria-modal="true" class="usage-help-dialog usage-pricing-dialog">
            <div class="usage-help-header">
                <div>
                    <div class="usage-help-kicker">${isEn ? 'SETTINGS · AI ECONOMY' : 'CONFIGURAÇÕES · ECONOMIA DE IA'}</div>
                    <h3 class="usage-help-title">⚙️ ${isEn ? 'Prices, Budget & Cache' : 'Preços, Orçamento & Cache'}</h3>
                    <p class="usage-help-subtitle">${isEn ? 'Customize exchange rate, monthly spending alert, and local persistent disk cache.' : 'Ajuste a cotação do dólar, o alerta de teto mensal e o cache persistente em disco.'}</p>
                </div>
                <button type="button" class="usage-help-close" aria-label="${isEn ? 'Close' : 'Fechar'}">✕</button>
            </div>
            <div class="usage-help-list">
                <div class="usage-pricing-grid">
                    <div class="usage-pricing-field">
                        <label class="usage-pricing-label" for="usageBrlRateInput">💱 ${isEn ? 'USD → BRL Exchange Rate' : 'Taxa USD → BRL'}</label>
                        <div class="usage-rate-row">
                            <input id="usageBrlRateInput" class="usage-pricing-input" type="number" step="0.01" min="0.1" value="${initRate}">
                            <button type="button" id="usageFetchFxBtn" class="usage-fx-btn" onclick="fetchLiveUsdBrlRate(this)" title="${isEn ? 'Fetch live USD → BRL rate (0 AI tokens, free public API)' : 'Buscar cotação atual do dólar (0 tokens de IA, API pública gratuita)'}">
                                🔄 ${isEn ? 'Live rate' : 'Cotação atual'}
                            </button>
                        </div>
                        <span id="usageBrlRateHelp" class="usage-pricing-help">${isEn ? 'Used when viewing costs in BRL.' : 'Usada ao alternar a exibição de custos para BRL.'}</span>
                    </div>
                    <label class="usage-pricing-field">
                        <span class="usage-pricing-label">🎯 ${isEn ? 'Monthly Budget Alert (USD)' : 'Teto de Orçamento Mensal (USD)'}</span>
                        <input id="usageBudgetUsdInput" class="usage-pricing-input" type="number" step="1" min="0" value="${initBudget}">
                        <span id="usageBudgetBrlPreview" class="usage-pricing-help"></span>
                    </label>
                </div>

                <div class="usage-pricing-toggle" onclick="if (event.target.tagName !== 'INPUT' && !event.target.closest('button')) { const cb = document.getElementById('usagePersistCacheInput'); if (cb) cb.checked = !cb.checked; }">
                    <input id="usagePersistCacheInput" type="checkbox" ${pricing.persistCache !== false ? 'checked' : ''}>
                    <div style="flex:1; min-width:0;">
                        <div class="usage-help-head" style="margin-bottom:4px;">
                            <span class="usage-help-item-title">💾 ${isEn ? 'Persistent disk cache' : 'Cache persistente em disco'}</span>
                            <span class="usage-help-tag ok">${isEn ? '0 tokens on repeats' : '0 tokens em repetições'}</span>
                        </div>
                        <p class="usage-help-desc" style="margin:0 0 8px;">
                            ${isEn
                                ? 'Saves AI responses locally in temporary JSON files. When the same prompt is repeated (even after restarting the server), the Brain reuses the saved answer in 0ms without spending new tokens. Already gitignored.'
                                : 'Salva localmente as respostas da IA em arquivos temporários. Quando o mesmo prompt for repetido (mesmo após reiniciar o servidor), o Cérebro reutiliza a resposta em 0ms sem gastar novos tokens — e a pasta já é ignorada pelo Git.'}
                        </p>
                        <div class="usage-pricing-path-row">
                            <span class="usage-pricing-help">${isEn ? 'Folder on disk:' : 'Pasta no disco:'}</span>
                            <button type="button" class="usage-path-link" onclick="openUsageLocalPath('.brain-telemetry/cache', event)" title="${isEn ? 'Open cache folder in file explorer' : 'Abrir pasta de cache no explorador de arquivos'}">
                                📂 .brain-telemetry/cache/ ↗
                            </button>
                        </div>
                    </div>
                </div>

                <div class="usage-help-note usage-pricing-note" style="margin-top:0;">
                    <span>📝 ${isEn ? 'Unit prices per model can also be customized directly in:' : 'Os preços unitários por modelo também podem ser editados diretamente em:'}</span>
                    <button type="button" class="usage-path-link" onclick="openUsageLocalPath('config/ai-pricing.json', event)" title="${isEn ? 'Reveal config/ai-pricing.json in file explorer' : 'Abrir config/ai-pricing.json no explorador de arquivos'}">
                        📄 config/ai-pricing.json ↗
                    </button>
                </div>
            </div>
            <div class="usage-help-footer" style="flex-wrap:wrap;">
                <button type="button" class="usage-btn" onclick="resetUsageHistoryNow()" style="border-color:rgba(239,68,68,0.42);color:#fca5a5;">🧹 ${isEn ? 'Clear History' : 'Limpar Histórico'}</button>
                <div style="display:flex;gap:8px;">
                    <button type="button" class="usage-btn usage-pricing-cancel">${isEn ? 'Cancel' : 'Cancelar'}</button>
                    <button type="button" class="usage-btn accent" onclick="saveUsagePricingSettings()">💾 ${isEn ? 'Save' : 'Salvar'}</button>
                </div>
            </div>
        </div>
    `;

    const updatePreview = () => {
        const rate = parseFloat(overlay.querySelector('#usageBrlRateInput')?.value || '5.5') || 5.5;
        const usd = parseFloat(overlay.querySelector('#usageBudgetUsdInput')?.value || '0') || 0;
        const prev = overlay.querySelector('#usageBudgetBrlPreview');
        if (!prev) return;
        if (usd <= 0) {
            prev.textContent = isEn ? '0 = alert disabled (warns at 80% when set).' : '0 = alerta desativado (avisa ao atingir 80%).';
        } else {
            const brl = (usd * rate).toFixed(2).replace('.', ',');
            prev.innerHTML = isEn
                ? `≈ <strong style="color:#34d399;">R$ ${brl}</strong> · warns at 80% (US$ ${(usd * 0.8).toFixed(2)})`
                : `≈ <strong style="color:#34d399;">R$ ${brl}</strong> · avisa em 80% (US$ ${(usd * 0.8).toFixed(2)})`;
        }
    };

    overlay.querySelector('.usage-help-close').onclick = closePricing;
    overlay.querySelector('.usage-pricing-cancel').onclick = closePricing;
    overlay.querySelector('#usageBrlRateInput').addEventListener('input', updatePreview);
    overlay.querySelector('#usageBudgetUsdInput').addEventListener('input', updatePreview);
    updatePreview();

    document.body.appendChild(overlay);
}

async function fetchLiveUsdBrlRate(btn) {
    const isEn = getActiveCockpitLang() === 'en';
    const input = document.getElementById('usageBrlRateInput');
    const help = document.getElementById('usageBrlRateHelp');
    if (!input) return;

    const origLabel = btn ? btn.innerHTML : '';
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = isEn ? '⏳ Fetching...' : '⏳ Buscando...';
    }

    try {
        const res = await fetch('/api/usage/fx-rate');
        const data = await res.json().catch(() => ({}));
        if (!res.ok || !data.success || !Number.isFinite(Number(data.rate))) {
            throw new Error(data.error || (isEn ? 'Could not fetch live exchange rate.' : 'Não foi possível obter a cotação agora.'));
        }
        const rate = Number(data.rate);
        input.value = rate.toFixed(2);
        input.dispatchEvent(new Event('input', { bubbles: true }));
        if (help) {
            const brlText = rate.toFixed(2).replace('.', ',');
            help.innerHTML = isEn
                ? `✅ <strong style="color:#34d399;">R$ ${brlText}</strong> · ${escapeHtml(data.source || 'FX API')} (${data.cached ? 'cached 5m' : 'live'})`
                : `✅ <strong style="color:#34d399;">R$ ${brlText}</strong> · ${escapeHtml(data.source || 'API de câmbio')} (${data.cached ? 'cache 5 min' : 'agora'})`;
        }
        showToast(
            isEn ? `💱 Live rate loaded: 1 USD = R$ ${rate.toFixed(2)} (${data.source})` : `💱 Cotação atual carregada: US$ 1 = R$ ${rate.toFixed(2).replace('.', ',')} (${data.source})`,
            'success',
            3500
        );
    } catch (err) {
        if (help) {
            help.textContent = isEn
                ? '⚠️ Offline or FX service unavailable — keeping your manual rate.'
                : '⚠️ Sem conexão ou serviço indisponível — mantendo sua taxa manual.';
        }
        showToast(err.message, 'info', 4000);
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = origLabel;
        }
    }
}

async function saveUsagePricingSettings() {
    const isEn = getActiveCockpitLang() === 'en';
    const brlRate = parseFloat(document.getElementById('usageBrlRateInput')?.value || '5.5');
    const monthlyBudgetUsd = parseFloat(document.getElementById('usageBudgetUsdInput')?.value || '0');
    const persistCache = !!document.getElementById('usagePersistCacheInput')?.checked;

    try {
        const res = await fetch('/api/usage/pricing', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ brlRate, monthlyBudgetUsd, persistCache })
        });
        if (!res.ok) throw new Error(isEn ? 'Failed to save settings.' : 'Falha ao salvar configurações.');
        document.getElementById('usagePricingModal')?.remove();
        showToast(isEn ? '✅ AI Economy settings saved!' : '✅ Configurações de Economia de IA salvas!', 'success', 3500);
        await loadAndRenderUsageDashboard();
    } catch (err) {
        showToast(err.message, 'error', 4500);
    }
}

function clearUsageCacheNow() {
    const isEn = getActiveCockpitLang() === 'en';
    const existing = document.getElementById('usageConfirmCacheModal');
    if (existing) existing.remove();

    const closeConfirm = () => {
        document.getElementById('usageConfirmCacheModal')?.remove();
        document.removeEventListener('keydown', onEsc);
    };
    const onEsc = (e) => { if (e.key === 'Escape') closeConfirm(); };
    document.addEventListener('keydown', onEsc);

    const overlay = document.createElement('div');
    overlay.id = 'usageConfirmCacheModal';
    overlay.className = 'usage-help-overlay';
    overlay.style.zIndex = '10110';
    overlay.onclick = (e) => { if (e.target === overlay) closeConfirm(); };
    overlay.innerHTML = `
        <div role="alertdialog" aria-modal="true" class="usage-help-dialog" style="width:min(540px, calc(100vw - 32px)); max-width:540px;">
            <div class="usage-help-header">
                <div>
                    <div class="usage-help-kicker" style="color:#fbbf24;">${isEn ? 'CONFIRM ACTION' : 'CONFIRMAR AÇÃO'}</div>
                    <h3 class="usage-help-title">🗑️ ${isEn ? 'Clear AI Response Cache?' : 'Limpar Cache de Respostas da IA?'}</h3>
                </div>
                <button type="button" class="usage-help-close" aria-label="${isEn ? 'Close' : 'Fechar'}">✕</button>
            </div>
            <div class="usage-help-list">
                <p class="usage-help-desc">
                    ${isEn
                        ? 'This clears temporary cached AI responses in RAM and <button type="button" class="usage-path-link" onclick="openUsageLocalPath(\'.brain-telemetry/cache\', event)" title="Open cache folder in file explorer">📂 .brain-telemetry/cache/ ↗</button> so repeated prompts generate fresh answers from the AI.'
                        : 'Isso apaga apenas as respostas temporárias em cache na RAM e em <button type="button" class="usage-path-link" onclick="openUsageLocalPath(\'.brain-telemetry/cache\', event)" title="Abrir pasta de cache no explorador de arquivos">📂 .brain-telemetry/cache/ ↗</button>, fazendo com que prompts repetidos gerem respostas novas da IA.'}
                </p>
                <div class="usage-help-note" style="margin-top:0;">
                    🛡️ ${isEn
                        ? '<strong>Safe action:</strong> never deletes your project or Research Lab <code class="usage-help-code">.md</code> files, your AI Economy history, or your API keys.'
                        : '<strong>Ação segura:</strong> nunca apaga seus arquivos <code class="usage-help-code">.md</code> de projetos ou do Research Lab, nem o histórico de economia ou suas chaves de API.'}
                </div>
            </div>
            <div class="usage-help-footer">
                <span class="usage-help-hint">${isEn ? 'Press Esc to cancel' : 'Pressione Esc para cancelar'}</span>
                <div style="display:flex; gap:8px;">
                    <button type="button" class="usage-btn usage-confirm-cancel">${isEn ? 'Cancel' : 'Cancelar'}</button>
                    <button type="button" class="usage-btn usage-confirm-ok" style="background:rgba(245,158,11,0.18);border-color:rgba(245,158,11,0.48);color:#fde68a;">🗑️ ${isEn ? 'Yes, Clear Cache' : 'Sim, Limpar Cache'}</button>
                </div>
            </div>
        </div>
    `;

    overlay.querySelector('.usage-help-close').onclick = closeConfirm;
    overlay.querySelector('.usage-confirm-cancel').onclick = closeConfirm;
    overlay.querySelector('.usage-confirm-ok').onclick = async () => {
        closeConfirm();
        try {
            const res = await fetch('/api/usage/cache/clear', { method: 'POST' });
            const data = await res.json();
            showToast(
                isEn
                    ? `🗑️ Cache cleared (${data.clearedMemory || 0} memory, ${data.clearedDisk || 0} disk).`
                    : `🗑️ Cache limpo (${data.clearedMemory || 0} memória, ${data.clearedDisk || 0} disco).`,
                'info',
                4000
            );
        } catch (err) {
            showToast(err.message, 'error', 4500);
        }
    };
    document.body.appendChild(overlay);
}

function exportUsageCsvNow() {
    if (typeof isLocalEnvironment === 'function' && !isLocalEnvironment() && usageUiState.lastSummary) {
        const s = usageUiState.lastSummary;
        const rows = [
            'timestamp,kind,strategy,provider,model,stage,project,tokens,cost_or_saved_usd',
            ...(s.recent || []).map(r => [
                r.ts || '',
                r.kind || '',
                r.strategy || r.recoveryType || '',
                r.provider || '',
                r.model || '',
                r.stage || '',
                r.project || '',
                r.kind === 'saving' ? (r.savedTokens || 0) : (r.totalTokens || 0),
                r.kind === 'saving' ? (r.savedCostUsd || 0) : (r.costUsd || 0)
            ].map(v => `"${String(v).replace(/"/g, '""')}"`).join(','))
        ];
        const blob = new Blob([rows.join('\n') + '\n'], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `ai-second-brain-usage-demo-${usageUiState.period}.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        return;
    }

    const clientTz = getClientTimeZone();
    const qs = new URLSearchParams({
        period: usageUiState.period,
        project: usageUiState.project,
        provider: usageUiState.provider,
        ...(clientTz ? { tz: clientTz } : {})
    }).toString();
    window.open(`/api/usage/export.csv?${qs}`, '_blank');
}

function syncHeroPortalLink() {
    const isEn = typeof getActiveCockpitLang === 'function' && getActiveCockpitLang() === 'en';
    const links = document.querySelectorAll('.js-portal-link');
    const href = isEn
        ? 'https://alfredorcamara.github.io/ai-second-brain-site/?lang=en'
        : 'https://alfredorcamara.github.io/ai-second-brain-site/';
    const title = isEn ? 'Open Official Portal & Blog ↗' : 'Abrir Portal Oficial & Blog ↗';
    links.forEach(el => {
        el.href = href;
        el.title = title;
    });

    const blogBase = isEn
        ? 'https://alfredorcamara.github.io/ai-second-brain-site/blog/en/'
        : 'https://alfredorcamara.github.io/ai-second-brain-site/blog/pt/';
    document.querySelectorAll('.js-blog-label').forEach(el => {
        el.textContent = isEn ? (el.dataset.en || el.textContent) : (el.dataset.pt || el.textContent);
    });
    document.querySelectorAll('.js-blog-link').forEach(el => {
        const slug = isEn ? el.dataset.enSlug : el.dataset.ptSlug;
        const label = isEn ? el.dataset.enText : el.dataset.ptText;
        if (slug) el.href = blogBase + slug;
        if (label) {
            const span = el.querySelector('span');
            if (span) span.textContent = label;
            el.title = label + ' ↗';
        }
    });
}

window.onCockpitLanguageChanged = function onCockpitLanguageChanged() {
    syncHeroPortalLink();
    if (window.VAULT && typeof window.VAULT._updateStatusBadge === 'function') {
        window.VAULT._updateStatusBadge();
    }
    if (usageUiState.lastSummary) {
        updateUsageMiniWidgetFromSummary(usageUiState.lastSummary);
        if (currentView === 'ai-usage') {
            renderUsageDashboard(usageUiState.lastSummary, usageUiState.lastBalance);
            const isEn = getActiveCockpitLang() === 'en';
            updateBreadcrumbs([
                { label: isEn ? '🧠 Overview' : '🧠 Visão Geral', path: 'dashboard' },
                { label: isEn ? '💚 AI Economy' : '💚 Economia de IA', path: 'ai-usage' }
            ]);
        }
    } else {
        refreshUsageMiniWidget();
    }
};

function resetUsageHistoryNow() {
    const isEn = getActiveCockpitLang() === 'en';
    const existing = document.getElementById('usageConfirmResetModal');
    if (existing) existing.remove();

    const closeConfirm = () => {
        document.getElementById('usageConfirmResetModal')?.remove();
        document.removeEventListener('keydown', onEsc);
    };
    const onEsc = (e) => { if (e.key === 'Escape') closeConfirm(); };
    document.addEventListener('keydown', onEsc);

    const overlay = document.createElement('div');
    overlay.id = 'usageConfirmResetModal';
    overlay.className = 'usage-help-overlay';
    overlay.style.zIndex = '10110';
    overlay.onclick = (e) => { if (e.target === overlay) closeConfirm(); };
    overlay.innerHTML = `
        <div role="alertdialog" aria-modal="true" class="usage-help-dialog" style="width:min(520px, calc(100vw - 32px)); max-width:520px;">
            <div class="usage-help-header">
                <div>
                    <div class="usage-help-kicker" style="color:#f87171;">${isEn ? 'CONFIRM ACTION' : 'CONFIRMAR AÇÃO'}</div>
                    <h3 class="usage-help-title">🧹 ${isEn ? 'Clear AI Economy History?' : 'Zerar Histórico de Economia de IA?'}</h3>
                </div>
                <button type="button" class="usage-help-close" aria-label="${isEn ? 'Close' : 'Fechar'}">✕</button>
            </div>
            <div class="usage-help-list">
                <p class="usage-help-desc">
                    ${isEn
                        ? 'This removes all local consumption and savings logs in <code class="usage-help-code">.brain-telemetry/usage-*.jsonl</code>. This action cannot be undone.'
                        : 'Isso apaga todos os registros locais de consumo e economia em <code class="usage-help-code">.brain-telemetry/usage-*.jsonl</code>. Esta ação não pode ser desfeita.'}
                </p>
                <div class="usage-help-note" style="margin-top:0;">
                    🛡️ ${isEn ? 'Your projects, Research Lab files, and API keys are never affected.' : 'Seus projetos, arquivos do Research Lab e chaves de API não são afetados.'}
                </div>
            </div>
            <div class="usage-help-footer">
                <span class="usage-help-hint">${isEn ? 'Press Esc to cancel' : 'Pressione Esc para cancelar'}</span>
                <div style="display:flex; gap:8px;">
                    <button type="button" class="usage-btn usage-confirm-cancel">${isEn ? 'Cancel' : 'Cancelar'}</button>
                    <button type="button" class="usage-btn usage-confirm-ok" style="background:rgba(239,68,68,0.2);border-color:rgba(239,68,68,0.5);color:#fca5a5;">🧹 ${isEn ? 'Yes, Clear History' : 'Sim, Zerar Histórico'}</button>
                </div>
            </div>
        </div>
    `;

    overlay.querySelector('.usage-help-close').onclick = closeConfirm;
    overlay.querySelector('.usage-confirm-cancel').onclick = closeConfirm;
    overlay.querySelector('.usage-confirm-ok').onclick = async () => {
        closeConfirm();
        try {
            const res = await fetch('/api/usage/reset', { method: 'POST' });
            if (!res.ok) throw new Error(isEn ? 'Failed to clear history.' : 'Falha ao limpar histórico.');
            document.getElementById('usagePricingModal')?.remove();
            usageUiState.lastSummary = null;
            showToast(isEn ? '🧹 Local AI telemetry history cleared.' : '🧹 Histórico local de telemetria zerado.', 'info', 4000);
            await loadAndRenderUsageDashboard();
            refreshUsageMiniWidget();
        } catch (err) {
            showToast(err.message, 'error', 4500);
        }
    };
    document.body.appendChild(overlay);
}

window.showUsageView = showUsageView;
window.resetUsageHistoryNow = resetUsageHistoryNow;
window.toggleUsageCurrency = toggleUsageCurrency;
window.setUsageFilter = setUsageFilter;
window.resetUsageFilters = resetUsageFilters;
window.setUsageFeedFilter = setUsageFeedFilter;
window.showMoreUsageFeed = showMoreUsageFeed;
window.handleUsageTelemetryUpdated = handleUsageTelemetryUpdated;
window.openUsageMethodologyModal = openUsageMethodologyModal;
window.openUsageSectionHelp = openUsageSectionHelp;
window.openUsagePricingModal = openUsagePricingModal;
window.openUsageLocalPath = openUsageLocalPath;
window.fetchLiveUsdBrlRate = fetchLiveUsdBrlRate;
window.saveUsagePricingSettings = saveUsagePricingSettings;
window.clearUsageCacheNow = clearUsageCacheNow;
window.exportUsageCsvNow = exportUsageCsvNow;

document.addEventListener('DOMContentLoaded', () => {
    setTimeout(refreshUsageMiniWidget, 900);
    setTimeout(refreshProactiveGovernanceAlerts, 650);
});

if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', syncHeroPortalLink); } else { syncHeroPortalLink(); }

// ═══════════════════════════════════════════════════════════════════
// PROACTIVE GOVERNANCE SENTINEL (ADR-G015 · Fase 1 · 0 Tokens)
// ═══════════════════════════════════════════════════════════════════
const proactiveGovUiState = {
    payload: null,
    quarantine: null,
    expandedDismissKey: null,
    editingLessonId: null,
    editingDrafts: new Map(),
    registry: new Map(),
    quarantineRegistry: new Map(),
    inFlight: false,
    pendingRerun: false
};

function captureActiveQuarantineEditDraft() {
    const activeId = proactiveGovUiState.editingLessonId;
    if (!activeId) return;
    for (const [qKey, item] of proactiveGovUiState.quarantineRegistry.entries()) {
        if (!item || item.id !== activeId) continue;
        const tEl = document.getElementById(`qEditTitle_${qKey}`);
        const cEl = document.getElementById(`qEditContext_${qKey}`);
        const lEl = document.getElementById(`qEditLearning_${qKey}`);
        const aEl = document.getElementById(`qEditAction_${qKey}`);
        if (tEl || cEl || lEl || aEl) {
            proactiveGovUiState.editingDrafts.set(activeId, {
                title: tEl ? tEl.value : item.title,
                context: cEl ? cEl.value : (item.context || ''),
                learning: lEl ? lEl.value : item.learning,
                action: aEl ? aEl.value : (item.action || '')
            });
            break;
        }
    }
}

function escapeGovHtml(str) {
    return String(str == null ? '' : str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function getGovAlertCtaLabel(alert, isEn) {
    if (alert && alert.ctaAction === 'open_adr') {
        return isEn ? '⚖️ Review Conflicting ADR' : '⚖️ Revisar ADR em Conflito';
    }
    if (alert && alert.ctaAction === 'open_doc') {
        if (alert.ruleId === 'MEMORY_HYGIENE_AGING') {
            return isEn ? '🧹 Review LESSONS_LEARNED' : '🧹 Revisar LESSONS_LEARNED';
        }
        return isEn ? '📘 View Related Lessons' : '📘 Ver Lições Relacionadas';
    }
    return isEn ? '⚡ Sync via Session Capture' : '⚡ Sincronizar via Session Capture';
}

function getGovDismissPresets(isEn) {
    return isEn
        ? [
            'Minor / WIP commits',
            'Will update at milestone end',
            'Threshold too strict here'
        ]
        : [
            'Commits WIP / menores',
            'Atualizarei ao fechar a entrega',
            'Limite rígido neste ciclo'
        ];
}

async function refreshProactiveGovernanceAlerts() {
    if (!isLocalEnvironment() || !window.VAULT || window.VAULT.mode !== 'live') {
        return;
    }
    if (proactiveGovUiState.inFlight) {
        proactiveGovUiState.pendingRerun = true;
        return;
    }
    proactiveGovUiState.inFlight = true;
    try {
        const [alertsRes, quarRes] = await Promise.all([
            fetch('/api/governance/alerts', { cache: 'no-store' }),
            fetch('/api/governance/quarantine', { cache: 'no-store' })
        ]);
        if (alertsRes && alertsRes.ok) {
            proactiveGovUiState.payload = await alertsRes.json();
        }
        if (quarRes && quarRes.ok) {
            proactiveGovUiState.quarantine = await quarRes.json();
        }
        renderProactiveGovernanceSlots();
    } catch (_) {
        // Silencioso em modo offline
    } finally {
        proactiveGovUiState.inFlight = false;
        if (proactiveGovUiState.pendingRerun) {
            proactiveGovUiState.pendingRerun = false;
            refreshProactiveGovernanceAlerts();
        }
    }
}

function buildProactiveGovernanceHtml(alerts, payload, options = {}) {
    const isEn = typeof getActiveCockpitLang === 'function' && getActiveCockpitLang() === 'en';
    const langKey = isEn ? 'en' : 'pt';
    const isProjectScoped = Boolean(options.projectScoped);

    if (!payload) return '';

    // Kill switch pausado pelo usuário: exibe barra discreta de 1 linha para retomar quando quiser
    if (payload.enabled === false) {
        return `
            <div class="gov-sentinel-paused-bar">
                <span>⏸️ ${isEn
                    ? 'Proactive Governance Alerts are paused (0 tokens).'
                    : 'Alertas de Governança Proativa pausados (0 tokens).'}</span>
                <button type="button" class="gov-sentinel-toggle-btn" onclick="toggleProactiveGovernanceEngine(true)">
                    ▶️ ${isEn ? 'Resume Engine' : 'Retomar Alertas'}
                </button>
            </div>
        `;
    }

    if (!Array.isArray(alerts) || alerts.length === 0) {
        return '';
    }

    const visibleAlerts = alerts.slice(0, isProjectScoped ? 3 : 4);
    const hasCritical = visibleAlerts.some(a => a.severity === 'critical');
    const resolvedCount = (payload.stats && Number(payload.stats.resolvedCount)) || 0;
    const reasons = getGovDismissPresets(isEn);

    const cardsHtml = visibleAlerts.map((alert, idx) => {
        const regKey = `${options.slotPrefix || 'dash'}_${idx}`;
        proactiveGovUiState.registry.set(regKey, alert);

        const isCrit = alert.severity === 'critical';
        const sevLabel = isCrit
            ? (isEn ? '🔴 Critical' : '🔴 Importante')
            : (isEn ? '🟡 Attention' : '🟡 Atenção');
        const title = (alert.title && (alert.title[langKey] || alert.title.pt)) || alert.ruleId;
        const summary = (alert.summary && (alert.summary[langKey] || alert.summary.pt)) || '';
        const showReasons = proactiveGovUiState.expandedDismissKey === regKey;

        const reasonsHtml = showReasons ? `
            <div class="gov-dismiss-reasons">
                <span class="gov-dismiss-lbl">${isEn ? 'Reason (audit log):' : 'Motivo (auditoria):'}</span>
                ${reasons.map((r, rIdx) => `
                    <button type="button" class="gov-reason-chip" onclick="confirmDismissGovernanceAlert('${regKey}', ${rIdx})">
                        ${escapeGovHtml(r)}
                    </button>
                `).join('')}
            </div>
        ` : '';

        return `
            <div class="gov-alert-card ${isCrit ? 'critical' : 'warning'}">
                <div class="gov-alert-main">
                    <div class="gov-alert-body">
                        <div class="gov-alert-badges">
                            <span class="gov-alert-sev ${isCrit ? 'critical' : 'warning'}">${sevLabel}</span>
                            ${!isProjectScoped ? `<span class="gov-alert-proj">📁 ${escapeGovHtml(alert.project)}</span>` : ''}
                        </div>
                        <h4 class="gov-alert-headline">${escapeGovHtml(title)}</h4>
                        <p class="gov-alert-desc">${escapeGovHtml(summary)}</p>
                    </div>
                    <div class="gov-alert-actions">
                        <button type="button" class="gov-alert-cta" onclick="resolveGovernanceAlertNow('${regKey}')">
                            ${getGovAlertCtaLabel(alert, isEn)}
                        </button>
                        <button type="button" class="gov-alert-dismiss-btn" onclick="toggleDismissGovernanceReasons('${regKey}')">
                            ${showReasons ? (isEn ? 'Cancel' : 'Cancelar') : (isEn ? 'Dismiss' : 'Dispensar')}
                        </button>
                    </div>
                </div>
                ${reasonsHtml}
            </div>
        `;
    }).join('');

    return `
        <div class="gov-sentinel-panel ${hasCritical ? 'has-critical' : ''}">
            <div class="gov-sentinel-header">
                <div class="gov-sentinel-title-group">
                    <span class="gov-sentinel-title">🛡️ ${isEn ? 'Proactive Governance' : 'Governança Proativa'}</span>
                    <span class="gov-sentinel-chip">⚡ ${isEn ? 'Deterministic · 0 tokens' : 'Determinístico · 0 tokens'}</span>
                    ${resolvedCount > 0 ? `<span class="gov-sentinel-chip utility">✓ ${resolvedCount} ${isEn ? 'resolved' : 'resolvido(s)'}</span>` : ''}
                </div>
                <div class="gov-sentinel-header-actions">
                    <button type="button" class="gov-sentinel-toggle-btn" onclick="toggleProactiveGovernanceEngine(false)"
                        title="${isEn ? 'Pause proactive alerts (Kill Switch)' : 'Pausar alertas proativos (Kill Switch)'}">
                        ⏸️ ${isEn ? 'Pause' : 'Pausar'}
                    </button>
                </div>
            </div>
            <div class="gov-sentinel-list">
                ${cardsHtml}
            </div>
        </div>
    `;
}

function buildQuarantineQueueHtml(quarantine, options = {}) {
    if (!quarantine) return '';
    const isEn = typeof getActiveCockpitLang === 'function' && getActiveCockpitLang() === 'en';
    const isProjectScoped = Boolean(options.projectScoped);
    const slotPrefix = options.slotPrefix || 'dash';

    const lessons = Array.isArray(quarantine.lessons) ? quarantine.lessons : [];
    const ideSessions = Array.isArray(quarantine.ideSessions) ? quarantine.ideSessions : [];
    if (lessons.length === 0 && ideSessions.length === 0) return '';

    const hasSuspicious = lessons.some(l => Array.isArray(l.suspiciousFlags) && l.suspiciousFlags.length > 0);

    const lessonCards = lessons.slice(0, 5).map((item, idx) => {
        const qKey = `${slotPrefix}_les_${idx}`;
        proactiveGovUiState.quarantineRegistry.set(qKey, item);
        const flags = Array.isArray(item.suspiciousFlags) ? item.suspiciousFlags : [];
        const isSusp = flags.length > 0;
        const isEditing = proactiveGovUiState.editingLessonId === item.id;

        const flagsBanner = isSusp ? `
            <div class="gov-suspicious-banner">
                ⚠️ ${isEn ? 'Anti-Poisoning Warning:' : 'Alerta Anti-Envenenamento:'}
                ${flags.map(f => escapeGovHtml(isEn ? (f.labelEn || f.id) : (f.labelPt || f.id))).join(' · ')}
            </div>
        ` : '';

        const draftVals = isEditing
            ? (proactiveGovUiState.editingDrafts.get(item.id) || item)
            : item;

        const bodyHtml = isEditing ? `
            <div class="gov-quarantine-edit-grid">
                <input id="qEditTitle_${qKey}" class="gov-quarantine-input" type="text" maxlength="120" value="${escapeGovHtml(draftVals.title)}" placeholder="${isEn ? 'Lesson title' : 'Título da lição'}">
                <input id="qEditContext_${qKey}" class="gov-quarantine-input" type="text" maxlength="600" value="${escapeGovHtml(draftVals.context || '')}" placeholder="${isEn ? 'Context (optional)' : 'Contexto (opcional)'}">
                <textarea id="qEditLearning_${qKey}" class="gov-quarantine-textarea" maxlength="900" placeholder="${isEn ? 'Technical rule / lesson learned' : 'Aprendizado / regra técnica'}">${escapeGovHtml(draftVals.learning)}</textarea>
                <input id="qEditAction_${qKey}" class="gov-quarantine-input" type="text" maxlength="600" value="${escapeGovHtml(draftVals.action || '')}" placeholder="${isEn ? 'Preventive action (optional)' : 'Ação preventiva (opcional)'}">
            </div>
        ` : `
            <h4 class="gov-alert-headline">${escapeGovHtml(item.title)}</h4>
            <div class="gov-quarantine-fields">
                ${item.context ? `<div><strong>${isEn ? 'Context:' : 'Contexto:'}</strong> ${escapeGovHtml(item.context)}</div>` : ''}
                <div><strong>${isEn ? 'Lesson:' : 'Aprendizado:'}</strong> ${escapeGovHtml(item.learning)}</div>
                ${item.action ? `<div><strong>${isEn ? 'Action:' : 'Ação:'}</strong> ${escapeGovHtml(item.action)}</div>` : ''}
            </div>
        `;

        return `
            <div class="gov-quarantine-card ${isSusp ? 'suspicious' : ''}">
                ${flagsBanner}
                <div class="gov-alert-main">
                    <div class="gov-alert-body">
                        <div class="gov-quarantine-meta" style="margin-bottom:6px;">
                            <span class="gov-quarantine-origin">🧪 ${isEn ? 'Lesson Proposal' : 'Lição Proposta'} · ${escapeGovHtml(item.clientName || 'IDE')}</span>
                            ${!isProjectScoped ? `<span class="gov-alert-proj">📁 ${escapeGovHtml(item.project)}</span>` : ''}
                        </div>
                        ${bodyHtml}
                    </div>
                    <div class="gov-alert-actions">
                        <button type="button" class="gov-btn-approve" onclick="approveQuarantinedLessonNow('${qKey}')">
                            ✓ ${isEn ? 'Approve' : 'Aprovar'}
                        </button>
                        <button type="button" class="gov-alert-dismiss-btn" onclick="toggleEditQuarantinedLesson('${escapeGovHtml(item.id)}')">
                            ✏️ ${isEditing ? (isEn ? 'Close' : 'Fechar') : (isEn ? 'Edit' : 'Editar')}
                        </button>
                        <button type="button" class="gov-btn-reject" onclick="rejectQuarantinedLessonNow('${qKey}')">
                            ✕ ${isEn ? 'Reject' : 'Rejeitar'}
                        </button>
                    </div>
                </div>
            </div>
        `;
    }).join('');

    const sessionCards = ideSessions.slice(0, 4).map((sess, idx) => {
        const sKey = `${slotPrefix}_ses_${idx}`;
        proactiveGovUiState.quarantineRegistry.set(sKey, sess);
        return `
            <div class="gov-quarantine-card">
                <div class="gov-alert-main">
                    <div class="gov-alert-body">
                        <div class="gov-quarantine-meta" style="margin-bottom:6px;">
                            <span class="gov-quarantine-origin">📝 ${isEn ? 'Unreviewed IDE Session' : 'Sessão da IDE Não Revisada'}</span>
                            ${!isProjectScoped ? `<span class="gov-alert-proj">📁 ${escapeGovHtml(sess.project)}</span>` : ''}
                        </div>
                        <h4 class="gov-alert-headline">${escapeGovHtml(sess.heading)}</h4>
                        <p class="gov-alert-desc">${escapeGovHtml(sess.excerpt)}</p>
                    </div>
                    <div class="gov-alert-actions">
                        <button type="button" class="gov-btn-approve" onclick="reviewIdeSessionNow('${sKey}', 'approve')">
                            ✓ ${isEn ? 'Mark Reviewed' : 'Marcar Revisada'}
                        </button>
                        <button type="button" class="gov-btn-reject" onclick="reviewIdeSessionNow('${sKey}', 'reject')">
                            ✕ ${isEn ? 'Discard' : 'Descartar'}
                        </button>
                    </div>
                </div>
            </div>
        `;
    }).join('');

    const totalCount = lessons.length + ideSessions.length;
    return `
        <div class="gov-quarantine-panel ${hasSuspicious ? 'has-suspicious' : ''}">
            <div class="gov-sentinel-header">
                <div class="gov-sentinel-title-group">
                    <span class="gov-sentinel-title">🔒 ${isEn ? 'Memory Quarantine · Human Approval Required' : 'Quarentena de Memória · Aprovação Humana Obrigatória'}</span>
                    <span class="gov-sentinel-chip">${totalCount} ${isEn ? 'pending' : 'pendente(s)'}</span>
                </div>
            </div>
            <div class="gov-sentinel-list">
                ${lessonCards}
                ${sessionCards}
            </div>
        </div>
    `;
}

function renderProactiveGovernanceSlots() {
    captureActiveQuarantineEditDraft();
    proactiveGovUiState.registry.clear();
    proactiveGovUiState.quarantineRegistry.clear();
    const payload = proactiveGovUiState.payload;
    const allAlerts = (payload && Array.isArray(payload.alerts)) ? payload.alerts : [];
    const quar = proactiveGovUiState.quarantine || { lessons: [], ideSessions: [] };

    const dashSlot = document.getElementById('proactiveGovernanceBannerSlot');
    if (dashSlot) {
        const qHtml = buildQuarantineQueueHtml(quar, { projectScoped: false, slotPrefix: 'dash' });
        const aHtml = buildProactiveGovernanceHtml(allAlerts, payload, { projectScoped: false, slotPrefix: 'dash' });
        dashSlot.innerHTML = qHtml + aHtml;
    }

    const activeProj = (typeof currentProjectData !== 'undefined' && currentProjectData && currentProjectData.name)
        ? currentProjectData.name
        : currentProject;
    const projAlerts = activeProj ? allAlerts.filter(a => a.project === activeProj) : [];
    const projQuar = {
        lessons: activeProj ? (quar.lessons || []).filter(l => l.project === activeProj) : [],
        ideSessions: activeProj ? (quar.ideSessions || []).filter(s => s.project === activeProj) : []
    };

    const pwOverviewSlot = document.getElementById('pwProactiveGovernanceSlotOverview');
    if (pwOverviewSlot) {
        const qHtml = buildQuarantineQueueHtml(projQuar, { projectScoped: true, slotPrefix: 'pwov' });
        const aHtml = buildProactiveGovernanceHtml(projAlerts, payload, { projectScoped: true, slotPrefix: 'pwov' });
        pwOverviewSlot.innerHTML = qHtml + aHtml;
    }

    const pwSlot = document.getElementById('pwProactiveGovernanceSlot');
    if (pwSlot) {
        const qHtml = buildQuarantineQueueHtml(projQuar, { projectScoped: true, slotPrefix: 'pw' });
        const aHtml = buildProactiveGovernanceHtml(projAlerts, payload, { projectScoped: true, slotPrefix: 'pw' });
        pwSlot.innerHTML = qHtml + aHtml;
    }
}

function toggleEditQuarantinedLesson(lessonId) {
    captureActiveQuarantineEditDraft();
    if (proactiveGovUiState.editingLessonId === lessonId) {
        proactiveGovUiState.editingLessonId = null;
        proactiveGovUiState.editingDrafts.delete(lessonId);
    } else {
        proactiveGovUiState.editingLessonId = lessonId;
    }
    renderProactiveGovernanceSlots();
}

async function approveQuarantinedLessonNow(qKey) {
    const item = proactiveGovUiState.quarantineRegistry.get(qKey);
    if (!item) return;
    const isEn = typeof getActiveCockpitLang === 'function' && getActiveCockpitLang() === 'en';

    const body = { id: item.id };
    if (proactiveGovUiState.editingLessonId === item.id) {
        const tEl = document.getElementById(`qEditTitle_${qKey}`);
        const cEl = document.getElementById(`qEditContext_${qKey}`);
        const lEl = document.getElementById(`qEditLearning_${qKey}`);
        const aEl = document.getElementById(`qEditAction_${qKey}`);
        if (tEl) body.title = tEl.value;
        if (cEl) body.context = cEl.value;
        if (lEl) body.learning = lEl.value;
        if (aEl) body.action = aEl.value;
    }

    try {
        const res = await fetch('/api/governance/quarantine/lessons/approve', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body)
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Failed to approve lesson');
        proactiveGovUiState.editingDrafts.delete(item.id);
        proactiveGovUiState.editingLessonId = null;
        showToast(
            isEn
                ? `✅ Lesson approved and committed to ${item.project}/LESSONS_LEARNED.md!`
                : `✅ Lição aprovada e gravada em ${item.project}/LESSONS_LEARNED.md!`,
            'success',
            3500
        );
        await refreshProactiveGovernanceAlerts();
    } catch (err) {
        showToast(err.message, 'error', 4000);
    }
}

async function rejectQuarantinedLessonNow(qKey) {
    const item = proactiveGovUiState.quarantineRegistry.get(qKey);
    if (!item) return;
    const isEn = typeof getActiveCockpitLang === 'function' && getActiveCockpitLang() === 'en';
    try {
        const res = await fetch('/api/governance/quarantine/lessons/reject', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ id: item.id })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Failed to reject lesson');
        if (proactiveGovUiState.editingLessonId === item.id) proactiveGovUiState.editingLessonId = null;
        showToast(
            isEn ? '🗑️ Quarantined lesson rejected and logged to audit trail.' : '🗑️ Proposta rejeitada e registrada na auditoria.',
            'info',
            3000
        );
        await refreshProactiveGovernanceAlerts();
    } catch (err) {
        showToast(err.message, 'error', 4000);
    }
}

async function reviewIdeSessionNow(sKey, decision) {
    const sess = proactiveGovUiState.quarantineRegistry.get(sKey);
    if (!sess) return;
    const isEn = typeof getActiveCockpitLang === 'function' && getActiveCockpitLang() === 'en';
    try {
        const res = await fetch('/api/governance/quarantine/sessions/review', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                project: sess.project,
                sessionKey: sess.sessionKey,
                decision
            })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || 'Failed to review session');
        showToast(
            decision === 'approve'
                ? (isEn ? '✓ IDE session marked as reviewed.' : '✓ Sessão da IDE marcada como revisada.')
                : (isEn ? '🗑️ Unreviewed IDE session discarded.' : '🗑️ Sessão não revisada descartada.'),
            'info',
            3000
        );
        await refreshProactiveGovernanceAlerts();
    } catch (err) {
        showToast(err.message, 'error', 4000);
    }
}

async function resolveGovernanceAlertNow(regKey) {
    const alert = proactiveGovUiState.registry.get(regKey);
    if (!alert || !alert.project) return;

    if ((alert.ctaAction === 'open_adr' || alert.ctaAction === 'open_doc') && alert.targetPath) {
        if (typeof navigateTo === 'function') {
            navigateTo(alert.targetPath);
            return;
        }
    }

    if (currentView !== 'project-workspace' || currentProject !== alert.project) {
        await openProjectWorkspace(alert.project, 'overview');
    }
    openSessionCaptureModal();
}

function toggleDismissGovernanceReasons(regKey) {
    proactiveGovUiState.expandedDismissKey = proactiveGovUiState.expandedDismissKey === regKey ? null : regKey;
    renderProactiveGovernanceSlots();
}

async function confirmDismissGovernanceAlert(regKey, reasonIdx) {
    const alert = proactiveGovUiState.registry.get(regKey);
    if (!alert) return;
    const isEn = typeof getActiveCockpitLang === 'function' && getActiveCockpitLang() === 'en';
    const reasons = getGovDismissPresets(isEn);
    const reason = reasons[reasonIdx] || reasons[0];

    try {
        const res = await fetch('/api/governance/alerts/dismiss', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                alertId: alert.alertId,
                project: alert.project,
                ruleId: alert.ruleId,
                reason
            })
        });
        if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            throw new Error(err.error || 'Failed to dismiss alert');
        }
        proactiveGovUiState.expandedDismissKey = null;
        showToast(
            isEn ? '✓ Alert dismissed and logged to local audit trail.' : '✓ Alerta dispensado e registrado na auditoria local.',
            'info',
            3000
        );
        await refreshProactiveGovernanceAlerts();
    } catch (err) {
        showToast(err.message, 'error', 4000);
    }
}

async function toggleProactiveGovernanceEngine(enabled) {
    const isEn = typeof getActiveCockpitLang === 'function' && getActiveCockpitLang() === 'en';
    try {
        const res = await fetch('/api/governance/settings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ enabled: Boolean(enabled) })
        });
        if (!res.ok) throw new Error(isEn ? 'Failed to update setting.' : 'Falha ao atualizar configuração.');
        proactiveGovUiState.expandedDismissKey = null;
        showToast(
            enabled
                ? (isEn ? '🛡️ Proactive Governance resumed.' : '🛡️ Governança Proativa retomada.')
                : (isEn ? '⏸️ Proactive Governance paused.' : '⏸️ Governança Proativa pausada.'),
            'info',
            3000
        );
        await refreshProactiveGovernanceAlerts();
    } catch (err) {
        showToast(err.message, 'error', 4000);
    }
}

function handleGovernanceUpdated() {
    refreshProactiveGovernanceAlerts();
}

window.refreshProactiveGovernanceAlerts = refreshProactiveGovernanceAlerts;
window.resolveGovernanceAlertNow = resolveGovernanceAlertNow;
window.toggleDismissGovernanceReasons = toggleDismissGovernanceReasons;
window.confirmDismissGovernanceAlert = confirmDismissGovernanceAlert;
window.toggleProactiveGovernanceEngine = toggleProactiveGovernanceEngine;
window.handleGovernanceUpdated = handleGovernanceUpdated;
window.toggleEditQuarantinedLesson = toggleEditQuarantinedLesson;
window.approveQuarantinedLessonNow = approveQuarantinedLessonNow;
window.rejectQuarantinedLessonNow = rejectQuarantinedLessonNow;
window.reviewIdeSessionNow = reviewIdeSessionNow;

window.addEventListener('cockpit:langchange', () => {
    renderProactiveGovernanceSlots();
});
