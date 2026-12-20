'use strict';
/**
 * AI SECOND BRAIN — Deterministic Secret & Credential Sanitizer
 *
 * Protege todos os canais de escrita de memória (MCP `log_dev_session`,
 * Session Capture e futura Quarentena de Lições) contra vazamento acidental
 * de chaves de API, tokens Bearer/JWT, credenciais em URLs de banco, chaves
 * privadas PEM e variáveis `.env`, sem falsos positivos em hashes Git (SHA-1/SHA-256).
 *
 * Zero dependências externas (100% Node.js nativo).
 */

const CONTROL_CHARS_RE = /[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g;

// Permite exemplos públicos (.env.example / .env.sample / .env.template), bloqueia segredos reais
const SAFE_ENV_EXAMPLE_RE = /(^|[\\/])\.env\.(example|sample|template|defaults?)$/i;
const SENSITIVE_FILE_RE = /(^|[\\/])\.env($|\.)|\.(pem|key|pfx|p12|kdbx|jks)$|(^|[\\/])id_(rsa|dsa|ecdsa|ed25519)(\.pub)?$|(^|[\\/])(secrets?|credentials?|service[-_]?account)[.\-_]/i;

const PLACEHOLDER_VALUE_RE = /^(?:your[_-]?.*|seu[_-]?.*|sua[_-]?.*|<[^>]+>|\$\{[^}]+\}|\[REDACTED[^\]]*\]|\*{3,}|xxx+|changeme|todo|none|null|undefined|true|false)$/i;

function isSensitiveFilePath(filePath) {
    const raw = String(filePath || '').trim();
    if (!raw) return false;
    if (SAFE_ENV_EXAMPLE_RE.test(raw)) return false;
    return SENSITIVE_FILE_RE.test(raw);
}

/**
 * Higieniza textos livres mascarando credenciais conhecidas e removendo caracteres de controle.
 * Preserva hashes de commit Git (7 a 64 hexadecimais), IDs de ADRs e código comum.
 */
