'use strict';
/**
 * AI SECOND BRAIN — Universal Multi-Stack Dependency, Build & Cache Filter
 *
 * Fonte única da verdade (SSOT) para exclusão determinística de diretórios de
 * dependências de terceiros, ambientes virtuais, artefatos de compilação e caches
 * em qualquer linguagem, engine ou versão de framework (ex.: .NET Framework 4.x
 * `packages/` com `packages.config` vs. Monorepos JS/TS/Go/.NET moderno `packages/`,
 * Python `venv`/`.venv` vs. pasta autoral `env/`, Unity `Library/`, Elixir `deps/`, etc.).
 *
 * Princípios:
 * - 100% Determinístico (0 tokens, 0ms em caminhos comuns, zero dependências npm).
 * - NÃO utiliza `.gitignore` para esconder documentos do Second Brain (evitando
 *   ocultar `projects/*` da raiz ou notas locais privadas de IA do desenvolvedor).
 * - Suporta arquivo opcional explícito `.brainignore` na raiz de cada projeto,
 *   protegendo sempre os contratos canônicos e pontes oficiais do Second Brain.
 */

const fs = require('fs');
const path = require('path');

const CACHE_TTL_MS = 10000;
const dirDecisionCache = new Map();
const brainIgnoreCache = new Map();

// Diretórios internos / VCS / IDEs sempre ignorados em qualquer nível
const ALWAYS_IGNORED_DIRS = new Set([
    'node_modules',
    '.git',
    '.svn',
    '.hg',
    '.vs',
    '.vscode',
    '.idea',
    '.brain-telemetry',
    '.locales',
    '.archive',
    '.trash',
    'internals',
    '.internals',
    '_resharper.caches',
    '.m2'
]);

// Diretórios inequívocos de dependências, build, virtualenvs e cache multi-stack
// (aplicados fora das árvores exclusivamente documentais do AI Second Brain)
const DEPENDENCY_AND_BUILD_DIRS = new Set([
    // .NET (Framework 1.1-4.8, Core 1.0-3.1, .NET 5-10)
    'bin',
    'obj',
    '.nuget',
    'testresults',
    'benchmarkdotnet.artifacts',
    'paket-files',

    // JS / TS / Web / Node / Bun / Deno
    'bower_components',
    '.npm',
    '.pnpm-store',
    '.yarn',
    '.next',
    '.nuxt',
    '.svelte-kit',
    '.angular',
    '.astro',
    '.turbo',
    '.parcel-cache',
    '.cache',
    'dist',
    'build',
    'out',
    'coverage',
    '.nyc_output',
    'storybook-static',

    // Python
    'venv',
    '.venv',
    'virtualenv',
    '__pycache__',
    '__pypackages__',
    'site-packages',
    '.tox',
    '.nox',
    '.pytest_cache',
    '.mypy_cache',
    '.ruff_cache',
    '.eggs',
    'wheels',
    'pip-wheel-metadata',
    'htmlcov',

    // Java / Kotlin / Scala / Android / Rust
    'target',
    '.gradle',
    '.mvn',

    // PHP / Go / Ruby
    'vendor',
    '.bundle',
    '.cargo',

    // iOS / macOS / Swift
    'pods',
    'carthage',
    'deriveddata',
    '.swiftpm',
    '.build',

    // Dart / Flutter / Elixir
    '.dart_tool',
    '.pub-cache',
    '.pub',
    '_build',

    // C / C++ / CMake / Bazel / Zig / Haskell
    'cmakefiles',
    'vcpkg_installed',
    'buck-out',
    '.pants.d',
    'dist-newstyle',
    '.stack-work',
    'zig-cache',
    '.zig-cache',
    'zig-out',

    // Game Engines (Unity / Unreal / Godot)
    'packagecache',
    'deriveddatacache',
    '.godot',

    // Infra / DevOps
    '.terraform',
    '.terragrunt-cache',
    '.serverless',
    '.aws-sam'
]);

