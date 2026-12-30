# Universal Lessons Learned — AI Second Brain

> Perennial engineering, governance, and AI integration records.
> Must be consulted by the developer and any AI coding agent before architecting code.

---

## 🏛️ Golden Principles of AI Governance

1. **Zero Fabrication**: The model must NEVER invent nonexistent libraries, speculative routes, or rules not present in contracts.
2. **Deterministic Code Before LLM (JEV-First)**: If a task can be solved with deterministic rules, regex, or traditional code, do not use generative AI.
3. **100% Dynamic Catalogs**: NEVER create fixed or hardcoded lists of AI models in code or HTML. Catalogs must query provider APIs in real time.
4. **Secret Isolation**: Credentials and API keys are NEVER committed to Git; they belong exclusively in the local `.env` file.

---

## 📐 Framework Architectural Lessons

### Lesson: Surgical Specification Routing and Token Limits
- **Context**: Passing large specification documents entirely to the model led to output token exhaustion (`max_tokens`) and repetition loops.
- **Validated Pattern**: Semantic section routing. Scope and business rules populate `PROJECT.md`. Database schemas, tables, and endpoints populate `ARCHITECTURE.md`. High-density code files should be generated in dedicated calls with clean outputs.

### Lesson: Deterministic AI Error Triage via JEV Engine (402/429/413/OTPM/Weak Model) & Automatic `max_tokens` Scaling
- **Context**: AI provider failures (exhausted credits `402`, quota/rate limits `429`, free-tier output-tokens-per-minute `OTPM` ceilings whose upsell URLs contain `billing`, or malformed JSON/empty responses from smaller models) leaked raw English errors or falsely accused free-tier models of lacking credits.
- **Validated Pattern**: Every AI inference failure must go through `AiErrorDecisionProvider` (`scripts/ai-error-decision-provider.js`, JEV pattern at 0ms/0 tokens) — stripping URLs before checking billing keywords, evaluating `OTPM/TPM` before credits, and never suggesting the already-active provider. In addition, `ai-gateway.js` must automatically downscale `max_tokens` (~92% of the API-reported ceiling) whenever a provider returns `reduce max_tokens` / `OTPM Limit X, Requested Y`.

### Lesson: Safe Countdown Auto-Retry for Transient AI Errors (ADR-G014)
- **Context**: During temporary token-window limits (TPM/OTPM), 429 rate limits, 5xx instability, or timeouts, forcing repeated manual wait-and-click interrupts live synthesis; conversely, blind retries on auth/daily-quota errors, without lifecycle cleanup or with cumulative caps instead of progress-based budgets, would cause infinite loops or premature stops on long runs (e.g. halting at 8/9 files despite steady progress).
- **Validated Pattern**: Eligibility and wait durations must be decided deterministically by the JEV engine (`autoRetry` in `ai-error-decision-provider.js`), prioritizing provider `retryAfter` (120s cap) and excluding manual-action errors. On the Cockpit, `AiAutoRetryManager` keeps a single timer per context with an internal action registry (no inline escaped JS), DOM/visibility auto-cleanup, auto-pause on AI Settings or `#aiErrorModal`, always-clickable **Try Now**, **Pause/Resume** control, automatic clearing of stale topbar/modal quota alerts (`clearAiInferenceError()`) upon successful recovery, and a **progress-based anti-loop cap** (max 3 consecutive failures without progress; any new real progress calls `recordProgress()` to reset to `0/3`).

### Lesson: Preventing Large-File Truncation (>500 KB) in IDE Diff Previews
- **Context**: Editing monolithic files larger than ~512 KB (such as `docs/brain-ui/app.js` at ~708 KB) through IDE diff-preview edit flows can truncate the file right at the 512 KB boundary, inserting `... [truncated for diff preview]` and dropping the remainder of the file — resulting in a `SyntaxError` that freezes the Cockpit boot screen at `0%`.
- **Validated Pattern**:
  1. When patching files >500 KB (such as `docs/brain-ui/app.js`), apply changes via deterministic Node patch scripts directly on disk or isolate new features into dedicated JS modules instead of relying on truncated IDE diff previews.
  2. Always run `node --check docs/brain-ui/app.js` and verify total line count after any edit.
  3. Prefer extracting new Cockpit subsystems into modular JS files loaded by `index.html` rather than growing `app.js` further.

