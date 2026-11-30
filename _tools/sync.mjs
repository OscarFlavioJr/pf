#!/usr/bin/env node
// Optional maintenance script. The site never needs it to work: every page is plain HTML.
//
// It reads the published pages and
//   1. regenerates sitemap.xml, feed.xml, pt/feed.xml and llms.txt from their metadata;
//   2. stamps CSS and JS links with a content hash (?v=…) so browsers never mix new HTML with cached old assets;
//   3. checks titles, descriptions, canonical URLs, hreflang pairs, internal links,
//      image alt text, a single <h1> per page and JSON-LD syntax.
//
// Usage: node _tools/sync.mjs            (write files + check)
//        node _tools/sync.mjs --check    (check only)
// Folders starting with "_" are ignored by GitHub Pages, so this file is never published.

import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const SITE = "https://oscarflaviojr.com";
const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const CHECK_ONLY = process.argv.includes("--check");
const errors = [];
const warnings = [];

// ---------- reading pages ----------

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    if (name.startsWith(".") || name.startsWith("_") || name === "node_modules") return [];
    const full = join(dir, name);
    return statSync(full).isDirectory() ? walk(full) : name.endsWith(".html") ? [full] : [];
  });
}

function urlPathFor(file) {
  const rel = "/" + relative(ROOT, file).split(sep).join("/");
  return rel.endsWith("/index.html") ? rel.slice(0, -"index.html".length) : rel;
}

function attr(html, regex) {
  const m = html.match(regex);
  return m ? decode(m[1]) : "";
}

function decode(s) {
  return s.replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
}

function meta(html, key) {
  return attr(html, new RegExp(`<meta (?:name|property)="${key}" content="([^"]*)"`));
}

function lastCommitDate(file) {
  try {
    const out = execFileSync("git", ["log", "-1", "--format=%cs", "--", file], { cwd: ROOT, stdio: ["ignore", "pipe", "ignore"] });
    if (out.toString().trim()) return out.toString().trim();
  } catch {}
  return statSync(file).mtime.toISOString().slice(0, 10);
}

const pages = walk(ROOT).map((file) => {
  const html = readFileSync(file, "utf8");
  const path = urlPathFor(file);
  const jsonLd = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  let dateModified = "";
  for (const block of jsonLd) {
    try {
      const data = JSON.parse(block);
      const nodes = data["@graph"] || [data];
      const page = nodes.find((n) => n["@id"] && n["@id"].endsWith("#webpage"));
      if (page && page.dateModified) dateModified = page.dateModified;
    } catch (e) {
      errors.push(`${path}: invalid JSON-LD (${e.message})`);
    }
  }
  const body = html.match(/<!-- article:start -->([\s\S]*?)<!-- article:end -->/);
  return {
    file,
    path,
    html,
    lang: attr(html, /<html lang="([^"]+)"/),
    title: attr(html, /<title>([^<]*)<\/title>/),
    description: meta(html, "description"),
    canonical: attr(html, /<link rel="canonical" href="([^"]+)"/),
    noindex: /<meta name="robots" content="noindex/.test(html),
    hreflang: Object.fromEntries([...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g)].map((m) => [m[1], m[2]])),
    type: meta(html, "og:type"),
    published: meta(html, "article:published_time"),
    modified: meta(html, "article:modified_time"),
    section: meta(html, "article:section"),
    headline: meta(html, "og:title"),
    articleBody: body ? body[1].trim() : "",
    lastmod: (meta(html, "article:modified_time") || dateModified || lastCommitDate(file)).slice(0, 10),
  };
});

const byUrl = new Map(pages.map((p) => [SITE + p.path, p]));
const indexable = pages.filter((p) => !p.noindex);
const articles = (lang) =>
  indexable.filter((p) => p.type === "article" && p.lang === (lang === "pt" ? "pt-BR" : lang)).sort((a, b) => b.published.localeCompare(a.published));

// ---------- checks ----------

const GENERATED = new Set(["/sitemap.xml", "/feed.xml", "/pt/feed.xml", "/llms.txt"]);

