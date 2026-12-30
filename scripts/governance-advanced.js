'use strict';
/**
 * AI SECOND BRAIN — Phase 4 Advanced Deterministic Governance Detectors (ADR-G015 · Fase 4)
 *
 * Três pilares 100% determinísticos (0ms de rede, zero tokens, zero dependências npm):
 * 1. `ADR_STACK_DRIFT`: lê metadados opcionais (`stack_allow` / `stack_forbid`) das ADRs ativas em
 *    `DECISIONS/*.md` (auto-preenchidos pelo Grill Studio em novos projetos) e cruza com os manifestos
 *    reais de dependências (`package.json`, `requirements.txt`, `pyproject.toml`, `*.csproj`, `go.mod`).
 * 2. `CROSS_PROJECT_LESSON`: cruza dependências reais instaladas no projeto B com lições APROVADAS em
 *    `LESSONS_LEARNED.md` de projetos irmãos que compartilham a mesma biblioteca/tecnologia.
 * 3. `MEMORY_HYGIENE_AGING`: detecta lições duplicadas ou acúmulo extenso (>180 dias) em
 *    `LESSONS_LEARNED.md`, sugerindo consolidação manual (jamais apaga nada automaticamente).
 *
 * Regra de Ouro: `PROJECT.md` (e `## Links & Governança`) é 100% somente leitura.
 */

const fs = require('fs');
const path = require('path');
const { shouldIgnoreDirectory } = require('./fs-ignore');

// Famílias tecnológicas canônicas -> nomes de pacotes reais em npm, PyPI, NuGet e Go
const TECH_FAMILY_PACKAGES = Object.freeze({
    postgresql: ['pg', 'postgres', 'postgresql', 'npgsql', 'npgsql.entityframeworkcore.postgresql', 'psycopg', 'psycopg2', 'psycopg2-binary', 'asyncpg', 'pgx'],
    mysql: ['mysql', 'mysql2', 'mysql.data', 'pomelo.entityframeworkcore.mysql', 'mysqlconnector', 'pymysql', 'mysqlclient', 'aiomysql'],
    mongodb: ['mongodb', 'mongoose', 'mongodb.driver', 'pymongo', 'motor', 'mongo-driver'],
    sqlserver: ['mssql', 'tedious', 'sqlserver', 'microsoft.entityframeworkcore.sqlserver', 'microsoft.data.sqlclient', 'system.data.sqlclient', 'pyodbc', 'pymssql'],
    sqlite: ['sqlite', 'sqlite3', 'better-sqlite3', 'microsoft.entityframeworkcore.sqlite', 'aiosqlite'],
    redis: ['redis', 'ioredis', '@redis/client', 'stackexchange.redis', 'aioredis'],
    prisma: ['prisma', '@prisma/client'],
    typeorm: ['typeorm'],
    sequelize: ['sequelize'],
    drizzle: ['drizzle-orm'],
    efcore: ['microsoft.entityframeworkcore', 'entityframework'],
    fastify: ['fastify'],
    express: ['express'],
    nestjs: ['@nestjs/core', 'nestjs'],
    nextjs: ['next', 'nextjs'],
    react: ['react', 'react-dom'],
    vue: ['vue'],
    angular: ['@angular/core', 'angular'],
    bullmq: ['bullmq', 'bull'],
    rabbitmq: ['amqplib', 'amqp-connection-manager', 'rabbitmq.client', 'pika', 'rabbitmq'],
    kafka: ['kafkajs', 'confluent.kafka', 'kafka-python', 'aiokafka', 'kafka'],
    graphql: ['graphql', '@apollo/server', 'apollo-server'],
    stripe: ['stripe', 'stripe.net'],
    jwt: ['jsonwebtoken', 'jose', '@fastify/jwt', 'pyjwt', 'microsoft.aspnetcore.authentication.jwtbearer', 'system.identitymodel.tokens.jwt']
});

