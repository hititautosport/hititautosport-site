// GET /api/order-files?session_id=cs_... : was this website order paid, and which download files are in it?
// Asked by the "part-files" Supabase function before it hands out download links. The session id is the
// buyer's proof of purchase, so this says nothing about who bought it.
import { json, stripe } from "../../server/shop.js";

export async function onRequestGet(context) {
  const { env, request } = context;
  if (!env.STRIPE_SECRET_KEY) return json({ error: "Checkout isn't set up yet." }, 503);
  const id = new URL(request.url).searchParams.get("session_id") || "";
  if (!/^cs_(test|live)_[A-Za-z0-9]{10,200}$/.test(id)) return json({ error: "Order not found" }, 404);
  try {
    const s = await stripe(env, "GET", `/checkout/sessions/${id}?expand[]=payment_intent.latest_charge`);
    if (!s.metadata || s.metadata.source !== "hititautosport.com") return json({ error: "Order not found" }, 404);
    const charge = s.payment_intent && s.payment_intent.latest_charge;
    const refunded = !!(charge && charge.refunded);
    const paid = s.status === "complete" && (s.payment_status === "paid" || s.payment_status === "no_payment_required") && !refunded;
    if (!paid) return json({ paid: false, created: s.created, parts: [] });
    const li = await stripe(env, "GET", `/checkout/sessions/${id}/line_items?limit=100&expand[]=data.price.product`);
    const parts = (li.data || [])
      .map((l) => (l.price && l.price.product && l.price.product.metadata) || {})
      .filter((m) => m.kind === "part" && m.delivery === "email_file" && m.part_id)
      .map((m) => m.part_id);
    return json({ paid: true, created: s.created, parts: [...new Set(parts)] });
  } catch (e) {
    return json({ error: "Order check failed" }, e.status === 404 ? 404 : 502);
  }
}
