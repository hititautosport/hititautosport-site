// GET /part?id=<part id> — the part page, with its real name, description and photo written
// into the page before it's sent. Facebook, iMessage and other link previews don't run the
// page's code, so without this every shared part link previewed as plain "Hard Parts".
// Also adds the product and breadcrumb details Google shows in search results, and writes the
// part itself (price, versions, fitment, description) into the page for AI assistants.
import { SITE, partsData, partsOn, partPage, productLd, crumbsLd, ldTag, partUrl, catUrl, summary } from "../server/parts-html.js";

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

  let p, d;
  try {
    d = await partsData(context);
    if (!partsOn(d)) return res;
    p = d.parts.find((x) => x.id === id);
  } catch (e) {
    return res;
  }
  if (!p) return res;

  const cat = d.cats.find((c) => (p.categories || []).includes(c.id));
  const url = partUrl(p);
  const title = p.name + " | Hit It Autosport";
  const desc = summary(p.fit) || "Fabricated in-house by Hit It Autosport: " + p.name + ".";
  const images = (p.images || []).filter((s) => /^https:\/\//.test(s));
  const crumbs = [["Home", SITE + "/"], ["Hard Parts", SITE + "/hard-parts"]];
  if (cat) crumbs.push([cat.name, catUrl(cat.id)]);
  crumbs.push([p.name, url]);

  const out = new HTMLRewriter()
    .on("title", new Text(title))
    .on('meta[name="description"]', new Attr("content", desc))
    .on('meta[property="og:title"]', new Attr("content", title))
    .on('meta[property="og:description"]', new Attr("content", desc))
    .on('meta[property="og:url"]', new Attr("content", url))
    .on('link[rel="canonical"]', new Attr("href", url))
    .on("head", new Append(ldTag({ "@context": "https://schema.org", ...productLd(p, d) }, "part-ld") + ldTag(crumbsLd(crumbs), "crumb-ld")))
    .on("#part-root", { element(el) { el.setInnerContent(partPage(p, d), { html: true }); } })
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