// Aliases textuais amigáveis para prosa livre (ex: "SQL Server" -> sqlserver, "Postgres" -> postgresql)
// Nota: tokens curtos/ambíguos em inglês ("pg", "react" minúsculo como verbo, "express" minúsculo como verbo)
// exigem forma inequívoca em prosa, enquanto `PACKAGE_TO_FAMILY` trata 100% dos nomes exatos em package.json/listas.
const TECH_TEXT_ALIASES = Object.freeze([
    { family: 'postgresql', re: /\b(?:postgres(?:ql)?|npgsql|node-postgres)\b/i },
    { family: 'mysql', re: /\b(?:mysql2?|mariadb|pomelo)\b/i },
    { family: 'mongodb', re: /\b(?:mongo(?:db)?|mongoose)\b/i },
    { family: 'sqlserver', re: /\b(?:sql\s*server|mssql|sqlclient)\b/i },
    { family: 'sqlite', re: /\b(?:sqlite3?|better-sqlite3)\b/i },
    { family: 'redis', re: /\b(?:redis|ioredis)\b/i },
    { family: 'prisma', re: /\bprisma\b/i },
    { family: 'typeorm', re: /\btypeorm\b/i },
    { family: 'sequelize', re: /\bsequelize\b/i },
    { family: 'drizzle', re: /\bdrizzle(?:-orm)?\b/i },
    { family: 'efcore', re: /\b(?:entity\s*framework(?:\s*core)?|ef\s*core)\b/i },
    { family: 'fastify', re: /\bfastify\b/i },
    { family: 'express', re: /\b(?:Express(?:\.js|js)?|express(?:\.js|js))\b/ },
    { family: 'nestjs', re: /\bnest(?:\.js|js)?\b/i },
    { family: 'nextjs', re: /\bnext(?:\.js|js)\b/i },
    { family: 'react', re: /\b(?:React(?:\.js|js)?|react(?:\.js|js))\b/ },
    { family: 'vue', re: /\bvue(?:\.js|js)?\b/i },
    { family: 'angular', re: /\bangular\b/i },
    { family: 'bullmq', re: /\bbull(?:mq)?\b/i },
    { family: 'rabbitmq', re: /\b(?:rabbitmq|amqplib)\b/i },
    { family: 'kafka', re: /\bkafka(?:js)?\b/i },
    { family: 'graphql', re: /\b(?:graphql|apollo)\b/i },
    { family: 'stripe', re: /\bstripe\b/i },
    { family: 'jwt', re: /\b(?:jwt|jsonwebtoken|oauth2?)\b/i }
]);

// Mapa reverso pacote -> família canônica
const PACKAGE_TO_FAMILY = (() => {
    const map = new Map();
    for (const [family, pkgs] of Object.entries(TECH_FAMILY_PACKAGES)) {
        map.set(family, family);
        for (const p of pkgs) {
            map.set(p.toLowerCase(), family);
        }
    }
    return map;
})();

