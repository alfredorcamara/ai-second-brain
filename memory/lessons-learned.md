# Lições Aprendidas Universais — AI Second Brain

> Registros perenes de engenharia, governança e integração com IA.
> Devem ser consultados pelo desenvolvedor e por qualquer agente de IA antes de arquitetar código.

---

## 🏛️ Princípios Dourados de Governança com IA

1. **Zero Fabricação**: O modelo NUNCA deve inventar bibliotecas inexistentes, rotas especulativas ou regras que não constam nos contratos.
2. **Código Determinístico Antes de LLM (JEV-First)**: Se uma tarefa puder ser resolvida com regras determinísticas, regex ou código tradicional, não use IA generativa.
3. **Catálogos 100% Dinâmicos**: NUNCA crie listas fixas (hardcoded) de modelos de IA no código ou HTML. O catálogo deve ser consultado em tempo real via API do provedor.
4. **Isolamento de Segredos**: Credenciais e chaves de API NUNCA são gravadas no Git; pertencem exclusivamente ao arquivo local `.env`.

---

## 📐 Lições Arquiteturais do Framework

### Lição: Roteamento Cirúrgico de Especificações e Limites de Token
- **Contexto**: Documentos de especificação extensos passados inteiramente para o modelo geravam estouro de tokens de saída (`max_tokens`) e loops de repetição.
- **Padrão Correto**: Roteamento semântico de seções. Escopo e regras de negócio alimentam o `PROJECT.md`. Esquemas de banco, tabelas e endpoints alimentam `ARCHITECTURE.md`. Arquivos com código de alta densidade devem ser gerados em chamadas dedicadas com retorno limpo.

### Lição: Triagem Determinística de Erros de IA via Motor JEV (402/429/413/OTPM/Modelo Fraco) e Auto-Ajuste de `max_tokens`
- **Contexto**: Falhas de provedores de IA (créditos esgotados `402`, cota/rate limit `429`, teto de tokens de saída por minuto `OTPM` em planos gratuitos com URLs de upsell contendo `billing`, ou JSON malformado/resposta vazia de modelos menores) vazavam mensagens técnicas cruas em inglês ou confundiam limites gratuitos com falta de créditos.
- **Padrão Correto**: Toda falha de inferência de IA deve passar pelo `AiErrorDecisionProvider` (`scripts/ai-error-decision-provider.js`, padrão JEV em 0ms/0 tokens) — removendo URLs antes de checar termos de cobrança, priorizando `OTPM/TPM` antes de créditos e nunca sugerindo o provedor já ativo. Além disso, o `ai-gateway.js` deve aplicar **auto-ajuste automático de `max_tokens`** (~92% do limite reportado pela API) quando receber `reduce max_tokens` / `OTPM Limit X, Requested Y`.

### Lição: Auto-Retomada Segura com Contador Regressivo para Erros Transitórios de IA (ADR-G014)
- **Contexto**: Em erros temporários de janela de tokens (TPM/OTPM), rate limit 429, instabilidade 5xx ou timeout, exigir espera passiva e clique manual repetido quebra o fluxo da síntese em tempo real; por outro lado, ativar retry cego em erros de credencial/cota diária, sem limpeza de ciclo de vida ou contando tentativas acumuladas em vez de falhas sem avanço, causaria loops infinitos ou interrupções prematuras em pesquisas longas (ex.: travar em 8/9 arquivos mesmo progredindo).
- **Padrão Correto**: A elegibilidade e o tempo do countdown devem ser decididos deterministicamente pelo motor JEV (`autoRetry` em `ai-error-decision-provider.js`), priorizando `retryAfter` do provedor (teto 120s) e bloqueando erros que exigem ação humana. No Cockpit, `AiAutoRetryManager` gerencia um único timer por contexto com autolimpeza baseada em presença/visibilidade no DOM, pausa automática ao abrir Configurações de IA ou `#aiErrorModal`, botão **Tentar Agora** sempre clicável (via registro interno `registeredActions`, sem código inline escapado), controle de **Pausar/Retomar**, limpeza automática do alerta vermelho do topo (`clearAiInferenceError()`) após recuperação bem-sucedida e **teto anti-loop baseado em progresso** (máximo de 3 tentativas consecutivas sem avanço; qualquer progresso real novo chama `recordProgress()` e zera o contador para `0/3`).

