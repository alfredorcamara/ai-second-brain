# AI Second Brain — Current State

> Last updated: 2026-12-26

## Framework Status: 🟢 Operational (v1.7.7 · 3D Neural Graph: Spotlight, LOD, Architectural Mode & 3D Easter Egg)
- **Enhanced 3D Neural Graph (`docs/brain-ui/neuron-graph.js`, `style.css` & `easter-eggs/space-battle/space-battle.js`)**: **click Spotlight mode** (~88% background dim, floating bar with clickable mini-breadcrumb and `↑`/`Backspace` step-up, `Esc`/empty-click exit, and auto-orbit pause), **4-tier hierarchical label LOD + 2D screen-space anti-collision** (showing only primary anchors at 100% zoom and revealing deep subfolders on zoom/hover/Spotlight), **tier-calibrated additive halos** preserving the unified organic interconnected brain aesthetic, contextual **`🔮 ← Back to Graph`** button in the document reader (restoring exact camera & Spotlight), **crisp architectural `🪐 Spheres` mode (key `N`)** with Fresnel lighting and pure layer colors, bilingual **collapsible `? Shortcuts` card**, and an **isolated 3D voxel Deep Space Dogfight Easter Egg** (lazy-loaded at zoom OUT `≤ 35%`, muted-by-default Web Audio synth, and hyperspace warp-out on return).
- **Local Zero-Trust Hardening, Deterministic Proactive Governance & Anti-Poisoning Memory Quarantine (ADR-G015)**:
  - **Local Zero-Trust Surface (`server.js`, `docs/brain-ui/vault.js` & `scripts/secret-sanitizer.js`)**: dual-stack loopback-only binding (`127.0.0.1` / `::1`, preserving TeamViewer and `start-brain.bat` port reuse via `/api/health`), `Host` (anti-DNS Rebinding) and `Origin`/`Sec-Fetch-Site` validation, ephemeral `X-Brain-Token` with transparent Cockpit auto-refresh, static dotfile leak guard (`/.env`), strict `open-file`/`open-folder`/`open-ide` containment using shell-free `execFile`, and universal credential sanitization without Git SHA false positives.
  - **0-Token Proactive Governance Sentinel (`scripts/governance-alerts.js` & `scripts/governance-advanced.js`)**: 5 deterministic detectors delivered both in the Cockpit (1-click resolution, audited dismissal reasons, and pause/resume kill switch) and inside MCP `get_project_context` (Top 3 structured metrics, zero raw external commit messages, and 100% read-only `PROJECT.md`): `STALE_CURRENT_STATE`, `UNLOGGED_ACTIVE_DAYS`, `ADR_STACK_DRIFT` (optional `stack_allow`/`stack_forbid` metadata auto-filled by Grill Studio with zero fabrication), `CROSS_PROJECT_LESSON`, and `MEMORY_HYGIENE_AGING`.
  - **Anti-Poisoning Memory Quarantine (`scripts/memory-quarantine.js` & `scripts/audit-log.js`)**: `propose_lesson` MCP tool staging developer-correction lessons strictly in `.brain-telemetry/quarantine/`, prompt-injection & Unicode tag smuggling detection, `[status: unreviewed]` IDE session review queue, `[REFERENCE DATA ONLY]` MCP boundary framing, and an append-only `.brain-telemetry/audit.jsonl` trail.
  - **Deterministic Okapi BM25 + Bilingual PT ⇄ EN Glossary Search (`scripts/bm25-bilingual.js`)**: field-boosted BM25 + 24 technical PT/EN concept clusters + dynamic `GLOSSARY.md` harvesting in `<10ms`, zero npm dependencies, and 100% compatibility with Groq Cloud.
