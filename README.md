# VixyX-AI

VixyX AI is a next-generation artificial intelligence platform designed to empower creativity, productivity, and innovation. Built with modern AI models, it delivers intelligent conversations, powerful automation, coding assistance, and advanced tools through a seamless, secure, and intuitive experience.

## Contents

- [Landing page](#landing-page)
- [Project structure](#project-structure)
- [Run locally](#run-locally)
- [Customise](#customise)
- [Deploy (GitHub Pages)](#deploy-github-pages)
- [Hosting alternatives](#hosting-alternatives)
- [Making the chat demo real](#making-the-chat-demo-real)
- [Languages and i18n](#languages-and-i18n)
- [Quality checklist](#quality-checklist)
- [Roadmap](#roadmap)
- [Contributing](#contributing)

## Landing page

Static, responsive landing page (HTML/CSS/JS, no build step, no dependencies) with SEO metadata (OpenGraph, JSON-LD incl. FAQ), animated hero, bento features, how-it-works, a simulated chat demo (suggestion chips, typing indicator), monthly/annual pricing toggle, FAQ, a contact form and a GDPR-style privacy policy. Includes a mobile menu, scroll-reveal animations and `prefers-reduced-motion` support.

## Project structure

| File | Purpose |
|------|---------|
| `index.html` | Page markup, SEO/OpenGraph/JSON-LD |
| `styles.css` | Dark premium theme, responsive layout |
| `script.js` | Language detection/switching, menu, reveal, pricing toggle, chat (calls the API, falls back to a local demo) |
| `i18n.js` | Translations for 11 languages + offline demo intents |
| `config.js` | Public runtime config (`apiBase`); never put secrets here |
| `lib/core.js` | Server-side API core: `/chat` (any OpenAI-compatible LLM) and `/translate` (DeepL or LLM) |
| `functions/api/[route].js` | Cloudflare Pages Functions adapter for `lib/core.js` |
| `server/server.js` | Node server (static site + same API) for local use or any Node host |
| `privacidade.html` | Privacy policy template (Portuguese, GDPR) |
| `404.html` | Not-found page |
| `og-image.png`, `og-image.svg` | Social share image (PNG used in meta tags, rendered from the SVG) |
| `robots.txt`, `sitemap.xml` | SEO |
| `.github/workflows/pages.yml` | GitHub Pages deployment |

## Run locally

```
python -m http.server 8080
```

Then open http://localhost:8080, or open `index.html` directly in a browser.

## Customise

Before publishing, replace the placeholders:

| Placeholder | Where |
|-------------|-------|
| `https://vixyx.ai/` | `index.html` (canonical, `og:url`, `og:image`, `twitter:image`), `privacidade.html`, `sitemap.xml`, `robots.txt` |
| `hello@vixyx.ai` | `index.html` (contact form `action`), `privacidade.html` |
| `[...]` fields | `privacidade.html` (legal name, tax ID, address, providers, retention period) |

Brand colours live in the `:root` variables at the top of `styles.css`. Pricing text is in `index.html`; the annual Pro price is set in `script.js`.

The contact form uses `mailto:`, which opens the visitor's email client. For a real form, point `action` to a form service or a serverless endpoint.

## Deploy (GitHub Pages)

`.github/workflows/pages.yml` publishes the site on every push to `main`. One-time setup: repository Settings > Pages > Source: **GitHub Actions**. The workflow copies an explicit list of files, so add any new page or asset to its "Stage site files" step.

GitHub Pages terms discourage online businesses; prefer Cloudflare Pages for commercial use.

## Hosting alternatives

| Option | Free tier | Notes |
|--------|-----------|-------|
| Cloudflare Pages (recommended) | 500 builds/month, unlimited static requests | Good for commercial use; Pages Functions can proxy an AI API |
| Netlify | 300 credits/month | Serverless functions for a real chat backend |
| Vercel | Hobby (non-commercial) | Hobby is personal use only |
| GitHub Pages | 1 GB site, ~100 GB/month | Docs/project sites; terms discourage online businesses |
| Azure Static Web Apps | Free plan | Integrated managed Functions API |

## Making the chat demo real

The chat calls `POST {apiBase}/chat` (default `/api/chat`). Keys exist only on the server; the browser never sees them. If the API is missing or unconfigured (static hosting, no env vars, 404/501) or fails, the chat **falls back gracefully** to the local demo and shows a note.

### Environment variables (server side)

| Variable | Required | Description |
|----------|----------|-------------|
| `LLM_API_KEY` | for `/chat` | Key for any OpenAI-compatible provider (OpenAI, Azure OpenAI, GitHub Models, Groq, OpenRouter, Ollama…) |
| `LLM_BASE_URL` | no | Default `https://api.openai.com/v1` |
| `LLM_MODEL` | no | Default `gpt-4o-mini` |
| `DEEPL_API_KEY` | no | `/translate` uses DeepL (free keys end in `:fx`) for the languages it supports; Hindi (unsupported by DeepL) and DeepL failures fall back to the LLM when `LLM_API_KEY` is set. Without any key, `/translate` returns 501 |
| `TRUST_PROXY` | no | Node server only. Default: the socket address is the client IP. Set `cloudflare` to trust `CF-Connecting-IP`, or a number N (trusted proxy hops) to use the Nth-from-right `X-Forwarded-For` entry. Only set it if all traffic really comes through that proxy; otherwise headers can be spoofed. Cloudflare Pages Functions always use `CF-Connecting-IP` |
| `PUBLIC_TRANSLATE` | no | Set to `mymemory` to let `/translate` use the free public MyMemory API when no DeepL/LLM key is set. Opt-in: the text (max 500 chars) is sent to a third party, so mention it in the privacy policy. Rate-limited per IP like all routes |
| `ALLOWED_ORIGINS` | no | Comma-separated origins of OTHER sites allowed to call the API. Same-origin always works, everything else is refused (needed if the site and API are on different domains; also set `apiBase` in `config.js` to the full API URL) |

### Run with the API locally

```
LLM_API_KEY=sk-... node server/server.js      # PowerShell: $env:LLM_API_KEY='sk-...'; node server/server.js
```

Open http://localhost:8080 (Node 18+, no dependencies).

### Deploy the API

- **Cloudflare Pages** (recommended): connect the repo, no build command, output directory `/`. `functions/api/[route].js` is deployed automatically; add the variables under Settings > Variables and Secrets (as *secrets*).
- **Any Node host** (Azure App Service, Fly.io, Render…): `node server/server.js` with the variables set.
- **GitHub Pages** is static only: host the API elsewhere, set `apiBase` in `config.js` to its URL and `ALLOWED_ORIGINS` to your site origin.

The API validates input (roles, size, message count) and returns generic errors only. Requests without an identifiable client IP are rejected (400). The rate limit (20 requests/min per IP) is in-memory and per instance, so it is **best-effort** (it resets on restart and is not shared across instances): use your platform's WAF/rate limiting in production.

## Languages and i18n

The site ships in **11 languages**: PT, EN, ES, FR, DE, IT, AR (RTL), ZH, JA, HI, RU.

- The language is detected from `navigator.languages`, can be forced with `?lang=xx`, and changed with the selector in the header (updates `<html lang>`, `dir`, meta description, title and FAQ JSON-LD). Nothing is stored in cookies or local storage.
- Arabic switches the page to **RTL** (`dir="rtl"`) with mirrored layout rules in `styles.css`.
- The chat assistant replies in **whatever language the user writes** (the system prompt enforces this) and each AI reply has a **Translate** button that uses `/translate` to render it in the interface language. The offline demo answers in the interface language.
- Add a language: add an entry in `langs` and a full key set in `t` inside `i18n.js` (missing keys fall back to English), plus keyword intents if desired. Static pages (`privacidade.html`, `404.html`) are still Portuguese only.

Both the API data flow (messages sent to your LLM/translation provider) and the table of providers must be reflected in `privacidade.html` before going live.

## Quality checklist

- [x] Responsive layout (desktop and mobile), mobile menu
- [x] Accessible basics: skip link, labels, `aria-live` chat log, focus styles, reduced-motion support
- [x] SEO: title, description, canonical, OpenGraph/Twitter, JSON-LD, robots, sitemap, 404
- [x] No external requests, cookies or trackers
- [ ] Replace placeholders (domain, email, legal fields)
- [ ] Review privacy policy with legal advice
- [ ] Run a Lighthouse audit on the deployed URL

## Roadmap

- Real chat backend behind a serverless function
- English version of the site
- Terms of service page
- Real form handling instead of `mailto:`

## Contributing

Issues and pull requests are welcome. Keep the site dependency-free, and open `index.html` or run the local server to check changes before submitting.

Note: share previews use `og-image.png` (1200x630), rendered from `og-image.svg`.
