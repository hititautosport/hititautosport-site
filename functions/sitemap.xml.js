// GET /sitemap.xml — the fixed pages from sitemap.xml plus every hard part and part category,
// built from the parts list so new parts get listed for Google automatically.
import { loadCatalog } from "../server/shop.js";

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
    const extra = urls.map((u) => "  <url><loc>" + xmlEsc(u) + "</loc></url>").join("\n");
    if (extra) xml = xml.replace("</urlset>", extra + "\n</urlset>");
  } catch (e) {
    // keep the fixed list if the parts can't be loaded
  }
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
