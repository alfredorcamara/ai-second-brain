# Estado Atual do AI Second Brain

> Última atualização: 2026-12-19

## Status do Framework: 🟢 Operacional (v1.7.3)
- **Cockpit Visual**: Dashboard executivo com **Cards Clean + Lista Compacta (`⊞ Cards ⇄ ☰ Lista`)**, visualizador Markdown, Grafo Neural 3D (Three.js), **Painel de Economia & Consumo de IA** (FinOps local BYOK com selos `🟢 Medido + 🟡 Est.`, agrupamento diário e filtro `Hoje` no **fuso horário IANA automático do usuário**, **Saúde da Cota ao vivo com contagem regressiva e retorno automático a 100%**, gráfico adaptativo SVG com selo `🕒 Horário local`, modais educativos `?` e `⚙️ Preços, Orçamento & Cache` responsivos com **cotação USD→BRL ao vivo blindada via `/api/usage/fx-rate`**, links clicáveis para `.brain-telemetry/cache/` e `config/ai-pricing.json`, feed filtrável com `Mostrar mais`, CSV com `local_date`/`timezone` e cache persistente), **Documentação da Solução conectada aos 16 artigos bilíngues do Blog** + título clicável `AI Second Brain ↗` para o portal oficial, **Topbar compacta e responsiva** para notebooks, gestão completa de pontes de IA e blindagem de modais interativos.
- **Integração Universal de IDEs (MCP Local + Proxy ACP)**:
  - **Servidor MCP Local (`scripts/brain-mcp.js`, zero dependências, JSON-RPC 2.0 sobre `stdio`)**: funciona mesmo com o Cockpit fechado, expondo 5 tools (`get_project_context`, `search_brain`, `get_research_summary`, `check_decision_gate`, `log_dev_session`) para **GitHub Copilot (VS Code & Visual Studio Pro)**, **Claude Code**, **Antigravity** (`~/.gemini/config/mcp_config.json`), **Cursor AI**, **Windsurf**, **Cline / Roo** e **Padrão Universal** — com mesclagem segura, remoção cirúrgica (`showBrainConfirm`), validação real de conteúdo no disco e atualização ao vivo via SSE.
  - **Proxy ACP Transparente (`scripts/brain-acp-proxy.js`, zero dependências)**: wrapper `stdio` para o **Agent Client Protocol (ACP)** (Claude Code, Gemini CLI, Codex CLI, Zed, JetBrains) que escuta passivamente `session/update` (`usage_update`) e contabiliza **tokens reais e custo real de todo prompt de codificação** (`🟢 Medido`, zero prompts/código gravados).
  - **Modal "Conectar sua IDE"** com alternador **`MCP · Contexto & Economia` | `ACP · Consumo Real de Código`**, 3 abas (*Passo a passo*, *Arquivo JSON / Comando*, *O que é contabilizado?*) e nota de transparência sobre contas fechadas.
