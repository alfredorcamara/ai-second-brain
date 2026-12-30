# Changelog — AI Second Brain

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/).

---

## [1.7.9] — 2026-12-30

### 🛡️ Universal Multi-Stack Dependency Shielding, Linear CommonMark Link Parser & Unified Brownfield Onboarding Engine (SSOT)
- **Universal Multi-Stack Dependency, Build & Cache Filter (`scripts/fs-ignore.js`)**:
  - Single source of truth shared across all 7 framework subsystems (`doctor.js`, `scan-vault.js`, `project-healer.js`, `brain-mcp.js`, `server.js` [`/backup`, `countFiles`, and `O(1)` zero-disk-I/O `fs.watch`], and `governance-advanced.js`), eliminating false-positive broken links inside third-party packages, noisy nodes in the 3D Neural Graph and `Ctrl+K` search, bloated backup dossiers, and wasted MCP file slots.
  - **Dual-Lock NuGet vs. Monorepo Detection (`packages/`)**: automatically identifies all **.NET** NuGet generations — classic `.NET Framework` (`packages/<Id>.<SemVer>/` with or without `.nupkg`, at root or nested Solution folders, including MSBuild-only `build/` packages), `-ExcludeVersion`, and `.NET Core / .NET 5–10` hierarchical NuGet V3 caches (`packages/<id>/<semver>/`) — while preserving **100%** of authored Monorepo packages (`packages/web-ui`, `packages/Core.Api` containing `package.json`, `*.csproj`, `pyproject.toml`, `go.mod`, `Cargo.toml`, or `src/`).
  - **Multi-Stack Coverage & Explicit `.brainignore`**: covers Python (`venv`, `.venv`, `__pypackages__`, and `env/` strictly when `pyvenv.cfg` / `Scripts/activate` exists, keeping authored `env/` config folders), Java/Rust/Android (`target`, `.gradle`, `.mvn`, `.m2`), PHP/Go/Ruby (`vendor`, `.bundle`), iOS/macOS (`Pods`, `Carthage`, `DerivedData`, `.swiftpm`), Dart/Flutter/Elixir (`.dart_tool`, `_build`, `deps/` with `mix.exs`), Game Engines (`PackageCache`, `Library`/`Temp` only in Unity repos with `Assets` + `ProjectSettings`, `Intermediate`/`Saved` with `*.uproject`), C/C++/CMake/Bazel/Zig/Haskell (`CMakeFiles`, `cmake-build-*`, `bazel-*`, `zig-cache`, `dist-newstyle`), and DevOps (`.terraform`, `.serverless`). Supports optional per-project `.brainignore` without reading `.gitignore` (preserving local gitignored AI notes while always protecting canonical contracts).
  - **Proactive Governance for `.NET Framework` (`scripts/governance-advanced.js`)**: `ADR_STACK_DRIFT` now inspects classic **`packages.config`** (`<package id="..." />`) manifests alongside SDK-style `.csproj` `<PackageReference>`.
- **Unified Brownfield SSOT Engine & Direct `projects/<name>/` Auto-Onboarding (`scripts/project-linker.js`)**:
  - Unifies with zero duplicated code the Cockpit linking screen (`POST /api/projects/link`), the CLI (`npm run project:link`), and **automatic onboarding** whenever a developer copies, moves, or `git clone`s an existing project directly into `projects/<name>/` (without `isSymbolicLink()`).
  - Idempotently and non-destructively initializes missing contracts (`PROJECT.md`, `CURRENT_STATE.md`, `ARCHITECTURE.md`, `LESSONS_LEARNED.md`), `DECISIONS/`, `MEMORY/sessions/`, and the `./` AI bridge (`bootstrapExistingProject`), guarded against active Git locks (`.git/*.lock`), with a `2.5s` `fs.watch` stabilization window, Linux/WSL fallback on `GET /api/vault`, custom subfolder contract support (`docs/second-brain/`) in `doctor.js`, `./` prefix preservation in `updateActiveBridges`, and zero resurrection of intentionally deleted bridges (`🗑️ Clear All`).
- **Linear CommonMark Link Parser & Legacy Markdown Isolation (`scripts/markdown-links.js`, `doctor.js`, `project-healer.js`)**:
  - Single-pass line-by-line scanner (0ms, ReDoS-immune) eliminating multiline false matches, keeping full inline-code spans untouched (`` `[example](./path.md)` ``), validating code-labeled links (`` [`FILE.md`](./path.md) ``), supporting nested clickable badges `[![Badge](./img.svg)](./doc.md)`, balanced parentheses (`guide-(v2).md`), `<...>`, `"..."` titles, `%20` URL decoding, and external URI schemes (`vscode://`, `cursor://`, `tel:`, `data:`).
  - Inside existing code repositories, pre-existing `.md` files outside Second Brain governance scope are never auto-edited by `project-healer.js` and surface legacy broken links as `⚠️ WARNING [REPO_MARKDOWN_BROKEN_LINK]` by default (or blocking errors under `npm run doctor -- --strict`).
- **15 Automated Test Suites (`scripts/test-multistack-and-onboarding.js`)**:
  - Comprehensive end-to-end suite integrated into `npm test` (`15/15` checks passing across Ubuntu, macOS, and Windows CI).

---

## [1.7.8] — 2026-12-30

### 🐧🍎🪟 Cross-Platform POSIX Launcher (`start-brain.sh`) & Automated 3-OS GitHub Actions CI
- **Native Launcher for macOS & Linux (`start-brain.sh` + `.gitattributes`)**:
  - New POSIX `sh` startup script tracked with `100755` executable mode in Git and strict `LF` line-ending enforcement (`*.sh text eol=lf`), matching `start-brain.bat` on Windows.
  - Resolves its own workspace directory safely (including paths with spaces), verifies Node.js availability and minimum version (**Node.js 18+**) with friendly bilingual (PT/EN) diagnostics, and launches `server.js` forwarding all CLI flags (`--pt` / `--en`).
  - Explicitly covered by `/api/system/open-file` Zero-Trust execution blocking (`403` verified in `scripts/test-security.js`).
- **Cross-Platform GitHub Actions CI Pipeline (`.github/workflows/ci.yml`)**:
  - Automated matrix verification on every push and Pull Request across **Ubuntu (Node 18, 20, and 22)**, **macOS (Node 20)**, and **Windows (Node 20)** with least-privilege `permissions: contents: read`, smart branch `concurrency`, and `timeout-minutes: 10`.
  - Verifies `+x` permissions and POSIX syntax on `start-brain.sh`, `npm run doctor` in Portuguese, full bilingual swap & integrity check (`npm run lang:en` → `npm run doctor` → `npm run lang:pt`) in isolated steps, and all **14 `npm test` suites**.