- **Visual Cockpit**: Executive dashboard with **Clean Cards + Compact List (`⊞ Cards ⇄ ☰ List`)**, Markdown reader, 3D Neural Graph (Three.js), **AI Economy & Consumption Dashboard** (local BYOK FinOps with `🟢 Meas. + 🟡 Est.` badges, automatic IANA local-timezone grouping and `Today` filter, **live Quota Health meters with 1-minute auto-reset countdown to 100%**, adaptive SVG charts, responsive `?` help and `⚙️ Prices, Budget & Cache` modals with **hardened live USD→BRL exchange rate via `/api/usage/fx-rate`**, clickable Explorer links for `.brain-telemetry/cache/` and `config/ai-pricing.json`, filterable Recent Activity feed, CSV export, and persistent cache), **Solution Docs linked to all 16 bilingual blog articles** + clickable `AI Second Brain ↗` portal link, **compact responsive topbar** for laptop viewports, full AI bridge management, and interactive modal shielding.
- **Universal IDE Integration (Local MCP + ACP Proxy)**:
  - **Local MCP Server (`scripts/brain-mcp.js`, zero dependencies, JSON-RPC 2.0 over `stdio`)**: works even with the Cockpit closed, exposing 6 tools (`get_project_context`, `search_brain`, `get_research_summary`, `check_decision_gate`, `log_dev_session`, `propose_lesson`) across **GitHub Copilot (VS Code & Visual Studio Pro)**, **Claude Code**, **Antigravity** (`~/.gemini/config/mcp_config.json`), **Cursor AI**, **Windsurf**, **Cline / Roo**, and **Universal Standard**.
  - **Transparent ACP Proxy (`scripts/brain-acp-proxy.js`, zero dependencies)**: `stdio` wrapper for the **Agent Client Protocol (ACP)** tracking real coding tokens and costs (`🟢 Measured`, zero prompts/code stored).
- **Unified Test Suite (`npm test` → `scripts/run-tests.js`)**: automatically executes all 14 checks (`test-ai-error-jev.js`, `test-ask-brain-resilience.js`, `test-brain-acp.js`, `test-brain-mcp.js`, `test-bridge-health.js`, `test-governance-alerts.js`, `test-memory-quarantine.js`, `test-phase4-advanced-governance.js`, `test-project-healer.js`, `test-search-relevance.js`, `test-security.js`, `test-usage-ledger.js` plus MCP/ACP `--self-test`).
- **Project Contract Self-Healer & AI Bridge Health (`scripts/project-healer.js` & `scripts/bridge-templates.js`)**: deterministic protection against naming drift, broken links, fabricated placeholders in `## Links & Governança`, and miscased contract paths inside AI bridges (`.clinerules`, `.cursorrules`, `AGENTS.md`, etc.), paired with a 0ms 3-state Bridge Health Inspector (`✓` / `↻` / `⚠️`), automatic `./` prefix detection for external linked repos, and 1-click active bridge upgrades preserving developer custom sections.
- **Bilingual Engine**: Instant dynamic switching between Portuguese and English backed by a protected `.locales/` vault.
- **Universal AI Gateway (BYOK)**: Provider-agnostic support for Google Gemini, Groq Cloud, OpenAI, Anthropic Claude, OpenRouter, and local Ollama, with deterministic AI error triage (`AiErrorDecisionProvider`) and smart `autoRetry`.
- **Autonomous Research Lab**: Living Prompt versioning, 2-layer decomposition (`knowledge/` and `actionable/`), Orbital SVG auto-retry countdown (`AiAutoRetryManager`, ADR-G014), and 100% bilingual generation.
- **Dual-Mode Quickstart & Session Capture**: Express setup (50ms), guided Grill Studio (`RulesDecisionProvider`), and Git-assisted Session Capture with mandatory human review.
- **Ask the Brain**: Global BM25 bilingual search (`Ctrl+K`) with wide responsive 2-column source cards, direct source citations, Zero Fabrication, Stage-1 preservation, and Stage-2 auto-retry.

## Workspace Structure

| Directory | Role | Status |
|---|---|---|
| `.agents/rules/` | Universal governance rules (AI, Security, Docs) | ✅ Agnostic |
| `.agents/skills/` | Reusable workflows on demand | ✅ 9 active skills |
| `knowledge/` | Knowledge base on AI, Architecture, and Security | ✅ 100% universal |
| `projects/` | Projects connected by the developer | 🟢 Supports Greenfield & Brownfield |
| `memory/` | Platform continuity memory | ✅ Operational |
| `templates/` | Templates for new projects, specs, and ADRs | ✅ Available |
| `docs/` | Official architecture and operational manuals | 📘 7 consolidated guides |
| `docs/brain-ui/` | Interactive web portal for visualization and governance | 🚀 Modern Cockpit |
| `scripts/` | Infrastructure utilities and native AI clients | ⚡ Zero dependencies |

## Platform Session History
The detailed history of engineering sessions and platform evolution is archived at:
- [Historical Session Archive](sessions/2026-10-historical-sessions.md)
