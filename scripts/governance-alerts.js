'use strict';
/**
 * AI SECOND BRAIN — Deterministic Proactive Governance Engine (ADR-G015 · Fase 1)
 *
 * Princípios mandatórios:
 * 1. 100% Determinístico (JEV-First): 0ms de rede, zero tokens gastos, zero dependências npm.
 * 2. Anti-Envenenamento de Memória: alertas contêm ESTRITAMENTE metadados estruturados
 *    (contagens numéricas, datas ISO, identificadores de regras). NUNCA incluem mensagens
 *    brutas de commits ou textos livres de terceiros.
 * 3. Imutabilidade de Contratos: `PROJECT.md` (e `## Links & Governança`) é 100% somente leitura.
 *    Estado, dispensas, telemetria de utilidade e overrides vivem exclusivamente em `.brain-telemetry/`.
 * 4. Anti-Ruído: projetos sem commits novos emitem zero alertas; entregas ao MCP limitadas ao Top 3.
 */

const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');
const auditLog = require('./audit-log');
const secretSanitizer = require('./secret-sanitizer');
const governanceAdvanced = require('./governance-advanced');

const DEFAULT_ROOT_DIR = path.resolve(__dirname, '..');
const GIT_TIMEOUT_MS = 2500;

const DEFAULT_THRESHOLDS = Object.freeze({
    staleWarnCommits: 10,
    staleCriticalCommits: 25,
    unloggedWarnDays: 7,
    unloggedCriticalDays: 21
});

const MCP_MAX_ALERTS = 3;

function normalizeComparablePath(p) {
    const resolved = path.resolve(p).replace(/[\\/]+$/, '');
    return process.platform === 'win32' ? resolved.toLowerCase() : resolved;
}

function resolvePaths(options = {}) {
    const rootDir = options.rootDir ? path.resolve(options.rootDir) : DEFAULT_ROOT_DIR;
    const projectsDir = options.projectsDir ? path.resolve(options.projectsDir) : path.join(rootDir, 'projects');
    const telemetryDir = options.telemetryDir ? path.resolve(options.telemetryDir) : path.join(rootDir, '.brain-telemetry');
    const stateFile = path.join(telemetryDir, 'governance-alerts.json');
    return { rootDir, projectsDir, telemetryDir, stateFile };
}

function clampThreshold(val, fallback, min = 1, max = 1000) {
    const num = Number(val);
    if (!Number.isFinite(num)) return fallback;
    return Math.min(max, Math.max(min, Math.round(num)));
}

function sanitizeThresholds(raw = {}, base = DEFAULT_THRESHOLDS) {
    const warnCommits = clampThreshold(raw.staleWarnCommits, base.staleWarnCommits, 1, 500);
    const criticalCommits = clampThreshold(raw.staleCriticalCommits, base.staleCriticalCommits, warnCommits + 1, 1000);
    const warnDays = clampThreshold(raw.unloggedWarnDays, base.unloggedWarnDays, 1, 180);
    const criticalDays = clampThreshold(raw.unloggedCriticalDays, base.unloggedCriticalDays, warnDays + 1, 365);
    return {
        staleWarnCommits: warnCommits,
        staleCriticalCommits: criticalCommits,
        unloggedWarnDays: warnDays,
        unloggedCriticalDays: criticalDays
    };
}

function defaultState() {
    return {
        version: 1,
        enabled: true,
        thresholds: Object.assign({}, DEFAULT_THRESHOLDS),
        projectThresholds: {},
        dismissed: {},
        activeSeen: {},
        stats: {
            resolvedCount: 0,
            dismissedCount: 0,
            byRule: {
                STALE_CURRENT_STATE: { resolved: 0, dismissed: 0 },
                UNLOGGED_ACTIVE_DAYS: { resolved: 0, dismissed: 0 },
                ADR_STACK_DRIFT: { resolved: 0, dismissed: 0 },
                CROSS_PROJECT_LESSON: { resolved: 0, dismissed: 0 },
                MEMORY_HYGIENE_AGING: { resolved: 0, dismissed: 0 }
            }
        }
    };
}

