# Plano de Implementação: Blindagem Multi-Stack de Dependências & Motor Unificado de Vinculação/Auto-Onboarding Brownfield

> **Status**: 🟢 Implementado & Validado (15/15 suítes automatizadas aprovadas)  
> **Escopo**: Governança Brownfield (projetos existentes), Filtro Universal Multi-Stack, Linter (`doctor.js`), Auto-Cura (`project-healer.js`), Vault Scanner (`scan-vault.js`), Servidor MCP (`brain-mcp.js`), Cockpit Server (`server.js`) e Sentinela de ADRs (`governance-advanced.js`).  
> **Princípios Inegociáveis**: 100% Determinístico (0 tokens / JEV-First), Zero Dependências Externas (`npm`), Fonte Única da Verdade (SSOT — zero código clonado) e Compatibilidade Multiplataforma (Windows, macOS, Linux · Node 18/20/22).

---

## 1. Contexto & Problemas Diagnosticados

A partir do relato real de uso em um projeto corporativo `.NET Framework` existente (`AppConsoles`, onde `npm run doctor` acusou 29 erros `[BROKEN_LINK]` dentro de `projects/AppConsoles/packages/Microsoft.Identity...` e `RestSharp...`), a auditoria completa do repositório revelou **4 necessidades estruturais**:

1. **Fragmentação e Lacunas de Exclusão Multi-Stack em 7 Subsistemas**:
   - Hoje existem 7 listas diferentes de diretórios ignorados espalhadas entre `doctor.js`, `scan-vault.js`, `project-healer.js`, `brain-mcp.js`, `server.js` (watcher, contador e rota `/backup`) e `governance-advanced.js`.
   - Pastas de dependências de stacks clássicas ou específicas — como `packages/` do NuGet (`.NET Framework` com `packages.config`), `venv`/`.venv` (Python), `Pods` (iOS), `target` (ausente no `scan-vault.js` e `brain-mcp.js`), `Library`/`PackageCache` (Unity), `CMakeFiles` (C/C++), `.terraform` (DevOps), entre outras — entravam na auditoria de links, no Grafo Neural 3D, na busca `Ctrl+K`, nos 80 slots do MCP e até no **Dossiê de Backup** (`/api/projects/:name/backup`).
2. **Duplicação da Lógica de Vinculação e Ausência de Auto-Onboarding para Projetos Copiados/Clonados Direto em `projects/<nome>/`**:
   - Hoje a lógica de vincular um projeto existente está duplicada (e já com pequenas divergências) entre a rota da tela do Cockpit (`POST /api/projects/link` em `server.js`) e o CLI (`scripts/link-project.js`).
   - Quando um desenvolvedor copia ou faz `git clone` de um projeto existente diretamente dentro de `projects/<nome>/` (sem usar a tela de vinculação, logo `isSymbolicLink()` é `false`), o sistema não executava automaticamente esse procedimento de inicialização — deixando o projeto sem os contratos obrigatórios, pastas de governança e pontes de IA configuradas.