### Lesson: Preserving Original Documents in `SPECS/`
- **Context**: Briefing documents or PRDs provided at project kickoff risked being forgotten after contract generation.
- **Validated Pattern**: Saving copies of original briefings under the project's `SPECS/` directory ensures traceability and prevents the AI from asking redundant questions during technical interviews.

### Lesson: Interactive Modal Shielding & Accidental Data Discard Prevention
- **Context**: Modals hosting forms and editors (Quickstart, expanded project description, AI settings) closed unintentionally due to accidental backdrop clicks (e.g. wrist touching trackpad while typing), automatic form submission upon pressing `Enter`, or accidental `ESC` key hits.
- **Validated Pattern**: Modals collecting user data MUST adopt Universal Static Backdrops (with subtle pulse/shake visual feedback on backdrop clicks) and never close without explicit user intent. The `ESC` key must verify active progress or dirty state and require confirmation prior to discarding any input. Form single-line inputs must prevent premature form submission on `Enter`.

### Lesson: AI Bridges as Static Routers (SSOT) vs. State Duplication
- **Context**: Embedding project summaries (stack, status, and next-step snapshots) inside bridge files (`.cursorrules`, `copilot-instructions.md`, `CLAUDE.md`, etc.) causes silent drift when contracts are edited in the IDE and induces the "lazy LLM shortcut" (skipping reading `PROJECT.md` and `CURRENT_STATE.md`).
- **Validated Pattern**: All 7 bridges must be generated from a single source (`scripts/bridge-templates.js`) with an identical governance body, acting strictly as **static routers and rule constitutions** (with a mandatory read gate pointing to the real contracts) without duplicating dynamic project state.

### Lesson: Multi-Stack Dependency Filtering (NuGet `packages/` vs. Monorepos), Avoiding `.gitignore`, and SSOT Brownfield Onboarding
- **Context**: Classic `.NET Framework` (`packages.config`) solutions extract third-party NuGet packages into `packages/<Package>.<Version>/` containing upstream Microsoft `README.md` / `PACKAGE.md` files with broken relative GitHub links, causing false positives in `doctor.js`, noise in the 3D Graph, bloated `/backup` dossiers, and wasted MCP file slots. Conversely, blindly ignoring `packages/` would hide authored Monorepo packages (`packages/web-ui`), and reading `.gitignore` to hide files from the Second Brain would hide `projects/*` (at the root) or local private AI notes intentionally gitignored by corporate developers. Furthermore, developers may either link external folders (`isSymbolicLink()`) or copy/clone existing repositories directly into `projects/<name>/` (`!isSymbolicLink()`).
- **Validated Pattern**:
  1. **Single Source of Ignore Rules (`scripts/fs-ignore.js`)**: Share one deterministic filter across `doctor.js`, `scan-vault.js` (`ignoreBackups: false`), `project-healer.js`, `brain-mcp.js`, `server.js` (`/backup`, `countFiles`, and `O(1)` `shouldIgnoreWatchPath`), and `governance-advanced.js` (including `packages.config` support). For ambiguous folder names (`packages/`, `env/`, `Library/`, `deps/`), enforce a **dual lock**: never ignore folders containing authored manifests/source (`package.json`, `*.csproj`, `src/`) and require technical package/engine signatures. Never use `.gitignore` to hide vault documents — support explicit `.brainignore` while protecting canonical contracts.
  2. **Unified Brownfield Onboarding SSOT (`scripts/project-linker.js`)**: Never duplicate project linking/bootstrap code across the Cockpit UI (`POST /api/projects/link`), CLI (`link-project.js`), and auto-detection of folders placed directly in `projects/<name>/` (`!isSymbolicLink()`). All three must call `bootstrapExistingProject()`, respecting active `.git/*.lock` files, a 2.5s watcher stabilization window, custom contract subfolders, and never resurrecting deleted bridges once `PROJECT.md` + `CURRENT_STATE.md` exist.
  3. **Legacy Repo Markdown Isolation & Linear CommonMark Parser (`scripts/markdown-links.js`)**: Never allow multiline `[label](dest)` matches, validate `` [`FILE.md`](./link.md) `` while keeping full inline-code spans `` `[example](./ignore.md)` `` untouched, and never auto-edit non-governance `.md` files inside existing code repositories.

---

## 🗄️ Specific Lessons Archive
- [Audiovisual Performance & UI Lessons (MP4, GOP & Compositor)](archive/video-and-ui-lessons.md)