function loadState(options = {}) {
    const { rootDir, stateFile } = resolvePaths(options);
    const base = defaultState();

    // Lê default opcional somente-leitura de brain.config.json (sem nunca gravar nele)
    const brainCfgPath = path.join(rootDir, 'brain.config.json');
    if (fs.existsSync(brainCfgPath)) {
        try {
            const cfg = JSON.parse(fs.readFileSync(brainCfgPath, 'utf8'));
            if (typeof cfg.proactiveAlertsEnabled === 'boolean') {
                base.enabled = cfg.proactiveAlertsEnabled;
            }
            if (cfg.governanceThresholds && typeof cfg.governanceThresholds === 'object') {
                base.thresholds = sanitizeThresholds(cfg.governanceThresholds, DEFAULT_THRESHOLDS);
            }
        } catch (_) {}
    }

    if (!fs.existsSync(stateFile)) return base;

    try {
        const parsed = JSON.parse(fs.readFileSync(stateFile, 'utf8'));
        if (typeof parsed.enabled === 'boolean') base.enabled = parsed.enabled;
        if (parsed.thresholds && typeof parsed.thresholds === 'object') {
            base.thresholds = sanitizeThresholds(parsed.thresholds, base.thresholds);
        }
        if (parsed.projectThresholds && typeof parsed.projectThresholds === 'object') {
            for (const [proj, th] of Object.entries(parsed.projectThresholds)) {
                if (th && typeof th === 'object') {
                    base.projectThresholds[proj] = sanitizeThresholds(th, base.thresholds);
                }
            }
        }
        if (parsed.dismissed && typeof parsed.dismissed === 'object') {
            base.dismissed = parsed.dismissed;
        }
        if (parsed.activeSeen && typeof parsed.activeSeen === 'object') {
            base.activeSeen = parsed.activeSeen;
        }
        if (parsed.stats && typeof parsed.stats === 'object') {
            base.stats.resolvedCount = Number(parsed.stats.resolvedCount) || 0;
            base.stats.dismissedCount = Number(parsed.stats.dismissedCount) || 0;
            if (parsed.stats.byRule && typeof parsed.stats.byRule === 'object') {
                for (const ruleId of Object.keys(base.stats.byRule)) {
                    const src = parsed.stats.byRule[ruleId];
                    if (src && typeof src === 'object') {
                        base.stats.byRule[ruleId] = {
                            resolved: Number(src.resolved) || 0,
                            dismissed: Number(src.dismissed) || 0
                        };
                    }
                }
            }
        }
    } catch (_) {}

    return base;
}

let atomicWriteSeq = 0;

function saveState(state, options = {}) {
    const { telemetryDir, stateFile } = resolvePaths(options);
    try {
        fs.mkdirSync(telemetryDir, { recursive: true });
        const tmpFile = `${stateFile}.tmp-${process.pid}-${Date.now()}-${++atomicWriteSeq}`;
        fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), 'utf8');
        fs.renameSync(tmpFile, stateFile);
        return true;
    } catch (_) {
        return false;
    }
}

function getEffectiveThresholds(state, projectName) {
    if (projectName && state.projectThresholds && state.projectThresholds[projectName]) {
        return sanitizeThresholds(state.projectThresholds[projectName], state.thresholds);
    }
    return state.thresholds || DEFAULT_THRESHOLDS;
}

const gitTimestampsCache = new Map();

