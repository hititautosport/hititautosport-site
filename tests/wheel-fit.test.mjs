// node tests/wheel-fit.test.mjs
import assert from 'node:assert/strict';
import { dims, fit, offsetWindow, camberToTuck, measuringRim, TYPES } from '../assets/wheel-fit-math.js';
const near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} vs ${b}`);
const A = { dia: 17, wid: 8, et: 30, sp: 0, tw: 245, ta: 45 }, B = { dia: 18, wid: 9.5, et: 20, sp: 0, tw: 265, ta: 40 };
near(dims(A).od, 652.3, .1, '245/45R17 diameter'); near(dims(B).od, 669.2, .1, '265/40R18 diameter');
near(dims(A).bs, 5.68, .01, '17x8 +30 backspacing'); near(dims({ ...B, dia: 18, wid: 10, et: 22 }).bs, 6.37, .01, '18x10 +22 backspacing');
for (const [w, a, r] of [[195, 75, 5.5], [225, 60, 6.5], [205, 55, 6.5], [245, 45, 8], [275, 40, 9.5], [265, 35, 9.5], [315, 30, 11]]) assert.equal(measuringRim(w, a), r, `measuring rim ${w}/${a}`);
for (const k in TYPES) for (const g of [3, 20, 60]) {
  const same = fit(A, A, k, { inner: g }); near(same.inner.old, g, .01, k + ' calibrates'); near(same.inner.d, 0, 1e-9, k + ' same wheel, no change'); assert.equal(same.outer.d, 0);
  const sp = fit(A, { ...A, sp: 10 }, k, { inner: g }); near(sp.outer.d, -10, 1e-9, k + ' 10 mm spacer pokes 10'); assert.ok(sp.inner.d > 8 && sp.inner.d <= 10.01, k + ' spacer opens the inside: ' + sp.inner.d);
  assert.deepEqual(fit(A, { ...A, et: 20 }, k, { inner: g }).inner.d, sp.inner.d, 'spacer = lower offset');
  let last = 1e9; for (let et = -40; et <= 90; et++) { const v = fit(A, { ...B, et }, k, { inner: g }).inner.now; assert.ok(v < last + 1e-6, `${k} gap shrinks as offset grows (${et})`); last = v; }
}
const w = offsetWindow(A, B, 'mcp', { inner: 30, outer: 30 });
assert.ok(w.ok); assert.ok(fit(A, { ...B, et: w.maxEt }, 'mcp', { inner: 30 }).inner.now >= 5); assert.ok(fit(A, { ...B, et: w.maxEt + 1 }, 'mcp', { inner: 30 }).inner.now < 5);
assert.ok(fit(A, { ...B, et: w.minEt }, 'mcp', { outer: 30 }).outer.now >= 0);
const s = fit(A, B, 'slas', {}); assert.ok(s.pose(30, 0).inner.gap < s.pose(0, 0).inner.gap, 'turning closes the gap to a fixed shock');
const m = fit(A, B, 'mcp', {}); assert.equal(m.pose(30, 0).inner.gap, m.pose(0, 0).inner.gap, 'a strut turns with the wheel');
// camber
const C = (cam, c0 = 0, type = 'mcp', by = 'plate', m = {}) => fit({ ...A, cam: c0 }, { ...A, cam }, type, m, by);
assert.equal(C(-3).inner.d, 0, 'plates: strut gap holds'); assert.ok(Math.abs(C(-3, 0, 'slat').inner.d) < 1e-9, 'tall knuckle leans with the wheel');
const bo = C(-2, 0, 'mcp', 'bolt').inner.d; assert.ok(bo < -4 && bo > -12, 'bolts: 2 degrees costs strut room: ' + bo); assert.ok(C(2, 0, 'mcp', 'bolt').inner.d > 3, 'and positive gives it back');
near(C(-2).outer.d, (dims(A).Rr + dims(A).sw * .5 + 135) * Math.sin(2 * Math.PI / 180), 2.5, '2 degrees pulls the top in');
near(C(-3, -3).outer.d, 0, 1e-9, 'same camber, no change'); near(C(-3, -1).outer.d, C(-2).outer.d, 1, 'only the change counts');
assert.equal(C(-3, 0, 'sol').outer.d, 0, 'no camber on a solid axle'); assert.ok(C(-3, 0, 'slas').inner.d < 0, 'fixed shock: leaning in gets closer');
const ct = camberToTuck(A, B, 10); assert.ok(ct < 0 && fit(A, { ...B, cam: ct }, 'mcp', { outer: 10 }).outer.now >= 0 && fit(A, { ...B, cam: ct + .25 }, 'mcp', { outer: 10 }).outer.now < 0, 'camber to tuck ' + ct);
console.log('camber', { bolts2deg: bo.toFixed(1), plates2deg: C(-2).outer.d.toFixed(1), ct });
console.log('all good', { inner: m.inner.d.toFixed(1), outer: m.outer.d.toFixed(1), lip: m.inner.hit.lip, w });
