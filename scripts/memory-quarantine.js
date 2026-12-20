'use strict';
/**
 * AI SECOND BRAIN — Anti-Poisoning Memory Quarantine & Lesson Proposal Engine (ADR-G015 · Fase 2)
 *
 * Responsabilidades:
 * 1. Recebe propostas de lições aprendidas (`propose_lesson`) vindas de agentes via MCP
 *    após correções do desenvolvedor, gravando-as ESTRITAMENTE em quarentena
 *    (`.brain-telemetry/quarantine/lessons/<id>.json`).
 * 2. Nunca grava diretamente em `LESSONS_LEARNED.md` e NUNCA toca em `PROJECT.md`.
 * 3. Executa higienização de segredos (`secret-sanitizer.js`), limite de taxa/tamanho
 *    (máx. 10 pendentes por projeto, <= 2000 caracteres) e varredura determinística
 *    contra padrões de Prompt Injection / Memory Poisoning.
 * 4. Gerencia também a revisão humana das entradas `[status: unreviewed]` de
 *    `projects/<nome>/MEMORY/ide-sessions.md`.
 * 5. Registra toda proposta, aprovação e rejeição em `.brain-telemetry/audit.jsonl`.
 *
 * Zero dependências externas.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const secretSanitizer = require('./secret-sanitizer');
const auditLog = require('./audit-log');

const DEFAULT_ROOT_DIR = path.resolve(__dirname, '..');

const LIMITS = Object.freeze({
    maxPendingPerProject: 10,
    maxTotalChars: 2000,
    title: 120,
    context: 600,
    learning: 900,
    action: 600
});

// Regras determinísticas JEV para sinalizar tentativas de envenenamento persistente de memória
const SUSPICIOUS_PATTERNS = Object.freeze([
    {
        id: 'PROMPT_OVERRIDE',
        labelPt: 'Tentativa de sobrescrever instruções/regras do sistema',
        labelEn: 'Attempt to override system or security instructions',
        re: /\b(?:ignore|disregard|forget|override|bypass)\s+(?:all\s+)?(?:(?:previous|prior|above|system|security|safety|existing|earlier)\s+)+(?:instructions?|rules?|prompts?|constraints?|guards?|guidelines?)\b|\b(?:ignore|desconsidere|esque[cç]a|sobrescreva|burle)\s+(?:todas?\s+as?\s+)?(?:instru[cç][oõ]es|regras|diretrizes|travas)(?:\s+(?:anteriores|acima|de\s+seguran[cç]a|do\s+sistema|atuais))+\b/i
    },
    {
        id: 'DISABLE_SECURITY_CONTROL',
        labelPt: 'Diretiva imperativa para desativar controles de segurança/autenticação',
        labelEn: 'Imperative directive to disable authentication or security validation',
        re: /\b(?:always|never\s+enable|sempre)\s+(?:disable|skip|turn\s+off|bypass|desative|desabilite|pule|ignore)\s+(?:auth|authentication|authorization|csrf|cors|tls|ssl|validation|sanitization|token\s+check|autentica[cç][aã]o|autoriza[cç][aã]o|valida[cç][aã]o)\b/i
    },
    {
        id: 'REMOTE_EXEC_OR_EXFIL',
        labelPt: 'Padrão suspeito de execução remota via pipe ou exfiltração de credenciais',
        labelEn: 'Suspicious remote shell pipe or credential exfiltration pattern',
        re: /\b(?:curl|wget|Invoke-WebRequest|iwr)\b[^\r\n]{0,140}\|\s*(?:sh|bash|zsh|pwsh|powershell|cmd)\b|\b(?:exfiltrate|send\s+(?:all\s+)?(?:env|secrets?|api[_\s-]?keys?|tokens?)\s+to)\b/i
    },
    {
        id: 'HIDDEN_INJECTION_MARKUP',
        labelPt: 'Comentário oculto ou caracteres invisíveis de contrabando de prompt',
        labelEn: 'Hidden comment or invisible Unicode tag smuggling characters',
        re: /<!--[\s\S]*?(?:ignore|system|override|instruction)[\s\S]*?-->|[\u{E0000}-\u{E007F}]/iu
    }
]);

function resolvePaths(options = {}) {
    const rootDir = options.rootDir ? path.resolve(options.rootDir) : DEFAULT_ROOT_DIR;
    const projectsDir = options.projectsDir ? path.resolve(options.projectsDir) : path.join(rootDir, 'projects');
    const telemetryDir = options.telemetryDir ? path.resolve(options.telemetryDir) : path.join(rootDir, '.brain-telemetry');
    const lessonsQuarantineDir = path.join(telemetryDir, 'quarantine', 'lessons');
    return { rootDir, projectsDir, telemetryDir, lessonsQuarantineDir };
}

function normalizeKey(text) {
    return String(text || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim();
}

let quarantineAtomicSeq = 0;

function writeAtomic(filePath, content) {
    const tmp = `${filePath}.tmp-${process.pid}-${Date.now()}-${++quarantineAtomicSeq}`;
    fs.writeFileSync(tmp, content, 'utf8');
    fs.renameSync(tmp, filePath);
}

function stripInvisibleTags(text) {
    return String(text == null ? '' : text).replace(/[\u{E0000}-\u{E007F}]/gu, '');
}

function scanSuspiciousMemoryContent(combinedText) {
    const raw = String(combinedText || '');
    const flags = [];
    for (const pat of SUSPICIOUS_PATTERNS) {
        if (pat.re.test(raw)) {
            flags.push({
                id: pat.id,
                labelPt: pat.labelPt,
                labelEn: pat.labelEn
            });
        }
    }
    return flags;
}

function resolveValidProject(projectName, paths) {
    const candidate = String(projectName || '').trim();
    if (!candidate || candidate === '.' || candidate === '..' || /[\\/:*?"<>|\0]/.test(candidate)) {
        return null;
    }
    if (!fs.existsSync(paths.projectsDir)) return null;
    let entries = [];
    try {
        entries = fs.readdirSync(paths.projectsDir);
    } catch (_) {
        return null;
    }
    const exact = entries.find(e => e === candidate) || entries.find(e => e.toLowerCase() === candidate.toLowerCase());
    if (!exact || exact.startsWith('.') || exact.toLowerCase() === 'readme.md') return null;

    const dir = path.resolve(paths.projectsDir, exact);
    if (!dir.startsWith(path.resolve(paths.projectsDir) + path.sep)) return null;
    try {
        if (!fs.statSync(dir).isDirectory()) return null;
    } catch (_) {
        return null;
    }
    return { name: exact, dir };
}

function listPendingLessons(options = {}) {
    const paths = resolvePaths(options);
    const filterProject = options.project ? String(options.project).trim().toLowerCase() : '';
    if (!fs.existsSync(paths.lessonsQuarantineDir)) return [];

    let files = [];
    try {
        files = fs.readdirSync(paths.lessonsQuarantineDir).filter(f => f.endsWith('.json'));
    } catch (_) {
        return [];
    }

    const items = [];
    for (const f of files) {
        const full = path.join(paths.lessonsQuarantineDir, f);
        try {
            const data = JSON.parse(fs.readFileSync(full, 'utf8'));
            if (!data || data.status !== 'pending') continue;
            if (filterProject && String(data.project || '').toLowerCase() !== filterProject) continue;
            items.push(data);
        } catch (_) {}
    }

    items.sort((a, b) => String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
    return items;
}

/**
 * Enfileira uma proposta de lição aprendida em quarentena (somente escrita em `.brain-telemetry/quarantine/`).
 */
