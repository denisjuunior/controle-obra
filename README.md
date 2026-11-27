# Controle de Obra — app instalável

Casca PWA (GitHub Pages) que abre o Web App do Apps Script em tela cheia e se oferece para instalar sozinha.

## Publicar (1 vez)
1. GitHub → **New repository** → nome `controle-obra` → Public → Create.
2. **Add file → Upload files**: envie TODO o conteúdo desta pasta (index.html, manifest.json, sw.js, .nojekyll, pasta icons/) → Commit.
3. **Settings → Pages → Branch: main / (root) → Save**.
4. Em ~1 min o app fica em `https://SEU-USUARIO.github.io/controle-obra/`.

## Instalar
- **Android/Chrome e PC**: abra o link; aparece a barra "Instalar" (ou ⋮ → Instalar app).
- **iPhone/Safari**: Compartilhar → Adicionar à Tela de Início.

## No Apps Script (obrigatório para rodar dentro da casca)
Em `doGet` (Code.gs), no `.evaluate()` das páginas, acrescente:
`.setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL)`
e faça **Implantar → Gerenciar implantações → editar → Nova versão**. Se o app não carregar na casca, o botão "Abrir o sistema" abre direto.

## Novo deploy com URL diferente
Edite `APP_URL` no início do script do `index.html`.
