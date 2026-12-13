# AI Second Brain — Current State

> Last updated: 2026-12-13

## Framework Status: 🟢 Operational (v1.6.1)
- **Visual Cockpit**: Executive dashboard with **Clean Cards + Compact List (`⊞ Cards ⇄ ☰ List`)**, Markdown reader, 3D Neural Graph (Three.js), **AI Economy & Consumption Dashboard** (local BYOK FinOps with Measured vs. Estimated badges, local-timezone `Today` filter, adaptive SVG charts, contextual `?` help modals, USD⇄BRL, CSV export, and persistent cache), **compact responsive topbar** for laptop viewports, full AI bridge management, and interactive modal shielding.
- **Bilingual Engine**: Instant dynamic switching between Portuguese and English backed by a protected `.locales/` vault.
- **Universal AI Gateway (BYOK)**: Provider-agnostic support for Google Gemini, Groq Cloud, OpenAI, Anthropic Claude, OpenRouter, and local Ollama, with deterministic AI error triage via the JEV Engine (`AiErrorDecisionProvider` in `scripts/ai-error-decision-provider.js`) and **smart auto-retry policy (`autoRetry`)** for recoverable failures (TPM/OTPM, 429 rate limits, 5xx, timeouts, and network blips).
- **Autonomous Research Lab**: 2-layer decomposition (`knowledge/` and `actionable/`), incremental `_meta.json` persistence with disk/UI reconciliation and seamless partial-failure resume (`⚠️ Partial`), **smart Orbital SVG countdown & safe auto-retry (`AiAutoRetryManager`, ADR-G014)** with pause/try-now controls and progress-based anti-loop cap (3 consecutive failures without progress, resetting on each real forward step), small-model resilience (`parseJsonLoose` + auto-repair + minimum-output validation), actionable failure diagnostics (credits/quota/context/model), and 100% bilingual generation (PT ⇄ EN).
- **Dual-Mode Quickstart**: Express setup (50ms) and guided technical interview with JEV engine (`RulesDecisionProvider`).
- **Session Capture**: Intelligent Git-assisted session logging with mandatory human-in-the-loop review.
- **Ask the Brain**: Global semantic search (`Ctrl+K`) with source citations and Zero Fabrication.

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