3. **Fragilidades no Parser de Links Markdown (`doctor.js` e `project-healer.js`)**:
   - A regex `/\[([^\]]+)\]\(([^)]+)\)/g` aceitava quebras de linha (`\r\n`), gerando falsos positivos em textos comuns com colchetes e parênteses em linhas distintas (como o Erro #26: `Destino: Announcement: System.Data.SqlClient package is now deprecated`).
   - Links clicáveis reais com código inline apenas no rótulo (ex.: `` [`ARCHITECTURE.md`](./ARCHITECTURE.md) ``) tinham o rótulo removido na sanitização e deixavam de ser validados.
   - Destinos CommonMark válidos com parênteses balanceados (`./docs/guia-(v2).md`), `<./caminho com espacos.md>`, títulos opcionais (`./ARCHITECTURE.md "Título"`) ou protocolos externos (`vscode://`, `cursor://`, `tel:`, `data:`) não eram tratados adequadamente.
4. **Fronteira de Auto-Escrita e Severidade em Repositórios de Código Existentes**:
   - Em repositórios de código pré-existentes, o `project-healer.js` não deve editar automaticamente arquivos `.md` do código legado fora do escopo de governança do Second Brain (evitando sujar o `git status` da equipe).
   - No `governance-advanced.js`, o detector `ADR_STACK_DRIFT` lia `<PackageReference>` em `.csproj` moderno, mas ainda não lia `packages.config` do `.NET Framework` clássico.

---

## 2. Arquitetura da Solução (4 Pilares)

```mermaid
flowchart TD
    subgraph P1["Pilar 1: Motor Único de Vinculação & Auto-Onboarding (SSOT)"]
        UI["Tela Cockpit<br/>POST /api/projects/link"] --> Linker["scripts/project-linker.js<br/>(Fonte Única — Zero Código Clonado)"]
        CLI["Terminal CLI<br/>npm run project:link"] --> Linker
        AutoDetect["Auto-Detecção em projects/&lt;nome&gt;/<br/>(Copiado/Clonado sem isSymbolicLink)"] --> Linker
        Linker --> Bootstrap["bootstrapExistingProject()<br/>Cria Contratos + DECISIONS/ + MEMORY/ + Pontes './'"]
    end

    subgraph P2["Pilar 2: Filtro Universal Multi-Stack"]
        FSIgnore["scripts/fs-ignore.js<br/>(Catálogo Multi-Stack + Detecção Estrutural + .brainignore)"]
    end

    FSIgnore --> S1["doctor.js"]
    FSIgnore --> S2["scan-vault.js & Busca BM25"]
    FSIgnore --> S3["project-healer.js"]
    FSIgnore --> S4["brain-mcp.js"]
    FSIgnore --> S5["server.js (/backup, countFiles, fs.watch O(1))"]
    FSIgnore --> S6["governance-advanced.js (+ packages.config)"]
```

---

### Pilar 1 — Motor Unificado de Vinculação & Auto-Onboarding (`scripts/project-linker.js`)

**Regra Arquitetural Central (Diretriz do Alfredo — Zero Código Clonado):**  
Existirá **um único módulo** (`scripts/project-linker.js`) responsável por todo o ritual de integração de um projeto existente ao AI Second Brain. Nenhuma lógica de criação de documentos, pastas ou pontes de projetos vinculados ficará duplicada em `server.js`, `link-project.js`, `doctor.js` ou qualquer outro arquivo.

#### 1.1. Função Canônica `bootstrapExistingProject(options)`
Recebe `{ projectDir, projectName, rootDir, originPath, tools }` e executa exatamente o mesmo pipeline idempotente e **100% não-destrutivo** (nunca sobrescreve arquivos que já existam no projeto):
1. **Normalização prévia de nomes contratuais**: Invoca `healProjectContractFilenames(projectDir, rootDir)` antes de verificar arquivos faltantes (se o repositório já tiver `project.md` ou `currentState.md`, ele é normalizado para `PROJECT.md` / `CURRENT_STATE.md` em vez de ser ignorado ou sobrescrito).
2. **Diretórios canônicos de governança**:
   - Garante `DECISIONS/`
   - Garante `MEMORY/sessions/`
3. **Contratos canônicos faltantes (`SCREAMING_SNAKE_CASE`, bilíngue PT/EN via `i18n-cli.js`)**:
   - `PROJECT.md` (se ausente) — já gerado com a seção oficial `## Links & Governança` referenciando `CURRENT_STATE.md`, `ARCHITECTURE.md`, `LESSONS_LEARNED.md`, `` `DECISIONS/` `` e `` `MEMORY/sessions/` `` (100% íntegro no `doctor.js`).
   - `CURRENT_STATE.md` (se ausente).
   - `ARCHITECTURE.md` (se ausente).
   - `LESSONS_LEARNED.md` (se ausente).
4. **Pontes de Governança de IA**:
   - Invoca `writeBridges({ projectDir, projectName, rootDir, pathPrefix: './', tools, overwrite: false })`.
   - Usa `pathPrefix: './'` para funcionar tanto com o Hub aberto quanto abrindo a pasta do projeto isoladamente na IDE, sem sobrescrever nenhuma ponte artesanal pré-existente (`.cursorrules`, `CLAUDE.md`, `GEMINI.md`, `AGENTS.md`, etc.).

#### 1.2. Função `linkExternalProject({ name, targetPath, rootDir, tools })`
1. Valida o nome e o diretório externo de origem.
2. Verifica conflitos em `projects/<safeName>`.
3. Cria a Junção NTFS (`junction` no Windows) ou Symlink de diretório (`dir` no Linux/macOS).
4. Chama **`bootstrapExistingProject(...)`**.
5. **Consumidores diretos (sem duplicação)**:
   - `POST /api/projects/link` em `server.js` (Tela *"Vincular Repositório Existente"* do Cockpit) passa apenas os parâmetros HTTP para `linkExternalProject(...)`.
   - `scripts/link-project.js` (`npm run project:link`) passa apenas os argumentos do terminal para `linkExternalProject(...)`.

#### 1.3. Auto-Detecção e Adoção Automática de Projetos Copiados/Clonados em `projects/<nome>/` (Sem `isSymbolicLink()`)
- **Função `autoAdoptUnlinkedProjects(rootDir)`** (em `scripts/project-linker.js`):
  - Inspeciona as subpastas diretas de `projects/` (ignorando entradas ocultas iniciadas por `.` como `.trash` ou `.archive`).
  - Quando encontra uma pasta `projects/<nome>/` onde:
    1. `isSymbolicLink()` é **`false`** (foi copiada, movida ou clonada fisicamente dentro de `projects/`, e não é uma junção inacessível);
    2. **Não é uma pasta vazia** (contém arquivos ou subpastas reais do projeto — 100% agnóstico a linguagem, funcionando inclusive para C#, Node, Python, Java, Delphi, SQL, SAP ABAP, COBOL, R, Godot, C++, etc., sem depender de lista limitada de extensões);
    3. **Não há operação de `git clone`/checkout em andamento** (ausência de `.git/index.lock`, `.git/HEAD.lock`, `.git/shallow.lock` e, se `.git/` existir, `HEAD` já está formado — evitando colisão de arquivos no meio de um `git clone`);
    4. **Ainda não foi adotado pelo AI Second Brain**: após normalizar eventuais desvios de grafia (`healProjectContractFilenames`, ex.: `currentState.md` → `CURRENT_STATE.md`) e verificar `inspectProjectBridges` (para respeitar projetos que já mantêm contratos válidos em subpasta customizada como `docs/second-brain/`), ainda falta `PROJECT.md` ou `CURRENT_STATE.md`. *(Nota: uma vez que `PROJECT.md` e `CURRENT_STATE.md` existem, o projeto já é considerado governado, jamais recriando pontes que o dev tenha removido via `🗑️ Limpar Todas` ou contratos opcionais.)*
  - Executa automaticamente **`bootstrapExistingProject({ projectDir, projectName, rootDir, originPath: projectDir })`** — **exatamente o mesmo procedimento da tela de vinculação, sem clonar uma única linha de código e sem sobrescrever nenhum arquivo que o projeto já possua!**
- **Gatilhos Automáticos**:
  1. **Boot do Servidor (`server.js`)**: antes do primeiro scan do Vault.
  2. **File Watcher em Tempo Real (`server.js`)**: com **debounce dedicado de estabilização (~2.5s de silêncio)** para aguardar o término completo de cópias grandes no Explorer ou `git clone` antes de adotar a pasta e emitir `vault-updated` via SSE.
  3. **Execução do `npm run doctor` (`scripts/doctor.js`)**: quando `AUTO_FIX` estiver ativo (padrão de `npm run doctor` e `npm run doctor:fix`), roda antes de `checkProjects()`. No modo somente leitura (`--check-only` / `--no-fix`), não grava no disco.
- **Garantia de Evolução Futura**: Qualquer evolução futura feita em `bootstrapExistingProject()` para a tela de vinculação do Cockpit será herdada automaticamente pelo CLI e pela auto-adoção de pastas copiadas/clonadas em `projects/<nome>/`.

---

### Pilar 2 — Filtro Universal Multi-Stack (`scripts/fs-ignore.js`)

Módulo centralizado, 100% determinístico e com cache leve em memória (TTL curto por caminho resolvido) para evitar `readdirSync` repetido.

#### 2.1. Decisão de Segurança: Por que NÃO usar `.gitignore` para esconder arquivos do Second Brain
- O `.gitignore` da raiz do AI Second Brain contém `projects/*` (o que ocultaria todos os projetos se lido globalmente).
- Dentro de repositórios corporativos, desenvolvedores frequentemente colocam pastas de notas locais (ex.: `docs-ia/`, `notas-arquitetura.md`) no `.gitignore` justamente para **não subi-las no Git da empresa**, mas desejando enxergá-las e pesquisá-las no AI Second Brain.
- Portanto, o filtro utilizará **reconhecimento técnico multi-stack** + suporte a um arquivo dedicado opcional **`.brainignore`** na raiz do projeto (100% explícito e sem ambiguidade com o Git).

#### 2.2. Camadas de Decisão de `shouldIgnoreDirectory(dirPath, context)`
1. **Proteção Absoluta das Árvores Exclusivas do Second Brain (Allowlist)**:
   - Dentro de `DECISIONS/`, `MEMORY/`, `RESEARCH/`, `SPECS/`, `knowledge/`, `decisions/`, `memory/`, `templates/` e `.agents/`, nunca aplicar bloqueios de nomes genéricos de build (`build`, `target`, `out`, `env`), bloqueando apenas internos/sistema (`node_modules`, `.git`, `backups`, `.archive`, `.trash`, `internals`, `.internals`, `.locales`, `.brain-telemetry`).
2. **Diretórios Inequívocos de Dependências, Build, Virtualenv e Cache (Multi-Stack)**:
   - **.NET (Framework 1.1–4.8, Core 1.0–3.1, .NET 5–10)**: `bin`, `obj`, `.vs`, `.nuget`, `TestResults`, `BenchmarkDotNet.Artifacts`, `_ReSharper.Caches`, `paket-files`
   - **JS / TS / Web / Node / Bun / Deno**: `node_modules`, `bower_components`, `.npm`, `.pnpm-store`, `.yarn`, `.next`, `.nuxt`, `.svelte-kit`, `.angular`, `.astro`, `.turbo`, `.parcel-cache`, `.cache`, `dist`, `build`, `out`, `coverage`, `.nyc_output`, `storybook-static`
   - **Python**: `venv`, `.venv`, `virtualenv`, `__pycache__`, `site-packages`, `.tox`, `.nox`, `.pytest_cache`, `.mypy_cache`, `.ruff_cache`, `.eggs`, `wheels`, `pip-wheel-metadata`, `htmlcov`, e diretórios `*.egg-info`
   - **Java / Kotlin / Scala / Android / Rust**: `target`, `.gradle`, `.mvn`, `.idea`
   - **PHP / Go / Ruby**: `vendor`, `.bundle`
   - **iOS / macOS / Swift**: `Pods`, `Carthage`, `DerivedData`, `.swiftpm`, `.build`
   - **Dart / Flutter / Elixir**: `.dart_tool`, `.pub-cache`, `_build`
   - **C / C++ / CMake**: `CMakeFiles`, `cmake-build-*`, `vcpkg_installed`
   - **Game Engines**: `PackageCache`, `DerivedDataCache`, `.godot`
   - **Infra / DevOps**: `.terraform`, `.terragrunt-cache`, `.serverless`, `.aws-sam`
   - **VCS / Internos**: `.git`, `.svn`, `.hg`, `.vscode`, `.brain-telemetry`, `.locales`, `backups`, `.archive`, `.trash`, `internals`, `.internals`
3. **Detecção Estrutural Cirúrgica para Nomes Ambíguos (Zero Falso Positivo)**:
   - **NuGet `packages/` vs. Monorepos `packages/` (em qualquer nível de subpasta)**:
     - **Trava Dupla (Monorepo First)**: Uma subpasta `packages/<item>/` **nunca** é ignorada se contiver manifesto ou código-fonte autoral (`package.json`, `*.csproj`, `*.fsproj`, `*.vbproj`, `pyproject.toml`, `Cargo.toml`, `go.mod`, `pom.xml`, `build.gradle`, `composer.json` ou subpasta `src/`).
     - **Detecção NuGet (com ou sem `.nupkg`)**: É ignorada quando `packages/repositories.config` existir (e a subpasta não for módulo autoral), ou quando a subpasta contiver `*.nupkg` / `*.nuspec` / `.signature.p7s`, **ou** quando estiver dentro de `packages/` com nome versionado `<Id>.<Major>.<Minor>(.<Patch>)?(-<Prerelease>)?` (ex.: `Microsoft.Identity.Client.4.76.0`, `RestSharp.112.1.0`, `System.Data.SqlClient.4.9.0`) contendo artefatos típicos de pacote distribuído (`lib/`, `runtimes/`, `tools/`, `analyzers/`, `ref/`, `native/`, `content/`, `PACKAGE.md` ou `*.dll`).
     - Também ignora qualquer diretório com padrão `<Id>.<Major>.<Minor>...` em pastas customizadas de pacotes caso contenha `.nupkg` ou `.signature.p7s` sem manifesto autoral.
   - **`env/` (Virtualenv Python vs. Configuração de App)**:
     - Ignora `env/` **somente** se contiver `pyvenv.cfg`, `Scripts/activate`, `bin/activate` ou `Lib/site-packages`.
   - **`deps/` (Elixir Mix)**:
     - Ignora `deps/` somente quando o diretório pai possuir `mix.exs`.
   - **`Library/` e `Temp/` (Unity) / `Intermediate/` e `Saved/` (Unreal)**:
     - Ignora `Library`/`Temp` somente quando o diretório pai contiver `Assets` e `ProjectSettings`.
     - Ignora `Intermediate`/`Saved` somente quando o diretório pai contiver arquivo `*.uproject`.
4. **Suporte a `.brainignore` por Projeto**:
   - Caso exista `projects/<nome>/.brainignore`, aplica suas regras simples de pastas/arquivos relativos ao projeto, impedindo apenas que os contratos obrigatórios (`PROJECT.md`, `CURRENT_STATE.md`, `ARCHITECTURE.md`, `LESSONS_LEARNED.md`) sejam ocultados por engano.

#### 2.3. Filtro `O(1)` sem I/O para o `fs.watch` (`shouldIgnoreWatchPath(relPath)`)
- Opera exclusivamente sobre a string do caminho recebido pelo evento `fs.watch` (zero chamadas `fs.statSync`/`fs.readdirSync`), descartando:
  - Qualquer segmento de diretório da lista inequívoca acima ou segmento `packages/<Id>.<Major>.<Minor>.../`;
  - Eventos de arquivos de código compilado, binários, locks, caches e código-fonte (`.dll`, `.exe`, `.pdb`, `.nupkg`, `.cache`, `.suo`, `.user`, `.class`, `.jar`, `.pyc`, `.pyo`, `.o`, `.obj`, `.so`, `.dylib`, `.log`, `.tmp`, `.cs`, `.ts`, `.tsx`, `.jsx`, `.py`, `.java`, `.kt`, `.go`, `.rs`, `.php`, `.rb`, `.cpp`, `.c`, `.h`).
- **Preserva integralmente** eventos de `.md`, `.json`, pontes sem extensão (`.cursorrules`, `.windsurfrules`, `.clinerules`, `.brainignore`) e criação/remoção de pastas em `projects/`.

---

### Pilar 3 — Unificação nos 7 Subsistemas & Governança `.NET Framework`

| Arquivo | O que será ajustado |
| :--- | :--- |
| `scripts/doctor.js` | Usa `fs-ignore.js` em `getAllMarkdownFiles` e `checkJavaScriptSyntax`; aciona `autoAdoptUnlinkedProjects` quando `AUTO_FIX` estiver ativo. |
| `scripts/scan-vault.js` | Substitui `ignoredFolders` fixo por `fs-ignore.js` (limpando Sidebar, Grafo Neural 3D e busca BM25 / `Ctrl+K` em `brain-search.js`). |
| `scripts/project-healer.js` | Usa `fs-ignore.js` e restringe `healMarkdownFileLinks` em repositórios de código existentes (vinculados ou clonados) apenas aos contratos, pontes de IA e pastas de governança (`DECISIONS/`, `MEMORY/`, `RESEARCH/`, `SPECS/`, `AI/`, `DATABASE/`, `API/`, `TESTS/` e prefixo customizado das pontes), nunca reescrevendo `.md` legados dentro de `src/` ou do código da empresa. |
| `scripts/brain-mcp.js` | Usa `fs-ignore.js` em `walkMarkdownFiles`, impedindo que `README.md` de pacotes externos ocupem o limite de 80 arquivos ou distorçam `measureProjectDocBaselineTokens`. |
| `server.js` | 1. Delega `POST /api/projects/link` para `scripts/project-linker.js`;<br/>2. Aciona `autoAdoptUnlinkedProjects` no boot e no `fs.watch`;<br/>3. Aplica `fs-ignore.js` em `/api/projects/:name/backup` (protegendo o dossiê contra pacotes de terceiros), em `countFiles` (`/details`) e `shouldIgnoreWatchPath` no `fs.watch`. |
| `scripts/link-project.js` | Remove código duplicado e delega 100% da vinculação e inicialização para `scripts/project-linker.js`. |
| `scripts/governance-advanced.js` | Usa `fs-ignore.js` na busca de subpastas de projeto e adiciona leitura de **`packages.config`** (`<package id="..." version="..." />`) no detector `ADR_STACK_DRIFT`, garantindo paridade entre `.NET Framework` legado e `.NET` moderno. |

---

### Pilar 4 — Parser de Links Markdown Blindado & Severidade em Código Legado

1. **Helper Compartilhado `scripts/markdown-links.js` (usado por `doctor.js` e `project-healer.js`)**:
   - Remove blocos cercados (```` ```...``` ```` e `~~~...~~~`).
   - Preserva links inteiros entre crases inline (ex.: `` `[Nao tocar](./currentState.md)` ``) como exemplos de código **ignorados** (mantendo 100% de compatibilidade com `test-project-healer.js`).
   - Desembrulha rótulos com código inline em links clicáveis reais (ex.: `` [`ARCHITECTURE.md`](./ARCHITECTURE.md) ``) para que sejam devidamente validados.
   - Impede que `[rótulo]` ou `(destino)` atravessem quebras de linha (`\r\n`), eliminando falsos matches multilinhas (como o Erro #26).
   - Suporta parênteses balanceados de 1 nível no caminho (`./docs/arquitetura-(v2).md`), destinos entre `<...>` (`<./meu arquivo.md>`) e títulos opcionais (`./ARCHITECTURE.md "Visão Geral"`), preservando âncoras e títulos ao aplicar `AUTO_FIX`.
   - Ignora protocolos URI externos (`http://`, `https://`, `mailto:`, `tel:`, `data:`, `vscode://`, `cursor://`, `sidecar://`, `conversation://`), mantendo a validação de bloqueio `HARDCODED_FILE_URL` para `file:///`.
2. **Severidade Inteligente no `doctor.js` para Repositórios de Código Existentes**:
   - Links quebrados em **qualquer contrato, ponte de IA, pasta de governança do projeto ou documento do Hub Central** continuam sendo **`❌ ERRO DE INTEGRIDADE`** (reprovam com `exit 1`).
   - Links quebrados em **arquivos `.md` pré-existentes do código-fonte** de um repositório externo/clonado (ex.: um `src/ModuloAntigo/README.md` de 2019 fora das pastas de governança do Second Brain) são reportados como **`⚠️ AVISO [REPO_MARKDOWN_BROKEN_LINK]`** por padrão (e viram `❌ ERRO` caso o usuário execute `npm run doctor -- --strict`).

---

## 3. Plano de Testes e Validação de Regressão Zero

1. **Nova Suíte Automatizada `scripts/test-multistack-and-onboarding.js`** (integrada automaticamente ao `npm test`):
   - **Caso Real `.NET Framework` (`AppConsoles`)**: valida pacotes NuGet em `packages/Microsoft.Identity.Client.4.76.0/README.md`, `RestSharp.112.1.0/README.md` e `System.Data.SqlClient.4.9.0/PACKAGE.md` (com e sem `.nupkg`, na raiz e em subpasta de Solution) → **0 erros no `doctor`, 0 nós de pacotes no `scanVault`, 0 arquivos de pacotes no `/backup` e no MCP**.
   - **Proteção de Monorepos**: valida `packages/web-ui/README.md` (com `package.json`) e `packages/core-api/README.md` (com `.csproj` / `src/`) → **100% preservados e validados**.
   - **Cobertura Multi-Stack**: valida exclusão de `venv/` (Python) vs preservação de `env/README.md` (config de app), `target/` (Java/Rust), `vendor/` (PHP/Go), `Pods/` (iOS), `deps/` com `mix.exs` (Elixir), `Library/` com `Assets`+`ProjectSettings` (Unity) vs preservação de `Library/` autoral C#, e `.brainignore`.
   - **Unificação SSOT & Auto-Onboarding Brownfield**:
     - Testa vinculação via `linkExternalProject` (com symlink/junção) e testa cópia/`git clone` direto em `projects/MeuLegado/` (sem `isSymbolicLink()`), comprovando que `autoAdoptUnlinkedProjects` executa a mesma função `bootstrapExistingProject`, criando `PROJECT.md`, `CURRENT_STATE.md`, `ARCHITECTURE.md`, `LESSONS_LEARNED.md`, `DECISIONS/`, `MEMORY/sessions/` e pontes com `./` sem sobrescrever arquivos pré-existentes.
   - **Governança `.NET Framework` (`packages.config`)**: valida detecção de `ADR_STACK_DRIFT` lendo pacotes proibidos declarados em `packages.config`.
   - **Parser de Links Markdown**: valida não-ocorrência do Erro #26 multilinhas, validação de `` [`ARQUIVO.md`](./link.md) ``, preservação de `` `[exemplo](./ignorar.md)` ``, caminhos com parênteses `guia-(v2).md` e títulos CommonMark `"..."`.
2. **Validação Completa da Plataforma**:
   - Executar todas as **15 verificações** de `npm test` (as 14 existentes + a nova suíte).
   - Executar `npm run doctor` em **Português (PT)**, alternar para **Inglês (`npm run lang:en`)**, validar `npm run doctor` em **EN** e restaurar **PT (`npm run lang:pt`)** — espelhando 100% o pipeline `.github/workflows/ci.yml`.
   - Atualizar `memory/current-state.md` e registrar o aprendizado arquitetural em `memory/lessons-learned.md` ao concluir a implementação aprovada.