function normalizeTechToken(raw) {
    const clean = String(raw || '')
        .trim()
        .replace(/^['"`\s]+|['"`\s]+$/g, '')
        .toLowerCase();
    if (!clean) return '';
    for (const alias of TECH_TEXT_ALIASES) {
        if (alias.re.test(clean) && clean.replace(/[\s._-]+/g, '').length <= 24) {
            return alias.family;
        }
    }
    const compact = clean.replace(/\s+/g, '');
    return PACKAGE_TO_FAMILY.get(compact) || PACKAGE_TO_FAMILY.get(clean) || clean;
}

function parseTokenList(rawListStr) {
    if (!rawListStr) return [];
    const stripped = String(rawListStr)
        .replace(/^\[|\]$/g, '')
        .trim();
    if (!stripped) return [];
    const items = stripped
        .split(/[,;|]+/)
        .map(normalizeTechToken)
        .filter(t => t && t !== 'none' && t !== 'nenhum' && t !== 'nenhuma' && t !== 'n/a');
    return Array.from(new Set(items));
}

function isAdrInactive(adrContent) {
    const text = String(adrContent || '').replace(/\r\n/g, '\n');
    // Checa `- **Status**: Rejeitada` ou `## Status\nSubstituída`
    const inlineStatus = /(?:^|\n)\s*[-*]?\s*\*{0,2}Status\*{0,2}\s*:\s*([^\n]+)/i.exec(text);
    const sectionStatus = /(?:^|\n)##\s+Status\s*\n+([^\n#]+)/i.exec(text);
    const statusVal = ((inlineStatus && inlineStatus[1]) || (sectionStatus && sectionStatus[1]) || '').trim();
    return /\b(?:rejeitad[ao]|substitu[ií]d[ao]|obsolet[ao]|depreciad[ao]|revogad[ao]|rejected|superseded|deprecated|obsolete|draft|rascunho)\b/i.test(statusVal);
}

/**
 * Extrai metadados opcionais `stack_allow` e `stack_forbid` de um arquivo ADR Markdown.
 * Se a ADR não possuir metadados ou estiver inativa/substituída, retorna listas vazias (zero falsos positivos).
 */
function parseAdrStackRules(adrContent) {
    if (!adrContent || isAdrInactive(adrContent)) {
        return { allow: [], forbid: [] };
    }

    const text = String(adrContent).replace(/\r\n/g, '\n');
    const allowSet = new Set();
    const forbidSet = new Set();

    // 1. Comentário estruturado HTML: <!-- brain-governance: stack_allow=[a,b] stack_forbid=[c,d] -->
    const commentMatches = text.match(/<!--\s*brain-governance:[\s\S]*?-->/gi) || [];
    for (const block of commentMatches) {
        const allowM = /stack_allow\s*=\s*(\[[^\]]*\]|[^\s>-]+)/i.exec(block);
        const forbidM = /(?:stack_forbid|proibe)\s*=\s*(\[[^\]]*\]|[^\s>-]+)/i.exec(block);
        if (allowM) parseTokenList(allowM[1]).forEach(t => allowSet.add(t));
        if (forbidM) parseTokenList(forbidM[1]).forEach(t => forbidSet.add(t));
    }

    // 2. Linhas YAML / Markdown bullets: `stack_allow: [...]`, `- **stack_forbid**: mysql, mongodb`, `- **Stack Proibida**: ...`
    const lines = text.replace(/```[\s\S]*?```/g, '').split('\n');
    for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line || line.startsWith('<!--')) continue;

        const allowLine = /^(?:[-*]\s+)?(?:\*{1,2})?(?:stack_allow|stack\s+permitida(?:\s*\(`?stack_allow`?\))?)(?:\*{1,2})?\s*:\s*(.+)$/i.exec(line);
        if (allowLine) {
            parseTokenList(allowLine[1]).forEach(t => allowSet.add(t));
            continue;
        }

        const forbidLine = /^(?:[-*]\s+)?(?:\*{1,2})?(?:stack_forbid|stack_proibida|pro[ií]be|stack\s+proibida(?:\s*\(`?stack_forbid`?\))?)(?:\*{1,2})?\s*:\s*(.+)$/i.exec(line);
        if (forbidLine) {
            parseTokenList(forbidLine[1]).forEach(t => forbidSet.add(t));
        }
    }

    // Segurança: se um mesmo item aparecer em allow e forbid por erro humano, allow prevalece para evitar falso alarme
    for (const a of allowSet) {
        forbidSet.delete(a);
    }

    return {
        allow: Array.from(allowSet),
        forbid: Array.from(forbidSet)
    };
}

/**
 * Infere metadados opcionais `stack_allow` e `stack_forbid` de forma 100% determinística (Zero Fabricação)
 * para preencher automaticamente o `DECISIONS/ADR-0001-stack-inicial.md` gerado no Grill Studio.
 * - `stack_allow`: tecnologias explicitamente declaradas na stack/respostas.
 * - `stack_forbid`: APENAS tecnologias explicitamente marcadas como rejeitadas/descartadas/proibidas.
 */