// Extensões de código compilado, binários, locks e código-fonte que nunca alteram o Vault Markdown
// (usadas pelo filtro O(1) do fs.watch para eliminar tempestades de eventos durante builds)
const WATCH_IGNORED_EXTENSIONS = new Set([
    '.dll', '.exe', '.pdb', '.nupkg', '.nuspec', '.cache', '.suo', '.user',
    '.class', '.jar', '.war', '.ear', '.pyc', '.pyo', '.pyd',
    '.o', '.obj', '.so', '.dylib', '.a', '.lib', '.ilk', '.exp',
    '.log', '.tmp', '.temp', '.swp', '.swo', '.lock',
    '.cs', '.fs', '.vb', '.ts', '.tsx', '.jsx', '.mjs', '.cjs',
    '.py', '.java', '.kt', '.kts', '.scala', '.go', '.rs', '.php', '.rb',
    '.cpp', '.cc', '.cxx', '.c', '.h', '.hpp', '.m', '.mm', '.swift', '.dart'
]);

const AUTHORED_MANIFEST_FILES = new Set([
    'package.json',
    'pyproject.toml',
    'setup.py',
    'cargo.toml',
    'go.mod',
    'pom.xml',
    'build.gradle',
    'build.gradle.kts',
    'composer.json',
    'gemfile',
    'mix.exs',
    'pubspec.yaml',
    'cmakelists.txt'
]);

const AUTHORED_PROJECT_EXT_RE = /\.(?:csproj|fsproj|vbproj|sln|slnx|vcxproj)$/i;

// Padrão de subpasta versionada do NuGet: ex. Microsoft.Identity.Client.4.76.0, RestSharp.112.1.0
const NUGET_VERSIONED_FOLDER_RE = /^[A-Za-z0-9_.-]+\.\d+\.\d+(?:\.\d+){0,2}(?:-[A-Za-z0-9_.-]+)?$/;
// Padrão de pasta de versão pura no layout hierárquico NuGet V3 (.NET Core / .NET 5+): packages/<id>/4.76.0/
const PURE_SEMVER_FOLDER_RE = /^\d+\.\d+(?:\.\d+){0,2}(?:-[A-Za-z0-9_.-]+)?$/;

const NUGET_BINARY_ARTIFACT_DIRS = new Set([
    'lib',
    'runtimes',
    'tools',
    'analyzers',
    'ref',
    'native',
    'content',
    'contentfiles',
    'build',
    'buildtransitive',
    'buildmultitargeting'
]);

const PROTECTED_GOVERNANCE_ROOT_FILES = new Set([
    'project.md',
    'current_state.md',
    'architecture.md',
    'lessons_learned.md',
    'glossary.md',
    'claude.md',
    'gemini.md',
    'agents.md',
    '.cursorrules',
    '.windsurfrules',
    '.clinerules'
]);

function normalizePath(p) {
    return String(p || '').replace(/\\/g, '/');
}

function clearIgnoreCache() {
    dirDecisionCache.clear();
    brainIgnoreCache.clear();
}

function safeReaddirNames(dirPath) {
    try {
        return fs.readdirSync(dirPath);
    } catch (_) {
        return [];
    }
}

/**
 * Verifica se o caminho está dentro de uma árvore puramente documental do AI Second Brain
 * (onde nomes como `RESEARCH/build` ou `DECISIONS/target` são tópicos de estudo e não pastas de compilação).
 */
function isInsideSecondBrainDocTree(dirPath, rootDir, projectRoot = null) {
    if (projectRoot) {
        const relProj = normalizePath(path.relative(projectRoot, dirPath));
        if (relProj && !relProj.startsWith('..')) {
            const firstSeg = (relProj.split('/')[0] || '').toUpperCase();
            if (['DECISIONS', 'MEMORY', 'RESEARCH', 'SPECS'].includes(firstSeg)) {
                return true;
            }
        }
    }
    if (!rootDir) return false;
    const rel = normalizePath(path.relative(rootDir, dirPath));
    if (!rel || rel.startsWith('..')) return false;
    const parts = rel.split('/');
    const top = (parts[0] || '').toLowerCase();

    if (['knowledge', 'decisions', 'memory', 'templates', '.agents', 'docs'].includes(top)) {
        return true;
    }

    if (top === 'projects' && parts.length >= 3) {
        const sub = (parts[2] || '').toUpperCase();
        if (['DECISIONS', 'MEMORY', 'RESEARCH', 'SPECS'].includes(sub)) {
            return true;
        }
    }
    return false;
}

/**
 * Verifica se um diretório possui manifesto ou estrutura clara de pacote/módulo de código-fonte autoral
 * (proteção absoluta para pacotes de Monorepos como `packages/web-ui`, `packages/core-sdk`, etc.).
 */
