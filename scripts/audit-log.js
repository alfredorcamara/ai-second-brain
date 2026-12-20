'use strict';
/**
 * AI SECOND BRAIN — Local Append-Only Governance & Security Audit Log (ADR-G015)
 *
 * Registra eventos de governança (dispensa de alertas com motivo, resolução automática,
 * alterações do kill switch e futuras aprovações/rejeições de quarentena) em
 * `.brain-telemetry/audit.jsonl` (100% local, append-only, higienizado contra segredos).
 *
 * Zero dependências externas.
 */

const fs = require('fs');
const path = require('path');
const secretSanitizer = require('./secret-sanitizer');

const DEFAULT_ROOT_DIR = path.resolve(__dirname, '..');

function resolveAuditPath(options = {}) {
    if (options.auditFile) return path.resolve(options.auditFile);
    const telemetryDir = options.telemetryDir
        ? path.resolve(options.telemetryDir)
        : path.join(options.rootDir ? path.resolve(options.rootDir) : DEFAULT_ROOT_DIR, '.brain-telemetry');
    return path.join(telemetryDir, 'audit.jsonl');
}

function appendAuditEvent(event = {}, options = {}) {
    const auditPath = resolveAuditPath(options);
    const dir = path.dirname(auditPath);

    const safeReason = event.reason
        ? secretSanitizer.sanitizeSecrets(String(event.reason), { singleLine: true, maxLength: 400 })
        : undefined;
    const safeDetail = event.detail
        ? secretSanitizer.sanitizeSecrets(String(event.detail), { singleLine: true, maxLength: 500 })
        : undefined;

    const record = {
        ts: event.ts || new Date().toISOString(),
        action: String(event.action || 'unknown').slice(0, 80),
        actor: String(event.actor || 'human').slice(0, 40),
        project: event.project ? String(event.project).slice(0, 120) : undefined,
        ruleId: event.ruleId ? String(event.ruleId).slice(0, 80) : undefined,
        alertId: event.alertId ? String(event.alertId).slice(0, 180) : undefined,
        severity: event.severity ? String(event.severity).slice(0, 24) : undefined,
        reason: safeReason,
        detail: safeDetail
    };

    Object.keys(record).forEach((k) => {
        if (record[k] === undefined) delete record[k];
    });

    try {
        fs.mkdirSync(dir, { recursive: true });
        fs.appendFileSync(auditPath, JSON.stringify(record) + '\n', 'utf8');
        return { ok: true, record };
    } catch (err) {
        return { ok: false, error: err.message };
    }
}

function readAuditEvents(options = {}) {
    const auditPath = resolveAuditPath(options);
    const limit = Math.min(500, Math.max(1, Number(options.limit) || 100));
    if (!fs.existsSync(auditPath)) return [];
    try {
        const lines = fs.readFileSync(auditPath, 'utf8')
            .split(/\r?\n/)
            .filter(Boolean);
        const tail = lines.slice(-limit);
        const parsed = [];
        for (const line of tail) {
            try {
                parsed.push(JSON.parse(line));
            } catch (_) {}
        }
        return parsed;
    } catch (_) {
        return [];
    }
}

module.exports = {
    resolveAuditPath,
    appendAuditEvent,
    readAuditEvents
};
