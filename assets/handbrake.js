/* Hit It Autosport — handbrake lockup calculator. Numbers and compare table, no graphic. The math all comes from handbrake-math.js. */
import { REARS, LEVERS, BORES, START, EASY, solve, bores, allRears, rearOf, grade } from './handbrake-math.js?v=20261223a';
import { tracker } from './calc-track.js?v=20261223a';

const root = document.getElementById('handbrake'), $ = id => document.getElementById(id), cp = o => JSON.parse(JSON.stringify(o)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const LIM = { ratio: [2, 20], stroke: [.3, 2], W: [1200, 7000], fs: [30, 75], h: [10, 40], L: [70, 160], grip: [.2, 1.8], mu: [.2, .7], rotor: [8, 16], pad: [20, 90], tw: [145, 355], ta: [20, 80], dia: [13, 24] };
function clean(o) {
  const s = cp(START); if (!o) return s;
  if (REARS.some(r => r.id === o.rear)) s.rear = o.rear; const lv = LEVERS.find(l => l.id === o.lever); if (lv) { s.lever = lv.id; s.ratio = lv.ratio; }
  if (BORES.some(b => b[1] === +o.bore)) s.bore = +o.bore;
  for (const k in LIM) { const v = parseFloat(o[k]); if (isFinite(v)) s[k] = clamp(v, ...LIM[k]); }
  if (o.pistons) { const p = String(o.pistons).split(/[,;\s]+/).map(Number).filter(v => v >= 10 && v <= 80); if (p.length && p.length < 5) s.pistons = p; }
  return s;
}
let S; try { S = clean(location.hash.includes('rear=') ? Object.fromEntries(new URLSearchParams(location.hash.slice(1))) : JSON.parse(sessionStorage.getItem('hia.handbrake') || 'null')); } catch (e) { S = cp(START); }
const ui = { more: false }, MAX = 4; let Q, C = [];
// Setups saved for compare. They live in this browser tab only, and are gone when it closes.
try { C = (JSON.parse(sessionStorage.getItem('hia.handbrake.compare') || '[]') || []).slice(0, MAX).map(x => ({ n: String(x.n).slice(0, 1), s: clean(x.s) })); } catch (e) { C = []; }
try { localStorage.removeItem('hia.handbrake'); } catch (e) {}
const COL = { light: 'var(--old)', good: 'var(--good)', heavy: 'var(--warn)', bad: 'var(--bad)' };

const num = (k, label, step) => `<div><label for="${k}">${label}</label><input type="text" inputmode="decimal" id="${k}" data-n="${k}" value="${S[k] ?? ''}" autocomplete="off"></div>`;
const sel = (l, v) => l.map(([k, t]) => `<option value="${k}"${String(k) === String(v) ? ' selected' : ''}>${t}</option>`).join('');
const chips = (k, l) => `<div class="chips full">${l.map(([v, t]) => `<button type="button" class="tg" data-set="${k}=${v}" aria-pressed="${S[k] === v}">${t}</button>`).join('')}</div>`;
root.className = 'wf hb';
root.innerHTML = `<div class="hb-top"><div class="wf-hud" id="hud" aria-live="polite"></div><button type="button" class="btn orange" id="add">Add to compare</button><p id="cmsg" role="status"></p></div>
 <div class="side" id="form"></div><div class="res" id="res"></div>`;
function form() {
  const r = rearOf(S);
  $('form').innerHTML = `<section class="card"><h2>Handbrake</h2><div class="f"><div class="full"><label for="lever">Lever</label><select id="lever">${sel(LEVERS.map(l => [l.id, l.name]), S.lever)}</select></div>${S.lever === 'custom' ? num('ratio', 'Lever ratio') : ''}<div${S.lever === 'custom' ? '' : ' class="full"'}><label for="bore">Master cylinder bore</label><select id="bore">${sel(BORES.map(b => [b[1], b[0]]), S.bore)}</select></div>${S.lever === 'custom' ? '<p class="note full">Ratio: measure from the pivot to the middle of your grip, then from the pivot to the pushrod. Divide the first by the second.</p>' : ''}</div></section>
  <section class="card"><h2>Rear brakes</h2><div class="f"><div class="full"><label for="rear">Caliper the handbrake works</label><select id="rear">${sel(REARS.map(x => [x.id, x.name]), S.rear)}</select></div>
   ${r.id === 'custom' ? `<div class="full"><label for="pistons">Piston sizes, one side (mm, commas between)</label><input type="text" id="pistons" value="${r.pistons.join(', ')}" autocomplete="off"></div><div><label for="rotor">Rotor (in)</label><input type="text" inputmode="decimal" id="rotor" data-n="rotor" value="${r.rotor}"></div><div><label for="pad">Pad height (mm)</label><input type="text" inputmode="decimal" id="pad" data-n="pad" value="${r.pad}"></div>` : ''}
   <p class="note full">${r.check ? `<span class="flag">Check first: ${r.check}.</span> ` : ''}${r.note}</p>
   ${num('mu', 'Pad grip')}${chips('mu', [[.38, 'Street'], [.4, 'Sport'], [.48, 'Track']])}</div></section>
  <section class="card" style="--top:var(--steel-line)"><details id="more"${ui.more ? ' open' : ''}><summary>Car and tires</summary><div class="f">${num('W', 'Weight with driver (lb)')}${num('fs', 'Front weight (%)')}
   <div class="full"><span class="lb">Rear tire</span><div class="tire" style="grid-template-columns:1fr auto 1fr auto 1fr"><input type="text" inputmode="numeric" data-n="tw" value="${S.tw}" aria-label="Tire width">/<input type="text" inputmode="numeric" data-n="ta" value="${S.ta}" aria-label="Aspect ratio">R<input type="text" inputmode="numeric" data-n="dia" value="${S.dia}" aria-label="Wheel diameter"></div></div>
   ${num('grip', 'Tire grip (g)')}${chips('grip', [[.6, 'Wet'], [.7, 'Worn'], [.8, 'Cheap'], [1, 'Good street'], [1.2, '200tw']])}<p class="note full">Grip numbers are estimates, not test results for your tire. Old, cold or aired-up tires have less.</p>${num('h', 'CG height (in)')}${num('L', 'Wheelbase (in)')}${num('stroke', 'Master stroke (in)')}</div></details></section>`;
}
function results() {
  Q = solve(S); const g = grade(Math.round(Q.pull)), lb = Math.round(Q.pull) + ' lb', B = bores(S);
  $('hud').innerHTML = `<div style="--c:${COL[g]}"><small>Pull to lock the rears</small><b>${lb}</b></div><div style="--c:#f47a33"><small>Line pressure</small><b>${Math.round(Q.psi / 5) * 5} psi</b></div>`;
  const head = { light: 'Locks easy, maybe too easy', good: 'Good one-hand pull', heavy: 'Heavy pull', bad: 'Too much for one hand' }[g];
  const t = [`It takes <b>${lb}</b> at the grip to lock both rears with a ${BORES.find(b => b[1] === S.bore)[0]} master. We aim for ${EASY[0]} to ${EASY[1]} lb, which is our own rule of thumb.`, `This uses ${S.grip} g of tire grip, which is an estimate. Change it under Car and tires.`];
  const best = B.filter(b => b.fits && grade(Math.round(b.pull)) === 'good');
  if (g !== 'good') t.push(best.length ? `<b>Try a ${best.map(b => b.n).join(' or ')} master.</b> ${g === 'light' ? 'The lever will feel firmer and move less.' : 'It takes less pull, and the lever moves more.'}` : g === 'light' ? 'Every common bore is light here. A lower-ratio lever would give you more feel.' : 'No common bore gets this into the easy range. More piston area, a bigger rotor, grippier pads or a longer lever would.');
  if (Q.stroke > S.stroke * .8) t.push(`<b>It may run out of stroke.</b> It needs about ${Q.stroke.toFixed(2)}" of the master\u2019s ${S.stroke}". Go up a bore size.`);
  if (Q.psi > 1200) t.push('Line pressure is high. Check the limit on your caliper, lines and master.');
  const L = allRears(S).sort((a, b) => a.lb - b.lb), mx = Math.max(...L.map(x => x.lb));
  $('res').innerHTML = `<section class="verdict" style="--c:${COL[g]}"><h2>${head}</h2>${t.map(x => `<p>${x}</p>`).join('')}</section>
  <section class="card" id="cmp" tabindex="-1"></section>
  <div class="rows"><section class="card"><h2>Every rear brake, same handbrake</h2><ul class="hb-bars">${L.map(x => `<li><button type="button" data-set="rear=${x.r.id}" aria-pressed="${x.r.id === S.rear}"><span>${x.r.name.replace(' (unconfirmed)', '')}</span><b>${Math.round(x.lb)} lb</b><s><u style="width:${x.lb / mx * 100}%;--c:${COL[grade(Math.round(x.lb))]}"></u></s></button></li>`).join('')}</ul><p class="note" style="margin-top:10px">Shorter bar, lighter pull. Tap one to load it.</p></section>
  <div style="display:grid;gap:16px;align-content:start"><section class="card"><h2>Pick a master cylinder</h2><table><thead><tr><th>Bore</th><th>Pull to lock</th><th>Grip travel</th></tr></thead><tbody>${B.map(b => `<tr class="gap"${b.b === S.bore ? ' aria-current="true"' : ''} style="--c:${COL[grade(Math.round(b.pull))]}"><th>${b.n}</th><td><b>${Math.round(b.pull)} lb</b></td><td>${b.fits ? b.handle.toFixed(1) + ' in' : 'out of stroke'}</td></tr>`).join('')}</tbody></table><p class="note" style="margin-top:10px">Smaller bore: less pull, more travel. Travel is an estimate, and air or soft hoses add to it.</p></section>
  <section class="card"><h2>What it takes</h2><table><tbody>${[['Force to skid the rears', Math.round(Q.F / 10) * 10 + ' lb'], ['Weight on the rears as they lock', Math.round(Q.N / 10) * 10 + ' lb'], ['Clamp on each rotor', Math.round(Q.clamp / 10) * 10 + ' lb'], ['Piston area, one side', Q.A.toFixed(2) + ' in\u00b2'], ['Master stroke used', '\u2248 ' + Q.stroke.toFixed(2) + ' in']].map(x => `<tr><th>${x[0]}</th><td>${x[1]}</td></tr>`).join('')}</tbody></table></section></div></div>
  <div class="acts"><button type="button" class="btn orange" data-act="share">Copy link to this setup</button><button type="button" class="btn ghost" data-act="reset">Start over</button><span class="note" id="shmsg" role="status"></span></div>
  <p class="note">Running dual calipers? Pick the one the handbrake works. If the handbrake shares the foot brake calipers, bigger rears also move your brake bias to the rear, so run the <a href="brake-calculator.html">Brake Combo Calculator</a> too. The pull is worked out in a straight line with the clutch in. Already sliding, or on a cold tire, it takes less. With the clutch out you\u2019re fighting the engine, and it takes more. A hydraulic handbrake isn\u2019t a parking brake, because pressure bleeds off. Looking for brackets? See our <a href="hard-parts.html?cat=axle-brake">axle and brake parts</a>.</p>`;
  compare();
}

// ---------- compare ----------
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const store = () => { try { sessionStorage.setItem('hia.handbrake.compare', JSON.stringify(C)); } catch (e) {} };
const FIELDS = [
  ['Lever', s => s.lever === 'custom' ? `Other, ${s.ratio}:1` : { wil: 'Wilwood, 11:1', sikky: 'Sikky, 9:1', ex6: 'Example, 6:1' }[s.lever] || s.ratio + ':1'],
  ['Master cylinder', s => BORES.find(b => b[1] === s.bore)[0]],
  ['Rear brakes', s => { const r = rearOf(s); return s.rear === 'custom' ? `Custom, ${r.pistons.join(' + ')}mm on ${r.rotor}"` : r.name; }],
  ['Pad grip', s => String(s.mu)],
  ['Tire grip', s => s.grip + ' g'],
  ['Weight', s => s.W.toLocaleString('en-US') + ' lb'],
  ['Rear tire', s => `${s.tw}/${s.ta}R${s.dia}`],
  ['Front weight', s => s.fs + '%'],
  ['CG height', s => s.h + ' in'],
  ['Wheelbase', s => s.L + ' in'],
  ['Master stroke', s => s.stroke + ' in']
];
function compare() {
  const box = $('cmp'); $('add').textContent = C.length ? `Add to compare (${C.length})` : 'Add to compare';
  if (!C.length) { box.innerHTML = '<h2>Compare setups</h2><p class="note">Set up a handbrake and hit <b>Add to compare</b>. Then change the lever, master or brakes and add it again. You can save up to four.</p>'; return; }
  const q = C.map(c => solve(c.s)), low = Math.min(...q.map(x => Math.round(x.pull))), many = C.length > 1;
  const row = (name, f, cls) => `<tr${cls ? ` class="${cls}"` : ''}><th scope="row">${name}</th>${C.map((c, i) => `<td>${f(c.s, q[i], i)}</td>`).join('')}</tr>`;
  const vals = FIELDS.map(([n, f]) => [n, f, new Set(C.map(c => f(c.s))).size > 1]), diff = many ? vals.filter(v => v[2]) : vals.slice(0, 5), alike = many ? vals.filter(v => !v[2]) : [];
  box.innerHTML = `<h2>Compare setups</h2><div class="hb-scroll" tabindex="0" role="region" aria-label="Saved setups side by side"><table class="hb-cmp"><thead><tr><td></td>${C.map(c => `<th scope="col">Setup ${c.n}</th>`).join('')}</tr></thead><tbody>
   ${row('Pull to lock', (s, x) => { const lb = Math.round(x.pull); return `<b style="--c:${COL[grade(lb)]}">${lb} lb</b>${many && lb === low ? '<small>Lightest</small>' : many ? `<small>+${lb - low} lb</small>` : ''}`; }, 'big')}
   ${row('Line pressure', (s, x) => Math.round(x.psi / 5) * 5 + ' psi')}${row('Grip travel', (s, x) => x.stroke > s.stroke * .8 ? 'out of stroke' : x.handle.toFixed(1) + ' in')}
   ${diff.map(v => row(v[0], v[1])).join('')}
   <tr class="do"><td></td>${C.map((c, i) => `<td><button type="button" class="tg" data-load="${i}" aria-label="Load setup ${c.n}">Load</button><button type="button" class="tg" data-drop="${i}" aria-label="Remove setup ${c.n}">Remove</button></td>`).join('')}</tr></tbody></table></div>
   ${C.length > 2 ? '<p class="note hb-swipe">Swipe the table sideways to see the rest.</p>' : ''}
   ${alike.length ? `<p class="note"><b>Same on all:</b> ${alike.map(v => `${v[0].toLowerCase().replace('cg', 'CG')} ${v[1](C[0].s)}`).join(', ')}.</p>` : ''}
   ${many ? '' : '<p class="note">Now change something and hit Add to compare again.</p>'}
   <div class="acts"><button type="button" class="btn ghost" data-act="clear">Reset compare</button><span class="note">Saved in this browser tab only. Closing it clears the list.</span></div>`;
}
const say = (t, link) => { $('cmsg').innerHTML = t + (link ? ' <button type="button" data-act="see">See compare</button>' : ''); };
function add() {
  const hit = C.find(c => same(c.s, S)); if (hit) return say(`Already saved as Setup ${hit.n}. Change something first.`, C.length > 1);
  if (C.length >= MAX) return say('That\u2019s four saved. Remove one to add another.', true);
  const n = [...'ABCD'].find(x => !C.some(c => c.n === x)); C.push({ n, s: cp(S) }); C.sort((a, b) => a.n < b.n ? -1 : 1); store(); compare(); log.event('setup_added');
  say(C.length > 1 ? `Saved as Setup ${n}.` : `Saved as Setup ${n}. Now change something and add it again.`, C.length > 1);
}

// ---------- wiring ----------
const save = () => { try { sessionStorage.setItem('hia.handbrake', JSON.stringify(S)); } catch (e) {} };
const log = tracker('handbrake', () => ({ rear: S.rear, lever: S.lever, bore: S.bore }));
let pend = 0; function update() { save(); log.changed(); if (location.hash.includes('rear=')) history.replaceState(null, '', location.pathname + location.search); if (pend) return; pend = requestAnimationFrame(() => { pend = 0; results(); }); }
function setK(k, v) { if (k === 'bore' || LIM[k]) v = +v; S[k] = v; if (k === 'lever') S.ratio = LEVERS.find(l => l.id === v).ratio; form(); update(); $('cmsg').textContent = ''; }
form(); results();
{ const tb = document.querySelector('.topbar'), f = () => root.style.setProperty('--wf-top', (tb && getComputedStyle(tb).display !== 'none' ? tb.offsetHeight : 0) + 'px'); f(); addEventListener('resize', f); setTimeout(f, 800); }
root.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const D = b.dataset;
  if (b.id === 'add') add();
  else if (D.set) { const i = D.set.indexOf('='), inBars = b.closest('.hb-bars'); setK(D.set.slice(0, i), D.set.slice(i + 1)); if (inBars && innerWidth <= 1100) root.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
  else if (D.load) { S = cp(C[+D.load].s); form(); update(); say(`Setup ${C[+D.load].n} loaded.`); root.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
  else if (D.drop) { C.splice(+D.drop, 1); store(); compare(); $('cmsg').textContent = ''; $('cmp').focus({ preventScroll: true }); }
  else if (D.act === 'clear') { C = []; store(); compare(); $('cmsg').textContent = ''; $('cmp').focus({ preventScroll: true }); }
  else if (D.act === 'see') $('cmp').scrollIntoView({ block: 'start', behavior: 'smooth' });
  else if (D.act === 'reset') { S = cp(START); form(); update(); $('cmsg').textContent = ''; }
  else if (D.act === 'share') { log.event('share'); const q = new URLSearchParams(); for (const k in S) if (S[k] != null && (k === 'rear' || k === 'grip' || String(S[k]) !== String(START[k]))) q.set(k, S[k]); const u = location.origin + location.pathname + '#' + q, m = $('shmsg'); (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(() => { m.textContent = 'Link copied.'; }, () => { m.textContent = u; }); }
});
root.addEventListener('toggle', e => { if (e.target.id === 'more') ui.more = e.target.open; }, true);
root.addEventListener('change', e => {
  const t = e.target, k = t.dataset.n; if (k) { const v = parseFloat(t.value.replace(',', '.')); if (isFinite(v)) S[k] = clamp(v, ...LIM[k]); t.value = S[k] ?? rearOf(S)[k]; for (const c of root.querySelectorAll(`[data-set^="${k}="]`)) c.setAttribute('aria-pressed', +c.dataset.set.split('=')[1] === S[k]); update(); }
  else if (t.id === 'pistons') { S.pistons = clean({ pistons: t.value }).pistons || S.pistons; t.value = rearOf(S).pistons.join(', '); update(); }
  else if (t.id === 'lever' || t.id === 'bore' || t.id === 'rear') setK(t.id, t.value);
});
window.HIAHandbrake = { ui, get S() { return S; }, get Q() { return Q; } };