function isAuthoredModuleDir(dirPath, entriesOpt = null) {
    const entries = entriesOpt || safeReaddirNames(dirPath);
    if (entries.length === 0) return false;

    for (const entry of entries) {
        const low = entry.toLowerCase();
        if (AUTHORED_MANIFEST_FILES.has(low) || AUTHORED_PROJECT_EXT_RE.test(low)) {
            return true;
        }
        if (low === 'src' || low === 'project.md' || low === 'current_state.md') {
            try {
                const full = path.join(dirPath, entry);
                if (low === 'src' && fs.statSync(full).isDirectory()) return true;
                if (low !== 'src' && fs.statSync(full).isFile()) return true;
            } catch (_) {}
        }
    }
    return false;
}

/**
 * Verifica se uma subpasta individual tem assinatura determinística de pacote NuGet instalado/extraído
 * (funciona tanto com `.nupkg` presente quanto em repositórios legados TFS/SVN que comitaram `packages/` sem `.nupkg`).
 */
function isNuGetExtractedPackageDir(dirPath, dirName, insidePackagesFolder = false) {
    const entries = safeReaddirNames(dirPath);
    if (entries.length === 0) return false;

    // Trava 1 (Monorepo First): Nunca ignorar módulo com código-fonte ou manifesto autoral
    if (isAuthoredModuleDir(dirPath, entries)) {
        return false;
    }

    // Assinatura explícita de arquivo de pacote NuGet (.nupkg, .nuspec, .signature.p7s, .nupkg.metadata)
    const hasExplicitNuGetFile = entries.some((e) => {
        const low = e.toLowerCase();
        return (
            low.endsWith('.nupkg') ||
            low.endsWith('.nuspec') ||
            low === '.signature.p7s' ||
            low === '.nupkg.metadata'
        );
    });

    if (hasExplicitNuGetFile && (insidePackagesFolder || NUGET_VERSIONED_FOLDER_RE.test(dirName))) {
        return true;
    }

    // Pacotes NuGet comitados sem .nupkg dentro de `packages/<Id>.<Major>.<Minor>...`
    if (insidePackagesFolder && NUGET_VERSIONED_FOLDER_RE.test(dirName)) {
        const hasPackageArtifacts = entries.some((e) => {
            const low = e.toLowerCase();
            return (
                NUGET_BINARY_ARTIFACT_DIRS.has(low) ||
                low === 'package.md' ||
                low === 'third-party-notices.txt' ||
                low.endsWith('.dll')
            );
        });
        if (hasPackageArtifacts) {
            return true;
        }
    }

    // Layout hierárquico NuGet V3 (.NET Core / .NET 5+ com RestorePackagesPath/NUGET_PACKAGES local):
    // `packages/<package-id>/<semver>/` onde todas as subpastas diretas são versões SemVer contendo artefatos NuGet
    if (insidePackagesFolder) {
        let semverDirs = 0;
        let nonSemverDirs = 0;
        for (const entry of entries) {
            const subFull = path.join(dirPath, entry);
            let isSubDir = false;
            try {
                isSubDir = fs.statSync(subFull).isDirectory();
            } catch (_) {
                isSubDir = false;
            }
            if (!isSubDir) continue;
            if (!PURE_SEMVER_FOLDER_RE.test(entry)) {
                nonSemverDirs++;
                break;
            }
            const verEntries = safeReaddirNames(subFull);
            if (isAuthoredModuleDir(subFull, verEntries)) {
                nonSemverDirs++;
                break;
            }
            const isNuGetVer = verEntries.some((ve) => {
                const vLow = ve.toLowerCase();
                return (
                    vLow.endsWith('.nupkg') ||
                    vLow.endsWith('.nuspec') ||
                    vLow === '.nupkg.metadata' ||
                    vLow === '.signature.p7s' ||
                    NUGET_BINARY_ARTIFACT_DIRS.has(vLow)
                );
            });
            if (isNuGetVer) semverDirs++;
        }
        if (semverDirs > 0 && nonSemverDirs === 0) {
            return true;
        }
    }

    return false;
}

/**
 * Verifica se uma pasta chamada `packages` inteira é um repositório exclusivo de pacotes NuGet
 * (ex.: possui `repositories.config` do NuGet e nenhuma subpasta com código autoral).
 */
