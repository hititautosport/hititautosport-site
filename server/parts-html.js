// Writes hard parts into the page on the server, so AI assistants, search engines and link
// previews that don't run the page's code can still read names, prices, fitment and descriptions.
// Same markup as assets/shop.js, which redraws it with the working buttons once it loads.
// If you change how a part looks in shop.js, change it here too.
import { activeSale, covers, discounted, cents, isDigital, loadCatalog } from "./shop.js";

export const SITE = "https://hititautosport.com";
export const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const ldTag = (o, id) => '<script type="application/ld+json" id="' + id + '">' + JSON.stringify(o).replace(/</g, "\\u003c") + "</script>";
export const partUrl = (p) => SITE + "/part?id=" + encodeURIComponent(p.id);
export const catUrl = (id) => SITE + "/hard-parts?cat=" + encodeURIComponent(id);

// Parts, live categories and settings, kept for a minute so pages stay fast.
export async function partsData(context) {
  const cache = caches.default;
  const key = new Request(new URL("/__part-data?v=2", context.request.url).toString());
  const hit = await cache.match(key);
  if (hit) return hit.json();
  const d = await loadCatalog(context);
  const slim = {
    parts: d.parts || [],
    cats: ((d.content && d.content.partCategories) || []).filter((c) => c && c.id && c.name && c.active !== false),
    settings: { pages: d.settings.pages, shop: d.settings.shop, sale: d.settings.sale }
  };
  context.waitUntil(cache.put(key, new Response(JSON.stringify(slim), { headers: { "Cache-Control": "public, max-age=60" } })));
  return slim;
}
export const partsOn = (d) => !(d.settings && d.settings.pages && d.settings.pages.parts === false);
const shopOpen = (d) => !(d.settings && d.settings.shop && d.settings.shop.open === false);

const money = (c) => "$" + (c / 100).toFixed(2);
const optsOf = (p) => (p.options && p.options.length ? p.options : null);
const imgsOf = (p) => (p.images && p.images.length ? p.images : p.image ? [p.image] : []);
const absolute = (s) => (/^https?:\/\//.test(s) ? s : SITE + "/" + String(s).replace(/^\//, ""));
const lines = (t) => String(t || "").split("\n").map((x) => x.replace(/^[\s•\-*]+/, "").trim()).filter(Boolean);
const paras = (t) => String(t || "").split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean).map((x) => "<p>" + esc(x).replace(/\n/g, "<br>") + "</p>").join("");
const inCat = (p, id) => (p.categories || []).includes(id);

export function summary(text) {
  const first = String(text || "").split(/\n\s*\n/)[0].replace(/\s*\n\s*/g, " ").trim();
  return first.length > 170 ? first.slice(0, 160).replace(/\s+\S*$/, "") + "…" : first;
}

function salePct(d) {
  const s = activeSale(d.settings);
  return s && covers(s.appliesTo, "part") ? s.percent : 0;
}
function priceHTML(dollars, wasDollars, pct) {
  const c = cents(dollars), wasC = wasDollars ? cents(wasDollars) : 0, now = discounted(c, pct);
  const was = pct ? Math.max(c, wasC) : wasC;
  return money(now) + (was > now ? '<s class="was">' + money(was) + "</s>" : "");
}
function photo(src, alt, eager) {
  return '<div class="photo">' + (src
    ? '<img src="' + esc(src) + '" alt="' + esc(alt) + '"' + (eager ? "" : ' loading="lazy"') + ' decoding="async">'
    : '<div class="ph"><i>HIA</i><span>' + esc(alt) + "</span></div>") + "</div>";
}
function shipText(p, opt) {
  if (isDigital(p.name, opt && opt.label)) return "This is a digital STL file you print yourself. " + (p.hasFile ? "Download it right after you pay." : "We email it to you after you order.") + " No shipping.";
  const ship = opt && typeof opt.shipping === "number" ? opt.shipping : p.shipping;
  return "Made and shipped from our shop in North Carolina. " + (ship ? "Shipping " + money(cents(ship)) + " each, added at checkout." : "Free shipping.");
}

