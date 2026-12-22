// POST /functions/v1/smyh-book : a booking from hititautosport.com/showmeyourheadlights.
// Public on purpose (customers don't log in). It cleans the request, lets the database check the slot,
// saves the photos privately, then emails the owner. Bookings are only readable from the owner portal.
import { createClient } from "npm:@supabase/supabase-js@2";
import nodemailer from "npm:nodemailer@6.9.14";

const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "content-type, apikey, authorization", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (data: unknown, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "no-store" } });
const line = (v: unknown, max: number) => String(v ?? "").replace(/[\u0000-\u001f\u007f]+/g, " ").trim().slice(0, max);
const RIDES = ["Car", "SUV", "Truck / van", "Big truck"];
const MAX_BODY = 14_000_000, MAX_PHOTO = 3_000_000;

function photo(b64: unknown) {
  if (typeof b64 !== "string" || b64.length > MAX_PHOTO * 1.4) return null;
  let bytes: Uint8Array;
  try { bytes = Uint8Array.from(atob(b64.replace(/^data:[^,]*,/, "")), (c) => c.charCodeAt(0)); } catch { return null; }
  if (bytes.length < 100 || bytes.length > MAX_PHOTO) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return { bytes, ext: "jpg", type: "image/jpeg" };
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return { bytes, ext: "png", type: "image/png" };
  return null;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response(null, { headers: cors });
  if (req.method !== "POST") return json({ ok: false, error: "not_allowed" }, 405);
  if (Number(req.headers.get("content-length") || 0) > MAX_BODY) return json({ ok: false, error: "too_big" }, 413);
  let b: Record<string, unknown>;
  try { const t = await req.text(); if (t.length > MAX_BODY) return json({ ok: false, error: "too_big" }, 413); b = JSON.parse(t); } catch { return json({ ok: false, error: "bad_request" }, 400); }
  if (!b || typeof b !== "object") return json({ ok: false, error: "bad_request" }, 400);
  if (b.website) return json({ ok: true }); // hidden box only bots fill in

  let digits = String(b.phone ?? "").replace(/\D/g, "");
  if (digits.length === 11 && digits[0] === "1") digits = digits.slice(1);
  const email = line(b.email, 120);
  const v = {
    name: line(b.name, 80), phone: digits, email: /^[^@\s,;<>]+@[^@\s,;<>]+\.[^@\s,;<>]+$/.test(email) ? email : "",
    ride: RIDES.includes(String(b.ride)) ? String(b.ride) : "", vehicle: line(b.vehicle, 100), location: line(b.location, 200),
    package: line(b.package, 60), fogs: b.fogs === true, notes: String(b.notes ?? "").replace(/[\u0000-\u0008\u000b-\u001f]+/g, " ").trim().slice(0, 1500),
    date: /^\d{4}-\d\d-\d\d$/.test(String(b.date)) ? b.date : null, time: /^\d\d:\d\d$/.test(String(b.time)) ? b.time : null, src_hash: "",
  };
  if (!v.name || digits.length !== 10 || !v.vehicle || !v.location) return json({ ok: false, error: "missing" }, 400);

  const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip + "|" + key));
  v.src_hash = Array.from(new Uint8Array(h).slice(0, 12), (x) => x.toString(16).padStart(2, "0")).join("");

  const db = createClient(Deno.env.get("SUPABASE_URL")!, key, { auth: { persistSession: false } });
  const { data, error } = await db.rpc("smyh_create_booking", { p: v });
  if (error) { console.error("create", error.message); return json({ ok: false, error: "server" }, 500); }
  if (!data?.ok) return json(data, 409);

  const saved: string[] = [];
  const list = Array.isArray(b.photos) ? b.photos.slice(0, 4) : [];
  for (let i = 0; i < list.length; i++) {
    const p = photo(list[i]); if (!p) continue;
    const path = `${data.id}/${i + 1}.${p.ext}`;
    const up = await db.storage.from("smyh-photos").upload(path, p.bytes, { contentType: p.type });
    if (up.error) console.error("photo", up.error.message); else saved.push(path);
  }

  let alert = "sent";
  try {
    const user = (Deno.env.get("GMAIL_ADDRESS") ?? "").trim(), pass = (Deno.env.get("GMAIL_APP_PASSWORD") ?? "").replace(/\s+/g, "");
    if (!user || !pass) alert = "Gmail isn't connected";
    else {
      const { data: biz } = await db.from("site_content").select("value").eq("key", "business").maybeSingle();
      const when = new Date(`${v.date}T${v.time}:00Z`).toLocaleString("en-US", { timeZone: "UTC", weekday: "long", month: "long", day: "numeric", hour: "numeric", minute: "2-digit" });
      const rows: (string | false)[] = [
        `${v.name} booked ${v.package || "a restoration"}.\n`,
        `When: ${when}`,
        `Cell: (${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`,
        !!v.email && `Email: ${v.email}`,
        `Vehicle: ${v.vehicle}${v.ride ? ` (${v.ride})` : ""}`,
        `Where: ${v.location}`,
        `Fog lights: ${v.fogs ? "Yes" : "No"}`,
        `Price: ${data.price == null ? "needs a quote from you" : "$" + Number(data.price)}`,
        saved.length > 0 && `Photos: ${saved.length}, in the portal`,
        !!v.notes && `\nNotes: ${v.notes}`,
        "\nConfirm it in your owner portal, SMYH tab:\nhttps://hititautosport.com/admin",
      ];
      const text = rows.filter(Boolean).join("\n");
      const t = nodemailer.createTransport({ host: "smtp.gmail.com", port: 465, secure: true, auth: { user, pass }, connectionTimeout: 8000, greetingTimeout: 8000, socketTimeout: 12000 });
      await t.sendMail({ from: `"Show Me Your Headlights" <${user}>`, to: biz?.value?.email || user, replyTo: v.email || undefined, subject: `Headlight booking: ${v.name}, ${v.vehicle}`, text });
    }
  } catch (e) { alert = "Failed: " + String(e).slice(0, 140); console.error("mail", alert); }
  await db.from("smyh_bookings").update({ photos: saved, email_alert: alert }).eq("id", data.id);
  return json({ ok: true, price: data.price, photos: saved.length });
});