### Lição: Armazenamento em UTC vs. Agrupamento por Fuso Horário IANA do Cliente
- **Contexto**: Agrupar eventos de telemetria (`byDay` em `scripts/usage-ledger.js`) ou gerar datas de contratos/projetos usando `new Date().toISOString().slice(0, 10)` (UTC) fazia com que atividades realizadas após as 21:00 no Brasil (`UTC-3`) fossem contabilizadas no dia seguinte (ex.: dia 14 aparecendo como dia 15). Usar GPS ou APIs de GeoIP quebraria a privacidade 100% local/offline e falharia com VPN.
- **Padrão Correto**: Persistir timestamps sempre em **UTC ISO-8601** (imutável e retroativo), mas agrupar e exibir datas usando o **fuso horário IANA nativo do navegador** (`Intl.DateTimeFormat().resolvedOptions().timeZone`) enviado via `?tz=...` com validação e fallback seguro para o fuso do SO (`resolveTimeZone` / `formatDateKeyInTz` em `scripts/usage-ledger.js`). Na UI, exibir o rótulo limpo `🕒 Horário local (UTC-X)` deixando o nome técnico da cidade IANA no tooltip.

### Lição: Proteção contra Truncamento em Arquivos Grandes (>500 KB) no Preview de Diff da IDE
- **Contexto**: Ao editar arquivos monolíticos acima de ~512 KB (como `docs/brain-ui/app.js`, com ~708 KB) por meio de ferramentas de edição com pré-visualização de diff na IDE, a revisão de diff pode truncar o arquivo na fronteira de 512 KB inserindo literalmente `... [truncated for diff preview]` e apagando o restante do arquivo, causando `SyntaxError` silencioso e travando a tela de boot do Cockpit em `0%`.
- **Padrão Correto**:
  1. Ao aplicar alterações em arquivos >500 KB (como `docs/brain-ui/app.js`), preferir scripts Node determinísticos de patch aplicados diretamente no disco ou modularizar novos recursos em arquivos dedicados, evitando depender de revisões de diff truncadas.
  2. Sempre validar com `node --check docs/brain-ui/app.js` e confirmar a integridade do total de linhas após qualquer alteração.
  3. Como evolução arquitetural recomendada, extrair novos subsistemas do Cockpit em módulos JS separados carregados em `index.html` em vez de continuar inflando `app.js`.

### Lição: Preservação de Documentos de Origem em `SPECS/`
- **Contexto**: Documentos de briefing ou PRDs fornecidos no início do projeto corriam o risco de ser esquecidos após a geração dos contratos.
- **Padrão Correto**: Salvar cópias de briefing em `SPECS/` do projeto garante rastreabilidade e impede que a IA faça perguntas redundantes durante sabatinas técnicas.

### Lição: Blindagem de Modais Interativos e Prevenção de Descarte Acidental de Dados
- **Contexto**: Modais com formulários e editores (Quickstart, descrição expandida, configurações de IA) fechavam involuntariamente por cliques acidentais no backdrop (ex: encostar no touchpad ao digitar), submissão automática por tecla `Enter` em inputs ou tecla `ESC`.
- **Padrão Correto**: Modais com entrada de dados DEVEM adotar Backdrop Estático (com feedback visual sutil de pulso/shake ao clicar fora) e nunca fechar sem ação explícita do usuário. A tecla `ESC` deve checar por progresso ou modificações ativas e exigir confirmação prévia antes de qualquer descarte. Formulários devem prevenir submissão por `Enter` acidental em campos de texto.

### Lição: Pontes de IA como Roteadores Estáticos (SSOT) vs. Duplicação de Estado
- **Contexto**: Embutir resumos (snapshots de stack, status e próximos passos) dentro dos arquivos de ponte (`.cursorrules`, `copilot-instructions.md`, `CLAUDE.md`, etc.) gera desatualização silenciosa (*drift*) quando os contratos são editados via IDE e induz o LLM ao "atalho preguiçoso" (deixar de abrir `PROJECT.md` e `CURRENT_STATE.md`).
- **Padrão Correto**: Todas as 7 pontes devem ser geradas por uma fonte única (`scripts/bridge-templates.js`) com exatamente o mesmo corpo de regras, atuando exclusivamente como **roteadores e constituição estática** (bloqueio de leitura obrigatória dos contratos reais), sem duplicar dados dinâmicos do projeto.