- **Bilingual Documentation, License Badge & Offline Snapshots (`README.md`, `.locales/`, `CONTRIBUTING.md`, `docs/`)**:
  - Side-by-side **Windows, macOS, and Linux** quickstart instructions across PT/EN READMEs, the official Landing Page, and user guides, unified **`FSL-1.1-MIT`** license badge, full English parity for the Local MCP + ACP Proxy section (all 6 MCP tools including `propose_lesson`) synced with `scripts/build-locales-content.js`, and refreshed offline snapshots (`vault-data.js` & `vault-locales.js`).

---

## [1.7.7] — 2026-12-26

### 🚀 Isolated 3D Easter Egg — Deep Space Dogfight
- **100% Isolated Lazy-Loaded Module (`docs/brain-ui/easter-eggs/space-battle/space-battle.js`, `neuron-graph.js`, `scripts/sync-demo.js`)**:
  - Loaded strictly on demand (0 KB on normal boot, zero external images or `.mp3` assets) only when zooming the 3D Neural Graph all the way out into deep space (**zoom OUT `≤ 35%`**), with zero impact on daily workflows, `scan-vault.js`, or `doctor.js`.
  - **Procedural 3D Voxel/Block Fleets (Three.js)**: 2 detailed wedge Capital Cruisers (lit side trenches, lateral turbolaser batteries, ventral hangar bay, command bridge, and 7 rear thrusters), 1 acrobatic Saucer Freighter (360° barrel rolls), cross-wing starfighters, twin-panel interceptors, and 1 twin-engine bounty gunship.
  - **Dynamic & Viewport-Responsive Combat**: real-time 3D frustum bounds adapting to any monitor aspect ratio, **progressive hyperspace reinforcement waves**, **close-camera flybys** with paired chases, **3D voxel explosions** (shockwave + tumbling debris), and **hyperspace warp-out** when zooming back in (`> 45%`).
  - **Synthesized Web Audio API Soundscape**: **muted by default** with a subtle **`🔇 Sound OFF / 🔊 Sound ON`** toggle pill during the battle, synthesizing blasters, flybys, warp jumps, and 3-layer explosions (sub-bass shockwave, filtered roar, and detonation snap).

---

## [1.7.6] — 2026-12-26

### 🔮 3D Neural Graph — Click Spotlight, Hierarchical Label LOD & Clean Architectural Mode
- **Click Spotlight Mode with Clickable Mini-Breadcrumb (`docs/brain-ui/neuron-graph.js`, `style.css`)**:
  - Clicking any primary node (project, folder, or document) isolates the node, its dendrites, its direct file tips, and its neural spine up to the root, dimming ~88% of the background, pausing auto-orbit for comfortable reading, and routing synaptic pulses exclusively through the focused circuit.
  - New **floating Spotlight bar** with **`↑` (Step up / `Backspace`)**, **clickable ancestor chips** to climb the neural tree without losing focus, contextual **`🔍 Zoom in`** / **`📄 Open`** action, and clean exit via **`Esc`**, clicking empty space, or clicking the same node again.
  - **Gentle hover preview** (flicker-free) highlighting the neuron under the cursor and its tips.
- **Hierarchical Label LOD + 2D Screen-Space Anti-Collision & Additive Glow Calibration**:
  - Deterministic 4-tier hierarchy (`Tier 0`–`Tier 3`): at panoramic `100%` zoom, only primary anchors (Core Nucleus, Projects, and 1st-level hubs) display labels, hiding deep/repetitive subfolders (`knowledge/`, `actionable/`, `BACKUPS/`, `sessions/`, etc.) until zooming in, hovering nearby (proximity lens), or activating Spotlight.
  - **2D screen-space label de-cluttering** (`_projectLabelBox` / `_overlapsBox`) and **tier-calibrated additive halos**, eliminating central white blowout while preserving 100% of the unified organic interconnected brain aesthetic.
- **Contextual `🔮 ← Back to Graph` Button in the Document Reader**:
  - Opening any `.md` from either the Global Graph or a Project's dedicated Graph (via double-click or the Spotlight `📄 Open` button) displays **`🔮 ← Back to Graph`** in `#docView`, restoring the exact 3D camera angle, zoom level, and active Spotlight upon return.
- **Clean Architectural `🪐 Spheres` Mode (Key `N`) & Collapsible Shortcuts Card (`?`)**:
  - `🧠 Neurons` remains the default living organic brain; `🪐 Spheres` now renders crisp Fresnel-lit 3D spheres using 100% pure *Layers* palette colors and calm, wobble-free geometry.
  - Updated bilingual (PT ⇄ EN) `.graph-hud-hints` card collapsible into a compact **`? Shortcuts`** pill (`?` key, persisted in `localStorage`).

---

## [1.7.5] — 2026-12-26

### 🔌 Deterministic AI Bridge Health, 1-Click Safe Upgrade & Custom Rule Preservation
- **0ms Bridge Health Inspector & Cockpit Visual Chips (`scripts/bridge-templates.js`, `server.js`, `docs/brain-ui/app.js`, `style.css`, `cockpit-i18n.js`)**:
  - Deterministic 0-token classification (bilingual `PT ⇄ EN` parity with zero false positives when toggling UI language) across 3 real states: **🟢 Up to date (`✓`)**, **🟡 Update available (amber `✓` + `↻` action)**, and **🔴 Broken contract path (`⚠️` + `↻` action)**.
  - Contextual **`↻ Update active (N)`** button updating strictly the bridges already installed in that project without creating files for unused IDEs.
  - **Developer Customization Protection (`splitBridgeCustomTail`)**: trailing custom sections appended by developers (e.g. `## 6. Rules...` or `<!-- CUSTOM RULES -->`) are automatically preserved and re-attached on upgrade, while manual edits inside core Sections 1–5 or pre-existing unmanaged rule files prompt explicit confirmation via `showBrainConfirm`.
- **Smart Prefix Auto-Detection for External Linked Repositories (`scripts/bridge-templates.js`, `scripts/link-project.js`, `docs/brain-ui/app.js`)**:
  - Native **`./`** prefix auto-detection for external repositories linked via symlink/junction (omitting Hub-only references) vs. `projects/<name>/` for internal projects, **per-project** custom prefix storage in the Cockpit with instant live recalculation, and sanitization against control characters/backticks.