/* ---------- product details for search engines ---------- */
export function productLd(p, d) {
  const pct = salePct(d), o = optsOf(p), imgs = imgsOf(p).map(absolute);
  const prices = (o ? o.map((x) => x.price) : [p.price]).filter((x) => typeof x === "number" && x > 0).map((x) => discounted(cents(x), pct) / 100);
  const ld = {
    "@type": "Product", name: p.name, description: String(p.fit || "").replace(/\s+/g, " ").trim() || "Fabricated in-house by Hit It Autosport: " + p.name + ".",
    sku: p.id, url: partUrl(p), image: imgs.length ? imgs : [SITE + "/images/og.jpg"],
    brand: { "@type": "Brand", name: "Hit It Autosport" }
  };
  const cat = d.cats.find((c) => inCat(p, c.id));
  if (cat) ld.category = cat.name;
  if (prices.length) ld.offers = {
    "@type": "AggregateOffer", priceCurrency: "USD", lowPrice: Math.min(...prices), highPrice: Math.max(...prices), offerCount: prices.length, url: partUrl(p),
    availability: p.soldOut ? "https://schema.org/OutOfStock" : "https://schema.org/InStock"
  };
  return ld;
}
export const crumbsLd = (list) => ({
  "@context": "https://schema.org", "@type": "BreadcrumbList",
  itemListElement: list.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c[0], item: c[1] }))
});
export const listLd = (name, parts, d) => ({
  "@context": "https://schema.org", "@type": "ItemList", name, numberOfItems: parts.length,
  itemListElement: parts.map((p, i) => ({ "@type": "ListItem", position: i + 1, item: productLd(p, d) }))
});