function isEntirePackagesDirNuGet(packagesDirPath) {
    const entries = safeReaddirNames(packagesDirPath);
    if (entries.length === 0) return false;

    const lowerSet = new Set(entries.map(e => e.toLowerCase()));
    if (!lowerSet.has('repositories.config')) {
        return false;
    }

    // Mesmo com repositories.config, garante que nenhuma subpasta é módulo autoral
    for (const entry of entries) {
        if (entry.toLowerCase() === 'repositories.config') continue;
        const subFull = path.join(packagesDirPath, entry);
        try {
            if (fs.statSync(subFull).isDirectory() && isAuthoredModuleDir(subFull)) {
                return false;
            }
        } catch (_) {}
    }
    return true;
}

/**
 * Verifica se uma pasta chamada `env` é um ambiente virtual Python real (e não `src/env` de config).
 */
function isPythonVirtualEnvDir(dirPath) {
    try {
        if (fs.existsSync(path.join(dirPath, 'pyvenv.cfg'))) return true;
        if (fs.existsSync(path.join(dirPath, 'Scripts', 'activate')) || fs.existsSync(path.join(dirPath, 'Scripts', 'python.exe'))) return true;
        if (fs.existsSync(path.join(dirPath, 'bin', 'activate')) && fs.existsSync(path.join(dirPath, 'lib'))) return true;
        if (fs.existsSync(path.join(dirPath, 'Lib', 'site-packages'))) return true;
    } catch (_) {}
    return false;
}

function isElixirDepsDir(dirPath) {
    const parentDir = path.dirname(dirPath);
    try {
        return fs.existsSync(path.join(parentDir, 'mix.exs')) || fs.existsSync(path.join(parentDir, 'rebar.config'));
    } catch (_) {
        return false;
    }
}

function isUnityGeneratedDir(dirPath) {
    const parentDir = path.dirname(dirPath);
    try {
        return (
            fs.existsSync(path.join(parentDir, 'Assets')) &&
            fs.existsSync(path.join(parentDir, 'ProjectSettings'))
        );
    } catch (_) {
        return false;
    }
}

function isUnrealGeneratedDir(dirPath) {
    const parentDir = path.dirname(dirPath);
    const siblings = safeReaddirNames(parentDir);
    return siblings.some(name => name.toLowerCase().endsWith('.uproject'));
}

// ============================================================================
// Suporte a `.brainignore` explícito por projeto (`projects/<nome>/.brainignore`)
// ============================================================================

function globToRegExp(pattern) {
    let expr = '';
    for (let i = 0; i < pattern.length; i++) {
        const ch = pattern[i];
        if (ch === '*') {
            if (pattern[i + 1] === '*') {
                expr += '.*';
                i++;
            } else {
                expr += '[^/]*';
            }
        } else if (ch === '?') {
            expr += '[^/]';
        } else if ('\\^$.|+()[]{}'.includes(ch)) {
            expr += '\\' + ch;
        } else {
            expr += ch;
        }
    }
    return new RegExp(`^${expr}$`, 'i');
}

function loadProjectBrainIgnoreRules(projectRoot) {
    const ignoreFile = path.join(projectRoot, '.brainignore');
    try {
        if (!fs.existsSync(ignoreFile)) return null;
        const stat = fs.statSync(ignoreFile);
        const cached = brainIgnoreCache.get(projectRoot);
        if (cached && cached.mtimeMs === stat.mtimeMs) {
            return cached.rules;
        }

        const lines = fs.readFileSync(ignoreFile, 'utf-8').split(/\r?\n/);
        const rules = [];
        for (const rawLine of lines) {
            const trimmed = rawLine.trim();
            if (!trimmed || trimmed.startsWith('#')) continue;

            let negate = false;
            let pat = trimmed;
            if (pat.startsWith('!')) {
                negate = true;
                pat = pat.slice(1).trim();
            }
            if (!pat) continue;

            const dirOnly = pat.endsWith('/');
            pat = normalizePath(pat).replace(/^\/+|\/+$/g, '');
            if (!pat) continue;

            const anchored = trimmed.replace(/^!/, '').trim().startsWith('/') || pat.includes('/');
            rules.push({
                negate,
                dirOnly,
                anchored,
                regex: globToRegExp(pat)
            });
        }

        brainIgnoreCache.set(projectRoot, { mtimeMs: stat.mtimeMs, rules });
        return rules;
    } catch (_) {
        return null;
    }
}

function resolveEnclosingProjectRoot(targetPath, rootDir) {
    if (!rootDir) return null;
    const rel = normalizePath(path.relative(rootDir, targetPath));
    if (!rel || rel.startsWith('..')) return null;
    const parts = rel.split('/');
    if (parts[0] === 'projects' && parts.length >= 2 && parts[1] && !parts[1].startsWith('.')) {
        return path.join(rootDir, 'projects', parts[1]);
    }
    return null;
}