### 🛡️ Surgical Bridge Path Self-Healing & `/api/file` Zero-Trust Hardening
- **Surgical Contract Casing Healing Inside Bridges (`scripts/project-healer.js`, `scripts/doctor.js`)**: `healProjectBridgePaths` surgically normalizes miscased filenames and backslashes for the 4 canonical contracts inside `.clinerules`, `.cursorrules`, `.windsurfrules`, `AGENTS.md`, `CLAUDE.md`, `GEMINI.md`, and `.github/copilot-instructions.md` (preserving code blocks and custom rules), while `npm run doctor` emits a `BROKEN_AI_BRIDGE` warning when a bridge points to an invalid contract path.
- **`/api/file` Containment (`server.js`, `scripts/test-security.js`)**: `isAllowedVaultFileApiTarget` extends Zero-Trust filtering to `GET/POST /api/file`, blocking `.env`, private keys (`*.pem`/`*.key`), `.git/*`, and `.brain-telemetry/*` while preserving legitimate bridge dotfiles and linked external projects.
- **Automated Verification**: new `scripts/test-bridge-health.js` suite (**14/14 checks passing** in `npm test` and **57 JS scripts** verified by `npm run doctor`).

---

## [1.7.4] — 2026-12-22

### 🛡️ Local Zero-Trust Hardening & Anti-Poisoning Memory Quarantine (ADR-G015 · Phases 0 & 2)
- **Local Zero-Trust Surface (`server.js`, `docs/brain-ui/vault.js`, `scripts/secret-sanitizer.js`)**: dual-stack loopback-only binding (`127.0.0.1` + `::1`, preserving TeamViewer and `start-brain.bat` port reuse via `/api/health`), `Host` (anti-DNS Rebinding) and `Origin`/`Sec-Fetch-Site` validation, ephemeral `X-Brain-Token` with transparent Cockpit auto-refresh, static dotfile leak guard (`/.env`), strict `open-file`/`open-folder`/`open-ide` containment via shell-free `execFile`, and credential redaction without Git SHA false positives.
- **Memory Quarantine & `propose_lesson` MCP Tool (`scripts/memory-quarantine.js`, `scripts/audit-log.js`, `scripts/brain-mcp.js`)**: correction-driven lesson proposals staged strictly in `.brain-telemetry/quarantine/`, prompt-injection & Unicode tag smuggling detection, 1-click human approval queue in the Cockpit (lessons + `[status: unreviewed]` IDE sessions), `[REFERENCE DATA ONLY]` MCP framing (6 active tools), and an append-only `.brain-telemetry/audit.jsonl` trail.

### ✨ 0-Token Deterministic Proactive Governance & Bilingual Okapi BM25 Search (ADR-G015 · Phases 1, 3 & 4)
- **Proactive Governance Sentinel (`scripts/governance-alerts.js`, `scripts/governance-advanced.js`, `scripts/quickstart-grill.js`)**: 5 deterministic 0-token detectors delivered in the Cockpit (1-click action, audited dismissal reasons, and pause/resume kill switch) and inside MCP `get_project_context` (Top 3 structured metrics, zero raw commit messages, and 100% read-only `PROJECT.md`): `STALE_CURRENT_STATE`, `UNLOGGED_ACTIVE_DAYS`, `ADR_STACK_DRIFT` (optional `stack_allow`/`stack_forbid` auto-filled by Grill Studio without fabrication across `package.json`, `requirements.txt`, `pyproject.toml`, `*.csproj`, `go.mod`), `CROSS_PROJECT_LESSON`, and `MEMORY_HYGIENE_AGING`.
- **Bilingual Okapi BM25 + Glossary Search (`scripts/bm25-bilingual.js`, `scripts/brain-search.js`)**: field-boosted BM25 + 24 PT ⇄ EN technical clusters + dynamic `GLOSSARY.md` harvesting in ~4–7 ms (Top-1 accuracy jumped from 48% to 92% and Top-2 to 100% across 25 bilingual benchmark queries, 0 dependencies, 100% Groq-compatible).
- **Performance & Automated Verification**: direct `.git/HEAD` filesystem cache (~95% latency drop from ~1,383 ms to ~67 ms warm), mixed-clause ADR disambiguation, `pendingRerun` UI queue, collision-free atomic temp writes, and 5 new automated test suites (**13/13 checks passing** in `npm test`, **56 JS scripts** verified by `npm run doctor`).

---

## [1.7.3] — 2026-12-19

### 🧭 Smart Collapsible Topbar Breadcrumbs (`•••`) & Contextual Folder Explorer
- **Single-Line Breadcrumbs (`docs/brain-ui/app.js`, `style.css`)**: eliminated multi-line wrapping and shielded right-hand topbar actions (`flex-shrink: 0`), compact **`🧠`** root button, project-name anchor, hierarchical **`•••`** popover with destination badges (`Dashboard`, `Project`, `Research Lab`, `Folder`), and **`📋`** one-click path copy.
- **Smart Folder Routing & Contextual Folder Explorer (`navigateTo`, `showGenericPage`)**: fixed a bug where clicking breadcrumb folders fell back to `_fuzzyFindFile()` and opened the first random `.md` file; structural project paths now route to their native Cockpit tabs while document subfolders open a hierarchical **Folder Explorer** with **`← Back to <file>`** and **`👁️ Just read`** highlights.

### 🧠 Tall Unified "Ask the Brain" Modal & 2-Column Sources Grid
- Unified balanced viewport sizing `min(1280px, 90vw)` × `min(86dvh, 900px)` right from open (with automatic laptop `1366×768` / 125% scaling breakpoints), vertically centered empty/loading states, **2-column cited sources grid** (`> 1080px`), and automatic scroll reset on new queries.

---

## [1.7.2] — 2026-12-18

### 🧠 Ask the Brain — JEV Diagnostics, Orbital SVG Clock & Stage-2 Auto-Resume (ADR-G014)
- **Stage-1 Preservation & Direct Stage-2 Resume (`scripts/brain-search.js`, `server.js`, `docs/brain-ui/app.js`)**:
  - AI failures in `POST /api/brain/ask` now run through the JEV Engine (`formatAiErrorResponse`), preserve 100% of already retrieved vault sources (`partialSources`), and render the **Orbital SVG Countdown (`AiAutoRetryManager`)** with **`🔄 Try Now`**, **`⏸ Pause / ▶ Resume`**, and direct Stage-2 resume without re-scanning the vault.
  - Human-action errors (insufficient credits `402`, invalid API key `401`) explain the exact cause with a quick switch-provider action and never loop.
  - Added automated suite `scripts/test-ask-brain-resilience.js`.