### Lição: Integração Multi-IDE via MCP Local + Proxy ACP (`usage_update`) e Validação Real de Conteúdo
- **Contexto**: Cada IDE descobre servidores MCP em locais e formatos diferentes (ex.: VS Code usa `.vscode/mcp.json` com chave `"servers"`, Visual Studio Pro usa `.mcp.json` com `"servers"`, Claude Code/Windsurf/Cline usam `.mcp.json` com `"mcpServers"`, Cursor usa `.cursor/mcp.json` e Google Antigravity usa `~/.gemini/config/mcp_config.json`). Além disso, checar apenas `fs.existsSync(bridgeFile)` gerava falsos positivos em projetos antigos que já tinham um `GEMINI.md` sem as regras MCP, e IDEs de conta fechada (GitHub Copilot / Cursor) não expõem tokens brutos de geração de código via MCP.
- **Padrão Correto**:
  1. Usar transporte **`stdio`** (`scripts/brain-mcp.js`) para que a IDE inicie o servidor silenciosamente mesmo com o Cockpit fechado, gravando telemetria direto em `.brain-telemetry/*.jsonl` (com watcher SSE no `server.js`).
  2. Validar status de configuração lendo o **conteúdo real** no disco: JSON válido + `rootKey` exata + `BRAIN_IDE_CLIENT` + existência do script `brain-mcp.js` + presença das instruções MCP (`ai-second-brain` e `get_project_context`) dentro da ponte `.md`, sempre escopado ao projeto selecionado e com `Cache-Control: no-store`.
  3. Ao remover MCP, remover apenas a entrada `"ai-second-brain"` preservando outros servidores MCP do usuário.
  4. Para captura de **tokens reais e custo real** de todo prompt de codificação em agentes abertos (Claude Code, Gemini CLI, Codex CLI, Zed, JetBrains), usar o **Proxy ACP transparente** (`scripts/brain-acp-proxy.js`) ouvindo `session/update` (`usage_update`) com cálculo de delta incremental por sessão e zero prompts armazenados.