function isProtectedGovernanceRelativePath(relToProj) {
    const clean = normalizePath(relToProj).replace(/^\/+|\/+$/g, '');
    const low = clean.toLowerCase();
    if (PROTECTED_GOVERNANCE_ROOT_FILES.has(low)) return true;
    if (low === '.github/copilot-instructions.md') return true;
    return false;
}

function isIgnoredByBrainIgnore(targetPath, isDir, rootDir, projectRootOpt = null) {
    const projectRoot = projectRootOpt || resolveEnclosingProjectRoot(targetPath, rootDir);
    if (!projectRoot) return false;

    const rules = loadProjectBrainIgnoreRules(projectRoot);
    if (!rules || rules.length === 0) return false;

    const relToProj = normalizePath(path.relative(projectRoot, targetPath));
    if (!relToProj || relToProj.startsWith('..')) return false;
    if (isProtectedGovernanceRelativePath(relToProj)) return false;

    const segments = relToProj.split('/');
    const baseName = segments[segments.length - 1];
    let ignored = false;

    for (const rule of rules) {
        if (rule.dirOnly && !isDir) {
            // Se um diretório ancestral bater na regra dirOnly, o arquivo também é ignorado
            const ancestorMatched = segments.slice(0, -1).some((seg, idx) => {
                const subRel = segments.slice(0, idx + 1).join('/');
                return rule.anchored ? rule.regex.test(subRel) : rule.regex.test(seg);
            });
            if (ancestorMatched) ignored = !rule.negate;
            continue;
        }

        const matched = rule.anchored
            ? (rule.regex.test(relToProj) || segments.some((_, idx) => rule.regex.test(segments.slice(0, idx + 1).join('/'))))
            : (rule.regex.test(baseName) || segments.some(seg => rule.regex.test(seg)));

        if (matched) {
            ignored = !rule.negate;
        }
    }

    return ignored;
}

/**
 * Avalia deterministicamente se um diretório deve ser ignorado durante varreduras
 * (`doctor.js`, `scan-vault.js`, `project-healer.js`, `brain-mcp.js`, `/backup`, `countFiles`, `governance-advanced.js`).
 *
 * @param {string} dirPath Caminho absoluto do diretório candidato
 * @param {object} [options]
 * @param {string} [options.rootDir] Raiz do AI Second Brain
 * @param {string} [options.projectRoot] Raiz explícita do projeto (quando varrendo um projeto isolado em testes)
 * @param {boolean} [options.ignoreBackups=true] Se `false`, permite indexar `projects/<nome>/BACKUPS` (usado por `scan-vault.js`)
 * @returns {boolean}
 */
function shouldIgnoreDirectory(dirPath, options = {}) {
    if (!dirPath) return true;
    const ignoreBackups = options.ignoreBackups !== false;
    const rootDir = options.rootDir || null;
    const projectRoot = options.projectRoot || null;

    const baseName = path.basename(dirPath);
    const low = baseName.toLowerCase();

    if (baseName.includes('.__heal_')) return true;
    if (ALWAYS_IGNORED_DIRS.has(low)) return true;
    if (low === 'backups' && ignoreBackups) return true;

    // Verifica `.brainignore` do projeto quando aplicável
    if (isIgnoredByBrainIgnore(dirPath, true, rootDir, projectRoot)) {
        return true;
    }

    // Dentro de árvores puramente documentais do AI Second Brain (RESEARCH, DECISIONS, MEMORY, knowledge...),
    // nunca aplica heurísticas de nomes de build (`build`, `target`, `out`, `env`, etc.).
    if (isInsideSecondBrainDocTree(dirPath, rootDir, projectRoot)) {
        return false;
    }

    if (DEPENDENCY_AND_BUILD_DIRS.has(low)) return true;
    if (low.endsWith('.egg-info') || low.startsWith('cmake-build-') || low.startsWith('bazel-')) return true;

    // Checagens estruturais para pastas com nomes ambíguos (cacheadas com TTL em memória)
    const cacheKey = `${path.resolve(dirPath)}::${ignoreBackups ? 1 : 0}`;
    const now = Date.now();
    const cached = dirDecisionCache.get(cacheKey);
    if (cached && now - cached.at < CACHE_TTL_MS) {
        return cached.ignore;
    }

    let ignore = false;
    const parentNameLow = path.basename(path.dirname(dirPath)).toLowerCase();

    if (low === 'packages') {
        ignore = isEntirePackagesDirNuGet(dirPath);
    } else if (parentNameLow === 'packages') {
        ignore = isNuGetExtractedPackageDir(dirPath, baseName, true);
    } else if (NUGET_VERSIONED_FOLDER_RE.test(baseName)) {
        // Suporta também diretório NuGet customizado (`NuGetPackages/RestSharp.112.1.0`) quando há `.nupkg`/`.signature.p7s`
        ignore = isNuGetExtractedPackageDir(dirPath, baseName, false);
    } else if (low === 'env') {
        ignore = isPythonVirtualEnvDir(dirPath);
    } else if (low === 'deps') {
        ignore = isElixirDepsDir(dirPath);
    } else if (low === 'library' || low === 'temp') {
        ignore = isUnityGeneratedDir(dirPath);
    } else if (low === 'intermediate' || low === 'saved') {
        ignore = isUnrealGeneratedDir(dirPath);
    }

    dirDecisionCache.set(cacheKey, { ignore, at: now });
    return ignore;
}

