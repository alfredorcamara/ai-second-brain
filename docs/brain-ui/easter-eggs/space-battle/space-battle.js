// ═══════════════════════════════════════════════════
// AI SECOND BRAIN — Deep Space Dogfight Easter Egg (100% Isolado)
// Ativado via lazy-load exclusivamente quando o Grafo Neural 3D
// atinge zoom OUT extremo (<= 35%). Zero impacto no boot normal.
//   🧱 Frotas 3D em estilo voxel / blocos (LEGO):
//      - Capital Wedge Cruisers (Destróieres em cunha + 3 propulsores azuis)
//      - Corellian Saucer Freighter (Millennium Falcon com manobras acrobáticas 360°)
//      - Cross-Wing Starfighters (asas em X + 4 motores)
//      - Twin-Panel Interceptors (painéis verticais duplos)
//      - Twin-Engine Bounty Gunship (2 turbinas laterais robustas)
//   🎬 Rasantes pertinho da câmera (flybys) + Ondas de reforços via hiperespaço
//   💥 Lasers + faíscas de escudo + explosões 3D voxel com onda de choque
//   🔊 Áudio 100% sintetizado via Web Audio API (mudo por padrão)
// ═══════════════════════════════════════════════════
(function () {
    'use strict';

    const V3 = THREE.Vector3;
    const isEn = () => {
        try {
            const l = (document.documentElement && document.documentElement.lang) || localStorage.getItem('asb-lang') || 'pt';
            return String(l).toLowerCase().startsWith('en');
        } catch (e) { return false; }
    };

    // ── Sintetizador Web Audio API (0 KB de arquivos externos) ──
    class SpaceAudio {
        constructor() {
            this.ctx = null;
            this.muted = true;
            this.lastLaserAt = 0;
            this.lastPassAt = 0;
            this.lastBoomAt = 0;
        }
        toggle() {
            this.muted = !this.muted;
            if (!this.muted) this._ensure();
            return !this.muted;
        }
        _ensure() {
            if (this.ctx) {
                if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
                return this.ctx;
            }
            const AC = window.AudioContext || window.webkitAudioContext;
            if (!AC) return null;
            this.ctx = new AC();
            return this.ctx;
        }
        playLaser(isGreen) {
            if (this.muted) return;
            const now = performance.now();
            if (now - this.lastLaserAt < 120) return;
            this.lastLaserAt = now;
            const ctx = this._ensure();
            if (!ctx) return;
            const t = ctx.currentTime;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = isGreen ? 'sawtooth' : 'triangle';
            const f0 = isGreen ? 1180 + Math.random() * 240 : 880 + Math.random() * 180;
            osc.frequency.setValueAtTime(f0, t);
            osc.frequency.exponentialRampToValueAtTime(140, t + 0.14);
            gain.gain.setValueAtTime(0.05, t);
            gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.15);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(t);
            osc.stop(t + 0.16);
        }
        playFlyby(intense) {
            if (this.muted) return;
            const now = performance.now();
            if (now - this.lastPassAt < (intense ? 1200 : 2400)) return;
            this.lastPassAt = now;
            const ctx = this._ensure();
            if (!ctx) return;
            const t = ctx.currentTime;
            const osc = ctx.createOscillator();
            const osc2 = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sawtooth';
            osc2.type = 'sine';
            const dur = intense ? 0.65 : 0.45;
            osc.frequency.setValueAtTime(intense ? 680 : 520, t);
            osc.frequency.exponentialRampToValueAtTime(160, t + dur);
            osc2.frequency.setValueAtTime(intense ? 960 : 790, t);
            osc2.frequency.exponentialRampToValueAtTime(240, t + dur);
            gain.gain.setValueAtTime(0.001, t);
            gain.gain.linearRampToValueAtTime(intense ? 0.055 : 0.03, t + 0.14);
            gain.gain.exponentialRampToValueAtTime(0.0008, t + dur + 0.03);
            osc.connect(gain);
            osc2.connect(gain);
            gain.connect(ctx.destination);
            osc.start(t); osc2.start(t);
            osc.stop(t + dur + 0.05); osc2.stop(t + dur + 0.05);
        }
        playExplosion(isCloseUp) {
            if (this.muted) return;
            const now = performance.now();
            if (now - this.lastBoomAt < 280) return;
            this.lastBoomAt = now;
            const ctx = this._ensure();
            if (!ctx) return;
            const t = ctx.currentTime;
            const vol = isCloseUp ? 1.35 : 1.0;

            // Camada 1: Sub-grave de impacto (onda de choque 140Hz -> 24Hz)
            const sub = ctx.createOscillator();
            const subGain = ctx.createGain();
            sub.type = 'sine';
            sub.frequency.setValueAtTime(isCloseUp ? 150 : 125, t);
            sub.frequency.exponentialRampToValueAtTime(24, t + 0.58);
            subGain.gain.setValueAtTime(0.18 * vol, t);
            subGain.gain.exponentialRampToValueAtTime(0.0008, t + 0.62);
            sub.connect(subGain);
            subGain.connect(ctx.destination);
            sub.start(t);
            sub.stop(t + 0.64);

            // Camada 2: Rugido da bola de fogo / casco rompendo (ruído filtrado com decaimento orgânico)
            const dur = isCloseUp ? 0.95 : 0.75;
            const len = Math.floor(ctx.sampleRate * dur);
            const buf = ctx.createBuffer(1, len, ctx.sampleRate);
            const data = buf.getChannelData(0);
            for (let i = 0; i < len; i++) {
                const env = Math.pow(1 - i / len, 1.8);
                data[i] = (Math.random() * 2 - 1) * env;
            }
            const noise = ctx.createBufferSource();
            noise.buffer = buf;
            const lpf = ctx.createBiquadFilter();
            lpf.type = 'lowpass';
            lpf.Q.setValueAtTime(2.2, t);
            lpf.frequency.setValueAtTime(isCloseUp ? 1100 : 820, t);
            lpf.frequency.exponentialRampToValueAtTime(75, t + dur);
            const nGain = ctx.createGain();
            nGain.gain.setValueAtTime(0.14 * vol, t);
            nGain.gain.exponentialRampToValueAtTime(0.0008, t + dur);
            noise.connect(lpf);
            lpf.connect(nGain);
            nGain.connect(ctx.destination);
            noise.start(t);
            noise.stop(t + dur + 0.02);

            // Camada 3: Estalo agudo inicial da detonação (transiente de 70ms)
            const crackLen = Math.floor(ctx.sampleRate * 0.07);
            const cBuf = ctx.createBuffer(1, crackLen, ctx.sampleRate);
            const cData = cBuf.getChannelData(0);
            for (let i = 0; i < crackLen; i++) cData[i] = (Math.random() * 2 - 1) * (1 - i / crackLen);
            const crack = ctx.createBufferSource();
            crack.buffer = cBuf;
            const hpf = ctx.createBiquadFilter();
            hpf.type = 'bandpass';
            hpf.frequency.setValueAtTime(1650, t);
            const cGain = ctx.createGain();
            cGain.gain.setValueAtTime(0.09 * vol, t);
            cGain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
            crack.connect(hpf);
            hpf.connect(cGain);
            cGain.connect(ctx.destination);
            crack.start(t);
            crack.stop(t + 0.075);
        }
        playWarp() {
            if (this.muted) return;
            const ctx = this._ensure();
            if (!ctx) return;
            const t = ctx.currentTime;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(180, t);
            osc.frequency.exponentialRampToValueAtTime(1400, t + 0.35);
            gain.gain.setValueAtTime(0.04, t);
            gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.38);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(t);
            osc.stop(t + 0.4);
        }
    }

    // ── Construtores de Naves Voxel / LEGO 3D ──
    function brick(w, h, d, color, x, y, z, rx, ry, rz) {
        const mesh = new THREE.Mesh(
            new THREE.BoxGeometry(w, h, d),
            new THREE.MeshLambertMaterial({ color })
        );
        mesh.position.set(x || 0, y || 0, z || 0);
        if (rx || ry || rz) mesh.rotation.set(rx || 0, ry || 0, rz || 0);
        return mesh;
    }

    function glow(color, size, x, y, z) {
        const map = window.BrainGraph && window.BrainGraph.G ? window.BrainGraph.G(color) : null;
        const mat = new THREE.SpriteMaterial({
            map,
            color: map ? 0xffffff : color,
            transparent: true,
            opacity: 0.92,
            depthWrite: false,
            blending: THREE.AdditiveBlending
        });
        const sp = new THREE.Sprite(mat);
        sp.scale.set(size, size, 1);
        sp.position.set(x || 0, y || 0, z || 0);
        return sp;
    }

    // 1. Capital Wedge Cruiser (estilo Destróier Estelar em blocos LEGO detalhado)
    function buildCapitalDestroyer() {
        const g = new THREE.Group();
        const tiers = [
            [14.4, 1.35, 4.5, 0xcbd5e1, 0, 0, -7.5],
            [11.6, 1.28, 4.5, 0xdbeafe, 0, 0.08, -3.2],
            [8.8, 1.18, 4.5, 0xcbd5e1, 0, 0.12, 1.1],
            [6.0, 1.02, 4.2, 0xe2e8f0, 0, 0.12, 5.2],
            [3.2, 0.85, 3.8, 0xcbd5e1, 0, 0.08, 8.9],
            [1.4, 0.65, 2.5, 0x94a3b8, 0, 0.04, 11.6],
            // Superestrutura escalonada superior + detalhes de painéis
            [8.2, 1.0, 6.4, 0x94a3b8, 0, 1.1, -5.0],
            [5.8, 0.85, 4.8, 0xcbd5e1, 0, 1.85, -5.5],
            [3.6, 0.55, 3.0, 0x64748b, 0, 2.4, -6.0],
            // Trincheira lateral escura + faixas de janelas iluminadas nos flancos
            [0.35, 0.42, 16.5, 0x1e293b, -5.4, -0.05, -2.0, 0, 0.31, 0],
            [0.35, 0.42, 16.5, 0x1e293b, 5.4, -0.05, -2.0, 0, -0.31, 0],
            [0.2, 0.18, 13.0, 0xbae6fd, -5.55, -0.05, -2.4, 0, 0.31, 0],
            [0.2, 0.18, 13.0, 0xbae6fd, 5.55, -0.05, -2.4, 0, -0.31, 0],
            // Baterias laterais de turbolaser (4 torres nos flancos)
            [0.7, 0.55, 1.1, 0x475569, -4.6, 0.85, -3.5],
            [0.7, 0.55, 1.1, 0x475569, 4.6, 0.85, -3.5],
            [0.65, 0.5, 1.0, 0x475569, -3.2, 0.8, 0.6],
            [0.65, 0.5, 1.0, 0x475569, 3.2, 0.8, 0.6],
            // Hangar ventral escuro sob o casco
            [2.6, 0.5, 3.2, 0x0f172a, 0, -0.78, -2.2],
            [2.9, 0.18, 3.5, 0x475569, 0, -0.62, -2.2],
            // Torre da ponte de comando + antena central + 2 geradores de escudo
            [1.4, 2.5, 1.5, 0x94a3b8, 0, 3.55, -7.2],
            [4.8, 0.95, 1.25, 0xe2e8f0, 0, 4.8, -7.2],
            [0.9, 0.9, 0.9, 0xf8fafc, -1.65, 5.58, -7.2],
            [0.9, 0.9, 0.9, 0xf8fafc, 1.65, 5.58, -7.2],
            [0.22, 1.15, 0.22, 0xcbd5e1, 0, 5.65, -7.2],
            [0.85, 0.2, 0.2, 0xf8fafc, 0, 6.1, -7.2],
            [3.6, 0.35, 0.28, 0x0f172a, 0, 4.8, -6.52]
        ];
        tiers.forEach(t => g.add(brick(...t)));
        // 3 propulsores principais azuis neon + 4 propulsores auxiliares na popa (-Z)
        [-3.5, 0, 3.5].forEach(x => {
            g.add(brick(1.9, 1.5, 0.95, 0x334155, x, 0, -10.15));
            g.add(glow('#38bdf8', 5.4, x, 0, -10.95));
        });
        [[-5.4, 0.35], [5.4, 0.35], [-1.8, -0.45], [1.8, -0.45]].forEach(([x, y]) => {
            g.add(brick(0.95, 0.8, 0.7, 0x475569, x, y, -10.0));
            g.add(glow('#7dd3fc', 2.6, x, y, -10.6));
        });
        return g;
    }

    // 2. Corellian Saucer Freighter (estilo Millennium Falcon em blocos LEGO)
    function buildSaucerFreighter() {
        const g = new THREE.Group();
        // Disco octogonal principal em camadas de blocos cinza-claro + painéis escuros
        g.add(brick(5.2, 0.95, 4.6, 0xcbd5e1, 0, 0, -0.4));
        g.add(brick(6.4, 0.85, 2.8, 0xe2e8f0, 0, 0, -0.4));
        g.add(brick(4.0, 0.45, 3.8, 0x94a3b8, 0, 0.58, -0.4));
        // Detalhes de painéis no casco
        g.add(brick(1.2, 0.25, 1.4, 0x64748b, -1.4, 0.78, -0.9));
        g.add(brick(1.1, 0.25, 1.1, 0x64748b, 1.3, 0.78, -1.1));
        g.add(brick(0.9, 0.25, 0.9, 0x475569, 0, 0.85, -0.3));
        // Mandíbulas frontais duplas com vão central (+Z)
        g.add(brick(1.45, 0.72, 2.9, 0xe2e8f0, -1.25, -0.05, 3.05));
        g.add(brick(1.45, 0.72, 2.9, 0xe2e8f0, 1.25, -0.05, 3.05));
        g.add(brick(0.55, 0.35, 0.9, 0xef4444, -1.25, 0.38, 3.4));
        g.add(brick(0.55, 0.35, 0.9, 0xef4444, 1.25, 0.38, 3.4));
        // Tubo e cockpit lateral deslocado à direita (+X)
        g.add(brick(1.5, 0.65, 0.85, 0x94a3b8, 3.1, 0.05, 0.9, 0, -0.25, 0));
        g.add(brick(0.85, 0.72, 1.85, 0xe2e8f0, 3.65, 0.08, 2.05));
        g.add(brick(0.65, 0.52, 0.45, 0x0f172a, 3.65, 0.14, 3.02));
        // Antena parabólica superior + torre quádrupla de laser central
        g.add(brick(0.22, 0.75, 0.22, 0x64748b, -1.7, 0.95, 0.6));
        g.add(brick(1.15, 0.2, 0.95, 0xf8fafc, -1.7, 1.38, 0.6, 0.25, 0, 0.2));
        g.add(brick(0.6, 0.38, 0.6, 0x475569, 0, 0.98, -0.3));
        g.add(brick(0.14, 0.14, 1.1, 0xcbd5e1, -0.18, 1.08, 0.25));
        g.add(brick(0.14, 0.14, 1.1, 0xcbd5e1, 0.18, 1.08, 0.25));
        // Faixa luminosa larga do motor sublight traseiro (-Z)
        g.add(brick(4.4, 0.42, 0.35, 0x38bdf8, 0, 0, -2.85));
        [-1.6, 0, 1.6].forEach(x => g.add(glow('#38bdf8', 3.4, x, 0, -3.15)));
        return g;
    }

    // 3. Cross-Wing Starfighter (estilo X-Wing em blocos LEGO)
    function buildCrossWingFighter() {
        const g = new THREE.Group();
        g.add(brick(1.0, 0.85, 4.8, 0xf1f5f9, 0, 0, 0.2));
        g.add(brick(0.7, 0.6, 2.2, 0xe2e8f0, 0, -0.05, 3.4));
        g.add(brick(0.45, 0.45, 0.9, 0xef4444, 0, -0.05, 4.7));
        g.add(brick(0.75, 0.55, 1.6, 0x1e293b, 0, 0.58, 0.3));
        g.add(brick(0.42, 0.42, 0.42, 0x38bdf8, 0, 0.52, -0.95));
        const wings = [[1, 1, 0.38], [1, -1, -0.38], [-1, 1, -0.38], [-1, -1, 0.38]];
        wings.forEach(([sx, sy, rz]) => {
            const wg = new THREE.Group();
            wg.position.set(sx * 0.45, sy * 0.12, -1.1);
            wg.rotation.z = rz;
            wg.add(brick(3.4, 0.26, 1.35, 0xf8fafc, sx * 1.7, 0, 0));
            wg.add(brick(1.1, 0.3, 0.45, 0xef4444, sx * 1.5, 0, 0.2));
            wg.add(brick(0.24, 0.24, 2.2, 0x94a3b8, sx * 3.35, 0, 0.9));
            wg.add(brick(0.65, 0.65, 1.3, 0x64748b, sx * 0.65, 0, -0.3));
            wg.add(glow('#fb7185', 2.2, sx * 0.65, 0, -1.15));
            g.add(wg);
        });
        return g;
    }

    // 4. Twin-Panel Interceptor (estilo TIE Fighter em blocos LEGO)
    function buildTwinPanelInterceptor() {
        const g = new THREE.Group();
        g.add(brick(1.35, 1.35, 1.35, 0x94a3b8, 0, 0, 0));
        g.add(brick(0.95, 0.95, 0.28, 0x0f172a, 0, 0, 0.68));
        g.add(brick(3.6, 0.42, 0.48, 0x64748b, 0, 0, 0));
        [-1.95, 1.95].forEach(x => {
            g.add(brick(0.24, 3.6, 2.8, 0x1e293b, x, 0, 0));
            g.add(brick(0.32, 3.7, 0.28, 0xcbd5e1, x, 0, 1.35));
            g.add(brick(0.32, 3.7, 0.28, 0xcbd5e1, x, 0, -1.35));
            g.add(brick(0.32, 0.28, 2.9, 0xcbd5e1, x, 1.75, 0));
            g.add(brick(0.32, 0.28, 2.9, 0xcbd5e1, x, -1.75, 0));
        });
        g.add(glow('#38bdf8', 1.5, 0, 0, -0.9));
        return g;
    }

    // 5. Twin-Engine Bounty Gunship (estilo Razor Crest em blocos LEGO)
    function buildBountyGunship() {
        const g = new THREE.Group();
        g.add(brick(2.2, 1.65, 4.6, 0x94a3b8, 0, 0, 0));
        g.add(brick(1.9, 1.0, 1.8, 0x64748b, 0, 0.3, 2.5));
        g.add(brick(1.65, 0.55, 0.35, 0x0f172a, 0, 0.48, 3.35));
        g.add(brick(1.4, 1.1, 1.5, 0x64748b, 0, -0.1, -2.8));
        g.add(brick(5.2, 0.38, 1.4, 0x94a3b8, 0, 0.72, 0.2));
        [-2.75, 2.75].forEach(x => {
            g.add(brick(1.25, 1.25, 3.4, 0xcbd5e1, x, 0.85, 0.1));
            g.add(brick(1.35, 1.35, 0.55, 0x334155, x, 0.85, 1.75));
            g.add(glow('#f59e0b', 2.8, x, 0.85, -1.85));
        });
        [-1.0, 1.0].forEach(x => g.add(brick(0.28, 0.28, 1.5, 0x475569, x, -0.45, 2.8)));
        return g;
    }

    // ── Controlador da Batalha Espacial ──
    class BrainSpaceBattle {
        constructor(graph) {
            this.graph = graph;
            this.audio = new SpaceAudio();
            this.root = new THREE.Group();
            this.root.visible = false;
            this.graph.scene.add(this.root);

            this.dirLight = new THREE.DirectionalLight(0xffffff, 1.28);
            this.dirLight.position.set(1, 1.4, 1);
            this.ambLight = new THREE.AmbientLight(0x64748b, 0.88);
            this.root.add(this.dirLight, this.ambLight);

            this.state = 'idle'; // idle | active | warping_out
            this.t = 0;
            this.battleElapsed = 0;
            this.warpT = 0;
            this.waveIndex = 0;
            this.flybyCd = 3.2;
            this.scaleRef = Math.max(1, (graph.defaultDist || 220) / 140);
            this.ships = [];
            this.bolts = [];
            this.sparks = [];
            this.explosions = [];
            this._tmp = new V3();
            this._tmp2 = new V3();
            this._tmp3 = new V3();
            this._pill = null;

            this._buildInitialFleet();
            this._initPill();
        }

        _initPill() {
            const host = this.graph.canvas && this.graph.canvas.parentElement;
            if (!host) return;
            const pill = document.createElement('div');
            pill.className = 'ee-space-pill';
            pill.style.cssText = [
                'position:absolute', 'top:20px', 'left:50%', 'transform:translateX(-50%) translateY(-8px)',
                'z-index:19', 'display:inline-flex', 'align-items:center', 'gap:8px',
                'padding:5px 12px', 'border-radius:999px',
                'background:rgba(13,16,28,0.84)', 'backdrop-filter:blur(14px)',
                'border:1px solid rgba(56,189,248,0.42)', 'color:#e2e8f0',
                'font-size:11.5px', 'font-weight:600', 'opacity:0', 'pointer-events:none',
                'transition:opacity 0.25s ease, transform 0.25s ease', 'user-select:none'
            ].join(';');
            pill.addEventListener('pointerdown', e => e.stopPropagation());
            pill.addEventListener('click', e => e.stopPropagation());
            host.appendChild(pill);
            this._pill = pill;
            this._renderPill();
        }

        _renderPill() {
            if (!this._pill) return;
            const en = isEn();
            const soundOn = !this.audio.muted;
            const aliveCount = this.ships.filter(s => s.alive).length;
            this._pill.innerHTML = `
                <span>🚀 ${en ? 'Deep Space Dogfight' : 'Batalha no Espaço Profundo'}</span>
                <span style="color:#94a3b8;font-size:10.5px;">• ${aliveCount} ${en ? 'ships' : 'naves'}</span>
                <button type="button" class="ee-sound-btn" style="padding:3px 9px;border-radius:999px;border:1px solid rgba(148,163,184,0.32);background:${soundOn ? 'rgba(56,189,248,0.24)' : 'rgba(255,255,255,0.06)'};color:${soundOn ? '#7dd3fc' : '#cbd5e1'};font-size:11px;font-weight:600;cursor:pointer;font-family:inherit;">
                    ${soundOn ? (en ? '🔊 Sound ON' : '🔊 Som ON') : (en ? '🔇 Sound OFF' : '🔇 Som OFF')}
                </button>
            `;
            const btn = this._pill.querySelector('.ee-sound-btn');
            if (btn) {
                btn.onclick = () => {
                    this.audio.toggle();
                    this._renderPill();
                };
            }
        }

        _showPill(show) {
            if (!this._pill) return;
            this._pill.style.opacity = show ? '1' : '0';
            this._pill.style.transform = show ? 'translateX(-50%) translateY(0)' : 'translateX(-50%) translateY(-8px)';
            this._pill.style.pointerEvents = show ? 'auto' : 'none';
        }

        _addShip(mesh, cfg) {
            const s = this.scaleRef;
            mesh.scale.setScalar(cfg.scale * s);
            this.root.add(mesh);
            const ship = Object.assign({
                mesh,
                prevPos: new V3(),
                fireCd: 0.5 + Math.random() * 1.1,
                hp: cfg.maxHp || 4,
                maxHp: cfg.maxHp || 4,
                alive: true,
                respawnT: 0,
                warpInT: cfg.warpIn ? 0.55 : 0,
                flyby: null,
                rollPhase: Math.random() * 6.28
            }, cfg);
            this.ships.push(ship);
            return ship;
        }

        _buildInitialFleet() {
            const s = this.scaleRef;
            // 1. Destróier Estelar cruzando ativamente a borda da nebulosa
            this._addShip(buildCapitalDestroyer(), {
                kind: 'destroyer', faction: 'empire', scale: 2.35, maxHp: 999,
                radius: 162 * s, yAmp: 24 * s, speed: 0.16, phase: 0.4,
                boltColor: '#22c55e', fireRate: 1.15, freqY: 0.75, freqZ: 1.0
            });

            // 2. Millennium Falcon fazendo manobras acrobáticas 360° e lutando!
            this._addShip(buildSaucerFreighter(), {
                kind: 'falcon', faction: 'rebel', scale: 1.68, maxHp: 12,
                radius: 124 * s, yAmp: 58 * s, speed: 0.54, phase: 1.15,
                boltColor: '#ff4d4d', fireRate: 0.52, freqY: 1.75, freqZ: 1.15
            });

            // 3. 2x X-Wings em perseguição ágil
            this._addShip(buildCrossWingFighter(), {
                kind: 'xwing', faction: 'rebel', scale: 1.45, maxHp: 5,
                radius: 118 * s, yAmp: 46 * s, speed: 0.48, phase: 0.0,
                boltColor: '#ff3b3b', fireRate: 0.72, freqY: 1.5, freqZ: 1.0
            });
            this._addShip(buildCrossWingFighter(), {
                kind: 'xwing', faction: 'rebel', scale: 1.4, maxHp: 5,
                radius: 132 * s, yAmp: 52 * s, speed: 0.46, phase: 2.35,
                boltColor: '#ff3b3b', fireRate: 0.82, freqY: 1.3, freqZ: 1.2
            });

            // 4. Razor Crest (Bounty Gunship)
            this._addShip(buildBountyGunship(), {
                kind: 'gunship', faction: 'rebel', scale: 1.55, maxHp: 8,
                radius: 145 * s, yAmp: 38 * s, speed: 0.39, phase: 4.1,
                boltColor: '#f59e0b', fireRate: 0.85, freqY: 1.1, freqZ: 0.85
            });

            // 5. 3x TIE Fighters perseguindo de perto
            [
                { phase: 0.82, radius: 122 * s, yAmp: 56 * s, speed: 0.54, freqY: 1.75, freqZ: 1.15 },
                { phase: -0.35, radius: 116 * s, yAmp: 48 * s, speed: 0.48, freqY: 1.5, freqZ: 1.0 },
                { phase: 3.72, radius: 142 * s, yAmp: 40 * s, speed: 0.39, freqY: 1.1, freqZ: 0.85 }
            ].forEach(c => {
                this._addShip(buildTwinPanelInterceptor(), Object.assign({
                    kind: 'tie', faction: 'empire', scale: 1.35, maxHp: 3,
                    boltColor: '#22c55e', fireRate: 0.62
                }, c));
            });
        }

        // ── Ondas de Reforços progressivos via Hiperespaço ──
        _checkReinforcementWaves() {
            const s = this.scaleRef;
            const waves = [
                {
                    at: 7,
                    spawn: () => {
                        this._addShip(buildCrossWingFighter(), {
                            kind: 'xwing', faction: 'rebel', scale: 1.42, maxHp: 5, warpIn: true,
                            radius: 126 * s, yAmp: 50 * s, speed: 0.5, phase: 3.1,
                            boltColor: '#ff3b3b', fireRate: 0.7, freqY: 1.4, freqZ: 1.1
                        });
                        this._addShip(buildTwinPanelInterceptor(), {
                            kind: 'tie', faction: 'empire', scale: 1.35, maxHp: 3, warpIn: true,
                            radius: 124 * s, yAmp: 50 * s, speed: 0.5, phase: 2.75,
                            boltColor: '#22c55e', fireRate: 0.6, freqY: 1.4, freqZ: 1.1
                        });
                    }
                },
                {
                    at: 15,
                    spawn: () => {
                        this._addShip(buildTwinPanelInterceptor(), {
                            kind: 'tie', faction: 'empire', scale: 1.35, maxHp: 3, warpIn: true,
                            radius: 138 * s, yAmp: 58 * s, speed: 0.47, phase: 5.0,
                            boltColor: '#22c55e', fireRate: 0.58, freqY: 1.6, freqZ: 0.9
                        });
                        this._addShip(buildCrossWingFighter(), {
                            kind: 'xwing', faction: 'rebel', scale: 1.42, maxHp: 5, warpIn: true,
                            radius: 140 * s, yAmp: 58 * s, speed: 0.47, phase: 5.35,
                            boltColor: '#ff3b3b', fireRate: 0.72, freqY: 1.6, freqZ: 0.9
                        });
                    }
                },
                {
                    at: 24,
                    spawn: () => {
                        // 2º Destróier entrando em flanco oposto e participando ativamente da batalha!
                        this._addShip(buildCapitalDestroyer(), {
                            kind: 'destroyer', faction: 'empire', scale: 2.2, maxHp: 999, warpIn: true,
                            radius: 172 * s, yAmp: 30 * s, speed: -0.17, phase: 3.5,
                            boltColor: '#22c55e', fireRate: 1.1, freqY: 0.8, freqZ: 1.0
                        });
                        this._addShip(buildTwinPanelInterceptor(), {
                            kind: 'tie', faction: 'empire', scale: 1.35, maxHp: 3, warpIn: true,
                            radius: 112 * s, yAmp: 44 * s, speed: 0.52, phase: 1.8,
                            boltColor: '#22c55e', fireRate: 0.55, freqY: 1.8, freqZ: 1.05
                        });
                    }
                }
            ];
            while (this.waveIndex < waves.length && this.battleElapsed >= waves[this.waveIndex].at) {
                waves[this.waveIndex].spawn();
                this.waveIndex++;
                this.audio.playWarp();
                this._renderPill();
            }
        }

        // ── Calcula dimensões reais do espaço visível no monitor (widescreen, ultrawide, notebook) ──
        _viewSpan() {
            const cam = this.graph && this.graph.camera;
            const aspect = (cam && cam.aspect) || ((this.graph && this.graph.width && this.graph.height) ? this.graph.width / this.graph.height : 1.77);
            const fovRad = ((cam && cam.fov) || 55) * Math.PI / 180;
            const dist = Math.max(this.graph.defaultDist || 220, this.graph.di || 300);
            const halfH = Math.tan(fovRad * 0.5) * dist;
            const halfW = halfH * aspect;
            return { halfW, halfH, aspect, dist };
        }

        // ── Rasante cinematográfico próximo à câmera (com perseguição da Falcon e explosão aleatória!) ──
        _triggerCloseFlyby() {
            const cam = this.graph && this.graph.camera;
            if (!cam) return;
            const candidates = this.ships.filter(sh => sh.alive && !sh.flyby && sh.kind !== 'destroyer' && sh.warpInT <= 0);
            if (!candidates.length) return;

            const falcon = candidates.find(sh => sh.kind === 'falcon');
            const availTie = candidates.find(sh => sh.kind === 'tie');
            const doFalconChase = Boolean(falcon && availTie && Math.random() < 0.62);
            const chosen = doFalconChase ? falcon : ((falcon && Math.random() < 0.4) ? falcon : candidates[(Math.random() * candidates.length) | 0]);

            const camPos = cam.position;
            const forward = new V3();
            cam.getWorldDirection(forward);
            const right = new V3().crossVectors(forward, cam.up || new V3(0, 1, 0)).normalize();
            const up = new V3().crossVectors(right, forward).normalize();

            const { aspect, dist } = this._viewSpan();
            const nearDist = dist * (0.20 + Math.random() * 0.08);
            const spanX = nearDist * Math.tan(55 * Math.PI / 360) * aspect * 1.18;
            const spanY = nearDist * Math.tan(55 * Math.PI / 360) * 0.55;
            const side = Math.random() < 0.5 ? 1 : -1;
            const yOff = (Math.random() - 0.5) * spanY;

            const mid = camPos.clone()
                .addScaledVector(forward, nearDist)
                .addScaledVector(up, yOff);
            const start = mid.clone()
                .addScaledVector(right, -side * spanX)
                .addScaledVector(forward, nearDist * 0.35)
                .addScaledVector(up, (Math.random() - 0.5) * spanY * 0.8);
            const end = mid.clone()
                .addScaledVector(right, side * spanX * 1.08)
                .addScaledVector(forward, -nearDist * 0.18)
                .addScaledVector(up, (Math.random() - 0.5) * spanY * 0.8);

            if (doFalconChase) {
                const dur = 2.9;
                const willExplode = Math.random() < 0.58;
                const explodeAt = 0.46 + Math.random() * 0.22;
                // Inimigo na frente fugindo bem perto da tela
                availTie.flyby = {
                    t: 0.08, dur, p0: start, p1: mid, p2: end,
                    spins: 1, doomed: willExplode, explodeAt
                };
                // Millennium Falcon colada na cauda atirando e fazendo barrel roll!
                falcon.flyby = {
                    t: -0.06, dur, p0: start, p1: mid, p2: end,
                    spins: 2, chasing: availTie
                };
            } else {
                chosen.flyby = {
                    t: 0, dur: chosen.kind === 'falcon' ? 2.6 : 2.2,
                    p0: start, p1: mid, p2: end,
                    spins: chosen.kind === 'falcon' ? 2 : 1
                };
            }
            this.audio.playFlyby(true);
        }

        _shipPos(sh, t, out) {
            const { halfW, halfH } = this._viewSpan();
            const baseR = Math.max(1, this.scaleRef * 145);
            const rel = sh.radius / baseR;
            // Expande suavemente a área de voo para aproveitar toda a largura/altura do monitor
            const rx = Math.max(sh.radius, halfW * 0.72 * rel);
            const ry = Math.max(sh.yAmp, halfH * 0.56 * (sh.kind === 'destroyer' ? 0.45 : 0.92));
            const rz = Math.max(sh.radius, halfH * 0.95 * rel);
            const a = t * sh.speed + sh.phase;
            const mod = 0.88 + 0.15 * Math.sin(a * 0.7 + sh.phase);
            out.set(
                Math.cos(a) * rx * mod,
                Math.sin(a * sh.freqY + sh.phase) * ry,
                Math.sin(a * sh.freqZ) * rz * mod
            );
            return out;
        }

        _spawnBolt(shooter, target) {
            const s = this.scaleRef;
            const isGreen = shooter.boltColor === '#22c55e';
            const len = (shooter.kind === 'destroyer' ? 9.5 : 6.0) * s;
            const thick = (shooter.kind === 'destroyer' ? 0.55 : 0.34) * s;
            const mesh = new THREE.Mesh(
                new THREE.BoxGeometry(thick, thick, len),
                new THREE.MeshBasicMaterial({ color: shooter.boltColor, transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })
            );
            mesh.position.copy(shooter.mesh.position);
            const dir = this._tmp2.copy(target.mesh.position).sub(shooter.mesh.position);
            // Precisão calibrada para gerar combate vivo e explosões regulares
            const spread = shooter.kind === 'falcon' ? 9 : 14;
            dir.x += (Math.random() - 0.5) * spread * s;
            dir.y += (Math.random() - 0.5) * spread * 0.8 * s;
            dir.z += (Math.random() - 0.5) * spread * s;
            dir.normalize();
            mesh.lookAt(this._tmp.copy(mesh.position).add(dir));
            this.root.add(mesh);
            const speed = (shooter.kind === 'destroyer' ? 190 : 240) * s;
            this.bolts.push({ mesh, vel: dir.clone().multiplyScalar(speed), life: 1.35, faction: shooter.faction, color: shooter.boltColor });
            this.audio.playLaser(isGreen);
        }

        _spawnSparks(pos, color) {
            const s = this.scaleRef;
            for (let i = 0; i < 6; i++) {
                const mesh = new THREE.Mesh(
                    new THREE.BoxGeometry(0.95 * s, 0.95 * s, 0.95 * s),
                    new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false })
                );
                mesh.position.copy(pos);
                this.root.add(mesh);
                this.sparks.push({
                    mesh,
                    vel: new V3((Math.random() - 0.5) * 48 * s, (Math.random() - 0.5) * 48 * s, (Math.random() - 0.5) * 48 * s),
                    life: 0.42, maxLife: 0.42
                });
            }
        }

        // ── Explosão 3D Voxel + Onda de Choque Luminosa ──
        _spawnExplosion(pos, scaleMul, isCloseUp) {
            const s = this.scaleRef * (scaleMul || 1);
            const core = glow('#ffae38', 18 * s, pos.x, pos.y, pos.z);
            const flash = glow('#ffffff', 12 * s, pos.x, pos.y, pos.z);
            this.root.add(core, flash);
            this.explosions.push({ core, flash, life: 0.65, maxLife: 0.65, baseS: 18 * s });

            const colors = [0xff6b2b, 0xffc83d, 0xfff3b0, 0x94a3b8, 0x38bdf8];
            for (let i = 0; i < 16; i++) {
                const sz = (0.9 + Math.random() * 1.1) * s;
                const mesh = new THREE.Mesh(
                    new THREE.BoxGeometry(sz, sz, sz),
                    new THREE.MeshBasicMaterial({
                        color: colors[i % colors.length],
                        transparent: true, opacity: 1,
                        blending: i < 12 ? THREE.AdditiveBlending : THREE.NormalBlending,
                        depthWrite: false
                    })
                );
                mesh.position.copy(pos);
                this.root.add(mesh);
                this.sparks.push({
                    mesh,
                    vel: new V3((Math.random() - 0.5) * 95 * s, (Math.random() - 0.5) * 95 * s, (Math.random() - 0.5) * 95 * s),
                    rot: new V3(Math.random() * 8, Math.random() * 8, Math.random() * 8),
                    life: 0.85, maxLife: 0.85
                });
            }
            this.audio.playExplosion(Boolean(isCloseUp));
        }

        _clearEffects() {
            this.bolts.forEach(b => { this.root.remove(b.mesh); b.mesh.geometry.dispose(); b.mesh.material.dispose(); });
            this.sparks.forEach(p => { this.root.remove(p.mesh); p.mesh.geometry.dispose(); p.mesh.material.dispose(); });
            this.explosions.forEach(ex => { this.root.remove(ex.core); this.root.remove(ex.flash); ex.core.material.dispose(); ex.flash.material.dispose(); });
            this.bolts = [];
            this.sparks = [];
            this.explosions = [];
        }

        activate() {
            if (this.state === 'active') return;
            this.state = 'active';
            this.warpT = 0;
            this.flybyCd = 2.6;
            this.root.visible = true;
            this.ships.forEach(sh => {
                sh.alive = true;
                sh.hp = sh.maxHp;
                sh.respawnT = 0;
                sh.flyby = null;
                sh.mesh.visible = true;
                sh.mesh.scale.setScalar(sh.scale * this.scaleRef);
                this._shipPos(sh, this.t, sh.mesh.position);
                sh.prevPos.copy(sh.mesh.position);
            });
            this._renderPill();
            this._showPill(true);
            this.audio.playWarp();
        }

        deactivate() {
            if (this.state !== 'active') return;
            this.state = 'warping_out';
            this.warpT = 0;
            this._showPill(false);
            this.audio.playWarp();
        }

        update(dt, zoomPercent) {
            if (zoomPercent <= 35 && this.state === 'idle') {
                this.activate();
            } else if (zoomPercent > 45 && this.state === 'active') {
                this.deactivate();
            }
            if (this.state === 'idle') return;

            this.t += dt;
            this.battleElapsed += dt;

            // Salto para o hiperespaço ao dar zoom de volta
            if (this.state === 'warping_out') {
                this.warpT += dt;
                const k = Math.min(1, this.warpT / 0.55);
                const forward = this._tmp;
                this.ships.forEach(sh => {
                    if (!sh.alive) return;
                    sh.mesh.getWorldDirection(forward);
                    sh.mesh.position.addScaledVector(forward, dt * 650 * this.scaleRef * (1 + k * 4));
                    sh.mesh.scale.set(
                        sh.scale * this.scaleRef * (1 - k * 0.7),
                        sh.scale * this.scaleRef * (1 - k * 0.7),
                        sh.scale * this.scaleRef * (1 + k * 14)
                    );
                });
                if (k >= 1) {
                    this.state = 'idle';
                    this.root.visible = false;
                    this._clearEffects();
                }
                return;
            }

            // Ondas progressivas de reforços + rasantes próximos à câmera
            this._checkReinforcementWaves();
            this.flybyCd -= dt;
            if (this.flybyCd <= 0) {
                this.flybyCd = 4.2 + Math.random() * 3.5;
                this._triggerCloseFlyby();
            }

            const nextPos = this._tmp;
            const enemiesByFaction = {
                rebel: this.ships.filter(s => s.alive && s.faction === 'empire'),
                empire: this.ships.filter(s => s.alive && s.faction === 'rebel')
            };

            for (const sh of this.ships) {
                // Respawn via hiperespaço após ser destruída
                if (!sh.alive) {
                    sh.respawnT -= dt;
                    if (sh.respawnT <= 0) {
                        sh.alive = true;
                        sh.hp = sh.maxHp;
                        sh.warpInT = 0.5;
                        sh.flyby = null;
                        sh.mesh.visible = true;
                        this._renderPill();
                    }
                    continue;
                }

                sh.prevPos.copy(sh.mesh.position);

                if (sh.flyby) {
                    // Curva Bézier quadrática passando bem perto da câmera do usuário
                    const fb = sh.flyby;
                    fb.t += dt / fb.dur;
                    const u = Math.max(0, Math.min(1, fb.t));
                    const uNext = Math.min(1, u + 0.03);
                    const inv = 1 - u, invN = 1 - uNext;
                    sh.mesh.position.set(
                        inv * inv * fb.p0.x + 2 * u * inv * fb.p1.x + u * u * fb.p2.x,
                        inv * inv * fb.p0.y + 2 * u * inv * fb.p1.y + u * u * fb.p2.y,
                        inv * inv * fb.p0.z + 2 * u * inv * fb.p1.z + u * u * fb.p2.z
                    );
                    nextPos.set(
                        invN * invN * fb.p0.x + 2 * uNext * invN * fb.p1.x + uNext * uNext * fb.p2.x,
                        invN * invN * fb.p0.y + 2 * uNext * invN * fb.p1.y + uNext * uNext * fb.p2.y,
                        invN * invN * fb.p0.z + 2 * uNext * invN * fb.p1.z + uNext * uNext * fb.p2.z
                    );
                    sh.mesh.lookAt(nextPos);
                    sh.mesh.rotateZ(u * Math.PI * 2 * fb.spins);
                    // Se a Falcon estiver perseguindo este inimigo, dispara rajadas direto nele
                    if (fb.chasing && fb.chasing.alive && fb.t > 0.05 && sh.fireCd <= 0.25) {
                        sh.fireCd = 0.28;
                        this._spawnBolt(sh, fb.chasing);
                    }
                    // Explosão cinematográfica em close-up bem perto da tela (aleatória)
                    if (fb.doomed && u >= fb.explodeAt) {
                        sh.alive = false;
                        sh.mesh.visible = false;
                        sh.flyby = null;
                        sh.respawnT = 3.5 + Math.random() * 2.0;
                        this._spawnExplosion(sh.mesh.position, 1.35, true);
                        this._renderPill();
                        continue;
                    }
                    if (fb.t >= 1) sh.flyby = null;
                } else {
                    this._shipPos(sh, this.t, sh.mesh.position);
                    this._shipPos(sh, this.t + 0.08, nextPos);
                    sh.mesh.lookAt(nextPos);
                    if (sh.kind === 'falcon') {
                        // Manobras acrobáticas icônicas da Millennium Falcon (barrel rolls 360° + inclinação agressiva)
                        const rollBurst = Math.sin(this.t * 0.85 + sh.rollPhase) > 0.45 ? (this.t * 5.2) : Math.sin(this.t * 2.4) * 0.95;
                        sh.mesh.rotateZ(rollBurst);
                    } else if (sh.kind !== 'destroyer') {
                        sh.mesh.rotateZ(Math.sin(this.t * sh.speed * 2 + sh.phase) * 0.48);
                    }
                }

                // Efeito visual de saída do hiperespaço ao entrar na batalha
                if (sh.warpInT > 0) {
                    sh.warpInT = Math.max(0, sh.warpInT - dt);
                    const wk = sh.warpInT / 0.55;
                    sh.mesh.scale.set(
                        sh.scale * this.scaleRef * (1 - wk * 0.45),
                        sh.scale * this.scaleRef * (1 - wk * 0.45),
                        sh.scale * this.scaleRef * (1 + wk * 9)
                    );
                } else {
                    sh.mesh.scale.setScalar(sh.scale * this.scaleRef);
                }

                sh.fireCd -= dt;
                if (sh.fireCd <= 0) {
                    sh.fireCd = sh.fireRate * (0.65 + Math.random() * 0.7);
                    const foes = enemiesByFaction[sh.faction];
                    if (foes && foes.length) {
                        const target = foes[(Math.random() * foes.length) | 0];
                        this._spawnBolt(sh, target);
                        // Destróieres disparam salva dupla das baterias de turbolaser
                        if (sh.kind === 'destroyer') {
                            const target2 = foes[(Math.random() * foes.length) | 0];
                            this._spawnBolt(sh, target2);
                        }
                    }
                    if (sh.kind === 'tie' && Math.random() < 0.18) this.audio.playFlyby(false);
                }
            }

            // Projéteis de laser + dano + explosões 3D voxel
            const hitDist = 10 * this.scaleRef;
            for (let i = this.bolts.length - 1; i >= 0; i--) {
                const b = this.bolts[i];
                b.life -= dt;
                b.mesh.position.addScaledVector(b.vel, dt);
                let hit = false;
                for (const sh of this.ships) {
                    if (!sh.alive || sh.faction === b.faction) continue;
                    const rad = sh.kind === 'destroyer' ? hitDist * 2.2 : (sh.kind === 'falcon' ? hitDist * 1.25 : hitDist);
                    if (b.mesh.position.distanceTo(sh.mesh.position) < rad) {
                        sh.hp--;
                        if (sh.hp <= 0 && sh.kind !== 'destroyer') {
                            sh.alive = false;
                            sh.mesh.visible = false;
                            sh.flyby = null;
                            sh.respawnT = 3.5 + Math.random() * 2.5;
                            this._spawnExplosion(sh.mesh.position, sh.kind === 'falcon' || sh.kind === 'gunship' ? 1.35 : 1.0);
                            this._renderPill();
                        } else {
                            this._spawnSparks(b.mesh.position, b.color);
                        }
                        hit = true;
                        break;
                    }
                }
                if (hit || b.life <= 0) {
                    this.root.remove(b.mesh);
                    b.mesh.geometry.dispose();
                    b.mesh.material.dispose();
                    this.bolts.splice(i, 1);
                }
            }

            // Faíscas e destroços voxel
            for (let i = this.sparks.length - 1; i >= 0; i--) {
                const p = this.sparks[i];
                p.life -= dt;
                p.mesh.position.addScaledVector(p.vel, dt);
                if (p.rot) {
                    p.mesh.rotation.x += p.rot.x * dt;
                    p.mesh.rotation.y += p.rot.y * dt;
                }
                p.mesh.material.opacity = Math.max(0, p.life / p.maxLife);
                if (p.life <= 0) {
                    this.root.remove(p.mesh);
                    p.mesh.geometry.dispose();
                    p.mesh.material.dispose();
                    this.sparks.splice(i, 1);
                }
            }

            // Ondas de choque das explosões
            for (let i = this.explosions.length - 1; i >= 0; i--) {
                const ex = this.explosions[i];
                ex.life -= dt;
                const prog = 1 - Math.max(0, ex.life / ex.maxLife);
                ex.core.scale.setScalar(ex.baseS * (0.4 + prog * 2.1));
                ex.core.material.opacity = Math.max(0, (1 - prog) * 0.95);
                ex.flash.scale.setScalar(ex.baseS * (0.3 + prog * 1.4));
                ex.flash.material.opacity = Math.max(0, (1 - prog * 1.6));
                if (ex.life <= 0) {
                    this.root.remove(ex.core);
                    this.root.remove(ex.flash);
                    ex.core.material.dispose();
                    ex.flash.material.dispose();
                    this.explosions.splice(i, 1);
                }
            }
        }
    }

    window.BrainSpaceBattle = BrainSpaceBattle;
})();
