// Blog posts (/blog-<slug>): applies what's set in /admin > Blog before the page is sent.
// - A post switched off returns the 404 page, so Google drops it.
// - An edited title, summary or body replaces the original, so link previews and Google see the edit.
// Add ?raw=1 to get the original file (the portal uses this for "Restore original").
// Every other top-level page passes straight through.
import { supa } from "../server/shop.js";

const SITE = "https://hititautosport.com";

async function postData(context, slug) {
  const cache = caches.default;
  const key = new Request(new URL("/__post-data?slug=" + encodeURIComponent(slug) + "&v=1", context.request.url).toString());
  const hit = await cache.match(key);
  if (hit) return hit.json();
  const rows = await supa(context.env || {}, 'site_content?select=key,value&key=in.(blogPosts,"post:' + slug + '")');
  const data = { meta: null, body: null };
  for (const r of rows) {
    if (r.key === "blogPosts") data.meta = (r.value || {})[slug] || null;
    else if (r.key === "post:" + slug) data.body = (r.value && r.value.html) || null;
  }
  context.waitUntil(cache.put(key, new Response(JSON.stringify(data), { headers: { "Cache-Control": "public, max-age=30" } })));
  return data;
}

class SetText {
  constructor(attr, value) { this.attr = attr; this.value = value; }
  element(el) { if (this.attr) el.setAttribute(this.attr, this.value); else el.setInnerContent(this.value); }
}
class Html {
  constructor(html) { this.html = html; }
  element(el) { el.setInnerContent(this.html, { html: true }); }
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function fmtDate(iso) { const p = String(iso || "").split("-"); return p.length === 3 ? MONTHS[+p[1] - 1] + " " + (+p[2]) + ", " + p[0] : ""; }
class Remove { element(el) { el.remove(); } }

// Builds the page for a post written in /admin > Blog from _post-template.html
async function writtenPost(context, url, slug, d) {
  const meta = d.meta;
  if (!meta || !meta.custom || meta.deleted || meta.on === false || !d.body) return null;
  const tpl = await (context.env.ASSETS ? context.env.ASSETS.fetch(new URL("/_post-template", url)) : fetch(new URL("/_post-template", url)));
  if (!tpl.ok) return null;
  const pageUrl = SITE + "/blog-" + slug;
  const title = (meta.title || "Blog post") + " | Hit It Autosport";
  const desc = meta.summary || "";
  const img = meta.image ? (/^https:\/\//.test(meta.image) ? meta.image : SITE + "/" + meta.image.replace(/^\//, "")) : SITE + "/images/og.jpg";
  const tag = (meta.tags || [])[0];
  const ld = (o) => '<script type="application/ld+json">' + JSON.stringify(o).replace(/</g, "\\u003c") + "</script>";
  const article = { "@context": "https://schema.org", "@type": "BlogPosting", headline: meta.title, description: desc, image: img,
    datePublished: meta.date, author: { "@type": "Person", name: "Jordan Welch" }, publisher: { "@type": "Organization", name: "Hit It Autosport" }, mainEntityOfPage: pageUrl };
  const crumbs = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: SITE + "/" }, { "@type": "ListItem", position: 2, name: "Blog", item: SITE + "/blog" },
    { "@type": "ListItem", position: 3, name: meta.title, item: pageUrl }] };
  let rw = new HTMLRewriter()
    .on("#tpl-robots", new Remove())
    .on("title", new SetText(null, title))
    .on('meta[name="description"]', new SetText("content", desc))
    .on('meta[property="og:title"]', new SetText("content", title))
    .on('meta[property="og:description"]', new SetText("content", desc))
    .on('meta[property="og:url"]', new SetText("content", pageUrl))
    .on('meta[property="og:image"]', new SetText("content", img))
    .on('link[rel="canonical"]', new SetText("href", pageUrl))
    .on("head", { element(el) { el.append(ld(article) + ld(crumbs), { html: true }); } })
    .on("#tpl-h1", new SetText(null, meta.title || ""))
    .on("#tpl-date", { element(el) { el.setAttribute("datetime", meta.date || ""); el.setInnerContent(fmtDate(meta.date)); } })
    .on("#tpl-tag", { element(el) { if (tag) el.setInnerContent(" / " + tag); else el.remove(); } })
    .on("article .post-body", new Html(d.body));
  rw = meta.image ? rw.on("#tpl-hero", { element(el) { el.setAttribute("data-photo", meta.image); el.setAttribute("data-alt", meta.title || ""); el.removeAttribute("id"); } })
                  : rw.on("#tpl-hero", new Remove());
  const out = rw.transform(tpl);
  return new Response(out.body, { status: 200, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=0, must-revalidate" } });
}

export async function onRequestGet(context) {
  const page = String(context.params.page || "").replace(/\.html$/, "");
  const url = new URL(context.request.url);
  const m = /^blog-([a-z0-9-]+)$/.exec(page);
  if (!m || url.searchParams.has("raw")) return context.next();

  const res = await context.next();
  const isHtml = /text\/html/.test(res.headers.get("content-type") || "");
  if (res.status === 404) {
    // Not a file: maybe a post written in /admin > Blog
    let d;
    try { d = await postData(context, m[1]); } catch (e) { return res; }
    const page = await writtenPost(context, url, m[1], d);
    return page || res;
  }
  if (!res.ok || !isHtml) return res;

  let d;
  try { d = await postData(context, m[1]); } catch (e) { return res; }
  const meta = d.meta || {};

  if (meta.on === false) {
    const nf = await (context.env.ASSETS ? context.env.ASSETS.fetch(new URL("/404.html", url)) : fetch(new URL("/404.html", url)));
    return new Response(nf.body, { status: 404, headers: { "Content-Type": "text/html; charset=utf-8", "X-Robots-Tag": "noindex", "Cache-Control": "no-store" } });
  }

  const title = meta.title ? meta.title + " | Hit It Autosport" : null;
  const desc = meta.summary || null;
  if (!title && !desc && !d.body) return res;

  let rw = new HTMLRewriter();
  if (title) {
    rw = rw.on("title", new SetText(null, title))
      .on('meta[property="og:title"]', new SetText("content", title))
      .on("article h1", new SetText(null, meta.title));
  }
  if (desc) {
    rw = rw.on('meta[name="description"]', new SetText("content", desc))
      .on('meta[property="og:description"]', new SetText("content", desc));
  }
  if (d.body) rw = rw.on("article .post-body", new Html(d.body));
  const out = rw.transform(res);
  const headers = new Headers(out.headers);
  headers.set("Cache-Control", "public, max-age=0, must-revalidate");
  return new Response(out.body, { status: out.status, headers });
}
