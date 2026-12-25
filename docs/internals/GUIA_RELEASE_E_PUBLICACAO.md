# Guia Oficial de Merge, Versionamento e Publicação de Release (Mantenedor)

> **Escopo Exclusivo de Manutenção do Produto:** Este guia aplica-se **somente** quando o mantenedor (Alfredo) solicitar o merge na `main`, incremento de versão (`vX.Y.Z`) ou publicação de release do próprio framework **AI Second Brain** e de sua Landing Page / Demo oficial.
> **Isolamento:** Este arquivo vive em `docs/internals/` (ignorado pelo `scan-vault.js` e `doctor.js`), mantendo o Cockpit e o Grafo 3D dos usuários finais 100% limpos.

---

## 1. Topologia dos Dois Repositórios

No ambiente de manutenção, existem **dois repositórios Git irmãos** lado a lado na mesma pasta-mãe:

1. **`AI_SECOND_BRAIN/`** (`https://github.com/alfredorcamara/ai-second-brain.git`):
   - Código-fonte do servidor, Cockpit (`docs/brain-ui/`), scripts, MCP/ACP, testes e cofre bilíngue (`.locales/pt/` e `.locales/en/`).
   - **Fonte Única da Verdade (SSOT) da versão:** `package.json` (`"version": "X.Y.Z"`). O Cockpit lê a versão dinamicamente de `package.json` via `/api/system/version`.
2. **`../AI_SECOND_BRAIN-SITE/`** (`https://github.com/alfredorcamara/ai-second-brain-site.git`):
   - Landing Page pública (`index.html`, `js/i18n.dict.js`), Blog e Demo interativa no GitHub Pages (`demo/demo-mode.js`, `demo/vault-data.js`, `demo/app.js`, etc.).

---

## 2. Os 5 Erros Proibidos (Nunca Cometa!)

1. **NUNCA edite apenas o `CHANGELOG.md` achando que mudou a versão:** sem atualizar o `package.json` via `node scripts/sync-version.js X.Y.Z`, o Cockpit e a Landing Page continuarão exibindo a versão antiga!
2. **NUNCA esqueça a paridade do `.locales/`:** sempre que atualizar `CHANGELOG.md`, `decisions/GLOBAL_DECISIONS.md` ou `memory/current-state.md`, atualize **também** as cópias em `.locales/pt/` (cópia idêntica do PT) e `.locales/en/` (versão em inglês). Caso contrário, o botão `PT ⇄ EN` acusará falso positivo de "arquivo customizado".
3. **NUNCA crie a tag Git `vX.Y.Z` ANTES do commit final do `sync-version.js`:** a tag `vX.Y.Z` deve apontar exatamente para o commit final na `main` em que o `package.json` já contém `"version": "X.Y.Z"`.
4. **NUNCA esqueça de sincronizar e dar push no repositório irmão `../AI_SECOND_BRAIN-SITE`:** a Landing Page e a Demo pública precisam subir juntas na mesma versão.
5. **NUNCA pare apenas no `git push origin vX.Y.Z`:** enviar uma tag Git **não cria** a **GitHub Release** oficial na aba *Releases* do GitHub. É obrigatório publicar a Release oficial via API do GitHub (ou `gh release create`).

---

## 3. Passo a Passo Determinístico de Merge & Release (`vX.Y.Z`)

Execute os passos abaixo **exatamente nesta ordem**, a partir da pasta `AI_SECOND_BRAIN/`:

### Passo 1 — Validar Testes e Integridade Antes do Merge
```powershell
npm test
npm run doctor
```
- `npm test` deve aprovar **100% das suítes** (`0 falhas`).
- No `npm run doctor`, verifique que `scripts` e `links` estão 100% íntegros (ignore apenas eventuais pastas rascunho locais não-rastreadas em `projects/`, que estão no `.gitignore`).
- Se estiver em uma branch de feature, faça o merge na `main`:
  ```powershell
  git checkout main
  git pull origin main
  git merge <nome-da-branch> --no-ff
  ```

### Passo 2 — Atualizar `CHANGELOG.md` e `memory/current-state.md` com Paridade Bilíngue (`.locales/`)
1. Adicione a seção `## [X.Y.Z] — AAAA-MM-DD` no topo de:
   - `CHANGELOG.md` (Português)
   - `.locales/en/CHANGELOG.md` (Inglês)
2. Atualize a versão no cabeçalho de:
   - `memory/current-state.md` (Português)
   - `.locales/en/memory/current-state.md` (Inglês)