/**
 * Verifica se um arquivo individual deve ser ignorado (ex.: via `.brainignore`).
 */
function shouldIgnoreFile(filePath, options = {}) {
    if (!filePath) return true;
    const baseName = path.basename(filePath);
    if (baseName.includes('.__heal_')) return true;
    return isIgnoredByBrainIgnore(filePath, false, options.rootDir || null, options.projectRoot || null);
}

/**
 * Filtro O(1) puramente em memória (ZERO I/O de disco) para eventos do `fs.watch` em `server.js`.
 * Evita re-scans durante compilações (`dotnet build`, NuGet restore, `npm install`, `cargo build`, etc.)
 * preservando 100% dos eventos de `.md`, `.json`, pontes sem extensão (`.cursorrules`, `.clinerules`, `.brainignore`)
 * e criação/remoção de pastas de projetos.
 */
function shouldIgnoreWatchPath(relPathRaw) {
    if (!relPathRaw) return true;
    const norm = normalizePath(relPathRaw).replace(/^\/+/, '');
    if (!norm) return true;

    if (
        norm.includes('.__heal_') ||
        norm.startsWith('docs/brain-ui/') ||
        norm.startsWith('.locales/') ||
        norm.includes('/.locales/')
    ) {
        return true;
    }

    const segments = norm.split('/');
    const insideDocTree = (
        ['knowledge', 'decisions', 'memory', 'templates', '.agents', 'docs'].includes((segments[0] || '').toLowerCase()) ||
        (segments[0] === 'projects' && segments.length >= 3 && ['DECISIONS', 'MEMORY', 'RESEARCH', 'SPECS'].includes((segments[2] || '').toUpperCase()))
    );

    for (let i = 0; i < segments.length; i++) {
        const seg = segments[i];
        const low = seg.toLowerCase();
        if (ALWAYS_IGNORED_DIRS.has(low) || low === 'backups') return true;

        if (!insideDocTree) {
            if (DEPENDENCY_AND_BUILD_DIRS.has(low)) return true;
            if (low.endsWith('.egg-info') || low.startsWith('cmake-build-') || low.startsWith('bazel-')) return true;
            // Subpasta de pacote NuGet versionado dentro de `packages/<Id>.<Major>.<Minor>...` ou NuGet V3 `packages/<id>/<Major.Minor.Patch>`
            if (i > 0 && segments[i - 1].toLowerCase() === 'packages' && NUGET_VERSIONED_FOLDER_RE.test(seg)) {
                return true;
            }
            if (i > 1 && segments[i - 2].toLowerCase() === 'packages' && PURE_SEMVER_FOLDER_RE.test(seg)) {
                return true;
            }
        }
    }

    const lastSeg = segments[segments.length - 1];
    const ext = path.extname(lastSeg).toLowerCase();
    if (ext && WATCH_IGNORED_EXTENSIONS.has(ext)) {
        return true;
    }

    return false;
}

module.exports = {
    ALWAYS_IGNORED_DIRS,
    DEPENDENCY_AND_BUILD_DIRS,
    NUGET_VERSIONED_FOLDER_RE,
    clearIgnoreCache,
    isAuthoredModuleDir,
    isNuGetExtractedPackageDir,
    shouldIgnoreDirectory,
    shouldIgnoreFile,
    shouldIgnoreWatchPath
};