function inferAdrStackMetadata(stackText = '', answersText = '', adrContent = '') {
    const allowSet = new Set();
    const forbidSet = new Set();

    const extractFamilies = (fragment) => {
        const found = [];
        for (const alias of TECH_TEXT_ALIASES) {
            if (alias.re.test(fragment)) found.push(alias.family);
        }
        return found;
    };

    // 1. Tudo explicitamente declarado no campo Stack Principal é permitido
    extractFamilies(stackText).forEach(f => allowSet.add(f));

    const rejectionVerbRe = /\b(?:rejeitad[oa]s?|descartad[oa]s?|proibid[oa]s?|vetad[oa]s?|evitar|evitad[oa]s?|descartamos|rejeitamos|proibimos|n[aã]o\s+usar|n[aã]o\s+utilizar|rejected|discarded|forbidden|avoid|do\s+not\s+use)\b/i;
    const insteadOfRe = /\b(?:em\s+vez\s+de|ao\s+inv[eé]s\s+de|instead\s+of|rather\s+than)\b/i;
    const clauseSplitRe = /[;.]|,\s+|\s+(?=(?:mas|por[eé]m|contudo|enquanto|but|while|whereas)\b)|\s+e\s+(?=(?:descart|rejeit|proib|evit|n[aã]o\s+us))|\s+and\s+(?=(?:reject|discard|forbid|avoid|do\s+not\s+use))/i;

    // 2. Analisa respostas da sabatina e ADR por sub-cláusula para lidar com frases mistas
    //    (ex.: "Escolhemos PostgreSQL e descartamos MySQL" ou "Adotado Fastify em vez de Express")
    const analyzeLines = (corpus, addPositiveWithoutVerb) => {
        for (const rawLine of String(corpus || '').split(/\r?\n/)) {
            const line = rawLine.trim();
            if (!line) continue;

            if (insteadOfRe.test(line)) {
                const [chosenSide, rejectedSide] = line.split(insteadOfRe);
                extractFamilies(chosenSide).forEach(f => allowSet.add(f));
                if (rejectedSide) {
                    extractFamilies(rejectedSide).forEach(f => {
                        if (!allowSet.has(f)) forbidSet.add(f);
                    });
                }
                continue;
            }

            const clauses = line.split(clauseSplitRe);
            for (const clause of clauses) {
                if (!clause || !clause.trim()) continue;
                if (rejectionVerbRe.test(clause)) {
                    extractFamilies(clause).forEach(f => {
                        if (!allowSet.has(f)) forbidSet.add(f);
                    });
                } else if (addPositiveWithoutVerb) {
                    extractFamilies(clause).forEach(f => {
                        if (!forbidSet.has(f)) allowSet.add(f);
                    });
                }
            }
        }
    };

    analyzeLines(answersText, true);
    analyzeLines(adrContent, false);

    for (const a of allowSet) {
        forbidSet.delete(a);
    }

    return {
        allow: Array.from(allowSet),
        forbid: Array.from(forbidSet)
    };
}

function enrichAdrWithStackMetadata(adrMarkdown, stackText = '', answersText = '') {
    const raw = String(adrMarkdown || '').trim();
    if (!raw) return raw;
    // Se já possui metadados explícitos, preserva intacto
    if (/stack_allow|stack_forbid|brain-governance:/i.test(raw)) {
        return raw + '\n';
    }

    const inferred = inferAdrStackMetadata(stackText, answersText, raw);
    if (inferred.allow.length === 0 && inferred.forbid.length === 0) {
        return raw + '\n';
    }

    const metaLines = [
        '',
        '## Metadados de Governança Automática (Opcional · ADR-G015)',
        inferred.allow.length > 0 ? `- **stack_allow**: ${inferred.allow.join(', ')}` : '- **stack_allow**: none',
        inferred.forbid.length > 0 ? `- **stack_forbid**: ${inferred.forbid.join(', ')}` : '- **stack_forbid**: none',
        ''
    ];
    return raw + '\n' + metaLines.join('\n');
}

/**
 * Coleta as dependências reais declaradas nos manifestos de um projeto (`package.json`,
 * `requirements.txt`, `pyproject.toml`, `*.csproj`, `go.mod`).
 */