### 🛡️ Automatic `## Links & Governança` Healing & Quickstart Hardening
- **`scripts/project-healer.js`**: automatically removes broken/fabricated placeholder links inside `PROJECT.md`'s governance links section (`/docs/api-spec`, `/projects/...`, `[URL_DO_REPO]`, `[Link Interno]`, `https://github.com/org/...`), preserves real external URLs, and ensures all existing canonical governance links (`CURRENT_STATE.md`, `ARCHITECTURE.md`, `LESSONS_LEARNED.md`, `DECISIONS/`, `MEMORY/sessions/`) are present.
- **`scripts/quickstart-grill.js` & Rules**: hardened Quickstart synthesis prompts to emit only real project links + automatic `healProject()` on project commit + protected `## Links & Governança` rule across AI agent guidelines.

---

## [1.7.1] — 2026-12-18

### 🛡️ Project Contract Self-Healer & Doctor Resilience (`scripts/project-healer.js`)
- **Project Contract Self-Healer (`scripts/project-healer.js`)**:
  - Automatically normalizes misnamed contract files created or renamed by AI agents in `projects/<name>/` (e.g. `currentState.md` → `CURRENT_STATE.md`, `architecture.md` → `ARCHITECTURE.md`) via safe 2-step rename (compatible with case-insensitive Windows NTFS and macOS) with conflict guards against overwriting existing files.
  - Automatically fixes broken or miscased/backslash Markdown links (`./currentState.md`, `./architecture.md#sec`, `.\lessonsLearned.md` → `./CURRENT_STATE.md`, `./ARCHITECTURE.md#sec`, `./LESSONS_LEARNED.md`), checking exact on-disk casing (`existsWithExactCase`) while preserving fenced code blocks (```` ``` ````) and inline code spans (`` `...` ``).
  - Never deletes or overwrites links to nonexistent paths — displays safe partial suggestions and a structured **`🤖 INSTRUCTION FOR AI AGENTS`** remediation block in `doctor` output.
- **Automatic Daily Execution (`server.js`, `scripts/doctor.js`, `package.json`)**:
  - Runs automatically on Cockpit startup (`npm start`), in real time via the File Watcher (`healProjectFileEvent`, O(1) with anti-loop reentrancy guard), and by default in `npm run doctor` (with `npm run doctor:fix` and read-only `--check-only` / `--no-fix` modes).
  - Removed the `topVersionTag` false positive in `scripts/doctor.js` and `scripts/sync-version.js` and added `target/` to `ignoredFolders`.
- **Universal Prevention & Tests**:
  - Propagated strict `SCREAMING_SNAKE_CASE` naming and zero-broken-links rules across `.agents/rules/04-documentation.md` and all IDE rule files (`AGENTS.md`, `GEMINI.md`, `CLAUDE.md`, `.cursorrules`, `.github/copilot-instructions.md`, `.windsurfrules`, `.clinerules`) + added automated `scripts/test-project-healer.js` suite (7 resilience scenarios).

---

## [1.6.1] — 2026-12-13

### ⏱️ Smart Auto-Retry with Orbital SVG Clock & Progress-Based Budget (ADR-G014)
- **Deterministic `autoRetry` Policy in the JEV Engine (`scripts/ai-error-decision-provider.js`)**:
  - 0ms / zero-token classification emitting a structured `autoRetry` contract (`enabled`, `seconds`, `maxAttempts`, `source`, `reason`), prioritizing real upstream `Retry-After` headers (safe `120s` cap) and applying calibrated defaults per category: **TPM/OTPM (`45s`)**, **429 Rate Limit (`30s`)**, **5xx/529 Overloaded (`20s`)**, **Network (`15s`)**, and **408 Timeout (`10s`)**.
  - Errors requiring human intervention (`NO_API_KEY`, `AUTH_ERROR`, `INSUFFICIENT_CREDITS`, daily `QUOTA_EXHAUSTED`, `MODEL_NOT_FOUND`, `WEAK_MODEL_OUTPUT`, pure 413, and `OLLAMA_OFFLINE`) keep `autoRetry.enabled = false`.
- **Orbital Clock HUD & `AiAutoRetryManager` (`docs/brain-ui/app.js` and `style.css`)**:
  - Pure SVG circular countdown (zero dependencies) with glowing progress arc, animated orbital dot, final-5s chromatic transition, `tabular-nums`, `prefers-reduced-motion` support, and a live-fill **`🔄 Try Now (Xs)`** button always clickable on demand.
  - **Progress-based retry budget (`recordProgress`)**: anti-loop cap of 3 consecutive failures **without progress**—every newly persisted file (`!info.reused`) or completed step resets the budget to `0/3`, allowing long free-tier research runs to finish end to end.
  - **Full user control & lifecycle shielding**: `Pause/Resume`, internal action registry (`registeredActions`, immune to quotes in topic names), auto-pause when opening AI Settings or `#aiErrorModal`, async mount grace (`400ms`), DOM auto-cleanup, and **automatic clearing of stale topbar/modal quota alerts (`clearAiInferenceError()`)** upon successful recovery.
- **Docs, Memory & Tests**:
  - Recorded **ADR-G014** in `decisions/GLOBAL_DECISIONS.md` and architectural lessons in `memory/lessons-learned.md` (including >500 KB diff truncation protection), with full bilingual parity across `.locales/pt/`, `.locales/en/`, and `vault-locales.js`.
  - Expanded unit test suite `scripts/test-ai-error-jev.js` covering all `autoRetry` policies (15/15 passing).

---

## [1.6.0] — 2026-12-10

### 💚 AI Economy & Consumption Dashboard (Local FinOps · Zero Admin Key)
- **Local Telemetry Ledger (`scripts/usage-ledger.js` and `scripts/ai-pricing.js`)**:
  - 100% private local logging in `.brain-telemetry/usage-YYYY-MM.jsonl` (ignored by `.gitignore`) storing **numeric metadata only** (provider, model, stage, tokens, estimated cost, and timestamp — zero prompts, zero source code).
  - Editable reference pricing table in `config/ai-pricing.json`, dynamic OpenRouter pricing capture, and `$0.00` cost for local Ollama and `:free` models.
  - Transparent split between **🟢 Measured** savings (memory/disk cache hits and Research Lab `.md` file reuse via `tokens:` frontmatter) and **🟡 Estimated** savings (0ms JEV decisions and surgical context in *Ask the Brain*), plus **🛟 Automatically recovered failures** (without inflating USD totals).
- **Persistent Disk Cache & Monthly Budget Alert (`scripts/ai-gateway.js`)**:
  - Optional persistent disk cache in `.brain-telemetry/cache/` (toggleable in UI with a *Clear Cache* button) to retain token savings across server restarts.
  - Configurable monthly budget alert (visual warning at 80% of the USD cap) and quota health compatible with **any standard API Key** (`x-ratelimit-*` / `anthropic-ratelimit-*` headers + optional OpenRouter key balance).
- **New `💚 AI Economy` Cockpit Tab & UX/UI Refinements (`docs/brain-ui/`)**:
  - Top 4 KPIs (Consumed, Estimated Cost, Saved, Brain Efficiency SVG donut), adaptive SVG chart, strategy breakdown, Quota Health card, provider/model breakdown table, local-timezone Recent Activity feed, period filters (**`Today`** in local timezone, 7d, 30d default, 90d, All time), contextual `?` help modals, `USD ⇄ BRL` toggle, CSV export, and live SSE updates (`usage-updated`).
  - **Compact Responsive Topbar Redesign**: removed redundant topbar version pill (kept in sidebar footer), converted *Live (Disk)* and *Connect Folder* into `32×32px` icon buttons matching the 3D Graph style with bilingual tooltips, preserved `🌐 PT | EN`, and added responsive laptop breakpoints (`1360px`, `1200px`, `1060px`).
  - **Clean Project Cards + `⊞ Cards ⇄ ☰ List` Toggle**: decluttered project cards (folder path moved to tooltip, thin governance progress bar + 4 inline clickable mini-chips, unified footer with `Open →`) plus a tabular **Compact List** mode (aligned columns for Project, `fit-content` Stack badge, integrated Status pill, Governance, Metrics, and Actions) persisted in `localStorage`.
  - Interactive showcase synced to the public Demo (`demo-mode.js` and `demo/index.html`).
- **Fixes & Tests**:
  - **Research Lab State Synchronization & Partial-Failure Resumability (`scripts/research-engine.js`, `server.js`, `docs/brain-ui/app.js`)**: incremental `_meta.json` persistence after every saved/reused file, vault re-scan + SSE broadcast on partial failures, disk + `_meta.json` reconciliation with fresh fetches when opening *Subtopics & Files* or resuming (pre-marking `✅ Already on disk`), plus `⚠️ Partial (X/Y)` badge and `▶️ Resume Research` card action.
  - Fixed `aiGateway.callChatCompletion` ➔ `aiGateway.chatCompletion` in `scripts/locale-docs-manager.js`.
  - Added unit test suite `scripts/test-usage-ledger.js` (including local-timezone `period='today'` filtering).

---

## [1.5.9] — 2026-12-10

### 🛡️ Unified AI Error Classifier (JEV Engine) & Bilingual Research Lab (PT ⇄ EN)
- **JEV Deterministic AI Error Triage (`scripts/ai-error-decision-provider.js`)**: 0ms, zero-token error classification into auditable rules (`JEV-ERR-*`) with localized PT/EN titles, explanations, and actionable hints.
- **Small-Model Resilience & Automatic `max_tokens` Downscaling (`scripts/ai-gateway.js`, `scripts/research-engine.js`)**: automatic retry with reduced `max_tokens` on OTPM/token-limit errors, `parseJsonLoose` + JSON auto-repair, and minimum-content validation.
- **100% Bilingual Research Lab**: `SYSTEM_PROMPTS`, `OVERVIEW.md`, frontmatter `language`, SSE events, and actionable error cards follow the active project language (`PT ⇄ EN`).

---

## [1.5.8] — 2026-11-17

### 🎨 Project Goal UX/UI & Safe Inline Tag Rendering
- **Rich Rendering of Legitimate Inline Tags (`<strong>`, `<b>`, `<em>`, `<i>`, `<code>`, `<br>`) in Overview Card (`app.js` and `style.css`)**:
  - The **Project Goal** card now recognizes and renders legitimate HTML formatting tags alongside inline Markdown (with full XSS protection and preserving the raw `.md` file untouched on disk for preview and editing).
  - **Semantic Highlight Pills (*Tech & Domain Highlights*)**: bold and inline code terms receive high-contrast pill styling for instant visual scanning.
  - **Dual-Layer Hierarchy**: automatic visual separation between the **Business Value Proposition** (lead) and the **Technical/Architectural Summary** (`⚙️`).
- **Clean Quick-Edit Input with Tag Preservation in `.md`**:
  - Opening **Quick Edit** (now with doubled vertical textarea height) strips raw `<strong>` tags from the plain `<textarea>` input while automatically preserving/restoring the original tags in `PROJECT.md` upon saving.
  - **Standardized Tech Stack Selector**: Quick Edit now uses the same categorized stack dropdown as Quickstart Studio (including custom stack support).
- **AI IDE Bridges UX/UI Redesign & Sidebar Tree Alignment (`app.js` and `style.css`)**:
  - **2-Column Uniform Grid (Active First)**: active bridges (`✓`) automatically sort to the top, displaying both IDE name and filename badge, compact header actions, on-demand path prefix toggle (`📁 Prefix ⚙️`), and a shimmering golden `?` help badge.
  - **Sidebar Tree Alignment**: project folders now align vertically with `📖 Projects Guide`, gaining +24px of horizontal space for labels.
- **HTML-Resilient Stack Extraction (`app.js` and `server.js`)**:
  - Detects tech stacks written with inline `<strong>` tags in prose (e.g. *"developed in `<strong>Node.js</strong>` with `<strong>TypeScript</strong>`"* ➔ `Node.js / TypeScript`) and falls back to `CURRENT_STATE.md`.

## [1.5.7] — 2026-11-17

### 🧠 Universal Semantic Identification Across the Ecosystem
- **Expanded Recognition of Defined & Formalized Items (`app.js` and `session-capture.js`)**:
  - Sections such as *"What Has Been Formalized and Specified"*, *"Established Decisions"*, *"Closed Contracts"*, and *"Completed Deliverables"* are now automatically mapped into **✓ Defined Items**, along with emoji task markers (`✅`, `✔️`, `☑️`, `☐`, `🔲`, `⏳`).
- **Smart Milestone Hierarchy & Indented Checkboxes**:
  - Checkbox tasks (`- [ ]` / `- [x]`) are recognized at any indentation level (e.g. nested under numbered *Milestone 1*, *Phase 1*, *Sprint 1* bullets), automatically promoting the parent bullet to a group header while keeping descriptive sub-bullets (such as `GET/POST` routes) attached to their parent task.
- **Universal Goal, Stack & Status Extraction Across Dashboard, Workspace & Editor**:
  - Unified resilient metadata extractor across `server.js` and `app.js` (Main Dashboard cards, Project Overview, and Markdown Editor), recognizing **Project Goal** under any heading variant (*Executive Overview*, *Project Goal*, *Executive Summary*, *About*, *Overview*, or lead paragraph) with inline bold and code formatting.
- **Session Capture Engine Synchronization (`scripts/session-capture.js`)**:
  - Session Capture now shares the same semantic parser and toggles completed tasks directly on Milestone checkboxes in `CURRENT_STATE.md` without duplicating sections.

## [1.5.6] — 2026-11-17

### 🎯 Smart Active Roadmap & Non-Destructive CURRENT_STATE.md Editing
- **Smart Roadmap Parser (`docs/brain-ui/app.js`)**:
  - The **Active Roadmap** card now detects progress regardless of how `CURRENT_STATE.md` was written (by AI or developer): checkboxes anywhere (`- [x]` done / `- [ ]` pending) and sections identified by synonyms (`Next Steps`, `Roadmap`, `Milestone`, `Phase`, `Sprint`, `Backlog`, `To-do`, `In progress`, `Done`, `Completed`, and Portuguese equivalents).
  - Subheadings such as *"Milestone 1 – Domain Foundations"* (heading or bold line) inherit the parent section classification and are shown as group labels in the card.
  - Nested sub-items, code blocks, and unrelated sections (SLA, Risks, Policies) are ignored.
- **Surgical, Non-Destructive Editing**:
  - Completing, reopening, adding, or deleting steps from the Cockpit now changes only the affected lines (toggling `[x]`/`[ ]` in place), fully preserving the rest of the document — previously these actions rewrote the entire file and discarded AI-generated content.
- **Project Goal**: Overview extraction now supports numbered headings (e.g. `## 1. Executive Overview`).

## [1.5.5] — 2026-11-17

### 🐛 Quickstart Grill Fixes & Resilient Tech Stack Detection
- **Quickstart Grill Bridge Generation Fix (`scripts/quickstart-grill.js`)**:
  - Fixed a variable scoping issue in atomic project commitment (`commitProject`) that halted the bridge generation engine (`writeBridges`), ensuring new projects created via technical interview generate the active AI bridge configured in `brain.config.json` (e.g., `.github/copilot-instructions.md`).
- **Guaranteed Metadata & Resilient Stack Parser (`quickstart-grill.js` and `server.js`)**:
  - Automatically injects canonical `## Informações Gerais` section with `- **Stack Tecnológica**: <stack>` into AI-synthesized `PROJECT.md`.
  - Added resilient multi-pattern parser in `/api/projects/:name/details` to identify tech stacks across bullets, Markdown tables, inline prose (e.g., *"desenvolvido em C# / .NET 8"*), and fallback in `ARCHITECTURE.md`, resolving "Unspecified" badge issues.

## [1.5.4] — 2026-11-17

### 🧭 Active Bridge Governance via System Architecture & Update Detection
- **Smart & Clean Bridge Generation on Project Creation (`scripts/bridge-templates.js`)**:
  - New projects (via Web Cockpit, Quickstart Grill, or CLI `project:new`) now exclusively generate the active AI bridge defined in **"System Architecture"** (`brain.config.json`), keeping the repository root clean and free from unused tool configs.
  - Complete support: GitHub Copilot (`.github/copilot-instructions.md`), Cursor AI (`.cursorrules`), Google Antigravity (`GEMINI.md`), Claude Code (`CLAUDE.md`), Windsurf (`.windsurfrules`), Cline (`.clinerules`), and Universal (`AGENTS.md`).
  - Full flexibility: developers can add or delete bridges anytime via Web Cockpit or CLI.
- **Enhanced Visual Feedback in Quickstart Studio (`app.js`)**:
  - Wizard completion screen now clearly displays the active bridge generated, its icon, and the matching IDE.
- **Real-Time Automatic GitHub Release Update Check (`server.js` and `app.js`)**:
  - Added smart update detection via GitHub's official releases API (`/releases/latest`), featuring a 1-hour cache for zero latency and silent fallback for offline environments.
  - Cockpit now proactively notifies developers via toast and highlights the sidebar badge (`Update ⚡`) whenever a new release is published, showing release notes and update instructions (`git pull origin main`).

## [1.5.3] — 2026-11-17

### 🎯 Quickstart Studio Usability & Visual Resilience
- **AI Technical Grill Studio — Fixed Action Footer & Fluid Scrollbar (`style.css`)**:
  - Fixed modal height calculation to keep footer action boxes fully visible and anchored.
  - Added smart scrollbar styling to architectural decisions list.
- **Architectural Diagram SVG Resilience**:
  - Removed query strings (`?v=...`) from documentation diagram images to avoid Windows file not found errors.
- **AI Gateway — Official Provider Focus**:
  - Strictly focused on official, documented AI providers (Gemini, Groq, OpenAI, Claude, OpenRouter, Ollama, Custom).

## [1.5.2] — 2026-11-17

### 🔌 Universal AI Bridge Standardization (SSOT) & Full Cockpit Management
- **Unified Bridge Engine (`scripts/bridge-templates.js`)**:
  - Consolidated generation of all 7 AI bridges (`.github/copilot-instructions.md`, `.cursorrules`, `CLAUDE.md`, `GEMINI.md`, `.windsurfrules`, `.clinerules`, and `AGENTS.md`) across all workflows (`project:new`, `project:link`, Quickstart Grill, and Web Cockpit).
  - **Single Source of Truth (SSOT)**: Bridges operate strictly as static routers and rule constitutions (mandatory 5-contract read order, read gate, zero fabrication, stack/architecture protection, memory update cycle, and adherence check), never duplicating dynamic stack or state to prevent drift.
- **Cockpit Bridge Controls (`/api/projects/:name/bridges`)**:
  - Individual creation (`+`), safe individual deletion (`×` on chips or `🗑️ Delete` in the contracts list), and batch actions (`🌐 All IDEs` and `🗑️ Clear All`), while keeping core contracts protected against accidental deletion.
  - Configurable **Path prefix in bridges** (`📁 Path prefix in bridges`) for standalone satellite repositories (e.g. `docs/second-brain/` or `./`).
  - Automatic indexing of bridge dotfiles (`.cursorrules`, `.windsurfrules`, `.clinerules`) and `.github/copilot-instructions.md` in `scan-vault.js`, removal of duplicate header button, and addition of `LESSONS_LEARNED.md` to `KNOWN_CONTRACTS`.

### 🛠️ Integrated Editor Fixes
- **Integrated Editor Scroll & Zoom (`style.css` and `app.js`)**:
  - Fixed height calculation (`height: 100%` with `min-height: 0` on `.editor-body` and `font-size` zoom scaling in Write mode), eliminating top-line clipping and restoring natural mouse wheel scrolling.
  - Editor Write mode now always opens at line 1 (top of file).

## [1.5.1] — 2026-11-14

### 🛡️ Interactive Modal Shielding & Stability (Zero Accidental Data Discard)
- **Universal Static Backdrop**:
  - Interactive modals containing forms and user input (`quickstartModal`, `fileEditorModal`, `aiSettingsModal`, `askBrainModal`, `sessionCaptureModal`, `researchModal`, `promptVivoModal`, `decomposeModal`, etc.) now feature Static Backdrop behavior.
  - Inadvertently clicking the dark backdrop or dragging the cursor outside modal cards no longer closes the window or discards in-progress data.
  - Added subtle pulse/shake visual feedback (`.modal-static-shake`) indicating the modal remains active and requires explicit action on buttons (`✕ Close`, `Cancel`, or finalization).
- **Escape Key Shielding with Mandatory Confirmation**:
  - Pressing `ESC` inside modals with in-progress work or filled fields now requires explicit confirmation before discarding data.
  - In Quickstart Studio, `qsConfirmExitModal` guards onboarding progress; in the Expanded File/Specs Editor and AI Gateway, confirmation dialogs prevent unintended loss of typed descriptions, specs, or API keys.
- **Form Enter Key Submission Prevention**:
  - Implemented `setupQuickstartFormKeyguards()` for project creation and link forms (`qsFormNew` and `qsFormLink`), preventing accidental premature submissions on single-line inputs and advancing focus to description fields smoothly.

## [1.5.0] — 2026-10-29

### 🌐 Internationalization & Full Multilingual Support (PT / EN)
- **Factory Bilingual Vault (`.locales/pt/` and `.locales/en/`)**:
  - Full parity coverage (100%) for all 44 canonical framework documents (rules, skills, agents, product guides, decisions, starter memory, and templates).
  - Genuine, fluent technical English preserving cross-references and relative link structures.
- **Instant Swap CLI Engine (`npm run lang:en` and `npm run lang:pt`)**:
  - New CLI orchestrator (`scripts/i18n-cli.js` and `scripts/locale-docs-manager.js`) switching all 44 framework documents in <30ms with atomic validation.
  - Safe user customization preservation with automatic backups (`.locales/backups/`) and custom files quarantine (`.locales/user-custom/`).
- **Dynamic Cockpit and Public Demo Support**:
  - Live language switcher (PT 🇧🇷 / EN 🇺🇸) without full page reload, seamlessly updating UI labels and document vault contents.
  - Full suite of localized architectural SVG diagrams (`*-eng.svg`).

### 📁 Strict Documentation Taxonomy & Distribution Shielding
- **Sanitized `docs/` Root**:
  - `docs/` root now strictly hosts the 6 official user-facing guides (`COMO_UTILIZAR_O_PROJETO.md`, `GUIA_PRATICO.md`, `GUIA_TECNICO_AI_DECISION_GATE_JEV.md`, `RESEARCH_LAB.md`, `SOLUCAO_AI_SECOND_BRAIN.md`, `VALOR_E_RELEVANCIA_DO_SEGUNDO_CEREBRO.md`).
- **Secure Internal Engineering Isolation (`docs/internals/`)**:
  - Usability reports (Dev Journey), sprint plans, prompt refinement notes, and internal engineering debates moved to `docs/internals/`, fully ignored by Cockpit search, 3D Graph, and AI agents.
  - Formally registered **ADR-G013** in `decisions/GLOBAL_DECISIONS.md` specifying multilingual architecture and doc isolation.
- **Distribution Protection via `.gitattributes`**:
  - Added `export-ignore` directives ensuring GitHub Release downloads and ZIP archives automatically strip internal folders (`docs/internals/`, `memory/sessions/`, etc.), delivering a clean developer experience.

### 🧠 Starter Memory Sanitization
- **Clean Starter State & Lessons Learned**:
  - `memory/current-state.md` and `memory/lessons-learned.md` sanitized into clean boilerplate templates (~30 lines) ready for new developer projects.
  - Comprehensive historical session logs archived in `memory/sessions/` and `memory/archive/`.

### 🛡️ AI Governance & Contract Updates
- Updated core rules (`.agents/rules/00-core.md`, `.agents/rules/04-documentation.md`, `GEMINI.md`, `AGENTS.md`, `CLAUDE.md`) with Principle 9 (Document Taxonomy) and language matching based on `brain.config.json`.

---

## [1.4.2] — 2026-10-28

### 🌟 Community Engagement & Open Source Support
- **Contextual Star Feedback Toast**:
  - Implemented `#starFeedbackToast` in Web Cockpit and Public Demo, non-intrusively triggered in the bottom-right corner upon successful completion of Quickstart Studio (project creation or linking) and on the 3rd user session.
  - Anti-fatigue rules via `localStorage`: persistent choices for `⭐ Star on GitHub` and `Already Starred ⭐` (never shown again) and 14-day smart snooze for `Later` and close button `✕`.
- **Direct Terminal Broadcast (`server.js`)**:
  - Local server startup banner (`npm start` / `start-brain.bat`) updated with a direct GitHub star link.
- **Fixed Sidebar Star Button**:
  - New subtle gold action button (`.sidebar-star-btn`) in sidebar footer, positioned right below the version badge for continuous, unobtrusive access.
- **Landing Page — High-Intent Callout & Navbar Star**:
  - Navbar updated with amber neon illuminated `⭐ Star on GitHub` button.
  - New contextual callout (`.star-callout`) located right below terminal installation block (`git clone`), intercepting developers at the exact moment of copying commands.
  - Conversion telemetry in `analytics.js` tracking clicks on `quickstart_star_callout`.
- **Dynamic Decoupling & Version Single Source of Truth (SSOT)**:
  - Eliminated hardcoded version strings across HTML in Cockpit and Demo (`#bootVersionText`, `#sidebarVersionText`, `#topVersionTag`, `#changelogModalVersionTag`).
  - `package.json` consolidated as the Single Source of Truth (SSOT), powering `/api/system/version` and hydrating the frontend dynamically at runtime via JavaScript and local cache.
  - Integrity linter (`npm run doctor`) and synchronizer (`npm run version:sync`) refactored to verify dynamic integrity without static version string pollution.

---

## [1.4.1] — 2026-10-25

### ⚖️ Governance & Licensing
- **Transition to Functional Source License (FSL-1.1-MIT)**:
  - Adopted `FSL-1.1-MIT` (Source-Available / Fair-Code), ensuring software remains free and open for developers, researchers, students, and internal business use, while explicitly prohibiting unauthorized competing commercial exploitation.
  - Commercial protection period set to **4 years** from each release date, automatically converting to permissive MIT thereafter.
  - Formal recording of **ADR-G012** in `decisions/GLOBAL_DECISIONS.md`.
- **Contributor License Agreement (CLA)**:
  - Created `CLA.md` and `CONTRIBUTING.md` guidelines, protecting intellectual property and ensuring maintainer stewardship over the ecosystem.

### 🎨 Design & UI/UX (Landing Page)
- **Dynamic Catalog Cards Refinement**:
  - Added subtle `Examples` informational label above recommended models.
  - Adopted readable commercial model names (e.g. `Llama 3.3 70B`, `DeepSeek R1 (70B)`, `Gemini 2.5 Flash`) instead of raw API IDs.
  - Restructured dedicated containers (`.profile-example-row`) with comfortable vertical rhythm and balanced mono typography.
- **Community Section**:
  - Refined badge to `COLLABORATION & COMMUNITY` and title to `Built with you.` (with full English parity in `i18n.dict.js`).
  - Footer updated to reflect the new `FSL-1.1-MIT` license.

---

## [1.4.0] — 2026-10-21

### 🚀 Added & Enhanced
- **Total AI Agnosticism (Universal AI Gateway)**:
  - **Interactive AI Status Pill in Research Lab**: Status pill in hero banner (`#rlConnectedAiPill`) is now clickable (`.rl-ai-clickable`) with gear spin micro-animation (`gear-spin-hover`), allowing 1-click access to AI Settings modal (`openAiSettingsModal()`).
  - **Universal Neutralization Across Cockpit & Documentation**:
    - Solution documentation hero (`index.html` and `demo/index.html`) updated to `🔬 Engine: Universal AI Gateway + SSE`.
    - Chapter 3 (Governance & Routing) updated with new callout detailing the universal generative layer (Groq, OpenAI, Anthropic Claude, Google Gemini, DeepSeek, OpenRouter, and local offline Ollama).
    - Chapter 7 (Technical FAQ) completely reframed regarding AI provider downtime, handling automatic TPM/RPM (HTTP 429), exponential backoff, transparent provider swap, and independence of the AIJev rules engine.
    - New Research modal (`#btnAiRefine`): "Refine with AI" button dynamically reflects active provider in real time.
    - Error modal (`#aiErrorProviderText`) and diagnostic terminals: coupled vendor names replaced with neutral AI Gateway designations.
  - **Decoupled Architectural Diagrams**:
    - `research-two-layers.svg`: Updated to reference `Universal AI Gateway`.
    - `ai-decision-routing.svg`: Updated to `Universal AI Gateway + Validation`.
  - **Markdown Documentation & Vault**:
    - `RESEARCH_LAB.md`, `SOLUCAO_AI_SECOND_BRAIN.md`, `GUIA_TECNICO_AI_DECISION_GATE_JEV.md`, and decision records reviewed and neutralized.
    - Snapshot `vault-data.js` regenerated with zero vendor lock-in residue.

### 🛡️ Fixed
- **WAI-ARIA Accessibility & Modal Focus Lifecycle (Inert Attribute)**:
  - **Prevention of Chromium Violation (`Blocked aria-hidden because its descendant retained focus`)**:
    - Fixed closing lifecycle across all Landing Page modals (`#promo-video-modal-9x16`, `#feature-modal`, `#video-modal`) and Markdown reader drawer (`#reader`), restoring focus to trigger element or performing defensive `blur()` **before** setting `aria-hidden="true"`.
    - Native adoption of `inert` attribute on inactive modal containers, preventing unwanted interactions, ghost keyboard focus, and assistive technology noise.
- **Visual & Geometric Refinement in `ai-decision-routing.svg`**:
  - **Alignment and Layering of "YES ➔" Badges**:
    - "YES ➔" badges centered horizontally across decision branches (`y = 195`, `y = 335`, `y = 450`).
    - 100% solid background fill (`#06130e`, `#05121c`, `#130815`) with depth filter (`filter="url(#cardShadow)"`), ensuring animated lines cleanly flow **behind** the badge without intersecting label text.
  - **Enclosing Box for "Governed LLM"**:
    - Result card width expanded from 260px to 285px (`x = 600`), with height unified at 80px.
    - Subtitle font size adjusted to 9px, preventing text overflow and maintaining premium margins.
- **Strict Parity 100%**:
  - Rigorous synchronization of all diagrams, templates, and scripts between `docs/brain-ui/`, `docs/brain-ui/demo/`, and `docs/brain-ui/landing/`.

---

## [1.3.0] — 2026-10-21

### 🚀 Added
- **Real-Time Neural Synthesis Cockpit (Quickstart AI Synthesis Cockpit)**:
  - Eliminated frozen/opaque screen feeling during governance contract synthesis.
  - Streaming technical telemetry via Server-Sent Events (SSE `/api/vault/events` with `quickstart-progress` event) directly from inference engine in `server.js` and `scripts/quickstart-grill.js`.
  - Visual 4-card pipeline carousel (`📑 Requirements Extraction`, `📄 PROJECT.md`, `🏗️ ARCHITECTURE.md`, `⚖️ CURRENT_STATE.md & ADR-0001`) with animated spinners, status badges (`Pending`, `Analyzing / Generating`, `Completed`), and smooth visual transitions.
  - Integrated technical telemetry console with live logs, active model display, elapsed time stopwatch, and token generation speed indicator.
  - Modal expanded to `1040px` with `repeat(4, minmax(0, 1fr))` grid ensuring all 4 cards remain visible without horizontal cuts, plus responsive 2x2 wrapping on smaller viewports.
- **Involuntary Exit Guard & Confirmation**:
  - Click isolation on dark backdrop via `mousedown` tracking (`qsBackdropMouseDownTarget`), preventing accidental dismissals during text selection or form input toggling.
  - Intelligent confirmation modal (`#qsConfirmExitModal`) for outside clicks, `✕` button, and `Escape` key during Step 2, protecting interview answers and specifications from loss.
  - Automatic exemption in Step 3 ("Connected!"): clicking green *"💾 Approve & Create Project on Disk"* button completes setup immediately without exit prompts.

---

## [1.2.0] — 2026-10-18

### 🚀 Added
- **Interactive 3D Neural Planet Visualizer**:
  - Implemented Three.js dynamic node graph representing documents, rules, skills, and projects with real-time physics and orbital camera controls.
- **Markdown Quick Reader Drawer**:
  - Side drawer for reading documents without leaving the dashboard or navigating away.

---

## [1.1.0] — 2026-10-10

### 🚀 Added
- **Multi-Model BYOK Engine**:
  - Native Node.js HTTP/HTTPS client supporting OpenAI, Anthropic, Groq, and Ollama.
- **Git Telemetry Session Capture**:
  - Automated session summary drafts based on commits, file diffs, and developer notes.

---

## [1.0.0] — 2026-09-27

### 🚀 Initial Release
- **AI Second Brain Architecture**:
  - Initial foundation for rules, skills, knowledge base, decisions, and memory.
  - AI Decision Gate (JEV First) pattern and multi-project workspace support.
