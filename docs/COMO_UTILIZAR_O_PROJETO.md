# Como Utilizar o AI Second Brain na Prática
## Guia Definitivo: Criação de Novos Projetos e Integração de Projetos Existentes

> **Este documento é o manual oficial de governança, onboarding e operação diária do AI Second Brain (Alfredo AI OS).**  
> Ele orienta passo a passo como iniciar novos projetos do zero (*greenfield*) e como acoplar projetos existentes (*brownfield*), garantindo persistência de memória, governança de IA, padronização técnica e rastreabilidade total de decisões.

---

## 📑 Sumário

1. [O Modelo Mental: Hub Central vs. Repositórios Satélites](#1-o-modelo-mental-hub-central-vs-repositórios-satélites)
2. [Cenário A: Criação de um NOVO Projeto do Zero (Greenfield)](#2-cenário-a-criação-de-um-novo-projeto-do-zero-greenfield)
3. [Cenário B: Integração de um Projeto JÁ EXISTENTE (Brownfield)](#3-cenário-b-integração-de-um-projeto-já-existente-brownfield)
4. [Operação do Dia a Dia: O Ciclo de Vida de uma Sessão de Trabalho](#4-operação-do-dia-a-dia-o-ciclo-de-vida-de-uma-sessão-de-trabalho)
5. [Governança e Roteamento de IA na Prática (AIJev First)](#5-governança-e-roteamento-de-ia-na-prática-aijev-first)
6. [Catálogo de Prompts Prontos para o Desenvolvedor](#6-catálogo-de-prompts-prontos-para-o-desenvolvedor)
7. [Checklists Operacionais de Consulta Rápida](#7-checklists-operacionais-de-consulta-rápida)

---

## 1. O Modelo Mental: Hub Central vs. Repositórios Satélites

O maior erro no desenvolvimento assistido por IA é manter instruções isoladas em chats temporários ou arquivos soltos que se perdem. No **AI Second Brain**, adotamos a arquitetura de **Hub de Conhecimento Central & Repositórios de Implementação**:

```mermaid
graph TD
    subgraph AI_SECOND_BRAIN ["🧠 HUB CENTRAL: AI_SECOND_BRAIN"]
        Rules[".agents/rules/<br/>Regras Absolutas"]
        Skills[".agents/skills/<br/>Fluxos Especializados"]
        Knowledge["knowledge/<br/>AIJev, Arquitetura, Gateway"]
        Memory["memory/<br/>Memória Persistente Global"]
        ProjectsMeta["projects/<br/>Documentação & Decisões dos Projetos"]
        Visualizer["docs/brain-ui/<br/>Grafo Neural 3D & Dashboard"]
    end

    subgraph Repos ["💻 REPOSITÓRIOS DE CÓDIGO (Satélites Físicos)"]
        Proj1["API / Backend<br/>(Repo Node / Go / .NET)"]
        Proj2["Game<br/>(Repo Unity / Godot)"]
        Proj3["App Mobile<br/>(Repo Flutter / React Native)"]
        ProjNew["Seu Novo Projeto<br/>(Repo Greenfield)"]
    end

    ProjectsMeta -.-> Proj1
    ProjectsMeta -.-> Proj2
    ProjectsMeta -.-> Proj3
    ProjectsMeta -.-> ProjNew
    Rules ==> Repos
    Knowledge ==> Repos
```

### Onde mora cada informação?

| Tipo de Dado | Onde Fica? | Finalidade |
| :--- | :--- | :--- |
| **Código-Fonte Executável** | No repositório físico do projeto (ex: `C:\Projetos\SaaS\MeuProjeto`) | Compilação, testes, Dockerfiles, builds de CI/CD. |
| **Memória do Seu Projeto** | `AI_SECOND_BRAIN/projects/<nome>/CURRENT_STATE.md` & `MEMORY/` | O que foi feito, tarefas ativas, bloqueios e sessões do seu software. |
| **Visão Geral e Stack do Projeto** | `AI_SECOND_BRAIN/projects/<nome>/PROJECT.md` | Contexto de negócio, regras e definições técnicas do seu software. |
| **Decisões Arquiteturais (ADRs)** | `AI_SECOND_BRAIN/projects/<nome>/DECISIONS/` | Histórico imutável de por que certas escolhas foram feitas no seu projeto. |
| **Mapeamento de Casos de IA** | `AI_SECOND_BRAIN/projects/<nome>/AI/` | Onde e como a IA é usada (AIJev, regras ou LLM) no seu software. |
| **Memória Global do Framework** | `AI_SECOND_BRAIN/memory/` | Estado e histórico do próprio AI Second Brain (servidor, visualizador, motor de IA). |
| **Regras Universais de Qualidade** | `AI_SECOND_BRAIN/.agents/rules/` | Padrões de C#, SQL Server, Segurança, etc. compartilhados por todos os projetos. |

> 💡 **Nota de Isolamento:** A pasta raiz `memory/` registra o histórico da **plataforma** AI Second Brain como produto. Cada projeto que você criar ou conectar terá sua memória e decisões mantidas **estritamente isoladas** dentro de `projects/<nome>/`, garantindo zero poluição ou interferência entre projetos.

---

## 2. Cenário A: Criação de um NOVO Projeto do Zero (Greenfield)

Quando você for criar um novo produto SaaS, aplicativo, automação ou jogo, você tem duas formas de iniciar: **diretamente pela interface visual (Quickstart Studio)** ou **conversando com o agente no chat da IDE**.

### Método 1: Quickstart Studio no Portal Web (Recomendado)

No portal web (`http://localhost:3333`), clique no botão **`+ Novo Projeto`** no topo da tela. O modal oferece dois caminhos claros de inicialização no **Passo 2**:

1. **⚡ Modo Express (50ms)**:
   - Criação instantânea e 100% determinística no disco.
   - Gera a estrutura canônica com os 4 contratos de governança padrão prontos para edição manual posterior.
   - Ideal quando você já tem clareza absoluta da arquitetura e quer apenas começar a codificar imediatamente.

2. **🎯 Modo Assistido com IA (Grill Studio & Sabatina Focada)**:
   - O Arquiteto de IA formula de 3 a 4 perguntas técnicas dinâmicas adaptadas à stack escolhida (ex: ORM, Mensageria, Estratégia de Autenticação).
   - **Accordion Inteligente / Modo Focado**: Apenas 1 pergunta permanece expandida por vez. Ao clicar em uma opção de resposta rápida (chip), o valor é preenchido e o sistema avança suavemente (220ms) para a próxima pergunta pendente, eliminando rolagens e mantendo os botões de ação sempre visíveis.
   - **Auditoria de Respostas**: O sistema valida se as respostas são coerentes e não estão vazias antes de sintetizar os contratos.
   - **Cockpit de Síntese Neural em Tempo Real (Zero Tela Congelada & SSE)**:
     - Ao clicar em *"Gerar Contratos com IA"*, a interface não fica opaca ou travada: abre-se a esteira visual com 4 cards (`📑 Extração de Requisitos`, `📄 PROJECT.md`, `🏗️ ARCHITECTURE.md`, `⚖️ CURRENT_STATE.md & ADR-0001`).
     - O progresso de cada contrato é transmitido em tempo real pelo backend via Server-Sent Events (SSE), exibindo cronômetro, velocidade de geração e console de telemetria técnica viva.
   - **Refinamento Cirúrgico com "Prompt Vivo" & Motor JEV**:
     - **Governança JEV First (Nível 4 Composto)**: O motor nativo local `RulesDecisionProvider` (`scripts/decision-provider.js`) avalia o feedback em 0ms antes de qualquer chamada generativa.
     - **Isolamento e Não-Poluição**: Instruções de tabelas, schemas SQL ou endpoints afetam **exclusivamente** `ARCHITECTURE.md`, sem duplicar dados em `PROJECT.md` ou `CURRENT_STATE.md`.
     - **Detecção de Dúvida Técnica (*Human-in-the-Loop*)**: Ao detectar ambiguidades em domínios críticos (como pagamentos, mensageria, autenticação ou deploy vagos), o sistema não alucina: abre o modal de clarificação técnica com perguntas e chips de sugestões em 1 clique (preenchimento mandatório).
     - **Auto-Switch Visual**: Alterna automaticamente para a aba do contrato alterado com animação de destaque (`tab-flash-active`).
     - **Botão `↺ Desfazer` (Undo)**: Permite reverter instantaneamente qualquer alteração da IA para o rascunho anterior sem recarregar a tela.
   - **Guarda Anti-Descarte Acidental & Confirmação de Saída**:
     - Protege o formulário contra saídas involuntárias. Se você clicar fora do modal, no botão `✕` ou pressionar `Escape` enquanto preenche o projeto no Passo 2, um diálogo em dark glass solicita confirmação (*"← Continuar Preenchendo"* vs *"Sim, Descartar e Sair"*), garantindo que suas respostas da sabatina nunca sejam perdidas.
   - **Aprovação Humana Obrigatória**: O projeto só é gravado no disco após clique explícito em `💾 Aprovar e Criar Projeto no Disco`. Ao gravar com sucesso, o fluxo transiciona para o Passo 3 ("Conectado!") e pode ser concluído imediatamente sem confirmações.

---

### Método 2: Solicitar Onboarding ao Agente no Chat da IDE

Se preferir trabalhar via chat do Antigravity, Claude Code ou Cursor:

```mermaid
sequenceDiagram
    autonumber
    actor Dev as Alfredo (Você)
    participant Agent as Antigravity Agent
    participant Brain as AI_SECOND_BRAIN
    participant Repo as Novo Repositório de Código

    Dev->>Agent: "Quero criar um novo projeto chamado [Nome]. Ele faz [X]."
    Agent->>Brain: Ativa Skill project-onboarding
    Agent->>Brain: Cria estrutura em projects/[Nome]/ a partir dos templates
    Agent->>Dev: Solicita detalhes técnicos ou sugere arquitetura
    Dev->>Agent: Aprova definições de Stack & Decisões Iniciais
    Agent->>Brain: Grava PROJECT.md, ARCHITECTURE.md, CURRENT_STATE.md e ADR-001
    Agent->>Brain: Atualiza README.md, GEMINI.md e Grafo Neural 3D
    Agent->>Repo: Inicializa o repositório de código com instruções vinculadas
    Agent->>Dev: Projeto pronto para desenvolvimento do MVP!
```

#### Passo 1: Solicitar o Onboarding ao Agente no Antigravity
No chat do Antigravity, envie a seguinte mensagem:

> *"Quero criar um novo projeto chamado **BillingFlow**. É uma API .NET 9 de conciliação de pagamentos com SQL Server, mensageria RabbitMQ e validação de regras com AIJev. Execute o onboarding desse projeto no Second Brain."*

O agente acionará a skill `project-onboarding`.

#### Passo 2: Estrutura que o Agente cria em `projects/BillingFlow/`
O agente criará a pasta canônica do projeto dentro do Segundo Cérebro:

```text
projects/BillingFlow/
├── PROJECT.md                # Visão geral, objetivos de negócio, stack, restrições
├── ARCHITECTURE.md           # Desenho arquitetural (Clean Arch, endpoints, banco)
├── CURRENT_STATE.md          # Estado de partida (Fase: Concepção / Setup inicial)
├── DECISIONS/                # Registro de Decisões Arquiteturais (ADRs)
│   └── ADR-001-stack-inicial.md
├── AI/                       # Governança de IA do projeto
│   ├── AI_USE_CASES.md       # Classificação de cada caso (AIJev vs LLM)
│   └── AI_ARCHITECTURE.md    # Como o AI Gateway será plugado
├── DATABASE/                 # Schemas SQL, tabelas planejadas e índices
├── API/                      # Contratos OpenAPI / Swagger / Endpoints
├── TESTS/                    # Pirâmide de testes (Unitários, Integração)
└── MEMORY/                   # Sessões diárias de trabalho deste projeto
    └── sessions/
```

### Passo 3: Criar o Repositório Físico do Código
No diretório onde você armazena seus códigos (ex: `C:\Projetos\SaaS\BillingFlow`):
1. Crie o projeto ou rode o scaffolding do framework (ex: `dotnet new webapi -n BillingFlow`).
2. Crie na raiz do repositório um arquivo `GEMINI.md` (ou `CLAUDE.md` / `.cursorrules`) apontando para o Segundo Cérebro:

```markdown
# BillingFlow — Instruções de Desenvolvimento

> Este projeto é governado pelo **AI Second Brain** do Alfredo.
> Antes de implementar código ou tomar decisões, consulte a documentação oficial em:
> C:\Projetos\SaaS\Google Antigravity\Projetos\AI_SECOND_BRAIN\projects\BillingFlow\

## Diretrizes Mandatórias
1. Siga as regras globais de .NET em: `AI_SECOND_BRAIN/.agents/rules/04-dotnet.md`
2. Siga as regras de banco de dados em: `AI_SECOND_BRAIN/.agents/rules/05-sql-server.md`
3. Decisões de IA devem seguir: `AI_SECOND_BRAIN/knowledge/ai/AIJEV.md`
4. Não altere arquitetura sem registrar um novo ADR em `AI_SECOND_BRAIN/projects/BillingFlow/DECISIONS/`.
```

### Passo 4: Registrar a Governança de IA (AI Decision Gate)
Se o novo projeto for utilizar qualquer forma de inteligência:
1. Abra `projects/BillingFlow/AI/AI_USE_CASES.md`.
2. Para cada necessidade, preencha a tabela de decisão:
   - *Exemplo 1:* "Identificar divergência no valor do boleto" → **Código Determinístico** (`Math.Abs(pago - esperado) > 0`).
   - *Exemplo 2:* "Classificar risco de chargeback por padrão de histórico" → **AIJev / Jev Decision Tree**.
   - *Exemplo 3:* "Gerar e-mail amigável explicando a conciliação ao cliente" → **LLM** (Gemini / Claude via AI Gateway com fallback).

---

## 3. Cenário B: Integração de um Projeto JÁ EXISTENTE (Brownfield)

Se você já possui um projeto com repositório próprio, código em produção e anos de desenvolvimento (como uma API legado, um Console App `.NET Framework`, um monorepo ou qualquer sistema da sua empresa), **você não precisa reescrever o código nem mover a pasta física do repositório**. 

O objetivo do Segundo Cérebro é ser a **memória e inteligência governante** desse projeto.

### Três Formas Unificadas de Conectar um Projeto Existente (`scripts/project-linker.js` — SSOT):
Todas as formas abaixo executam exatamente o **mesmo motor canônico** (`bootstrapExistingProject`), criando automaticamente os contratos ausentes (`PROJECT.md`, `CURRENT_STATE.md`, `ARCHITECTURE.md`, `LESSONS_LEARNED.md`), as pastas `DECISIONS/` e `MEMORY/sessions/` e a ponte de IA com prefixo `./` — **sem nunca sobrescrever arquivos existentes**:
1. **Pelo Cockpit Web (Recomendado):** Clique em **`✨ Conectar Novo Projeto`** → **`Vincular Projeto Existente`** e cole o caminho da pasta.
2. **Pelo Terminal (CLI):** Execute `npm run project:link <nome> "C:\Caminho\Do\Projeto"`.
3. **Auto-Onboarding Direto em `projects/<nome>/`:** Caso você copie, mova ou faça `git clone` de um repositório diretamente dentro de `projects/<nome>/`, o AI Second Brain detecta automaticamente (no boot, no watcher em tempo real com estabilização de `2.5s` ou no `npm run doctor`) e inicializa toda a governança sem precisar passar pela tela!

> 🛡️ **Blindagem Multi-Stack Automática & `.brainignore` (`scripts/fs-ignore.js`):**  
> Ao conectar projetos de qualquer tecnologia ou geração, o AI Second Brain **ignora automaticamente** pastas de dependências de terceiros, ambientes virtuais e caches — incluindo `packages/` do NuGet (`.NET Framework` com `packages.config` e caches NuGet V3 do `.NET Core / .NET 5+`), `node_modules`, `venv` / `.venv` / `__pypackages__` (preservando pastas `env/` de configuração), `target` (Java/Rust), `vendor` (PHP/Go/Ruby), `Pods` (iOS), `deps` (Elixir), `Library` (Unity) e `bazel-*` — **sem esconder pacotes autorais de Monorepos** (`packages/web-ui`, `packages/Core.Api`).  
> • Arquivos `.md` pré-existentes do código legado fora da governança nunca sofrem edição automática pelo `project-healer.js` e aparecem apenas como `⚠️ AVISO` no `npm run doctor` (use `npm run doctor -- --strict` se quiser reprová-los).  
> • Se desejar ocultar alguma pasta específica do Segundo Cérebro sem mexer no `.gitignore` da equipe, crie um arquivo opcional **`.brainignore`** na raiz do projeto.

### Fluxo de Adoção para Projetos Existentes:

```mermaid
graph LR
    A["1. Varredura Não-Destrutiva<br/>(Ler código existente)"] --> B["2. Criar Pasta Satélite<br/>(projects/NomeProjeto/)"]
    B --> C["3. Documentar Stack Real<br/>(PROJECT.md)"]
    C --> D["4. Mapear Decisões Passadas<br/>(ADRs Retroativos)"]
    D --> E["5. Registrar Estado Atual<br/>(CURRENT_STATE.md)"]
    E --> F["6. Adicionar Ponte GEMINI.md<br/>(No repo do projeto)"]
```

### Passo 1: Executar a Varredura Inicial com o Agente
Abra o repositório existente no Antigravity ou passe o caminho do projeto para o agente:

> *"Tenho um projeto existente em `C:\Projetos\SaaS\MeuSistemaLegado`. Preciso que faça o onboarding dele no AI Second Brain. Analise a stack, o banco de dados, os endpoints e crie a documentação correspondente em `projects/MeuSistemaLegado/`."*

O agente executará a skill `project-onboarding` em modo brownfield:
1. Lê o `.csproj`, `package.json`, scripts SQL e Dockerfiles existentes.
2. Identifica bibliotecas de ORM (ex: Dapper, EF Core), serviços externos e autenticação.
3. Não modifica **nenhuma linha** de código do sistema legado.

### Passo 2: Criar os ADRs Retroativos (Crucial!)
Um dos maiores riscos ao usar IA em código legado é o agente tentar "reescrever tudo" usando padrões modernos que quebram o sistema em produção (por exemplo, querer substituir Dapper por EF Core ou trocar SQL Server por PostgreSQL).

Para blindar o projeto contra isso, crie ADRs retroativos:
- `DECISIONS/001-uso-de-dapper-e-procedures.md`:
  > *"Decisão: O projeto utiliza Dapper com Stored Procedures por requisitos de alta performance e compatibilidade com o legado. O agente de IA NUNCA deve tentar substituir Dapper por Entity Framework sem autorização expressa do Alfredo."*

### Passo 3: Registrar Bloqueios e Débitos Técnicos em `CURRENT_STATE.md`
No arquivo `projects/<nome>/CURRENT_STATE.md`, liste exatamente o estado operacional real:
- O que está 100% testado e funcionando.
- Quais são os "pontos sensíveis" (onde mexer com cuidado).
- Quais são os bugs conhecidos que ainda não foram corrigidos.
- Qual é o próximo objetivo prioritário.

### Passo 4: Onde Abrir a IDE? Cockpit Central vs. Repositório Isolado (Ponto de Atenção Crucial)

Uma dúvida frequente de qualquer desenvolvedor ao clonar o projeto é:  
**"Se eu abrir a pasta do meu projeto de forma isolada em outro editor/janela, as regras do Segundo Cérebro continuam funcionando?"**

A resposta depende do modo de trabalho escolhido:

#### Modo 1: AI Second Brain como Cockpit Central (RECOMENDADO ⭐)
Neste modo, você abre a pasta raiz `AI_SECOND_BRAIN` na sua IDE (Google Antigravity, VS Code, Cursor).
* **Como funciona:** Você acessa o seu código através do atalho/junção em `projects/<nome-do-projeto>/`.
* **Por que é o modo ideal:**
  * O agente de IA lê o `GEMINI.md` da raiz e todas as regras em `.agents/rules/` de forma nativa e automática.
  * Todas as **REGRAS ABSOLUTAS** (zero listas fixas de modelos de IA, Decision Gate, AIJev first, proibição de inventar contexto) se aplicam instantaneamente ao seu projeto.
  * Você mantém o Grafo Neural 3D, o Research Lab e as skills ativas no mesmo ambiente.
  * As lições aprendidas globais (`memory/lessons-learned.md`) protegem o seu código contra erros já documentados no passado.

#### Modo 2: Repositório Aberto Isoladamente em Outra Janela (Standalone)
Se você fechar o AI Second Brain e abrir **apenas a pasta física original do seu projeto** (ex: `C:\Projetos\MeuProjeto`) em uma nova janela:
* **O que acontece:** O agente de IA daquela nova janela **não** lerá o `GEMINI.md` da raiz do Segundo Cérebro por padrão, pois a IDE só enxerga as diretrizes da pasta raiz aberta naquele momento!
* **Como resolver (Criando a Ponte de Governança Agnóstica):**
  O **AI Second Brain é 100% agnóstico a qualquer IDE ou provedor de IA**. Ele não é exclusivo do Google Antigravity ou Gemini; ele oferece suporte nativo e idêntico para **Cursor AI, Claude Code, OpenAI Codex, Windsurf, GitHub Copilot e Cline**.

  Para que o agente da sua ferramenta favorita continue respeitando as regras e a memória mesmo trabalhando na pasta isolada, basta manter uma **Ponte de Governança** na raiz do seu repositório:
  
  | Sua Ferramenta / IDE | Arquivo de Ponte Lido | O que faz |
  | :--- | :--- | :--- |
  | **Padrão Aberto Universal** | `AGENTS.md` | Padrão agnóstico lido por agentes modernos (OpenAI, Codex, etc.) |
  | **Cursor AI** | `.cursorrules` | Injetado automaticamente no contexto do Cursor |
  | **Claude Code** | `CLAUDE.md` | Injetado na inicialização das sessões do Claude Code |
  | **Google Antigravity** | `GEMINI.md` | Injetado em todos os turnos de prompt no Antigravity |
  | **Windsurf (Cascade)** | `.windsurfrules` | Injetado no contexto do Windsurf |
  | **GitHub Copilot** | `.github/copilot-instructions.md` | Lidas pelo Copilot Chat no VS Code |
  | **Cline / Roo Code** | `.clinerules` | Injetado nas sessões do Cline |

  **Padrão SSOT das Pontes (`scripts/bridge-templates.js`):**
  Todas as 7 pontes são geradas a partir de uma fonte única e compartilham **exatamente o mesmo corpo de regras**, mudando apenas o título da ferramenta. Por design (**Fonte Única de Verdade — SSOT**), a ponte atua exclusivamente como **roteador e constituição de regras (estática)**: ela **não** armazena cópia da stack nem do estado do projeto, evitando desatualização (*drift*) e obrigando a IA a ler os contratos reais:
  ```markdown
  # Instruções para GitHub Copilot — MeuProjeto
  
  > Projeto governado pelo **AI Second Brain**. Estas regras valem para TODA resposta e TODA alteração de código neste repositório.
  > **Fonte Única de Verdade (SSOT):** Esta ponte define apenas o roteamento e as regras inegociáveis. Ela **não** armazena estado nem stack para evitar desatualização. É obrigatório ler os contratos abaixo antes de agir.
  
  ## 1. Contratos de Leitura Obrigatória (nesta ordem)
  1. `projects/MeuProjeto/PROJECT.md` — visão do produto, stack oficial e regras de negócio
  2. `projects/MeuProjeto/ARCHITECTURE.md` — desenho de componentes, fluxos de dados e padrões
  3. `projects/MeuProjeto/CURRENT_STATE.md` — estado atual, o que está pronto, em andamento e bloqueado
  4. `projects/MeuProjeto/DECISIONS/` — decisões arquiteturais imutáveis (ADRs) vigentes
  5. `projects/MeuProjeto/LESSONS_LEARNED.md` — erros e incidentes que não podem ser repetidos
  6. Lições globais do framework: `memory/lessons-learned.md`
  
  ## 2. Regras Absolutas de Governança
  - **Bloqueio de leitura:** NUNCA assuma a stack, proponha código ou altere a arquitetura sem antes ler `PROJECT.md`, `ARCHITECTURE.md` e `CURRENT_STATE.md`.
  - **Zero fabricação:** NUNCA invente bibliotecas, telas, endpoints, tabelas ou regras de negócio que não estejam nos contratos ou no pedido explícito do desenvolvedor.
  - **Transparência sobre lacunas:** Se uma informação não estiver documentada nos contratos, diga explicitamente: *"não consta nos contratos"* e pergunte antes de assumir.
  - **Proteção de stack e arquitetura:** NUNCA proponha tecnologia fora da stack oficial nem altere a arquitetura sem antes sugerir o registro de um novo ADR em `DECISIONS/`.
  - **Código determinístico primeiro (AI Decision Gate):** Prefira regras e código determinístico a chamadas de IA/LLM quando uma solução direta resolver.
  - **Segurança:** NUNCA grave segredos, chaves de API, tokens ou senhas em código, logs ou documentação.
  - **Catálogos dinâmicos:** NUNCA crie listas fixas (hardcoded) de modelos de IA; catálogos de modelos devem ser obtidos dinamicamente via API.
  ```

> 💡 **Automação Nativa & Gestão pelo Cockpit**: Ao executar `npm run project:new <nome>` ou `npm run project:link <nome> <caminho>`, o AI Second Brain **já gera automaticamente todas as 7 pontes padronizadas** (`.github/copilot-instructions.md`, `.cursorrules`, `CLAUDE.md`, `GEMINI.md`, `.windsurfrules`, `.clinerules` e `AGENTS.md`). Pelo **Cockpit Web**, você pode criar (`+`) ou excluir (`×` / `🗑️ Excluir`) qualquer ponte individualmente, usar **`🌐 Todas as IDEs`** / **`🗑️ Limpar Todas`** em 1 clique e configurar o **`📁 Prefixo dos caminhos nas pontes`** (ex.: `docs/second-brain/` ou `./`).

---

## 4. Operação do Dia a Dia: O Ciclo de Vida de uma Sessão de Trabalho

Para que o Segundo Cérebro funcione como uma extensão real da sua memória, toda sessão de desenvolvimento deve seguir o ciclo de 3 fases:

```
┌─────────────────────────────────────────────────────────────┐
│ 1. ENTRADA (Context Loading & Bootstrap)                    │
│ Cockpit: "Copiar Prompt para Agente" + Abrir VS Code/Cursor │
│ Ou no chat: "Vou trabalhar no [Projeto]. Carregue o estado."│
└──────────────────────────────┬──────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────┐
│ 2. DESENVOLVIMENTO (Skills & Governança)                    │
│ Implementação -> Testes -> Validação -> Revisão             │
└──────────────────────────────┬──────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────┐
│ 3. SAÍDA (Session Capture Assistido por IA: Draft & Commit) │
│ Cockpit: "Registrar Sessão" (Lê Git + Rascunho IA + Revisão)│
│ Ou no chat: "Finalizamos. Salve a memória da sessão."       │
└─────────────────────────────────────────────────────────────┘
```

### Opção A: Fluxo Visual pelo Cockpit Web (Recomendado ⭐)
1. **Início da Sessão (Prompt Bootstrap & IDE Hooks)**:
   - Abra o Cockpit (`npm start` em `http://localhost:3333/`).
   - No card do seu projeto, clique em **`✨ Copiar Prompt para Agente`**. O Cockpit copia automaticamente para sua área de transferência um prompt pré-aquecido contendo a constituição de regras, restrições e o estado atual exato do projeto.
   - Clique em **`💻 VS Code`** ou **`⚡ Cursor`** para abrir o repositório diretamente no editor desejado.
   - Cole o prompt no chat do agente e comece imediatamente a desenvolver.
2. **Durante a Sessão**:
   - Desenvolva com o agente seguindo os playbooks das skills (`new-feature`, `bug-investigation`, `database-review`, etc.).
   - Faça commits intermediários no Git normalmente.
3. **Fim da Sessão (Session Capture com IA — Draft & Commit)**:
   - Volte ao Cockpit e clique no botão **`🧠 Registrar Sessão`** no topo do workspace do projeto.
   - O Cockpit invoca o AI Gateway (Groq, OpenAI, Gemini, etc.), analisa automaticamente os commits recentes do Git e os arquivos modificados, e produz um **rascunho estruturado** de Entregas Realizadas, Lições Aprendidas e Próximos Passos.
   - **Revisão Humana Obrigatória**: Você pode editar qualquer parte do rascunho na tela.
   - Clique em **`💾 Confirmar e Gravar Memória`**: o sistema grava o arquivo histórico em `MEMORY/sessions/YYYY-MM-DD-resumo.md` e sincroniza o `CURRENT_STATE.md`.

---

### Opção B: Fluxo Conversacional via Terminal / Chat da IDE
Caso prefira operar 100% via terminal ou dentro do chat do agente:

#### 1. Início da Sessão
Antes de pedir código, peça o contexto:
> *"Vou trabalhar no [Nome do Projeto]. Me apresente o estado atual e os próximos passos."*

O agente lê:
- `projects/[Nome]/CURRENT_STATE.md`
- As últimas 3 sessões em `projects/[Nome]/MEMORY/sessions/`
- As decisões relevantes em `projects/[Nome]/DECISIONS/`

#### 2. Durante a Sessão
O agente utiliza as skills adequadas para cada atividade:
- **Vai criar endpoint ou serviço?** → Aciona a skill `new-feature`.
- **Apareceu um erro/bug?** → Aciona a skill `bug-investigation`.
- **Vai adicionar uma consulta SQL pesada?** → Aciona a skill `database-review`.
- **A feature envolve inteligência ou decisão?** → Aciona a skill `ai-decision-gate`.

#### 3. Fim da Sessão (Memory Flush)
Nunca encerre o chat sem registrar a sessão. Envie:
> *"Fechando os trabalhos de hoje no [Nome do Projeto]. Salve a memória da sessão e atualize o CURRENT_STATE."*

O agente:
1. Cria `projects/[Nome]/MEMORY/sessions/YYYY-MM-DD-resumo.md`.
2. Atualiza `CURRENT_STATE.md` com os itens concluídos e o que ficou pendente.
3. Se foi tomada uma decisão arquitetural relevante, cria o novo ADR correspondente.

---

## 5. Governança e Roteamento de IA na Prática (AIJev First)

Uma das diretrizes centrais do seu sistema é a **política AIJev First**. Quando um projeto precisa resolver um problema de decisão, classificação ou automação, o agente deve seguir rigorosamente a árvore de roteamento:

```mermaid
flowchart TD
    Task([Nova Demanda do Projeto]) --> Q1{É 100% determinística?<br/>Matemática, lógica booleana?}
    Q1 -- SIM --> Code[Implementar CÓDIGO PURO / REGRA DE NEGÓCIO<br/>Sem custo de IA, latência zero]
    Q1 -- NÃO --> Q2{É uma Decisão ou Classificação?<br/>Ex: Aprovar/Recusar, Categorizar, Rotear?}
    
    Q2 -- SIM --> AIJev[Avaliar AIJev / Jev<br/>Árvore de decisão explicável, rápida e barata]
    AIJev --> AIJevFit{AIJev atende os requisitos?}
    AIJevFit -- SIM --> ImplAIJev[Implementar via AIJev Pattern]
    AIJevFit -- NÃO --> AI_Gateway
    
    Q2 -- NÃO --> Q3{Precisa gerar texto, código ou sintetizar linguagem?}
    Q3 -- SIM --> AI_Gateway[AI Gateway Pattern<br/>Provedor Primário: Claude / Gemini<br/>Fallback automático + Cache + Observabilidade]
    Q3 -- NÃO --> Action[Execução de Script / Automação]
```

### Tabela Prática de Escolha Técnica:

| Necessidade | Tecnologia Recomendada | Por quê? |
| :--- | :--- | :--- |
| Validação de formulários, cálculos tributários, regras de autenticação | **Código C# / TypeScript Puro** | Custo zero, sem falhas de interpretação, determinismo 100%. |
| Classificação de severidade de erros de SQL Jobs | **AIJev / Jev First** | Muito mais rápido que LLM, sem custo de tokens, 100% auditável. |
| Detecção de anomalias em volume de transações | **AIJev / Algoritmo Estatístico** | Latência em milissegundos e comportamento previsível. |
| Roteamento de contratos e detecção de ambiguidade no Prompt Vivo | **RulesDecisionProvider (`scripts/decision-provider.js`)** | Padrão JEV nativo (0ms / 100% offline), classifica intenções e intercepta ambiguidades sem gastar tokens. |
| Diagnóstico detalhado em linguagem natural de por que um job falhou | **LLM (Claude 3.5 Sonnet / Gemini 1.5 Pro)** | Capacidade de raciocínio aberto e contextualização de stack traces. |
| Chatbot de suporte ao usuário final | **LLM com RAG via AI Gateway** | Respostas conversacionais alimentadas pela base de conhecimento. |

> 💡 **Motor de Decisão Nativo**: O AI Second Brain inclui a implementação canônica `RulesDecisionProvider` em [`scripts/decision-provider.js`](../scripts/decision-provider.js), que implementa `IDecisionProvider` com suporte a `ruleId`, `confidence` e `rationale` explicáveis.

### Painel `💚 Economia de IA` (FinOps Local · Sem Admin Key)
No Cockpit Web, a aba **`💚 Economia de IA`** (também acessível pelo mini-widget no topo) acompanha em tempo real o impacto financeiro e técnico da governança:
- **Consumo exato vs. Economia (🟢 Medido e 🟡 Estimado):** mede tokens reais de entrada/saída de todas as chamadas e contabiliza separadamente a economia por **Cache persistente em disco** (`.brain-telemetry/cache/`), **Reaproveitamento no Research Lab**, **Decisões JEV (0ms)**, **Contexto cirúrgico** e **IDE Conectada via MCP**.
- **Compatível com qualquer API Key comum:** não exige chave administrativa; exibe cabeçalhos de *rate limit* (`TPM`/`RPM`), saldo da chave no OpenRouter (quando ativo), alerta opcional de orçamento mensal (80%), toggle **`USD ⇄ BRL`** (taxa manual), tabela editável em `config/ai-pricing.json` e exportação CSV.
- **Privacidade corporativa:** o ledger `.brain-telemetry/usage-AAAA-MM.jsonl` é ignorado pelo Git e grava **zero prompts ou código-fonte** — apenas contadores numéricos.

### Integração Universal de IDEs via MCP Local (`scripts/brain-mcp.js`)
Para que a sua IDE (VS Code + GitHub Copilot, Visual Studio Professional, Claude Code, Antigravity, Cursor AI, Windsurf, Cline / Roo ou Padrão Universal) consulte o Segundo Cérebro automaticamente enquanto você programa — **sem digitar comandos manuais** e **mesmo com o Cockpit fechado**:
1. Abra o painel **`💚 Economia de IA`** no Cockpit e clique em **`Conectar IDE (MCP)`** (ou no banner do topo).
2. Selecione o **Projeto** e a **IDE ou Assistente de IA** desejada.
3. Clique em **`⚡ Configurar automaticamente`**: o Cockpit cria ou mescla com segurança o arquivo MCP (`.vscode/mcp.json`, `.mcp.json` ou `.cursor/mcp.json`, preservando outros servidores MCP existentes) e ativa o gatilho automático na ponte correspondente (`GEMINI.md`, `CLAUDE.md`, `.github/copilot-instructions.md`, `.cursorrules`, `.windsurfrules`, `.clinerules` ou `AGENTS.md`).
4. Abra o projeto na IDE em **Agent Mode** e programe normalmente: a IA chamará `get_project_context`, `search_brain`, `get_research_summary`, `check_decision_gate` e `log_dev_session` sob demanda, registrando a economia de contexto em tempo real no painel.
- **Remoção segura:** quando precisar desconectar uma IDE, o botão **`🗑️ Remover MCP`** remove apenas a entrada `ai-second-brain` do JSON (preservando outros servidores MCP, a ponte `.md` e o histórico de economia).
- **Transparência sobre contas fechadas (GitHub Copilot / Cursor):** IDEs de conta fechada não expõem tokens brutos de geração de código; via MCP, o painel mede com honestidade o contexto cirúrgico entregue e as decisões economizadas pelo AI Second Brain.

### Telemetria de Consumo Real via Proxy ACP (`scripts/brain-acp-proxy.js`)
Para desenvolvedores que utilizam agentes e editores compatíveis com o **Agent Client Protocol (ACP)** — como **Claude Code (ACP)**, **Gemini CLI (ACP)**, **Codex CLI (ACP)**, **Zed Editor** e **JetBrains IDEs** — é possível capturar **100% dos tokens reais e custo real** de todo prompt de codificação (mesmo prompts simples que não consultam nenhum `.md`):
1. No modal **`Conectar sua IDE ao AI Second Brain`**, alterne para a aba superior **`ACP · Consumo Real de Código`**.
2. Selecione o **Projeto** e o **Agente ou Editor ACP** desejado.
3. Clique em **`📋 Copiar JSON ACP`** (ou copie o comando wrapper na aba **JSON / Comando**) e cole na configuração `agent_servers` do seu editor.
4. O `brain-acp-proxy.js` repassa o tráfego `stdio` de forma 100% transparente e escuta passivamente apenas os eventos oficiais `session/update` (`usage_update`), gravando deltas numéricos de tokens e custo em `.brain-telemetry/` com **zero prompts ou código-fonte armazenados**.

---

## 6. Catálogo de Prompts Prontos para o Desenvolvedor

Guarde esta seção para copiar e colar no Antigravity:

### Para Iniciar um Novo Projeto:
```text
Ative a skill project-onboarding. Quero criar um novo projeto chamado [NOME].
Objetivo: [Descreva em 2 frases o que ele faz].
Stack pretendida: [.NET / React / Python / SQL Server / etc.].
Ele utilizará IA para: [Descreva onde entra a inteligência, se houver].
Crie a estrutura completa em projects/[NOME]/ com os templates preenchidos.
```

### Para Plugar um Projeto Existente:
```text
Ative a skill project-onboarding para um projeto existente localizado em [CAMINHO_DO_PROJETO].
Analise a estrutura atual sem alterar código, identifique a stack e crie a documentação
correspondente em projects/[NOME_DO_PROJETO]/. Em seguida, extraia as 3 principais
decisões de arquitetura já consolidadas para salvar como ADRs iniciais.
```

### Para Iniciar o Dia de Trabalho:
```text
Vou focar no projeto [NOME] hoje.
Leia o CURRENT_STATE.md e as últimas decisões em DECISIONS/.
Me apresente:
1. O que foi feito recentemente.
2. Quais são as tarefas prioritárias de hoje.
3. Há algum bloqueio registrado?
```

### Prompt Bootstrap em 1 Clique (Gerado pelo Cockpit):
No Cockpit (`http://localhost:3333/`), ao clicar em **`✨ Copiar Prompt para Agente`**, o sistema gera automaticamente este payload pré-aquecido para você colar no Cursor, Claude, Antigravity ou Windsurf:

```text
Você é o agente de desenvolvimento oficial deste projeto.
Antes de propor ou escrever qualquer código:
1. Leia as regras de engenharia em .agents/rules/
2. Respeite o CURRENT_STATE.md e as decisões arquiteturais em DECISIONS/
3. Jamais invente regras de negócio ou contexto inexistente.
4. Prioridade determinística sempre: código puro primeiro, AIJev para decisões, LLM apenas para geração aberta.
Projeto ativo: [NOME_DO_PROJETO]
Caminho físico: [CAMINHO_DO_PROJETO]
Stack: [STACK_TECNICA]

Consulte o CURRENT_STATE.md e me diga onde paramos e qual o próximo passo prioritário.
```

### Para Implementar uma Nova Feature com IA:
```text
Quero adicionar a seguinte funcionalidade no projeto [NOME]:
[Descreva a feature].
Passe pela skill ai-decision-gate: analise se ela deve ser determinística, usar AIJev ou LLM.
Apresente a proposta de implementação antes de escrever o código.
```

### Para Encerrar a Sessão e Salvar a Memória:
```text
Ative a skill session-memory. Finalizamos a sessão de trabalho no projeto [NOME].
O que fizemos: [Breve lista ou deixe o agente listar a partir do git diff].
Decisões tomadas: [Liste se houver].
Próximos passos: [Liste o que faremos amanhã].
Grave o arquivo de sessão e atualize o CURRENT_STATE.md do projeto.
```

---

## 7. Checklists Operacionais de Consulta Rápida

### ✅ Checklist: Novo Projeto (Greenfield)
- [ ] Criada a pasta `projects/<nome-do-projeto>/` no Second Brain.
- [ ] Preenchido `PROJECT.md` com objetivo, stack e restrições.
- [ ] Preenchido `ARCHITECTURE.md` com os diagramas de componentes.
- [ ] Preenchido `CURRENT_STATE.md` com a milestone inicial.
- [ ] Registrado `DECISIONS/001-stack-inicial.md`.
- [ ] Se tiver IA, preenchido `AI/AI_USE_CASES.md` avaliando AIJev First.
- [ ] Criado o repositório de código e adicionado `GEMINI.md` apontando para o Second Brain.
- [ ] Adicionado o projeto à tabela de projetos em `README.md` e `GEMINI.md` raiz.
- [ ] Visualizado e testado o novo nó no **Grafo Neural 3D** (`docs/brain-ui/`).

### ✅ Checklist: Projeto Existente (Brownfield)
- [ ] Mapeado repositório original sem modificar código.
- [ ] Criada pasta satélite `projects/<nome-existente>/`.
- [ ] Documentada a stack real em `PROJECT.md` (versões exatas de runtime e libs).
- [ ] Registrados os ADRs retroativos das decisões que **não podem ser violadas**.
- [ ] Registrados os débitos técnicos e pontos críticos em `CURRENT_STATE.md`.
- [ ] Adicionado arquivo de contexto no repositório de código (`GEMINI.md` / `.cursorrules`).
- [ ] Avaliadas oportunidades de melhoria de IA com AI Gateway.

### ✅ Checklist: Fim de Turno / Manutenção Contínua
- [ ] Código testado e com build verde no repositório.
- [ ] Skill `session-memory` executada para gerar o arquivo diário.
- [ ] `CURRENT_STATE.md` atualizado com o progresso real.
- [ ] Nenhuma decisão arquitetural ficou "apenas no chat" — todas viraram ADR.
- [ ] Commit e push realizados no repositório do projeto e no `AI_SECOND_BRAIN`.