function resolves(link) {
  if (GENERATED.has(link)) return true;
  const clean = decodeURIComponent(link.split(/[?#]/)[0]);
  if (clean === "/") return existsSync(join(ROOT, "index.html"));
  const target = join(ROOT, clean);
  if (clean.endsWith("/")) return existsSync(join(target, "index.html"));
  return existsSync(target) && statSync(target).isFile();
}

const seen = { title: new Map(), description: new Map() };
for (const p of pages) {
  if (!p.title) errors.push(`${p.path}: missing <title>`);
  if (!p.description) errors.push(`${p.path}: missing meta description`);
  if (!p.noindex) {
    if (p.canonical !== SITE + p.path) errors.push(`${p.path}: canonical is ${p.canonical || "missing"}, expected ${SITE + p.path}`);
    for (const key of ["title", "description"]) {
      if (seen[key].has(p[key])) errors.push(`${p.path}: duplicate ${key} (also on ${seen[key].get(p[key])})`);
      seen[key].set(p[key], p.path);
    }
    if (p.description.length < 70 || p.description.length > 170)
      warnings.push(`${p.path}: meta description is ${p.description.length} characters (aim for 70–170)`);
    for (const [lang, href] of Object.entries(p.hreflang)) {
      const other = byUrl.get(href);
      if (!other) errors.push(`${p.path}: hreflang ${lang} points to a missing page ${href}`);
      else if (lang !== "x-default" && other.hreflang[p.lang] !== SITE + p.path)
        errors.push(`${p.path}: hreflang ${lang} → ${other.path} does not link back`);
    }
  }
  const h1 = (p.html.match(/<h1[\s>]/g) || []).length;
  if (h1 !== 1) errors.push(`${p.path}: ${h1} <h1> elements (expected 1)`);
  for (const img of p.html.match(/<img\b[^>]*>/g) || []) {
    if (!/\balt="/.test(img)) errors.push(`${p.path}: image without alt text: ${img}`);
  }
  for (const m of p.html.matchAll(/(?:href|src)="(\/(?!\/)[^"]*)"/g)) {
    if (!resolves(m[1])) errors.push(`${p.path}: broken internal link ${m[1]}`);
  }
  for (const m of p.html.matchAll(/href="#([^"]+)"/g)) {
    if (!p.html.includes(`id="${m[1]}"`)) errors.push(`${p.path}: anchor #${m[1]} has no target`);
  }
  // A repeated view-transition-name makes the browser skip the page transition.
  const vtNames = [...p.html.matchAll(/view-transition-name:\s*([\w-]+)/g)].map((m) => m[1]);
  for (const name of new Set(vtNames.filter((n, i) => vtNames.indexOf(n) !== i)))
    errors.push(`${p.path}: view-transition-name "${name}" used more than once`);
}

// ---------- outputs ----------

const xml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const absolutize = (html) => html.replace(/(href|src)="\/(?!\/)/g, `$1="${SITE}/`);

function sitemap() {
  const urls = indexable
    .sort((a, b) => a.path.localeCompare(b.path))
    .map((p) => {
      const alts = Object.entries(p.hreflang)
        .map(([lang, href]) => `\n    <xhtml:link rel="alternate" hreflang="${lang}" href="${xml(href)}"/>`)
        .join("");
      return `  <url>\n    <loc>${xml(SITE + p.path)}</loc>\n    <lastmod>${p.lastmod}</lastmod>${alts}\n  </url>`;
    })
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${urls}
</urlset>
`;
}

function rss(lang) {
  const en = lang === "en";
  const self = en ? "/feed.xml" : "/pt/feed.xml";
  const home = en ? "/writing/" : "/pt/artigos/";
  const items = articles(lang)
    .map(
      (p) => `    <item>
      <title>${xml(p.headline)}</title>
      <link>${SITE + p.path}</link>
      <guid isPermaLink="true">${SITE + p.path}</guid>
      <pubDate>${new Date(p.published).toUTCString()}</pubDate>
      <dc:creator>Oscar Flávio Jr</dc:creator>
      <category>${xml(p.section)}</category>
      <description>${xml(p.description)}</description>
      <content:encoded><![CDATA[${absolutize(p.articleBody).replace(/]]>/g, "]]]]><![CDATA[>")}]]></content:encoded>
    </item>`,
    )
    .join("\n");
  const newest = articles(lang)[0];
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/">
  <channel>
    <title>${en ? "Oscar Flávio Jr — Writing" : "Oscar Flávio Jr — Artigos"}</title>
    <link>${SITE + home}</link>
    <atom:link href="${SITE + self}" rel="self" type="application/rss+xml"/>
    <description>${xml(en ? "Technical writing on software engineering, AI engineering and product engineering by Oscar Flávio Jr." : "Artigos técnicos de Oscar Flávio Jr sobre engenharia de software, engenharia de IA e engenharia de produto.")}</description>
    <language>${en ? "en" : "pt-BR"}</language>
    ${newest ? `<lastBuildDate>${new Date(newest.modified).toUTCString()}</lastBuildDate>` : ""}
${items}
  </channel>
</rss>
`;
}

function llms() {
  const line = (p) => `- [${p.headline}](${SITE + p.path}): ${p.description}`;
  const get = (path) => pages.find((p) => p.path === path);
  const grouped = (lang) => {
    const groups = new Map();
    for (const a of articles(lang)) groups.set(a.section, [...(groups.get(a.section) || []), a]);
    return [...groups].map(([section, list]) => `### ${section}\n\n${list.map(line).join("\n")}`).join("\n\n");
  };
  return `# Oscar Flávio Jr

> Personal website of Oscar Flávio Jr (Oscar Flávio Júnior), a Software Engineer at ILoveMyJob based in Brazil (not currently looking for new roles). It contains his professional profile, project case studies and original technical articles in English and Brazilian Portuguese.

All content is written by Oscar Flávio Jr. Each article opens with a short answer ("In short") and ends with references to primary sources. English is the default language; every page has a Portuguese counterpart linked with hreflang. When citing, attribute to Oscar Flávio Jr and link the canonical URL of the page.

## Author

${[get("/about.html"), get("/now.html"), get("/contact.html")].filter(Boolean).map(line).join("\n")}
- [LinkedIn](https://www.linkedin.com/in/oscar-flavio-60192b373/): professional profile
- [GitHub](https://github.com/OscarFlavioJr): open-source code

## Projects

${indexable.filter((p) => p.lang === "en" && p.path.startsWith("/projects/") && !p.path.endsWith("/")).map(line).join("\n")}

## Writing

${grouped("en")}

## Em português

${[get("/pt/sobre.html"), get("/pt/projetos/")].filter(Boolean).map(line).join("\n")}

${grouped("pt")}

## Optional

- [Writing index](${SITE}/writing/): all articles with search and filters
- [RSS feed](${SITE}/feed.xml): full text of English articles
- [Feed RSS em português](${SITE}/pt/feed.xml): texto completo dos artigos em português
- [Sitemap](${SITE}/sitemap.xml): every indexable page with language alternates
`;
}

// ---------- asset versions ----------

const ASSET_REF = /(["'])(\/assets\/(?:css|js)\/[\w.-]+\.(?:css|js))(?:\?v=[\w]*)?\1/g;
const assetHash = new Map();
function versioned(asset) {
  if (!assetHash.has(asset)) {
    const file = join(ROOT, asset);
    assetHash.set(asset, existsSync(file) ? createHash("sha256").update(readFileSync(file)).digest("hex").slice(0, 8) : "");
  }
  return assetHash.get(asset) ? `${asset}?v=${assetHash.get(asset)}` : asset;
}

for (const p of pages) {
  const stamped = p.html.replace(ASSET_REF, (_, q, asset) => `${q}${versioned(asset)}${q}`);
  if (stamped === p.html) continue;
  if (CHECK_ONLY) warnings.push(`${p.path}: CSS/JS links are missing their current ?v= hash (run without --check)`);
  else writeFileSync(p.file, stamped);
}

if (!CHECK_ONLY) {
  writeFileSync(join(ROOT, "sitemap.xml"), sitemap());
  writeFileSync(join(ROOT, "feed.xml"), rss("en"));
  writeFileSync(join(ROOT, "pt/feed.xml"), rss("pt"));
  writeFileSync(join(ROOT, "llms.txt"), llms());
}

for (const w of warnings) console.warn(`warning: ${w}`);
for (const e of errors) console.error(`error: ${e}`);
console.log(`${pages.length} pages, ${articles("en").length + articles("pt").length} articles, ${errors.length} errors, ${warnings.length} warnings${CHECK_ONLY ? "" : " — sitemap.xml, feed.xml, pt/feed.xml and llms.txt updated"}`);
process.exit(errors.length ? 1 : 0);
