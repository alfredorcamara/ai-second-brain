# Research Lab — Laboratório de Conhecimento Autônomo

> **Subsistema de Pesquisa Inteligente e Catalogação Contínua do AI Second Brain**  
> Documento de Referência Arquitetural e Operacional

---

## 1. Visão Geral

O **Research Lab** é um subsistema do AI Second Brain que permite a cada projeto criar **Laboratórios de Pesquisa Temática**.

Em vez de buscas genéricas ou conversas efêmeras, o Research Lab opera de maneira autônoma e contextualizada:
1. O desenvolvedor define livremente um tema ou dúvida tecnológica para o seu projeto.
2. A IA lê os contratos existentes do projeto (`PROJECT.md`, `ARCHITECTURE.md`) e refina o briefing, garantindo que a pesquisa atenda às restrições e objetivos reais daquele projeto.
3. O tema é decomposto em sub-tópicos com taxonomia clara.
4. O motor cataloga todo o conhecimento em arquivos `.md` organizados e versionados no disco sob a pasta do projeto.
5. Os arquivos gerados alimentam o Grafo Neural 3D do projeto e a memória de longo prazo.

---

## 2. As Duas Camadas de Conhecimento

Cada laboratório de pesquisa separa os aprendizados em duas camadas complementares:

```
projects/<nome-do-projeto>/RESEARCH/<slug-da-pesquisa>/
├── _meta.json                # Metadados, status e histórico de definições (Prompt Vivo)
├── OVERVIEW.md               # Panorama executivo e mapa neural dos tópicos
├── knowledge/                # CAMADA 1: CONHECIMENTO TEÓRICO E CONCEITUAL
│   ├── regras_fundamentais.md
│   ├── estado_da_arte.md
│   └── analise_comparativa.md
└── actionable/               # CAMADA 2: ESPECIFICAÇÕES APLICÁVEIS AO PROJETO
    ├── arquitetura_proposta.md
    ├── schema_sugerido.md
    └── regras_de_negocio.md
```

- **Camada 1 (`knowledge/`)**: O "quê" e o "porquê". Princípios, estado da arte, referências de mercado, fundamentos conceituais.
- **Camada 2 (`actionable/`)**: O "como aplicar no projeto". Especificações técnicas, pseudocódigo, decisões de schema e regras adaptadas à stack real do projeto.

---

## 3. O Conceito de "Prompt Vivo"

A definição de uma pesquisa não é estática. No AI Second Brain, adotamos o conceito de **Prompt Vivo**:
- O desenvolvedor pode reescrever a intenção ou ajustar o foco a qualquer momento.
- A IA pode sugerir melhorias no texto ("✨ Melhorar com IA") levando em conta o estado atual da governança.
- Cada nova versão da definição é registrada em `definitionHistory` dentro de `_meta.json`.
- Pesquisas futuras ou re-execuções comparam o histórico para identificar contradições, novidades ou complementações necessárias, sem perder o histórico anterior.

---

## 4. Arquitetura Técnica & Stack

- **Motor de Inferência**: Universal AI Gateway (BYOK — *Bring Your Own Key*)
  - **Provedores Suportados**: Google Gemini, OpenAI, Anthropic Claude, Groq Cloud, Ollama Local e OpenRouter
  - **Configuração**: Chave e provedor gerenciados localmente em `.env` e configuráveis dinamicamente via interface web
- **Zero Dependências**: Cliente nativo implementado em `scripts/ai-gateway.js` usando os módulos padrão do Node.js (`https`, `http`, `fs`, `path`).
- **Sanitização & Resiliência para Modelos Menores**: Extração tolerante via `parseJsonLoose`, validação de schema com 1 tentativa automática de reparo na decomposição e validação de saída mínima na síntese (evitando gravar arquivos vazios ou truncados).
- **Auto-Ajuste Automático de `max_tokens` (Limites OTPM / Planos Gratuitos)**: Quando um provedor (ex.: Groq Cloud no plano gratuito `on_demand`) rejeita uma chamada porque o `max_tokens` solicitado excede o teto de tokens de saída por minuto (`OTPM`, ex.: `Limit 1000, Requested 3500`), o `ai-gateway.js` detecta automaticamente o teto informado pela API e reenvia a requisição ajustando `max_tokens` para ~92% do limite (margem de segurança de 50 tokens, mínimo de 256), permitindo concluir a síntese sem interromper a pesquisa nem exigir upgrade pago.
- **Triagem Determinística de Erros com Motor JEV (`scripts/ai-error-decision-provider.js`)**: `AiErrorDecisionProvider extends IDecisionProvider` classifica erros de IA em 0ms (zero tokens) — diferenciando limites gratuitos de tokens por minuto (`JEV-ERR-OTPM-LIMIT`, esclarecendo que não é obrigatório adicionar créditos), falta real de créditos (`402`, ignorando URLs de upsell), cota diária vs. rate limit temporário (`429`), contexto excedido (`413`), falha de qualidade/estrutura de modelo fraco (`WEAK_MODEL_OUTPUT`), autenticação (`401/403`), modelo descontinuado (`404`), sobrecarga (`5xx`) e Ollama offline — gerando cards amigáveis com botões de ação direta (`⚙️ Trocar Modelo / Provedor`, `🔄 Tentar Novamente`) e detalhes técnicos recolhíveis.
- **Geração & Mensagens 100% Bilíngues (PT ⇄ EN)**: `SYSTEM_PROMPTS`, prompts de usuário, `OVERVIEW.md`, frontmatter (`language`), rodapés, eventos SSE e mensagens de erro respeitam o idioma configurado no projeto (`brain.config.json` / `X-Brain-Lang`).
- **Testes Unitários**: Cobertura automatizada em `scripts/test-ai-error-jev.js` (`node scripts/test-ai-error-jev.js`) e `scripts/test-usage-ledger.js` (`node scripts/test-usage-ledger.js`).
- **Telemetria Local & Cache Persistente (`💚 Economia de IA`)**: Cada chamada de IA e cada arquivo reaproveitado (com frontmatter `tokens:`) alimentam o ledger local `.brain-telemetry/usage-AAAA-MM.jsonl` (ignorado pelo Git, zero prompts armazenados), com cache persistente opcional em `.brain-telemetry/cache/`, tabela editável `config/ai-pricing.json`, alerta de orçamento mensal (80%) e visualização ao vivo na aba **`💚 Economia de IA`** do Cockpit.