function findProjectGitDirFast(realProjectDir, realVaultRoot) {
    const normVault = normalizeComparablePath(realVaultRoot);
    const normProj = normalizeComparablePath(realProjectDir);
    let cur = realProjectDir;

    while (cur) {
        const normCur = normalizeComparablePath(cur);
        // Se subiu até a raiz do AI_SECOND_BRAIN (onde projects/* é gitignored), o projeto não tem Git próprio
        if (normCur === normVault && normProj !== normVault) {
            return null;
        }
        const dotGit = path.join(cur, '.git');
        if (fs.existsSync(dotGit)) {
            try {
                const st = fs.statSync(dotGit);
                if (st.isDirectory()) return dotGit;
                if (st.isFile()) {
                    // Suporte a Git worktree / submódulo (`gitdir: ...`)
                    const ptr = fs.readFileSync(dotGit, 'utf8').trim();
                    const m = /^gitdir:\s*(.+)$/i.exec(ptr);
                    if (m) return path.resolve(cur, m[1].trim());
                }
            } catch (_) {}
            return dotGit;
        }
        const parent = path.dirname(cur);
        if (parent === cur) break;
        cur = parent;
    }
    return null;
}

function readGitHeadSignatureFast(gitDir) {
    try {
        const headPath = path.join(gitDir, 'HEAD');
        if (!fs.existsSync(headPath)) return '';
        const headRaw = fs.readFileSync(headPath, 'utf8').trim();
        if (headRaw.startsWith('ref:')) {
            const relRef = headRaw.slice(4).trim();
            const refPath = path.join(gitDir, relRef);
            if (fs.existsSync(refPath)) {
                return `${headRaw}:${fs.readFileSync(refPath, 'utf8').trim()}`;
            }
            const packedPath = path.join(gitDir, 'packed-refs');
            if (fs.existsSync(packedPath)) {
                return `${headRaw}:packed:${fs.statSync(packedPath).mtimeMs}`;
            }
            // Repositório recém-inicializado (`git init`) ainda sem nenhum commit na branch
            return 'UNBORN_HEAD';
        }
        return headRaw;
    } catch (_) {
        return '';
    }
}

/**
 * Coleta apenas os timestamps Unix (segundos) dos últimos até 100 commits do projeto.
 * Zero spawns `git.exe` em projetos sem `.git` próprio + cache invalidado pelo SHA exato de `.git/HEAD` (0.05ms).
 * Zero texto de mensagem/autor é lido, eliminando 100% do risco de prompt injection via Git log.
 */