3. Espelhe os arquivos PT canônicos para `.locales/pt/` (para manter hash SHA-256 idêntico):
   ```powershell
   Copy-Item CHANGELOG.md .locales\pt\CHANGELOG.md -Force
   Copy-Item memory\current-state.md .locales\pt\memory\current-state.md -Force
   ```
   *(Se a release adicionou uma nova ADR em `decisions/GLOBAL_DECISIONS.md`, garanta que `.locales/pt/decisions/GLOBAL_DECISIONS.md` e `.locales/en/decisions/GLOBAL_DECISIONS.md` também estejam sincronizados).*

### Passo 3 — Propagar a Versão `X.Y.Z` para `package.json`, Landing Page e Demo
 *(Nota: se `docs/brain-ui/index.html` ganhou algum novo container HTML estrutural nesta versão, replique apenas esse container cirurgicamente em `../AI_SECOND_BRAIN-SITE/demo/index.html` preservando o título `[Demo]` e o `demo-mode.js`).*

Execute:
```powershell
node scripts/sync-version.js X.Y.Z
npm run build:demo
npm run doctor
```
O que esses comandos fazem automaticamente:
- Atualizam `package.json` para `"version": "X.Y.Z"` (SSOT do Cockpit);
- Atualizam `docs/brain-ui/vault-locales.js`;
- Atualizam `../AI_SECOND_BRAIN-SITE/index.html` (badge `vX.Y.Z Oficial` e links `/releases/tag/vX.Y.Z`), `js/i18n.dict.js` e `demo/demo-mode.js` (`version: 'X.Y.Z'`);
- Copiam os 10 arquivos visuais do Cockpit para `../AI_SECOND_BRAIN-SITE/demo/`;
- Reconstroem o snapshot curado `../AI_SECOND_BRAIN-SITE/demo/vault-data.js` (sem expor projetos privados de `projects/`).

### Passo 4 — Commitar, Criar a Tag `vX.Y.Z` e Enviar Push nos DOIS Repositórios

1. **No repositório principal (`AI_SECOND_BRAIN`):**
   ```powershell
   git status -sb
   git add package.json CHANGELOG.md .locales/pt/CHANGELOG.md .locales/en/CHANGELOG.md memory/current-state.md .locales/pt/memory/current-state.md .locales/en/memory/current-state.md docs/brain-ui/vault-locales.js
   git commit -m "release(vX.Y.Z): <título resumido da release>"
   git tag -a vX.Y.Z -m "vX.Y.Z — <título resumido da release>"
   git push origin main
   git push origin vX.Y.Z
   ```

2. **No repositório da Landing Page & Demo (`../AI_SECOND_BRAIN-SITE`):**
   ```powershell
   cd ..\AI_SECOND_BRAIN-SITE
   git status -sb
   git add index.html js/i18n.dict.js demo/
   git commit -m "release(vX.Y.Z): sync landing page and demo to vX.Y.Z"
   git push origin main
   cd ..\AI_SECOND_BRAIN
   ```

### Passo 5 — Publicar a GitHub Release Oficial (Obrigatório!)

Uma tag Git sozinha não cria a página de Release oficial apontada pelos botões da Landing Page (`/releases/tag/vX.Y.Z`).
- Se a CLI `gh` estiver disponível:
  ```powershell
  gh release create vX.Y.Z --title "vX.Y.Z — <Título>" --notes "<Notas extraídas da seção [X.Y.Z] do CHANGELOG.md>"
  ```
- **Caso `gh` não esteja instalada no Windows (padrão deste ambiente):** publique diretamente via API HTTPS nativa do Node.js reutilizando o token autenticado do Git Credential Manager (`git credential fill` para `host=github.com`), fazendo `POST https://api.github.com/repos/alfredorcamara/ai-second-brain/releases` com:
  - `tag_name`: `"vX.Y.Z"`
  - `target_commitish`: `"main"`
  - `name`: `"vX.Y.Z — <Título>"`
  - `body`: conteúdo Markdown exato da seção `## [X.Y.Z]` do `CHANGELOG.md`
  - `draft`: `false`, `prerelease`: `false`

---

## 4. Checklist Final de Conferência Pós-Release

- [ ] `package.json` em `AI_SECOND_BRAIN` mostra `"version": "X.Y.Z"`.
- [ ] `git rev-parse vX.Y.Z^{commit}` é idêntico a `git rev-parse HEAD` na `main` de `AI_SECOND_BRAIN`.
- [ ] `../AI_SECOND_BRAIN-SITE` está com `git status` limpo e sincronizado com `origin/main`.
- [ ] A URL `https://github.com/alfredorcamara/ai-second-brain/releases/tag/vX.Y.Z` responde com a **Release Oficial** publicada (e não apenas uma página vazia de tag).
