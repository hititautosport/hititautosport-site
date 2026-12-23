// GET /sitemap.xml — the fixed pages from sitemap.xml plus every hard part and part category,
// built from the parts list so new parts get listed for Google automatically.
import { loadCatalog } from "../server/shop.js";
import { activeBuilds, buildHref } from "../server/pages-html.js";

const SITE = "https://hititautosport.com";
const xmlEsc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export async function onRequestGet(context) {
  const base = await context.next();
  if (!base.ok) return base;
  let xml = await base.text();
  try {
    const d = await loadCatalog(context);
    const cats = ((d.content && d.content.partCategories) || []).filter((c) => c && c.id && c.active !== false);
    const urls = cats.map((c) => SITE + "/hard-parts?cat=" + encodeURIComponent(c.id))
      .concat((d.parts || []).map((p) => SITE + "/part?id=" + encodeURIComponent(p.id)));
    // builds added in /admin (the first three are already in sitemap.xml)
    if (d.settings.pages.builds !== false) activeBuilds(d.content && d.content.builds).forEach((b) => { const h = buildHref(b.slug); if (h.startsWith("/build?")) urls.push(SITE + h); });
    const extra = urls.map((u) => "  <url><loc>" + xmlEsc(u) + "</loc></url>").join("\n");
    if (extra) xml = xml.replace("</urlset>", extra + "\n</urlset>");
    // leave out blog posts switched off in /admin > Blog
    const off = Object.keys((d.content && d.content.blogPosts) || {}).filter((k) => d.content.blogPosts[k] && d.content.blogPosts[k].on === false);
    // posts written in /admin > Blog
    const bp = (d.content && d.content.blogPosts) || {};
    const written = Object.keys(bp).filter((k) => bp[k] && bp[k].custom && !bp[k].deleted && bp[k].on !== false && /^[a-z0-9-]+$/.test(k));
    if (written.length) xml = xml.replace("</urlset>", written.map((k) => "  <url><loc>" + SITE + "/blog-" + k + "</loc></url>").join("\n") + "\n</urlset>");
    off.forEach((slug) => { xml = xml.replace(new RegExp("\\s*<url><loc>" + SITE.replace(/\./g, "\\.") + "/blog-" + slug + "</loc></url>"), ""); });
  } catch (e) {
    // keep the fixed list if the parts can't be loaded
  }
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