function scanProjectInstalledDependencies(projectDir) {
    const detected = []; // { pkg, family, manifest }
    let realDir = projectDir;
    try {
        realDir = fs.realpathSync(projectDir);
    } catch (_) {}

    const addDep = (pkgName, manifestRel) => {
        const cleanPkg = String(pkgName || '').trim().toLowerCase();
        if (!cleanPkg) return;
        const family = PACKAGE_TO_FAMILY.get(cleanPkg) || cleanPkg;
        detected.push({ pkg: cleanPkg, family, manifest: manifestRel });
    };

    // 1. package.json
    const pkgJsonPath = path.join(realDir, 'package.json');
    if (fs.existsSync(pkgJsonPath)) {
        try {
            const pkg = JSON.parse(fs.readFileSync(pkgJsonPath, 'utf8'));
            for (const sec of ['dependencies', 'devDependencies', 'peerDependencies']) {
                if (pkg && pkg[sec] && typeof pkg[sec] === 'object') {
                    for (const depName of Object.keys(pkg[sec])) {
                        addDep(depName, 'package.json');
                    }
                }
            }
        } catch (_) {}
    }

    // 2. requirements.txt
    const reqTxtPath = path.join(realDir, 'requirements.txt');
    if (fs.existsSync(reqTxtPath)) {
        try {
            const lines = fs.readFileSync(reqTxtPath, 'utf8').split(/\r?\n/);
            for (const line of lines) {
                const clean = line.split('#')[0].trim();
                if (!clean || clean.startsWith('-')) continue;
                const m = /^([A-Za-z0-9_.-]+)/.exec(clean);
                if (m) addDep(m[1], 'requirements.txt');
            }
        } catch (_) {}
    }

    // 3. pyproject.toml
    const pyProjPath = path.join(realDir, 'pyproject.toml');
    if (fs.existsSync(pyProjPath)) {
        try {
            const raw = fs.readFileSync(pyProjPath, 'utf8');
            const quotedDeps = raw.match(/"([A-Za-z0-9_.-]+)\s*(?:[><=~!][^"]*)?"/g) || [];
            for (const q of quotedDeps) {
                const m = /^"([A-Za-z0-9_.-]+)/.exec(q);
                if (m && PACKAGE_TO_FAMILY.has(m[1].toLowerCase())) {
                    addDep(m[1], 'pyproject.toml');
                }
            }
        } catch (_) {}
    }

    // 4. *.csproj (.NET Core / .NET 5+) & packages.config (.NET Framework clássico) — raiz e até 1 nível de subpasta
    const scanDotNetInDir = (dir, relPrefix = '') => {
        let entries = [];
        try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch (_) { return; }
        for (const e of entries) {
            if (!e.isFile()) continue;
            const lowName = e.name.toLowerCase();
            if (lowName.endsWith('.csproj') || lowName.endsWith('.fsproj') || lowName.endsWith('.vbproj')) {
                try {
                    const xml = fs.readFileSync(path.join(dir, e.name), 'utf8');
                    const re = /<PackageReference\s+[^>]*Include=["']([^"']+)["']/gi;
                    let m;
                    while ((m = re.exec(xml)) !== null) {
                        addDep(m[1], relPrefix + e.name);
                    }
                } catch (_) {}
            } else if (lowName === 'packages.config') {
                try {
                    const xml = fs.readFileSync(path.join(dir, e.name), 'utf8');
                    const re = /<package\s+[^>]*\bid=["']([^"']+)["']/gi;
                    let m;
                    while ((m = re.exec(xml)) !== null) {
                        addDep(m[1], relPrefix + e.name);
                    }
                } catch (_) {}
            }
        }
    };
    scanDotNetInDir(realDir, '');
    try {
        const topEntries = fs.readdirSync(realDir, { withFileTypes: true });
        for (const e of topEntries) {
            if (!e.isDirectory() || e.name.startsWith('.')) continue;
            const subDir = path.join(realDir, e.name);
            if (shouldIgnoreDirectory(subDir, { projectRoot: realDir, ignoreBackups: true })) continue;
            scanDotNetInDir(subDir, `${e.name}/`);
        }
    } catch (_) {}

    // 5. go.mod
    const goModPath = path.join(realDir, 'go.mod');
    if (fs.existsSync(goModPath)) {
        try {
            const lines = fs.readFileSync(goModPath, 'utf8').split(/\r?\n/);
            for (const line of lines) {
                const clean = line.trim();
                for (const [pkgKey] of PACKAGE_TO_FAMILY.entries()) {
                    if (pkgKey.length >= 3 && clean.toLowerCase().includes(`/${pkgKey}`)) {
                        addDep(pkgKey, 'go.mod');
                    }
                }
            }
        } catch (_) {}
    }

    return detected;
}

/**
 * 1. Detector ADR_STACK_DRIFT: alerta crítico quando um manifesto do projeto instala pacote proibido por ADR ativa.
 */
