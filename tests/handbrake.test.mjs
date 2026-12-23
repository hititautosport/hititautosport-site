// node tests/handbrake.test.mjs
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { REARS, START, LEVERS, EASY, grade, solve, bores, allRears, clampArea, tireR } from '../assets/handbrake-math.js';
const near = (a, b, t, m) => assert.ok(Math.abs(a - b) <= t, `${m}: ${a} vs ${b}`);
// same rear list as the brake calculator
const src = fs.readFileSync(new URL('../assets/brake-calc.js', import.meta.url), 'utf8'), theirs = new Function('return ' + src.match(/const REARS = (\[[\s\S]*?\n\]);/)[1])();
for (const t of theirs.filter(t => !t.id.startsWith('wil'))) { const m = REARS.find(r => r.id === t.id); assert.ok(m, 'missing ' + t.id); assert.deepEqual([m.pistons, m.pad, m.rotor], [t.pistons, t.pad, t.rotor], t.id); }
assert.deepEqual(REARS.filter(r => !theirs.some(t => t.id === r.id)).map(r => r.id), ['d154_112', 'd154_162', 'd154_250']);
for (const [id, a] of [['d154_112', 1.98], ['d154_162', 4.12], ['d154_250', 4.9]]) near(clampArea(REARS.find(r => r.id === id).pistons), a, .02, 'Wilwood lists ' + a);
// independent check: step the pressure up until the rears let go, with weight coming off as they brake
for (const r of REARS) { const s = { ...START, rear: r.id }, q = solve(s), k = 4 * s.mu * q.A * q.re / tireR(s); let p = 0;
  for (; p < 5000; p += .05) { const F = k * p, a = F / s.W; if (F >= s.grip * (s.W * (1 - s.fs / 100) - s.W * a * s.h / s.L)) break; } near(p, q.psi, .2, r.id + ' lock pressure'); near(q.pull, p * Math.PI / 4 * .75 ** 2 / 11, .1, r.id + ' pull'); }
const q = solve(START); assert.ok(solve({ ...START, bore: .625 }).pull < q.pull && solve({ ...START, bore: .625 }).stroke > q.stroke, 'small bore: lighter and longer');
assert.ok(solve({ ...START, rear: 'sn95r' }).pull > q.pull, 'small factory brake pulls harder'); assert.ok(solve({ ...START, grip: .6 }).pull < q.pull);
// numbers the blog post prints (0.8 g, 3/4" master)
for (const [rear, a, b, c] of [['sn95r', 39, 47, 71], ['cobrar', 34, 42, 63], ['s550r', 22, 27, 40], ['d154_162', 15, 18, 27]]) assert.deepEqual([11, 9, 6].map(ratio => Math.round(solve({ ...START, rear, ratio }).pull)), [a, b, c], rear);
assert.equal(START.grip, .8); assert.deepEqual(EASY, [20, 40]); assert.deepEqual([19, 20, 40, 41, 60, 61].map(grade), ['light', 'good', 'good', 'heavy', 'heavy', 'bad']);
assert.deepEqual(LEVERS.map(l => l.ratio), [11, 9, 6, 8]);
console.log('all good'); for (const x of allRears(START)) console.log(x.r.id.padEnd(13), x.lb.toFixed(0), 'lb', x.psi.toFixed(0), 'psi');
for (const b of bores(START)) console.log(b.n, b.pull.toFixed(0), 'lb', b.stroke.toFixed(2), 'in stroke', b.handle.toFixed(1), 'in handle', b.fits);
