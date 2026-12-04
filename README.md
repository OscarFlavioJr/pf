# oscarflaviojr.com

Personal website and technical publication of Oscar Flávio Jr: plain HTML, CSS and a little vanilla JavaScript,
served by GitHub Pages at **https://oscarflaviojr.com**. There is no framework, no dependency and no build step:
every file in this repository is published exactly as it is.

## Structure

| Path | English (default) | Portuguese |
| --- | --- | --- |
| Home | `/index.html` | `/pt/index.html` |
| About | `/about.html` | `/pt/sobre.html` |
| Now | `/now.html` | `/pt/agora.html` |
| Contact | `/contact.html` | `/pt/contato.html` |
| Projects | `/projects/index.html`, `radar.html`, `gpa.html` | `/pt/projetos/…` |
| Writing | `/writing/index.html`, `/writing/<slug>.html` | `/pt/artigos/index.html`, `/pt/artigos/<slug>.html` |
| Topics | `/writing/category/<slug>.html` | `/pt/artigos/categoria/<slug>.html` |

Shared files:

- `assets/css/main.css`: the whole design system (tokens at the top; dark only, cinematic "streaming" look). Cover art is CSS + inline SVG, so there are no heavy images.
- `assets/js/site.js`: solid header on scroll, row arrows, "copy link" and table-of-contents highlight. Pages work without it.
- `assets/js/writing.js`: search and filters on the writing index only. Without it, every article stays listed.
- `assets/icons.svg`: icon sprite, used as `<svg class="icon"><use href="/assets/icons.svg#name"></use></svg>`.
- `assets/og/*.png`: 1200×630 social images.
- `robots.txt`, `sitemap.xml`, `feed.xml`, `pt/feed.xml`, `llms.txt`, `CNAME`, `404.html`.

Every page carries its own `<head>`: title, description, canonical URL, `hreflang` pair, Open Graph and
Twitter/X tags, and a JSON-LD `@graph`. The author is always the same entity, `https://oscarflaviojr.com/#person`.

## Publishing an article

1. Copy an existing article in the same language, for example `writing/local-rag-with-ollama.html`, to a new
   descriptive file name (`writing/<slug>.html`).
2. Update the `<head>`: `<title>`, description, canonical, both `hreflang` links, `og:*`, `twitter:*`,
   `article:*` dates, section and tags, and the JSON-LD (`headline`, dates, `keywords`, `citation`, `wordCount`).
3. Write the content between `<!-- article:start -->` and `<!-- article:end -->`. Keep one `<h1>`, use `<h2>`/`<h3>`
   with `id`s, and update the "On this page" list to match the `<h2>`s. Escape `<` and `&` inside `<pre><code>`.
4. Fill in "In short", references, tags and related articles. Link to other articles where it helps the reader.
5. Add the article to `writing/index.html` (newest first), to the "Latest writing" list on `index.html`, and to its
   topic page. Update the category counts on the filter chips.
6. Write the Portuguese version by hand under `/pt/artigos/` and link the pair with `hreflang` and the
   "Also available in…" line. Each version is written for its readers, never machine-translated.
7. Optional: add a 1200×630 PNG in `assets/og/` and point `og:image`/`twitter:image` to it.
8. Run the checker (below), then commit.

When you revise an article, update `article:modified_time`, `dateModified` and the visible "Updated" date.

## Keeping sitemap, feeds and llms.txt in sync

The site never needs this, but it keeps the discovery files honest:

```bash
node _tools/sync.mjs
```

It regenerates `sitemap.xml` (with language alternates), `feed.xml`, `pt/feed.xml` and `llms.txt` from the pages'
own metadata, stamps every CSS and JS link with a hash of the file (`main.css?v=…`) so visitors never get new HTML
with a cached old stylesheet — run it after every CSS or JS change — then checks every page for missing or duplicate titles and descriptions, wrong canonicals,
one-way `hreflang` links, broken internal links and anchors, images without `alt`, more than one `<h1>` and invalid
JSON-LD. Use `--check` to validate without writing. It needs Node 18+ and nothing else. Folders starting with `_`
are not published by GitHub Pages.

## Local preview

```bash
python3 -m http.server 8000
```

Then open http://localhost:8000. Root-relative links (`/writing/`) need the site served from the domain root.

## Deployment (GitHub Pages)

1. In the repository settings, under **Pages**, deploy from the `main` branch, folder `/ (root)`.
2. Configure DNS for `oscarflaviojr.com` **before** pushing the `CNAME` file. Otherwise the github.io address starts
   redirecting to a domain that doesn't resolve yet:
   - apex `A` records: `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153`
   - apex `AAAA` records: `2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153`, `2606:50c0:8003::153`
   - `www` `CNAME` → `oscarflaviojr.github.io`
3. In **Pages**, set the custom domain to `oscarflaviojr.com` and enable **Enforce HTTPS** once the certificate is issued.
   `.dev` domains require HTTPS, which GitHub Pages provides.
4. Submit `https://oscarflaviojr.com/sitemap.xml` in Google Search Console and Bing Webmaster Tools.

## Maintaining the Now page

`now.html` and `pt/agora.html` are written by hand. Update the text and both visible "Updated" dates whenever focus
changes. Every few months is fine.

## Themes, consent and icons

- **Light and dark.** Colors are tokens at the top of `assets/css/main.css`; `:root[data-theme="light"]` (and the
  `prefers-color-scheme` fallback for visitors without JavaScript) redefines them. A tiny script in each page's `<head>`
  sets `data-theme` from the saved choice or the system setting before paint; the header button flips it and saves it.
  Case-study heroes (`.feature-head`) keep the dark palette in both themes.
- **Analytics.** Google Tag Manager and Microsoft Clarity load only after the visitor accepts the cookie banner
  (`window.loadAnalytics` in `<head>`, banner logic in `assets/js/site.js`). Google Consent Mode starts denied.
- **Icons.** `assets/favicon.svg` (vector), `favicon.ico` (16/32/48) and `assets/apple-touch-icon.png` (180). Their
  links carry `?v=…`; change it on every page when the icon changes, because browsers cache favicons for a long time.

## Motion

The site feels like an app without being one:

- **Page transitions:** `@view-transition { navigation: auto; }` in `main.css` animates every same-site navigation.
  App icons with the same `view-transition-name` (for example `icon-gpa`) morph from the card into the page header.
  A name must appear only once per page, or the browser skips the transition; `node _tools/sync.mjs` checks this.
- **Instant navigation:** a `speculationrules` script in each `<head>` prerenders a page when the pointer rests on its link.
- **Scroll animations:** CSS scroll-driven animations (`animation-timeline: view()`) reveal cards and sections, draw
  diagrams and fill the reading-progress bar. No JavaScript is involved.
- **Case studies:** the hero title enters word by word (`<span class="w" style="--i:n">`), and the cover art is alive
  (`m-draw`, `m-dot`, `m-ring`, `m-sweep` classes in the inline SVG).

Browsers without these features show the same static page. All motion is disabled when the visitor's system asks
for reduced motion.
