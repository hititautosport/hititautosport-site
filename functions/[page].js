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

export async function onRequestGet(context) {
  const page = String(context.params.page || "").replace(/\.html$/, "");
  const url = new URL(context.request.url);
  const m = /^blog-([a-z0-9-]+)$/.exec(page);
  if (!m || url.searchParams.has("raw")) return context.next();

  const res = await context.next();
  if (!res.ok || !/text\/html/.test(res.headers.get("content-type") || "")) return res;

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