function detectAdrStackDrift(projectName, projectDir, installedDeps = null) {
    const decisionsDir = path.join(projectDir, 'DECISIONS');
    if (!fs.existsSync(decisionsDir)) return [];

    const deps = installedDeps || scanProjectInstalledDependencies(projectDir);
    if (deps.length === 0) return [];

    let adrFiles = [];
    try {
        adrFiles = fs.readdirSync(decisionsDir).filter(f => f.toLowerCase().endsWith('.md')).sort();
    } catch (_) {
        return [];
    }

    const alerts = [];
    for (const adrFile of adrFiles) {
        let content = '';
        try {
            content = fs.readFileSync(path.join(decisionsDir, adrFile), 'utf8');
        } catch (_) {
            continue;
        }

        const rules = parseAdrStackRules(content);
        if (rules.forbid.length === 0) continue;

        for (const forbidden of rules.forbid) {
            const match = deps.find(d => d.family === forbidden || d.pkg === forbidden);
            if (!match) continue;

            const adrShort = adrFile.replace(/\.md$/i, '');
            alerts.push({
                alertId: `${projectName}:ADR_STACK_DRIFT:critical:${adrShort}:${forbidden}`,
                ruleKey: `${projectName}:ADR_STACK_DRIFT:${adrShort}:${forbidden}`,
                project: projectName,
                ruleId: 'ADR_STACK_DRIFT',
                severity: 'critical',
                metrics: {
                    adrFile,
                    forbiddenTech: forbidden,
                    detectedPackage: match.pkg,
                    manifestFile: match.manifest
                },
                title: {
                    pt: `Desvio de Decisão Arquitetural: pacote "${match.pkg}" viola ${adrShort}`,
                    en: `Architectural Decision Drift: package "${match.pkg}" violates ${adrShort}`
                },
                summary: {
                    pt: `Encontrado "${match.pkg}" em ${match.manifest}, mas ${adrFile} proíbe "${forbidden}" (stack_forbid). Remova a dependência ou registre uma nova ADR substituindo a decisão.`,
                    en: `Found "${match.pkg}" in ${match.manifest}, while ${adrFile} forbids "${forbidden}" (stack_forbid). Remove the dependency or record a superseding ADR.`
                },
                agentAction: `Warn the user that installed dependency "${match.pkg}" (${match.manifest}) conflicts with stack_forbid="${forbidden}" in ${adrFile}. Do not build further on "${match.pkg}" without user confirmation or a new ADR.`,
                ctaAction: 'open_adr',
                targetPath: `projects/${projectName}/DECISIONS/${adrFile}`
            });
        }
    }

    return alerts;
}

