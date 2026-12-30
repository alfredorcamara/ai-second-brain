# Changelog — AI Second Brain

Todas as alterações notáveis neste projeto serão documentadas neste arquivo.

O formato é baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.0.0/),
e este projeto adere ao [Versionamento Semântico (SemVer)](https://semver.org/lang/pt-BR/).

---

## [1.7.9] — 2026-12-30

### 🛡️ Blindagem Universal Multi-Stack de Dependências, Parser CommonMark Linear & Motor Unificado de Onboarding Brownfield (SSOT)
- **Filtro Universal Multi-Stack de Dependências, Build & Cache (`scripts/fs-ignore.js`)**:
  - Fonte única compartilhada pelos 7 subsistemas do framework (`doctor.js`, `scan-vault.js`, `project-healer.js`, `brain-mcp.js`, `server.js` [`/backup`, `countFiles` e `fs.watch` `O(1)` sem I/O de disco] e `governance-advanced.js`), eliminando falsos positivos de links em pacotes de terceiros, nós intrusos no Grafo Neural 3D e na busca `Ctrl+K`, poluição em dossiês de backup e desperdício de slots de leitura no MCP.
  - **Trava Dupla para NuGet vs. Monorepos (`packages/`)**: detecta automaticamente todas as gerações de pacotes NuGet no **.NET** — `.NET Framework` clássico (`packages/<Id>.<SemVer>/` com ou sem `.nupkg`, na raiz ou em subpastas de Solution, inclusive pacotes MSBuild-only com `build/`), `-ExcludeVersion` e cache hierárquico NuGet V3 do `.NET Core / .NET 5–10` (`packages/<id>/<semver>/`) — enquanto preserva **100%** dos pacotes autorais de Monorepos (`packages/web-ui`, `packages/Core.Api` com `package.json`, `*.csproj`, `pyproject.toml`, `go.mod`, `Cargo.toml` ou `src/`).
  - **Cobertura Multi-Stack & `.brainignore` Explícito**: cobre Python (`venv`, `.venv`, `__pypackages__` e `env/` somente quando possuir `pyvenv.cfg` / `Scripts/activate`, preservando pastas `env/` de configuração), Java/Rust/Android (`target`, `.gradle`, `.mvn`, `.m2`), PHP/Go/Ruby (`vendor`, `.bundle`), iOS/macOS (`Pods`, `Carthage`, `DerivedData`, `.swiftpm`), Dart/Flutter/Elixir (`.dart_tool`, `_build`, `deps/` com `mix.exs`), Game Engines (`PackageCache`, `Library`/`Temp` apenas em projetos Unity com `Assets` + `ProjectSettings`, `Intermediate`/`Saved` com `*.uproject`), C/C++/CMake/Bazel/Zig/Haskell (`CMakeFiles`, `cmake-build-*`, `bazel-*`, `zig-cache`, `dist-newstyle`) e DevOps (`.terraform`, `.serverless`). Suporta arquivo opcional `.brainignore` na raiz do projeto sem usar `.gitignore` (preservando notas locais privadas de IA do desenvolvedor e blindando sempre os contratos obrigatórios).
  - **Governança Proativa em `.NET Framework` (`scripts/governance-advanced.js`)**: o detector determinístico `ADR_STACK_DRIFT` agora inspeciona também manifestos clássicos **`packages.config`** (`<package id="..." />`) além de `<PackageReference>` em `.csproj`.
- **Motor Unificado Brownfield SSOT & Auto-Onboarding Direto em `projects/<nome>/` (`scripts/project-linker.js`)**:
  - Unifica sem nenhuma linha de código clonada a tela de vinculação do Cockpit (`POST /api/projects/link`), o CLI (`npm run project:link`) e a **auto-adoção automática** quando um desenvolvedor copia, move ou faz `git clone` de um projeto existente diretamente dentro de `projects/<nome>/` (sem `isSymbolicLink()`).
  - Inicializa de forma idempotente e não-destrutiva (`bootstrapExistingProject`) os contratos ausentes (`PROJECT.md`, `CURRENT_STATE.md`, `ARCHITECTURE.md`, `LESSONS_LEARNED.md`), `DECISIONS/`, `MEMORY/sessions/` e a ponte de IA (`./`), com travas contra operações Git em andamento (`.git/*.lock`), janela de estabilização de `2.5s` no `fs.watch`, suporte a Linux/WSL sem watcher recursivo (`GET /api/vault`), reconhecimento de contratos em subpasta customizada (`docs/second-brain/`) também no `doctor.js`, preservação do prefixo `./` em `updateActiveBridges` e zero recriação de pontes excluídas intencionalmente pelo desenvolvedor (`🗑️ Limpar Todas`).
- **Parser CommonMark Linear & Isolamento de Markdown Legado (`scripts/markdown-links.js`, `doctor.js`, `project-healer.js`)**:
  - Novo scanner linear linha a linha (0ms, imune a ReDoS) que elimina falsos matches multilinhas, preserva exemplos inteiros em código inline (`` `[exemplo](./caminho.md)` ``), valida links clicáveis com crase no rótulo (`` [`ARQUIVO.md`](./caminho.md) ``), suporta badges clicáveis aninhados `[![Badge](./img.svg)](./doc.md)`, parênteses balanceados (`guia-(v2).md`), `<...>`, títulos `"..."`, decodificação de `%20` e protocolos externos (`vscode://`, `cursor://`, `tel:`, `data:`).
  - Em repositórios de código existentes, arquivos `.md` pré-existentes fora do escopo de governança nunca sofrem edição automática pelo `project-healer.js` e reportam links antigos quebrados como `⚠️ AVISO [REPO_MARKDOWN_BROKEN_LINK]` por padrão (ou erro bloqueante com `npm run doctor -- --strict`).
- **15 Suítes Automatizadas (`scripts/test-multistack-and-onboarding.js`)**:
  - Nova suíte de ponta a ponta integrada ao `npm test` (`15/15` verificações aprovadas no pipeline multiplataforma Ubuntu, macOS e Windows).

---

## [1.7.8] — 2026-12-30

### 🐧🍎🪟 Inicializador POSIX Multiplataforma (`start-brain.sh`) & CI Automatizado nos 3 Sistemas Operacionais
- **Inicializador Nativo para macOS e Linux (`start-brain.sh` + `.gitattributes`)**:
  - Novo script POSIX `sh` com permissão executável `100755` no Git e quebras de linha `LF` blindadas (`*.sh text eol=lf`), equivalente ao `start-brain.bat` do Windows.
  - Resolve automaticamente o diretório do workspace (mesmo em caminhos com espaços), valida a presença do Node.js e a versão mínima exigida (**Node.js 18+**) com diagnóstico amigável bilíngue (PT/EN) e inicia `server.js` preservando todos os argumentos (`--pt` / `--en`).
  - Coberto pela blindagem Zero-Trust de `/api/system/open-file` (`403` validado em `scripts/test-security.js`).
- **Pipeline de CI Multiplataforma no GitHub Actions (`.github/workflows/ci.yml`)**:
  - Execução automatizada a cada push e Pull Request em matriz cobrindo **Ubuntu (Node 18, 20 e 22)**, **macOS (Node 20)** e **Windows (Node 20)** sob privilégio mínimo (`permissions: contents: read`), `concurrency` e disjuntor `timeout-minutes: 10`.
  - Valida permissão `+x` e sintaxe POSIX de `start-brain.sh`, integridade do `npm run doctor` em Português, ciclo completo de troca bilíngue (`npm run lang:en` → `npm run doctor` → `npm run lang:pt`) em steps independentes e todas as **14 suítes do `npm test`**.
- **Documentação Bilíngue, Licença & Snapshots Sincronizados (`README.md`, `.locales/`, `CONTRIBUTING.md`, `docs/`)**:
  - Guia rápido lado a lado para **Windows, macOS e Linux** nos READMEs (PT e EN), na Landing Page oficial e nos manuais, alinhamento do badge de licença para **`FSL-1.1-MIT`**, atualização da seção MCP Local (6 tools ativas incluindo `propose_lesson`) com paridade 100% em `scripts/build-locales-content.js` e snapshots offline (`vault-data.js` e `vault-locales.js`).

---

## [1.7.7] — 2026-12-26

### 🚀 Easter Egg 3D Isolado — Batalha no Espaço Profundo (Deep Space Dogfight)
- **Módulo 100% Isolado com Lazy-Load (`docs/brain-ui/easter-eggs/space-battle/space-battle.js`, `neuron-graph.js`, `scripts/sync-demo.js`)**:
  - Carregado sob demanda (0 KB no boot normal, 0 imagens ou `.mp3` externos) exclusivamente quando o usuário afasta o Grafo Neural 3D para o espaço profundo (**zoom OUT `≤ 35%`**), sem interferir no uso diário nem poluir `scan-vault.js` / `doctor.js`.
  - **Frotas 3D procedurais em estilo voxel/blocos (Three.js)**: 2 Cruzadores Capitais em cunha detalhados (trincheiras iluminadas, baterias laterais de turbolaser, hangar ventral, ponte de comando e 7 propulsores azuis), 1 Cargueiro Corelliano acrobático (*barrel rolls* 360°), caças de asas em "X", interceptadores de painéis duplos e 1 nave de escolta biturbina.
  - **Combate Dinâmico & Responsivo**: cálculo ao vivo do frustum 3D para aproveitar toda a largura e altura de qualquer monitor, **ondas progressivas de reforços** entrando pelo hiperespaço, **rasantes próximos à câmera** com perseguições em close-up, **explosões 3D voxel** (onda de choque + destroços) e **salto para o hiperespaço** ao dar zoom de volta (`> 45%`).
  - **Áudio Sintetizado via Web Audio API**: inicia **mudo por padrão** com pílula discreta **`🔇 Som OFF / 🔊 Som ON`** no topo durante a batalha, sintetizando blasters, rasantes, dobra espacial e explosões em 3 camadas (sub-grave, bola de fogo e estalo inicial).

---

## [1.7.6] — 2026-12-26

### 🔮 Grafo Neural 3D — Modo Spotlight, LOD Hierárquico de Rótulos & Modo Arquitetural Nítido
- **Modo Spotlight no Clique com Mini-Breadcrumb Clicável (`docs/brain-ui/neuron-graph.js`, `style.css`)**:
  - Clicar em qualquer nó principal (projeto, pasta ou documento) isola o nó, seus dendritos, seus arquivos diretos (pontas) e sua trilha neural até a raiz, atenuando ~88% do restante do grafo, pausando a auto-órbita para leitura e direcionando os pulsos elétricos exclusivamente pelo circuito em foco.
  - Nova **barra flutuante de foco** com botão **`↑` (Subir nível / `Backspace`)**, **chips ancestrais clicáveis** para navegar para cima na árvore neural sem perder o foco, botão contextual **`🔍 Aproximar`** / **`📄 Abrir`** e saída limpa via **`Esc`**, clique no fundo ou segundo clique no nó.
  - **Preview suave no hover** (sem piscar a tela) para destacar rapidamente o neurônio sob o cursor e suas pontas.
- **LOD Hierárquico de Rótulos + Anti-Colisão 2D & Calibração de Brilho Aditivo**:
  - Classificação determinística em 4 níveis (`Tier 0` a `Tier 3`): na visão panorâmica (`100%`), apenas os polos principais (Sol Central, Projetos e hubs de 1º nível) exibem rótulos, ocultando subpastas profundas/repetidas (`knowledge/`, `actionable/`, `BACKUPS/`, `sessions/`, etc.) até que o usuário aproxime o zoom, passe o mouse perto (lente de proximidade) ou ative o Spotlight.
  - **Supressão determinística de sobreposição 2D em espaço de tela** (`_projectLabelBox` / `_overlapsBox`) e **calibração dos halos aditivos por nível hierárquico**, eliminando o estouro branco central enquanto preserva 100% a estética de um único cérebro orgânico interconectado.
- **Botão Contextual `🔮 ← Voltar ao Grafo` no Leitor de Documentos**:
  - Ao abrir qualquer `.md` a partir do Grafo Global ou do Grafo Interno de um Projeto (por duplo-clique ou pelo botão `📄 Abrir` do Spotlight), o leitor `#docView` exibe **`🔮 ← Voltar ao Grafo`** preservando o ângulo da câmera 3D, o nível de zoom e o nó em Spotlight ao retornar.
- **Modo `🪐 Esferas` (Tecla `N`) como Mapa Arquitetural Limpo & Card de Atalhos Retrátil (`?`)**:
  - `🧠 Neurônios` permanece como o cérebro vivo orgânico padrão; `🪐 Esferas` agora renderiza esferas 3D com iluminação Fresnel nítida, cores 100% puras da paleta de *Camadas* e geometria estável sem oscilação contínua.
  - Card `.graph-hud-hints` atualizado (PT ⇄ EN) e recolhível no botão **`? Atalhos`** (atalho `?`, estado persistido no `localStorage`).

---

## [1.7.5] — 2026-12-26

### 🔌 Saúde Determinística de Pontes de IA, Atualização em 1 Clique & Preservação de Regras Próprias
- **Inspetor de Saúde a 0ms & Chips Visuais no Cockpit (`scripts/bridge-templates.js`, `server.js`, `docs/brain-ui/app.js`, `style.css`, `cockpit-i18n.js`)**:
  - Classificação determinística (zero tokens, compatível com `PT ⇄ EN` sem falsos positivos ao trocar idioma) de cada ponte ativa em 3 estados reais: **🟢 Atualizada (`✓`)**, **🟡 Atualização disponível (`✓` âmbar + botão `↻`)** e **🔴 Caminho quebrado (`⚠️` + botão `↻`)**.
  - Novo botão contextual **`↻ Atualizar ativas (N)`** que atualiza somente as pontes já instaladas no projeto (sem criar arquivos de IDEs não utilizadas).
  - **Proteção de customizações do desenvolvedor (`splitBridgeCustomTail`)**: seções extras adicionadas no final da ponte (ex.: `## 6. Regras...` ou `<!-- CUSTOM RULES -->`) são preservadas e reanexadas automaticamente na atualização; edições manuais feitas no meio das Seções 1–5 ou pontes artesanais pré-existentes solicitam confirmação explícita via `showBrainConfirm`.
- **Prefixo Inteligente para Repositórios Externos Vinculados (`scripts/bridge-templates.js`, `scripts/link-project.js`, `docs/brain-ui/app.js`)**:
  - Auto-detecção nativa do prefixo **`./`** para projetos externos vinculados via junção/symlink (omitindo referências internas ao Hub) vs. `projects/<nome>/` para projetos internos, isolamento do prefixo customizado **por projeto** no Cockpit com recálculo instantâneo e sanitização contra caracteres de controle/crases.

### 🛡️ Auto-Cura Cirúrgica nas Pontes & Blindagem Extra em `/api/file`
- **Cura Cirúrgica de Contratos nas Pontes (`scripts/project-healer.js`, `scripts/doctor.js`)**: `healProjectBridgePaths` corrige automaticamente apenas erros de grafia/capitalização e barras invertidas dos 4 contratos canônicos dentro de `.clinerules`, `.cursorrules`, `.windsurfrules`, `AGENTS.md`, `CLAUDE.md`, `GEMINI.md` e `.github/copilot-instructions.md` (preservando blocos de código e regras do dev), e o `npm run doctor` emite aviso `BROKEN_AI_BRIDGE` quando uma ponte aponta para contrato inválido.
- **Blindagem de `/api/file` (`server.js`, `scripts/test-security.js`)**: `isAllowedVaultFileApiTarget` estende a contenção Zero-Trust às rotas `GET/POST /api/file`, bloqueando `.env`, chaves privadas (`*.pem`/`*.key`), `.git/*` e `.brain-telemetry/*`, mantendo liberados os dotfiles oficiais de pontes e projetos vinculados.
- **Testes Automatizados**: nova suíte `scripts/test-bridge-health.js` (**14/14 verificações aprovadas** no `npm test` e **57 scripts JS** validados no `npm run doctor`).

---

## [1.7.4] — 2026-12-22

### 🛡️ Blindagem Local Zero-Trust & Quarentena Anti-Envenenamento (ADR-G015 · Fases 0 e 2)

- **Superfície Local Zero-Trust (`server.js`, `docs/brain-ui/vault.js`, `scripts/secret-sanitizer.js`)**: escuta dual-stack restrita a loopback (`127.0.0.1` + `::1`, preservando TeamViewer e reuso de porta do `start-brain.bat` via `/api/health`), validação de `Host` (anti-DNS Rebinding) e `Origin`/`Sec-Fetch-Site`, token efêmero `X-Brain-Token` com auto-renovação transparente no Cockpit, bloqueio de dotfiles estáticos (`/.env`), contenção de `open-file`/`open-folder`/`open-ide` usando `execFile` sem shell e higienização de credenciais sem falsos positivos em hashes Git.
- **Quarentena de Memória & Tool MCP `propose_lesson` (`scripts/memory-quarantine.js`, `scripts/audit-log.js`, `scripts/brain-mcp.js`)**: canal estruturado para aprendizado a partir de correções do desenvolvedor operando em quarentena (`.brain-telemetry/quarantine/`), detector contra *prompt injection* e *Unicode tag smuggling*, fila de aprovação humana em 1 clique no Cockpit (lições e sessões `[status: unreviewed]`), demarcação `[REFERENCE DATA ONLY]` no MCP (6 tools ativas) e trilha *append-only* em `.brain-telemetry/audit.jsonl`.

### ✨ Governança Proativa Determinística a 0 Tokens & Busca BM25 Bilíngue (ADR-G015 · Fases 1, 3 e 4)

- **STALE_CURRENT_STATE & UNLOGGED_ACTIVE_DAYS (`scripts/governance-alerts.js`)**: alertas determinísticos a 0 tokens entregues no Cockpit (com ação em 1 clique para o Session Capture, dispensa com motivo e botão *kill switch*) e dentro de `get_project_context` na IDE (Top 3 estruturados, zero mensagens brutas de commit e `PROJECT.md` 100% somente leitura).
- **ADR_STACK_DRIFT (`scripts/governance-advanced.js`, `scripts/quickstart-grill.js`)**: detecção de pacotes proibidos em `package.json` / `requirements.txt` / `pyproject.toml` / `*.csproj` / `go.mod` comparando com `stack_forbid` das ADRs ativas (preenchidos automaticamente pelo Grill Studio sem fabricação). Alertas críticos no Cockpit com botão `⚖️ Revisar ADR em Conflito` e injeção no `get_project_context` da IDE.
- **CROSS_PROJECT_LESSON**: cruzamento de lições aprovadas de projetos irmãos que compartilham a mesma dependência real (ex.: `redis`, `fastify`, `prisma`).
- **MEMORY_HYGIENE_AGING**: detecção de lições duplicadas (Jaccard ≥0.72) ou acúmulo >180 dias, sugerindo consolidação manual (nunca exclusão automática).
- **Busca determinística Okapi BM25 + Glossário Bilíngue PT ⇄ EN**: motor `bm25-bilingual.js` com ranqueamento por campo, 24 clusters técnicos + colheita dinâmica de `GLOSSARY.md`, cache de tokenização em memória, latência ~4–7 ms, zero dependências npm e 100% compatível com Groq Cloud (acerto Top-1 de 48% para 92% e Top-2 100% no benchmark de 25 consultas).

### 🛠️ Melhorias de auditoria e robustez

- Eliminação de spawns desnecessários de `git.exe` via leitura direta de `.git/HEAD` (latência de ~1.383 ms para ~298 ms frio / ~67 ms quente).
- Frases mistas sem falso bloqueio (ex.: "Escolhemos PostgreSQL e descartamos MySQL" separa corretamente `stack_allow` e `stack_forbid`).
- Verbos em prosa inglesa (`react to errors`, `express rules`) não disparam falsos positivos.
- Concorrência de UI sem card defasado: fila `pendingRerun` para ações rápidas de Aprovar / Rejeitar / Dispensar.
- Escritas atômicas livres de colisão em arquivos `.tmp` (contador monotônico + `pid` + `timestamp`).

### 🧪 Testes e suítes

- Nova suíte `scripts/test-phase4-advanced-governance.js` cobrindo Grill Studio, ADR_STACK_DRIFT, CROSS_PROJECT_LESSON e MEMORY_HYGIENE_AGING.
- Novas suítes `scripts/test-governance-alerts.js`, `scripts/test-memory-quarantine.js`, `scripts/test-security.js`.
- Todas as 13 suítes aprovadas no `npm test`; 56 scripts JS íntegros no `npm run doctor`.

---

## [1.7.3] — 2026-12-19

### 🧭 Topbar Breadcrumbs Inteligentes (`•••`) & Explorador Contextual de Pastas
- **Breadcrumbs em Linha Única Absoluta (Padrão Notion / Linear / GitHub — `docs/brain-ui/app.js`, `style.css`)**:
  - Eliminada a quebra vertical em 2 linhas e blindados os botões de ação da direita (`flex-shrink: 0` + `.breadcrumbs { min-width: 0 }`).
  - Raiz compacta **`🧠`** ao navegar em subpáginas, destaque do **nome do projeto** como âncora principal, prioridade de largura para o documento ativo (`clamp(160px, 28vw, 440px)`), botão discreto **`📋`** para copiar o caminho relativo e colapso responsivo ao vivo (`resize` + `cockpit:langchange`).
  - Menu flutuante **`•••`** com indentação hierárquica em árvore e selo de destino (`Painel`, `Projeto`, `Research Lab`, `Memória`, `Pasta`).
- **Correção de Fuzzy-Match em Pastas & Novo Explorador de Pasta (`navigateTo`, `showGenericPage`)**:
  - Corrigido bug em que clicar em uma pasta no breadcrumb caía em `_fuzzyFindFile()` e abria aleatoriamente o 1º arquivo `.md` da pasta.
  - Roteamento nativo inteligente: `projects` → *Visão Geral*, `projects/<nome>` → *Workspace do Projeto*, `projects/<nome>/RESEARCH` → aba *🔬 Research Lab* e `projects/<nome>/MEMORY` → aba *💾 Memória & Saúde*.
  - Novo **Explorador Contextual de Pasta** separando **Subpastas** de **Arquivos diretos**, com botão **`← Voltar para <último arquivo lido>`** e destaque roxo **`👁️ Lido agora`** / **`👁️ Contém arquivo atual`** para zero perda de contexto.

### 🧠 Modal "Pergunte ao Cérebro" Amplo, Proporcional & Grid 2 Colunas
- **Dimensionamento Único Amplo e Alto por Viewport (`docs/brain-ui/style.css`, `index.html`, `app.js`)**:
  - Proporção harmônica unificada `min(1280px, 90vw)` × `min(86dvh, 900px)` já na abertura (sem achatamento e sem salto de layout quando a resposta chega), adaptando-se automaticamente para notebooks `1366×768` / escala 125% (`min(1180px, 94vw) × 90dvh`) e telas estreitas (`96vw × 92dvh`).
  - Resposta sintetizada em largura total (ideal para tabelas e código) + cards de *Fontes Citadas* em **grid simétrico de 2 colunas** (6 cards iniciais, colapsando para 1 coluna em telas `≤ 1080px` ou resultado único) e reset automático de rolagem a cada nova consulta.

---

## [1.7.2] — 2026-12-18

### 🧠 Pergunte ao Cérebro — Diagnóstico JEV, Relógio Orbital SVG & Retomada da Etapa 2 (ADR-G014)
- **Preservação de Progresso na Etapa 1 (`scripts/brain-search.js`, `server.js`)**:
  - Se a IA falhar na **Etapa 2 (Síntese)**, o endpoint `POST /api/brain/ask` passa o erro pelo Motor JEV (`formatAiErrorResponse`) e preserva 100% das `partialSources` recuperadas na **Etapa 1** (busca determinística no cofre).
  - Na retomada automática ou manual (`preRetrievedSources`), o motor **pula a Etapa 1** e retoma direto da síntese com IA (`resumedFromStage1: true`).
- **Transparência & Auto-Retomada na UI (`docs/brain-ui/app.js`)**:
  - Exibe imediatamente as fontes preservadas da Etapa 1 com banner `✅ Etapa 1 preservada` + diagnóstico amigável JEV em PT/EN (sem créditos `402`, TPM/OTPM `429`, chave inválida `401`, instabilidade `5xx`, timeout) e **Relógio Orbital SVG (`AiAutoRetryManager`)** com **`🔄 Tentar Agora (Xs)`**, **`⏸ Pausar / ▶ Retomar`**, pausa ao abrir Configurações de IA, cancelamento limpo ao fechar o modal e limpeza automática do alerta do topo ao recuperar.
- **Testes (`scripts/test-ask-brain-resilience.js`)**:
  - Nova suíte automatizada validando preservação de `partialSources`, `autoRetry` JEV em `429`, bloqueio de loop em `402` sem créditos e retomada da Etapa 2.

### 🛡️ Auto-Cura Completa da Seção `## Links & Governança` & Blindagem do Quickstart
- **Limpeza Automática de Links Fictícios e Padronização (`scripts/project-healer.js`)**:
  - Remove automaticamente links quebrados e placeholders inventados por IA dentro de `## Links de Governança` / `## Links & Governança` do `PROJECT.md` (ex.: `/docs/api-spec`, `/projects/solaris4`, `[URL_DO_REPO]`, `[Link Interno]`, `https://github.com/org/...`), preservando URLs reais do projeto.
  - Injeta automaticamente os links oficiais dos contratos existentes no disco (`CURRENT_STATE.md`, `ARCHITECTURE.md`, `LESSONS_LEARNED.md`, `DECISIONS/`, `MEMORY/sessions/`) sem duplicação.
- **Causa Raiz Corrigida no Quickstart Guiado (`scripts/quickstart-grill.js`) & Regras de IA**:
  - Prompts de síntese do Quickstart instruídos a gerar apenas links reais em `## Links & Governança` + execução automática de `healProject()` ao gravar novos projetos.
  - Seção `## Links & Governança` explicitamente marcada como protegida em `.agents/rules/04-documentation.md`, `AGENTS.md` e `GEMINI.md` + cobertura ampliada em `scripts/test-project-healer.js` (8 cenários).

---

## [1.7.1] — 2026-12-18

### 🛡️ Auto-Cura de Contratos de Projetos & Resiliência do Doctor (`scripts/project-healer.js`)
- **Project Contract Self-Healer (`scripts/project-healer.js`)**:
  - Normaliza automaticamente nomes de arquivos contratuais criados/renomeados erroneamente por agentes de IA em `projects/<nome>/` (ex.: `currentState.md` → `CURRENT_STATE.md`, `architecture.md` → `ARCHITECTURE.md`) via rename seguro em 2 passos (compatível com NTFS/macOS case-insensitive) e com guarda contra sobrescrita quando há conflito.
  - Corrige automaticamente links quebrados ou com capitalização/barra divergente (`./currentState.md`, `./architecture.md#sec`, `.\lessonsLearned.md` → `./CURRENT_STATE.md`, `./ARCHITECTURE.md#sec`, `./LESSONS_LEARNED.md`), verificando capitalização exata no disco (`existsWithExactCase`) e preservando blocos fenced (```` ``` ````) e código inline (`` `...` ``).
  - Nunca apaga nem sobrescreve links para caminhos inexistentes — exibe sugestões parciais seguras (ex.: `/projects/solaris4` → `/projects/IntegracaoSolaris4`) e um bloco estruturado **`🤖 INSTRUÇÃO PARA AGENTES DE IA`** no output do `doctor`.
- **Execução Automática no Uso Diário (`server.js`, `scripts/doctor.js`, `package.json`)**:
  - Roda automaticamente no boot do Cockpit (`npm start`), em tempo real no File Watcher (`healProjectFileEvent`, O(1) com trava anti-loop `isHealingWatcher`) e por padrão no `npm run doctor` (com `npm run doctor:fix` e modos somente-leitura `--check-only` / `--no-fix`).
  - Removido falso positivo de `topVersionTag` em `scripts/doctor.js` e `scripts/sync-version.js` (após refactor da topbar compacta) e adicionada a pasta `target/` em `ignoredFolders` (projetos Java/Maven/MuleSoft).
- **Prevenção Universal & Testes (`scripts/test-project-healer.js`, `.agents/rules/04-documentation.md`, regras de IDEs)**:
  - Regra explícita de integridade de links e nomenclatura exata em `SCREAMING_SNAKE_CASE` propagada para `.agents/rules/04-documentation.md`, `AGENTS.md`, `GEMINI.md`, `CLAUDE.md`, `.cursorrules`, `.github/copilot-instructions.md`, `.windsurfrules` e `.clinerules`.
  - Nova suíte automatizada `scripts/test-project-healer.js` (7 cenários de resiliência) integrada ao `npm test`.

---

## [1.7.0] — 2026-12-18

### 🔌 Integração Universal de IDEs via MCP Local & Modal "Conectar sua IDE"
- **Servidor MCP Local Zero-Dependência (`scripts/brain-mcp.js`)**:
  - Protocolo JSON-RPC 2.0 sobre `stdio` (funciona mesmo com o Cockpit fechado) com 5 ferramentas: `get_project_context`, `search_brain`, `get_research_summary`, `check_decision_gate` e `log_dev_session`.
  - Grava telemetria numérica de contexto cirúrgico e economia diretamente em `.brain-telemetry/usage-AAAA-MM.jsonl` (zero prompts ou código-fonte).
- **Telemetria MCP & Atualização ao Vivo (`scripts/usage-ledger.js`, `server.js`)**:
  - Nova função `recordIdeMcpEvent()`, estratégia `ide-mcp` e agregação `summary.ideMcp` (IDEs conectadas, consultas, tokens entregues e economizados) + exportação CSV.
  - Monitoramento em tempo real de `.brain-telemetry/*.jsonl` via SSE no `server.js`, além das rotas `GET /api/ide/mcp/status`, `POST /api/ide/mcp/configure` e `POST /api/ide/mcp/remove`.
- **Pontes & Presets Alinhados (`scripts/bridge-templates.js`)**:
  - Seção 5 adicionada às pontes com gatilho automático MCP (PT/EN) e 8 presets individuais alinhados a *Pontes de IA para IDEs* (`GitHub Copilot (VS Code)`, `GitHub Copilot (Visual Studio Pro)`, `Claude Code`, `Antigravity`, `Cursor AI`, `Windsurf`, `Cline / Roo` e `Padrão Universal`).
  - Mesclagem segura (`writeIdeMcpConfig`) e remoção cirúrgica (`removeIdeMcpConfig`) preservando outros servidores MCP existentes.
- **UX/UI no Painel de Economia & Modal "Conectar sua IDE" (`docs/brain-ui/app.js`, `style.css`)**:
  - Banner de status da IDE com ícone SVG vetorial e CTA índigo oficial do Cockpit + modal responsivo com seletores visuais simétricos, 3 abas (*Passo a passo*, *Arquivo JSON* e *O que é contabilizado?*), nota de transparência sobre Copilot/Cursor e confirmação nativa (`showBrainConfirm`) para remoção segura.
- **Qualidade & Diagnóstico (`scripts/test-brain-mcp.js`, `scripts/doctor.js`)**:
  - Nova suíte automatizada `scripts/test-brain-mcp.js` (handshake `stdio`, presets, mesclagem/remoção segura e telemetria) e verificação de integridade MCP integrada ao `scripts/doctor.js`.

### ⚡ Proxy ACP Transparente — Consumo Real de Tokens & Custo na IDE (`scripts/brain-acp-proxy.js`)
- **Agent Client Protocol (`scripts/brain-acp-proxy.js`)**:
  - Wrapper local zero-dependência sobre `stdio` que repassa 100% do tráfego JSON-RPC entre IDE e agente sem interferência e escuta passivamente notificações oficiais `session/update` (`usage_update`), calculando deltas incrementais por sessão (com suporte a patch semantics e compactação de contexto) e gravando **zero prompts ou código-fonte**.
- **Telemetria ACP & Presets (`scripts/usage-ledger.js`, `scripts/bridge-templates.js`, `server.js`)**:
  - Nova função `recordIdeAcpUsage()` integrada aos KPIs de consumo medido, gráfico diário, CSV e resumo dedicado `summary.ideAcp`.
  - 5 presets prontos (`Claude Code (ACP)`, `Gemini CLI (ACP)`, `Codex CLI (ACP)`, `Zed Editor`, `JetBrains IDEs`) servidos em `GET /api/ide/acp/status?project=...`.
- **UI & Testes (`docs/brain-ui/app.js`, `style.css`, `scripts/test-brain-acp.js`)**:
  - Alternador **`MCP · Contexto & Economia` | `ACP · Consumo Real de Código`** no modal *Conectar sua IDE*, chips de agentes ACP no painel de Economia e suíte automatizada `scripts/test-brain-acp.js` validando passthrough, deltas, compactação, privacidade e exportação CSV.

---

## [1.6.2] — 2026-12-16

### 🔬 Autonomous Research Lab — Explorer `⊞ Cards ⇄ ☰ Lista` & Prompt Vivo com Revisão IA
- **Explorer de Pesquisas (`docs/brain-ui/app.js` e `style.css`)**:
  - Nova barra de busca (`/` para focar), filtros por status/camada, ordenação dinâmica, contador ao vivo e alternância **`⊞ Cards ⇄ ☰ Lista`** persistida em `localStorage` (`asb_research_view_mode`).
  - **Cards Clean v3**: título em largura total no topo, descrição limpa sem artefatos Markdown (até 3 linhas), linha de telemetria com pill semântico (`● Parcial` âmbar / `● Concluído` verde), tag `Prompt vX`, barra de progresso fina e rodapé unificado em linha única (`✏️`, `🧩`, `📄`, `🔮`, `📂`, `|`, `🗑️` + CTA `▶ Retomar` / `↻ Atualizar`).
  - **Lista Compacta alinhada em 5 colunas**: clique direto no título para abrir o Overview, coluna discreta de versão (`v1`..`vN`), cores semânticas consistentes para progresso parcial e CTA unificado ao estilo do card.
- **Prompt Vivo · Versionamento (`docs/brain-ui/index.html`, `app.js`, `style.css`, `scripts/ai-gateway.js`)**:
  - Botão **`⛶ Expandir` / `🗗 Reduzir`** (`94vw × 91vh`), editor amplo com contador de palavras/caracteres e histórico minimalista em linha única de chips clicáveis com prévia e restauração real (`item.text || item.definition`).
  - **Refinamento não-destrutivo com IA (`✨ Refinar com IA`)**: abre direto na aba **`✨ Sugestão da IA`** com alternância em 1 clique para **`📄 Texto Atual`** ou **`◫ Comparar Lado a Lado`**, destaque visual de diferenças palavra-a-palavra em 0ms (amarelo para adições/alterações e rosa tachado para remoções), alternância `✏️ Editar ⇄ ✨ Ver Destaques`, saída padronizada em texto limpo sem Markdown (`normalizePlainPromptText` / `formatPlainPromptText`) e aprovação explícita **`✓ Aprovar e Usar`** / **`✕ Descartar`**.

### 💚 Economia & Consumo de IA — Cota ao Vivo, Modais Premium & Cotação USD → BRL Blindada
- **Saúde da Cota ao Vivo (`docs/brain-ui/app.js` e `style.css`)**:
  - Substituída a linha técnica `TPM/RPM` por **2 medidores independentes e legíveis** (*Tokens disponíveis / min* e *Requisições disponíveis / min* com `X livres de Y`), badge semântico (`● Folga saudável`, `● Atenção`, `● Perto do limite`, `● Cota renovada (100%)`) e **contagem regressiva automática no cliente (0 tokens gastos)** que retorna as barras suavemente para **100%** ao fim da janela de 1 minuto.
- **Modais Educativos `?`, `ⓘ Como calculamos` e `⚙️ Preços, Orçamento & Cache`**:
  - Novo layout em mini-cards estruturados (`760px`–`780px`, responsivo `min(..., calc(100vw - 32px))`, fechamento por `Esc` e backdrop), legenda visual de cores da cota, prévia ao vivo do orçamento em `R$`, links clicáveis que abrem **`📂 .brain-telemetry/cache/ ↗`** e **`📄 config/ai-pricing.json ↗`** direto no Explorador de Arquivos (`/api/system/open-folder`), inputs numéricos com `color-scheme: dark;` e modais de confirmação estilizados para **`🧹 Limpar Histórico`** e **`🗑️ Limpar Cache`** (substituindo `window.confirm`).
- **Feed `🕑 Atividade recente` & Filtros Inteligentes**:
  - Pills de filtro instantâneo (`Todos`, `🔥 Consumo`, `💚 Economia`, `⚠️ Alertas`) com contadores, botão **`↓ Mostrar mais`**, botão **`✕ Limpar filtros`** quando algum filtro global estiver ativo, empty-state contextual e badge legível **`🟢 Medido + 🟡 Est.`** no card `💚 Economizado`.
- **Cotação Atual USD → BRL com Rigor Antihacker (`GET /api/usage/fx-rate` em `server.js`)**:
  - Botão **`🔄 Cotação atual`** (0 tokens de IA, sem chave de API) com cadeia de fallback em allowlist imutável HTTPS (`economia.awesomeapi.com.br` → `api.frankfurter.dev` → `open.er-api.com`), bloqueio total de redirects (zero SSRF), TLS estrito (`rejectUnauthorized: true`), timeout de `4,5s`, teto de `16 KB` por resposta, validação de `Content-Type: application/json`, faixa sanitária `1.00–30.00` e cache em memória de 5 minutos.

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
  - Registrada **ADR-G014** em `decisions/GLOBAL_DECISIONS.md` e novas lições em `memory/lessons-learned.md` (incluindo proteção contra truncamento >500 KB em diffs e agrupamento por fuso horário IANA), com paridade bilíngue em `.locales/pt/`, `.locales/en/` e `vault-locales.js`.
  - Suíte unitária `scripts/test-ai-error-jev.js` expandida cobrindo todas as regras de `autoRetry` (15/15 aprovados).
- **Fuso Horário IANA Automático no FinOps & Datas Locais (`scripts/usage-ledger.js`, `server.js`, `docs/brain-ui/app.js` e scripts CLI)**:
  - Corrigido o agrupamento diário (`byDay`), filtro `period=today`, cálculo mensal e exportação CSV (`local_date` e `timezone`) para respeitar o fuso horário IANA real do navegador (`?tz=...`, com fallback seguro para o SO) mantendo os registros `.jsonl` em UTC — eliminando a virada prematura de dia às 21h no Brasil (`UTC-3`), sem GPS, sem GeoIP e 100% offline.
  - Adicionado selo discreto **`🕒 Horário local (UTC-X)`** no gráfico FinOps (com o identificador IANA completo no tooltip) e corrigido `toISOString().split('T')[0]` em `server.js`, `ai-pricing.js`, `create-project.js`, `link-project.js` e `quickstart-grill.js`.
  - Novos testes unitários de fuso horário (`America/Sao_Paulo`, `America/Rio_Branco`, `UTC`, `Asia/Tokyo`, fallback de fuso inválido e CSV) adicionados em `scripts/test-usage-ledger.js`.
- **Integração Bilíngue com o Portal Oficial & Blog (`docs/brain-ui/index.html`, `style.css`, `app.js`)**:
  - Título **`AI Second Brain ↗`** no Dashboard e na Documentação da Solução convertido em link sutil para o portal oficial (`https://alfredorcamara.github.io/ai-second-brain-site/`), acompanhando automaticamente o idioma do Cockpit (`PT` / `?lang=en`).
  - Adicionada barra **📖 Aprofunde no Blog** nos 7 capítulos da Documentação da Solução conectando contextualmente todos os 16 artigos bilíngues (`blog/pt/` ⇄ `blog/en/`).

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
- **Paridade Estrita**: 100% de sincronismo e paridade visual e funcional entre o Cockpit local ([`docs/brain-ui/app.js`](docs/brain-ui/app.js)) e o modo online (`docs/brain-ui/demo/app.js`).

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
