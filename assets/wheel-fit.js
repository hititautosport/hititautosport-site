/* Hit It Autosport — Wheel it Fit? Page and 3D view. The numbers all come from wheel-fit-math.js. */
import * as THREE from './vendor/three/three.module.min.js';
import { OrbitControls } from './vendor/three/OrbitControls.js';
import { RoomEnvironment } from './vendor/three/RoomEnvironment.js';
import { IN, TYPES, KING, LBJ, TOPY, dims, tireProfile, fit, offsetWindow, camberToTuck } from './wheel-fit-math.js';
import { FACTORY, REPLICA } from './wheel-fit-data.js';
import { tracker } from './calc-track.js?v=20261223a';

const root = document.getElementById('wheel-fit');
const START = { c: { dia: 17, wid: 8, et: 30, sp: 0, tw: 245, ta: 45, cam: 0 }, n: { dia: 18, wid: 9.5, et: 20, sp: 0, tw: 275, ta: 35, cam: 0 }, type: 'mcp', by: 'plate', unit: 'mm', m: { inner: null, outer: null, top: null, arch: null } };
const KEYS = ['dia', 'wid', 'et', 'sp', 'tw', 'ta', 'cam'], LIM = { dia: [13, 24, 1], wid: [4, 14, .5], et: [-80, 100, 1], sp: [0, 75, 1], cam: [-10, 5, .25] };
const cp = o => JSON.parse(JSON.stringify(o)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const TW = [], TA = []; for (let i = 145; i <= 355; i += 10) TW.push(i); for (let i = 20; i <= 80; i += 5) TA.push(i);
let S = cp(START);
const ui = { show: 'both', cut: true, body: true, look: 'real', view: 'front', steer: 0, bump: 0, open: false };

// ---------- saved setup and share links ----------
function clean(o) {
  const out = cp(START); if (!o) return out;
  for (const w of ['c', 'n']) for (const k of KEYS) { const v = +((o[w] || {})[k]); if (!isFinite(v)) continue; out[w][k] = k === 'tw' ? (TW.includes(v) ? v : out[w][k]) : k === 'ta' ? (TA.includes(v) ? v : out[w][k]) : clamp(v, LIM[k][0], LIM[k][1]); }
  if (TYPES[o.type]) out.type = o.type; if (o.unit === 'in') out.unit = 'in'; if (o.by === 'bolt') out.by = 'bolt';
  for (const k in out.m) { const v = (o.m || {})[k]; if (v != null && v !== '' && isFinite(+v)) out.m[k] = clamp(+v, -100, 400); }
  return out;
}
const toHash = () => '#c=' + KEYS.map(k => S.c[k]).join('_') + '&n=' + KEYS.map(k => S.n[k]).join('_') + '&s=' + S.type + (S.by === 'bolt' ? '&b=bolt' : '') + (S.unit === 'in' ? '&u=in' : '') + (Object.values(S.m).some(v => v != null) ? '&m=' + ['inner', 'outer', 'top', 'arch'].map(k => S.m[k] == null ? '' : +S.m[k].toFixed(1)).join('_') : '');
function fromHash() {
  const q = new URLSearchParams(location.hash.slice(1)); if (!q.get('c') || !q.get('n')) return null;
  const w = s => Object.fromEntries(s.split('_').map((v, i) => [KEYS[i], v])), m = (q.get('m') || '').split('_');
  return clean({ c: w(q.get('c')), n: w(q.get('n')), type: q.get('s'), by: q.get('b'), unit: q.get('u'), m: { inner: m[0], outer: m[1], top: m[2], arch: m[3] } });
}
try { S = fromHash() || clean(JSON.parse(localStorage.getItem('hia.wheelfit') || 'null')); } catch (e) { S = fromHash() || cp(START); }
ui.open = Object.values(S.m).some(v => v != null);
const save = () => { try { localStorage.setItem('hia.wheelfit', JSON.stringify(S)); } catch (e) {} };

// ---------- numbers as text ----------
const sg = v => v < 0 ? '\u2212' : '';
const len = v => { const a = Math.abs(v); return sg(Math.round(v * 10) / 10 || 0) + (S.unit === 'in' ? (a / IN).toFixed(2) + ' in' : (a < 9.95 ? +a.toFixed(1) : Math.round(a)) + ' mm'); };
const abs = v => len(Math.abs(v)), same = v => Math.abs(v) < .5;
const tireTxt = s => `${s.tw}/${s.ta}R${s.dia}`, whlTxt = s => `${s.dia}x${s.wid} ${s.et < 0 ? '\u2212' : '+'}${Math.abs(s.et)}`;
const COL = { good: 'var(--good)', warn: 'var(--warn)', bad: 'var(--bad)', info: 'var(--old)' };
const gradeIn = g => g < 0 ? 'bad' : g < 5 ? 'warn' : 'good', gradeOut = g => g < 0 ? 'bad' : g < 5 ? 'warn' : 'good';

// ---------- markup ----------
const opts = (l, v, f = x => x) => l.map(x => `<option value="${x}"${x === v ? ' selected' : ''}>${f(x)}</option>`).join('');
const stp = (id, k, label, v) => `<div><label for="${id}${k}">${label}</label><div class="stp"><button type="button" data-st="${id}.${k}.-1" aria-label="Less: ${label}">\u2212</button><input type="text" inputmode="decimal" id="${id}${k}" data-in="${id}.${k}" value="${v}" autocomplete="off"><button type="button" data-st="${id}.${k}.1" aria-label="More: ${label}">+</button></div></div>`;
function wheelCard(id, title, color) {
  const s = S[id], pick = (l, t) => `<optgroup label="${t}">${l.map(([r, i, src]) => `<option value="${src}${i}">${r[0]}${r[7] ? ' (' + r[7] + ')' : ''} \u00b7 ${r[1]}x${r[2]} +${r[3]}${r[6] ? '' : ' *'}</option>`).join('')}</optgroup>`;
  const F = FACTORY.map((r, i) => [r, i, 'f']), R = REPLICA.map((r, i) => [r, i, 'r']);
  return `<section class="card" style="--top:var(--${color})" aria-label="${title}"><h2>${title}</h2><div class="f">
  <div class="full"><label for="${id}pick">79\u201304 Mustang wheels (or enter any size below)</label><select id="${id}pick" data-pick="${id}"><option value="">Any car: use the sizes below</option>${id === 'c' ? pick(F, 'Factory') + pick(R, 'Replica') : pick(R, 'Replica') + pick(F, 'Factory')}</select></div>
  ${stp(id, 'dia', 'Diameter (in)', s.dia)}${stp(id, 'wid', 'Width (in)', s.wid)}${stp(id, 'et', 'Offset (mm)', s.et)}${stp(id, 'sp', 'Spacer (mm)', s.sp)}${TYPES[S.type].steer ? stp(id, 'cam', 'Camber (degrees)', s.cam) : ''}
  <div class="full"><span class="lb">Tire</span><div class="tire"><select data-sel="${id}.tw" aria-label="Tire width">${opts(TW, s.tw)}</select>/<select data-sel="${id}.ta" aria-label="Tire aspect ratio">${opts(TA, s.ta)}</select><span id="${id}R">R${s.dia}</span></div></div>
  <p class="note full" id="${id}note"></p></div></section>`;
}
const mv = k => S.m[k] == null ? '' : S.unit === 'in' ? +(S.m[k] / IN).toFixed(2) : +S.m[k].toFixed(1);
const mrow = (k, label) => `<div><label for="m${k}">${label}</label><input type="text" inputmode="decimal" id="m${k}" data-m="${k}" value="${mv(k)}" placeholder="${S.unit}" autocomplete="off"></div>`;
function measCard() {
  const T = TYPES[S.type];
  return `<section class="card" style="--top:var(--steel-line)"><details id="mdet"${ui.open ? ' open' : ''}><summary>Measure your car</summary><p class="note">Optional. Measure with the current wheels on and the car on the ground, and you get the real gap that's left.</p><div class="f">
  ${mrow('inner', 'Wheel or tire to ' + T.part)}${mrow('outer', 'Inside the fender lip')}${T.top ? mrow('top', T.top.from) : ''}${mrow('arch', 'Top of tire to fender lip')}
  <p class="note full"><b>${T.part[0].toUpperCase() + T.part.slice(1)}:</b> ${T.gapHelp}</p>
  <p class="note full"><b>Fender:</b> hold a straightedge straight down from the lip and measure in to the top half of the tire or wheel, whichever sticks out more. If it already pokes out, tap \u00b1 after typing the number.</p>
  <div class="full wf-tools"><button type="button" class="tg" data-act="neg">\u00b1 Poke out</button><button type="button" class="tg" data-act="clr">Clear measurements</button></div></div></details></section>`;
}
function shell() {
  root.className = 'wf'; root.innerHTML = `
  <div class="view"><div class="wf-pic"><div class="wf-hud" id="wfh" aria-live="polite"></div><div class="wf-stage" id="wfs"><div class="wf-key"><span style="--c:#58a6e6">Current</span><span style="--c:#f47a33">New</span></div></div></div>
   <div class="wf-tools">
    <div class="seg" role="group" aria-label="View">${[['front', 'Front'], ['gap', 'Gap'], ['iso', '3D'], ['out', 'Outside'], ['top', 'Top']].map(v => `<button type="button" data-view="${v[0]}">${v[1]}</button>`).join('')}</div>
    <div class="seg" role="group" aria-label="Wheels shown">${[['old', 'Current'], ['both', 'Both'], ['new', 'New']].map(v => `<button type="button" data-show="${v[0]}">${v[1]}</button>`).join('')}</div>
    <button type="button" class="tg" data-tg="cut">Cutaway</button><button type="button" class="tg" data-tg="body">Fender</button><button type="button" class="tg" data-tg="look">Part colors</button></div>
   <div class="wf-sl"><label id="stl"><span>Steering <output id="sto"></output></span><input type="range" id="st" min="-35" max="35" step="1" value="0"></label><label><span>Bump travel <output id="buo"></output></span><input type="range" id="bu" min="0" max="100" step="1" value="0"></label><p id="posetxt"></p></div></div>
  <div class="side"><section class="card" style="--top:var(--steel-line)"><div class="f"><div><label for="typ">Suspension</label><select id="typ">${Object.keys(TYPES).map(k => `<option value="${k}"${k === S.type ? ' selected' : ''}>${TYPES[k].name}</option>`).join('')}</select></div><div><label for="unit">Show gaps in</label><select id="unit"><option value="mm">mm</option><option value="in"${S.unit === 'in' ? ' selected' : ''}>inches</option></select></div><div class="full" id="byrow"><label for="by">Camber set with</label><select id="by"><option value="plate">Camber plates (strut leans with the wheel)</option><option value="bolt"${S.by === 'bolt' ? ' selected' : ''}>Camber bolts or slotted strut holes</option></select></div></div></section>
   <div id="cards" style="display:contents"></div></div>
  <div class="res" id="wfr"></div>`;
}
function cards() { document.getElementById('byrow').hidden = S.type !== 'mcp'; document.getElementById('cards').innerHTML = wheelCard('c', 'Current setup', 'old') + wheelCard('n', 'New setup', 'new') + measCard(); }

// ---------- results ----------
let F;
function results() {
  const { T, a, b, inner: I, outer: O, top: P, arch: H, measured: M } = F, need = 5, cap = s => s[0].toUpperCase() + s.slice(1);
  for (const id of ['c', 'n']) { const d = dims(S[id]), off = S[id].wid - d.meas, el = document.getElementById(id + 'note');
    el.textContent = `${(d.od / IN).toFixed(1)} in tall, ${(d.bs).toFixed(2)} in backspacing. ` + (off <= -1.5 ? 'That wheel is narrow for this tire; check the tire maker\u2019s range.' : off >= 1.5 ? 'That wheel is wide for this tire, so it will be stretched; check the tire maker\u2019s range.' : ''); }
  const inTxt = same(I.d) ? 'No change' : `${abs(I.d)} ${I.d < 0 ? 'closer' : 'more room'}`, outTxt = same(O.d) ? 'No change' : `${abs(O.d)} ${O.d < 0 ? 'outward' : 'inward'}`;
  const gi = M.inner ? gradeIn(I.now) : 'info', go = M.outer ? gradeOut(O.now) : 'info';
  document.getElementById('wfh').innerHTML = `<div style="--c:${M.inner ? COL[gi] : '#f47a33'}"><small>${cap(T.part)}${M.inner ? (I.now < 0 ? ': hits by' : ': gap left') : ''}</small><b>${M.inner ? abs(I.now) : inTxt}</b></div><div style="--c:${M.outer ? COL[go] : '#f47a33'}"><small>Fender${M.outer ? (O.now < 0 ? ': pokes out' : ': tucked in') : ''}</small><b>${M.outer ? abs(O.now) : outTxt}</b></div>`;

  let head, c = 'info', text = [];
  const topBad = P && M.top && P.now < 3;
  if (M.inner && I.now < 0) { c = 'bad'; head = `Hits the ${T.part} by ${abs(I.now)}`; }
  else if (topBad) { c = P.now < 0 ? 'bad' : 'warn'; head = P.now < 0 ? `Hits the ${P && T.top.part}` : `Very close to the ${T.top.part}`; }
  else if (M.inner && I.now < need) { c = 'warn'; head = `Very tight at the ${T.part}: ${abs(I.now)} left`; }
  else if (M.outer && O.now < 0) { c = 'warn'; head = `Clears inside, pokes past the fender ${abs(O.now)}`; if (!M.inner) head = `Pokes past the fender ${abs(O.now)}`; }
  else if (M.inner && M.outer) { c = 'good'; head = 'It fits by your measurements'; }
  else if (M.inner) { c = 'good'; head = `Clears the ${T.part} with ${abs(I.now)} to spare`; }
  else if (M.outer) { c = 'info'; head = `Fender is OK with ${abs(O.now)} to spare`; }
  else head = same(I.d) && same(O.d) ? 'Same fit as you have now' : `${inTxt === 'No change' ? 'Same inside' : inTxt + ' at the ' + T.part}, ${same(O.d) ? 'same outside' : outTxt}`;
  if (!M.inner) text.push(I.d < -.5 ? `To clear, you need at least <b>${abs(need - I.d)}</b> between your current wheel or tire and the ${T.part} today (${abs(I.d)} closer, plus ${abs(need)} to spare).` : `The inside gets no tighter than what you have now.`);
  else text.push(`The ${T.part} gap goes from ${len(I.old)} to ${len(I.now)}. The closest part is the ${I.hit.lip ? 'wheel lip' : 'tire'}.`);
  if (!M.outer && O.d < -.5) text.push(`The outside edge moves out ${abs(O.d)}, so it stays under the fender only if you have at least that much tucked in now.`);
  if (M.inner && M.outer) { const w = offsetWindow(S.c, S.n, S.type, S.m, need, S.by); text.push(w.ok ? `<b>Offsets that work for this ${S.n.dia}x${S.n.wid} and tire: ${w.minEt === w.maxEt ? 'only ' + w.minEt : w.minEt + ' to ' + w.maxEt}.</b> That keeps ${abs(need)} at the ${T.part} and stays inside the fender.` : `<b>No offset fits this width.</b> It's about ${abs(w.over)} too wide for the room you have.`); }
  const K = F.camber, camTxt = v => v ? (v < 0 ? '\u2212' : '+') + Math.abs(v) + '\u00b0' : '0\u00b0';
  if (K.dLean) text.push(`The camber change alone moves the top of the tire <b>${abs(K.out)} ${K.out > 0 ? 'in' : 'out'}</b> at the fender. ` + (F.type === 'mcp' ? K.bolts ? `With camber bolts it also ${K.dLean > 0 ? 'folds the wheel toward' : 'moves the wheel away from'} the strut.` : 'With camber plates the strut leans too, so the strut gap doesn\u2019t change from it.' : ''));
  if (T.steer && M.outer && O.now < 0) { const t = camberToTuck(S.c, S.n, S.m.outer); text.push(t != null ? `<b>About ${camTxt(t)} of camber would tuck it</b> at ride height.` : 'Camber alone won\u2019t tuck it, even at \u22126\u00b0.'); }
  const row = (n, x, m, g, y = v => v) => `<tr class="gap" style="--c:${m ? COL[g] : 'inherit'}"><th>${n}</th><td>${m ? len(x.old) : '\u2013'}</td><td>${m ? `<b>${len(x.now)}</b>` : '\u2013'}</td><td>${same(x.d) ? 'same' : (x.d > 0 ? '+' : '') + len(x.d)}</td></tr>`;
  const cmp = (n, x, y, z) => `<tr><th>${n}</th><td>${x}</td><td>${y}</td><td>${z}</td></tr>`, dif = (v, d, u) => Math.abs(v) < .5 / 10 ** d ? 'same' : (v > 0 ? '+' : '\u2212') + Math.abs(v).toFixed(d) + u;
  const inch = v => (v / IN).toFixed(1) + ' in', head3 = (l, x) => `<thead><tr><th>${l}</th><th>Current</th><th>New</th><th>${x}</th></tr></thead>`;
  document.getElementById('wfr').innerHTML = `<section class="verdict" style="--c:${COL[c]}"><h2>${head}</h2>${text.map(t => `<p>${t}</p>`).join('')}</section>
  <div class="rows"><section class="card"><h2>Room around the wheel</h2><table>${head3('Gap', 'Change')}<tbody>
   ${row(cap(T.part), I, M.inner, gi)}${row('Fender lip', O, M.outer, go)}${P ? row(cap(T.top.part), P, M.top, P.now < 0 ? 'bad' : P.now < 5 ? 'warn' : 'good') : ''}${row('Fender, above tire', H, M.arch, H.now < 20 ? 'warn' : 'good')}</tbody></table>
   <p class="note" style="margin-top:10px">${M.inner || M.outer ? 'Gaps are shown where you measured. ' : 'Changes are real for any car. Add your measurements to see the gap that\u2019s left. '}Minus means less room.</p></section>
  <section class="card"><h2>Size and driving</h2><table>${head3('', 'Change')}<tbody>
   ${cmp('Tire height', inch(a.od), inch(b.od), dif((b.od - a.od) / IN, 1, ' in'))}${cmp('Tire width, mounted', Math.round(a.sec) + ' mm', Math.round(b.sec) + ' mm', dif(b.sec - a.sec, 0, ' mm'))}${cmp('Sidewall', inch(a.sw), inch(b.sw), dif((b.sw - a.sw) / IN, 1, ' in'))}${cmp('Backspacing', a.bs.toFixed(2) + ' in', b.bs.toFixed(2) + ' in', dif(b.bs - a.bs, 2, ' in'))}${cmp('Turns per mile', Math.round(a.revs), Math.round(b.revs), dif((b.revs / a.revs - 1) * 100, 1, '%'))}${cmp('True speed at 60', '60.0', (60 * F.speed).toFixed(1), dif(60 * (F.speed - 1), 1, ' mph'))}
   ${T.steer ? cmp('Camber', camTxt(S.c.cam), camTxt(S.n.cam), K.dLean ? camTxt(-K.dLean) : 'same') : ''}${T.steer ? cmp('Scrub radius', '', '', dif(F.scrub, 0, ' mm')) + cmp('Swing at full lock', '', '', '\u2248 ' + dif(F.swingOut, 0, ' mm')) : ''}</tbody></table>
   ${T.steer ? '<p class="note" style="margin-top:10px">Swing is how much farther the outside corner of the tire reaches toward the fender and liner when you turn, using a typical steering axis.</p>' : ''}</section></div>
  <div class="acts"><button type="button" class="btn orange" data-act="share">Copy link to this setup</button><button type="button" class="btn ghost" data-act="reset">Start over</button><span class="note" id="shmsg" role="status"></span></div>
  <p class="note">Mounted tire width varies by brand, often 5 mm or more between tires marked the same size. The suspension drawing is generic. Camber uses a typical ball joint and strut height. Test fit one wheel, turn it lock to lock and jack the suspension up through its travel before you mount tires. * in the wheel list means the offset came from one source, so check it with the seller.</p>`;
  poseText();
}
function poseText() {
  const T = F.T, st = T.steer ? ui.steer : 0, p = F.pose(st, ui.bump), at = [];
  document.getElementById('sto').textContent = T.steer ? Math.abs(st) + '\u00b0' + (st ? (st > 0 ? ' front in' : ' front out') : '') : 'rear axle'; document.getElementById('st').disabled = !T.steer; document.getElementById('buo').textContent = len(ui.bump);
  const g = F.measured.outer && F.measured.arch ? '' : 'On the generic car: ';
  if (!st && !ui.bump) { document.getElementById('posetxt').textContent = 'Slide these to turn the new wheel or push it up into the fender.'; return p; }
  if (p.lipGap == null) at.push('tire stays below the fender lip'); else at.push(p.lipGap < 0 ? `tire hits the fender lip, ${abs(p.lipGap)} too far out` : `tire tucks inside the lip with ${abs(p.lipGap)}`);
  at.push(T.rides ? `${T.part} gap stays the same, since it turns with the wheel` : p.inner.gap < 0 ? `tire hits the ${T.part}` : `${abs(p.inner.gap)} at the ${T.part}`);
  const s = g + at.join('; ') + '.'; document.getElementById('posetxt').textContent = s[0].toUpperCase() + s.slice(1); return p;
}

// ---------- 3D (1 unit = 1 cm) ----------
let view3d = null;
function make3d(stage) {
  const R = new THREE.WebGLRenderer({ antialias: true, alpha: true }); stage.prepend(R.domElement);
  R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.1; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.localClippingEnabled = true;
  const scene = new THREE.Scene(); scene.environment = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), .04).texture;
  const cam = new THREE.PerspectiveCamera(26, 1, 5, 1500), ctl = new OrbitControls(cam, R.domElement); ctl.enableDamping = true; ctl.dampingFactor = .14; ctl.minDistance = 30; ctl.maxDistance = 420;
  const key = new THREE.DirectionalLight(0xffffff, 2.3); key.position.set(90, 130, 50); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -80, right: 80, top: 80, bottom: -80, near: 10, far: 360 }); key.shadow.bias = -.0005; key.shadow.normalBias = .06; scene.add(key);
  const rim = new THREE.DirectionalLight(0xf8a676, .8); rim.position.set(-60, 40, -90); scene.add(rim, new THREE.HemisphereLight(0xffffff, 0x33454f, .5));
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(400, 400), new THREE.ShadowMaterial({ opacity: .22 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const grid = new THREE.GridHelper(260, 26, 0x9fb0bb, 0x9fb0bb); grid.material.transparent = true; grid.material.opacity = .1; scene.add(grid);
  const plane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0), DS = THREE.DoubleSide;
  const M = o => new THREE.MeshPhysicalMaterial(o);
  const REAL = { tire: M({ color: 0x202326, roughness: .86, side: DS }), rim: M({ color: 0xd3d8dc, metalness: 1, roughness: .24, side: DS }), hub: M({ color: 0x8b9298, metalness: .85, roughness: .4 }), rotor: M({ color: 0x9aa0a5, metalness: .85, roughness: .36 }), cal: M({ color: 0xb5201b, metalness: .1, roughness: .35, clearcoat: .8 }), kn: M({ color: 0x565d63, metalness: .55, roughness: .6 }), arm: M({ color: 0x24282c, metalness: .3, roughness: .5, clearcoat: .4 }), strut: M({ color: 0x343b41, metalness: .55, roughness: .32, clearcoat: .5 }), spring: M({ color: 0x3f7fc0, metalness: .3, roughness: .35, clearcoat: .7 }), chrome: M({ color: 0xf0f2f4, metalness: 1, roughness: .1 }), rubber: M({ color: 0x17191b, roughness: .9 }), body: M({ color: 0x4d6373, metalness: .35, roughness: .35, clearcoat: 1, clearcoatRoughness: .1, side: DS }), frame: M({ color: 0x3f4d57, metalness: .4, roughness: .5 }) };
  const PC = { tire: 0x3a4046, rim: 0xb9c4cc, hub: 0x8e6bbf, rotor: 0xb07a4f, cal: 0xc0504d, kn: 0x2bb3a3, arm: 0xe8b23a, strut: 0x5b8fd0, spring: 0xd96aa7, chrome: 0xdfe3e6, rubber: 0x7a4fd0, body: 0x6f8797, frame: 0x7d8b96 }, PART = {};
  for (const k in PC) PART[k] = new THREE.MeshStandardMaterial({ color: PC[k], metalness: .08, roughness: .55, side: ['tire', 'rim', 'body'].includes(k) ? DS : THREE.FrontSide });
  const ghost = new THREE.MeshPhysicalMaterial({ color: 0x58a6e6, transparent: true, opacity: .2, roughness: .4, depthWrite: false, side: DS });
  const flat = (c, o = 1) => new THREE.MeshBasicMaterial({ color: c, transparent: o < 1, opacity: o, side: DS, depthWrite: o === 1 });
  const capT = flat(0xf47a33), capR = flat(0xffc9a3), capG = flat(0x58a6e6, .55), lineOld = new THREE.MeshBasicMaterial({ color: 0x6bb8ff }), lineNew = new THREE.MeshBasicMaterial({ color: 0xffd0ae });
  const hot = M({ color: 0xe03535, emissive: 0xc01818, emissiveIntensity: .7, roughness: .4 });
  const all = []; const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0);
  function mk(g, part, wheel) { const m = new THREE.Mesh(g, REAL[part]); m.userData = { part, wheel }; m.castShadow = true; m.receiveShadow = part !== 'tire'; all.push(m); return m; }
  const at = (m, x, y, z) => { m.position.set(x, y, z); return m; };
  function cyl(r, h, ax = 'y', seg = 36, r2) { const g = new THREE.CylinderGeometry(r, r2 ?? r, h, seg); if (ax === 'x') g.rotateZ(-Math.PI / 2); if (ax === 'z') g.rotateX(Math.PI / 2); return g; }
  const orient = (o, a, b, stretch) => { o.position.copy(a); const d = b.clone().sub(a), L = d.length(); o.quaternion.setFromUnitVectors(UP, d.divideScalar(L)); if (stretch) o.scale.y = L; return L; };
  const bar = (a, b, r, part, r2) => { const L = a.distanceTo(b), g = cyl(r2 ?? r, L, 'y', 28, r); g.translate(0, L / 2, 0); const m = mk(g, part); orient(m, a, b); return m; };
  const rod = (r, part) => { const g = cyl(r, 1, 'y', 20); g.translate(0, .5, 0); return mk(g, part); };
  const ball = (r, part) => mk(new THREE.SphereGeometry(r, 24, 16), part);
  const lathe = (pts, seg = 112) => { const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[1] / 10, p[0] / 10)), seg); g.rotateX(Math.PI / 2); return g; };
  function coil(L, r, w, n) { const p = [], N = n * 24; for (let i = 0; i <= N; i++) { const t = i / N, a = t * n * 2 * Math.PI; p.push(V(Math.cos(a) * r, t * L, Math.sin(a) * r)); } return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), N * 2, w, 8); }

  // one wheel and tire; the mounting face sits at z = 0
  function wheel(s, isNew) {
    const g = new THREE.Group(), d = dims(s), P = tireProfile(s), hb = s.wid * IN / 2, c = d.c, face = d.c + d.et;
    const inner = P.map(([z, r]) => { const k = (z - c) / d.hs; return [c + (z - c) * .93, r - (Math.abs(k) < .86 ? 11 : 5)]; }), tp = [...P, ...inner.slice().reverse(), P[0]];
    // tread grooves are cut into the outside line only
    const groove = []; for (const [z, r] of P) groove.push([z, r]); const tr = []; const tw = P.filter(p => p[1] > d.R - 5.5).map(p => p[0]), z0 = Math.min(...tw), z1 = Math.max(...tw);
    const iTop = groove.findIndex(p => p[1] > d.R - 5.5), side1 = groove.slice(0, iTop + 1), side2 = groove.slice(groove.length - iTop - 1);
    for (const f of [.2, .4, .6, .8]) { const z = z0 + (z1 - z0) * f, w = (z1 - z0) * .022, r = d.R - 5 * ((z - c) / (d.hs)) ** 2 * 1.1; tr.push([z - w, r], [z - w * .8, r - 7], [z + w * .8, r - 7], [z + w, r]); }
    const outerT = [...side1, ...tr, ...side2], tireP = [...outerT, ...inner.slice().reverse(), outerT[0]];
    const Rr = d.Rr, L = hb + 12, rp = [[c - L, Rr + 14], [c - L + 4, Rr + 17], [c - hb, Rr + 15], [c - hb + 2, Rr + 1], [c - hb + 24, Rr], [c - hb + 36, Rr - 14], [c + hb * .2, Rr - 16], [c + hb - 36, Rr - 8], [c + hb - 24, Rr], [c + hb - 2, Rr + 1], [c + hb, Rr + 15], [c + L - 4, Rr + 17], [c + L, Rr + 14], [c + L - 4, Rr - 4], [c + hb - 26, Rr - 9], [c + hb - 38, Rr - 18], [c + hb * .2, Rr - 25], [c - hb + 38, Rr - 23], [c - hb + 24, Rr - 9], [c - L + 5, Rr - 6], [c - L, Rr + 14]];
    const outline = pts => { const G = new THREE.Group(), w = isNew ? .05 : .13; for (const k of [1, -1]) { const c = new THREE.CurvePath(), v = pts.map(p => V(isNew ? .06 : .12, k * p[1] / 10, p[0] / 10)); for (let i = 1; i < v.length; i++) if (v[i].distanceTo(v[i - 1]) > .001) c.add(new THREE.LineCurve3(v[i - 1], v[i])); G.add(new THREE.Mesh(new THREE.TubeGeometry(c, 260, w, 5), isNew ? lineNew : lineOld)); } return G; };
    const capMesh = (pts, mat) => { const G = new THREE.Group(); for (const k of [1, -1]) { const sh = new THREE.Shape(pts.map(p => new THREE.Vector2(-p[0] / 10, k * p[1] / 10))), q = new THREE.ShapeGeometry(sh); q.rotateY(Math.PI / 2); const m = new THREE.Mesh(q, mat); m.position.x = isNew ? .05 : .08; G.add(m); } return G; };
    const caps = new THREE.Group(); caps.add(capMesh(tireP, isNew ? capT : capG), capMesh(rp, isNew ? capR : capG), outline(tireP), outline(rp)); g.userData.caps = caps; g.add(caps);
    if (!isNew) { for (const p of [tireP, rp]) { const m = new THREE.Mesh(lathe(p, 72), ghost); m.renderOrder = 2; g.add(m); (g.userData.haze ||= []).push(m); } return g; }
    g.add(mk(lathe(tireP), 'tire', 1), mk(lathe(rp), 'rim', 1));
    // center and twin five-spoke face, shaped by the real offset
    const zo = c + hb - 30, th = 24, r1 = Rr - 12, zf = Math.min(Math.max(face + 26, -1e3), zo + 30);
    g.add(at(mk(cyl(7.6, Math.max(1, (zf - face) / 10), 'z', 48), 'rim', 1), 0, 0, (zf + face) / 20), at(mk(cyl(3.2, .9, 'z', 32), 'rim', 1), 0, 0, zf / 10 + .3));
    const sh = new THREE.Shape([[-(face), 40], [-(face), 76], [-(lerp(face, zo, .55)), lerp(76, r1, .55)], [-(zo - th), r1], [-(zo + 4), r1], [-(lerp(zf, zo, .6) + 3), lerp(66, r1, .62)], [-zf, 60], [-zf, 40]].map(p => new THREE.Vector2(p[0] / 10, p[1] / 10)));
    for (let i = 0; i < 5; i++) for (const o of [-.17, .17]) { const q = new THREE.ExtrudeGeometry(sh, { depth: 1.7, bevelEnabled: true, bevelThickness: .25, bevelSize: .2, bevelSegments: 2 }); q.translate(0, 0, -.85); q.rotateY(Math.PI / 2); const m = mk(q, 'rim', 1); m.rotation.z = i / 5 * Math.PI * 2 + o + Math.PI / 5; g.add(m); }
    for (let i = 0; i < 5; i++) { const t = i / 5 * Math.PI * 2; g.add(at(mk(cyl(1, 2.2, 'z', 6), 'chrome', 1), Math.cos(t) * 5.7, Math.sin(t) * 5.7, zf / 10 + .4)); }
    return g;
  }
  const lerp = (a, b, t) => a + (b - a) * t;
  let G = null, dyn = [], axis, tags = {}, dirty = true, hotSet = [];
  for (const k of ['in', 'out']) { const t = document.createElement('div'); t.className = 'wf-tag'; t.hidden = true; stage.append(t); tags[k] = t; }
  const dimMat = new THREE.MeshBasicMaterial({ color: 0xffffff, depthTest: false }), dl = {};
  for (const k of ['in', 'out', 'plumb']) { const g = cyl(k === 'plumb' ? .09 : .42, 1, 'y', 10); g.translate(0, .5, 0); dl[k] = new THREE.Mesh(g, dimMat.clone()); dl[k].renderOrder = 20; scene.add(dl[k]); }
  dl.plumb.material.transparent = true; dl.plumb.material.opacity = .55;

  function build() {
    if (G) { scene.remove(G.root); G.root.traverse(o => o.geometry && o.geometry.dispose()); } all.length = 0; dyn = []; hotSet = [];
    const { a, b, T, bar: Bm, shift } = F, rootG = new THREE.Group(), up = new THREE.Group(), st = new THREE.Group(), ob = new THREE.Group(), su = new THREE.Group(), tm = new THREE.Group(), body = new THREE.Group(), fender = new THREE.Group();
    for (const g of [st, ob, su, tm]) g.matrixAutoUpdate = false; up.add(st, ob, su); rootG.add(tm); rootG.add(up, body, fender); scene.add(rootG); G = { root: rootG, up, st, ob, su, tm, body, fender };
    G.old = wheel(S.c, false); G.nw = wheel(S.n, true); ob.add(G.old); st.add(G.nw); G.haze = G.old.userData.haze;
    const typ = F.type, Rmin = Math.min(a.Rr, b.Rr), rot = clamp((Rmin - 42) / 10, 11, 17.5), pk = p => V(p[0] / 10, p[1] / 10, (p[2] + shift) / 10), A = pk(Bm.a), B = pk(Bm.b), r = Bm.r / 10;
    // hub, rotor, caliper
    st.add(at(mk(cyl(7, 1.2, 'z', 48), 'hub'), 0, 0, -.6), at(mk(cyl(rot, 1.1, 'z', 72), 'rotor'), 0, 0, -4.6), at(mk(cyl(rot, 1.1, 'z', 72), 'rotor'), 0, 0, -6.4), at(mk(cyl(rot * .55, 4.4, 'z', 48), 'hub'), 0, 0, -3), at(mk(cyl(rot * .97, .8, 'z', 48), 'rubber'), 0, 0, -5.5));
    { const s = new THREE.Shape(); s.absarc(0, 0, rot + 1.6, -.42, .42, false); s.absarc(0, 0, rot - 5, .42, -.42, true); const q = new THREE.ExtrudeGeometry(s, { depth: 8.4, bevelEnabled: true, bevelThickness: .5, bevelSize: .5, bevelSegments: 3, curveSegments: 24 }); q.translate(0, 0, -9.9); const m = mk(q, 'cal'); m.rotation.z = Math.PI; st.add(m); }
    const lbj = V(0, -13.5, -8.8), innerZ = -46;
    const wish = (get, y, z, w, part = 'arm', R = 1.5) => { for (const x of [-w, w]) { const m = rod(R, part), piv = V(x, y, z); body.add(at(mk(cyl(2.2, 4.4, 'x', 28), 'rubber'), x, y, z)); rootG.add(m); dyn.push(() => orient(m, piv, get(), true)); } };
    const W = v => () => v.clone().applyMatrix4(st.matrix).add(up.position), WS = v => () => v.clone().applyMatrix4(su.matrix).add(up.position), TM = v => v.clone().applyMatrix4(tm.matrix);
    if (typ !== 'sol') {
      st.add(at(mk(cyl(5, 6, 'z', 40), 'kn'), 0, 0, -10.2), bar(V(0, -3, -10.5), lbj, 2.4, 'kn', 1.8), at(ball(2.3, 'chrome'), lbj.x, lbj.y, lbj.z));
      wish(W(lbj), -13, innerZ, 15);
      { const te = V(-12, -4, -11), m = rod(.9, 'chrome'), g = new THREE.Group(); g.add(bar(V(0, -2, -11), te, 1.6, 'kn', 1.2), at(ball(1.5, 'chrome'), te.x, te.y, te.z)); st.add(g); rootG.add(m); G.extra = [m, g]; dyn.push(() => orient(m, V(-12, -5, innerZ), W(te)(), true)); }
    }
    axis = [V(0, 0, KING / 10), UP.clone()];
    const spring = (lo, hi, rad, n, w) => { const L0 = 10, m = mk(coil(L0, rad, w, n), 'spring'); rootG.add(m); dyn.push(() => { const p = lo(), q = hi(); m.scale.y = 1; const L = orient(m, p, q); m.scale.y = L / L0; }); };
    if (typ === 'mcp') {
      const d = B.clone().sub(A).normalize(), py = (a.R + F.g.top) / 10, on = y => A.clone().addScaledVector(d, (y - A.y) / d.y), top = on(py + 25), pe = on(py + .4);
      const tube = bar(A.clone().addScaledVector(d, -1), on(Math.max(py + 6, A.y + 20)), r, 'strut'); su.add(tube); hotSet.push(tube);
      const clamp1 = bar(on(A.y - 2.5), on(A.y + 6.5), r + .5, 'kn'); su.add(clamp1); st.add(bar(V(0, 1.5, -10.5), on(A.y + 1), 3, 'kn', 2.3)); for (const y of [0, 4.5]) { const p = on(A.y + y); su.add(at(mk(cyl(.8, 8.5, 'x', 6), 'chrome'), p.x, p.y, p.z + 1.6)); }
      const dish = mk(cyl(7.6, .8, 'y', 56, 7), 'strut'); orient(dish, pe, top); su.add(dish);
      spring(() => WS(on(py + 1))(), () => TM(on(py + 23)), 6.2, 5, .75);
      const sh = rod(1.05, 'chrome'); rootG.add(sh); dyn.push(() => orient(sh, WS(on(py + 5))(), TM(top), true));
      const mt = mk(cyl(8, 1.6, 'y', 48), 'frame'); orient(mt, top, top.clone().add(d)); tm.add(mt); G.cap = at(mk(new THREE.BoxGeometry(24, 1, 20), 'frame'), top.x, top.y + 1.6, top.z); tm.add(G.cap);
      axis = [lbj.clone(), top.clone().sub(lbj).normalize()]; G.tie = { lbj, top };
    }
    if (typ === 'slat') {
      const by = (a.R + F.g.top) / 10 + 2, bj = V(0, by, Math.min(B.z + 7, -7)), pts = [V(0, 1, -10.5), V(0, 7, A.z * .55 - 5), A, B, V(0, Math.max(by - 1.5, B.y + 1), B.z + 1.6), bj];
      const curve = new THREE.CatmullRomCurve3([pts[0], pts[1], A, A.clone().lerp(B, .5), B, pts[4], bj], false, 'centripetal'), nk = mk(new THREE.TubeGeometry(curve, 70, r, 18), 'kn'); st.add(nk, at(ball(2, 'chrome'), bj.x, bj.y, bj.z)); hotSet.push(nk);
      wish(W(bj), by - 1, innerZ + 6, 11, 'arm', 1.25); axis = [lbj.clone(), bj.clone().sub(lbj).normalize()];
      const lo = V(0, -11.5, -30), hi = V(0, by + 16, -36), t = rod(2.4, 'strut'), s2 = rod(1, 'chrome'); rootG.add(t, s2); const L = () => lo.clone().add(V(0, up.position.y * .55, 0)); dyn.push(() => { const p = L(), q = hi; orient(t, p, p.clone().lerp(q, .55), true); orient(s2, p.clone().lerp(q, .5), q, true); }); spring(() => L().lerp(hi, .35), () => L().lerp(hi, .95), 4.6, 6, .6); body.add(at(mk(new THREE.BoxGeometry(20, 2, 16), 'frame'), hi.x, hi.y + 1, hi.z));
    }
    if (typ === 'slas') {
      const barrel = (a.Rr - 25) / 10, by = barrel - F.g.top / 10 - 2, bj = V(0, by, Math.max(-11.5, a.inLip / 10 + 4)); st.add(bar(V(0, 2, -10.5), bj, 2.4, 'kn', 1.7), at(ball(2, 'chrome'), bj.x, bj.y, bj.z)); wish(W(bj), by + 1, innerZ + 4, 13, 'arm', 1.25); axis = [lbj.clone(), bj.clone().sub(lbj).normalize()];
      const mid = A.clone().lerp(B, .62), t = bar(A, mid, r, 'strut'); body.add(t, bar(mid, B, 1.1, 'chrome'), at(mk(new THREE.BoxGeometry(18, 2, 14), 'frame'), B.x, B.y + 1, B.z)); hotSet.push(t); spring(() => A.clone().lerp(B, .32), () => A.clone().lerp(B, .97), 4.4, 7, .55);
      body.add(at(mk(cyl(3.2, 10, 'x', 32, 3.2), 'arm'), A.x, A.y - 1, A.z));
    }
    if (typ === 'sol') {
      up.add(at(mk(cyl(4, 34, 'z', 40), 'kn'), 0, 0, -25), at(mk(cyl(6.6, 1.6, 'z', 40), 'kn'), 0, 0, -8.6), at(mk(cyl(3.8, 3, 'z', 40, 6), 'kn'), 0, 0, -10.6)); const pump = mk(new THREE.SphereGeometry(13, 40, 28), 'kn'); pump.scale.set(1, 1, .8); up.add(at(pump, 0, 0, -48));
      const rl = mk(new THREE.BoxGeometry(68, r * 2, r * 2), 'frame'); body.add(at(rl, 0, A.y, A.z)); hotSet.push(rl); const zs = Math.min(A.z - 9, -26), p0 = V(-4, -3, zs), hi = V(-6, 42, zs - 5), t = rod(2.2, 'strut'), s2 = rod(.9, 'chrome'); rootG.add(t, s2); const L = () => p0.clone().add(up.position); dyn.push(() => { const p = L(); orient(t, p, p.clone().lerp(hi, .55), true); orient(s2, p.clone().lerp(hi, .5), hi, true); });
      const s0 = V(6, 4.2, zs); spring(() => s0.clone().add(up.position), () => V(6, 33, zs), 5, 5, .75);
    }
    { // fender: an arch with a rolled lip, the lip edge right where the math has it
      const R0 = F.lipR / 10, zf = F.zf / 10, a0 = .16, a1 = Math.PI - .16, s = new THREE.Shape(); s.absarc(0, 0, R0, a0, a1, false); s.lineTo(-R0 - 24, Math.sin(a0) * R0); s.lineTo(-R0 - 24, R0 + 12); s.quadraticCurveTo(0, R0 + 17, R0 + 24, R0 + 12); s.lineTo(R0 + 24, Math.sin(a0) * R0); s.closePath();
      const q = new THREE.ExtrudeGeometry(s, { depth: .25, bevelEnabled: false, curveSegments: 64 }); fender.add(at(mk(q, 'body'), 0, 0, zf - .25)); 
      const ring = new THREE.Shape(); ring.absarc(0, 0, R0 + .2, a0, a1, false); ring.absarc(0, 0, R0, a1, a0, true); const rg = new THREE.ExtrudeGeometry(ring, { depth: 1.6, bevelEnabled: false, curveSegments: 72 }); fender.add(at(mk(rg, 'body'), 0, 0, zf - 1.6));
    }
    ground.position.y = grid.position.y = -b.R / 10; look();
  }
  function look() {
    const cut = ui.cut; for (const m of all) { const base = (ui.look === 'part' ? PART : REAL)[m.userData.part]; m.material = base; }
    for (const L of [REAL, PART]) for (const k of ['tire']) L[k].clippingPlanes = cut ? [plane] : null;
    // rim material is shared by barrel and spokes: both get cut
    for (const L of [REAL, PART]) L.rim.clippingPlanes = cut ? [plane] : null; ghost.opacity = ui.show === 'old' ? .45 : .2; ghost.clippingPlanes = cut ? [plane] : null;
    REAL.body.transparent = PART.body.transparent = true; REAL.body.opacity = PART.body.opacity = ui.view === 'out' ? .55 : .8; REAL.body.clippingPlanes = PART.body.clippingPlanes = cut ? [bodyPlane] : null;
    for (const w of [G.old, G.nw]) w.userData.caps.visible = cut; G.old.visible = ui.show !== 'new'; G.nw.visible = ui.show !== 'old'; G.fender.visible = ui.body; for (const o of G.extra || []) o.visible = ui.view !== 'front' && ui.view !== 'gap'; for (const o of G.haze) o.visible = !cut || ui.show === 'old'; if (G.cap) G.cap.visible = ui.view !== 'top'; pose();
  }
  const bodyPlane = new THREE.Plane(new THREE.Vector3(-1, 0, 0), .02);
  function pose() {
    const st = F.T.steer ? ui.steer : 0, bu = ui.bump / 10; G.up.position.y = bu; let [p, u] = axis;
    const K = F.camber, X = (deg, y, z) => { const t = -deg * Math.PI / 180, m = new THREE.Matrix4().makeTranslation(0, y / 10, z / 10); return m.multiply(new THREE.Matrix4().makeRotationX(t)).multiply(new THREE.Matrix4().makeTranslation(0, -y / 10, -z / 10)); };
    const old = ui.show === 'old', dl = old ? 0 : K.dLean, B0 = X(K.lean0, 0, 0), W0 = B0.clone().multiply(X(dl, ...LBJ)), S0 = K.bolts ? B0.clone().multiply(X(old ? 0 : K.phi, TOPY, K.topZ)) : W0;
    if (G.tie && F.type === 'mcp') { p = G.tie.lbj.clone().applyMatrix4(W0); u = G.tie.top.clone().applyMatrix4(S0).sub(V(0, bu, 0)).sub(p).normalize(); }
    const r = new THREE.Matrix4().makeTranslation(p.x, p.y, p.z).multiply(new THREE.Matrix4().makeRotationAxis(u, st * Math.PI / 180)).multiply(new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z));
    for (const [g, m] of [[G.st, r.clone().multiply(W0)], [G.ob, r.clone().multiply(B0)], [G.su, r.clone().multiply(S0)], [G.tm, S0]]) { g.matrix.copy(m); g.matrixWorldNeedsUpdate = true; }
    G.root.updateMatrixWorld(true);
    plane.set(V(-1, 0, 0), 0).applyMatrix4(G.st.matrixWorld); plane.constant += .01;
    for (const f of dyn) f(); callouts(); dirty = true;
  }
  const HEX = { good: 0x49c484, warn: 0xf2b134, bad: 0xff5a5a, info: 0xffffff };
  function callouts() {
    const old = ui.show === 'old', moved = ui.steer && F.T.steer || ui.bump, p = F.T.rides || old ? null : F.pose(ui.steer, ui.bump).inner, h = old ? F.inner.hit0 : p || F.inner.hit, g = old ? F.inner.old : p ? p.gap : F.inner.now, M = F.measured;
    const w = (F.T.rides) ? v => v.applyMatrix4((F.camber.bolts ? G.ob : G.st).matrixWorld) : v => v, a = w(V(h.p[0] / 10, h.p[1] / 10, h.p[2] / 10)), q = V(h.q[0] / 10, h.q[1] / 10, h.q[2] / 10), dir = V(h.p[0] / 10, h.p[1] / 10, h.p[2] / 10).sub(q); const s = q.clone().add(dir.normalize().multiplyScalar(h.r / 10)), b = w(s);
    const c = M.inner ? gradeIn(g) : 'info'; dl.in.visible = g > .5; if (dl.in.visible) orient(dl.in, a, b, true); dl.in.material.color.set(HEX[c]); const mid = a.clone().lerp(b, .5); tags.in.userData = mid; tags.gapAt = mid;
    tags.in.textContent = g < 0 ? (M.inner ? 'Hits by ' + abs(g) : 'Overlaps the generic ' + F.T.part) : M.inner || old && M.inner ? len(g) : old || same(F.inner.d) || moved && p ? (old ? 'Current gap' : 'Gap') : abs(F.inner.d) + (F.inner.d < 0 ? ' closer' : ' more room'); tags.in.style.setProperty('--c', '#' + HEX[c].toString(16).padStart(6, '0'));
    for (const m of hotSet) m.material = g < 0 ? hot : (ui.look === 'part' ? PART : REAL)[m.userData.part];
    // fender: a plumb line down from the lip, like holding a straightedge
    const D = old ? F.outer.at0 : F.outer.at, od = old ? F.g.outer : F.outer.now, y = D.y / 10, z = D.z / 10, zf = F.zf / 10, co = M.outer ? gradeOut(od) : 'info', on = ui.body && !moved; dl.out.visible = on && Math.abs(od) > .5; dl.plumb.visible = on; tags.out.userData = on ? V(0, y, (z + zf) / 2) : null;
    if (on) { if (dl.out.visible) orient(dl.out, V(.1, y, z), V(.1, y, zf), true); orient(dl.plumb, V(.1, F.lipR / 10, zf), V(.1, y - 5, zf), true); } dl.out.material.color.set(HEX[co]); tags.out.textContent = M.outer ? (od < 0 ? abs(od) + ' poke' : abs(od) + ' tucked') : old || same(F.outer.d) ? 'Fender' : abs(F.outer.d) + (F.outer.d < 0 ? ' outward' : ' inward'); tags.out.style.setProperty('--c', '#' + HEX[co].toString(16).padStart(6, '0'));
  }
  const goal = { p: null, t: null };
  function goView(jump) {
    const g = tags.gapAt || V(0, 28, -18), asp = stage.clientWidth / stage.clientHeight, k = Math.max(1, 1.02 / asp), mid = (F.lipR / 10 + 12 - F.b.R / 10) / 2, H = {
      front: [V(182 * k, mid + 8, -6), V(0, mid, -12)], gap: [V(80 * k, g.y + 5, g.z - 5), V(0, g.y, g.z + 1)], iso: [V(124 * k, 62, -118 * k), V(0, 4, -12)], out: [V(74 * k, 28, 178 * k), V(0, mid - 1, -6)], top: [V(18, 200 * k, -10), V(0, 0, -12)] }[ui.view] || null;
    if (!H) return; goal.p = H[0]; goal.t = H[1]; if (jump || matchMedia('(prefers-reduced-motion: reduce)').matches) { cam.position.copy(goal.p); ctl.target.copy(goal.t); goal.p = null; } dirty = true;
  }
  ctl.addEventListener('change', () => { dirty = true; }); ctl.addEventListener('start', () => { goal.p = null; ui.view = ''; marks(); });
  function size() { const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return; R.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); if (ui.view) goView(true); dirty = true; }
  new ResizeObserver(size).observe(stage);
  function draw() {
    if (goal.p) { cam.position.lerp(goal.p, .16); ctl.target.lerp(goal.t, .16); if (cam.position.distanceTo(goal.p) < .3) goal.p = null; dirty = true; }
    ctl.update(); if (!dirty) return; dirty = false; R.render(scene, cam);
    const w = stage.clientWidth, h = stage.clientHeight, put = (t, dx, dy) => { const u = t.userData; if (ui.view !== 'gap' || !u || u.x == null) { t.hidden = true; return; } const q = u.clone().project(cam); t.hidden = q.z > 1 || Math.abs(q.x) > 1.05 || Math.abs(q.y) > 1.05; if (t.hidden) return; const x = clamp((q.x + 1) / 2 * w + dx, t.offsetWidth / 2 + 6, w - t.offsetWidth / 2 - 6), y = clamp((1 - q.y) / 2 * h + dy, 18, h - 40); t.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%)`; };
    put(tags.in, 0, 44); put(tags.out, -20, 34);
  }
  let vis = true; new IntersectionObserver(e => { vis = e[0].isIntersecting; }).observe(stage); (function loop() { requestAnimationFrame(loop); if (vis && !document.hidden) draw(); })();
  return { build, look, pose, goView, size };
}

// ---------- wiring ----------
function marks() { for (const [k, v] of [['view', ui.view], ['show', ui.show]]) for (const b of root.querySelectorAll(`[data-${k}]`)) b.setAttribute('aria-pressed', b.dataset[k] === v); for (const b of root.querySelectorAll('[data-tg]')) b.setAttribute('aria-pressed', b.dataset.tg === 'look' ? ui.look === 'part' : ui[b.dataset.tg]); }
const log = tracker('wheel_fit', () => ({ susp: S.type, size: S.n.dia + 'x' + S.n.wid, tire: tireTxt(S.n), meas: Object.values(S.m).some(v => v != null) ? 'yes' : 'no' }));
let pend = 0;
function update() { save(); log.changed(); if (location.hash) history.replaceState(null, '', location.pathname + location.search); if (pend) return; pend = requestAnimationFrame(() => { pend = 0; F = fit(S.c, S.n, S.type, S.m, S.by); results(); if (view3d) { view3d.build(); if (ui.view === 'gap') view3d.goView(); } }); }
const step = (id, k, d) => { const [lo, hi, st] = LIM[k]; setV(id, k, clamp(Math.round((S[id][k] + d * st) * 100) / 100, lo, hi)); };
function setV(id, k, v) { S[id][k] = v; const el = document.getElementById(id + k); if (el) el.value = v; if (k === 'dia') document.getElementById(id + 'R').textContent = 'R' + v; document.getElementById(id + 'pick').value = ''; update(); }
shell(); cards(); marks(); F = fit(S.c, S.n, S.type, S.m, S.by); results();
try { view3d = make3d(document.getElementById('wfs')); view3d.build(); view3d.size(); view3d.goView(true); } catch (e) { console.warn(e); view3d = null; const d = document.createElement('p'); d.className = 'wf-fail'; d.textContent = 'The 3D view needs WebGL, which this browser has turned off. The numbers below still work.'; document.getElementById('wfs').append(d); }
{ const tb = document.querySelector('.topbar'), f = () => root.style.setProperty('--wf-top', (tb && getComputedStyle(tb).display !== 'none' ? tb.offsetHeight : 0) + 'px'); f(); addEventListener('resize', f); setTimeout(f, 800); }

let hold = 0; const stop = () => { clearTimeout(hold); hold = 0; };
root.addEventListener('pointerdown', e => { const b = e.target.closest('[data-st]'); if (!b) return; const [id, k, d] = b.dataset.st.split('.'); stop(); let n = 0; const go = () => { step(id, k, +d); b.dataset.held = ++n; hold = setTimeout(go, n > 8 ? 60 : 130); }; hold = setTimeout(go, 420); b.dataset.held = 0; });
for (const ev of ['pointerup', 'pointercancel', 'pointerleave', 'scroll']) addEventListener(ev, stop, true);
root.addEventListener('contextmenu', e => { if (e.target.closest('[data-st]')) e.preventDefault(); });
root.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const D = b.dataset;
  if (D.st) { const [id, k, d] = D.st.split('.'); if (+D.held > 0) D.held = 0; else step(id, k, +d); }
  else if (D.view) { ui.view = D.view; ui.cut = D.view !== 'out' && D.view !== 'top'; marks(); view3d && (view3d.look(), view3d.goView()); }
  else if (D.show) { ui.show = D.show; marks(); view3d && view3d.look(); }
  else if (D.tg) { if (D.tg === 'look') ui.look = ui.look === 'part' ? 'real' : 'part'; else ui[D.tg] = !ui[D.tg]; marks(); view3d && view3d.look(); }
  else if (D.act === 'neg') { S.m.outer = -(S.m.outer || 0); document.getElementById('mouter').value = mv('outer'); update(); }
  else if (D.act === 'clr') { for (const k in S.m) S.m[k] = null; cards(); update(); }
  else if (D.act === 'reset') { S = cp(START); ui.steer = ui.bump = 0; ui.open = false; document.getElementById('st').value = document.getElementById('bu').value = 0; document.getElementById('typ').value = S.type; document.getElementById('by').value = S.by; document.getElementById('unit').value = S.unit; cards(); update(); }
  else if (D.act === 'share') { log.event('share'); const u = location.origin + location.pathname + toHash(), m = document.getElementById('shmsg'), ok = () => { m.textContent = 'Link copied.'; }; (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(ok, () => { m.textContent = u; }); }
});
root.addEventListener('toggle', e => { if (e.target.id === 'mdet') ui.open = e.target.open; }, true);
root.addEventListener('change', e => {
  const t = e.target, D = t.dataset;
  if (D.in) { const [id, k] = D.in.split('.'), v = parseFloat(String(t.value).replace(',', '.').replace('\u2212', '-')); setV(id, k, isFinite(v) ? clamp(v, LIM[k][0], LIM[k][1]) : S[id][k]); }
  else if (D.sel) { const [id, k] = D.sel.split('.'); S[id][k] = +t.value; update(); }
  else if (D.pick && t.value) { const r = (t.value[0] === 'f' ? FACTORY : REPLICA)[+t.value.slice(1)], s = S[D.pick], keep = t.value; Object.assign(s, { dia: r[1], wid: r[2], et: r[3], sp: 0 }); if (r[4]) { s.tw = r[4]; s.ta = r[5]; } cards(); document.getElementById(D.pick + 'pick').value = keep; update(); }
  else if (t.id === 'typ') { S.type = t.value; S.m.inner = S.m.top = null; if (!TYPES[S.type].steer) { ui.steer = 0; document.getElementById('st').value = 0; } cards(); update(); }
  else if (t.id === 'by') { S.by = t.value; update(); }
  else if (t.id === 'unit') { S.unit = t.value; cards(); update(); }
});
root.addEventListener('input', e => {
  const t = e.target;
  if (t.dataset.m) { const v = parseFloat(t.value.replace(',', '.').replace('\u2212', '-')); S.m[t.dataset.m] = isFinite(v) ? clamp(S.unit === 'in' ? v * IN : v, -100, 400) : null; update(); }
  else if (t.id === 'st' || t.id === 'bu') { ui[t.id === 'st' ? 'steer' : 'bump'] = +t.value; poseText(); view3d && view3d.pose(); }
});
window.HIAWheelFit = { ui, get S() { return S; }, get F() { return F; }, get v() { return view3d; } };
