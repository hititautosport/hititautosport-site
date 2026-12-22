/* Hit It Autosport — Wheel it Fit? The math, with no drawing in it (tests/wheel-fit.test.mjs checks it).
   Everything is in millimeters, in one corner of the car: x forward, y up, z toward the outside of the car.
   The hub face the wheel bolts to is z = 0 and the axle center is y = 0. */
export const IN = 25.4;
// Lean a point in by `deg` (top toward the car, so -2 camber is deg = 2) about a pivot at height py, side position pz.
export function tilt(p, deg, py = 0, pz = 0) { if (!deg) return p; const t = deg * Math.PI / 180, y = p[1] - py, z = p[2] - pz; return [p[0], py + y * Math.cos(t) + z * Math.sin(t), pz + z * Math.cos(t) - y * Math.sin(t), p[3]]; }
const lerp = (a, b, t) => a + (b - a) * t;

// Rim width a tire is measured on, as a share of its section width (from published tire size charts), by aspect ratio.
const MEAS = [[20, .92], [30, .9], [35, .905], [40, .875], [45, .83], [50, .79], [55, .79], [60, .74], [65, .74], [75, .715], [85, .7]];
export function measuringRim(w, a) {
  let k = MEAS[MEAS.length - 1][1];
  if (a <= MEAS[0][0]) k = MEAS[0][1];
  else for (let i = 1; i < MEAS.length; i++) if (a <= MEAS[i][0]) { const [p, q] = [MEAS[i - 1], MEAS[i]]; k = lerp(p[1], q[1], (a - p[0]) / (q[0] - p[0])); break; }
  return Math.round(w / IN * k * 2) / 2;
}
/* s = {dia, wid, et, sp, tw, ta}: wheel diameter and width in inches, offset and spacer in mm, tire width and aspect */
export function dims(s) {
  const Rr = s.dia * IN / 2, sw = s.tw * s.ta / 100, R = Rr + sw, meas = measuringRim(s.tw, s.ta);
  const sec = s.tw + (s.wid - meas) * 2 * 5;            // about 5 mm wider or narrower per half inch of rim
  const et = s.et - (s.sp || 0), c = -et;               // wheel centerline sits inboard of the hub face by the offset
  const lip = s.wid * IN / 2 + 12.7;                    // wheels measure about 1 in wider overall than their size
  const hs = sec / 2;
  return { Rr, sw, R, meas, sec, et, c, lip, hs, od: 2 * R,
    inTire: c - hs, inLip: c - lip, outTire: c + hs, outLip: c + lip,
    inner: c - Math.max(hs, lip), outer: c + Math.max(hs, lip),
    bs: (s.wid * IN / 2 + 12.7 + s.et) / IN, revs: 1609344 / (2 * Math.PI * R) };
}
// Tire cross-section, inside bead to outside bead, as [z, r]
export function tireProfile(s) {
  const d = dims(s), hb = s.wid * IN / 2, ht = Math.min(d.hs - 5, s.tw * (.46 - .001 * s.ta)), half = [];
  const P = [[hb, d.Rr + 3], [lerp(hb, d.hs, .72), d.Rr + d.sw * .24], [d.hs, d.Rr + d.sw * .5], [lerp(d.hs, ht, .38), d.Rr + d.sw * .79], [ht, d.R - 5]];
  for (let i = 0; i < P.length - 1; i++) {
    const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
    for (let k = 0; k < 5; k++) { const t = k / 5, q = j => .5 * (2 * p1[j] + (p2[j] - p0[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t * t + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * t * t * t);
      half.push([Math.min(q(0), d.hs), q(1)]); }
  }
  half.push(P[4], [ht * .8, d.R - 1.6], [ht * .4, d.R - .3]);
  return [...half.map(p => [d.c - p[0], p[1]]), [d.c, d.R], ...half.slice().reverse().map(p => [d.c + p[0], p[1]])];
}

/* Suspension types. `inner` is the part beside the tire: a rounded bar (a to b, radius r) that is slid in or out
   until the current wheel has the gap you measured. `rides` = it turns and moves with the wheel. */
export const TYPES = {
  mcp: { name: 'MacPherson strut', short: 'Strut', part: 'strut', steer: true, rides: true,
    inner: () => ({ a: [0, 90, 210 * .194], b: [0, 470, -170 * .194], r: 26 }),
    top: { part: 'spring perch', from: 'Top of tire to spring perch', def: 25, by: 'tire' },
    gapHelp: 'Closest spot between the strut and the tire or wheel lip. Slide drill bits or stacked washers in until they just touch.' },
  slat: { name: 'SLA, tall knuckle', short: 'SLA tall', part: 'knuckle', steer: true, rides: true,
    inner: () => ({ a: [0, 120, 12], b: [0, 330, -4], r: 15 }),
    top: { part: 'upper ball joint', from: 'Top of tire to upper ball joint', def: 20, by: 'tire' },
    gapHelp: 'Closest spot between the tall part of the knuckle and the tire or wheel lip.' },
  slas: { name: 'SLA, short knuckle', short: 'SLA short', part: 'shock', steer: true, rides: false,
    inner: () => ({ a: [0, -85, 14], b: [0, 430, -28], r: 28 }),
    top: { part: 'upper ball joint', from: 'Inside of wheel barrel to upper ball joint', def: 14, by: 'wheel' },
    gapHelp: 'Closest spot between the tire and whatever is inboard of it: shock, sway bar or frame. Wheels straight.' },
  sol: { name: 'Solid axle rear', short: 'Solid rear', part: 'frame rail', steer: false, rides: false,
    inner: () => ({ a: [-340, 190, 0], b: [340, 190, 0], r: 38 }), top: null,
    gapHelp: 'Closest spot between the inside of the tire and the frame rail, spring, shock or inner wheel well.' }
};
export const KING = -95;                                 // steering axis at hub height, inboard of the hub face (typical)
export const LBJ = [-135, -88];                          // lower ball joint height and side position (typical)
export const TOPY = 600, BOLTY = 95;                    // strut top mount and lower strut bolt heights (typical)
export const DEF = { inner: 20, outer: 12, arch: 50 };   // the generic car, used until someone types in their own gaps

function cloud(s) {                                      // points on the tire and the inside wheel lip
  const out = [], d = dims(s), prof = tireProfile(s);
  for (let a = -90; a <= 90; a += 3) { const t = a * Math.PI / 180, sn = Math.sin(t), cs = Math.cos(t);
    for (const [z, r] of prof) out.push([r * sn, r * cs, z, 0]);
    out.push([(d.Rr + 15) * sn, (d.Rr + 15) * cs, d.inLip, 1], [(d.Rr + 6) * sn, (d.Rr + 6) * cs, d.inLip, 1], [(d.Rr + 15) * sn, (d.Rr + 15) * cs, d.outLip, 1]); }
  return out;
}
export function move(p, steer, bump) {                   // wheel point -> car, after steering (degrees) and bump (mm)
  if (!steer) return [p[0], p[1] + bump, p[2], p[3]];
  const t = steer * Math.PI / 180, x = p[0], z = p[2] - KING;
  return [x * Math.cos(t) + z * Math.sin(t), p[1] + bump, -x * Math.sin(t) + z * Math.cos(t) + KING, p[3]];
}
// Smallest gap between the wheel and tire and a bar slid sideways by `sh`. Negative means they overlap.
function barGap(pts, bar, sh) {
  const A = [bar.a[0], bar.a[1], bar.a[2] + sh], B = [bar.b[0], bar.b[1], bar.b[2] + sh], u = [0, 1, 2].map(i => B[i] - A[i]), L2 = u[0] ** 2 + u[1] ** 2 + u[2] ** 2;
  let best = { gap: 1e9 };
  for (const p of pts) {
    const t = Math.max(0, Math.min(1, ((p[0] - A[0]) * u[0] + (p[1] - A[1]) * u[1] + (p[2] - A[2]) * u[2]) / L2)), q = [A[0] + u[0] * t, A[1] + u[1] * t, A[2] + u[2] * t];
    const h = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
    const past = p[2] < q[2] && Math.hypot(p[0] - q[0], p[1] - q[1]) < bar.r;   // tire pushed clean past the middle of the bar
    const gap = (past ? -h : h) - bar.r;
    if (gap < best.gap) best = { gap, p: p.slice(0, 3), q, r: bar.r, lip: !!p[3] };
  }
  return best;
}
// Same gap, but when the wheel is into the bar it counts how far the bar would have to move over to just touch.
function slideGap(pts, bar, sh, deep) {
  const g = barGap(pts, bar, sh); if (g.gap >= 0 && !deep) return g;
  let lo = sh - 320, hi = null; for (let m = lo + 16; m <= sh + 15; m += 16) { const q = Math.min(m, sh); if (barGap(pts, bar, q).gap < 0) { hi = q; break; } lo = q; }
  if (hi == null) return g;
  for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; if (barGap(pts, bar, m).gap > 0) lo = m; else hi = m; }
  const t = barGap(pts, bar, lo), k = sh - lo; return { ...t, gap: -k, q: [t.q[0], t.q[1], t.q[2] + k] };
}
// Outermost spot across the top of the wheel and tire, where the fender lip is, with camber in it
function topOut(s, lean0, dLean) {
  let best = null; const d = dims(s);
  for (const [z, r] of [...tireProfile(s), [d.outLip, d.Rr + 15], [d.outTire, d.Rr + d.sw * .5]]) { const q = tilt(tilt([0, r, z], dLean, ...LBJ), lean0); if (!best || q[2] > best.z) best = { y: q[1], z: q[2] }; }
  return best;
}
/* Camber: s.cam in degrees, minus = top leans in. The change swings the knuckle on the lower ball joint.
   by 'plate': the strut leans with the wheel, so their gap holds. by 'bolt': the strut top stays put and the
   wheel folds toward the strut at the lower bolts.
   cur, next: setups. type: key of TYPES. meas: {inner, outer, top, arch} in mm, any of them null when not measured. */
export function fit(cur, next, type, meas = {}, by = 'plate') {
  const T = TYPES[type], a = dims(cur), b = dims(next), bar = T.inner(), lean0 = T.steer ? -(cur.cam || 0) : 0, dLean = T.steer ? -(next.cam || 0) - lean0 : 0, bolts = type === 'mcp' && by === 'bolt', has = k => meas[k] != null && isFinite(meas[k]);
  const g = { inner: has('inner') ? meas.inner : DEF.inner, outer: has('outer') ? meas.outer : DEF.outer, arch: has('arch') ? meas.arch : DEF.arch, top: T.top ? (has('top') ? meas.top : T.top.def) : 0 };
  const ra = cloud(cur), rb = cloud(next), pa = T.rides ? ra : ra.map(p => tilt(p, lean0)), wb = rb.map(p => tilt(tilt(p, dLean, ...LBJ), lean0)), pb = T.rides ? (bolts ? rb.map(p => tilt(p, dLean, ...LBJ)) : rb) : wb;
  let lo = -900, hi = 300; for (let i = 0; i < 44; i++) { const m = (lo + hi) / 2; if (barGap(pa, bar, m).gap > g.inner) lo = m; else hi = m; }
  const shift = (lo + hi) / 2, i0 = barGap(pa, bar, shift);
  const zAt = y => bar.a[2] + (bar.b[2] - bar.a[2]) * (y - bar.a[1]) / (bar.b[1] - bar.a[1]) + shift, phi = bolts ? -Math.asin((BOLTY - LBJ[0]) * Math.sin(dLean * Math.PI / 180) / (TOPY - BOLTY)) * 180 / Math.PI : 0, topZ = bolts ? zAt(TOPY) : 0;
  const lean = q => tilt([q[0], q[1], q[2] + shift], phi, TOPY, topZ), sb = bolts ? { a: lean(bar.a), b: lean(bar.b), r: bar.r } : bar;
  const i1 = slideGap(pb, sb, bolts ? 0 : shift, a.inner - b.inner > g.inner - 10);
  const oa = topOut(cur, lean0, 0), ob = topOut(next, lean0, dLean), zf = oa.z + g.outer, lipR = a.R + g.arch, dR = b.R - a.R, dTop = !T.top ? 0 : T.top.by === 'tire' ? -dR : b.Rr - a.Rr;
  return { type, T, a, b, bar, shift, zf, lipR, g, measured: { inner: has('inner'), outer: has('outer'), top: has('top'), arch: has('arch') },
    inner: { old: i0.gap, now: i1.gap, d: i1.gap - i0.gap, hit: i1, hit0: i0 },
    outer: { old: g.outer, now: zf - ob.z, d: oa.z - ob.z, at0: oa, at: ob, lip: b.lip > b.hs },
    top: T.top ? { old: g.top, now: g.top + dTop, d: dTop } : null,
    arch: { old: g.arch, now: g.arch - dR, d: -dR },
    camber: { lean0, dLean, bolts, phi, topZ, out: topOut(next, lean0, 0).z - ob.z },
    dR, speed: b.R / a.R, scrub: b.c - a.c,
    swingOut: Math.hypot(b.outer - KING, b.R) - Math.hypot(a.outer - KING, a.R),
    swingIn: Math.hypot(b.inner - KING, b.R) - Math.hypot(a.inner - KING, a.R),
    pose(steer, bump) {                                  // the new wheel turned and moved up
      const w = wb.map(p => move(p, T.steer ? steer : 0, bump)), inn = T.rides ? i1 : slideGap(w, bar, shift);
      let lipGap = null; for (const p of w) if (p[1] > 0 && Math.hypot(p[0], p[1]) >= lipR - 2) { const q = zf - p[2]; if (lipGap == null || q < lipGap) lipGap = q; }
      return { inner: inn, lipGap }; } };
}
// Offsets that keep `room` mm inside and stay inside the fender, for this wheel width and tire
export function offsetWindow(cur, next, type, meas, room = 5, by = 'plate') {
  const at = et => fit(cur, { ...next, et, sp: 0 }, type, meas, by);
  let minEt = Math.ceil(-at(0).outer.now) - 1; while (at(minEt).outer.now < 0) minEt++;
  let maxEt = -80; for (let lo = -80, hi = 110; lo <= hi;) { const m = (lo + hi) >> 1; if (at(m).inner.now >= room) { maxEt = m; lo = m + 1; } else hi = m - 1; }
  return { minEt, maxEt, ok: minEt <= maxEt, over: minEt - maxEt };
}
// Least camber (in quarter degrees, down to -6) that tucks the top of the tire inside the lip, or null
export function camberToTuck(cur, next, outerGap) {
  const lean0 = -(cur.cam || 0), zf = topOut(cur, lean0, 0).z + outerGap;
  for (let c = next.cam || 0; c >= -6; c = Math.floor(c * 4 - 1) / 4) if (topOut(next, lean0, -c - lean0).z <= zf) return c;
  return null;
}
