// GET /part?id=<part id> — the part page, with its real name, description and photo written
// into the page before it's sent. Facebook, iMessage and other link previews don't run the
// page's code, so without this every shared part link previewed as plain "Hard Parts".
// Also adds the product and breadcrumb details Google shows in search results.
import { loadCatalog } from "../server/shop.js";

const SITE = "https://hititautosport.com";

function summary(text) {
  const first = String(text || "").split(/\n\s*\n/)[0].replace(/\s*\n\s*/g, " ").trim();
  return first.length > 170 ? first.slice(0, 160).replace(/\s+\S*$/, "") + "…" : first;
}

async function siteData(context) {
  const cache = caches.default;
  const key = new Request(new URL("/__part-data?v=1", context.request.url).toString());
  const hit = await cache.match(key);
  if (hit) return hit.json();
  const data = await loadCatalog(context);
  const slim = { parts: data.parts, cats: (data.content && data.content.partCategories) || [] };
  context.waitUntil(cache.put(key, new Response(JSON.stringify(slim), { headers: { "Cache-Control": "public, max-age=60" } })));
  return slim;
}

class Attr {
  constructor(attr, value) { this.attr = attr; this.value = value; }
  element(el) { el.setAttribute(this.attr, this.value); }
}
class Text {
  constructor(value) { this.value = value; }
  element(el) { el.setInnerContent(this.value); }
}
class Append {
  constructor(html) { this.html = html; }
  element(el) { el.append(this.html, { html: true }); }
}

export async function onRequestGet(context) {
  const res = await context.next();
  const id = new URL(context.request.url).searchParams.get("id") || "";
  if (!id || !res.ok) return res;

  let p, cat;
  try {
    const d = await siteData(context);
    p = (d.parts || []).find((x) => x.id === id);
    if (p) {
      const live = (d.cats || []).filter((c) => c && c.active !== false);
      cat = live.find((c) => (p.categories || []).indexOf(c.id) >= 0);
    }
  } catch (e) {
    return res;
  }
  if (!p) return res;

  const url = SITE + "/part?id=" + encodeURIComponent(p.id);
  const title = p.name + " | Hit It Autosport";
  const desc = summary(p.fit) || "Fabricated in-house by Hit It Autosport: " + p.name + ".";
  const images = (p.images || []).filter((s) => /^https:\/\//.test(s));
  const opts = p.options && p.options.length ? p.options : null;
  const prices = opts ? opts.map((o) => o.price) : [p.price];

  const product = {
    "@context": "https://schema.org", "@type": "Product", name: p.name, description: desc, url,
    image: images.length ? images : [SITE + "/images/og.jpg"],
    brand: { "@type": "Brand", name: "Hit It Autosport" },
    offers: {
      "@type": "AggregateOffer", priceCurrency: "USD", lowPrice: Math.min(...prices), highPrice: Math.max(...prices),
      offerCount: prices.length, url,
      availability: p.soldOut ? "https://schema.org/OutOfStock" : "https://schema.org/InStock"
    }
  };
  const crumbs = [["Home", SITE + "/"], ["Hard Parts", SITE + "/hard-parts"]];
  if (cat) crumbs.push([cat.name, SITE + "/hard-parts?cat=" + encodeURIComponent(cat.id)]);
  crumbs.push([p.name, url]);
  const breadcrumb = {
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    itemListElement: crumbs.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c[0], item: c[1] }))
  };
  const ld = (o, id) => '<script type="application/ld+json" id="' + id + '">' + JSON.stringify(o).replace(/</g, "\\u003c") + "</script>";

  const out = new HTMLRewriter()
    .on("title", new Text(title))
    .on('meta[name="description"]', new Attr("content", desc))
    .on('meta[property="og:title"]', new Attr("content", title))
    .on('meta[property="og:description"]', new Attr("content", desc))
    .on('meta[property="og:url"]', new Attr("content", url))
    .on('link[rel="canonical"]', new Attr("href", url))
    .on("head", new Append(ld(product, "part-ld") + ld(breadcrumb, "crumb-ld")))
    .transform(res);
  if (images[0]) {
    return new HTMLRewriter()
      .on('meta[property="og:image"]', new Attr("content", images[0]))
      .on('meta[property="og:image:width"]', { element(el) { el.remove(); } })
      .on('meta[property="og:image:height"]', { element(el) { el.remove(); } })
      .transform(out);
  }
  return out;
}
