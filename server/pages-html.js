// Writes the blog list and the build pages into the page on the server, so AI assistants and search
// engines that don't run the page's code can read and follow them (used by functions/[page].js).
// Same markup as assets/site.js, which redraws it with the photo viewer once it loads.
// If you change how a post card or build looks in site.js, change it here too.
import { supa } from "./shop.js";
import { SITE, esc, ldTag, crumbsLd } from "./parts-html.js";
import { BLOG } from "./blog-list.js";

const STATIC_BUILDS = ["98-autocross-mustang", "98-autocross-ranger", "93-drift-mustang"];
export const DRAWN = ["blog", "builds", "build", ...STATIC_BUILDS];
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const fmtDate = (iso) => { const p = String(iso || "").split("-"); return p.length === 3 ? MONTHS[+p[1] - 1] + " " + (+p[2]) + ", " + p[0] : ""; };
const absolute = (s) => (/^https?:\/\//.test(s) ? s : SITE + "/" + String(s).replace(/^\//, ""));
const attr = (name, value) => ({ element(el) { el.setAttribute(name, value); } });
const text = (value) => ({ element(el) { el.setInnerContent(value); } });
const html = (value) => ({ element(el) { el.setInnerContent(value, { html: true }); } });
const photo = (src, alt, cls, eager) => '<div class="photo' + (cls ? " " + cls : "") + '">' + (src
  ? '<img src="' + esc(src) + '" alt="' + esc(alt) + '"' + (eager ? "" : ' loading="lazy"') + ' decoding="async">'
  : '<div class="ph"><i>HIA</i><span>' + esc(alt) + "</span></div>") + "</div>";

// Page switches, blog settings and builds from /admin, kept for a minute.
async function pagesData(context) {
  const cache = caches.default;
  const key = new Request(new URL("/__pages-data?v=1", context.request.url).toString());
  const hit = await cache.match(key);
  if (hit) return hit.json();
  const env = context.env || {};
  const [content, settings] = await Promise.all([
    supa(env, "site_content?select=key,value&key=in.(blogPosts,builds)"),
    supa(env, "site_settings?select=value&key=eq.pages")
  ]);
  const get = (k) => (content.find((r) => r.key === k) || {}).value;
  const data = { blogPosts: get("blogPosts") || {}, builds: get("builds") || [], pages: (settings[0] && settings[0].value) || {} };
  context.waitUntil(cache.put(key, new Response(JSON.stringify(data), { headers: { "Cache-Control": "public, max-age=60" } })));
  return data;
}

/* ---------- blog ---------- */
export function posts(bp) {
  const written = Object.keys(bp).filter((k) => { const o = bp[k]; return o && o.custom && !o.deleted && o.title && o.date; })
    .map((k) => ({ slug: k, title: bp[k].title, date: bp[k].date, summary: bp[k].summary || "", tags: bp[k].tags || [], image: bp[k].image || "" }));
  return BLOG.concat(written).filter((p) => !(bp[p.slug] && bp[p.slug].on === false)).map((p) => {
    const o = bp[p.slug] || {};
    return { ...p, ...(o.title ? { title: o.title } : {}), ...(o.summary ? { summary: o.summary } : {}) };
  }).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}
const postCard = (p) => '<a class="post-card" href="/blog-' + esc(p.slug) + '">' + photo(p.image, p.title, "wide") +
  '<div class="post-meta"><time datetime="' + esc(p.date) + '">' + fmtDate(p.date) + "</time>" +
  ((p.tags || []).length ? "<span>" + esc(p.tags.join(", ")) + "</span>" : "") + "</div><h3>" + esc(p.title) + "</h3><p>" + esc(p.summary) + "</p></a>";

/* ---------- builds ---------- */
export const activeBuilds = (list) => (Array.isArray(list) ? list : []).filter((b) => b && b.slug && b.active !== false);
export const buildHref = (slug) => (STATIC_BUILDS.includes(slug) ? "/" + slug : "/build?car=" + encodeURIComponent(slug));
const specRows = (b) => (b.specs || []).filter((r) => r && (r[0] || r[1]));
const buildCard = (b) => '<a class="build-card" href="' + buildHref(b.slug) + '">' + photo((b.photos || [])[0], b.name) + "<h3>" + esc(b.name) + "</h3><p>" + esc(b.blurb || "") + "</p></a>";
function buildDesc(b) {
  const all = [b.blurb || "Hit It Autosport's " + b.name + "."].concat(specRows(b).map((r) => r[0] + ": " + r[1] + ".")).join(" ");
  return all.length > 200 ? all.slice(0, 190).replace(/\s+\S*$/, "") + "…" : all;
}
function buildPage(rw, b, list) {
  const url = SITE + buildHref(b.slug), title = b.name + " | Hit It Autosport", desc = buildDesc(b);
  const photos = b.photos || [], rows = specRows(b), i = list.indexOf(b);
  const link = (x, label, right) => '<a href="' + buildHref(x.slug) + '"' + (right ? ' style="text-align:right"' : "") + "><small>" + label + "</small>" + esc(x.name) + "</a>";
  rw.on("title", text(title)).on('meta[name="description"]', attr("content", desc))
    .on('meta[property="og:title"]', attr("content", title)).on('meta[property="og:description"]', attr("content", desc))
    .on('meta[property="og:url"]', attr("content", url)).on('link[rel="canonical"]', attr("href", url))
    .on("#build-name", text(b.name)).on("#build-crumb-name", text(b.name)).on("#build-lede", text(b.blurb || ""))
    .on("#specs", html(rows.map((r) => "<dt>" + esc(r[0]) + "</dt><dd>" + esc(r[1]) + "</dd>").join("")))
    .on("#photo-count", text(photos.length + " photos"))
    .on("#gallery", html(photos.length ? photos.map((src, n) => '<button type="button" aria-label="Open photo ' + (n + 1) + '">' + photo(src, b.name + " photo " + (n + 1)) + "</button>").join("") : '<p class="muted">Photos coming soon.</p>'))
    .on("#build-nav", html(list.length < 2 ? '<a href="/builds"><small>Back to</small>All builds</a>'
      : link(list[(i - 1 + list.length) % list.length], "Previous build") + link(list[(i + 1) % list.length], "Next build", true)));
  if (photos[0]) rw.on('meta[property="og:image"]', attr("content", absolute(photos[0])))
    .on('meta[property="og:image:width"]', { element(el) { el.remove(); } }).on('meta[property="og:image:height"]', { element(el) { el.remove(); } });
  if (!STATIC_BUILDS.includes(b.slug)) // those three already have theirs in the file
    rw.on("head", { element(el) { el.append(ldTag(crumbsLd([["Home", SITE + "/"], ["Builds", SITE + "/builds"], [b.name, url]]), "crumb-ld"), { html: true }); } });
}

// The finished page, or the untouched one if anything is switched off, missing or can't be loaded.
export async function drawnPage(context, page) {
  const res = await context.next();
  if (!res.ok || !/text\/html/.test(res.headers.get("content-type") || "")) return res;
  let d;
  try { d = await pagesData(context); } catch (e) { return res; }
  if (d.pages[page === "blog" ? "blog" : "builds"] === false) return res;

  const rw = new HTMLRewriter();
  if (page === "blog") {
    const list = posts(d.blogPosts);
    if (!list.length) return res;
    const ld = { "@context": "https://schema.org", "@type": "Blog", name: "Hit It Autosport Blog", url: SITE + "/blog",
      blogPost: list.map((p) => ({ "@type": "BlogPosting", headline: p.title, description: p.summary, datePublished: p.date, url: SITE + "/blog-" + p.slug, keywords: (p.tags || []).join(", "),
        ...(p.image ? { image: absolute(p.image) } : {}), author: { "@type": "Person", name: "Jordan Welch" } })) };
    rw.on("#blog-list", html(list.map(postCard).join(""))).on("head", { element(el) { el.append(ldTag(ld, "blog-ld"), { html: true }); } });
    return rw.transform(res);
  }

  const list = activeBuilds(d.builds);
  if (page === "builds") {
    if (!list.length) return res;
    const desc = "The Hit It Autosport race and build cars: " + list.map((b) => b.name).join(", ") + ".";
    rw.on("#build-cards", html(list.map(buildCard).join(""))).on('meta[name="description"]', attr("content", desc)).on('meta[property="og:description"]', attr("content", desc));
    return rw.transform(res);
  }
  const slug = page === "build" ? new URL(context.request.url).searchParams.get("car") || "" : page;
  const b = list.find((x) => x.slug === slug);
  if (!b) return res;
  buildPage(rw, b, list);
  return rw.transform(res);
}