---

## 5. Endpoints da API REST (`server.js`)

| Método | Rota | Descrição |
|---|---|---|
| `GET` | `/api/ai/status` | Retorna o status de configuração da IA conectada ativa (provedor, modelo e máscara da chave) |
| `POST` | `/api/ai/refine-prompt` | Refina uma intenção bruta do usuário usando o contexto de `PROJECT.md` e `ARCHITECTURE.md` |
| `POST` | `/api/ai/decompose` | Decompõe o tema em lista de sub-tópicos com categoria (`knowledge` ou `actionable`) |
| `GET` | `/api/projects/:name/research` | Lista todos os laboratórios de pesquisa criados para o projeto indicado |
| `POST` | `/api/projects/:name/research` | Cria a estrutura física no disco para um novo laboratório (`_meta.json`, `OVERVIEW.md`, pastas) |
| `POST` | `/api/projects/:name/research/:slug/definition` | Atualiza a definição do laboratório com histórico versionado (Prompt Vivo) |
| `POST` | `/api/projects/:name/research/:slug/run` | Dispara o motor autônomo de síntese técnica e gravação dos arquivos `.md` no disco |
| `GET` | `/api/projects/:name/research/:slug/status` | Retorna se a pesquisa autônoma está em execução no momento |

---

## 6. Roadmap de Implementação

- [x] **Etapa 1: Backend & Motor de IA Conectado** (Concluído em 2026-10-02 / Expandido no ADR-G006)
  - Módulo nativo `scripts/ai-gateway.js` com suporte multi-provedor BYOK
  - Endpoints REST no `server.js`
  - Proteção de variáveis em `.env` e `.gitignore`
  - Testes de integração validados com sucesso
- [x] **Etapa 2: Interface Visual (Brain UI - UX/UI UAU)** (Concluído em 2026-10-02)
  - Aba dedicada `🔬 Research Lab` no Project Workspace com contador no badge
  - Hero Banner espacial com glassmorphism, pulso de status da IA conectada e métricas
  - Modal interativo de criação com botão mágico `✨ Melhorar com IA`
  - Split View Comparador "Antes vs Depois" com aceitação/edição em 1 clique
  - Prévia de decomposição temática com chips luminosos (`knowledge` vs `actionable`)
  - Cards 3D de laboratórios com caixa do Prompt Vivo, contadores e ações rápidas
  - Modal de Prompt Vivo com linha do tempo de versões anteriores (`definitionHistory`)
  - Integração nativa com o gerenciador de arquivos do sistema (Explorer, Finder ou Linux) para abrir pastas de pesquisa físicas
  - Correção de layout eliminando qualquer sobreposição do título com o badge `🟢 Ativo`
- [x] **Etapa 3: Motor de Execução Autônoma e Síntese de Conhecimento** (Concluído em 2026-10-02)
  - Motor de pesquisa autônoma implementado em `scripts/research-engine.js`
  - Síntese de artigos técnicos aprofundados com arquitetura, exemplos práticos de código, schemas de banco e trade-offs
  - Taxonomia em duas camadas: gravação física em `knowledge/` e `actionable/`
  - Resiliência com auto-retry e detecção de TPM/Rate limit na API do provedor ativo
  - Resumabilidade inteligente: arquivos pré-existentes são preservados sem retrabalho
  - Consolidação automática em `OVERVIEW.md` com links relativos navegáveis
  - Integração com o Grafo Neural 3D (`scripts/scan-vault.js`) com ícones específicos para cada camada de pesquisa
- [x] **Etapa 4: Resiliência JEV de Erros de IA & Geração Bilíngue (PT ⇄ EN)** (Concluído em 2026-12-10)
  - Classificador determinístico `AiErrorDecisionProvider` (`scripts/ai-error-decision-provider.js`) estendendo `IDecisionProvider`
  - Diagnóstico amigável e acionável no Cockpit para créditos esgotados, cota/rate limit, limite de contexto e modelos fracos, com preservação do progresso salvo
  - Resiliência na decomposição (`parseJsonLoose` + reparo automático) e validação de saída mínima na síntese
  - `SYSTEM_PROMPTS`, documentos `.md`, `OVERVIEW.md`, eventos SSE e mensagens de erro totalmente bilíngues (PT ⇄ EN)
  - Suite de testes unitários em `scripts/test-ai-error-jev.js`