/* ---------- one part's page ---------- */
export function partPage(p, d) {
  const cat = d.cats.find((c) => inCat(p, c.id));
  const o = optsOf(p), first = o ? o[0] : null, imgs = imgsOf(p), pct = salePct(d);
  const fit = lines(p.fitment), box = lines(p.inBox);
  const guide = /^(https?:\/\/|[a-z0-9/._#?=&-]+$)/i.test(p.guideUrl || "") ? p.guideUrl : "";
  const list = (id, title, items) => (items.length ? '<section class="section" aria-labelledby="' + id + '"><h2 id="' + id + '">' + title + '</h2><ul class="ticks">' + items.map((x) => "<li>" + esc(x) + "</li>").join("") + "</ul></section>" : "");
  const tag = p.soldOut ? '<span class="tag dark">Sold out</span>' : "";
  return '<p class="crumb pp-crumb"><a href="/hard-parts">Hard Parts</a>' + (cat ? ' / <a href="/hard-parts?cat=' + encodeURIComponent(cat.id) + '">' + esc(cat.name) + "</a>" : "") + "</p>" +
    '<div class="pp"><div class="pp-media"><div class="pp-main">' + photo(imgs[0], p.name, true).replace('<div class="photo">', '<div class="photo">' + tag) + "</div></div>" +
    '<div class="pp-buy"><h1>' + esc(p.name) + "</h1>" +
    '<div class="pp-price">' + priceHTML(first ? first.price : p.price, first ? 0 : p.wasPrice, pct) + "</div>" +
    (o && o.length > 1 ? '<fieldset class="opt"><legend>Versions</legend><ul class="ticks">' + o.map((x) => "<li>" + esc(x.label) + ": " + priceHTML(x.price, 0, pct) + "</li>").join("") + "</ul></fieldset>" : "") +
    '<button type="button" class="btn orange block" disabled>' + (p.soldOut ? "Sold out" : shopOpen(d) ? "Add to cart" : "Shop closed") + "</button>" +
    '<p class="cart-note">' + esc(shipText(p, first)) + "</p>" +
    '<div class="pp-links">' + (guide ? '<a class="btn ghost" href="' + esc(guide) + '">Install guide</a>' : "") +
    '<a href="/contact?topic=parts&amp;item=' + encodeURIComponent(p.name) + '">Ask about fitment</a></div></div></div>' +
    '<div class="pp-details">' +
    (p.fit ? '<section class="section" aria-labelledby="pp-d"><h2 id="pp-d">Description</h2><div class="prose">' + paras(p.fit) + "</div></section>" : "") +
    list("pp-f", "Fits", fit) + list("pp-b", "What's in the box", box) + "</div>";
}

/* ---------- the Hard Parts list ---------- */
function partRow(p, d) {
  const o = optsOf(p), many = !!(o && o.length > 1), pct = salePct(d);
  const low = o ? Math.min(...o.map((x) => x.price)) : p.price, href = "/part?id=" + encodeURIComponent(p.id);
  return '<article class="part' + (p.soldOut ? " sold" : "") + '"><div class="part-media"><a class="part-img" href="' + href + '" aria-label="' + esc(p.name) + '">' + photo(imgsOf(p)[0], p.name) + "</a></div>" +
    '<div><h3><a href="' + href + '">' + esc(p.name) + '</a></h3><p class="fit">' + esc(summary(p.fit)) + '</p><a class="ask" href="' + href + '">Details, fitment &amp; install</a></div>' +
    '<div class="buy"><span class="price">' + (many ? "<small>from</small> " : "") + priceHTML(low, p.wasPrice, pct) + "</span>" +
    (p.soldOut ? '<button type="button" class="btn orange" disabled>Sold out</button>' : '<a class="btn orange" href="' + href + '">' + (many ? "Choose version" : "See part") + "</a>") + "</div></article>";
}
export const partRows = (parts, d) => '<div class="parts">' + parts.map((p) => partRow(p, d)).join("") + "</div>";

function catTile(c, list) {
  const pic = list.find((p) => imgsOf(p)[0]);
  return '<a class="cat-tile" href="/hard-parts?cat=' + encodeURIComponent(c.id) + '">' + photo(c.image || (pic && imgsOf(pic)[0]), c.name) +
    '<div class="cat-body"><h2>' + esc(c.name) + "</h2>" + (c.blurb ? "<p>" + esc(c.blurb) + "</p>" : "") +
    '<span class="cat-count">' + (list.length ? list.length + " part" + (list.length === 1 ? "" : "s") : "Coming soon") + '</span></div><span class="go" aria-hidden="true">' +
    '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M5 12h14M13 6l6 6-6 6"/></svg></span></a>';
}
// Category tiles, the same ones shoppers see. The full list sits in <noscript> for readers that don't run code.
export function landing(d) {
  const loose = d.parts.filter((p) => !d.cats.some((c) => inCat(p, c.id)));
  return '<div class="cat-grid">' + d.cats.map((c) => catTile(c, d.parts.filter((p) => inCat(p, c.id)))).join("") +
    (loose.length ? catTile({ id: "other", name: "Other parts", blurb: "Everything else we make." }, loose) : "") +
    catTile({ id: "all", name: "All parts", blurb: "Every part we sell, in one list." }, d.parts) + "</div>" +
    "<noscript><h2>All parts</h2>" + partRows(d.parts, d) + "</noscript>";
}
export function pickCat(d, want) {
  if (want === "all") return { id: "all", name: "All parts", parts: d.parts };
  if (want === "other") return { id: "other", name: "Other parts", blurb: "Parts that aren't in a category yet.", parts: d.parts.filter((p) => !d.cats.some((c) => inCat(p, c.id))) };
  const c = want && d.cats.find((x) => x.id === want);
  return c ? { ...c, parts: d.parts.filter((p) => inCat(p, c.id)) } : null;
}