function parseProjectLessons(projectDir) {
    const lessonsPath = path.join(projectDir, 'LESSONS_LEARNED.md');
    if (!fs.existsSync(lessonsPath)) return [];

    let raw = '';
    try {
        raw = fs.readFileSync(lessonsPath, 'utf8');
    } catch (_) {
        return [];
    }

    // Remove comentários HTML de template
    const cleaned = raw.replace(/<!--[\s\S]*?-->/g, '').replace(/\r\n/g, '\n');
    const sections = cleaned.split(/(?=^#{2,3}\s+)/m);
    const lessons = [];

    for (const sec of sections) {
        const hm = /^#{2,3}\s+([^\n]+)$/.exec(sec.split('\n')[0] || '');
        if (!hm) continue;
        const rawHeading = hm[1].trim();
        if (/^(?:Hist[oó]rico de Li[cç][oõ]es|Lessons Learned History|Conte[uú]do|Inicial)$/i.test(rawHeading)) {
            continue;
        }

        const dateMatch = /^(\d{4}-\d{2}-\d{2})\s*[—–-]\s*(.+)$/.exec(rawHeading);
        const dateIso = dateMatch ? dateMatch[1] : null;
        const cleanTitle = (dateMatch ? dateMatch[2] : rawHeading).trim();
        const body = sec.slice((sec.split('\n')[0] || '').length).trim();
        if (!cleanTitle) continue;

        const detectedFamilies = new Set();
        const combined = `${cleanTitle}\n${body}`;
        for (const alias of TECH_TEXT_ALIASES) {
            if (alias.re.test(combined)) {
                detectedFamilies.add(alias.family);
            }
        }

        lessons.push({
            rawHeading,
            dateIso,
            title: cleanTitle,
            families: Array.from(detectedFamilies)
        });
    }

    return lessons;
}

function normalizeHeadingTokens(title) {
    return String(title || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .split(/[^a-z0-9]+/)
        .filter(w => w.length >= 3);
}

function jaccardSimilarity(tokensA, tokensB) {
    if (!tokensA.length || !tokensB.length) return 0;
    const setA = new Set(tokensA);
    const setB = new Set(tokensB);
    let inter = 0;
    for (const t of setA) {
        if (setB.has(t)) inter++;
    }
    const union = setA.size + setB.size - inter;
    return union > 0 ? inter / union : 0;
}

/**
 * 2. Detector CROSS_PROJECT_LESSON: sugere lições aprovadas de outros projetos que usam a mesma dependência real.
 */
function detectCrossProjectLessons(projectName, projectDir, allProjectsList, projectsDir, installedDeps = null) {
    const deps = installedDeps || scanProjectInstalledDependencies(projectDir);
    if (deps.length === 0) return [];

    const activeFamilies = new Set(
        deps.map(d => d.family).filter(f => Object.prototype.hasOwnProperty.call(TECH_FAMILY_PACKAGES, f))
    );
    if (activeFamilies.size === 0) return [];

    const localLessons = parseProjectLessons(projectDir);
    const localTokenSets = localLessons.map(l => normalizeHeadingTokens(l.title));

    const matches = [];
    for (const siblingName of allProjectsList) {
        if (siblingName === projectName) continue;
        const siblingDir = path.join(projectsDir, siblingName);
        const siblingLessons = parseProjectLessons(siblingDir);

        for (const les of siblingLessons) {
            const shared = les.families.filter(f => activeFamilies.has(f));
            if (shared.length === 0) continue;

            const candTokens = normalizeHeadingTokens(les.title);
            const alreadyPresent = localTokenSets.some(loc => jaccardSimilarity(loc, candTokens) >= 0.6);
            if (alreadyPresent) continue;

            matches.push({
                sourceProject: siblingName,
                sharedTech: shared[0],
                lessonTitle: les.title.slice(0, 110)
            });
        }
    }

    if (matches.length === 0) return [];

    // Agrupa em no máximo 1 alerta cirúrgico por projeto para evitar ruído
    const top = matches[0];
    const extraCount = matches.length - 1;

    return [{
        alertId: `${projectName}:CROSS_PROJECT_LESSON:warning:${top.sourceProject}:${top.sharedTech}`,
        ruleKey: `${projectName}:CROSS_PROJECT_LESSON`,
        project: projectName,
        ruleId: 'CROSS_PROJECT_LESSON',
        severity: 'warning',
        metrics: {
            sourceProject: top.sourceProject,
            sharedTech: top.sharedTech,
            matchingLessonsCount: matches.length
        },
        title: {
            pt: `Lição aprendida sobre "${top.sharedTech}" em ${top.sourceProject} aplica-se a este projeto`,
            en: `Lesson learned on "${top.sharedTech}" from ${top.sourceProject} applies to this project`
        },
        summary: {
            pt: `Este projeto usa "${top.sharedTech}" e ${top.sourceProject} possui ${matches.length} lição(ões) aprovada(s) (ex.: "${top.lessonTitle}"${extraCount > 0 ? ` +${extraCount}` : ''}).`,
            en: `This project uses "${top.sharedTech}" and ${top.sourceProject} has ${matches.length} approved lesson(s) (e.g. "${top.lessonTitle}"${extraCount > 0 ? ` +${extraCount}` : ''}).`
        },
        agentAction: `Note that sibling project "${top.sourceProject}" has ${matches.length} approved lesson(s) for shared dependency "${top.sharedTech}". Consider checking search_brain(query="${top.sharedTech}") before modifying "${top.sharedTech}" integration.`,
        ctaAction: 'open_doc',
        targetPath: `projects/${top.sourceProject}/LESSONS_LEARNED.md`
    }];
}

/**
 * 3. Detector MEMORY_HYGIENE_AGING: detecta lições duplicadas ou acúmulo extenso (>180 dias) em LESSONS_LEARNED.md.
 */
function detectMemoryHygieneAndAging(projectName, projectDir, options = {}) {
    const lessons = parseProjectLessons(projectDir);
    if (lessons.length < 2) return [];

    const nowMs = Number.isFinite(options.nowMs) ? options.nowMs : Date.now();
    const agingDaysThreshold = Number(options.agingDaysThreshold) || 180;
    const minTotalForAging = Number(options.minTotalForAging) || 10;
    const minAgedCount = Number(options.minAgedCount) || 5;

    // 1. Verifica pares de lições quase-duplicadas (Jaccard >= 0.72)
    const tokenSets = lessons.map(l => normalizeHeadingTokens(l.title));
    let duplicatePairsCount = 0;
    for (let i = 0; i < tokenSets.length; i++) {
        for (let j = i + 1; j < tokenSets.length; j++) {
            if (jaccardSimilarity(tokenSets[i], tokenSets[j]) >= 0.72) {
                duplicatePairsCount++;
            }
        }
    }

    // 2. Verifica acúmulo extenso de lições com mais de 180 dias
    let agedLessonsCount = 0;
    for (const l of lessons) {
        if (!l.dateIso) continue;
        const parsedMs = Date.parse(`${l.dateIso}T00:00:00Z`);
        if (Number.isFinite(parsedMs) && (nowMs - parsedMs) >= agingDaysThreshold * 86400 * 1000) {
            agedLessonsCount++;
        }
    }

    const triggersAging = lessons.length >= minTotalForAging && agedLessonsCount >= minAgedCount;
    if (duplicatePairsCount === 0 && !triggersAging) {
        return [];
    }

    return [{
        alertId: `${projectName}:MEMORY_HYGIENE_AGING:warning:d${duplicatePairsCount}:a${agedLessonsCount}`,
        ruleKey: `${projectName}:MEMORY_HYGIENE_AGING`,
        project: projectName,
        ruleId: 'MEMORY_HYGIENE_AGING',
        severity: 'warning',
        metrics: {
            totalLessons: lessons.length,
            duplicatePairsCount,
            agedLessonsCount,
            agingDaysThreshold
        },
        title: {
            pt: duplicatePairsCount > 0
                ? `Higiene de Memória: ${duplicatePairsCount} par(es) de lições semelhantes em LESSONS_LEARNED.md`
                : `Envelhecimento de Memória: ${agedLessonsCount} de ${lessons.length} lições têm mais de ${agingDaysThreshold} dias`,
            en: duplicatePairsCount > 0
                ? `Memory Hygiene: ${duplicatePairsCount} near-duplicate lesson pair(s) in LESSONS_LEARNED.md`
                : `Memory Aging: ${agedLessonsCount} of ${lessons.length} lessons are older than ${agingDaysThreshold} days`
        },
        summary: {
            pt: duplicatePairsCount > 0
                ? `Consolidar lições repetidas mantém o contexto cirúrgico enxuto e economiza tokens nas próximas sessões.`
                : `Revise LESSONS_LEARNED.md para consolidar ou arquivar regras antigas que já viraram código/testes automatizados.`,
            en: duplicatePairsCount > 0
                ? `Consolidating duplicate lessons keeps surgical context lean and saves tokens in future sessions.`
                : `Review LESSONS_LEARNED.md to consolidate or archive old lessons already enforced by code or tests.`
        },
        agentAction: `Mention once that LESSONS_LEARNED.md has ${duplicatePairsCount > 0 ? `${duplicatePairsCount} near-duplicate lesson pair(s)` : `${agedLessonsCount} lessons older than ${agingDaysThreshold} days`} that can be consolidated manually in the Cockpit.`,
        ctaAction: 'open_doc',
        targetPath: `projects/${projectName}/LESSONS_LEARNED.md`
    }];
}

module.exports = {
    TECH_FAMILY_PACKAGES,
    normalizeTechToken,
    parseAdrStackRules,
    inferAdrStackMetadata,
    enrichAdrWithStackMetadata,
    scanProjectInstalledDependencies,
    detectAdrStackDrift,
    detectCrossProjectLessons,
    detectMemoryHygieneAndAging
};
