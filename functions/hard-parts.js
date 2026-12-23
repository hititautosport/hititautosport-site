// GET /hard-parts and /hard-parts?cat=<category id> — writes the parts, prices and links into the
// page before it's sent, so AI assistants and search engines can read them. See server/parts-html.js.
import { SITE, partsData, partsOn, pickCat, partRows, landing, listLd, crumbsLd, ldTag, catUrl } from "../server/parts-html.js";

const attr = (name, value) => ({ element(el) { el.setAttribute(name, value); } });
const text = (value) => ({ element(el) { el.setInnerContent(value); } });

export async function onRequestGet(context) {
  const res = await context.next();
  if (!res.ok || !/text\/html/.test(res.headers.get("content-type") || "")) return res;
  let body, ld, cat;
  try {
    const d = await partsData(context);
    if (!partsOn(d) || !d.parts.length) return res;
    cat = pickCat(d, new URL(context.request.url).searchParams.get("cat") || "");
    const list = cat ? cat.parts : d.parts;
    if (cat && !list.length) return res; // the page shows its own "on the bench" note
    body = cat || !d.cats.length ? partRows(list, d) : landing(d);
    ld = ldTag(listLd(cat ? cat.name : "Hard Parts", list, d), "parts-ld");
    if (cat) ld += ldTag(crumbsLd([["Home", SITE + "/"], ["Hard Parts", SITE + "/hard-parts"], [cat.name, catUrl(cat.id)]]), "crumb-ld");
  } catch (e) {
    return res; // the page still loads its parts the usual way
  }

  let rw = new HTMLRewriter()
    .on("#parts", { element(el) { el.setAttribute("class", "parts-wrap"); el.setAttribute("data-ready", "1"); el.setInnerContent(body, { html: true }); } })
    .on("head", { element(el) { el.append(ld, { html: true }); } });
  if (cat) {
    const title = cat.name + " | Hard Parts | Hit It Autosport";
    rw = rw.on("title", text(title)).on('meta[property="og:title"]', attr("content", title)).on("#parts-title", text(cat.name));
    if (cat.blurb) rw = rw.on("#parts-lede", text(cat.blurb)).on('meta[name="description"]', attr("content", cat.blurb)).on('meta[property="og:description"]', attr("content", cat.blurb));
    if (cat.id !== "all" && cat.id !== "other") rw = rw.on('link[rel="canonical"]', attr("href", catUrl(cat.id))).on('meta[property="og:url"]', attr("content", catUrl(cat.id)));
  }
  return rw.transform(res);
}