function readProjectCommitTimestamps(projectDir, rootDir) {
    let realProjectDir;
    let realVaultRoot;
    try {
        realProjectDir = fs.realpathSync(projectDir);
    } catch (_) {
        return { isGitRepo: false, commitTimestamps: [], stateGitTimestampSec: 0 };
    }
    try {
        realVaultRoot = fs.realpathSync(rootDir);
    } catch (_) {
        realVaultRoot = path.resolve(rootDir);
    }

    const gitDir = findProjectGitDirFast(realProjectDir, realVaultRoot);
    if (!gitDir) {
        return { isGitRepo: false, commitTimestamps: [], stateGitTimestampSec: 0 };
    }

    const headSig = readGitHeadSignatureFast(gitDir);
    if (headSig === 'UNBORN_HEAD') {
        return { isGitRepo: true, commitTimestamps: [], stateGitTimestampSec: 0 };
    }
    const cacheKey = normalizeComparablePath(realProjectDir);
    if (headSig) {
        const cached = gitTimestampsCache.get(cacheKey);
        if (cached && cached.headSig === headSig) {
            return cached.value;
        }
    }

    try {
        const logOut = execFileSync(
            'git',
            ['log', '-n', '100', '--format=%ct', 'HEAD', '--', '.'],
            { cwd: realProjectDir, encoding: 'utf8', timeout: GIT_TIMEOUT_MS, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }
        ).trim();

        if (!logOut) {
            const emptyVal = { isGitRepo: true, commitTimestamps: [], stateGitTimestampSec: 0 };
            if (headSig) gitTimestampsCache.set(cacheKey, { headSig, value: emptyVal });
            return emptyVal;
        }

        const commitTimestamps = logOut
            .split(/\r?\n/)
            .map(s => parseInt(s.trim(), 10))
            .filter(n => Number.isFinite(n) && n > 0);

        let stateGitTimestampSec = 0;
        try {
            const stateLog = execFileSync(
                'git',
                ['log', '-n', '1', '--format=%ct', 'HEAD', '--', 'CURRENT_STATE.md'],
                { cwd: realProjectDir, encoding: 'utf8', timeout: GIT_TIMEOUT_MS, windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'] }
            ).trim();
            const parsedTs = parseInt(stateLog, 10);
            if (Number.isFinite(parsedTs) && parsedTs > 0) {
                stateGitTimestampSec = parsedTs;
            }
        } catch (_) {}

        const value = {
            isGitRepo: true,
            commitTimestamps,
            stateGitTimestampSec
        };
        if (headSig) {
            if (gitTimestampsCache.size > 200) gitTimestampsCache.clear();
            gitTimestampsCache.set(cacheKey, { headSig, value });
        }
        return value;
    } catch (_) {
        return { isGitRepo: false, commitTimestamps: [], stateGitTimestampSec: 0 };
    }
}

function getLatestSessionTimestampSec(projectDir) {
    const sessionsDir = path.join(projectDir, 'MEMORY', 'sessions');
    if (!fs.existsSync(sessionsDir)) return 0;

    let latestMs = 0;
    try {
        const entries = fs.readdirSync(sessionsDir);
        for (const entry of entries) {
            if (!entry.toLowerCase().endsWith('.md') || entry.toLowerCase() === 'readme.md') continue;
            const full = path.join(sessionsDir, entry);
            try {
                const st = fs.statSync(full);
                if (st.isFile() && st.mtimeMs > latestMs) {
                    latestMs = st.mtimeMs;
                }
            } catch (_) {}

            const datePrefix = /^(\d{4})-(\d{2})-(\d{2})/.exec(entry);
            if (datePrefix) {
                const parsedMs = Date.parse(`${datePrefix[1]}-${datePrefix[2]}-${datePrefix[3]}T23:59:59Z`);
                if (Number.isFinite(parsedMs) && parsedMs > latestMs) {
                    latestMs = parsedMs;
                }
            }
        }
    } catch (_) {}

    return latestMs > 0 ? Math.floor(latestMs / 1000) : 0;
}

function listValidProjects(projectsDir) {
    if (!fs.existsSync(projectsDir)) return [];
    try {
        return fs.readdirSync(projectsDir).filter((name) => {
            if (name.startsWith('.') || name.toLowerCase() === 'readme.md') return false;
            const dir = path.join(projectsDir, name);
            try {
                if (!fs.statSync(dir).isDirectory()) return false;
                // Exige contratos mínimos para não alertar sobre pastas rascunho vazias
                return fs.existsSync(path.join(dir, 'PROJECT.md')) && fs.existsSync(path.join(dir, 'CURRENT_STATE.md'));
            } catch (_) {
                return false;
            }
        }).sort();
    } catch (_) {
        return [];
    }
}

function computeRawProjectAlerts(projectName, projectDir, rootDir, thresholds, nowMs = Date.now(), context = {}) {
    const currentStatePath = path.join(projectDir, 'CURRENT_STATE.md');
    if (!fs.existsSync(currentStatePath)) return [];

    const alerts = [];
    const projectsDir = context.projectsDir || path.join(rootDir, 'projects');
    const allProjects = Array.isArray(context.allProjects) ? context.allProjects : [];

    // Pilares da Fase 4 (100% determinísticos sobre manifestos, ADRs e LESSONS_LEARNED.md — nunca alteram PROJECT.md)
    const installedDeps = governanceAdvanced.scanProjectInstalledDependencies(projectDir);
    alerts.push(...governanceAdvanced.detectAdrStackDrift(projectName, projectDir, installedDeps));
    alerts.push(...governanceAdvanced.detectCrossProjectLessons(projectName, projectDir, allProjects, projectsDir, installedDeps));
    alerts.push(...governanceAdvanced.detectMemoryHygieneAndAging(projectName, projectDir, { nowMs }));

    const gitInfo = readProjectCommitTimestamps(projectDir, rootDir);
    if (!gitInfo.commitTimestamps || gitInfo.commitTimestamps.length === 0) {
        // Regra Anti-Ruído para detectores Git: 0 commits = 0 alertas de defasagem de commit/sessão
        return alerts;
    }

    const nowSec = Math.floor(nowMs / 1000);

    // 1. Detector STALE_CURRENT_STATE
    let stateFileMtimeSec = 0;
    try {
        stateFileMtimeSec = Math.floor(fs.statSync(currentStatePath).mtimeMs / 1000);
    } catch (_) {}
    const stateRefSec = Math.max(stateFileMtimeSec, gitInfo.stateGitTimestampSec || 0);
    const commitsAfterState = gitInfo.commitTimestamps.filter(ts => ts > stateRefSec);
    const staleCount = commitsAfterState.length;

    if (staleCount >= thresholds.staleWarnCommits) {
        const severity = staleCount >= thresholds.staleCriticalCommits ? 'critical' : 'warning';
        const anchorBucket = Math.floor(stateRefSec / 60);
        const lastStateIso = stateRefSec > 0 ? new Date(stateRefSec * 1000).toISOString().slice(0, 10) : 'N/A';

        alerts.push({
            alertId: `${projectName}:STALE_CURRENT_STATE:${severity}:${anchorBucket}`,
            ruleKey: `${projectName}:STALE_CURRENT_STATE`,
            project: projectName,
            ruleId: 'STALE_CURRENT_STATE',
            severity,
            metrics: {
                commitsBehind: staleCount,
                cappedAt100: staleCount >= 100,
                thresholdWarn: thresholds.staleWarnCommits,
                thresholdCritical: thresholds.staleCriticalCommits,
                lastStateUpdateDate: lastStateIso
            },
            title: {
                pt: severity === 'critical'
                    ? `CURRENT_STATE.md muito defasado (${staleCount}${staleCount >= 100 ? '+' : ''} commits à frente)`
                    : `CURRENT_STATE.md desatualizado (${staleCount} commits desde a última revisão)`,
                en: severity === 'critical'
                    ? `CURRENT_STATE.md severely outdated (${staleCount}${staleCount >= 100 ? '+' : ''} commits ahead)`
                    : `CURRENT_STATE.md outdated (${staleCount} commits since last update)`
            },
            summary: {
                pt: `Última atualização do estado em ${lastStateIso}. Gere um rascunho no Session Capture para sincronizar o roadmap antes da próxima tarefa.`,
                en: `Last state update on ${lastStateIso}. Generate a Session Capture draft to sync the roadmap before the next task.`
            },
            agentAction: `Offer the user to sync CURRENT_STATE.md (${staleCount} commits behind since ${lastStateIso}) via Session Capture or review before major changes.`,
            ctaAction: 'open_session_capture'
        });
    }

    // 2. Detector UNLOGGED_ACTIVE_DAYS
    const lastSessionSec = getLatestSessionTimestampSec(projectDir);
    const unloggedCommits = gitInfo.commitTimestamps.filter(ts => ts > lastSessionSec);

    if (unloggedCommits.length > 0) {
        // Usa Math.min para encontrar o commit não-registrado mais antigo mesmo após merges/rebases/cherry-picks
        const oldestUnloggedSec = Math.min(...unloggedCommits);
        const unloggedDays = Math.max(0, Math.floor((nowSec - oldestUnloggedSec) / 86400));

        if (unloggedDays >= thresholds.unloggedWarnDays) {
            const severity = unloggedDays >= thresholds.unloggedCriticalDays ? 'critical' : 'warning';
            const anchorBucket = Math.floor((lastSessionSec || oldestUnloggedSec) / 60);
            const oldestIso = new Date(oldestUnloggedSec * 1000).toISOString().slice(0, 10);
            const lastSessionIso = lastSessionSec > 0
                ? new Date(lastSessionSec * 1000).toISOString().slice(0, 10)
                : null;

            alerts.push({
                alertId: `${projectName}:UNLOGGED_ACTIVE_DAYS:${severity}:${anchorBucket}`,
                ruleKey: `${projectName}:UNLOGGED_ACTIVE_DAYS`,
                project: projectName,
                ruleId: 'UNLOGGED_ACTIVE_DAYS',
                severity,
                metrics: {
                    unloggedDays,
                    unloggedCommits: unloggedCommits.length,
                    thresholdWarnDays: thresholds.unloggedWarnDays,
                    thresholdCriticalDays: thresholds.unloggedCriticalDays,
                    unloggedSinceDate: oldestIso,
                    lastSessionDate: lastSessionIso
                },
                title: {
                    pt: `${unloggedDays} dias de commits ativos sem sessão registrada`,
                    en: `${unloggedDays} days of active commits without a logged session`
                },
                summary: {
                    pt: `${unloggedCommits.length} commit(s) acumulados desde ${oldestIso}${lastSessionIso ? ` (última sessão em ${lastSessionIso})` : ''}. Registre a sessão para preservar decisões e contexto.`,
                    en: `${unloggedCommits.length} commit(s) accumulated since ${oldestIso}${lastSessionIso ? ` (last session on ${lastSessionIso})` : ''}. Log the session to preserve decisions and context.`
                },
                agentAction: `Remind the user that ${unloggedCommits.length} commit(s) across ${unloggedDays} days (since ${oldestIso}) have no session record in MEMORY/sessions/.`,
                ctaAction: 'open_session_capture'
            });
        }
    }

    return alerts;
}

function sortAlertsByPriority(alerts) {
    return alerts.slice().sort((a, b) => {
        const sevA = a.severity === 'critical' ? 2 : 1;
        const sevB = b.severity === 'critical' ? 2 : 1;
        if (sevB !== sevA) return sevB - sevA;
        const scoreA = (a.metrics && (a.metrics.commitsBehind || a.metrics.unloggedDays)) || 0;
        const scoreB = (b.metrics && (b.metrics.commitsBehind || b.metrics.unloggedDays)) || 0;
        if (scoreB !== scoreA) return scoreB - scoreA;
        return String(a.project).localeCompare(String(b.project));
    });
}

function buildStatsSummary(state) {
    const byRuleOut = {};
    for (const [ruleId, counts] of Object.entries(state.stats.byRule || {})) {
        const resolved = Number(counts.resolved) || 0;
        const dismissed = Number(counts.dismissed) || 0;
        const total = resolved + dismissed;
        byRuleOut[ruleId] = {
            resolved,
            dismissed,
            utilityRate: total > 0 ? Math.round((resolved / total) * 100) : null
        };
    }
    const totalResolved = Number(state.stats.resolvedCount) || 0;
    const totalDismissed = Number(state.stats.dismissedCount) || 0;
    const grandTotal = totalResolved + totalDismissed;

    return {
        resolvedCount: totalResolved,
        dismissedCount: totalDismissed,
        utilityRate: grandTotal > 0 ? Math.round((totalResolved / grandTotal) * 100) : null,
        byRule: byRuleOut
    };
}

/**
 * Avalia alertas proativos de um projeto específico ou de todo o workspace.
 * Atualiza automaticamente `resolvedCount` quando um alerta antes ativo deixa de disparar.
 */
function evaluateAlerts(options = {}) {
    const paths = resolvePaths(options);
    const state = loadState(options);
    const nowMs = Number.isFinite(options.nowMs) ? options.nowMs : Date.now();
    const filterProject = options.project ? String(options.project).trim() : '';

    if (!state.enabled) {
        return {
            enabled: false,
            thresholds: state.thresholds,
            alerts: [],
            totalActive: 0,
            stats: buildStatsSummary(state)
        };
    }

    const allProjects = listValidProjects(paths.projectsDir);
    const targetProjects = filterProject
        ? allProjects.filter(p => p === filterProject || p.toLowerCase() === filterProject.toLowerCase())
        : allProjects;

    let stateDirty = false;
    const activeAlerts = [];

    for (const projName of targetProjects) {
        const projDir = path.join(paths.projectsDir, projName);
        const effThresholds = getEffectiveThresholds(state, projName);
        const rawAlerts = computeRawProjectAlerts(projName, projDir, paths.rootDir, effThresholds, nowMs, {
            projectsDir: paths.projectsDir,
            allProjects
        });
        const currentRuleKeys = new Set(rawAlerts.map(a => a.ruleKey));

        // Verifica se alertas anteriormente vistos neste projeto foram RESOLVIDOS pelo desenvolvedor
        for (const [ruleKey, prevEntry] of Object.entries(state.activeSeen)) {
            if (!prevEntry || prevEntry.project !== projName) continue;
            if (!currentRuleKeys.has(ruleKey)) {
                const wasDismissed = Boolean(state.dismissed[prevEntry.alertId]);
                delete state.activeSeen[ruleKey];
                stateDirty = true;

                if (!wasDismissed) {
                    state.stats.resolvedCount = (Number(state.stats.resolvedCount) || 0) + 1;
                    if (!state.stats.byRule[prevEntry.ruleId]) {
                        state.stats.byRule[prevEntry.ruleId] = { resolved: 0, dismissed: 0 };
                    }
                    state.stats.byRule[prevEntry.ruleId].resolved += 1;

                    auditLog.appendAuditEvent({
                        action: 'alert_resolved',
                        actor: 'system',
                        project: projName,
                        ruleId: prevEntry.ruleId,
                        alertId: prevEntry.alertId,
                        severity: prevEntry.severity,
                        detail: 'Alerta resolvido pela atualização dos contratos/sessões.'
                    }, paths);
                }
            }
        }

        for (const alert of rawAlerts) {
            // Registra presença para detecção futura de resolução
            if (!state.activeSeen[alert.ruleKey] || state.activeSeen[alert.ruleKey].alertId !== alert.alertId) {
                state.activeSeen[alert.ruleKey] = {
                    alertId: alert.alertId,
                    project: projName,
                    ruleId: alert.ruleId,
                    severity: alert.severity,
                    firstSeenAt: new Date(nowMs).toISOString()
                };
                stateDirty = true;
            }

            if (state.dismissed[alert.alertId]) {
                continue;
            }
            activeAlerts.push(alert);
        }
    }

    if (stateDirty && options.persistState !== false) {
        saveState(state, paths);
    }

    const sorted = sortAlertsByPriority(activeAlerts);
    return {
        enabled: true,
        thresholds: state.thresholds,
        projectThresholds: state.projectThresholds,
        alerts: sorted,
        totalActive: sorted.length,
        stats: buildStatsSummary(state)
    };
}

function dismissAlert(params = {}, options = {}) {
    const paths = resolvePaths(options);
    const state = loadState(options);
    const alertId = String(params.alertId || '').trim();
    const project = String(params.project || '').trim();
    const ruleId = String(params.ruleId || '').trim();
    const rawReason = String(params.reason || 'Dispensado pelo desenvolvedor').trim();
    const reason = secretSanitizer.sanitizeSecrets(rawReason, { singleLine: true, maxLength: 300 }) || 'Dispensado pelo desenvolvedor';

    if (!alertId) {
        return { ok: false, status: 400, error: 'Identificador do alerta (alertId) é obrigatório.' };
    }

    const alreadyDismissed = Boolean(state.dismissed[alertId]);
    state.dismissed[alertId] = {
        project,
        ruleId,
        reason,
        dismissedAt: new Date().toISOString()
    };

    if (!alreadyDismissed) {
        state.stats.dismissedCount = (Number(state.stats.dismissedCount) || 0) + 1;
        if (ruleId) {
            if (!state.stats.byRule[ruleId]) {
                state.stats.byRule[ruleId] = { resolved: 0, dismissed: 0 };
            }
            state.stats.byRule[ruleId].dismissed += 1;
        }

        auditLog.appendAuditEvent({
            action: 'alert_dismissed',
            actor: 'human',
            project: project || undefined,
            ruleId: ruleId || undefined,
            alertId,
            reason
        }, paths);
    }

    saveState(state, paths);
    return {
        ok: true,
        alertId,
        stats: buildStatsSummary(state)
    };
}

function updateGovernanceSettings(params = {}, options = {}) {
    const paths = resolvePaths(options);
    const state = loadState(options);

    if (typeof params.enabled === 'boolean' && params.enabled !== state.enabled) {
        state.enabled = params.enabled;
        auditLog.appendAuditEvent({
            action: params.enabled ? 'governance_engine_enabled' : 'governance_engine_paused',
            actor: 'human',
            detail: `proactiveAlertsEnabled=${params.enabled}`
        }, paths);
    }

    if (params.thresholds && typeof params.thresholds === 'object') {
        state.thresholds = sanitizeThresholds(params.thresholds, state.thresholds);
        auditLog.appendAuditEvent({
            action: 'governance_thresholds_updated',
            actor: 'human',
            detail: JSON.stringify(state.thresholds)
        }, paths);
    }

    if (params.project && params.projectThresholds && typeof params.projectThresholds === 'object') {
        const proj = String(params.project).trim();
        if (proj) {
            state.projectThresholds[proj] = sanitizeThresholds(params.projectThresholds, state.thresholds);
            auditLog.appendAuditEvent({
                action: 'project_thresholds_updated',
                actor: 'human',
                project: proj,
                detail: JSON.stringify(state.projectThresholds[proj])
            }, paths);
        }
    }

    saveState(state, paths);
    return {
        ok: true,
        enabled: state.enabled,
        thresholds: state.thresholds,
        projectThresholds: state.projectThresholds,
        stats: buildStatsSummary(state)
    };
}

/**
 * Formata no máximo os 3 alertas mais críticos do projeto em bloco estruturado seguro
 * para injeção dentro de `get_project_context` no MCP (zero texto livre de commits).
 */
function formatMcpAlertsSection(projectName, options = {}) {
    if (!projectName) return '';
    const evaluation = evaluateAlerts(Object.assign({}, options, { project: projectName }));
    if (!evaluation.enabled || !evaluation.alerts || evaluation.alerts.length === 0) {
        return '';
    }

    const topAlerts = evaluation.alerts.slice(0, MCP_MAX_ALERTS);
    const lines = [
        '\n## Governance Alerts (Structured Metadata — Offer Proactive Assistance)',
        '> Deterministic local telemetry (0 tokens, structured metrics only). Briefly mention critical/warning items once and offer to help resolve them:'
    ];

    for (const a of topAlerts) {
        const badge = a.severity === 'critical' ? '[CRITICAL]' : '[WARNING]';
        const metricPairs = Object.entries(a.metrics || {})
            .filter(([, v]) => v !== null && v !== undefined)
            .map(([k, v]) => `${k}=${v}`)
            .join(', ');
        lines.push(`- ${badge} \`${a.ruleId}\` (${metricPairs}) -> ${a.agentAction}`);
    }

    return lines.join('\n');
}

module.exports = {
    DEFAULT_THRESHOLDS,
    MCP_MAX_ALERTS,
    evaluateAlerts,
    dismissAlert,
    updateGovernanceSettings,
    formatMcpAlertsSection,
    loadState
};
