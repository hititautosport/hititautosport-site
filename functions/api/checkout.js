// POST /api/checkout — turns the cart into a Stripe Checkout page.
// Prices are looked up here (Printify for merch, catalog.json for hard parts), never trusted from the browser.
import { json, stripe, printify, loadCatalog, pricePart, imageForVariant, activeSale, lookupCode, linePercent, discounted } from "../../server/shop.js";

const MAX_LINES = 25;
const MAX_QTY = 10;

export async function onRequestPost(context) {
  const { env, request } = context;
  if (!env.STRIPE_SECRET_KEY) {
    return json({ error: "Checkout isn't set up yet. Add the Stripe key in Cloudflare settings." }, 503);
  }
  let body;
  try { body = await request.json(); } catch { return json({ error: "Your cart couldn't be read. Refresh the page and try again." }, 400); }
  const items = Array.isArray(body.items) ? body.items.slice(0, MAX_LINES) : [];
  if (!items.length) return json({ error: "Your cart is empty." }, 400);

  const origin = new URL(request.url).origin;
  const site = env.SITE_URL || origin;
  const catalog = await loadCatalog(context);
  const st = catalog.settings || {};
  if (st.shop && st.shop.open === false) {
    return json({ error: st.shop.closedMessage || "The shop is closed right now. Try again soon." }, 409);
  }
  const pages = st.pages || {};
  const lineItems = [];
  let hasMerch = false;
  let partShipping = 0;
  let hasFiles = false, hasPhysical = false, filesReady = true; // STL files are downloads, everything else ships
  const productCache = new Map();

  for (const it of items) {
    const qty = Math.max(1, Math.min(MAX_QTY, parseInt(it.qty, 10) || 1));
    if (it.kind === "merch") {
      if (pages.merch === false) return json({ error: "Merch is unavailable right now. Remove shirts from your cart to check out." }, 409);
      if (!env.PRINTIFY_API_TOKEN || !env.PRINTIFY_SHOP_ID) return json({ error: "Merch checkout isn't connected to Printify yet." }, 503);
      if (!it.id || !it.variantId) return json({ error: "Pick a size and color for every shirt in your cart." }, 400);
      let p = productCache.get(it.id);
      if (!p) {
        try { p = await printify(env, `/shops/${env.PRINTIFY_SHOP_ID}/products/${encodeURIComponent(it.id)}.json`); }
        catch { return json({ error: "One of the designs in your cart is no longer available. Remove it and try again." }, 409); }
        productCache.set(it.id, p);
      }
      const v = (p.variants || []).find((x) => x.id === Number(it.variantId) && x.is_enabled && x.is_available !== false);
      if (!v) return json({ error: `${p.title} in that size or color sold out. Pick another and try again.` }, 409);
      hasMerch = true;
      hasPhysical = true;
      const img = imageForVariant(p, v.id);
      lineItems.push({
        quantity: qty,
        price_data: {
          currency: "usd",
          unit_amount: v.price,
          product_data: {
            name: `${p.title} (${v.title})`,
            ...(img ? { images: [img] } : {}),
            metadata: { kind: "merch", printify_product_id: p.id, printify_variant_id: String(v.id) }
          }
        }
      });
    } else if (it.kind === "part") {
      if (pages.parts === false) return json({ error: "Hard parts are unavailable right now. Remove them from your cart to check out." }, 409);
      const known = (catalog.parts || []).find((p) => p.id === it.id);
      if (known && known.soldOut) return json({ error: `${known.name} is sold out. Remove it from your cart to check out.` }, 409);
      const priced = pricePart(catalog, it.id, it.option || "");
      if (!priced) return json({ error: "One of the hard parts in your cart changed. Remove it and add it again." }, 409);
      partShipping += priced.shipping * qty;
      if (priced.digital) { hasFiles = true; if (!priced.part.hasFile) filesReady = false; } else hasPhysical = true;
      const img = priced.part.image ? new URL(priced.part.image, site + "/").toString() : null;
      lineItems.push({
        quantity: qty,
        price_data: {
          currency: "usd",
          unit_amount: priced.unit,
          product_data: {
            name: priced.part.name + (priced.label ? ` (${priced.label})` : ""),
            ...(img && img.startsWith("https://") ? { images: [img] } : {}),
            metadata: { kind: "part", part_id: priced.part.id, option: priced.label || "", ...(priced.digital ? { delivery: "email_file" } : {}) }
          }
        }
      });
    } else {
      return json({ error: "Something in your cart isn't recognized. Remove it and try again." }, 400);
    }
  }

  // Discounts: the timed sale and/or one code. Each line gets whichever is bigger; they don't stack.
  const sale = activeSale(st);
  let code = null, codeOk = false;
  const codeText = String(body.code || "").trim();
  if (codeText) {
    try { code = await lookupCode(env, codeText); }
    catch { return json({ error: "Discount codes can't be checked right now. Remove the code to check out, or try again in a minute." }, 503); }
    if (!code) return json({ error: `The code ${codeText.toUpperCase()} isn't valid right now. Remove it from your cart to check out.`, badCode: true }, 409);
    const before = lineItems.reduce((n, l) => n + l.price_data.unit_amount * l.quantity, 0);
    codeOk = !(code.minOrder && before < Math.round(code.minOrder * 100));
    if (!codeOk) return json({ error: `The code ${code.code} needs an order of $${code.minOrder.toFixed(2)} or more.`, badCode: true }, 409);
  }
  let saved = 0;
  for (const l of lineItems) {
    const kind = l.price_data.product_data.metadata.kind;
    const pct = linePercent(kind, sale, code, codeOk);
    if (!pct) continue;
    const was = l.price_data.unit_amount;
    l.price_data.unit_amount = discounted(was, pct);
    saved += (was - l.price_data.unit_amount) * l.quantity;
    const why = code && codeOk && pct === code.percent && !(sale && pct === sale.percent) ? code.code : (sale ? sale.label : "");
    l.price_data.product_data.name += ` (${pct}% off${why ? " – " + why : ""})`;
    l.price_data.product_data.metadata.discount_percent = String(pct);
  }
  const freeShip = !!(code && codeOk && code.freeShipping);

  const shipping = freeShip ? 0 : (hasMerch ? Math.round((catalog.shipping && catalog.shipping.merchFlat || 0) * 100) : 0) + partShipping;
  const params = {
    mode: "payment",
    line_items: lineItems,
    phone_number_collection: { enabled: true },
    ...(hasPhysical ? {
      shipping_address_collection: { allowed_countries: ["US"] },
      shipping_options: [{
        shipping_rate_data: {
          type: "fixed_amount",
          display_name: shipping ? "Standard shipping" : freeShip ? `Free shipping (${code.code})` : "Free shipping",
          fixed_amount: { amount: shipping, currency: "usd" }
        }
      }]
    } : {}),
    ...(hasFiles ? { custom_text: { submit: { message: filesReady ? "Your STL download appears as soon as you pay. Wait for the page to send you back to our site." : "We'll email your STL file to the email address you enter here." } } } : {}),
    billing_address_collection: "auto",
    success_url: `${site}/order-complete.html?session_id={CHECKOUT_SESSION_ID}${hasFiles ? "&files=1" : ""}`,
    cancel_url: `${site}/merch-tent.html#cart`,
    metadata: { source: "hititautosport.com", has_files: String(hasFiles), has_merch: String(hasMerch), has_parts: String(partShipping > 0 || lineItems.some((l) => l.price_data.product_data.metadata.kind === "part")),
      discount_code: code && codeOk ? code.code : "", sale: sale ? `${sale.label} ${sale.percent}%` : "", discount_saved: (saved / 100).toFixed(2) }
  };
  if (env.STRIPE_AUTOMATIC_TAX === "true") params.automatic_tax = { enabled: true };

  try {
    const session = await stripe(env, "POST", "/checkout/sessions", params);
    return json({ url: session.url });
  } catch (e) {
    return json({ error: "Checkout couldn't start. " + e.message }, 502);
  }
}