- **Suíte Unificada de Testes (`npm test` → `scripts/run-tests.js`)**: executa automaticamente todas as suítes `scripts/test-*.js` (`test-ai-error-jev.js`, `test-ask-brain-resilience.js`, `test-usage-ledger.js`, `test-brain-mcp.js`, `test-brain-acp.js`, `test-project-healer.js`) e `--self-test` de MCP/ACP.
- **Auto-Cura de Contratos de Projetos (`scripts/project-healer.js`)**: proteção determinística contra desvios de nomenclatura, links quebrados e placeholders inventados em `## Links & Governança` de `projects/<nome>/` — roda automaticamente no boot do `server.js`, em tempo real no File Watcher (`healProjectFileEvent`), no commit do Quickstart (`quickstart-grill.js`) e por padrão no `npm run doctor`.
- **Motor Multilíngue (Bilingual Engine)**: Alternância dinâmica instantânea entre Português e Inglês com cofre protegido em `.locales/`.
- **Universal AI Gateway (BYOK)**: Suporte agnóstico a Google Gemini, Groq Cloud, OpenAI, Anthropic Claude, OpenRouter e Ollama Local, com triagem determinística de erros via Motor JEV (`AiErrorDecisionProvider` em `scripts/ai-error-decision-provider.js`) e **política de auto-retomada (`autoRetry`)** para falhas recuperáveis (TPM/OTPM, Rate Limit 429, 5xx, Timeout e rede).
- **Autonomous Research Lab**: Explorer com busca (`/`), filtros, ordenação e alternância **`⊞ Cards ⇄ ☰ Lista`**, **Prompt Vivo · Versionamento** com modo expandido, histórico em chips restauráveis e revisão não-destrutiva de `✨ Refinar com IA` com abas + diff visual palavra-a-palavra em 0ms, decomposição em 2 camadas (`knowledge/` e `actionable/`), persistência incremental em `_meta.json` com reconciliação disco/UI e retomada transparente em falhas parciais (`⚠️ Parcial`), **contador regressivo inteligente com Relógio Orbital SVG e auto-retomada segura (`AiAutoRetryManager`, ADR-G014)** com opção de pausar/tentar agora e limite anti-loop baseado em progresso (3x consecutivas sem avanço, zerando a cada novo progresso real), resiliência para modelos menores (`parseJsonLoose` + auto-reparo + validação mínima), diagnóstico amigável de falhas (créditos/cota/contexto/modelo) e geração 100% bilíngue (PT ⇄ EN).
- **Quickstart Dual-Mode**: Criação expressa (50ms) e sabatina técnica guiada com motor JEV (RulesDecisionProvider).
- **Session Capture**: Registro inteligente de sessões via telemetria Git com aprovação humana obrigatória.
- **Pergunte ao Cérebro (Ask the Brain)**: Busca semântica global (`Ctrl+K`) com **modal fluido responsivo (`clamp(820px, 74vw, 1140px)` + modo foco `⛶ Expandir` persistido em `localStorage` e fontes em grid de 2 colunas)**, citação direta de fontes, Zero Fabricação, **diagnóstico JEV transparente (`formatAiErrorResponse`), preservação da Etapa 1 (`partialSources`) e Relógio Orbital SVG com auto-retomada direta da Etapa 2 (`AiAutoRetryManager`)**.
- **Navegação Topbar & Explorador Contextual de Pastas**: Breadcrumbs em linha única no padrão Notion/Linear/GitHub com raiz compacta `🧠`, colapso `•••` em popover hierárquico, cópia de caminho `📋`, roteamento nativo de pastas estruturais (`projects`, `<projeto>`, `RESEARCH`, `MEMORY`) e Explorador de Pasta com separação subpastas/arquivos, botão `← Voltar` e destaque `👁️ Lido agora`.

## Estrutura do Workspace

| Diretório | Papel | Estado |
|---|---|---|
| `.agents/rules/` | Regras universais de governança (IA, Segurança, Docs) | ✅ Agnósticas |
| `.agents/skills/` | Workflows reutilizáveis sob demanda | ✅ 9 skills ativas |
| `knowledge/` | Base de conhecimento em IA, Arquitetura e Segurança | ✅ 100% universal |
| `projects/` | Projetos conectados pelo desenvolvedor | 🟢 Suporta Greenfield & Brownfield |
| `memory/` | Memória de continuidade da plataforma | ✅ Operacional |
| `templates/` | Modelos para novos projetos, specs e ADRs | ✅ Disponíveis |
| `docs/` | Manuais oficiais de arquitetura e operação | 📘 7 guias consolidados |
| `docs/brain-ui/` | Portal web interativo de visualização e governança | 🚀 Cockpit Moderno |
| `scripts/` | Utilitários de infraestrutura e clientes IA nativos | ⚡ Zero dependências |

## Histórico de Sessões da Plataforma
O histórico detalhado de sessões de engenharia e evolução da plataforma está arquivado em:
- [Histórico de Sessões Anteriores](sessions/2026-10-historical-sessions.md)
