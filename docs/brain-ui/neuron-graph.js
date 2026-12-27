// ═══════════════════════════════════════════════════
// AI SECOND BRAIN — Grafo Neural 3D (neurônio por pasta)
// Substitui graph.js mantendo o MESMO contrato público da classe
// BrainGraph (loadData, filtros, cores, botões de câmera, HUD, eventos).
//   🧠 Pasta     = neurônio (soma + núcleo orgânico + dendritos)
//   🪐 Esferas   = modo arquitetural nítido (cores puras de camada + geometria estável)
//   ✨ Arquivo   = sinapse na ponta de um dendrito (duplo-clique abre o .md com retorno)
//   🎯 Spotlight = clique isola nó + pontas (~88% dim no fundo) com mini-breadcrumb ↑
//   🏷️ LOD 3D    = rótulos de subpastas profundas só surgem no zoom/hover/spotlight
// Interação: arrastar qualquer sinapse/neurônio => efeito elástico.
// ═══════════════════════════════════════════════════
(function () {
    'use strict';

    const V3 = THREE.Vector3;
    const AB = {
        blending: THREE.CustomBlending, blendEquation: THREE.AddEquation,
        blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor,
        blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor
    };
    const S0 = 10, CY = [.3, .85, 1];   // amostras por dendrito / cor das referências
    const HALF_TAN_55 = Math.tan(55 * Math.PI / 360);
    const HINTS_STORAGE_KEY = 'ai_second_brain_graph_hints_collapsed';

    const isEn = () => {
        try {
            const l = (document.documentElement && document.documentElement.lang) || localStorage.getItem('asb-lang') || 'pt';
            return String(l).toLowerCase().startsWith('en');
        } catch (e) { return false; }
    };
    const fmtSize = b => b >= 1048576 ? (b / 1048576).toFixed(1) + ' MB' : b >= 1024 ? Math.round(b / 1024) + ' KB' : b + ' B';
    const fmtAge = ms => {
        const d = ms / 864e5, en = isEn();
        if (d < 1 / 24) return en ? 'just now' : 'agora há pouco';
        if (d < 1) return en ? Math.round(d * 24) + 'h ago' : 'há ' + Math.round(d * 24) + ' h';
        if (d < 60) { const r = Math.round(d); return en ? r + (r === 1 ? ' day ago' : ' days ago') : 'há ' + r + (r === 1 ? ' dia' : ' dias'); }
        return en ? Math.round(d / 30) + ' mo ago' : 'há ' + Math.round(d / 30) + ' meses';
    };
    const GOLD = '#ffc76b', BULB = '#e8b04a';
    const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };
    const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const mix = (hex, to, k) => '#' + new THREE.Color(hex).lerp(new THREE.Color(to), k).getHexString();
    const rgb = hex => { const c = new THREE.Color(hex); return [c.r, c.g, c.b]; };
    const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
    const norm = s => (s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    const escHtml = s => String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const shortText = (s, max) => { s = String(s || ''); return s.length > max ? s.slice(0, max - 1) + '…' : s; };

    class BrainGraph {
        constructor(canvas, tooltipEl) {
            this.canvas = canvas;
            this.tooltip = tooltipEl;
            this.width = canvas.clientWidth || 800;
            this.height = canvas.clientHeight || 600;
            this.nodes = []; this.edges = []; this.nodeMap = new Map(); this.groupColors = {};
            this.parentOf = new Map(); this.childFoldersOf = new Map();
            this.neuronById = new Map(); this.leafByFileId = new Map();
            this.nodeStyle = BrainGraph.getSavedNodeStyle();
            this.showIcons = false;
            this.autoRotate = true;
            this.onCameraChange = null; this.onNodeClick = null; this.onNodeDblClick = null;
            this.hoveredNode = null; this.selectedNode = null;
            this.currentQuery = ''; this.currentCategory = null; this.highlightedCategory = null;
            this.searchLabelSet = new Set(); this.visSet = null; this._visVer = 0;
            this.animFrame = null; this.time = 0; this.clock = new THREE.Clock();
            // câmera orbital própria
            this.th = .6; this.ph = 1.3; this.di = 200; this.dT = 200; this.defaultDist = 200;
            this.tgt = new V3(); this.tT = new V3(); this.anim = null;
            this.k = 1; this.M = []; this.E = []; this.N = []; this.leaves = []; this.hits = [];
            this.selLink = null; this.hovLink = null; this.litSet = null; this.spotEdges = null; this.lastSig = '';
            this.grab = null; this._down = null; this._mx = null; this._my = null; this._lastZp = -1;
            this._lastClickAt = 0; this._lastClickId = null; this._ignoreResetUntil = 0;
            this.S = S0; this._results = []; this._ri = -1; this._ptrs = new Map(); this._pinch = null; this._fr = 0; this._slow = 0; this._nMatch = 0;
            this._spotBar = null; this._hintsEl = null;
            BrainGraph._instances.add(this);
            BrainGraph._installGlobalObservers();
            this._initThree();
            this._initSpotlightBar();
            this._initHintsPanel();
            this._setupEvents();
        }

        // ── Observadores Globais (Retorno do Documento + Idioma PT/EN) ──
        static _installGlobalObservers() {
            if (BrainGraph._globalsInstalled || typeof document === 'undefined' || !document.addEventListener) return;
            BrainGraph._globalsInstalled = true;

            // Limpa contexto de "Voltar ao Grafo" se o usuário navegar para outro arquivo direto pela sidebar
            document.addEventListener('click', e => {
                if (!BrainGraph._returnCtx) return;
                const t = e.target;
                if (t && t.closest && t.closest('#sidebarNav')) {
                    BrainGraph._returnCtx = null;
                    BrainGraph._syncDocReturnUI();
                }
            }, true);

            if (typeof MutationObserver === 'function' && document.documentElement) {
                // Re-renderiza textos dinâmicos do grafo ao alternar idioma PT ⇄ EN
                const langObs = new MutationObserver(() => {
                    BrainGraph._instances.forEach(g => {
                        g._updateSpotlightBar();
                        g._renderHintsPanel();
                    });
                    BrainGraph._syncDocReturnUI();
                });
                langObs.observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

                // Mantém botão "Voltar ao Grafo" em #docView enquanto a leitura originada do grafo estiver ativa
                const setupDocWatch = () => {
                    const docView = document.getElementById && document.getElementById('docView');
                    const docContainer = document.getElementById && document.getElementById('docContainer');
                    if (!docView || !docContainer || BrainGraph._docWatched) return;
                    BrainGraph._docWatched = true;

                    const viewObs = new MutationObserver(() => {
                        if (!BrainGraph._returnCtx) return;
                        if (!docView.classList.contains('active') && !BrainGraph._returningNow) {
                            BrainGraph._returnCtx = null;
                        }
                    });
                    viewObs.observe(docView, { attributes: true, attributeFilter: ['class'] });

                    const contObs = new MutationObserver(() => {
                        if (BrainGraph._returnCtx && docView.classList.contains('active')) {
                            BrainGraph._syncDocReturnUI();
                        }
                    });
                    contObs.observe(docContainer, { childList: true });
                };
                setupDocWatch();
                if (!BrainGraph._docWatched && window.addEventListener) {
                    window.addEventListener('DOMContentLoaded', setupDocWatch, { once: true });
                }
            }
        }

        static _syncDocReturnUI() {
            if (typeof document === 'undefined' || !document.getElementById) return;
            const ctx = BrainGraph._returnCtx;
            const docContainer = document.getElementById('docContainer');
            if (!docContainer) return;
            const existing = docContainer.querySelector('#btnBackToGraph');
            if (!ctx) {
                if (existing) existing.remove();
                return;
            }
            const metaBar = docContainer.querySelector('.doc-meta');
            if (!metaBar) return;
            const en = isEn();
            const label = ctx.isProjectGraph && ctx.projectName
                ? (en ? `🔮 ← Back to Graph (${ctx.projectName})` : `🔮 ← Voltar ao Grafo (${ctx.projectName})`)
                : (en ? '🔮 ← Back to Neural Graph' : '🔮 ← Voltar ao Grafo Neural');
            const title = en
                ? 'Return to the 3D graph preserving camera position and active Spotlight'
                : 'Voltar ao grafo 3D preservando a posição da câmera e o nó em foco';

            let btn = existing;
            if (!btn) {
                btn = document.createElement('button');
                btn.type = 'button';
                btn.id = 'btnBackToGraph';
                btn.className = 'btn-back-to-graph';
                metaBar.insertBefore(btn, metaBar.firstChild);
            }
            btn.textContent = label;
            btn.title = title;
            btn.onclick = (e) => {
                e.preventDefault();
                e.stopPropagation();
                BrainGraph._executeReturnToGraph();
            };
        }

        static _executeReturnToGraph() {
            const ctx = BrainGraph._returnCtx;
            if (!ctx) return;
            BrainGraph._returningNow = true;
            BrainGraph._returnCtx = null;
            try {
                if (ctx.isProjectGraph && ctx.projectName && typeof window.navigateTo === 'function') {
                    BrainGraph._pendingProjectRestore = Object.assign({}, ctx, { expiresAt: Date.now() + 4000 });
                    window.navigateTo(`workspace:${ctx.projectName}:graph`);
                } else if (typeof window.showView === 'function') {
                    window.showView('graph');
                    const g = ctx.graph;
                    if (g) {
                        g.th = ctx.th; g.ph = ctx.ph; g.di = ctx.di; g.dT = ctx.dT;
                        g.tgt.copy(ctx.tgt); g.tT.copy(ctx.tgt); g.anim = null;
                        const nd = g.nodeMap.get(ctx.selectedId);
                        if (nd) g.selectNode(nd);
                        g._notifyCameraChange();
                    }
                }
            } finally {
                setTimeout(() => { BrainGraph._returningNow = false; }, 200);
            }
        }

        _openDocFromGraph(node) {
            if (!node) return;
            if (node.isFolder || node.isCentral) {
                this.focusNode(node);
                return;
            }
            const isProjectGraph = Boolean(this.canvas && this.canvas.id === 'projectGraphCanvas');
            const rootNode = this.nodes.find(n => n.isCentral);
            BrainGraph._installGlobalObservers();
            BrainGraph._returnCtx = {
                graph: this,
                isProjectGraph,
                projectName: isProjectGraph && rootNode ? rootNode.label : null,
                selectedId: (this.selectedNode && this.selectedNode.id) || node.id,
                th: this.th,
                ph: this.ph,
                di: this.di,
                dT: this.dT,
                tgt: this.tgt.clone()
            };
            if (this.onNodeDblClick) this.onNodeDblClick(node);
            BrainGraph._syncDocReturnUI();
            if (typeof requestAnimationFrame === 'function') {
                requestAnimationFrame(() => BrainGraph._syncDocReturnUI());
            }
        }

        // ── Three.js ────────────────────────────────
        _initThree() {
            this.scene = new THREE.Scene();
            this.camera = new THREE.PerspectiveCamera(55, 1, .1, 4000);
            this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
            this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
            this.renderer.setClearColor(0x000000, 0);   // fundo = CSS (gradiente espacial)
            this.canvas.style.touchAction = 'none';
            this.raycaster = new THREE.Raycaster();
            this.plane = new THREE.Plane(); this.tmp = new V3(); this.tmp2 = new V3(); this.tmp3 = new V3(); this.F = new V3();
            const dp = new Float32Array(2700);
            for (let i = 0; i < dp.length; i++) dp[i] = (Math.random() - .5) * (i % 3 === 1 ? 600 : 1000);
            const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3));
            this.dust = new THREE.Points(dg, new THREE.PointsMaterial({ size: 1.4, color: 0x9fb4ff, transparent: true, opacity: .55, depthWrite: false }));
            this.scene.add(this.dust);
            this.world = new THREE.Group(); this.scene.add(this.world);
            this._setupCanvas();
            if (window.ResizeObserver) {
                new ResizeObserver(() => this._setupCanvas()).observe(this.canvas);
            }
            window.addEventListener('resize', () => { this._sized = false; this._setupCanvas(); });
        }

        // ── HUD: Card de Atalhos Retrátil (? Atalhos) ──
        static isHintsCollapsed() {
            try { return localStorage.getItem(HINTS_STORAGE_KEY) === '1'; } catch (e) { return false; }
        }
        static setHintsCollapsed(collapsed) {
            try { localStorage.setItem(HINTS_STORAGE_KEY, collapsed ? '1' : '0'); } catch (e) {}
            BrainGraph._instances.forEach(g => g._renderHintsPanel());
        }
        _initHintsPanel() {
            const host = this.canvas && this.canvas.parentElement;
            if (!host || !host.querySelector) return;
            const el = host.querySelector('.graph-hud-hints');
            if (!el) return;
            el.classList.add('is-enhanced');
            el.addEventListener('pointerdown', e => e.stopPropagation());
            el.addEventListener('click', e => e.stopPropagation());
            this._hintsEl = el;
            this._renderHintsPanel();
        }
        _renderHintsPanel() {
            const el = this._hintsEl;
            if (!el) return;
            const collapsed = BrainGraph.isHintsCollapsed();
            const en = isEn();
            el.classList.toggle('is-collapsed', collapsed);
            if (collapsed) {
                el.innerHTML = `
                    <button type="button" class="graph-hints-pill-btn" title="${en ? 'Show keyboard & mouse shortcuts (?)' : 'Mostrar atalhos de mouse e teclado (?)'}">
                        <span class="graph-hints-pill-kbd">?</span>
                        <span>${en ? 'Shortcuts' : 'Atalhos'}</span>
                    </button>
                `;
                const btn = el.querySelector('.graph-hints-pill-btn');
                if (btn) btn.onclick = () => BrainGraph.setHintsCollapsed(false);
                return;
            }
            const rows = en ? [
                ['Click', 'Isolate node & tips (Spotlight)'],
                ['Double-Click', 'Open doc / Zoom into folder'],
                ['Esc / ↑', 'Exit focus / Step up level'],
                ['Drag', 'Orbit 3D (or pull elastic node)'],
                ['Right-Drag', 'Pan camera • Scroll to Zoom'],
                ['N / I', 'Organic ⇄ Architectural • Icons']
            ] : [
                ['Clique', 'Isolar nó e pontas (Spotlight)'],
                ['Duplo-Clique', 'Abrir doc / Aproximar pasta'],
                ['Esc / ↑', 'Sair do foco / Subir um nível'],
                ['Arrastar', 'Girar 3D (ou puxar nó elástico)'],
                ['Botão Dir.', 'Mover câmera • Scroll Zoom'],
                ['N / I', 'Orgânico ⇄ Arquitetural • Ícones']
            ];
            el.innerHTML = `
                <div class="graph-hints-header">
                    <span class="graph-hints-title">⌨️ ${en ? 'Shortcuts & Focus' : 'Atalhos & Foco'}</span>
                    <button type="button" class="graph-hints-collapse-btn" title="${en ? 'Collapse shortcuts (?)' : 'Recolher atalhos (?)'}">−</button>
                </div>
                ${rows.map(([k, desc]) => `<div class="hint-item"><kbd>${escHtml(k)}</kbd> ${escHtml(desc)}</div>`).join('')}
            `;
            const btn = el.querySelector('.graph-hints-collapse-btn');
            if (btn) btn.onclick = () => BrainGraph.setHintsCollapsed(true);
        }

        // ── HUD: Barra Flutuante de Spotlight com Mini-Breadcrumb Clicável ──
        _initSpotlightBar() {
            const host = this.canvas && this.canvas.parentElement;
            if (!host) return;
            const bar = document.createElement('div');
            bar.className = 'graph-spotlight-bar';
            bar.addEventListener('pointerdown', e => e.stopPropagation());
            bar.addEventListener('click', e => e.stopPropagation());
            host.appendChild(bar);
            this._spotBar = bar;
        }

        selectNode(node) {
            if (!node) return this.clearSelection();
            this.selectedNode = node;
            this.selLink = null;
            this._updateSpotlightBar();
            if (this.onNodeClick) this.onNodeClick(node);
        }

        stepUpSelection() {
            if (!this.selectedNode) return false;
            const pid = this.parentOf.get(this.selectedNode.id);
            const pNode = pid && this.nodeMap.get(pid);
            if (!pNode) return false;
            this.selectNode(pNode);
            return true;
        }

        _updateSpotlightBar() {
            const bar = this._spotBar;
            if (!bar) return;
            const sn = this.selectedNode, sl = this.selLink;
            if (!sn && !sl) {
                bar.classList.remove('visible');
                return;
            }
            const en = isEn();
            if (sn) {
                const isF = Boolean(sn.isFolder || sn.isCentral);
                const icon = sn.icon || (isF ? '📂' : '📄');

                // Monta cadeia hierárquica de ancestrais até a raiz para mini-breadcrumb clicável
                const chain = [];
                let curId = this.parentOf.get(sn.id), guard = 0;
                while (curId && guard++ < 30) {
                    const anc = this.nodeMap.get(curId);
                    if (anc) chain.unshift(anc);
                    curId = this.parentOf.get(curId);
                }
                const immediateParent = chain.length ? chain[chain.length - 1] : null;
                let crumbsHtml = '';
                if (chain.length === 1) {
                    const a = chain[0];
                    crumbsHtml = `<button type="button" class="graph-spotlight-crumb" data-nid="${escHtml(a.id)}" title="${escHtml(a.path || a.label)}">${escHtml((a.icon || '📂') + ' ' + shortText(a.label, 18))}</button><span class="graph-spotlight-sep">›</span>`;
                } else if (chain.length === 2) {
                    const a0 = chain[0], a1 = chain[1];
                    crumbsHtml = `<button type="button" class="graph-spotlight-crumb anc-anchor" data-nid="${escHtml(a0.id)}" title="${escHtml(a0.path || a0.label)}">${escHtml((a0.icon || '📂') + ' ' + shortText(a0.label, 16))}</button><span class="graph-spotlight-sep anc-anchor">›</span><button type="button" class="graph-spotlight-crumb" data-nid="${escHtml(a1.id)}" title="${escHtml(a1.path || a1.label)}">${escHtml((a1.icon || '📂') + ' ' + shortText(a1.label, 16))}</button><span class="graph-spotlight-sep">›</span>`;
                } else if (chain.length >= 3) {
                    const anchor = chain.find(a => a.hkind === 'project') || chain.find(a => a.depth === 1) || chain[0];
                    const imm = immediateParent;
                    if (anchor && anchor !== imm) {
                        const hasGap = (chain.indexOf(imm) - chain.indexOf(anchor)) > 1;
                        crumbsHtml = `<button type="button" class="graph-spotlight-crumb anc-anchor" data-nid="${escHtml(anchor.id)}" title="${escHtml(anchor.path || anchor.label)}">${escHtml((anchor.icon || '🚀') + ' ' + shortText(anchor.label, 16))}</button><span class="graph-spotlight-sep anc-anchor">${hasGap ? '› … ›' : '›'}</span><button type="button" class="graph-spotlight-crumb" data-nid="${escHtml(imm.id)}" title="${escHtml(imm.path || imm.label)}">${escHtml((imm.icon || '📂') + ' ' + shortText(imm.label, 16))}</button><span class="graph-spotlight-sep">›</span>`;
                    } else if (imm) {
                        crumbsHtml = `<span class="graph-spotlight-sep">… ›</span><button type="button" class="graph-spotlight-crumb" data-nid="${escHtml(imm.id)}" title="${escHtml(imm.path || imm.label)}">${escHtml((imm.icon || '📂') + ' ' + shortText(imm.label, 16))}</button><span class="graph-spotlight-sep">›</span>`;
                    }
                }

                const nb = isF ? this.neuronById.get(sn.id) : null;
                const directTips = nb ? nb.leaves.length : 0;
                const totalSubFiles = sn.fileCount || directTips;
                let meta = '';
                if (isF) {
                    if (sn.isCentral) meta = en ? 'Core focus' : 'Visão macro';
                    else if (directTips > 0 && totalSubFiles > directTips) meta = en ? `${directTips} tips • ${totalSubFiles} total` : `${directTips} pontas • ${totalSubFiles} total`;
                    else meta = en ? `${totalSubFiles} ${totalSubFiles === 1 ? 'file' : 'files'}` : `${totalSubFiles} ${totalSubFiles === 1 ? 'arquivo' : 'arquivos'}`;
                } else {
                    const lf = this.leafByFileId.get(sn.id);
                    if (lf && lf.bytes) meta = fmtSize(lf.bytes) + (lf.nref ? ` • 🔗 ${lf.nref}` : '');
                    else meta = en ? 'Document' : 'Documento';
                }
                const upBtnHtml = immediateParent
                    ? `<button type="button" class="graph-spotlight-btn up" title="${escHtml((en ? 'Step up to ' : 'Subir um nível para ') + immediateParent.label + ' (Backspace)')}">↑</button>`
                    : `<span class="graph-spotlight-dot"></span>`;
                const actLabel = isF ? (en ? '🔍 Zoom in' : '🔍 Aproximar') : (en ? '📄 Open' : '📄 Abrir');
                const clrLabel = en ? '✕ Exit (Esc)' : '✕ Sair (Esc)';

                bar.innerHTML = `
                    ${upBtnHtml}
                    <span class="graph-spotlight-trail">
                        ${crumbsHtml}
                        <span class="graph-spotlight-current" title="${escHtml(sn.path || sn.label)}">
                            <span>${escHtml(icon)}</span>
                            <span>${escHtml(shortText(sn.label || sn.id, 26))}</span>
                        </span>
                        ${meta ? `<span class="graph-spotlight-meta">• ${escHtml(meta)}</span>` : ''}
                    </span>
                    <button type="button" class="graph-spotlight-btn act">${actLabel}</button>
                    <button type="button" class="graph-spotlight-btn clear" title="${en ? 'Clear focus (Esc or click empty space)' : 'Limpar foco (Esc ou clique no fundo)'}">${clrLabel}</button>
                `;
                const upBtn = bar.querySelector('.graph-spotlight-btn.up');
                if (upBtn && immediateParent) upBtn.onclick = () => this.selectNode(immediateParent);
                bar.querySelectorAll('.graph-spotlight-crumb').forEach(btn => {
                    btn.onclick = () => {
                        const target = this.nodeMap.get(btn.getAttribute('data-nid'));
                        if (target) this.selectNode(target);
                    };
                });
                const actBtn = bar.querySelector('.graph-spotlight-btn.act');
                const clrBtn = bar.querySelector('.graph-spotlight-btn.clear');
                if (actBtn) actBtn.onclick = () => {
                    if (isF) this.focusNode(sn);
                    else this._openDocFromGraph(sn);
                };
                if (clrBtn) clrBtn.onclick = () => this.clearSelection();
            } else if (sl) {
                const isRef = sl.kind === 'ref';
                const labelA = isRef ? (sl.a.file && sl.a.file.label) : (sl.na && sl.na.node.label);
                const labelB = isRef ? (sl.b.file && sl.b.file.label) : (sl.nb && sl.nb.node.label);
                const clrLabel = en ? '✕ Exit (Esc)' : '✕ Sair (Esc)';
                bar.innerHTML = `
                    <span class="graph-spotlight-dot"></span>
                    <span class="graph-spotlight-trail">
                        <span class="graph-spotlight-current"><span>🔗</span><span>${escHtml((labelA || '') + ' ⇄ ' + (labelB || ''))}</span></span>
                    </span>
                    <button type="button" class="graph-spotlight-btn clear">${clrLabel}</button>
                `;
                const clrBtn = bar.querySelector('.graph-spotlight-btn.clear');
                if (clrBtn) clrBtn.onclick = () => this.clearSelection();
            }
            bar.classList.add('visible');
        }

        clearSelection() {
            if (!this.selectedNode && !this.selLink) return;
            this.selectedNode = null;
            this.selLink = null;
            this._updateSpotlightBar();
            if (this.onNodeClick) this.onNodeClick(null);
        }

        _setupCanvas() {
            let w = this.canvas.clientWidth;
            let h = this.canvas.clientHeight;
            if (!w || !h) {
                const r = this.canvas.getBoundingClientRect();
                w = Math.round(r.width);
                h = Math.round(r.height);
            }
            if (!w || !h) {
                w = window.innerWidth;
                h = window.innerHeight;
            }
            if (w === this.width && h === this.height && this._sized) return;
            this._sized = true;
            this.width = w;
            this.height = h;
            this.camera.aspect = this.width / this.height;
            this.camera.updateProjectionMatrix();
            this.renderer.setSize(this.width, this.height, false);
        }
        resize() { this._sized = false; this._setupCanvas(); }

        // ── Importância hierárquica para LOD & Brilho ──
        _tier(f) {
            if (!f) return 3;
            if (f.isCentral || f.hkind === 'root' || f.hkind === 'project') return 0;
            const id = String(f.id || '');
            const nm = String(f.label || '').replace(/\/$/, '').toLowerCase();
            if ((f.depth || 0) >= 2 && (nm === 'backups' || nm === '.github')) return 3;
            if (f.depth === 1 || id === 'dir:.agents/rules' || id === 'dir:.agents/skills') return 1;
            if (f.depth === 2) return 2;
            if (f.depth === 3 && id.startsWith('dir:projects/')) return 2;
            return 3;
        }

        static G(c) {
            BrainGraph._g = BrainGraph._g || {};
            return BrainGraph._g[c] || (BrainGraph._g[c] = (() => {
                const k = document.createElement('canvas'); k.width = k.height = 128; const x = k.getContext('2d');
                const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
                g.addColorStop(0, '#fff'); g.addColorStop(.2, c); g.addColorStop(.55, c + '40'); g.addColorStop(1, c + '00');
                x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(k);
            })());
        }
        _spr(c, s, op) {
            const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: BrainGraph.G(c), ...AB, depthWrite: false, transparent: true, opacity: op === undefined ? 1 : op }));
            m.scale.set(s, s, 1); return m;
        }
        _label(text, h, col, left, weight) {
            const s = new THREE.Sprite(new THREE.SpriteMaterial({ transparent: true, depthTest: false }));
            s.userData.lb = { h, col, left, weight: weight || '600' }; s.center.set(left ? 0 : .5, left ? .5 : 0); s.renderOrder = 10;
            this._paint(s, text); return s;
        }
        _paint(s, text) {
            const { h, col, left, weight } = s.userData.lb;
            const k = document.createElement('canvas'), x = k.getContext('2d'), f = `${weight || '600'} 34px ui-sans-serif,system-ui,sans-serif`;
            x.font = f; const w = Math.ceil(x.measureText(text).width) + (left ? 30 : 16);
            k.width = w; k.height = 52; x.font = f;
            x.shadowColor = 'rgba(2, 4, 10, 0.92)'; x.shadowBlur = 8;
            x.lineWidth = 4; x.strokeStyle = 'rgba(4, 6, 14, 0.72)'; x.lineJoin = 'round';
            x.strokeText(text, left ? 26 : 8, 36);
            x.fillStyle = col; x.fillText(text, left ? 26 : 8, 36);
            if (s.material.map) s.material.map.dispose();
            s.material.map = new THREE.CanvasTexture(k); s.material.needsUpdate = true;
            s.scale.set(w / 52 * h, h, 1);
        }
        _text(n, max) {
            let t = n.label || n.id || ''; if (t.length > max) t = t.slice(0, max - 1) + '…';
            return (this.showIcons && n.icon ? n.icon + ' ' : '') + t;
        }
        _col(group) { return (this.groupColors[group] && this.groupColors[group].fill) || '#8b5cf6'; }

        // ── Carga de dados ──────────────────────────
        _disposeWorld() {
            this.world.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.dispose) o.material.dispose(); });
            this.scene.remove(this.world); this.world = new THREE.Group(); this.scene.add(this.world);
            this.M = []; this.E = []; this.N = []; this.leaves = []; this.hits = []; this.pulses = [];
            this.neuronById.clear(); this.leafByFileId.clear(); this.childFoldersOf.clear();
        }

        loadData(nodesIn, edgesIn, colors) {
            this._disposeWorld();
            this.nodes = nodesIn || []; this.edges = edgesIn || [];
            this.nodeMap = new Map(this.nodes.map(n => [n.id, n]));
            this.groupColors = {}; for (const k in (colors || {})) this.groupColors[k] = Object.assign({}, colors[k]);
            this.currentQuery = ''; this.currentCategory = null; this.highlightedCategory = null;
            this.searchLabelSet = new Set(); this.visSet = null; this._visVer = 0;
            this.hoveredNode = this.selectedNode = null; this.selLink = this.hovLink = null;
            this.litSet = null; this.spotEdges = null; this.lastSig = '';
            this.grab = null;
            this._updateSpotlightBar();
            if (!this.nodes.length) return;

            const parentOf = new Map();
            for (const n of this.nodes) if (n.parentId) parentOf.set(n.id, n.parentId);
            for (const e of this.edges) if (e.from !== e.to && !parentOf.has(e.to)) parentOf.set(e.to, e.from);
            this.parentOf = parentOf;

            const neu = new Set(this.nodes.filter(n => n.isFolder || n.isCentral).map(n => n.id));
            if (!neu.size) neu.add(this.nodes[0].id);
            const folders = this.nodes.filter(n => neu.has(n.id));
            const root = folders.find(n => n.isCentral) || folders[0];

            for (const f of folders) {
                const pid = parentOf.get(f.id);
                if (pid && neu.has(pid)) {
                    if (!this.childFoldersOf.has(pid)) this.childFoldersOf.set(pid, []);
                    this.childFoldersOf.get(pid).push(f);
                }
            }

            const filesBy = new Map(folders.map(f => [f.id, []]));
            for (const n of this.nodes) {
                if (neu.has(n.id)) continue;
                let p = parentOf.get(n.id), g = 0; while (p && !neu.has(p) && g++ < 50) p = parentOf.get(p);
                filesBy.get(p && neu.has(p) ? p : root.id).push(n);
            }

            // ── layout compacto orgânico: hierarquia (hpos) + relaxamento com respiro nos gânglios principais
            const geo = new Map();
            for (const f of folders) {
                const tier = this._tier(f);
                const nf = filesBy.get(f.id).length;
                const r = Math.min(4.8, 2 + .25 * nf) + (f === root ? 1.0 : tier === 0 ? .55 : 0);
                geo.set(f.id, { r, R: (r + 3 + Math.min(nf, 12) * .45) * (tier === 0 ? 1.24 : 1.15), nf });
            }
            const pos = new Map(); let fi = 0;
            for (const f of folders) {
                let p;
                if (f === root) p = new V3();
                else if (f.hpos) p = new V3(f.hpos.x, f.hpos.y, f.hpos.z).multiplyScalar(.32);
                else { const y = 1 - ((fi++) + .5) / Math.max(folders.length - 1, 1) * 2, s = Math.sqrt(1 - y * y), a = fi * 2.4; p = new V3(Math.cos(a) * s, y * .6, Math.sin(a) * s).multiplyScalar(40); }
                pos.set(f.id, p);
            }
            const rp = mulberry(7);
            for (let it = 0; it < 72; it++) {
                for (let i = 0; i < folders.length; i++) for (let j = i + 1; j < folders.length; j++) {
                    const a = folders[i], b = folders[j], pa = pos.get(a.id), pb = pos.get(b.id);
                    const m = (geo.get(a.id).R + geo.get(b.id).R) * .76; let d = pa.distanceTo(pb);
                    if (d >= m) continue;
                    const dir = d < .01 ? new V3(rp() - .5, rp() - .5, rp() - .5).normalize() : pa.clone().sub(pb).multiplyScalar(1 / d), push = (m - d) * .3;
                    if (a !== root) pa.addScaledVector(dir, b === root ? push * 2 : push);
                    if (b !== root) pb.addScaledVector(dir, a === root ? -push * 2 : -push);
                }
                for (const f of folders) {
                    const pf = parentOf.get(f.id); if (f === root || !pf || !pos.has(pf)) continue;
                    const pa = pos.get(f.id), pb = pos.get(pf), tgt = (geo.get(f.id).R + geo.get(pf).R) * .84, d = pa.distanceTo(pb);
                    if (d > tgt * 1.38) pa.lerp(pb, (d - tgt * 1.38) / d * .15);
                }
            }
            let ext = 20; for (const p of pos.values()) ext = Math.max(ext, p.length());
            for (const g of geo.values()) ext = Math.max(ext, g.R);
            this.defaultDist = clamp((ext + 18) * 2.1, 130, 1100); this.k = Math.max(1, this.defaultDist / 110);
            this.th = .6; this.ph = 1.3; this.di = this.dT = this.defaultDist; this.tgt.set(0, 0, 0); this.tT.set(0, 0, 0); this.anim = null;

            // ── constrói neurônios
            const nbs = new Map();
            for (const f of folders) {
                const nb = this._neuron(f, pos.get(f.id), filesBy.get(f.id), geo.get(f.id).r, f === root);
                nbs.set(f.id, nb);
                this.neuronById.set(f.id, nb);
            }
            this.N = [...nbs.values()];

            // ── ligações entre neurônios: hierarquia + vizinho mais próximo (cérebro orgânico único)
            const near = (A, B) => { let b = [1e9]; for (const x of A.br) for (const y of B.br) { const d = x.p.distanceTo(y.p); if (d < b[0]) b = [d, x, y]; } return b; };
            const linked = new Set(), link = (A, B, w, bend, kind) => {
                const key = [A.node.id, B.node.id].sort().join('|'); if (linked.has(key)) return null; linked.add(key);
                const r = near(A, B), e = r[1] ? this._edge(r[1], r[2], w, w, A, .85, bend) : this._edge(A.so, B.so, w + .1, w + .1, A, .85, bend);
                e.link = 1; e.kind = kind; e.na = A; e.nb = B; return e;
            };
            for (const A of this.N) { const pf = parentOf.get(A.node.id), P = pf && nbs.get(pf); if (P && P !== A) A.up = link(A, P, .3, .35, 'hier'); }
            for (const A of this.N) {
                let best = null, bd = 1e9; for (const B of this.N) { if (A === B) continue; const d = A.so.p.distanceTo(B.so.p); if (d < bd) { bd = d; best = B; } }
                if (best && bd < (geo.get(A.node.id).R + geo.get(best.node.id).R) * 1.55) link(A, best, .18, .35, 'near');
            }
            // ── ligações REAIS entre documentos (links nos .md)
            const byBase = new Map();
            for (const l of this.leaves) { const b = this._base(l.file.path || l.file.label); if (!byBase.has(b)) byBase.set(b, []); byBase.get(b).push(l); }
            const seen = new Set(); let nref = 0;
            for (const l of this.leaves) for (const r of this._refs(l.file)) {
                const cand = byBase.get(this._base(r)); if (!cand) continue; const rl = r.toLowerCase();
                const t = cand.length > 1 ? (cand.find(c => { const cp = (c.file.path || '').toLowerCase(); return cp && (rl.endsWith(cp) || cp.endsWith(rl)); }) || cand[0]) : cand[0];
                if (t === l) continue; const key = [l.file.id, t.file.id].sort().join('|');
                if (seen.has(key) || nref >= 150) continue; seen.add(key); nref++;
                const e = this._edge(l, t, .13, .13, l.own, .92, .4); e.col = CY; e.link = 1; e.kind = 'ref'; l.nref++; t.nref++;
            }
            // ── recência (brilho ciano nas edições recentes)
            let mxm = 0; for (const l of this.leaves) mxm = Math.max(mxm, l.mtime || 0);
            const refT = Date.now() - mxm < 30 * 864e5 ? Date.now() : mxm;
            for (const l of this.leaves) {
                l.rec = l.mtime ? clamp(1 - (refT - l.mtime) / (3 * 864e5), 0, 1) : 0;
                if (l.rec > .05) { l.halo = this._spr('#8ff0ff', 3.1 * this.k, 0); this.world.add(l.halo); }
            }
            this.E.forEach((e, i) => { e.hid = i; });

            // ── Auto-centralização global geométrica do grafo ──
            if (this.M.length > 0) {
                let minX = Infinity, maxX = -Infinity;
                let minY = Infinity, maxY = -Infinity;
                let minZ = Infinity, maxZ = -Infinity;
                for (const m of this.M) {
                    minX = Math.min(minX, m.p.x); maxX = Math.max(maxX, m.p.x);
                    minY = Math.min(minY, m.p.y); maxY = Math.max(maxY, m.p.y);
                    minZ = Math.min(minZ, m.p.z); maxZ = Math.max(maxZ, m.p.z);
                }
                const center = new V3((minX + maxX) * 0.5, (minY + maxY) * 0.5, (minZ + maxZ) * 0.5);
                for (const m of this.M) {
                    m.p.sub(center);
                    m.cur.sub(center);
                }
                let ext = 20;
                for (const m of this.M) ext = Math.max(ext, m.p.length());
                this.defaultDist = clamp((ext + 18) * 2.1, 130, 1100);
                this.k = Math.max(1, this.defaultDist / 110);
                this.di = this.dT = this.defaultDist;
            }

            const S = this.S = this.E.length <= 400 ? S0 : this.E.length <= 1200 ? 7 : 5;

            // ── ribbons + pulsos
            const mk = () => {
                const n = this.E.length * (S + 1) * 2, g = new THREE.BufferGeometry(), ix = [];
                g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
                g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
                for (let e = 0; e < this.E.length; e++) for (let i = 0; i < S; i++) { const a = (e * (S + 1) + i) * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
                g.setIndex(ix);
                const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, ...AB, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
                m.frustumCulled = false; m.renderOrder = 1; this.world.add(m); return m;
            };
            this.mC = mk(); this.mH = mk(); this.mH.visible = this.E.length <= 1500;
            const np = Math.min(200, this.E.length * 2);
            this.pulseSpeed = 2.2;
            this.pulses = Array.from({ length: np }, () => {
                const baseV = (1 + Math.random()) * this.pulseSpeed;
                return { e: this.E[this.E.length * Math.random() | 0], u: Math.random(), v: baseV, baseV };
            });
            this.pPos = new Float32Array(np * 3);
            const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(this.pPos, 3));
            this.pts = new THREE.Points(pg, new THREE.PointsMaterial({ map: BrainGraph.G('#fff1b8'), size: 1.45 * this.k, ...AB, transparent: true, depthWrite: false }));
            this.pts.frustumCulled = false; this.world.add(this.pts);
            for (const e of this.E) { e.vf = e.tv = 1; e.em = e.tEm = 1; e.tLit = 0; }
            this.setNodeStyle(this.nodeStyle);

            // Restaura câmera e Spotlight caso o usuário esteja voltando de um documento aberto pelo Grafo do Projeto
            const pr = BrainGraph._pendingProjectRestore;
            if (pr && this.canvas && this.canvas.id === 'projectGraphCanvas' && Date.now() < pr.expiresAt) {
                BrainGraph._pendingProjectRestore = null;
                this.th = pr.th; this.ph = pr.ph; this.di = pr.di; this.dT = pr.dT;
                this.tgt.copy(pr.tgt); this.tT.copy(pr.tgt); this.anim = null;
                this._ignoreResetUntil = Date.now() + 600;
                const nd = this.nodeMap.get(pr.selectedId);
                if (nd) this.selectNode(nd);
            }

            this._notifyCameraChange();
        }

        _mn(p, own, d) {
            const m = { p, cur: p.clone(), c: own.so ? own.so.p : p, d, out: [], ph: p.x * .35 + p.y * .3 + p.z * .4 + Math.random(), off: new V3(), vl: new V3(), own };
            this.M.push(m); return m;
        }
        _edge(a, b, w0, w1, own, br, bend) {
            const e = { a, b, w0, w1, col: own.ecol, br: br || 1, bend: new V3(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize().multiplyScalar(bend), P: a.cur, C: b.cur, M: new V3(), ph: Math.random() * 6, k: 0, tLit: 0, em: 1, tEm: 1, vf: 1, tv: 1, own, leaves: [] };
            this.E.push(e); a.out.push(e); return e;
        }

        _neuron(f, c, files, r, isRoot) {
            const rng = mulberry(hash(String(f.id))), rv = () => new V3(rng() - .5, rng() - .5, rng() - .5).normalize(), k = this.k;
            const col = this._col(f.group);
            const tier = this._tier(f);
            const ecolOrganic = rgb(mix(GOLD, col, .42));
            const ecolClean = rgb(mix('#ffffff', col, .86));
            const nb = {
                node: f, r, col, tier,
                ecolOrganic, ecolClean,
                ecol: this.nodeStyle === 'sphere' ? ecolClean : ecolOrganic,
                br: [], leaves: [],
                vf: 1, tv: 1, em: 1, tEm: 1,
                lo: tier <= 1 ? 1 : 0, spotLbl: 0, sph: 0
            };
            const so = this._mn(c.clone(), nb, 0); so.soma = 1; so.c = so.p; so.own = nb; nb.so = so; f.position = so.cur; nb.so.node = f;
            // visuais do soma orgânico (🧠 Neurônios)
            const shell = new THREE.Mesh(new THREE.SphereGeometry(r, 48, 32), new THREE.ShaderMaterial({
                transparent: true, depthWrite: false, ...AB, uniforms: { t: { value: 0 }, v: { value: 1 } },
                vertexShader: 'uniform float t;varying vec3 N,W;void main(){vec3 p=position;p+=normal*(sin(p.x*1.6+t)*sin(p.y*1.9+t*1.1)*sin(p.z*1.7+t*.9)*.45+sin(p.x*3.1-t*.7)*sin(p.z*2.7+t*.8)*.18);vec4 m=modelViewMatrix*vec4(p,1.);N=normalize(normalMatrix*normal);W=normalize(-m.xyz);gl_Position=projectionMatrix*m;}',
                fragmentShader: 'uniform float v;varying vec3 N,W;void main(){float f=pow(1.-abs(dot(N,W)),1.8);gl_FragColor=vec4(mix(vec3(.55,.35,.08),vec3(1.,.82,.4),f)*(.28+.58*f)*v,(.13+.32*f)*v);}'
            }));
            shell.scale.set(1 + rng() * .2, .85 + rng() * .2, .9 + rng() * .2);
            const nm = new THREE.ShaderMaterial({
                transparent: true, depthWrite: false, ...AB, uniforms: { t: { value: 0 }, v: { value: 1 }, c: { value: new THREE.Color(col) } },
                vertexShader: 'uniform float t;varying vec3 N,W,P;void main(){vec3 p=position;p+=normal*(sin(p.x*3.+t)*sin(p.y*3.4+t*1.2)*sin(p.z*3.1+t*.8)*.38+sin(p.x*6.-t*1.5+p.y*4.)*.1);P=p;vec4 m=modelViewMatrix*vec4(p,1.);N=normalize(normalMatrix*normal);W=normalize(-m.xyz);gl_Position=projectionMatrix*m;}',
                fragmentShader: 'uniform float t,v;uniform vec3 c;varying vec3 N,W,P;void main(){float f=pow(1.-abs(dot(N,W)),1.5);float s=.5+.5*sin(P.x*7.+P.y*5.+t*2.)*sin(P.z*6.-t*1.5+P.y*3.);gl_FragColor=vec4((c*(.32+.52*s)+vec3(f*.2))*v,(.2+.3*f+.15*s)*v);}'
            });
            const nu = new THREE.Group(), o = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), nm), n2 = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 3), nm);
            o.scale.setScalar(r * .62); n2.scale.set(r * .34, r * .28, r * .4); n2.rotation.set(1, 2, 0); nu.add(o, n2);

            // Esfera 3D com iluminação Fresnel nítida para o Modo Arquitetural Limpo (🪐 Esferas)
            const sm = new THREE.ShaderMaterial({
                transparent: true, depthWrite: true,
                uniforms: { v: { value: 1 }, c: { value: new THREE.Color(col) } },
                vertexShader: 'varying vec3 N,W;void main(){vec4 m=modelViewMatrix*vec4(position,1.);N=normalize(normalMatrix*normal);W=normalize(-m.xyz);gl_Position=projectionMatrix*m;}',
                fragmentShader: 'uniform float v;uniform vec3 c;varying vec3 N,W;void main(){float ndv=abs(dot(N,W));float rim=pow(1.-ndv,2.1);float lit=.38+.62*max(dot(N,normalize(vec3(.45,.75,.5))),0.);vec3 colOut=c*lit+mix(c,vec3(1.),.55)*rim*.65;gl_FragColor=vec4(colOut,(.88+.12*rim)*v);}'
            });
            const sphere = new THREE.Mesh(new THREE.SphereGeometry(r * .82, 28, 20), sm);
            sphere.visible = false;

            // Calibração de brilho aditivo por nível hierárquico
            const g1Scale = r * (tier === 0 ? 3.35 : tier === 1 ? 2.95 : tier === 2 ? 2.55 : 2.25);
            const g2Scale = r * (tier === 0 ? 5.5 : tier === 1 ? 4.4 : tier === 2 ? 3.5 : 2.9);
            nb.g1Base = tier === 0 ? .42 : tier === 1 ? .33 : tier === 2 ? .26 : .22;
            nb.g2Base = tier === 0 ? .22 : tier === 1 ? .14 : tier === 2 ? .09 : .06;
            const g1 = this._spr(col, g1Scale, nb.g1Base), g2 = this._spr('#ffb940', g2Scale, nb.g2Base);

            // Tipografia hierárquica: Sol & Projetos > Hubs 1º nível > Subpastas
            const lbScale = (isRoot ? 2.25 : tier === 0 ? 2.02 : tier === 1 ? 1.72 : tier === 2 ? 1.48 : 1.34) * k;
            const lbColor = tier === 0 ? '#fff6db' : tier === 1 ? '#ffe7b0' : '#ebd096';
            const lbWeight = tier === 0 ? '700' : '600';
            const maxChars = tier === 0 ? 28 : tier === 1 ? 26 : 24;
            const lb = this._label(this._text(f, maxChars), lbScale, lbColor, false, lbWeight);
            nb.maxChars = maxChars;

            const hitInfo = { node: f, kind: 'soma', mn: so, nb };
            g1.userData = { hit: hitInfo, isBody: true };
            lb.userData.hit = hitInfo;
            Object.assign(nb, { shell, nu, nm, sm, sphere, g1, g2, lb, ly: r * 1.45 + 1.15 * k });
            this.world.add(shell, nu, sphere, g1, g2, lb); this.hits.push(g1, lb);
            // dendritos
            const wd = d => .55 * Math.pow(.62, d);
            const grow = (par, dir, g, d, len) => {
                if (g.length === 1) {
                    const l = this._mn(par.p.clone().addScaledVector(dir, len * (1 + rng() * .5)), nb, d); l.file = g[0];
                    const e = this._edge(par, l, wd(d - 1), .05, nb, 1, .6); l.pe = e; e.leaves = [l]; nb.br.push(par); this._leaf(nb, l, g[0]); return [l];
                }
                const b = this._mn(par.p.clone().addScaledVector(dir, len), nb, d), e = this._edge(par, b, wd(d - 1), wd(d), nb, 1, .6); b.pe = e; nb.br.push(b);
                const h = Math.ceil(g.length / 2), L = [];
                for (const s of [g.slice(0, h), g.slice(h)]) if (s.length) L.push(...grow(b, dir.clone().addScaledVector(rv(), 1.2).normalize(), s, d + 1, len * (.7 + rng() * .2)));
                e.leaves = L; return L;
            };
            const nf = files.length;
            if (nf) {
                const kk = Math.min(nf, Math.max(3, Math.round(Math.sqrt(nf) * 1.8))), gr = Array.from({ length: kk }, () => []);
                files.forEach((fl, q) => gr[q % kk].push(fl));
                const off = rng() * 6;
                gr.forEach((g, q) => { const y = 1 - (q + .5) / kk * 2, s = Math.sqrt(1 - y * y), a = q * 2.4 + off; grow(so, new V3(Math.cos(a) * s, y, Math.sin(a) * s), g, 1, r + 3 + Math.min(nf, 12) * .45); });
            }
            if (!nb.br.length) nb.br.push(so);
            nb.br = [...new Set(nb.br)].filter(x => x !== so); if (!nb.br.length) nb.br.push(so);
            return nb;
        }

        _leaf(nb, l, fl) {
            const k = this.k, grpCol = this._col(fl.group);
            l.tintOrganic = mix(BULB, grpCol, .52);
            l.tintClean = mix('#ffffff', grpCol, .82);
            l.tint = this.nodeStyle === 'sphere' ? l.tintClean : l.tintOrganic;
            l.vf = l.tv = 1; l.em = l.tEm = 1; l.lo = 0; l.spotLbl = 0; l.nref = 0;
            const mt = this._meta(fl); l.bytes = mt.bytes; l.mtime = mt.mtime; l.sz = 1 + .35 * clamp((Math.log10(l.bytes + 1) - 3) / 2, -.5, 1);
            l.bulb = this._spr(l.tint, 1.7 * k); l.lab = this._label(this._text(fl, 30), .98 * k, '#fff6df', true);
            const hitInfo = { node: fl, kind: 'file', mn: l, lf: l };
            l.bulb.userData = { hit: hitInfo, isBody: true };
            l.lab.userData.hit = hitInfo;
            fl.position = l.cur; nb.leaves.push(l); this.leaves.push(l);
            this.leafByFileId.set(fl.id, l);
            this.world.add(l.bulb, l.lab); this.hits.push(l.bulb, l.lab);
        }

        // ── Estilo (🧠 Orgânico ⇄ 🪐 Arquitetural Limpo) / Ícones ──
        static getSavedNodeStyle() {
            try {
                return localStorage.getItem('ai_second_brain_node_style') || 'neuron';
            } catch (e) {
                return 'neuron';
            }
        }
        setNodeStyle(style) {
            this.nodeStyle = style === 'sphere' ? 'sphere' : 'neuron';
            try {
                localStorage.setItem('ai_second_brain_node_style', this.nodeStyle);
            } catch (e) {}
            const sp = this.nodeStyle === 'sphere';
            for (const n of this.N) {
                n.shell.visible = n.nu.visible = !sp;
                n.sphere.visible = sp;
                n.g2.visible = !sp;
                n.ecol = sp ? n.ecolClean : n.ecolOrganic;
            }
            for (const e of this.E) {
                if (e.kind !== 'ref' && e.own) e.col = e.own.ecol;
            }
            for (const l of this.leaves) {
                l.tint = sp ? l.tintClean : l.tintOrganic;
                if (l.bulb && l.bulb.material) l.bulb.material.map = BrainGraph.G(l.tint);
            }
            if (this.pts) this.pts.visible = !sp;
            if (this.mH) this.mH.visible = !sp && this.E.length <= 1500;
        }
        toggleNodeStyle() { const n = this.nodeStyle === 'neuron' ? 'sphere' : 'neuron'; this.setNodeStyle(n); return n; }
        setShowIcons(show) {
            this.showIcons = Boolean(show);
            for (const n of this.N) this._paint(n.lb, this._text(n.node, n.maxChars || 26));
            for (const l of this.leaves) this._paint(l.lab, this._text(l.file, 30));
        }

        // ── Câmera / HUD ────────────────────────────
        _dollyTo(d) { this.dT = clamp(d, 22, this.defaultDist * 3.5); }
        zoomIn() { this._dollyTo(this.dT * .82); this._notifyCameraChange(); }
        zoomOut() { this._dollyTo(this.dT * 1.22); this._notifyCameraChange(); }
        rotateBy(r) { this.th += r; }
        toggleAutoOrbit() { this.autoRotate = !this.autoRotate; this._notifyCameraChange(); return this.autoRotate; }
        _flyTo(th, ph, di, tgt) { this.anim = { t: 0, a: { th: this.th, ph: this.ph, di: this.di, tg: this.tgt.clone() }, b: { th, ph, di, tg: tgt.clone() } }; }
        resetView() {
            if (this._ignoreResetUntil && Date.now() < this._ignoreResetUntil) {
                this._ignoreResetUntil = 0;
                return;
            }
            this.clearSelection();
            this._flyTo(0.6, 1.3, this.defaultDist, new V3());
            this.dT = this.defaultDist;
        }
        focusNode(node) {
            if (!node) return;
            this.selectNode(node);
            const p = node.position ? node.position.clone() : new V3();
            const d = node.isFolder || node.isCentral ? 55 * Math.max(1, this.k * .6) : 38 * Math.max(1, this.k * .6);
            this._flyTo(this.th, this.ph, d, p); this.dT = d;
        }
        pulseSurge() {
            if (this.pulses) {
                this.pulses.forEach(p => { p.v = 7.6 + Math.random() * 4.8; });
            }
            this.reheat();
        }
        reheat() {
            for (const m of this.M) { m.vl.add(this.tmp.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(26)); }
        }
        _notifyCameraChange() {
            if (!this.onCameraChange) return;
            const zp = Math.round(this.defaultDist / this.di * 100);
            this.onCameraChange({ scale: zp / 100, zoomPercent: zp, rotationDeg: 0, autoOrbit: this.autoRotate, autoRotate: this.autoRotate });
        }

        // ── Metadados, referências e navegação de busca ──
        _meta(n) {
            if (n._meta) return n._meta;
            const arr = (window.VAULT_SNAPSHOT && window.VAULT_SNAPSHOT.files) || [];
            if (this._fsrc !== arr) { this._fsrc = arr; this._fidx = new Map(arr.map(x => [x.id, x])); }
            const m = this._fidx.get(n.id) || {};
            return n._meta = { content: n.content || m.content || '', mtime: n.mtime || m.mtime || 0, bytes: n.bytes || m.size || 0, links: n.outgoingLinks || m.outgoingLinks || [] };
        }
        _base(x) { x = String(x || ''); try { x = decodeURIComponent(x); } catch (e) { } return x.split('#')[0].split('|')[0].split(/[\\/]/).pop().replace(/\.(md|markdown)$/i, '').trim().toLowerCase(); }
        _refs(n) {
            const m = this._meta(n), out = [];
            for (const u of m.links) if (/\.(md|markdown)(#|$)/i.test(u)) out.push(u);
            const c = m.content;
            if (c && c.length < 4e5) {
                let r; const w = /\[\[([^\]|#]+)/g, l = /\]\(([^)#\s]+\.md)\)/gi;
                while ((r = w.exec(c))) out.push(r[1]);
                while ((r = l.exec(c))) if (!/^https?:/i.test(r[1])) out.push(r[1]);
            }
            return out;
        }
        _goto(i) { const n = this._results.length; if (!n) return; this._ri = ((i % n) + n) % n; this.focusNode(this._results[this._ri]); }
        nextResult(dir) { if (!this._results.length) return false; this._goto(this._ri + (dir || 1)); return true; }

        // ── Categorias, filtros e cores ─────────────
        getDynamicCategories() {
            const catMap = new Map(); let totalDocs = 0;
            for (const node of this.nodes) {
                if (node.isCentral || node.id === 'brain') continue;
                const isDoc = !node.isFolder; if (isDoc) totalDocs++;
                const groupKey = node.group || 'h-folder';
                if (!catMap.has(groupKey)) {
                    let label = (window.HIERARCHY_PALETTE && window.HIERARCHY_PALETTE[groupKey] && window.HIERARCHY_PALETTE[groupKey].label);
                    if (!label) { label = groupKey.replace(/^h-dir-|^h-/, '').replace(/[-_]/g, ' '); label = label.charAt(0).toUpperCase() + label.slice(1); }
                    const icon = (window.FOLDER_ICONS && window.FOLDER_ICONS[groupKey]) || (node.isFolder ? '📂' : '📄');
                    catMap.set(groupKey, { key: groupKey, label, icon, color: this._col(groupKey), docCount: 0, nodeCount: 0 });
                }
                const cat = catMap.get(groupKey); cat.nodeCount++; if (isDoc) cat.docCount++;
            }
            return { totalDocs, categories: Array.from(catMap.values()).sort((a, b) => (b.docCount - a.docCount) || a.label.localeCompare(b.label)) };
        }
        setCategoryFilter(key) {
            this.highlightedCategory = null;
            this.currentCategory = (key === 'all' || !key) ? null : key;
            if (this.selectedNode && this.currentCategory && this.selectedNode.group !== this.currentCategory) {
                this.clearSelection();
            }
            return this._applyCombinedFilter();
        }
        filterNodes(q) { this.currentQuery = (q || '').trim(); return this._applyCombinedFilter(); }
        _applyCombinedFilter() {
            const q = norm(this.currentQuery), hasQ = q.length > 0, cat = this.currentCategory, hasCat = Boolean(cat);
            const sat = this.nodes.filter(n => !n.isCentral && n.id !== 'brain'), total = sat.length;
            this.searchLabelSet.clear();
            if (!hasQ && !hasCat) { this.visSet = null; this._results = []; this._nMatch = 0; this.highlightedCategory = null; this._applyVis(); return { matchedCount: total, totalCount: total, isFiltering: false }; }
            const vis = new Set(); let matched = 0;
            for (const n of this.nodes) if (n.isCentral || n.id === 'brain') vis.add(n.id);
            for (const n of sat) {
                const okCat = !hasCat || n.group === cat;
                const okTxt = !hasQ || norm(n.label).includes(q) || norm(n.path).includes(q) || norm(n.id).includes(q);
                if (!(okCat && okTxt)) continue;
                if (!n.isFolder) { matched++; this.searchLabelSet.add(n.id); }
                let cur = n.id; while (cur) { vis.add(cur); cur = this.parentOf.get(cur); }
            }
            if (matched === 0 && hasCat && vis.size > 1) matched = [...vis].filter(id => { const n = this.nodeMap.get(id); return n && !n.isCentral && n.id !== 'brain' && !n.isFolder; }).length;
            this.visSet = vis; this._applyVis(); this._nMatch = matched; this._results = [];
            if (hasQ) {
                const mf = sat.filter(n => this.searchLabelSet.has(n.id)).sort((a, b) => (a.label || '').localeCompare(b.label || ''));
                this._results = mf.length ? mf : sat.filter(n => n.isFolder && vis.has(n.id) && norm(n.label).includes(q));
                if (this._results.length) { clearTimeout(this._ft); this._ft = setTimeout(() => this._goto(0), 250); }
            }
            return { matchedCount: matched, totalCount: total, isFiltering: true };
        }
        _isVis(n) { return !this.visSet || this.visSet.has(n.id); }
        _applyVis() {
            this._visVer++;
            for (const n of this.N) n.tv = this._isVis(n.node) ? 1 : 0;
            for (const l of this.leaves) l.tv = this._isVis(l.file) ? 1 : 0;
            for (const e of this.E) e.tv = e.link ? ((e.kind === 'ref' ? e.a.tv && e.b.tv : e.na.tv && e.nb.tv) ? 1 : 0) : (e.leaves.some(l => l.tv) || (!e.leaves.length && e.own.tv) ? 1 : 0);
        }
        highlightCategory(key) { if (!key || key === 'all') return this.clearCategoryHighlight(); this.highlightedCategory = key; }
        clearCategoryHighlight() { this.highlightedCategory = null; }
        updateGroupColor(groupKey, hex) {
            if (!hex) return;
            if (!this.groupColors[groupKey]) this.groupColors[groupKey] = { fill: hex, stroke: hex, glow: hex }; else { this.groupColors[groupKey].fill = hex; this.groupColors[groupKey].stroke = hex; }
            const sp = this.nodeStyle === 'sphere';
            for (const n of this.N) if (n.node.group === groupKey) {
                n.col = hex;
                n.nm.uniforms.c.value.set(hex);
                if (n.sm && n.sm.uniforms && n.sm.uniforms.c) n.sm.uniforms.c.value.set(hex);
                n.g1.material.map = BrainGraph.G(hex);
                n.ecolOrganic = rgb(mix(GOLD, hex, .42));
                n.ecolClean = rgb(mix('#ffffff', hex, .86));
                n.ecol = sp ? n.ecolClean : n.ecolOrganic;
                for (const e of this.E) if (e.own === n && e.kind !== 'ref') e.col = n.ecol;
            }
            for (const l of this.leaves) if (l.file.group === groupKey) {
                l.tintOrganic = mix(BULB, hex, .52);
                l.tintClean = mix('#ffffff', hex, .82);
                l.tint = sp ? l.tintClean : l.tintOrganic;
                l.bulb.material.map = BrainGraph.G(l.tint);
            }
        }

        // ── Eventos ─────────────────────────────────
        _rel(e) { const r = this.canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
        _pick(x, y) {
            this.raycaster.setFromCamera({ x: x / this.width * 2 - 1, y: -(y / this.height) * 2 + 1 }, this.camera);
            const candidates = this.hits.filter(h => {
                if (!h.visible) return false;
                if (h.userData && h.userData.isBody) {
                    const hi = h.userData.hit;
                    const vf = hi && hi.nb ? hi.nb.vf : (hi && hi.lf ? hi.lf.vf : 1);
                    return vf > .2;
                }
                return h.material && h.material.opacity > .22;
            });
            const hs = this.raycaster.intersectObjects(candidates);
            if (!hs.length) return null;
            if (this.selectedNode || this.selLink) {
                for (const h of hs) {
                    const hi = h.object.userData && h.object.userData.hit;
                    if (!hi) continue;
                    const em = hi.nb ? hi.nb.em : (hi.lf ? hi.lf.em : 1);
                    if (em > .35) return hi;
                }
            }
            for (const h of hs) if (h.object.userData && h.object.userData.hit) return h.object.userData.hit;
            return null;
        }
        _pickLink(x, y) {
            const S = this.S; let b = null, bd = 12; const pv = this.tmp3;
            for (const e of this.E) {
                if (!e.link || e.vf < .5) continue;
                for (let i = 0; i <= S; i += 2) {
                    this._bez(e, i / S, pv).project(this.camera); if (pv.z > 1) continue;
                    const d = Math.hypot((pv.x + 1) / 2 * this.width - x, (1 - pv.y) / 2 * this.height - y); if (d < bd) { bd = d; b = e; }
                }
            }
            return b;
        }
        _drag(x, y, m) {
            if (this.grab !== m) { this.grab = m; this.camera.getWorldDirection(this.tmp2); this.plane.setFromNormalAndCoplanarPoint(this.tmp2, m.cur); this.canvas.style.cursor = 'grabbing'; }
            this.raycaster.setFromCamera({ x: x / this.width * 2 - 1, y: -(y / this.height) * 2 + 1 }, this.camera);
            if (this.raycaster.ray.intersectPlane(this.plane, this.tmp2)) { m.off.copy(this.tmp2).sub(m.p); m.vl.set(0, 0, 0); }
        }
        _setupEvents() {
            const cv = this.canvas;
            document.addEventListener('keydown', e => {
                if (!cv.getClientRects().length) return;
                if (e.key === 'Enter' && e.target && e.target.tagName === 'INPUT' && this._results.length) {
                    e.preventDefault(); this.nextResult(e.shiftKey ? -1 : 1); return;
                }
                const ae = document.activeElement;
                const isEdit = ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.tagName === 'SELECT' || ae.isContentEditable);
                if (isEdit) return;

                if (e.key === 'Escape' && (this.selectedNode || this.selLink)) {
                    this.clearSelection();
                } else if (e.key === 'Backspace' && this.selectedNode) {
                    if (this.stepUpSelection()) e.preventDefault();
                } else if (e.key === '?') {
                    e.preventDefault();
                    BrainGraph.setHintsCollapsed(!BrainGraph.isHintsCollapsed());
                }
            });
            cv.addEventListener('contextmenu', e => e.preventDefault());
            cv.addEventListener('pointerdown', e => {
                this._ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY }); cv.setPointerCapture(e.pointerId);
                if (this._ptrs.size === 2) { const [a, b] = [...this._ptrs.values()]; this._pinch = { d: Math.hypot(a.x - b.x, a.y - b.y) || 1, dT: this.dT }; this._down = null; this.grab = null; return; }
                if (this._ptrs.size > 2) return;
                const p = this._rel(e), h = this._pick(p.x, p.y);
                this._down = { x: e.clientX, y: e.clientY, m: 0, pan: e.button === 2 || e.shiftKey, g: h && h.mn };
                this._hideTip();
            });
            cv.addEventListener('pointermove', e => {
                if (this._ptrs.has(e.pointerId)) this._ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
                if (this._pinch && this._ptrs.size === 2) { const [a, b] = [...this._ptrs.values()]; this._dollyTo(this._pinch.dT * this._pinch.d / (Math.hypot(a.x - b.x, a.y - b.y) || 1)); this._notifyCameraChange(); return; }
                const p = this._rel(e); this._mx = p.x; this._my = p.y; const d = this._down; if (!d) return;
                const dx = e.clientX - d.x, dy = e.clientY - d.y; d.m += Math.abs(dx) + Math.abs(dy); d.x = e.clientX; d.y = e.clientY;
                if (d.g) { if (d.m > 6) this._drag(p.x, p.y, d.g); }
                else if (d.pan) { const s = this.di * .0016; this.camera.updateMatrix(); const r = this.tmp.setFromMatrixColumn(this.camera.matrix, 0), u = this.tmp2.setFromMatrixColumn(this.camera.matrix, 1); this.tT.addScaledVector(r, -dx * s).addScaledVector(u, dy * s); this.tgt.copy(this.tT); this.anim = null; }
                else { this.th -= dx * .005; this.ph = clamp(this.ph - dy * .005, .15, 2.99); }
            });
            const up = e => {
                this._ptrs.delete(e.pointerId); if (this._ptrs.size < 2) this._pinch = null;
                const d = this._down; this._down = null; this.grab = null; if (!d || d.m >= 6 || e.type === 'pointercancel') return;
                const p = this._rel(e), h = this._pick(p.x, p.y);
                const now = performance.now();
                if (h) {
                    const isRapidSecondClick = this._lastClickId === h.node.id && (now - this._lastClickAt) < 360;
                    this._lastClickAt = now;
                    this._lastClickId = h.node.id;
                    if (this.selectedNode === h.node && !isRapidSecondClick) {
                        this.clearSelection();
                        return;
                    }
                    this.selectNode(h.node);
                    return;
                }
                this._lastClickId = null;
                const l = this._pickLink(p.x, p.y);
                if (l) {
                    this.selLink = l !== this.selLink ? l : null;
                    this.selectedNode = null;
                    this._updateSpotlightBar();
                    if (this.onNodeClick) this.onNodeClick(null);
                    return;
                }
                this.clearSelection();
            };
            cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
            cv.addEventListener('pointerleave', () => { this._mx = null; this.hoveredNode = null; this.hovLink = null; this._hideTip(); });
            cv.addEventListener('dblclick', e => {
                const p = this._rel(e), h = this._pick(p.x, p.y);
                if (h) this._openDocFromGraph(h.node);
            });
            cv.addEventListener('wheel', e => { e.preventDefault(); this._dollyTo(this.dT * Math.exp(e.deltaY * .0012)); this._notifyCameraChange(); }, { passive: false });
        }

        // ── Motor de Spotlight (Clique) & Preview Suave (Hover) ──
        _lightPath(m, emVal, litVal, litSet) {
            for (let x = m; x && x.pe; x = x.pe.a) {
                x.pe.tEm = Math.max(x.pe.tEm, emVal);
                x.pe.tLit = Math.max(x.pe.tLit, litVal);
                if (litSet) litSet.add(x.pe);
            }
        }
        _lightInternal(nb, emVal, litVal, litSet) {
            for (const e of this.E) {
                if (!e.link && e.own === nb) {
                    e.tEm = Math.max(e.tEm, emVal);
                    e.tLit = Math.max(e.tLit, litVal);
                    if (litSet && litVal > .3) litSet.add(e);
                }
            }
        }
        _lightSpine(startFolderId, emSoma, emEdge, litSet, immediateParentId) {
            let cur = startFolderId;
            while (cur) {
                const nb = this.neuronById.get(cur);
                if (nb) {
                    nb.tEm = Math.max(nb.tEm, emSoma);
                    if (nb.node.isCentral || nb.node.hkind === 'project' || cur === immediateParentId) {
                        nb.spotLbl = 1;
                    }
                    if (nb.up) {
                        nb.up.tEm = Math.max(nb.up.tEm, emEdge);
                        nb.up.tLit = Math.max(nb.up.tLit, .75);
                        if (litSet) litSet.add(nb.up);
                        this._lightPath(nb.up.a, emEdge, .55, litSet);
                        this._lightPath(nb.up.b, emEdge, .55, litSet);
                    }
                }
                cur = this.parentOf.get(cur);
            }
        }

        _computeFocus() {
            const hn = this.hoveredNode, sn = this.selectedNode, hl = this.highlightedCategory;
            const hlk = this.hovLink, slk = this.selLink;
            const sig = [hlk ? hlk.hid : '', slk ? slk.hid : '', hn ? hn.id : '', sn ? sn.id : '', hl || '', this._visVer].join('~');
            if (sig === this.lastSig) return;
            this.lastSig = sig;

            // 1. Destaque por categoria (hover no painel Camadas & Cores)
            if (hl) {
                const lit = new Set();
                for (const n of this.N) {
                    const match = n.node.group === hl || n.leaves.some(x => x.file.group === hl);
                    n.tEm = match ? 1 : .16;
                    n.spotLbl = match && n.tier <= 2 ? 1 : -1;
                }
                for (const l of this.leaves) {
                    const match = l.file.group === hl;
                    l.tEm = match ? 1 : .14;
                    l.spotLbl = 0;
                }
                for (const e of this.E) {
                    const match = !e.link
                        ? ((e.leaves[0] ? e.leaves.some(x => x.file.group === hl) : e.own.node.group === hl))
                        : (e.kind === 'ref' ? (e.a.file.group === hl && e.b.file.group === hl) : (e.na.node.group === hl && e.nb.node.group === hl));
                    e.tEm = match ? 1 : .12;
                    e.tLit = match ? .85 : 0;
                    if (match) lit.add(e);
                }
                this.litSet = lit;
                this.spotEdges = lit.size ? [...lit] : null;
                return;
            }

            const isLocked = Boolean(sn || slk);
            const activeNode = sn || hn;
            const activeLink = slk || (!sn ? hlk : null);

            // 2. Estado neutro (nenhum nó/link selecionado nem sob hover)
            if (!activeNode && !activeLink) {
                for (const n of this.N) { n.tEm = 1; n.spotLbl = 0; }
                for (const l of this.leaves) { l.tEm = 1; l.spotLbl = 0; }
                for (const e of this.E) { e.tEm = 1; e.tLit = 0; }
                this.litSet = null;
                this.spotEdges = null;
                return;
            }

            // 3. Spotlight travado no clique (~88% dim no resto) vs. Preview suave no hover (~58% dim)
            const dimN = isLocked ? .12 : .44;
            const dimL = isLocked ? .10 : .38;
            const dimE = isLocked ? .08 : .30;
            const defaultLbl = isLocked ? -1 : 0;

            for (const n of this.N) { n.tEm = dimN; n.spotLbl = defaultLbl; }
            for (const l of this.leaves) { l.tEm = dimL; l.spotLbl = defaultLbl; }
            for (const e of this.E) { e.tEm = dimE; e.tLit = 0; }

            const lit = new Set();

            if (activeLink) {
                activeLink.tEm = 1; activeLink.tLit = 1; lit.add(activeLink);
                this._lightPath(activeLink.a, 1, 1, lit);
                this._lightPath(activeLink.b, 1, 1, lit);
                if (activeLink.kind === 'ref') {
                    for (const lf of [activeLink.a, activeLink.b]) {
                        if (lf && lf.file) {
                            lf.tEm = 1; lf.spotLbl = 1;
                            if (lf.own) { lf.own.tEm = Math.max(lf.own.tEm, .92); lf.own.spotLbl = 1; }
                        }
                    }
                } else {
                    for (const nb of [activeLink.na, activeLink.nb]) {
                        if (!nb) continue;
                        nb.tEm = 1; nb.spotLbl = 1;
                        this._lightInternal(nb, .92, .85, lit);
                        for (const lf of nb.leaves) { lf.tEm = .92; if (isLocked) lf.spotLbl = 1; }
                    }
                }
            } else if (activeNode) {
                if (activeNode.isFolder || activeNode.isCentral) {
                    const nb = this.neuronById.get(activeNode.id);
                    if (nb) {
                        nb.tEm = 1; nb.spotLbl = 1;
                        this._lightInternal(nb, 1, 1, lit);
                        const revealDirectTips = isLocked || nb.leaves.length <= 14;
                        for (const lf of nb.leaves) {
                            lf.tEm = 1;
                            if (revealDirectTips) lf.spotLbl = 1;
                        }
                        for (const e of this.E) {
                            if (e.kind === 'ref' && (e.a.own === nb || e.b.own === nb)) {
                                e.tEm = Math.max(e.tEm, .92); e.tLit = Math.max(e.tLit, .95); lit.add(e);
                                const other = e.a.own === nb ? e.b : e.a;
                                other.tEm = Math.max(other.tEm, .88);
                                if (isLocked) other.spotLbl = 1;
                                this._lightPath(other, .78, .65, lit);
                                if (other.own) { other.own.tEm = Math.max(other.own.tEm, .58); other.own.spotLbl = 1; }
                            }
                        }

                        const directKids = this.childFoldersOf.get(activeNode.id) || [];
                        const isMacroHub = Boolean(activeNode.isCentral || activeNode.id === 'dir:projects');

                        if (isMacroHub) {
                            for (const kid of directKids) {
                                const knb = this.neuronById.get(kid.id);
                                if (!knb) continue;
                                knb.tEm = .94; knb.spotLbl = 1;
                                if (knb.up) {
                                    knb.up.tEm = .95; knb.up.tLit = .9; lit.add(knb.up);
                                    this._lightPath(knb.up.a, .85, .6, lit);
                                    this._lightPath(knb.up.b, .85, .6, lit);
                                }
                            }
                        } else {
                            const queue = [];
                            for (const kid of directKids) {
                                const knb = this.neuronById.get(kid.id);
                                if (!knb) continue;
                                knb.tEm = .92; knb.spotLbl = 1;
                                if (knb.up) {
                                    knb.up.tEm = .95; knb.up.tLit = .88; lit.add(knb.up);
                                    this._lightPath(knb.up.a, .85, .6, lit);
                                    this._lightPath(knb.up.b, .85, .6, lit);
                                }
                                this._lightInternal(knb, isLocked ? .80 : .65, .55, lit);
                                for (const lf of knb.leaves) lf.tEm = Math.max(lf.tEm, isLocked ? .80 : .62);
                                const grand = this.childFoldersOf.get(kid.id) || [];
                                for (const g of grand) queue.push(g);
                            }
                            while (queue.length) {
                                const sub = queue.shift();
                                const snb = this.neuronById.get(sub.id);
                                if (snb) {
                                    const subEm = isLocked ? .60 : .48;
                                    snb.tEm = Math.max(snb.tEm, subEm);
                                    if (snb.spotLbl === -1) snb.spotLbl = 0;
                                    if (snb.up) { snb.up.tEm = Math.max(snb.up.tEm, subEm); snb.up.tLit = Math.max(snb.up.tLit, .4); lit.add(snb.up); }
                                    this._lightInternal(snb, subEm * .92, .35, lit);
                                    for (const lf of snb.leaves) lf.tEm = Math.max(lf.tEm, subEm * .92);
                                }
                                const more = this.childFoldersOf.get(sub.id) || [];
                                for (const m of more) queue.push(m);
                            }
                        }

                        const parentId = this.parentOf.get(activeNode.id);
                        this._lightSpine(parentId, .48, .78, lit, parentId);
                    }
                } else {
                    const lf = this.leafByFileId.get(activeNode.id);
                    if (lf) {
                        lf.tEm = 1; lf.spotLbl = 1;
                        this._lightPath(lf, 1, 1, lit);
                        const nb = lf.own;
                        if (nb) {
                            nb.tEm = .96; nb.spotLbl = 1;
                            const sibEm = isLocked ? .28 : .52;
                            this._lightInternal(nb, sibEm, .2, null);
                            this._lightPath(lf, 1, 1, lit);
                            for (const sib of nb.leaves) {
                                if (sib !== lf) sib.tEm = Math.max(sib.tEm, sibEm);
                            }
                            const parentId = this.parentOf.get(nb.node.id);
                            this._lightSpine(parentId, .44, .72, lit, parentId);
                        }
                        for (const e of this.E) {
                            if (e.kind === 'ref' && (e.a === lf || e.b === lf)) {
                                e.tEm = 1; e.tLit = 1; lit.add(e);
                                const other = e.a === lf ? e.b : e.a;
                                other.tEm = .95; other.spotLbl = 1;
                                this._lightPath(other, .9, .85, lit);
                                if (other.own) { other.own.tEm = Math.max(other.own.tEm, .82); other.own.spotLbl = 1; }
                            }
                        }
                    }
                }
            }

            // 4. Peek ao passar o mouse em outro nó enquanto o Spotlight está travado
            if (isLocked && hn && hn !== sn) {
                if (hn.isFolder || hn.isCentral) {
                    const hnb = this.neuronById.get(hn.id);
                    if (hnb) { hnb.tEm = Math.max(hnb.tEm, .78); hnb.spotLbl = 1; }
                } else {
                    const hlf = this.leafByFileId.get(hn.id);
                    if (hlf) {
                        hlf.tEm = Math.max(hlf.tEm, .9); hlf.spotLbl = 1;
                        this._lightPath(hlf, .72, .6, null);
                        if (hlf.own) { hlf.own.tEm = Math.max(hlf.own.tEm, .68); hlf.own.spotLbl = 1; }
                    }
                }
            }

            this.litSet = lit;
            this.spotEdges = isLocked && lit.size ? [...lit] : null;
        }

        // ── Projeção 2D de Sprites para Anti-Colisão de Rótulos ──
        _projectLabelBox(worldPos, sprite, padX, padY) {
            const p = this.tmp3.copy(worldPos).project(this.camera);
            if (p.z > 1 || p.z < -1) return null;
            const dist = this.camera.position.distanceTo(worldPos);
            if (dist < 1) return null;
            const sx = (p.x + 1) * .5 * this.width;
            const sy = (1 - p.y) * .5 * this.height;
            const kPx = this.height / (2 * dist * HALF_TAN_55);
            const pw = sprite.scale.x * kPx;
            const ph = sprite.scale.y * kPx;
            const left = sprite.userData.lb && sprite.userData.lb.left;
            const x0 = (left ? sx : sx - pw * .5) - padX;
            const x1 = (left ? sx + pw : sx + pw * .5) + padX;
            const y0 = (left ? sy - ph * .5 : sy - ph) - padY;
            const y1 = (left ? sy + ph * .5 : sy) + padY;
            if (x1 < 0 || x0 > this.width || y1 < 0 || y0 > this.height) return null;
            return [x0, y0, x1, y1, sx, sy];
        }
        _overlapsBox(box, accepted) {
            for (let i = 0; i < accepted.length; i++) {
                const b = accepted[i];
                if (box[0] < b[2] && box[2] > b[0] && box[1] < b[3] && box[3] > b[1]) return true;
            }
            return false;
        }

        // ── Render ──────────────────────────────────
        _bez(e, u, o) { return o.copy(e.P).multiplyScalar((1 - u) * (1 - u)).addScaledVector(e.M, 2 * u * (1 - u)).addScaledVector(e.C, u * u); }
        _fill(g, wm, bm) {
            const S = this.S;
            const P = g.attributes.position.array, C = g.attributes.color.array, pp = this.tmp, tg = this.tmp2, sd = this.F, vv = this.tmp3; let q = 0;
            const sphere = this.nodeStyle === 'sphere' ? .52 : 1;
            for (const e of this.E) for (let i = 0; i <= S; i++) {
                const u = i / S; this._bez(e, u, pp);
                tg.copy(e.M).sub(e.P).multiplyScalar(2 * (1 - u)).addScaledVector(vv.copy(e.C).sub(e.M), 2 * u);
                const wEm = .55 + .45 * e.em;
                sd.crossVectors(tg, vv.copy(this.camera.position).sub(pp)).normalize().multiplyScalar((e.w0 + (e.w1 - e.w0) * u) * wm * wEm * this.k * sphere / 2 * (1 + Math.max(e.k, 0) * (e.link ? 1.45 : .6)) * (e.link ? .5 + .5 * Math.sin(Math.PI * u) : 1) * e.vf);
                const br = bm * e.br * e.em * (e.link ? .5 * Math.pow(Math.max(Math.sin(Math.PI * u), 0), .6) : 1) * (1 + Math.max(e.k, 0) * .85) * (.55 + .45 * (1 - u)) * e.vf;
                for (const s of [1, -1]) { P[q] = pp.x + sd.x * s; P[q + 1] = pp.y + sd.y * s; P[q + 2] = pp.z + sd.z * s; C[q] = e.col[0] * br; C[q + 1] = e.col[1] * br; C[q + 2] = e.col[2] * br; q += 3; }
            }
            g.attributes.position.needsUpdate = g.attributes.color.needsUpdate = true;
        }

        _step(dt, t) {
            const F = this.F, tm = this.tmp, sb = Math.min(dt, .033), ek = Math.min(1, dt * 8.5);
            const isSphere = this.nodeStyle === 'sphere';
            const wobbleMul = isSphere ? .05 : 1;

            // física elástica
            for (const n of this.M) {
                if (n === this.grab) continue;
                F.copy(n.off).multiplyScalar(-7);
                if (n.pe) F.addScaledVector(tm.copy(n.pe.a.off).sub(n.off), 25);
                for (const e of n.out) if (!e.link && e.a === n) F.addScaledVector(tm.copy(e.b.off).sub(n.off), 25);
                n.vl.addScaledVector(F, sb).multiplyScalar(Math.exp(-2.4 * sb));
            }
            for (const n of this.M) if (n !== this.grab) n.off.addScaledVector(n.vl, sb);
            for (const n of this.M) {
                if (n.soma) { n.cur.copy(n.p).add(n.off); continue; }
                const a = (.07 * n.p.distanceTo(n.c) + .15) * .5 * wobbleMul, p = n.ph;
                n.cur.set(n.p.x + (Math.sin(t * .8 + p) + .5 * Math.sin(t * 1.7 + p * 2)) * a, n.p.y + (Math.sin(t * .7 + p * 1.3 + 2) + .5 * Math.sin(t * 1.5 + p)) * a, n.p.z + (Math.cos(t * .75 + p * .7) + .5 * Math.sin(t * 1.9 + p * 1.6)) * a).add(n.off);
            }
            for (const e of this.E) {
                tm.copy(e.P).add(e.C).multiplyScalar(.5); let bn = e.bend;
                if (e.link) { this.tmp2.copy(e.C).sub(e.P); this.tmp3.copy(e.bend).addScaledVector(this.tmp2, -e.bend.dot(this.tmp2) / (this.tmp2.lengthSq() || 1)); bn = this.tmp3; }
                e.M.copy(tm).addScaledVector(bn, e.P.distanceTo(e.C) * (1 + .25 * wobbleMul * Math.sin(t * .8 + e.ph)));
                e.vf += (e.tv - e.vf) * ek;
            }

            // visibilidade / Spotlight / ênfase suave
            this._computeFocus();
            for (const n of this.N) { n.vf += (n.tv - n.vf) * ek; n.em += (n.tEm - n.em) * ek; }
            for (const l of this.leaves) { l.vf += (l.tv - l.vf) * ek; l.em += (l.tEm - l.em) * ek; }
            for (const e of this.E) { e.em += (e.tEm - e.em) * ek; e.k += (e.tLit - e.k) * ek; }

            const rm = isSphere ? .92 : 1;
            if (this.E.length <= 600 || (this._fr++ & 1) === 0) { if (this.mH.visible) this._fill(this.mH.geometry, 3.2, .15 * rm); this._fill(this.mC.geometry, 1, .8 * rm); }

            // pulsos elétricos (apenas no modo Orgânico)
            if (this.pts.visible) {
                const pa = this.pPos;
                const spotPool = this.spotEdges;
                const maxActivePulses = spotPool ? Math.min(this.pulses.length, Math.max(14, spotPool.length * 3)) : this.pulses.length;
                this.pulses.forEach((p, i) => {
                    if (i >= maxActivePulses) { pa[i * 3] = 0; pa[i * 3 + 1] = -1e5; pa[i * 3 + 2] = 0; return; }
                    if (p.v > p.baseV) {
                        p.v += (p.baseV - p.v) * Math.min(1, dt * 1.2);
                    }
                    if (spotPool && p.e.tEm < .45) {
                        p.e = spotPool[i % spotPool.length];
                        p.u = Math.random();
                    }
                    p.u += p.v * dt / Math.max(2, p.e.P.distanceTo(p.e.C));
                    if (p.u > 1) {
                        p.u = 0;
                        if (spotPool) {
                            const outs = p.e.b.out.filter(x => x.tEm >= .45);
                            p.e = outs.length ? outs[outs.length * Math.random() | 0] : spotPool[(spotPool.length * Math.random()) | 0];
                        } else {
                            p.e = p.e.b.out.length ? p.e.b.out[p.e.b.out.length * Math.random() | 0] : this.E[this.E.length * Math.random() | 0];
                        }
                    }
                    if (p.e.vf < .3 || p.e.em < .22) { pa[i * 3] = 0; pa[i * 3 + 1] = -1e5; pa[i * 3 + 2] = 0; return; }
                    this._bez(p.e, p.u, this.tmp); pa[i * 3] = this.tmp.x; pa[i * 3 + 1] = this.tmp.y; pa[i * 3 + 2] = this.tmp.z;
                });
                this.pts.geometry.attributes.position.needsUpdate = true;
            }

            // ── Neurônios + LOD Hierárquico de Rótulos + Anti-Colisão 2D ──
            const cp = this.camera.position, ref = this.defaultDist, hn = this.hoveredNode, sn = this.selectedNode, k = this.k;
            const zoom = ref / Math.max(1, this.di);
            const mouse = this._mx !== null && !this._down;
            const acceptedBoxes = [];
            const folderCandidates = [];

            this.N.forEach((n, i) => {
                const v = n.vf * n.em, so = n.so.cur, on = n.node === hn || n.node === sn;
                const d = cp.distanceTo(so), dRatio = d / ref;
                for (const o of [n.shell, n.nu, n.sphere, n.g1, n.g2]) o.position.copy(so);
                n.lb.position.set(so.x, so.y + n.ly, so.z);
                if (!isSphere) {
                    n.shell.material.uniforms.t.value = t + i; n.shell.material.uniforms.v.value = v;
                    n.nm.uniforms.t.value = t * 1.2 + i * 3; n.nm.uniforms.v.value = v;
                    n.nu.rotation.y = t * .15 + i; n.nu.scale.setScalar(1 + .06 * Math.sin(t * 2 + i));
                } else {
                    n.sm.uniforms.v.value = v;
                    n.sm.depthWrite = v > .45;
                }
                const haloSphereMul = isSphere ? .32 : 1;
                n.g1.material.opacity = n.g1Base * haloSphereMul * v * (on ? 1.85 : 1);
                n.g2.material.opacity = isSphere ? 0 : n.g2Base * v * (on ? 1.35 : 1);

                let w = 0;
                if (on || n.spotLbl === 1) {
                    w = 1;
                } else if (n.spotLbl === -1) {
                    w = 0;
                } else if (this.visSet) {
                    if (n.tv > .5) {
                        w = (n.tier <= 1 || this._nMatch <= 20) ? .95 : clamp((zoom - 1.15) / .35, .25, .9);
                    }
                } else {
                    if (n.tier === 0) {
                        w = clamp(1.75 - dRatio * .85, .5, 1);
                    } else if (n.tier === 1) {
                        w = clamp(1.5 - dRatio * .85, .28, .92);
                    } else if (n.tier === 2) {
                        if (zoom > 1.26) w = clamp((zoom - 1.26) / .32, 0, 1) * clamp(1.45 - dRatio * 1.05, 0, .9);
                    } else {
                        if (zoom > 1.70) w = clamp((zoom - 1.70) / .38, 0, 1) * clamp(1.35 - dRatio * 1.15, 0, .88);
                    }
                    if (mouse && w < .85) {
                        const q = this.tmp.copy(so).project(this.camera);
                        if (q.z < 1) {
                            const md = Math.hypot((q.x + 1) * .5 * this.width - this._mx, (1 - q.y) * .5 * this.height - this._my);
                            const rad = n.tier <= 2 ? 110 : 88;
                            if (md < rad) w = Math.max(w, (1 - md / rad) * .92);
                        }
                    }
                }

                n._candW = w;
                const vis = n.vf > .03;
                n.shell.visible = vis && !isSphere; n.nu.visible = n.shell.visible; n.sphere.visible = vis && isSphere;
                n.g1.visible = vis; n.g2.visible = vis && !isSphere;
                if (vis && w > .06) {
                    const prio = (on ? 0 : n.spotLbl === 1 ? 1 : 2 + n.tier) * 1e4 + d;
                    folderCandidates.push({ n, prio, mustShow: on || (Boolean(sn) && n.spotLbl === 1 && n.tEm >= .9) });
                }
            });

            folderCandidates.sort((a, b) => a.prio - b.prio);
            for (let i = 0; i < folderCandidates.length; i++) {
                const { n, mustShow } = folderCandidates[i];
                const box = this._projectLabelBox(n.lb.position, n.lb, 3, 2);
                if (!box) { n._candW = 0; continue; }
                if (!mustShow && this._overlapsBox(box, acceptedBoxes)) {
                    n._candW = 0;
                } else {
                    acceptedBoxes.push(box);
                }
            }

            for (const n of this.N) {
                n.lo += (n._candW - n.lo) * ek;
                const v = n.vf * n.em;
                n.lb.material.opacity = n.lo * v;
                n.lb.visible = n.vf > .03 && n.lo > .03 && v > .16;
            }

            // ── Arquivos (Pontas Sinápticas) + Anti-Colisão 2D ──
            const few = this.visSet && this._nMatch > 0 && this._nMatch <= 14;
            const hl = this.highlightedCategory;
            const leafCandidates = [];

            for (const l of this.leaves) {
                const f = l.file, on = f === sn || f === hn, found = this.searchLabelSet.has(f.id) && this.visSet;
                const d = cp.distanceTo(l.cur), v = l.vf * l.em, vis = l.vf > .03;
                l.bulb.position.copy(l.cur); l.lab.position.copy(l.cur);
                const spotBoost = l.tEm >= .95 && (sn || hn) ? 1.18 : 1;
                const pulseAmp = isSphere ? .06 : .25;
                l.bulb.scale.setScalar((on ? 2.65 : (1.5 + pulseAmp * Math.sin(t * 3 + l.ph) + (found ? .6 : 0)) * spotBoost) * l.sz * k * (.55 + .45 * d / ref));

                let w = 0;
                if (on || l.spotLbl === 1 || (found && few)) {
                    w = 1;
                } else if (l.spotLbl === -1) {
                    w = 0;
                } else {
                    if (d < ref * .46) w = 1 - d / (ref * .46);
                    if (hl && f.group === hl) w = Math.max(w, .82);
                    else if (mouse) {
                        const q = this.tmp.copy(l.cur).project(this.camera);
                        if (q.z < 1) {
                            const m = Math.hypot((q.x + 1) * .5 * this.width - this._mx, (1 - q.y) * .5 * this.height - this._my);
                            if (m < 105) w = Math.max(w, 1 - m / 120);
                        }
                    }
                }
                l._candW = w;
                l.bulb.material.opacity = v;
                l.bulb.visible = vis;
                if (vis && w > .06 && v > .18) {
                    const prio = (on ? 0 : l.spotLbl === 1 ? 1 : 2) * 1e4 + d;
                    leafCandidates.push({ l, prio, mustShow: on });
                }
                if (l.halo) {
                    l.halo.visible = vis && v > .18 && !isSphere;
                    l.halo.position.copy(l.cur);
                    l.halo.scale.setScalar((3.1 + .7 * Math.sin(t * 2 + l.ph)) * k * (.55 + .45 * d / ref));
                    l.halo.material.opacity = .5 * l.rec * v * (.65 + .35 * Math.sin(t * 2 + l.ph));
                }
            }

            leafCandidates.sort((a, b) => a.prio - b.prio);
            for (let i = 0; i < leafCandidates.length; i++) {
                const { l, mustShow } = leafCandidates[i];
                const box = this._projectLabelBox(l.lab.position, l.lab, 2, 1);
                if (!box) { l._candW = 0; continue; }
                if (!mustShow && this._overlapsBox(box, acceptedBoxes)) {
                    l._candW = 0;
                } else {
                    acceptedBoxes.push(box);
                }
            }

            for (const l of this.leaves) {
                l.lo += ((l._candW || 0) - l.lo) * ek;
                const v = l.vf * l.em;
                l.lab.material.opacity = l.lo * v;
                l.lab.visible = l.vf > .03 && l.lo > .03 && v > .18;
            }
        }

        // ── Loop ────────────────────────────────────
        start() { if (!this.animFrame) this._animate(); }
        stop() { if (this.animFrame) { cancelAnimationFrame(this.animFrame); this.animFrame = null; } }
        _animate() {
            this.animFrame = requestAnimationFrame(() => this._animate());
            if (document.hidden || !this.canvas.getClientRects().length) { this.clock.getDelta(); return; }
            if (!this.N.length) { this.renderer.render(this.scene, this.camera); return; }
            if (!this._sized) this._setupCanvas();
            const dt = Math.min(this.clock.getDelta(), .05); this.time += dt; const t = this.time;
            this._slow = dt > .04 ? this._slow + 1 : Math.max(0, this._slow - 1);
            if (this._slow > 90 && this.renderer.getPixelRatio() > 1) { this.renderer.setPixelRatio(1); this._sized = false; this._slow = 0; }
            if (this.anim) {
                const a = this.anim; a.t = Math.min(1, a.t + dt / .75); const e = a.t < .5 ? 4 * a.t ** 3 : 1 - Math.pow(-2 * a.t + 2, 3) / 2;
                this.th = a.a.th + (a.b.th - a.a.th) * e; this.ph = a.a.ph + (a.b.ph - a.a.ph) * e; this.di = a.a.di + (a.b.di - a.a.di) * e; this.tgt.lerpVectors(a.a.tg, a.b.tg, e); this.tT.copy(this.tgt);
                if (a.t >= 1) { this.anim = null; this.dT = this.di; }
            } else {
                if (this.autoRotate && !this._down && !this.grab && !this.selectedNode && !this.selLink) this.th += dt * .09;
                this.tgt.lerp(this.tT, .06); this.di += (this.dT - this.di) * .08;
            }
            this.camera.position.set(this.tgt.x + this.di * Math.sin(this.ph) * Math.sin(this.th), this.tgt.y + this.di * Math.cos(this.ph), this.tgt.z + this.di * Math.sin(this.ph) * Math.cos(this.th));
            this.camera.lookAt(this.tgt); this.camera.updateMatrixWorld();
            this.dust.rotation.y += dt * .004;
            this._step(dt, t);
            if (this._mx !== null && !this._down) this._hover();
            const zp = Math.round(this.defaultDist / this.di * 100); if (zp !== this._lastZp) { this._lastZp = zp; this._notifyCameraChange(); }
            this._tickEasterEgg(dt, zp);
            this.renderer.render(this.scene, this.camera);
        }

        // ── Easter Egg isolado (lazy-load apenas no zoom OUT <= 35%) ──
        _tickEasterEgg(dt, zp) {
            if (this._spaceBattle) {
                this._spaceBattle.update(dt, zp);
                return;
            }
            if (zp > 35) { this._eeZoomT = 0; return; }
            this._eeZoomT = (this._eeZoomT || 0) + dt;
            if (this._eeZoomT < 1.0) return;
            if (window.BrainSpaceBattle) {
                this._spaceBattle = new window.BrainSpaceBattle(this);
                this._spaceBattle.update(dt, zp);
                return;
            }
            if (BrainGraph._eeLoading || typeof document === 'undefined' || !document.head) return;
            BrainGraph._eeLoading = true;
            const sc = document.createElement('script');
            sc.src = 'easter-eggs/space-battle/space-battle.js';
            sc.async = true;
            sc.onerror = () => { BrainGraph._eeLoading = false; };
            document.head.appendChild(sc);
        }

        // ── Hover / tooltip ─────────────────────────
        _hover() {
            const h = this._pick(this._mx, this._my);
            this.hoveredNode = h ? h.node : null;
            this.hovLink = h ? null : this._pickLink(this._mx, this._my);
            this.canvas.style.cursor = h || this.hovLink ? 'pointer' : 'default';
            if (!h) return this._hideTip();
            const en = isEn();
            const node = h.node, isF = node.isFolder || node.isCentral, icon = node.icon || (isF ? '📂' : '📄');
            const isSelected = this.selectedNode === node;
            const nb = isF ? this.neuronById.get(node.id) : null;
            const directTips = nb ? nb.leaves.length : 0;
            const totalFiles = node.fileCount || directTips || 0;
            const type = isF
                ? (node.isCentral
                    ? (en ? '☀️ CORE NUCLEUS' : '☀️ NÚCLEO CENTRAL')
                    : (node.hkind === 'project'
                        ? (en ? `🚀 PROJECT • ${totalFiles} files` : `🚀 PROJETO • ${totalFiles} arquivos`)
                        : (en ? `📂 FOLDER • ${totalFiles} files` : `📂 PASTA • ${totalFiles} arquivos`)))
                : (en ? '📄 DOCUMENT' : '📄 DOCUMENTO');
            const hint = isF
                ? (isSelected
                    ? (en ? '🎯 Spotlight active • Double-click to zoom in • Click again to exit' : '🎯 Em foco • Duplo-clique aproxima • Clique de novo para sair')
                    : (en ? '🎯 Click to isolate node & tips (Spotlight) • Double-click to zoom' : '🎯 Clique para isolar nó e pontas (Spotlight) • Duplo-clique aproxima'))
                : (isSelected
                    ? (en ? '⚡ Double-click to open document • Click again to exit focus' : '⚡ Duplo-clique para abrir documento • Clique de novo sai do foco')
                    : (en ? '🎯 Click to focus route • ⚡ Double-click to open document' : '🎯 Clique foca conexões • ⚡ Duplo-clique abre documento'));
            const tipKey = node.id + (isSelected ? ':1' : ':0') + (en ? ':en' : ':pt');
            if (this._tipFor !== tipKey) {
                this._tipFor = tipKey;
                let extra = '';
                if (!isF) {
                    const mm = this.leafByFileId.get(node.id);
                    if (mm) extra = `<div style="font-size:10.5px;color:#94a3b8;margin-bottom:4px;">${mm.bytes ? fmtSize(mm.bytes) : ''}${mm.mtime ? (en ? ' • edited ' : ' • editado ') + fmtAge(Date.now() - mm.mtime) : ''}${mm.nref ? (en ? ' • 🔗 ' + mm.nref + ' links' : ' • 🔗 ' + mm.nref + ' ligações') : ''}</div>`;
                }
                this.tooltip.innerHTML = `<div class="tooltip-title" style="display:flex;align-items:center;gap:6px;"><span>${escHtml(icon)}</span><span>${escHtml(node.label)}</span></div><div class="tooltip-type" style="color:#c4b5fd;">${escHtml(type)}</div>${node.path ? `<div style="font-size:10.5px;color:#94a3b8;font-family:monospace;margin:4px 0 6px;word-break:break-all;">${escHtml(node.path)}</div>` : ''}${extra}<div class="tooltip-hint" style="font-size:11px;color:#38bdf8;margin-top:4px;font-weight:500;">${escHtml(hint)}</div>`;
            }
            this.tooltip.style.left = (this._mx + 16) + 'px'; this.tooltip.style.top = (this._my - 8) + 'px'; this.tooltip.classList.add('visible');
        }
        _hideTip() { this._tipFor = null; if (this.tooltip) this.tooltip.classList.remove('visible'); }
    }

    BrainGraph._instances = new Set();
    window.BrainGraph = BrainGraph;
})();