### Lição: Auto-Cura Determinística de Contratos, Case-Insensitivity no Windows (NTFS) e Sincronia do Doctor
- **Contexto**: Agentes de IA externos operando nas máquinas dos desenvolvedores podem renomear/criar arquivos contratuais com nomenclatura errada (ex.: `currentState.md` em vez de `CURRENT_STATE.md`), escrever links com capitalização errada (`./architecture.md`) ou inventar links para caminhos inexistentes (`/docs/api-spec`). Além disso, no Windows (NTFS case-insensitive), `fs.existsSync('architecture.md')` retorna `true` mesmo quando o arquivo no disco é `ARCHITECTURE.md`, mascarando links que quebram em Linux/CI; e refactors de HTML que removem IDs (como `topVersionTag`) geram falsos positivos permanentes no `doctor.js` se `requiredIds` não for atualizado em conjunto.
- **Padrão Correto**:
  1. **Verificação Case-Sensitive Real (`existsWithExactCase`)**: Nunca confiar apenas em `fs.existsSync` para validar links portáveis — sempre confirmar o nome exato em `fs.readdirSync(parentDir)`.
  2. **Auto-Cura Segura em Tempo Real (`scripts/project-healer.js`)**: Normalizar apenas casos 100% determinísticos (rename em 2 passos no Windows com guarda anti-conflito + reescrita de links preservando blocos fenced ```` ``` ```` e código inline `` `...` ``), com trava de reentrância (`isHealingWatcher`) e ignorando arquivos `.__heal_` no `server.js`. Nunca apagar links para caminhos inexistentes — reportá-los com sugestões e instruções estruturadas para o agente de IA.
  3. **Sincronia de Refactors com o Doctor**: Sempre que remover um elemento/ID monitorado em `docs/brain-ui/index.html`, atualizar no mesmo commit `scripts/doctor.js` e `scripts/sync-version.js`.

### Lição: Breadcrumbs Profundos (`•••`), Bloqueio de Fuzzy-Match em Pastas e Modais Fluidos (`clamp` + `dvh`)
- **Contexto**: Em caminhos profundos (7+ segmentos como `projects/<proj>/RESEARCH/<slug>/knowledge/<doc>.md`), breadcrumbs sem `white-space: nowrap` e `.breadcrumbs` sem `min-width: 0` quebravam em 2 linhas e empurravam `.topbar-actions` para fora do monitor. Além disso, ao clicar em uma pasta no breadcrumb, `navigateTo(folderPath)` chamava `VAULT.getFile(folderPath)` → `_fuzzyFindFile()`, abrindo silenciosamente o 1º arquivo `.md` da pasta e desorientando o usuário. Por fim, modais de leitura densa travados em `780px` ficavam subdimensionados em monitores Full HD/QHD.
- **Padrão Correto**:
  1. **Topbar Blindada + Colapso `•••`**: Sempre combinar `.breadcrumbs { flex: 1; min-width: 0 }`, `.topbar-actions { flex-shrink: 0 }`, itens `white-space: nowrap`, raiz compacta `🧠` em subpáginas e menu `•••` hierárquico com selo explícito de destino (`Painel`, `Projeto`, `Research Lab`, `Pasta`).
  2. **Exact-Match Antes de Fuzzy-Match em Navegação**: Em `navigateTo(path)`, nunca permitir que um prefixo de diretório (`path + '/'`) caia em `_fuzzyFindFile()`. Rotear pastas estruturais (`projects/<nome>`, `RESEARCH`, `MEMORY`) para suas abas nativas do Cockpit e subpastas de documentos para um **Explorador de Pasta** com botão `← Voltar para <último arquivo>` e destaque `👁️ Lido agora`.
  3. **Modais de Leitura Proporcionais (`vw` + `dvh` unificados)**: Evitar combinar larguras amplas (`1140px+`) com `min-height` baixo (`480px`), pois gera aspecto achatado (`> 2.3:1`) no estado vazio e salto de altura ao carregar resultados. Abrir diretamente em proporção equilibrada (`width: min(1280px, 90vw)` × `height: min(86dvh, 900px)`, com `margin: auto` para centralizar estados vazios/loading dentro de `flex-direction: column`) e breakpoints dedicados para notebooks (`1366×768` / escala 125%).

### Lição: Filtro Multi-Stack de Dependências (NuGet `packages/` vs. Monorepos), Não-Uso de `.gitignore` e SSOT em Onboarding Brownfield
- **Contexto**: Em projetos `.NET Framework` clássicos (`packages.config`), o NuGet extrai pacotes de terceiros em `packages/<Pacote>.<Versão>/` contendo `README.md` / `PACKAGE.md` oficiais da Microsoft com links relativos inexistentes fora do GitHub deles, gerando falsos positivos no `doctor.js`, nós intrusos no Grafo 3D, poluição no `/backup` e consumo indevido de slots no MCP. Por outro lado, ignorar `packages/` cegamente esconderia módulos autorais de Monorepos (`packages/web-ui`), e usar `.gitignore` para esconder arquivos do Second Brain ocultaria `projects/*` (da raiz) ou notas privadas de IA que o dev colocou no `.gitignore` justamente para não subir no repositório corporativo. Além disso, desenvolvedores podem tanto vincular pastas via tela/CLI (`isSymbolicLink()`) quanto copiar/clonar projetos direto em `projects/<nome>/` (`!isSymbolicLink()`).
- **Padrão Correto**:
  1. **Fonte Única de Exclusão (`scripts/fs-ignore.js`)**: Nunca manter listas `ignoredFolders` separadas por script; compartilhar o mesmo filtro entre `doctor.js`, `scan-vault.js` (`ignoreBackups: false`), `project-healer.js`, `brain-mcp.js`, `server.js` (`/backup`, `countFiles` e `shouldIgnoreWatchPath` em `O(1)`) e `governance-advanced.js` (incluindo leitura de `packages.config`). Em pastas ambíguas (`packages/`, `env/`, `Library/`, `deps/`), aplicar **trava dupla**: nunca ignorar subpastas com manifesto/código autoral (`package.json`, `*.csproj`, `src/`, etc.) e exigir assinatura técnica real (`repositories.config`, `.nupkg`/`.nuspec`/`.signature.p7s` ou `<Id>.<SemVer>` com artefatos binários `lib/`/`tools/`/`runtimes/`/`PACKAGE.md`). Nunca usar `.gitignore` como filtro do cofre — usar `.brainignore` explícito com proteção dos contratos obrigatórios.
  2. **Motor Único de Vinculação e Auto-Onboarding (`scripts/project-linker.js`)**: Jamais clonar a lógica de criação de contratos/pontes entre tela (`POST /api/projects/link`), CLI (`link-project.js`) e auto-detecção de pastas copiadas/clonadas em `projects/<nome>/` (`!isSymbolicLink()`). Todos devem chamar `bootstrapExistingProject()`, respeitando locks ativos do Git (`.git/*.lock`), janela de estabilização de 2.5s no `fs.watch`, contratos em subpasta customizada e nunca recriando pontes após o projeto já possuir `PROJECT.md` + `CURRENT_STATE.md`.
  3. **Isolamento de Markdown Legado & Parser CommonMark Linear (`scripts/markdown-links.js`)**: Nunca permitir match multilinhas em `[rótulo](destino)`, validar `` [`ARQUIVO.md`](./link.md) `` preservando `` `[exemplo](./ignorar.md)` `` intocado, e em repositórios de código existentes nunca auto-editar `.md` fora do escopo de governança do Second Brain.

---

## 🗄️ Arquivo de Lições Específicas
- [Lições de Performance Audiovisual e UI (MP4, GOP e Compositor)](archive/video-and-ui-lessons.md)
