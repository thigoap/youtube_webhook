# Bernardo Paskowitch — Landing Page (Crypto Influencer)

Landing page estática, moderna e responsiva para o influenciador cripto **Bernardo Pascowitch**.  
Construída com **[Eleventy (11ty)](https://www.11ty.dev/)** + Nunjucks + HTML/CSS/JS vanilla (sem frameworks desnecessários).

## O que vem pronto

- **Hero em 2 colunas (desktop):** retrato + nome + bio + redes sociais (esquerda) e Vídeo + Cursos (direita).
- **Mobile-first:** empilha conteúdo (foto/intro → redes → vídeo → cursos → projetos).
- **Conteúdo via JSON (sem hardcode):** edite textos, links, cursos e redes sem mexer nos templates.
- **Último vídeo do YouTube:** seção pronta para exibir o vídeo mais recente; script de atualização + workflow para rebuild automático.
- **SEO/performance:** meta/OG/Twitter, HTML semântico, imagens com dimensões/lazy-load, CSS/JS leve, fontes com `preconnect`.
- **Deploy estático:** compatível com Netlify, Vercel e GitHub Pages.

## Estrutura do projeto

```text
.
├── .github/workflows/
│   ├── update-youtube.yml     # Busca último vídeo e atualiza o JSON (cron/webhook/manual)
│   └── deploy-pages.yml       # Build + deploy no GitHub Pages
├── scripts/
│   └── fetch-youtube.js       # Busca o último vídeo (YouTube Data API v3, fallback RSS)
├── src/
│   ├── _data/                 # <-- CONTEÚDO EDITÁVEL
│   │   ├── site.json          # SEO, navegação, textos globais, disclaimer
│   │   ├── profile.json       # Nome, bio, foto, redes, CTA
│   │   ├── youtube.json       # Último vídeo (atualizado pelo script/ação)
│   │   ├── courses.json       # Lista de cursos
│   │   ├── projects.json      # Seção "Projetos"
│   ├── _includes/
│   │   ├── layouts/base.njk   # Layout base (head/SEO)
│   │   └── partials/          # Header, footer, ícones
│   ├── assets/
│   │   ├── css/styles.css
│   │   ├── js/main.js
│   │   └── images/
│   └── index.njk              # Página principal
├── .eleventy.js
├── netlify.toml
├── vercel.json
└── package.json
```

## Como editar o conteúdo (sem tocar no código)

Tudo que aparece no site vem dos arquivos em `src/_data/`:

- **`profile.json`**: nome, tagline, bio, foto (`portrait.src`), links sociais (`socials[]`), CTA principal.
- **`courses.json`**: adicione/remova objetos em `items[]` (título, descrição, imagem, URL, preço, status).
- **`youtube.json`**: vídeo mais recente (normalmente atualizado automaticamente).
- **`site.json`**: título/descrição SEO, URL do site, imagem OG, navegação, disclaimer do rodapé.
- **`projects.json`**: textos e cards das seções âncora.


## Rodando localmente

Pré-requisito: **Node.js 18+**.

```bash
npm install
npm run dev
```

O site sobe com live reload (Eleventy). Para gerar o build estático:

```bash
npm run build
```

Saída em `_site/`.

## YouTube: atualizar o último vídeo automaticamente

O script `scripts/fetch-youtube.js` busca o vídeo mais recente do canal e grava em `src/_data/youtube.json`.

### Variáveis de ambiente (Secrets)

Configure no provedor/CI (nunca no frontend):

- `YOUTUBE_CHANNEL_ID` (**obrigatório**) — ID do canal (começa com `UC...`).
- `YOUTUBE_API_KEY` (recomendado) — chave da YouTube Data API v3 (Google Cloud).  
  *Se a chave não estiver definida, o script tenta fallback pelo feed RSS público do canal.*
- `YOUTUBE_CHANNEL_URL` (opcional) — URL pública do canal (ex.: `https://www.youtube.com/@canal`).

Rodar manualmente:

```bash
# PowerShell (exemplo)
$env:YOUTUBE_CHANNEL_ID="UCxxxxxxxxxxxxxxxxxxxxxx"
$env:YOUTUBE_API_KEY="SUA_CHAVE"
npm run fetch:youtube
npm run build
```

### Automação (GitHub Actions)

O workflow `.github/workflows/update-youtube.yml`:

- roda por **agendamento** (polling a cada 6h, ajustável no `cron`),
- roda por **webhook** (`repository_dispatch` tipo `youtube_video_published`),
- roda **manualmente** (`workflow_dispatch`).

Quando há vídeo novo, ele atualiza `src/_data/youtube.json` e faz commit. O push na `main` dispara o deploy (GitHub Pages/Netlify/Vercel, conforme sua configuração).

#### Webhook (publicação real no YouTube)

O YouTube (PubSubHubbub) não chama o GitHub diretamente. O fluxo recomendado:

1. Configure a inscrição PubSubHubbub do canal (topic do feed do canal).
2. Aponte o callback para um **relay** pequeno (ex.: Netlify/Vercel Function, Cloudflare Worker).
3. O relay valida a notificação e chama a API do GitHub:

```bash
curl -X POST \
  -H "Accept: application/vnd.github+json" \
  -H "Authorization: Bearer <GITHUB_TOKEN_COM_PERMISSAO>" \
  https://api.github.com/repos/<OWNER>/<REPO>/dispatches \
  -d '{"event_type":"youtube_video_published"}'
```

> Enquanto o webhook não estiver configurado, o **polling (cron)** do workflow já garante a atualização automática.

## Deploy

### Netlify
- Build command: `npm run build`
- Publish directory: `_site`
- (arquivo `netlify.toml` já incluído)

### Vercel
- Build command: `npm run build`
- Output directory: `_site`
- (arquivo `vercel.json` já incluído)

### GitHub Pages
- Workflow pronto em `.github/workflows/deploy-pages.yml`.
- Em *Settings → Pages*, selecione **GitHub Actions** como source.
