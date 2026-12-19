# Changelog — AI Second Brain

Todas as alterações notáveis neste projeto serão documentadas neste arquivo.

O formato é baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.0.0/),
e este projeto adere ao [Versionamento Semântico (SemVer)](https://semver.org/lang/pt-BR/).

---

## [1.7.3] — 2026-12-19

### 🧭 Topbar Breadcrumbs Inteligentes (`•••`) & Explorador Contextual de Pastas
- **Breadcrumbs em Linha Única (`docs/brain-ui/app.js`, `style.css`)**: fim da quebra em 2 linhas e blindagem total dos botões da direita (`flex-shrink: 0`), raiz compacta **`🧠`**, âncora no nome do projeto, menu flutuante **`•••`** com indentação hierárquica e selo de destino (`Painel`, `Projeto`, `Research Lab`, `Pasta`) e botão **`📋`** de copiar caminho.
- **Roteamento de Pastas & Explorador Contextual (`navigateTo`, `showGenericPage`)**: corrigido bug em que clicar em pastas abria o 1º `.md` via `_fuzzyFindFile()`; pastas estruturais abrem suas telas nativas no Cockpit e subpastas abrem o novo **Explorador de Pasta** com separação de subpastas/arquivos, botão **`← Voltar`** e destaque **`👁️ Lido agora`**.

### 🧠 Modal "Pergunte ao Cérebro" Amplo, Proporcional & Grid 2 Colunas
- Proporção unificada `min(1280px, 90vw)` × `min(86dvh, 900px)` desde a abertura (com adaptação automática para notebooks `1366×768` / escala 125%), estado vazio centralizado verticalmente, fontes citadas em **grid de 2 colunas** (`> 1080px`) e reset automático de rolagem a cada nova pergunta.

---

## [1.7.2] — 2026-12-18

### 🧠 Pergunte ao Cérebro — Diagnóstico JEV, Relógio Orbital SVG & Retomada da Etapa 2 (ADR-G014)
- **Preservação da Etapa 1 & Retomada Direta na Etapa 2 (`scripts/brain-search.js`, `server.js`, `docs/brain-ui/app.js`)**:
  - Falhas de IA em `POST /api/brain/ask` agora passam pelo Motor JEV (`formatAiErrorResponse`), preservam 100% das fontes já encontradas no cofre (`partialSources`) e exibem o **Relógio Orbital SVG (`AiAutoRetryManager`)** com contagem regressiva, **`🔄 Tentar Agora`**, **`⏸ Pausar / ▶ Retomar`** e retomada direta da Etapa 2 sem refazer a busca.
  - Erros de ação humana (sem créditos `402`, chave inválida `401`) exibem causa clara e botão para trocar modelo/provedor sem entrar em loop.
  - Nova suíte automatizada `scripts/test-ask-brain-resilience.js`.

### 🛡️ Auto-Cura da Seção `## Links & Governança` & Blindagem do Quickstart
- **`scripts/project-healer.js`**: remove automaticamente placeholders e links inventados dentro de `## Links de Governança` (`/docs/api-spec`, `/projects/...`, `[URL_DO_REPO]`, `[Link Interno]`, `https://github.com/org/...`), preserva URLs reais e garante automaticamente os links oficiais existentes no disco (`CURRENT_STATE.md`, `ARCHITECTURE.md`, `LESSONS_LEARNED.md`, `DECISIONS/`, `MEMORY/sessions/`).
- **`scripts/quickstart-grill.js` & Regras**: prompts blindados para gerar apenas links reais + `healProject()` no commit de novos projetos + seção `## Links & Governança` marcada como protegida nas regras universais.

---

## [1.7.1] — 2026-12-18

### 🛡️ Auto-Cura de Contratos de Projetos & Resiliência do Doctor (`scripts/project-healer.js`)
- **Project Contract Self-Healer (`scripts/project-healer.js`)**:
  - Normaliza automaticamente nomes de arquivos contratuais criados/renomeados erroneamente por agentes de IA em `projects/<nome>/` (ex.: `currentState.md` → `CURRENT_STATE.md`, `architecture.md` → `ARCHITECTURE.md`) via rename seguro em 2 passos (compatível com NTFS/macOS case-insensitive) e com guarda contra sobrescrita em caso de conflito.
  - Corrige automaticamente links quebrados ou com capitalização/barra divergente (`./currentState.md`, `./architecture.md#sec`, `.\lessonsLearned.md` → `./CURRENT_STATE.md`, `./ARCHITECTURE.md#sec`, `./LESSONS_LEARNED.md`), verificando capitalização exata no disco (`existsWithExactCase`) e preservando blocos fenced (```` ``` ````) e código inline (`` `...` ``).
  - Nunca apaga nem sobrescreve links para caminhos inexistentes — exibe sugestões parciais seguras e o bloco estruturado **`🤖 INSTRUÇÃO PARA AGENTES DE IA`** no output do `doctor`.
- **Execução Automática no Uso Diário (`server.js`, `scripts/doctor.js`, `package.json`)**:
  - Roda automaticamente no boot do Cockpit (`npm start`), em tempo real no File Watcher (`healProjectFileEvent`, O(1) com trava anti-loop) e por padrão no `npm run doctor` (com `npm run doctor:fix` e modos `--check-only` / `--no-fix`).
  - Removido falso positivo de `topVersionTag` em `scripts/doctor.js` e `scripts/sync-version.js` e adicionada `target/` em `ignoredFolders`.
- **Prevenção Universal & Testes**:
  - Regra de integridade de links e nomenclatura exata em `SCREAMING_SNAKE_CASE` propagada para `.agents/rules/04-documentation.md` e todas as regras de IDEs (`AGENTS.md`, `GEMINI.md`, `CLAUDE.md`, `.cursorrules`, `.github/copilot-instructions.md`, `.windsurfrules`, `.clinerules`) + nova suíte automatizada `scripts/test-project-healer.js` (7 cenários).

---

## [1.6.1] — 2026-12-13

### ⏱️ Auto-Retomada Inteligente com Relógio Orbital SVG & Budget por Progresso (ADR-G014)
- **Política Determinística `autoRetry` no Motor JEV (`scripts/ai-error-decision-provider.js`)**:
  - Classificação em 0ms / zero tokens com contrato estruturado `autoRetry` (`enabled`, `seconds`, `maxAttempts`, `source`, `reason`), priorizando o cabeçalho real `Retry-After` do provedor (teto seguro de `120s`) e aplicando janelas calibradas por categoria: **TPM/OTPM (`45s`)**, **Rate Limit 429 (`30s`)**, **Provedor 5xx/529 (`20s`)**, **Rede (`15s`)** e **Timeout 408 (`10s`)**.
  - Erros que exigem ação humana (`NO_API_KEY`, `AUTH_ERROR`, `INSUFFICIENT_CREDITS`, `QUOTA_EXHAUSTED` diária, `MODEL_NOT_FOUND`, `WEAK_MODEL_OUTPUT`, 413 puro e `OLLAMA_OFFLINE`) mantêm `autoRetry.enabled = false`.
- **Relógio Orbital HUD & Gerenciador `AiAutoRetryManager` (`docs/brain-ui/app.js` e `style.css`)**:
  - Cronômetro circular SVG puro (zero dependências) com arco regressivo luminoso, ponto orbital animado, transição cromática nos últimos 5s, `tabular-nums`, suporte a `prefers-reduced-motion` e botão **`🔄 Tentar Agora (Xs)`** com barra viva sempre clicável.
  - **Budget de retentativas baseado em progresso real (`recordProgress`)**: teto anti-loop de 3 falhas consecutivas **sem avanço** — qualquer novo arquivo efetivamente gravado (`!info.reused`) ou etapa concluída zera o contador para `0/3`, permitindo que pesquisas longas em planos gratuitos concluam de ponta a ponta.
  - **Controle total e blindagem de ciclo de vida**: `Pausar/Retomar`, registro interno de ações (`registeredActions`, imune a aspas nos tópicos), pausa automática ao abrir Configurações de IA ou `#aiErrorModal`, tolerância de montagem assíncrona (`400ms`), autolimpeza ao fechar modais e **limpeza automática do alerta vermelho do topo (`clearAiInferenceError()`)** após recuperação bem-sucedida.
- **Documentação, Memória & Testes**:
  - Registrada **ADR-G014** em `decisions/GLOBAL_DECISIONS.md` e novas lições em `memory/lessons-learned.md` (incluindo proteção contra truncamento >500 KB em diffs), com paridade bilíngue em `.locales/pt/`, `.locales/en/` e `vault-locales.js`.
  - Suíte unitária `scripts/test-ai-error-jev.js` expandida cobrindo todas as regras de `autoRetry` (15/15 aprovados).

---

## [1.6.0] — 2026-12-10

### 💚 Painel de Consumo & Economia de IA (FinOps Local · Zero Admin Key)
- **Ledger Local de Telemetria (`scripts/usage-ledger.js` e `scripts/ai-pricing.js`)**:
  - Gravação local 100% privada em `.brain-telemetry/usage-AAAA-MM.jsonl` (ignorado pelo `.gitignore`) contendo **apenas metadados numéricos** (provedor, modelo, etapa, tokens, custo estimado e horário — zero prompts, zero código-fonte).
  - Tabela editável de preços de referência em `config/ai-pricing.json` + captura automática de preços dinâmicos do OpenRouter + custo `$0,00` para Ollama local e modelos `:free`.
  - Separação transparente entre economia **🟢 Medida** (acertos de cache de memória/disco e reaproveitamento de arquivos `.md` no Research Lab via frontmatter `tokens:`) e **🟡 Estimada** (decisões JEV em 0ms e contexto cirúrgico no *Pergunte ao Cérebro*), além do indicador de **🛟 Falhas recuperadas automaticamente** (sem inflar valores em dinheiro).
- **Cache Persistente em Disco & Alerta de Orçamento Mensal (`scripts/ai-gateway.js`)**:
  - Cache persistente opcional em `.brain-telemetry/cache/` (ativável/desativável na UI e com botão *Limpar Cache*) para manter a economia de tokens mesmo após reiniciar o servidor.
  - Alerta configurável de orçamento mensal (aviso visual ao atingir 80% do teto definido em USD).
  - Telemetria de cota compatível com **qualquer API Key comum** (sem exigir Admin Key): leitura de cabeçalhos `x-ratelimit-*` / `anthropic-ratelimit-*` e saldo da chave como bônus quando OpenRouter estiver ativo (`/api/v1/key`).
- **Nova Aba `💚 Economia de IA` no Cockpit (`docs/brain-ui/`)**:
  - 4 KPIs no topo (Consumido, Custo Estimado, Economizado e Eficiência do Cérebro em donut SVG), gráfico diário SVG (Consumo vs. Economia), breakdown por estratégia, card de Saúde da Cota, tabela por provedor/modelo, feed de atividade recente, filtros (período com **`Hoje` / `Today`** em horário local, 7d, 30d padrão, 90d e todo o histórico; projeto; provedor), toggle `USD ⇄ BRL` (taxa manual), exportação CSV, modal *Como calculamos* e atualização ao vivo via SSE (`usage-updated`).
  - Mini-widget de consumo/eficiência na barra superior (`💚 86.7k · 93%`) e resumo de tokens/reaproveitamento ao finalizar pesquisas no Research Lab.
  - **Redesign Compacto e Responsivo da Topbar (`index.html`, `style.css`, `vault.js`, `app.js`)**: remoção da pílula redundante de versão no topo (preservada no rodapé da sidebar), conversão de *Ao Vivo (Disco)* e *Conectar Pasta* em botões-ícone `32×32px` no mesmo padrão visual do Grafo 3D com tooltips bilíngues dinâmicos, divisor vertical separando Ações de IA de Utilidades, preservação de `🌐 PT | EN` e breakpoints responsivos (`1360px`, `1200px`, `1060px`) para notebooks.
  - **Lista de Projetos Clean + Toggle `⊞ Cards ⇄ ☰ Lista` (`index.html`, `app.js`, `style.css`, `cockpit-i18n.js`)**: cards enxutos sem redundância visual (caminho `projects/<pasta>/` no tooltip, barra fina de governança + 4 mini-chips clicáveis em uma única linha, rodapé unificado com ações sutis e `Abrir →`) e modo alternativo de **Lista Compacta** tabular (colunas alinhadas para Projeto, Stack `fit-content`, Status com indicador integrado, Governança, Métricas e Ações) com preferência salva em `localStorage`.
  - Vitrine interativa adicionada à Demo pública (`demo-mode.js` e `demo/index.html`).
- **Correção & Testes**:
  - **Sincronização de Estado & Resumabilidade no Research Lab (`scripts/research-engine.js`, `server.js`, `docs/brain-ui/app.js`)**: persistência incremental de `meta.generatedFiles` a cada arquivo salvo/reaproveitado, re-scan do Vault + broadcast SSE mesmo em falha parcial, reconciliação disco + `_meta.json` com fetch fresco ao abrir *Subtópicos & Arquivos* e ao retomar/recalcular (pré-marcando `✅ Já no disco`), além de badge `⚠️ Parcial (X/Y)` e botão `▶️ Retomar Pesquisa` no card.
  - Corrigido bug em `scripts/locale-docs-manager.js` (`aiGateway.callChatCompletion` ➔ `aiGateway.chatCompletion`) na tradução de arquivos customizados com IA.
  - Adicionada suite unitária `scripts/test-usage-ledger.js` (incluindo filtro `period='today'` no fuso horário local).

---

## [1.5.9] — 2026-12-10

### 🛡️ Classificador Unificado de Erros de IA (Motor JEV) & Research Lab Bilíngue (PT ⇄ EN)
- **Motor JEV de Triagem de Erros de IA (`scripts/ai-error-decision-provider.js`)**:
  - Criado `AiErrorDecisionProvider extends IDecisionProvider` (0ms, zero tokens, 100% determinístico) para classificar erros de provedores de IA em regras auditáveis (`JEV-ERR-CREDITS-402`, `JEV-ERR-QUOTA-DAILY`, `JEV-ERR-RATE-LIMIT-429`, `JEV-ERR-CONTEXT-413`, `JEV-ERR-WEAK-MODEL-JSON`, `JEV-ERR-WEAK-MODEL-EMPTY`, `JEV-ERR-AUTH-401`, `JEV-ERR-MODEL-404`, `JEV-ERR-PROVIDER-5XX`, `JEV-ERR-NETWORK-OLLAMA`, `JEV-ERR-TIMEOUT-408`).
  - Mensagens amigáveis, títulos e sugestões de ação sempre resolvidos no idioma configurado no projeto (**PT** ou **EN**), sem vazar mensagens cruas em inglês das APIs externas.
- **Resiliência para Modelos Menores & Auto-Ajuste de `max_tokens` (`scripts/ai-gateway.js` e `scripts/research-engine.js`)**:
  - **Auto-ajuste automático de `max_tokens`**: quando o provedor rejeita a chamada por limite de tokens de saída por minuto (`OTPM` / `reduce max_tokens`, ex.: `Limit 1000, Requested 3500` em planos gratuitos como Groq), o Gateway detecta o limite informado pela API e reenvia automaticamente com `max_tokens` reduzido (~92% do teto, mínimo 256), concluindo a síntese sem interromper a pesquisa nem exigir créditos pagos.
  - `decomposeResearchTopic` atualizado para usar `parseJsonLoose`, validação estrutural e **1 tentativa automática de reparo** antes de sinalizar falha de capacidade do modelo (`WEAK_MODEL_OUTPUT`).
  - `synthesizeSubtopic` e `refineResearchPrompt` validam conteúdo mínimo para impedir gravação de arquivos `.md` vazios ou truncados.
  - Limpeza automática de metadados de erro antigo (`lastError`, `lastErrorCode`, `lastRuleId`, `failedAt`) no `_meta.json` quando a pesquisa é concluída com sucesso.
- **Geração de Conteúdo 100% Bilíngue no Research Lab (`scripts/ai-gateway.js`, `scripts/research-engine.js`, `server.js`)**:
  - `SYSTEM_PROMPTS` (`refinePrompt`, `decompose`, `synthesizeSubtopic`), prompts de usuário, `OVERVIEW.md` inicial/consolidado, frontmatter (`language`), rodapés e eventos SSE respeitam o idioma ativo do projeto (`brain.config.json` / `X-Brain-Lang`).
- **UX de Erros Acionáveis no Cockpit (`docs/brain-ui/app.js` e `docs/brain-ui/index.html`)**:
  - Cards de diagnóstico amigáveis nos fluxos de Refinar Prompt, Decompor, Re-decompor e Síntese em Tempo Real, com botões diretos **`⚙️ Trocar Modelo / Provedor`** (modal `#aiSettingsModal` elevado para `z-index: 10080`) e **`🔄 Tentar Novamente`**, além de bloco recolhível com detalhes técnicos (`ruleId`, `errorCode`, erro bruto).
  - Parada automática do spinner no card ativo (`.live-active` ➔ `⚠️ Interrompido` / `⚠️ Interrupted`) quando a síntese falha no meio da execução.
  - `showAiErrorModal`, `renderAiSettingsQuotaBanner` e `testCurrentAiConnection` unificados ao payload JEV e bilíngues (PT ⇄ EN).
- **Testes Unitários (`scripts/test-ai-error-jev.js`)**:
  - Suite determinística cobrindo 13 cenários de erro de IA em PT e EN, `formatAiErrorResponse`, `parseJsonLoose` e `SYSTEM_PROMPTS` bilíngues.

---

## [1.5.8] — 2026-11-17

### 🎨 UX/UI do Objetivo do Projeto & Reconhecimento Seguro de Tags Inline
- **Renderização Rica de Tags Legítimas (`<strong>`, `<b>`, `<em>`, `<i>`, `<code>`, `<br>`) no Card de Visão Geral (`app.js` e `style.css`)**:
  - O card **Objetivo do Projeto** agora reconhece e renderiza tags HTML legítimas de formatação lado a lado com Markdown inline (mantendo proteção contra XSS e preservando o arquivo `.md` intacto no disco para visualização e edição).
  - **Pílulas de Destaque Semântico (*Tech & Domain Highlights*)**: termos em negrito/código recebem realce visual de alto contraste para leitura dinâmica instantânea.
  - **Hierarquia em 2 Camadas**: separação visual automática entre a **Proposta de Negócio** (lead principal) e o **Resumo Técnico/Arquitetural** (`⚙️`).
- **Input Limpo na Edição Rápida com Preservação de Tags no `.md`**:
  - Ao abrir a **Edição Rápida**, o campo `<textarea>` (com altura duplicada para melhor leitura) exibe o texto limpo sem poluição de tags `<strong>`, preservando automaticamente as tags originais no `PROJECT.md` ao salvar.
  - **Seletor Padronizado de Stack Tecnológica**: o campo de Stack na Edição Rápida agora exibe a mesma caixa de seleção categorizada do Quickstart Studio (incluindo suporte a stack personalizada).
- **Redesign de UX/UI das Pontes de IA para IDEs & Árvore da Sidebar (`app.js` e `style.css`)**:
  - **Grid Uniforme de 2 Colunas (Ativas no Topo)**: pontes instaladas (`✓`) sobem automaticamente para o topo do grid, exibindo nome da ferramenta + arquivo em `<code>`, ações compactas no cabeçalho, campo de prefixo sob demanda (`📁 Prefixo ⚙️`) e botão de ajuda `?` em dourado cintilante.
  - **Alinhamento da Sidebar**: pastas de projetos alinhadas na mesma coluna vertical de `📖 Guia de Projetos`, ganhando +24px de espaço útil para títulos.
- **Extração de Stack Resiliente a HTML Inline (`app.js` e `server.js`)**:
  - Reconhece stacks escritas com tags `<strong>` em prosa (ex.: *"desenvolvido em `<strong>Node.js</strong>` com `<strong>TypeScript</strong>`"* ➔ `Node.js / TypeScript`) e fallback no `CURRENT_STATE.md`.

## [1.5.7] — 2026-11-17

### 🧠 Identificação Semântica Universal em Todo o Ecossistema
- **Reconhecimento Expandido de Itens Definidos & Formalizados (`app.js` e `session-capture.js`)**:
  - Seções como *"O que já foi Formalizado e Especificado"*, *"Decisões Estabelecidas"*, *"Contratos Fechados"* e *"Entregas Realizadas"* agora são automaticamente mapeadas em **✓ O que já foi definido**, além de suporte a marcadores com emoji (`✅`, `✔️`, `☑️`, `☐`, `🔲`, `⏳`).
- **Hierarquia Inteligente de Marcos e Checkboxes Indentados**:
  - Tarefas com checkbox (`- [ ]` / `- [x]`) são reconhecidas em qualquer nível de indentação (ex.: aninhadas sob bullets numerados de *Marco 1*, *Fase 1*, *Sprint 1*), transformando automaticamente o item pai em rótulo de agrupamento e mantendo sub-bullets descritivos (como rotas `GET/POST`) agrupados na tarefa pai.
- **Extração Universal de Objetivo, Stack e Status no Dashboard, Workspace e Editor**:
  - Unificado o extrator resiliente entre `server.js` e `app.js` (Dashboard Geral, Visão Geral do Projeto e Editor Markdown), reconhecendo **Objetivo do Projeto** em qualquer variação de título (*Visão Geral Executiva*, *Objetivo*, *Resumo Executivo*, *Sobre o Projeto*, *Overview* ou parágrafo inicial) com formatação de negrito e código inline.
- **Sincronização com o Motor de Captura de Sessão (`scripts/session-capture.js`)**:
  - O Session Capture agora compartilha o mesmo parser semântico e marca tarefas concluídas diretamente nos checkboxes dos Marcos em `CURRENT_STATE.md` sem duplicar seções.

## [1.5.6] — 2026-11-17

### 🎯 Roadmap Ativo Inteligente & Edição Não Destrutiva do CURRENT_STATE.md
- **Parser Inteligente de Roadmap (`docs/brain-ui/app.js`)**:
  - O card **Roadmap Ativo** agora reconhece o progresso independentemente de como o `CURRENT_STATE.md` foi escrito (pela IA ou pelo desenvolvedor): checkboxes em qualquer posição (`- [x]` concluído / `- [ ]` pendente) e seções identificadas por sinônimos (`Próximos Passos`, `Roadmap`, `Marco`, `Fase`, `Sprint`, `Backlog`, `Pendências`, `To-do`, `Em andamento`, `Concluído`, `Entregue`, `Done`, etc.).
  - Subtítulos como *"Marco 1 – Fundamentos do Domínio"* (em título ou negrito) herdam a classificação da seção pai e são exibidos como rótulos de agrupamento no card.
  - Sub-itens aninhados, blocos de código e seções não relacionadas (SLA, Riscos, Políticas) são ignorados.
- **Edição Cirúrgica e Não Destrutiva**:
  - Concluir, reabrir, adicionar ou excluir passos pelo Cockpit altera apenas as linhas afetadas (marcando `[x]`/`[ ]` no próprio local), preservando integralmente o restante do documento — antes, essas ações reescreviam o arquivo inteiro e descartavam o conteúdo gerado pela IA.
- **Objetivo do Projeto**: extração da Visão Geral reconhece títulos numerados (ex.: `## 1. Visão Geral Executiva`).

## [1.5.5] — 2026-11-17

### 🐛 Correções no Quickstart Grill & Detecção Resiliente de Stack
- **Correção na Geração de Pontes do Quickstart Grill (`scripts/quickstart-grill.js`)**:
  - Corrigida referência de escopo de variável na gravação atômica (`commitProject`) que impedia a execução do motor de pontes (`writeBridges`), garantindo que projetos criados via sabatina técnica nasçam com a ponte de IA ativa configurada em `brain.config.json` (ex.: `.github/copilot-instructions.md`).
- **Garantia de Metadados e Detecção Resiliente de Stack (`quickstart-grill.js` e `server.js`)**:
  - Injeção automática da seção canônica `## Informações Gerais` com `- **Stack Tecnológica**: <stack>` no `PROJECT.md` gerado pela IA.
  - Parser resiliente em `/api/projects/:name/details` para reconhecer stack em múltiplos formatos (bullets, tabelas Markdown, texto corrido em prosa como *"desenvolvido em C# / .NET 8"* e fallback no `ARCHITECTURE.md`), eliminando a exibição indevida de "Não especificada".

## [1.5.4] — 2026-11-17

### 🧭 Governança Ativa de Pontes por Arquitetura do Sistema & Detecção de Atualizações
- **Geração Inteligente e Enxuta de Pontes na Criação de Projetos (`scripts/bridge-templates.js`)**:
  - Novos projetos (via Cockpit Web, Sabatina Técnica Quickstart Grill ou CLI `project:new`) agora nascem exclusivamente com a ponte de IA configurada como padrão no card **"Arquitetura do Sistema"** (`brain.config.json`), eliminando a poluição da raiz com arquivos órfãos de ferramentas não utilizadas.
  - Mapeamento dinâmico e suporte completo: GitHub Copilot (`.github/copilot-instructions.md`), Cursor AI (`.cursorrules`), Google Antigravity (`GEMINI.md`), Claude Code (`CLAUDE.md`), Windsurf (`.windsurfrules`), Cline (`.clinerules`) e Universal (`AGENTS.md`).
  - Flexibilidade preservada: o desenvolvedor pode adicionar ou remover pontes adicionais a qualquer momento via Cockpit Web ou CLI.
- **Feedback Visual Aprimorado no Quickstart Studio (`app.js`)**:
  - O painel de conclusão do assistente de criação agora destaca visualmente a ponte gerada, seu ícone e a IDE correspondente.
- **Checagem Automática em Tempo Real de Novas Versões (`server.js` e `app.js`)**:
  - Implementada verificação inteligente de atualizações via API pública de releases do GitHub (`/releases/latest`), com cache em memória de 1 hora para latência zero e fallback silencioso para trabalho offline.
  - Notificação proativa no Cockpit via toast e badge pulsante na barra lateral (`Atualização ⚡`) sempre que uma nova versão for publicada, com link direto para as notas e instrução para atualizar (`git pull origin main`).

## [1.5.3] — 2026-11-17

### 🎯 Usabilidade no Quickstart Studio & Resiliência Visual
- **Sabatina Técnica com IA (Grill Studio) — Ações Fixadas & Scrollbar Fluida (`style.css`)**:
  - Correção de cálculo de altura no modal para garantir que as caixas de ação do rodapé (`+ Aprofundar Sabatina` e `🚀 Gerar Contratos com IA`) permaneçam 100% visíveis, ancoradas e sem cortes no limite inferior.
  - Implementação de barra de rolagem inteligente com destaque neon/gradiente na lista de decisões arquiteturais (`#qsGrillQuestionsList`).
  - Tratamento responsivo para notebooks e monitores de alta escala (Windows 125%/150%).
- **Resiliência de Diagramas Arquiteturais SVG (`index.html`, `app.js` e `server.js`)**:
  - Remoção de query strings de versão (`?v=...`) nas tags `<img>` dos diagramas conceituais da documentação que causavam falha de arquivo não encontrado no sistema de arquivos NTFS/Windows (`file:///`).
  - Adicionado tratador resiliente de fallback `handleDiagramImgError` com suporte a múltiplos caminhos relativos e alternância de idioma.
- **AI Gateway — Governança e Estabilidade de Provedores Oficiais**:
  - Foco estrito em provedores de IA com APIs públicas e documentadas (Google Gemini, Groq Cloud, OpenAI, Anthropic Claude, OpenRouter, Ollama Local e Endpoints Customizados compatíveis).

## [1.5.2] — 2026-11-17

### 🔌 Padronização Universal de Pontes de IA (SSOT) & Gestão Completa no Cockpit
- **Motor Único de Pontes (`scripts/bridge-templates.js`)**:
  - Unificação integral da geração das 7 pontes de IA (`.github/copilot-instructions.md`, `.cursorrules`, `CLAUDE.md`, `GEMINI.md`, `.windsurfrules`, `.clinerules` e `AGENTS.md`) em todos os fluxos (`project:new`, `project:link`, Quickstart Grill e Cockpit Web).
  - **Fonte Única de Verdade (SSOT)**: As pontes atuam estritamente como roteadores e constituição estática de regras (ordem obrigatória de leitura dos 5 contratos, bloqueio de leitura, zero fabricação, proteção de stack/arquitetura, ciclo de atualização da memória e cláusula de verificação de aderência), sem duplicar stack ou estado dinâmico para evitar *drift*.
- **Gestão de Pontes no Cockpit Web (`/api/projects/:name/bridges`)**:
  - Criação individual (`+`) e exclusão segura individual (`×` no chip ou `🗑️ Excluir` na lista de contratos) e em lote (`🌐 Todas as IDEs` e `🗑️ Limpar Todas`), preservando os contratos principais protegidos contra remoção acidental.
  - Campo configurável de **Prefixo dos caminhos nas pontes** (`📁 Prefixo dos caminhos nas pontes`) para adequação imediata a repositórios satélites (ex.: `docs/second-brain/` ou `./`).
  - Indexação automática de dotfiles de ponte (`.cursorrules`, `.windsurfrules`, `.clinerules`) e `.github/copilot-instructions.md` no `scan-vault.js`, remoção do botão duplicado no cabeçalho e inclusão de `LESSONS_LEARNED.md` em `KNOWN_CONTRACTS`.

### 🛠️ Correções no Editor Integrado
- **Rolagem e Zoom no Editor Integrado (`style.css` e `app.js`)**:
  - Corrigido o cálculo de altura (`height: 100%` com `min-height: 0` no `.editor-body` e ajuste de zoom via `font-size` no modo Escrever), eliminando o corte das linhas iniciais no topo e restaurando a rolagem natural com a roda do mouse.
  - Abertura do modo de edição posicionada sempre no início do documento (linha 1).

## [1.5.1] — 2026-11-14

### 🛡️ Blindagem & Estabilidade de Modais Interativos (Zero Descarte Acidental)
- **Backdrop Estático (Static Backdrop) Universal**:
  - Modais interativos com formulários e entrada de dados do usuário (`quickstartModal`, `fileEditorModal`, `aiSettingsModal`, `askBrainModal`, `sessionCaptureModal`, `researchModal`, `promptVivoModal`, `decomposeModal`, etc.) agora possuem Backdrop Estático.
  - Clicar acidentalmente no fundo escuro ou arrastar o cursor para fora da janela do modal não causa mais o fechamento nem perda de dados.
  - Implementado feedback visual sutil de pulso/alerta (`.modal-static-shake`) indicando que o modal permanece ativo e exige ação nos botões explícitos (`✕ Fechar`, `Cancelar` ou finalização).
- **Blindagem da Tecla ESC com Confirmação Mandatória**:
  - Pressionar a tecla `ESC` em modais com trabalho em andamento ou campos preenchidos agora exige confirmação explícita do desenvolvedor antes de descartar dados.
  - No Quickstart Studio, o modal `qsConfirmExitModal` protege o progresso de configuração; no Editor Expandido de Arquivos/Specs e no AI Gateway, diálogos de segurança impedem o descarte involuntário de especificações, descrições ou chaves de API digitadas.
- **Prevenção de Submissão Prematura por Tecla Enter**:
  - Implementada a rotina `setupQuickstartFormKeyguards()` aplicada a formulários de criação e vinculação de projetos (`qsFormNew` e `qsFormLink`), prevenindo o envio prematuro do formulário ao digitar campos de texto como nome do projeto (`qsNewName`) e avançando o foco suavemente para a descrição.

## [1.5.0] — 2026-10-29

### 🌐 Internacionalização & Suporte Multilíngue Completo (PT / EN)
- **Cofre Bilíngue de Fábrica (`.locales/pt/` e `.locales/en/`)**:
  - Implementação de paridade integral (100% de cobertura) para os 44 arquivos canônicos do framework (regras, skills, agentes, guias de produto, decisões, memória inicial e templates).
  - Conteúdo em inglês técnico genuíno, fluente e revisado, preservando todas as referências cruzadas e links internos.
- **Motor CLI de Alternância Instantânea (`npm run lang:en` e `npm run lang:pt`)**:
  - Novo orquestrador CLI (`scripts/i18n-cli.js` e `scripts/locale-docs-manager.js`) capaz de alternar todos os 44 documentos do framework em menos de 30ms com validação atômica.
  - Preservação inteligente de arquivos modificados pelo usuário com sistema de backup (`.locales/backups/`) e isolamento de customizações (`.locales/user-custom/`).
- **Suporte Dinâmico no Cockpit Visual e Demo Pública**:
  - Seletor de idioma interativo em tempo real (PT 🇧🇷 / EN 🇺🇸) sem recarregar a página, com tradução completa da interface e do cofre de documentos.
  - Conjunto completo de diagramas arquiteturais renderizados em inglês (`*-eng.svg`).

### 📁 Nova Taxonomia Estrita de Documentação & Blindagem de Entrega
- **Sanitização da Raiz de `docs/`**:
  - A raiz de `docs/` agora abriga exclusivamente os 6 guias oficiais essenciais voltados para o desenvolvedor final (`COMO_UTILIZAR_O_PROJETO.md`, `GUIA_PRATICO.md`, `GUIA_TECNICO_AI_DECISION_GATE_JEV.md`, `RESEARCH_LAB.md`, `SOLUCAO_AI_SECOND_BRAIN.md`, `VALOR_E_RELEVANCIA_DO_SEGUNDO_CEREBRO.md`).
- **Isolamento Seguro de Engenharia Interna (`docs/internals/`)**:
  - Relatórios de usabilidade (Dev Journey), planos de sprint, análises de refinamento de prompt e debates internos movidos para `docs/internals/`, completamente invisíveis ao Cockpit e às IAs.
  - Registro formal da **ADR-G013** em `decisions/GLOBAL_DECISIONS.md` documentando a arquitetura do motor multilíngue e o isolamento de documentação.
- **Proteção de Distribuição via `.gitattributes`**:
  - Adicionada diretiva `export-ignore` para que qualquer download de release do GitHub ou pacote ZIP exclua automaticamente pastas de construção interna (`docs/internals/`, `memory/sessions/`, etc.), garantindo uma entrega limpa e focada no desenvolvedor.

### 🧠 Saneamento de Memória Inicial (Starter Kit Puro)
- **Memória de Sessão e Estado do Dev Limpas**:
  - `memory/current-state.md` e `memory/lessons-learned.md` sanitizados para templates prontos (~30 linhas) para receber o contexto do novo desenvolvedor.
  - Todo o histórico de sessões anteriores de desenvolvimento da ferramenta arquivado de forma segura em `memory/sessions/` e `memory/archive/`.

### 🛡️ Governança e Contratos de IA Atualizados
- Atualizadas as regras globais e contratuais (`.agents/rules/00-core.md`, `.agents/rules/04-documentation.md`, `GEMINI.md`, `AGENTS.md`, `CLAUDE.md`) com o novo Princípio 9 (Taxonomia de Documentação) e diretrizes de resposta no idioma configurado em `brain.config.json`.

---

## [1.4.2] — 2026-10-28

### 🌟 Engajamento Comunitário & Apoio Open Source
- **Toast Contextual de Apoio (Star Feedback)**:
  - Implementado `#starFeedbackToast` no Cockpit Web e na Demo Pública, ativado de forma não-bloqueante no canto inferior direito após a conclusão com sucesso do Quickstart Studio (criação ou vinculação de projeto) e na 3ª sessão de uso.
  - Regras anti-fadiga via `localStorage`: persistência das opções `⭐ Dar Estrela` e `Já dei ⭐` (nunca mais exibe) e snooze inteligente de 14 dias para `Depois` e botão fechar `✕`.
- **Canal Direto no Terminal (`server.js`)**:
  - Banner de inicialização do servidor local (`npm start` / `start-brain.bat`) atualizado para exibir link direto de estrela no GitHub.
- **Botão Fixo de Apoio na Sidebar**:
  - Novo botão de ação em ouro translúcido (`.sidebar-star-btn`) no rodapé da sidebar, posicionado logo abaixo do badge de versão para acesso contínuo e discreto.
- **Landing Page — Callout de Alta Intenção & Navbar Star**:
  - Navbar atualizada com botão `⭐ Star no GitHub` com iluminação âmbar neon.
  - Novo callout contextual (`.star-callout`) posicionado imediatamente abaixo do bloco de instalação por terminal (`git clone`), interceptando o desenvolvedor no momento exato de copiar os comandos.
  - Telemetria de conversão em `analytics.js` mapeando cliques em `quickstart_star_callout`.
- **Diretrizes para Agentes de IA & Documentação**:
- **Desacoplamento e Versionamento Dinâmico (Single Source of Truth)**:
  - Eliminação de versões hardcoded em marcação HTML no Cockpit e Demo (`#bootVersionText`, `#sidebarVersionText`, `#topVersionTag`, `#changelogModalVersionTag`).
  - O `package.json` consolida-se como a única fonte da verdade (SSOT), alimentando o endpoint `/api/system/version` e hidratando o frontend dinamicamente em tempo de execução via JavaScript e cache local.
  - Linter de integridade (`npm run doctor`) e sincronizador (`npm run version:sync`) refatorados para garantir integridade dinâmica sem poluir o código visual com strings estáticas.

---

## [1.4.1] — 2026-10-25

### ⚖️ Governança & Licenciamento
- **Transição para Functional Source License (FSL-1.1-MIT)**:
  - Adotada a licença `FSL-1.1-MIT` (Source-Available / Fair-Code) garantindo que o software permaneça gratuito e aberto para desenvolvedores, pesquisa, estudos e uso produtivo interno, com vedação explícita à exploração comercial concorrente desautorizada por terceiros.
  - Período de proteção comercial estabelecido em **4 anos** a partir do lançamento de cada versão, convertendo-se automaticamente em MIT permissivo após esse prazo.
  - Registro formal da **ADR-G012** em `decisions/GLOBAL_DECISIONS.md`.
- **Adoção de Contrato de Licença de Colaborador (CLA)**:
  - Criação do `CLA.md` e do guia de colaboração `CONTRIBUTING.md`, resguardando a propriedade intelectual e garantindo a soberania do autor para manutenção e evolução do ecossistema.

### 🎨 Design & UI/UX (Landing Page)
- **Refinamento dos Cards do Catálogo Dinâmico**:
  - Adicionado rótulo informativo sutil `Exemplos` acima dos modelos recomendados.
  - Adoção de nomes comerciais legíveis (ex.: `Llama 3.3 70B`, `DeepSeek R1 (70B)`, `Gemini 2.5 Flash`) em substituição aos IDs brutos de API, eliminando quebras indesejadas de linha.
  - Reestruturação em contêineres dedicados (`.profile-example-row`) com espaçamento vertical confortável e tipografia mono ajustada.
- **Seção Comunidade**:
  - Badge aprimorado para `COLABORAÇÃO & COMUNIDADE` e título refinado para `Construído com você.` (com paridade integral em inglês no dicionário `i18n.dict.js`).
  - Rodapé atualizado para refletir a nova licença `FSL-1.1-MIT`.

---

## [1.4.0] — 2026-10-21

### 🚀 Adicionado & Aprimorado
- **Agnosticismo Total de IA na Solução (Universal AI Gateway)**:
  - **Status Pill Interativo no Research Lab**: O pill de status da IA no hero banner (`#rlConnectedAiPill`) agora é clicável (`.rl-ai-clickable`) com micro-animação de engrenagem (`gear-spin-hover`), permitindo ao usuário abrir diretamente o modal de configurações de IA (`openAiSettingsModal()`) com 1 clique.
  - **Neutralização Universal no Cockpit e Documentação**:
    - Hero da documentação da solução (`index.html` e `demo/index.html`) atualizado para `🔬 Motor: Universal AI Gateway + SSE`.
    - No Capítulo 3 (Governança & Roteamento), novo callout explicando a camada generativa universalmente desacoplada (Groq, OpenAI, Anthropic Claude, Google Gemini, DeepSeek, OpenRouter e Ollama local offline).
    - No Capítulo 7 (FAQ Técnico), reformulação completa da pergunta sobre indisponibilidade de IA, detalhando tratamento automático de TPM/RPM (HTTP 429), backoff exponencial, troca transparente de fornecedor e independência do motor de regras AIJev.
    - Modal de Nova Pesquisa (`#btnAiRefine`): Botão "Melhorar com IA" agora reflete dinamicamente em tempo real o provedor ativo.
    - Modal de Erro (`#aiErrorProviderText`) e Terminais de Diagnóstico: Textos acoplados substituídos por designações neutras do AI Gateway.
  - **Diagramas Arquiteturais Desacoplados**:
    - `research-two-layers.svg`: Atualizado para referenciar o `Universal AI Gateway`.
    - `ai-decision-routing.svg`: Atualizado para `Universal AI Gateway + Validação`.
  - **Documentação Markdown & Vault**:
    - `RESEARCH_LAB.md`, `SOLUCAO_AI_SECOND_BRAIN.md`, `GUIA_TECNICO_AI_DECISION_GATE_JEV.md` e `decisao_groq_provider.md` revisados e neutralizados.
    - Snapshot `vault-data.js` regenerado com zero resquícios de fornecedores específicos.

### 🛡️ Corrigido
- **Acessibilidade WAI-ARIA & Ciclo de Foco em Modais (Inert Attribute)**:
  - **Prevenção da Violação Chromium (`Blocked aria-hidden because its descendant retained focus`)**:
    - Ajustado o ciclo de vida de fechamento em todos os modais da Landing Page (`#promo-video-modal-9x16`, `#feature-modal`, `#video-modal`) e gaveta de leitura Markdown (`#reader`), restaurando o foco para o elemento disparador ou executando `blur()` defensivo **antes** de atribuir `aria-hidden="true"`.
    - Adoção nativa do atributo `inert` em todos os contêineres modais quando inativos, prevenindo interações indesejadas, foco de teclado fantasma e leituras desnecessárias por tecnologias assistivas.
- **Refinamento Visual & Geométrico no Diagrama `ai-decision-routing.svg`**:
  - **Alinhamento e Camada dos Badges "SIM ➔"**:
    - Badges `SIM ➔` perfeitamente centralizados no eixo horizontal de cada decisão (`y = 195`, `y = 335`, `y = 450`).
    - Aplicação de preenchimento 100% sólido/opaco (`#06130e`, `#05121c`, `#130815`) e sombra de profundidade (`filter="url(#cardShadow)"`), garantindo que as linhas animadas passem de forma limpa e contínua **por trás/por baixo** do badge pelo centro, sem atravessar nem riscar o texto do "SIM".
  - **Enquadramento da Caixa "LLM com Governança"**:
    - Largura dos cards de resultado expandida de 260px para 285px (`x = 600`), com altura unificada em 80px.
    - Tamanho da fonte do subtítulo (`● Uso consciente: Apenas onde gera valor real`) ajustado para 9px, eliminando o transbordamento para fora da borda do card e garantindo margem interna e acabamento de alto padrão.
- **Paridade Estrita 100%**:
  - Sincronização rigorosa de todos os diagramas, templates e scripts entre `docs/brain-ui/`, `docs/brain-ui/demo/` e `docs/brain-ui/landing/`.

---

## [1.3.0] — 2026-10-21

### 🚀 Adicionado
- **Cockpit de Síntese Neural em Tempo Real (Quickstart AI Synthesis Cockpit)**:
  - Eliminação da sensação de tela congelada/opaca durante a geração dos contratos de governança.
  - Streaming de telemetria técnica via Server-Sent Events (SSE `/api/vault/events` com evento `quickstart-progress`) diretamente do motor de inferência em `server.js` e `scripts/quickstart-grill.js`.
  - Esteira visual de 4 cards interativos em pipeline (`📑 Extração de Requisitos`, `📄 PROJECT.md`, `🏗️ ARCHITECTURE.md`, `⚖️ CURRENT_STATE.md & ADR-0001`) com spinners animados, badges de status (`Pendente`, `Analisando / Gerando`, `Concluído`) e transições visuais fluidas.
  - Console de telemetria técnica integrado com exibição em tempo real de logs de execução, modelo ativo, cronômetro de elapsed time e medidor de velocidade/tokens gerados.
  - Modal expandido para `1040px` com `repeat(4, minmax(0, 1fr))` garantindo visualização 100% visível dos 4 cards sem cortes horizontais e conversão responsiva 2x2.
- **Guarda Anti-Fechamento Involuntário & Confirmação de Saída do Quickstart Studio**:
  - Isolamento de cliques acidentais no backdrop escuro via rastreamento de `mousedown` (`qsBackdropMouseDownTarget`), eliminando fechamentos fantasmas ao selecionar texto ou alternar entre campos do formulário.
  - Modal de confirmação inteligente (`#qsConfirmExitModal`) para cliques fora do modal, botão `✕` e tecla `Escape`, protegendo o desenvolvedor contra a perda de respostas da sabatina e especificações preenchidas no Passo 2.
  - Isenção automática de confirmação no Passo 3 ("Conectado!"): após clicar no botão verde *"💾 Aprovar e Criar Projeto no Disco"*, o modal pode ser concluído imediatamente sem prompt confirmatório.

### 🛡️ Corrigido
- **Resiliência a Escopo e Variáveis Globais**:
  - Blindagem da função `hasQuickstartProgress()` com checagens estritas `typeof ... !== 'undefined'`, prevenindo `ReferenceError` em qualquer cenário de ciclo de vida.
- **Paridade Estrita 100%**:
  - Sincronização rigorosa de layout, comportamento e eventos entre o ambiente local (`docs/brain-ui/`) e a versão demo (`docs/brain-ui/demo/`).

---

## [1.2.0] — 2026-10-19

### 🚀 Adicionado
- **Suporte Nativo ao Google Gemini**: Integração direta no AI Gateway (BYOK) com suporte à família `gemini-3.8-flash`, `gemini-flash-latest`, `gemini-3.5-flash-lite`, e modelos de alto contexto (1M+ tokens).
- **Curadoria e Agrupamento Semântico Dinâmico de Modelos**:
  - Classificação automática e dinâmica via API sem hardcoding em três grupos no `<select>`:
    - 🌟 *Recomendados para Arquitetura & Raciocínio*
    - ⚡ *Rápidos & Baixa Latência*
    - 🛠️ *Abertos & Código (Open-Weights)*
  - Filtro inteligente que descarta automaticamente modelos irrelevantes para engenharia de software (áudio, imagem/vídeo, transcrição, robótica, moderação, descontinuados).
- **Telemetria e Sinalização Visual de Cota Esgotada (HTTP 429 Rate Limit / Créditos)**:
  - Botão de IA na Topbar (`#btnAiGatewayModal`) passa a pulsar em vermelho (`.quota-exceeded`) imediatamente ao detectar falta de crédito ou limite por minuto em qualquer operação.
  - Banner contextual `#aiSettingsQuotaBanner` exibido com destaque dentro do modal de configurações indicando exatamente qual modelo/provedor esgotou e orientando como alternar em 1 clique.
  - Extração de cabeçalhos de taxa dos provedores (`tokensRemaining`, `requestsRemaining`, `retryAfter`) exibidos no mini-console do modal.
- **Badge de Versão, Detecção Automática de Atualizações & Modal Changelog**:
  - Badge dinâmico no Cockpit (`#versionBadgeSidebar` e `#versionBadgeTopbar`) exibindo a versão ativa (`v1.2.0`) e novidades.
  - Verificação ativa via endpoint `/api/system/version` se a cópia local está defasada em relação ao `origin/main`, ativando badge dourado pulsante (`Atualização ⚡`) e orientação de `git pull origin main`.
  - Modal interativo "O que há de novo?" (`#changelogModal`) renderizando o `CHANGELOG.md` estruturado, botão de 1 clique para copiar `git pull origin main` e link para a página oficial de releases.
  - Checagem preventiva integrada ao CLI do sistema (`npm run doctor`).
- **Pasta de Exemplos de Entrada**: Inclusão de `docs/Exemplos/` contendo casos de uso reais de requisitos complexos para teste do Quickstart e Research Lab.

### 🛡️ Corrigido
- **Desacoplamento Universal do Research Lab**:
  - Eliminados todos os textos estáticos que mencionavam a Groq Cloud na síntese em tempo real, banners de hero, métricas de latência e progresso SSE. O modal agora exibe dinamicamente o provedor ativo (ex: `GOOGLE GEMINI • SÍNTESE AUTÔNOMA EM TEMPO REAL`).
  - `scripts/research-engine.js` desacoplado do cliente legado da Groq, invocando o `aiGateway` diretamente.
  - Frontmatter dos arquivos Markdown gerados passa a persistir com fidelidade o provedor e modelo reais utilizados (`model: "gemini-3.8-flash"`, `provider: "Google Gemini"`).
- **Invalidação de Cache de Módulos no Servidor Node.js**:
  - Invalidação dinâmica de `require.cache` nas rotas do Research Lab em `server.js` para garantir que alterações no `.env` e scripts de inferência tenham efeito imediato sem necessidade de reinício manual.
- **Paridade Estrita**: 100% de sincronismo e paridade visual e funcional entre o Cockpit local ([`docs/brain-ui/app.js`](docs/brain-ui/app.js)) e o modo online ([`docs/brain-ui/demo/app.js`](docs/brain-ui/demo/app.js)).

---

## [1.1.0] — 2026-10-18

### 🚀 Adicionado
- **Suporte a HTTP 206 Partial Content (Range Requests)**: Streaming fluido de vídeos `.mp4` e `.webm` no servidor nativo Node.js com suporte a scrubbing e buffer progressivo sem download redundante.
- **Player Vertical 9:16 (Bento Grid Cinemática)**: Suporte a demonstrações em formato mobile-first/shorts com pausa automática de animações Three.js em segundo plano para economia de GPU.
- **Quickstart Studio em 3 Atos**: Fluxo progressivo de onboarding de novos projetos (Briefing → Sabatina Técnica / Grill → Contratos de Governança).

### 🛡️ Corrigido
- **Isolamento de Cliques em Cards**: Eliminação de disparo concorrente de modais em cards com múltiplos gatilhos interativos via `stopPropagation`.
- **Estabilidade Geométrica de Visualizadores de Contratos**: Compensação inversa de zoom (`calc(100% / ratio)`) eliminando faixas vazias ou encolhimento de layout em minutas extensas.

---

## [1.0.0] — 2026-10-03

### 🚀 Lançamento Inicial
- Fundação do **AI Second Brain**: plataforma agnóstica de governança e desenvolvimento assistido por IA.
- Portal Cockpit Web com visualização orbital em Grafo 3D (Three.js/WebGL).
- Research Lab de síntese autônoma em duas camadas (`knowledge/` e `actionable/`).
- Session Capture para registro estruturado de sessões com IA e git diff.
- Mecanismo "Pergunte ao Cérebro" (Spotlight `Ctrl+K`) com busca semântica estrita e Zero Fabricação.
- Regras universais, skills para agentes e linter de contratos (`npm run doctor`).