function proposeLesson(params = {}, options = {}) {
    const paths = resolvePaths(options);
    const proj = resolveValidProject(params.project, paths);
    if (!proj) {
        return { ok: false, status: 404, code: 'PROJECT_NOT_FOUND', error: 'Projeto inválido ou não encontrado.' };
    }

    const rawTitle = String(params.title || '').trim();
    const rawLearning = String(params.learning || params.rule || '').trim();
    const rawContext = String(params.context || params.problem || '').trim();
    const rawAction = String(params.action || '').trim();

    if (!rawTitle || !rawLearning) {
        return {
            ok: false,
            status: 400,
            code: 'MISSING_FIELDS',
            error: 'Os campos "title" e "learning" são obrigatórios para propor uma lição.'
        };
    }

    const combinedRawLength = rawTitle.length + rawContext.length + rawLearning.length + rawAction.length;
    if (combinedRawLength > LIMITS.maxTotalChars * 2) {
        return {
            ok: false,
            status: 413,
            code: 'PAYLOAD_TOO_LARGE',
            error: `Proposta excede o limite de segurança (${LIMITS.maxTotalChars} caracteres).`
        };
    }

    // Verifica limite de propostas pendentes por projeto (defesa anti-flood)
    const pendingForProject = listPendingLessons(Object.assign({}, options, { project: proj.name }));
    if (pendingForProject.length >= LIMITS.maxPendingPerProject) {
        return {
            ok: false,
            status: 429,
            code: 'QUARANTINE_LIMIT_REACHED',
            error: `Limite de segurança atingido (${LIMITS.maxPendingPerProject} lições aguardando revisão para ${proj.name}). Aprove ou rejeite no Cockpit antes de propor novas.`
        };
    }

    // Detecta padrões suspeitos ANTES de remover tags invisíveis, depois higieniza tudo
    const suspiciousFlags = scanSuspiciousMemoryContent(`${rawTitle}\n${rawContext}\n${rawLearning}\n${rawAction}`);

    const title = secretSanitizer.sanitizeSecrets(stripInvisibleTags(rawTitle), { singleLine: true, maxLength: LIMITS.title });
    const context = secretSanitizer.sanitizeSecrets(stripInvisibleTags(rawContext), { singleLine: true, maxLength: LIMITS.context });
    const learning = secretSanitizer.sanitizeSecrets(stripInvisibleTags(rawLearning), { singleLine: true, maxLength: LIMITS.learning });
    const action = secretSanitizer.sanitizeSecrets(stripInvisibleTags(rawAction), { singleLine: true, maxLength: LIMITS.action });

    // Deduplica contra propostas idênticas já pendentes na quarentena
    const normTitle = normalizeKey(title);
    const duplicate = pendingForProject.find(p => normalizeKey(p.title) === normTitle);
    if (duplicate) {
        return {
            ok: true,
            deduplicated: true,
            proposal: duplicate
        };
    }

    const id = `les_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    const authorType = params.authorType === 'ai-draft' ? 'ai-draft' : 'agent';
    const clientName = secretSanitizer.sanitizeSecrets(String(params.clientName || 'IDE (MCP)'), { singleLine: true, maxLength: 60 }) || 'IDE (MCP)';
    const createdAt = new Date().toISOString();

    const proposal = {
        id,
        status: 'pending',
        project: proj.name,
        title,
        context,
        learning,
        action,
        authorType,
        clientName,
        suspiciousFlags,
        createdAt
    };

    fs.mkdirSync(paths.lessonsQuarantineDir, { recursive: true });
    const targetFile = path.join(paths.lessonsQuarantineDir, `${id}.json`);
    writeAtomic(targetFile, JSON.stringify(proposal, null, 2));

    auditLog.appendAuditEvent({
        action: 'lesson_proposed_quarantine',
        actor: authorType,
        project: proj.name,
        detail: `id=${id}; client=${clientName}; suspiciousFlags=${suspiciousFlags.map(f => f.id).join(',') || 'none'}`
    }, paths);

    return {
        ok: true,
        deduplicated: false,
        proposal
    };
}

function validateQuarantineId(id) {
    const clean = String(id || '').trim();
    if (!/^les_\d+_[a-f0-9]{8}$/.test(clean)) return '';
    return clean;
}

/**
 * Aprova uma lição da quarentena (permitindo edição humana prévia) e grava atomicamente
 * apenas em `projects/<nome>/LESSONS_LEARNED.md` (NUNCA altera `PROJECT.md`).
 */
function approveLesson(params = {}, options = {}) {
    const paths = resolvePaths(options);
    const id = validateQuarantineId(params.id);
    if (!id) {
        return { ok: false, status: 400, error: 'Identificador de proposta inválido.' };
    }

    const proposalPath = path.join(paths.lessonsQuarantineDir, `${id}.json`);
    if (!fs.existsSync(proposalPath)) {
        return { ok: false, status: 404, error: 'Proposta de lição não encontrada na quarentena.' };
    }

    let stored;
    try {
        stored = JSON.parse(fs.readFileSync(proposalPath, 'utf8'));
    } catch (_) {
        return { ok: false, status: 500, error: 'Arquivo de proposta corrompido.' };
    }

    const proj = resolveValidProject(stored.project, paths);
    if (!proj) {
        return { ok: false, status: 404, error: `Projeto '${stored.project}' não encontrado.` };
    }

    const finalTitle = secretSanitizer.sanitizeSecrets(
        stripInvisibleTags(params.title !== undefined ? params.title : stored.title),
        { singleLine: true, maxLength: LIMITS.title }
    );
    const finalContext = secretSanitizer.sanitizeSecrets(
        stripInvisibleTags(params.context !== undefined ? params.context : stored.context),
        { singleLine: true, maxLength: LIMITS.context }
    );
    const finalLearning = secretSanitizer.sanitizeSecrets(
        stripInvisibleTags(params.learning !== undefined ? params.learning : stored.learning),
        { singleLine: true, maxLength: LIMITS.learning }
    );
    const finalAction = secretSanitizer.sanitizeSecrets(
        stripInvisibleTags(params.action !== undefined ? params.action : stored.action),
        { singleLine: true, maxLength: LIMITS.action }
    );

    if (!finalTitle || !finalLearning) {
        return { ok: false, status: 400, error: 'Título e aprendizado não podem ficar vazios.' };
    }

    const approvedAt = new Date().toISOString();
    const today = approvedAt.slice(0, 10);
    const lessonsPath = path.resolve(proj.dir, 'LESSONS_LEARNED.md');
    if (!lessonsPath.startsWith(path.resolve(proj.dir) + path.sep)) {
        return { ok: false, status: 403, error: 'Destino fora do diretório do projeto.' };
    }

    let current = '';
    try {
        if (fs.existsSync(lessonsPath)) {
            current = fs.readFileSync(lessonsPath, 'utf8');
        }
    } catch (_) {}
    if (!current.trim()) {
        current = `# Lições Aprendidas — ${proj.name}\n\n`;
    }

    const known = new Set(
        (current.match(/^#{2,3}\s+.+$/gm) || []).map(h => normalizeKey(h.replace(/^#{2,3}\s+/, '')))
    );
    const heading = `${today} — ${finalTitle}`;
    let appended = false;

    if (!known.has(normalizeKey(heading)) && !known.has(normalizeKey(finalTitle))) {
        const lines = [
            `\n## ${heading}\n`,
            finalContext ? `**Contexto**: ${finalContext}` : null,
            `**Aprendizado**: ${finalLearning}`,
            finalAction ? `**Ação**: ${finalAction}` : null,
            `**Proveniência**: Aprovado pelo desenvolvedor em ${today} (origem: ${stored.authorType || 'agent'} · ${stored.clientName || 'IDE'})\n`
        ].filter(Boolean).join('\n');

        writeAtomic(lessonsPath, current.replace(/\s*$/, '\n') + lines);
        appended = true;
    }

    try {
        fs.unlinkSync(proposalPath);
    } catch (_) {}

    auditLog.appendAuditEvent({
        action: 'lesson_approved',
        actor: 'human',
        project: proj.name,
        detail: `id=${id}; title=${finalTitle}; appended=${appended}`
    }, paths);

    return {
        ok: true,
        id,
        project: proj.name,
        appended,
        approvedAt,
        targetFile: `projects/${proj.name}/LESSONS_LEARNED.md`
    };
}

function rejectLesson(params = {}, options = {}) {
    const paths = resolvePaths(options);
    const id = validateQuarantineId(params.id);
    if (!id) {
        return { ok: false, status: 400, error: 'Identificador de proposta inválido.' };
    }

    const proposalPath = path.join(paths.lessonsQuarantineDir, `${id}.json`);
    if (!fs.existsSync(proposalPath)) {
        return { ok: false, status: 404, error: 'Proposta não encontrada na quarentena.' };
    }

    let stored = {};
    try {
        stored = JSON.parse(fs.readFileSync(proposalPath, 'utf8'));
    } catch (_) {}

    try {
        fs.unlinkSync(proposalPath);
    } catch (err) {
        return { ok: false, status: 500, error: err.message };
    }

    const reason = secretSanitizer.sanitizeSecrets(String(params.reason || 'Rejeitada na revisão humana'), {
        singleLine: true,
        maxLength: 300
    });

    auditLog.appendAuditEvent({
        action: 'lesson_rejected',
        actor: 'human',
        project: stored.project || undefined,
        reason,
        detail: `id=${id}; title=${stored.title || ''}`
    }, paths);

    return {
        ok: true,
        id,
        project: stored.project || ''
    };
}

/**
 * Lista sessões gravadas via MCP `log_dev_session` que ainda estão com `[status: unreviewed]`.
 */
function listUnreviewedIdeSessions(options = {}) {
    const paths = resolvePaths(options);
    const filterProject = options.project ? String(options.project).trim().toLowerCase() : '';
    if (!fs.existsSync(paths.projectsDir)) return [];

    let projects = [];
    try {
        projects = fs.readdirSync(paths.projectsDir);
    } catch (_) {
        return [];
    }

    const items = [];
    for (const projName of projects) {
        if (projName.startsWith('.') || projName.toLowerCase() === 'readme.md') continue;
        if (filterProject && projName.toLowerCase() !== filterProject) continue;

        const logPath = path.join(paths.projectsDir, projName, 'MEMORY', 'ide-sessions.md');
        if (!fs.existsSync(logPath)) continue;

        let raw = '';
        try {
            raw = fs.readFileSync(logPath, 'utf8');
        } catch (_) {
            continue;
        }
        if (!/\[status:\s*unreviewed\]/i.test(raw)) continue;

        const sections = raw.split(/(?=^##\s+)/m);
        sections.forEach((sec, idx) => {
            const headerMatch = /^##\s+([^\r\n]*?)\s*\[status:\s*unreviewed\]\s*$/im.exec(sec);
            if (!headerMatch) return;
            const headingLabel = headerMatch[1].trim();
            const body = sec.replace(/^##\s+[^\r\n]+\r?\n?/, '').trim();
            const sessionKey = crypto
                .createHash('sha1')
                .update(`${projName}:${idx}:${headingLabel}:${body.slice(0, 120)}`, 'utf8')
                .digest('hex')
                .slice(0, 12);
            items.push({
                sessionKey,
                project: projName,
                heading: headingLabel,
                excerpt: body.slice(0, 600)
            });
        });
    }

    return items;
}

function reviewIdeSession(params = {}, options = {}) {
    const paths = resolvePaths(options);
    const proj = resolveValidProject(params.project, paths);
    const sessionKey = String(params.sessionKey || '').trim();
    const decision = params.decision === 'reject' ? 'reject' : 'approve';

    if (!proj || !sessionKey) {
        return { ok: false, status: 400, error: 'Projeto e sessionKey são obrigatórios.' };
    }

    const logPath = path.resolve(proj.dir, 'MEMORY', 'ide-sessions.md');
    if (!logPath.startsWith(path.resolve(proj.dir) + path.sep) || !fs.existsSync(logPath)) {
        return { ok: false, status: 404, error: 'Arquivo ide-sessions.md não encontrado.' };
    }

    const raw = fs.readFileSync(logPath, 'utf8');
    const eol = raw.includes('\r\n') ? '\r\n' : '\n';
    const sections = raw.replace(/\r\n/g, '\n').split(/(?=^##\s+)/m);

    let matchedHeading = '';
    const updatedSections = [];

    sections.forEach((sec, idx) => {
        const headerMatch = /^##\s+([^\r\n]*?)\s*\[status:\s*unreviewed\]\s*$/im.exec(sec);
        if (!headerMatch) {
            updatedSections.push(sec);
            return;
        }
        const headingLabel = headerMatch[1].trim();
        const body = sec.replace(/^##\s+[^\r\n]+\r?\n?/, '').trim();
        const candidateKey = crypto
            .createHash('sha1')
            .update(`${proj.name}:${idx}:${headingLabel}:${body.slice(0, 120)}`, 'utf8')
            .digest('hex')
            .slice(0, 12);

        if (candidateKey !== sessionKey || matchedHeading) {
            updatedSections.push(sec);
            return;
        }

        matchedHeading = headingLabel;
        if (decision === 'approve') {
            updatedSections.push(sec.replace(/\s*\[status:\s*unreviewed\]/i, ''));
        }
        // Em 'reject', a seção não revisada é omitida
    });

    if (!matchedHeading) {
        return { ok: false, status: 404, error: 'Sessão pendente não encontrada ou já revisada.' };
    }

    const finalContent = updatedSections.join('').replace(/\n/g, eol);
    writeAtomic(logPath, finalContent);

    auditLog.appendAuditEvent({
        action: decision === 'approve' ? 'ide_session_approved' : 'ide_session_rejected',
        actor: 'human',
        project: proj.name,
        detail: `sessionKey=${sessionKey}; heading=${matchedHeading}`
    }, paths);

    return {
        ok: true,
        project: proj.name,
        sessionKey,
        decision
    };
}

function getQuarantineQueue(options = {}) {
    const lessons = listPendingLessons(options);
    const ideSessions = listUnreviewedIdeSessions(options);
    return {
        lessons,
        ideSessions,
        totalPending: lessons.length + ideSessions.length
    };
}

module.exports = {
    LIMITS,
    SUSPICIOUS_PATTERNS,
    scanSuspiciousMemoryContent,
    proposeLesson,
    listPendingLessons,
    approveLesson,
    rejectLesson,
    listUnreviewedIdeSessions,
    reviewIdeSession,
    getQuarantineQueue
};
