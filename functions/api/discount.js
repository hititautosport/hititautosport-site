// POST /api/discount  { code }  — checks one discount code for the cart.
// Answers with the code's details if it's usable right now. The real price check happens again at /api/checkout.
import { json, lookupCode } from "../../server/shop.js";

export async function onRequestPost(context) {
  let body;
  try { body = await context.request.json(); } catch { body = {}; }
  const text = String(body.code || "").trim();
  if (!text) return json({ error: "Type a code first." }, 400);
  let code;
  try { code = await lookupCode(context.env || {}, text); }
  catch { return json({ error: "Codes can't be checked right now. Try again in a minute." }, 503); }
  if (!code) return json({ error: "That code isn't valid or has expired." }, 404);
  return json({ code });
}