function sanitizeSecrets(input, options = {}) {
    if (input == null) return '';
    const maxLength = Number.isFinite(options.maxLength) && options.maxLength > 0
        ? Math.floor(options.maxLength)
        : 0;
    const singleLine = Boolean(options.singleLine);

    let text = String(input).replace(CONTROL_CHARS_RE, '');
    let redactedCount = 0;
    const mark = (replacement) => {
        redactedCount++;
        return replacement;
    };

    // 1. Blocos PEM de chaves privadas
    text = text.replace(
        /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g,
        () => mark('[REDACTED_PRIVATE_KEY]')
    );

    // 2. Prefixos canônicos de chaves de provedores de IA, Cloud e Git
    text = text.replace(/\bgsk_[A-Za-z0-9]{20,}\b/g, () => mark('gsk_[REDACTED]'));
    text = text.replace(/\bsk-ant-[A-Za-z0-9_-]{16,}\b/g, () => mark('sk-ant-[REDACTED]'));
    text = text.replace(/\bsk-or-v1-[A-Za-z0-9]{20,}\b/g, () => mark('sk-or-v1-[REDACTED]'));
    text = text.replace(/\bsk-(?:proj-|svcacct-|live-|test-)?[A-Za-z0-9_-]{20,}\b/g, () => mark('sk-[REDACTED]'));
    text = text.replace(/\bAIza[0-9A-Za-z_-]{30,}\b/g, () => mark('AIza[REDACTED]'));
    text = text.replace(/\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b/g, () => mark('gh_[REDACTED]'));
    text = text.replace(/\bgithub_pat_[A-Za-z0-9_]{20,}\b/g, () => mark('github_pat_[REDACTED]'));
    text = text.replace(/\bglpat-[A-Za-z0-9_-]{16,}\b/g, () => mark('glpat-[REDACTED]'));
    text = text.replace(/\bxox[baprs]-[A-Za-z0-9-]{16,}\b/g, () => mark('xox-[REDACTED]'));
    text = text.replace(/\bAKIA[0-9A-Z]{16}\b/g, () => mark('AKIA[REDACTED]'));
    text = text.replace(/\b(?:rk|sk)_(?:live|test)_[A-Za-z0-9]{16,}\b/g, () => mark('stripe_[REDACTED]'));

    // 3. Tokens JWT completos (header.payload.signature em Base64URL)
    text = text.replace(
        /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g,
        () => mark('[REDACTED_JWT]')
    );

    // 4. Cabeçalhos Authorization Bearer / Basic
    text = text.replace(
        /\b(Bearer|Basic)\s+([A-Za-z0-9._~+/=-]{16,})/gi,
        (full, scheme, val) => {
            if (/^\[REDACTED/i.test(val)) return full;
            redactedCount++;
            return `${scheme} [REDACTED_TOKEN]`;
        }
    );

    // 5. Credenciais embutidas em Connection Strings / URLs de banco e mensageria
    text = text.replace(
        /\b(postgres(?:ql)?|mysql|mariadb|mongodb(?:\+srv)?|redis(?:s)?|amqp(?:s)?|mssql|http|https):\/\/([^:\s/@"'`]+):([^@\s"'`]+)@/gi,
        (_full, proto, user) => mark(`${proto}://${user}:[REDACTED]@`)
    );

    // 6. Atribuições estilo .env / JSON / YAML / CLI para nomes de chaves sensíveis
    text = text.replace(
        /\b([A-Za-z0-9_]*(?:API[_-]?KEY|SECRET[_-]?KEY|CLIENT[_-]?SECRET|ACCESS[_-]?TOKEN|AUTH[_-]?TOKEN|REFRESH[_-]?TOKEN|PRIVATE[_-]?KEY|PASSWORD|PASSWD|DB[_-]?PASS|GROQ_API_KEY|OPENAI_API_KEY|ANTHROPIC_API_KEY|GEMINI_API_KEY|OPENROUTER_API_KEY))\s*([:=])\s*("([^"\r\n]+)"|'([^'\r\n]+)'|([^\s,;'"`]{6,}))/gi,
        (full, keyName, sep, rawVal, dqVal, sqVal, bareVal) => {
            const inner = (dqVal !== undefined ? dqVal : (sqVal !== undefined ? sqVal : bareVal)) || '';
            if (!inner || PLACEHOLDER_VALUE_RE.test(inner.trim())) return full;
            redactedCount++;
            const space = sep === ':' ? ' ' : '';
            return `${keyName}${sep}${space}[REDACTED]`;
        }
    );

    if (singleLine) {
        text = text.replace(/\s+/g, ' ').trim();
    } else {
        text = text.replace(/\r\n/g, '\n').trim();
    }

    if (maxLength > 0 && text.length > maxLength) {
        text = text.slice(0, maxLength).trimEnd();
    }

    if (options.withMeta) {
        return { text, redactedCount };
    }
    return text;
}

function sanitizeFilePathList(files, maxItems = 30, maxPathLen = 200) {
    if (!Array.isArray(files)) return [];
    const out = [];
    const seen = new Set();

    for (const item of files) {
        if (out.length >= maxItems) break;
        const cleaned = String(item == null ? '' : item)
            .replace(CONTROL_CHARS_RE, '')
            .replace(/[`\r\n]/g, '')
            .trim()
            .slice(0, maxPathLen);
        if (!cleaned) continue;
        const safeVal = isSensitiveFilePath(cleaned) ? '[arquivo-sensivel-omitido]' : cleaned;
        if (seen.has(safeVal) && safeVal !== '[arquivo-sensivel-omitido]') continue;
        seen.add(safeVal);
        out.push(safeVal);
    }

    return out;
}

module.exports = {
    isSensitiveFilePath,
    sanitizeSecrets,
    sanitizeFilePathList
};
