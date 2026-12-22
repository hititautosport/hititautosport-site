/* Hit It Autosport — handbrake lockup calculator. Page and 3D view. The numbers all come from handbrake-math.js. */
import * as THREE from './vendor/three/three.module.min.js';
import { OrbitControls } from './vendor/three/OrbitControls.js';
import { RoomEnvironment } from './vendor/three/RoomEnvironment.js';
import { REARS, LEVERS, BORES, START, EASY, solve, bores, allRears, rearOf, grade } from './handbrake-math.js';

const root = document.getElementById('handbrake'), $ = id => document.getElementById(id), cp = o => JSON.parse(JSON.stringify(o)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const LIM = { ratio: [2, 20], stroke: [.3, 2], W: [1200, 7000], fs: [30, 75], h: [10, 40], L: [70, 160], grip: [.2, 1.8], mu: [.2, .7], cRatio: [2, 15], cGain: [4, 40], rotor: [8, 16], pad: [20, 90], tw: [145, 355], ta: [20, 80], dia: [13, 24] };
function clean(o) {
  const s = cp(START); if (!o) return s;
  if (o.mode === 'cable') s.mode = 'cable'; if (REARS.some(r => r.id === o.rear)) s.rear = o.rear; if (LEVERS.some(l => l.id === o.lever)) s.lever = o.lever;
  if (BORES.some(b => b[1] === +o.bore)) s.bore = +o.bore;
  for (const k in LIM) { const v = parseFloat(o[k]); if (isFinite(v)) s[k] = clamp(v, ...LIM[k]); }
  if (o.pistons) { const p = String(o.pistons).split(/[,;\s]+/).map(Number).filter(v => v >= 10 && v <= 80); if (p.length && p.length < 5) s.pistons = p; }
  return s;
}
let S; try { S = clean(location.hash.includes('rear=') ? Object.fromEntries(new URLSearchParams(location.hash.slice(1))) : JSON.parse(localStorage.getItem('hia.handbrake') || 'null')); } catch (e) { S = cp(START); }
const ui = { view: 'iso', look: 'real', wheel: true, pull: 0, more: false }; let Q, v3 = null, anim = 0;
const COL = { light: 'var(--old)', good: 'var(--good)', heavy: 'var(--warn)', bad: 'var(--bad)' }, HEXC = { light: 0x58a6e6, good: 0x49c484, heavy: 0xf2b134, bad: 0xff5a5a };
const lbTxt = q => S.mode === 'cable' ? `${Math.round(q.clo / 5) * 5} to ${Math.round(q.chi / 5) * 5} lb` : Math.round(q.pull) + ' lb';

const num = (k, label, step) => `<div><label for="${k}">${label}</label><input type="text" inputmode="decimal" id="${k}" data-n="${k}" value="${S[k] ?? ''}" autocomplete="off"></div>`;
const sel = (l, v) => l.map(([k, t]) => `<option value="${k}"${String(k) === String(v) ? ' selected' : ''}>${t}</option>`).join('');
const chips = (k, l) => `<div class="chips full">${l.map(([v, t]) => `<button type="button" class="tg" data-set="${k}=${v}" aria-pressed="${S[k] === v}">${t}</button>`).join('')}</div>`;
root.className = 'wf hb';
root.innerHTML = `<div class="view"><div class="wf-pic"><div class="wf-hud" id="hud" aria-live="polite"></div><div class="wf-stage" id="stage"></div></div>
 <div class="wf-sl"><label><span>Pull <output id="pout"></output></span><span class="hb-track"><input type="range" id="pull" min="0" max="100" step="1" value="0"><i id="mark"></i></span></label><button type="button" class="btn orange" id="yank">Yank it</button><p id="ptxt"></p></div>
 <div class="wf-tools"><div class="seg" role="group" aria-label="View">${[['iso', '3D'], ['cal', 'Caliper'], ['lev', 'Lever']].map(v => `<button type="button" data-view="${v[0]}">${v[1]}</button>`).join('')}</div><button type="button" class="tg" data-tg="wheel">Wheel</button><button type="button" class="tg" data-tg="look">Part colors</button></div></div>
 <div class="side" id="form"></div><div class="res" id="res"></div>`;
function form() {
  const r = rearOf(S), cab = S.mode === 'cable';
  $('form').innerHTML = `<section class="card"><h2>Handbrake</h2><div class="f"><div class="full"><div class="seg" role="group" aria-label="Handbrake type"><button type="button" data-set="mode=hyd" aria-pressed="${!cab}" style="flex:1">Hydraulic</button><button type="button" data-set="mode=cable" aria-pressed="${cab}" style="flex:1">Cable</button></div></div>
   ${cab ? num('cRatio', 'Lever ratio') + num('cGain', 'Caliper leverage') + `<p class="note full">Nobody publishes the leverage inside these calipers. These are typical values, so cable results show as a range.</p>`
    : `<div class="full"><label for="lever">Lever</label><select id="lever">${sel(LEVERS.map(l => [l.id, l.name]), S.lever)}</select></div>${S.lever === 'custom' ? num('ratio', 'Lever ratio') : ''}<div${S.lever === 'custom' ? '' : ' class="full"'}><label for="bore">Master cylinder bore</label><select id="bore">${sel(BORES.map(b => [b[1], b[0]]), S.bore)}</select></div>${S.lever === 'custom' ? '<p class="note full">Ratio: measure from the pivot to the middle of your grip, then from the pivot to the pushrod. Divide the first by the second.</p>' : ''}`}</div></section>
  <section class="card"><h2>Rear brakes</h2><div class="f"><div class="full"><label for="rear">Caliper the handbrake works</label><select id="rear">${sel(REARS.map(x => [x.id, x.name]), S.rear)}</select></div>
   ${r.id === 'custom' ? `<div class="full"><label for="pistons">Piston sizes, one side (mm, commas between)</label><input type="text" id="pistons" value="${r.pistons.join(', ')}" autocomplete="off"></div><div><label for="rotor">Rotor (in)</label><input type="text" inputmode="decimal" id="rotor" data-n="rotor" value="${r.rotor}"></div><div><label for="pad">Pad height (mm)</label><input type="text" inputmode="decimal" id="pad" data-n="pad" value="${r.pad}"></div>` : ''}
   <p class="note full">${r.check ? `<span class="flag">Check first: ${r.check}.</span> ` : ''}${r.note}</p>
   ${num('mu', 'Pad grip')}${chips('mu', [[.38, 'Street'], [.4, 'Sport'], [.48, 'Track']])}</div></section>
  <section class="card" style="--top:var(--steel-line)"><details id="more"${ui.more ? ' open' : ''}><summary>Car and tires</summary><div class="f">${num('W', 'Weight with driver (lb)')}${num('fs', 'Front weight (%)')}
   <div class="full"><span class="lb">Rear tire</span><div class="tire" style="grid-template-columns:1fr auto 1fr auto 1fr"><input type="text" inputmode="numeric" data-n="tw" value="${S.tw}" aria-label="Tire width">/<input type="text" inputmode="numeric" data-n="ta" value="${S.ta}" aria-label="Aspect ratio">R<input type="text" inputmode="numeric" data-n="dia" value="${S.dia}" aria-label="Wheel diameter"></div></div>
   ${num('grip', 'Tire grip (g)')}${chips('grip', [[.6, 'Wet'], [1, 'Street'], [1.2, '200tw']])}${num('h', 'CG height (in)')}${num('L', 'Wheelbase (in)')}${cab ? '' : num('stroke', 'Master stroke (in)')}</div></details></section>`;
}
function results() {
  Q = solve(S); const cab = S.mode === 'cable', no = cab && !Q.cableOk, g = grade(Math.round(Q.lb)), r = Q.r;
  $('hud').innerHTML = `<div style="--c:${no ? COL.bad : COL[g]}"><small>Pull to lock the rears</small><b>${no ? 'No cable lever' : lbTxt(Q)}</b></div><div style="--c:#f47a33"><small>${cab ? 'Clamp per caliper' : 'Line pressure'}</small><b>${cab ? Math.round(Q.clamp / 10) * 10 + ' lb' : Math.round(Q.psi / 5) * 5 + ' psi'}</b></div>`;
  const head = no ? 'This caliper has no cable lever' : { light: 'Locks easy, maybe too easy', good: 'Good one-hand pull', heavy: 'Heavy pull', bad: 'Too much for one hand' }[g];
  const t = [];
  if (no) t.push(r.lock === 'epb' ? 'Its parking brake is an electric motor. A drift handbrake on this one has to be hydraulic.' : 'Its parking brake is a small drum inside the rotor. That holds a parked car, but don\u2019t count on it to lock the rears while rolling. Go hydraulic.');
  else {
    t.push(`It takes <b>${lbTxt(Q)}</b> at the grip to lock both rears${cab ? ', depending on the lever, cables and caliper' : ` with a ${BORES.find(b => b[1] === S.bore)[0]} master`}. A comfortable one-hand pull is about ${EASY[0]} to ${EASY[1]} lb.`);
    if (!cab) { const best = bores(S).filter(b => b.fits && grade(Math.round(b.pull)) === 'good'), has = best.some(b => b.b === S.bore);
      if (!has && best.length) t.push(`<b>Try a ${best.map(b => b.n).join(' or ')} master.</b> ${g === 'light' ? 'The lever will feel firmer and move less.' : 'It takes less pull, and the lever moves more.'}`);
      else if (!has) t.push(g === 'light' ? 'Every common bore is light here. A lower-ratio lever would give you more feel.' : 'No common bore gets this into the easy range. Bigger rear brakes, grippier pads or a longer lever would.');
      if (Q.stroke > S.stroke * .8) t.push(`<b>It may run out of stroke.</b> It needs about ${Q.stroke.toFixed(2)}" of the master\u2019s ${S.stroke}".`);
      if (Q.psi > 1200) t.push('Line pressure is high. Check the limit on your caliper, lines and master.'); }
    if (g === 'heavy' || g === 'bad') { const b = solve(S, REARS.find(x => x.id === 's550r')); if (r.id !== 's550r' && b.lb < Q.lb * .85) t.push(`The same handbrake on a 13" S550 rear would take about ${Math.round(b.lb)} lb.`); }
  }
  const L = allRears(S).sort((a, b) => a.lb - b.lb), mx = Math.max(...L.map(x => x.lb)), B = bores(S);
  $('res').innerHTML = `<section class="verdict" style="--c:${no ? COL.bad : COL[g]}"><h2>${head}</h2>${t.map(x => `<p>${x}</p>`).join('')}</section>
  <div class="rows"><section class="card"><h2>Every rear brake, same handbrake</h2><ul class="hb-bars">${L.map(x => `<li><button type="button" data-set="rear=${x.r.id}" aria-pressed="${x.r.id === S.rear}"><span>${x.r.name.replace(' (unconfirmed)', '')}</span><b>${x.ok ? (cab ? '~' : '') + Math.round(x.lb) + ' lb' : 'no cable'}</b><s><u style="width:${x.ok ? x.lb / mx * 100 : 0}%;--c:${COL[grade(Math.round(x.lb))]}"></u></s></button></li>`).join('')}</ul><p class="note" style="margin-top:10px">Shorter bar, lighter pull. Tap one to load it.</p></section>
  <div style="display:grid;gap:16px;align-content:start">${cab ? '' : `<section class="card"><h2>Pick a master cylinder</h2><table><thead><tr><th>Bore</th><th>Pull to lock</th><th>Grip travel</th></tr></thead><tbody>${B.map(b => `<tr class="gap"${b.b === S.bore ? ' aria-current="true"' : ''} style="--c:${COL[grade(Math.round(b.pull))]}"><th>${b.n}</th><td><b>${Math.round(b.pull)} lb</b></td><td>${b.fits ? b.handle.toFixed(1) + ' in' : 'out of stroke'}</td></tr>`).join('')}</tbody></table><p class="note" style="margin-top:10px">Smaller bore: less pull, more travel. Travel is an estimate, and air or soft hoses add to it.</p></section>`}
  <section class="card"><h2>What it takes</h2><table><tbody>${[['Force to skid the rears', Math.round(Q.F / 10) * 10 + ' lb'], ['Weight on the rears as they lock', Math.round(Q.N / 10) * 10 + ' lb'], ['Clamp on each rotor', Math.round(Q.clamp / 10) * 10 + ' lb'], ['Piston area, one side', Q.A.toFixed(2) + ' in\u00b2'], cab ? ['Pull on each cable', '\u2248 ' + Math.round(Q.cable / 5) * 5 + ' lb'] : ['Master stroke used', '\u2248 ' + Q.stroke.toFixed(2) + ' in']].map(x => `<tr><th>${x[0]}</th><td>${x[1]}</td></tr>`).join('')}</tbody></table></section></div></div>
  <div class="acts"><button type="button" class="btn orange" data-act="share">Copy link to this setup</button><button type="button" class="btn ghost" data-act="reset">Start over</button><span class="note" id="shmsg" role="status"></span></div>
  <p class="note">Worked out in a straight line with the clutch in. Already sliding, or with a cold tire, it takes less. With the clutch out you\u2019re fighting the engine, and it takes more. Bigger rear brakes also move your foot brake bias to the rear, so run the <a href="brake-calculator.html">Brake Combo Calculator</a> too. A hydraulic handbrake isn\u2019t a parking brake, because pressure bleeds off. Keep a mechanical one to park. Looking for brackets? See our <a href="hard-parts.html?cat=axle-brake">axle and brake parts</a>.</p>`;
  const max = Math.max(60, Math.ceil(Q.lb * 1.35 / 10) * 10), p = $('pull'); p.max = max; p.disabled = $('yank').disabled = no; $('mark').hidden = no; $('mark').style.left = `calc(${Q.lb / max * 100}% + ${8 - 16 * Q.lb / max}px)`; if (no || ui.pull > max) ui.pull = 0; p.value = ui.pull;
  pull();
}
function pull() { const x = ui.pull / Q.lb, lk = x >= 1; $('pout').textContent = Math.round(ui.pull) + ' lb'; $('ptxt').textContent = $('pull').disabled ? 'No cable to pull on this caliper.' : lk ? 'Rears locked.' : ui.pull ? `${Math.round(x * 100)}% of the way to lockup.` : 'Slide it, or hit the button. The red line is where the rears lock.'; if (v3) v3.set(); }
function marks() { for (const b of root.querySelectorAll('[data-view]')) b.setAttribute('aria-pressed', b.dataset.view === ui.view); for (const b of root.querySelectorAll('[data-tg]')) b.setAttribute('aria-pressed', b.dataset.tg === 'look' ? ui.look === 'part' : ui.wheel); }

// ---------- 3D (1 unit = 1 cm). The rotor faces the camera, the lever stands to the left. ----------
function make3d(stage) {
  const R = new THREE.WebGLRenderer({ antialias: true, alpha: true }); stage.prepend(R.domElement);
  R.setPixelRatio(Math.min(devicePixelRatio, 2)); R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.1; R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(); scene.environment = new THREE.PMREMGenerator(R).fromScene(new RoomEnvironment(), .04).texture;
  const cam = new THREE.PerspectiveCamera(28, 1, 5, 1500), ctl = new OrbitControls(cam, R.domElement); ctl.enableDamping = true; ctl.dampingFactor = .14; ctl.minDistance = 35; ctl.maxDistance = 420;
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(-50, 120, 110); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); Object.assign(key.shadow.camera, { left: -90, right: 90, top: 80, bottom: -80, near: 10, far: 360 }); key.shadow.bias = -.0005; key.shadow.normalBias = .06; scene.add(key, new THREE.HemisphereLight(0xffffff, 0x33454f, .5));
  const rim = new THREE.DirectionalLight(0xf8a676, .8); rim.position.set(90, 30, -80); scene.add(rim);
  const V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), DS = THREE.DoubleSide, P = o => new THREE.MeshPhysicalMaterial(o), FL = -33;
  const REAL = { rotor: P({ color: 0xa3a9ae, metalness: .9, roughness: .32 }), hat: P({ color: 0x4b5257, metalness: .6, roughness: .5 }), cal: P({ color: 0x9aa1a7, metalness: .7, roughness: .42 }), red: P({ color: 0xb5201b, metalness: .1, roughness: .35, clearcoat: .8 }), pad: P({ color: 0x2a2320, roughness: .9 }), piston: P({ color: 0xf0f2f4, metalness: 1, roughness: .14 }), brk: P({ color: 0x24282c, metalness: .3, roughness: .5, clearcoat: .4 }), lever: P({ color: 0x1b1f23, metalness: .5, roughness: .35, clearcoat: .7 }), grip: P({ color: 0xf26b1d, metalness: .3, roughness: .35, clearcoat: .8 }), base: P({ color: 0x39424a, metalness: .6, roughness: .4 }), mc: P({ color: 0x15181b, metalness: .4, roughness: .35, clearcoat: .6 }), chrome: P({ color: 0xf0f2f4, metalness: 1, roughness: .12 }) };
  const PC = { rotor: 0xb07a4f, hat: 0x8e6bbf, cal: 0xc0504d, red: 0xc0504d, pad: 0xe8b23a, piston: 0xdfe3e6, brk: 0x2bb3a3, lever: 0x5b8fd0, grip: 0xf36615, base: 0x7d8b96, mc: 0xd96aa7, chrome: 0xdfe3e6 }, PART = {}; for (const k in PC) PART[k] = new THREE.MeshStandardMaterial({ color: PC[k], metalness: .08, roughness: .55 });
  const wheelM = P({ color: 0xb9d2e6, transparent: true, opacity: .2, roughness: .3, depthWrite: false, side: DS }), spokeM = P({ color: 0xcfd9e1, transparent: true, opacity: .34, metalness: .4, roughness: .3, depthWrite: false }), lineM = P({ color: 0x3f7fc0, metalness: 0, roughness: .6, envMapIntensity: .25 }), cool = new THREE.Color(0x2f7fc0), warm = new THREE.Color(0xf2380f), cabM = P({ color: 0x16191c, roughness: .6 });
  const mats = [], mk = (g, part) => { const m = new THREE.Mesh(g, REAL[part]); m.userData.part = part; m.castShadow = m.receiveShadow = true; mats.push(m); return m; }, at = (m, x, y, z) => (m.position.set(x, y, z), m);
  const cyl = (r, h, ax = 'z', seg = 48, r2) => { const g = new THREE.CylinderGeometry(r, r2 ?? r, h, seg); if (ax === 'x') g.rotateZ(-Math.PI / 2); if (ax === 'z') g.rotateX(Math.PI / 2); return g; };
  const bar = (a, b, r, part, r2) => { const d = b.clone().sub(a), L = d.length(), g = new THREE.CylinderGeometry(r2 ?? r, r, L, 24); g.translate(0, L / 2, 0); const m = part ? mk(g, part) : new THREE.Mesh(g, cabM); m.position.copy(a); m.quaternion.setFromUnitVectors(UP, d.normalize()); return m; };
  const arc = (r0, r1, a0, a1, d, bev = .35) => { const s = new THREE.Shape(); s.absarc(0, 0, r1, a0, a1, false); s.absarc(0, 0, r0, a1, a0, true); const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelSegments: 3, curveSegments: 28 }); g.translate(0, 0, -d / 2); return g; };
  const box = (w, h, d, part) => mk(new THREE.BoxGeometry(w, h, d), part);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(500, 500), new THREE.ShadowMaterial({ opacity: .24 })); ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);
  const X0 = 24, LX = -36; let see = [], G = null, spin, padA, padB, body, arm, rodM, conn, dirty = true, w = 0, ang = 0, tag;
  tag = document.createElement('div'); tag.className = 'wf-tag'; tag.style.cssText = 'left:50%;top:14px;transform:translateX(-50%);font-size:1.15rem;--c:#ff5a5a'; tag.textContent = 'Locked'; tag.hidden = true; stage.append(tag);

  function build() {
    if (G) { scene.remove(G); G.traverse(o => o.geometry && o.geometry.dispose()); } mats.length = 0; G = new THREE.Group(); scene.add(G);
    const r = Q.r, Rr = r.rotor * 1.27, Rt = Q.Rt * 2.54, red = r.brand === 'wil' || r.id === 'explorer20hd' ? 'red' : 'cal', hub = new THREE.Group(); hub.position.set(X0, 0, 0); G.add(hub); ground.position.y = -Rt;
    spin = new THREE.Group(); hub.add(spin);
    // rotor: two faces, vanes, hat, slots
    const face = z => at(mk(arc(Rr - 6.6, Rr, 0, Math.PI * 2, .55, 0), 'rotor'), 0, 0, z); spin.add(face(.85), face(-.85));
    for (let i = 0; i < 36; i++) { const m = box(5.6, .35, 1.1, 'rotor'), a = i / 36 * Math.PI * 2; m.position.set(Math.cos(a) * (Rr - 3.4), Math.sin(a) * (Rr - 3.4), 0); m.rotation.z = a; spin.add(m); }
    for (let i = 0; i < 6; i++) { const m = box(4.4, .22, .1, 'brk'), a = i / 6 * Math.PI * 2; m.position.set(Math.cos(a) * (Rr - 3.3), Math.sin(a) * (Rr - 3.3), 1.14); m.rotation.z = a + .5; spin.add(m); }
    spin.add(at(mk(cyl(Rr - 6.4, .6), 'hat'), 0, 0, .85), at(mk(cyl(7.6, 4), 'hat'), 0, 0, 2.8), at(mk(cyl(3.3, 1.4), 'hat'), 0, 0, 5));
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; spin.add(at(mk(cyl(.62, 2.4, 'z', 16), 'chrome'), Math.cos(a) * 5.72, Math.sin(a) * 5.72, 5.6)); }
    // see-through wheel and tire
    see = []; if (ui.wheel) { const rw = S.dia * 1.27, wd = S.tw / 20, L = (p, m) => { const g = new THREE.LatheGeometry(p.map(q => new THREE.Vector2(...q)), 80); g.rotateX(Math.PI / 2); const q = new THREE.Mesh(g, m); see.push(q); return q; };
      spin.add(L([[rw + 1, -wd * .85], [rw + (Rt - rw) * .5, -wd], [Rt - .8, -wd * .84], [Rt, -wd * .6], [Rt, wd * .6], [Rt - .8, wd * .84], [rw + (Rt - rw) * .5, wd], [rw + 1, wd * .85]], wheelM), L([[rw, -wd * .85], [rw - 1.4, 0], [rw, wd * .85]], wheelM));
      for (let i = 0; i < 5; i++) for (const o of [-.14, .14]) { const m = new THREE.Mesh(new THREE.BoxGeometry(rw - 6, 1.7, 1.4), spokeM), a = i / 5 * Math.PI * 2 + o + .3; m.position.set(Math.cos(a) * (rw / 2 + 2.6), Math.sin(a) * (rw / 2 + 2.6), 8.4); m.rotation.z = a; spin.add(m); see.push(m); }
      const mark = new THREE.Mesh(new THREE.BoxGeometry((Rt - rw) * .6, 3.4, .3), new THREE.MeshBasicMaterial({ color: 0xf47a33 })); mark.position.set((Rt + rw) / 2, 0, wd + .1); spin.add(mark); see.push(mark); }
    // caliper over the front edge of the rotor, toward the lever
    const c = new THREE.Group(); hub.add(c); const mid = Math.PI, ph = r.pad / 10, span = r.opposed ? .36 : .3, r1 = Rr - .1, r0 = r1 - ph, rp = (r0 + r1) / 2;
    padA = at(mk(arc(r0, r1, mid - span * .82, mid + span * .82, 1, .06), 'pad'), 0, 0, 0); padB = at(mk(arc(r0, r1, mid - span * .82, mid + span * .82, 1, .06), 'pad'), 0, 0, 0); c.add(padA, padB);
    c.add(at(box(7, 15, 1.3, 'brk'), -(rp - 5), 0, -6.4)); body = new THREE.Group(); c.add(body);
    if (r.opposed) { for (const z of [3.9, -3.9]) body.add(at(mk(arc(r0 - .5, r1 + 1.4, mid - span, mid + span, 2.4, .5), red), 0, 0, z)); for (const o of [-1, 1]) body.add(mk(arc(r1 + .5, r1 + 2, mid + o * span * .78 - .07, mid + o * span * .78 + .07, 9, .3), red)); body.add(mk(arc(r1 + .5, r1 + 1.9, mid - .06, mid + .06, 9, .3), red));
      const n = r.pistons.length; r.pistons.forEach((d, i) => { const a = mid + (i - (n - 1) / 2) * span * 1.5 / n; for (const z of [5.35, -5.35]) body.add(at(mk(cyl(d / 20, .5), 'piston'), Math.cos(a) * rp, Math.sin(a) * rp, z)); }); }
    else { const d = r.pistons[0] / 20, x = -rp; body.add(mk(arc(r1 + .5, r1 + 2, mid - span * .8, mid + span * .8, 8.6, .4), red)); for (const o of [-1, 1]) body.add(at(mk(arc(r0 + .3, r1 + .8, mid + o * span * .55 - .1, mid + o * span * .55 + .1, 1.6, .3), red), 0, 0, 3.6));
      body.add(at(mk(arc(r0 + .2, r1 + .8, mid - span * .8, mid + span * .8, 1.4, .4), red), 0, 0, -3.5), at(mk(cyl(d + .75, 5), red), x, 0, -5.6), at(mk(cyl(d, 1), 'piston'), x, 0, -2.6)); for (const o of [-1, 1]) c.add(at(mk(cyl(.7, 6, 'z', 20), 'chrome'), x + 1.2, o * (d + 3.4), -5));
      if (r.lock === 'epb') body.add(at(mk(cyl(2.1, 7.5, 'y'), 'mc'), x - 1, 1, -10)); if (r.lock === 'cable') { const l = box(1.3, 6.4, .8, 'brk'); l.position.set(x, 2.6, -8.7); body.add(l); } }
    // lever, base and master
    const cab = S.mode === 'cable', ratio = cab ? S.cRatio : S.ratio, H = 37, pa = H / ratio, by = -26; G.add(at(box(24, 1, 11, 'base'), LX + 6, by - 5.5, 6)); for (const z of [2.6, 9.4]) { const s = new THREE.Shape([[-4, -5], [5, -5], [2.2, 2], [-2.2, 2]].map(p => new THREE.Vector2(...p))), g = new THREE.ExtrudeGeometry(s, { depth: .7, bevelEnabled: true, bevelSize: .15, bevelThickness: .15, bevelSegments: 2 }); G.add(at(mk(g, 'base'), LX, by, z)); }
    arm = new THREE.Group(); arm.position.set(LX, by, 6); G.add(arm); arm.add(at(mk(cyl(1.5, 5, 'z', 32), 'chrome'), 0, 0, 0), bar(V(0, -1, 0), V(0, H - 9, 0), 1.25, 'lever', 1), bar(V(0, H - 10, 0), V(0, H + 4, 0), 1.75, 'grip', 1.6), at(mk(new THREE.SphereGeometry(1.75, 28, 18), 'grip'), 0, H + 4, 0), at(mk(cyl(.7, 3.6, 'z', 20), 'chrome'), 0, pa, 0));
    const my = by + pa, mr = S.bore * 1.27; G.userData.my = my; rodM = mk((() => { const g = new THREE.CylinderGeometry(.42, .42, 1, 16); g.translate(0, .5, 0); return g; })(), 'chrome'); G.add(rodM); conn = V(LX + 8, my, 6);
    if (!cab) { G.add(at(mk(cyl(2.3, .9, 'x', 36), 'mc'), LX + 8, my, 6), at(mk(cyl(mr + .75, 10, 'x', 36), 'mc'), LX + 13.2, my, 6), at(mk(cyl(1.1, 1.4, 'x', 6), 'chrome'), LX + 18.8, my, 6), at(mk(cyl(2, 4.6, 'y', 36), 'mc'), LX + 11.6, my + 4, 6), at(mk(cyl(2.15, .9, 'y', 36), 'chrome'), LX + 11.6, my + 6.6, 6), at(box(9, my - by + 3.4 - 2, 1.4, 'base'), LX + 12.5, (my + by - 7) / 2, 6)); }
    // line or cable to the caliper
    const cx = X0 - rp, from = V(cab ? LX + 9 : LX + 19.4, my, 6), to = r.opposed ? V(cx - 1, -3, -6) : cab ? V(cx, 5.6, -8.9) : V(cx, -1, -9), curve = new THREE.CatmullRomCurve3([from, V(from.x + 5, my - .5, 4), V((from.x + to.x) / 2 + 1, Math.min(my, to.y) - 4, -9), V(to.x - 5, to.y - 6, -13), to]); const ln = new THREE.Mesh(new THREE.TubeGeometry(curve, 90, cab ? .5 : .42, 12), cab ? cabM : lineM); ln.castShadow = true; G.add(ln);
    look(); set();
  }
  function look() { for (const m of see) m.visible = ui.view !== 'cal'; for (const m of mats) m.material = (ui.look === 'part' ? PART : REAL)[m.userData.part]; dirty = true; }
  function set() {
    if (!G) return; const x = ui.pull / Q.lb, st = Math.min(1.15, x) * (S.mode === 'cable' ? 1.4 : Math.min(Q.stroke, S.stroke) * 2.54), pa = 37 / (S.mode === 'cable' ? S.cRatio : S.ratio), rest = S.mode === 'cable' ? .5 : .3, th = rest - Math.min(.9, st / pa); arm.rotation.z = th;
    const p = V(LX - Math.sin(th) * pa, -26 + Math.cos(th) * pa, 6), to = conn, d = to.clone().sub(p), L = d.length(); rodM.position.copy(p); rodM.quaternion.setFromUnitVectors(UP, d.normalize()); rodM.scale.y = L;
    const gap = .22 * (1 - clamp(x * 6, 0, 1)); padA.position.z = 1.14 + .55 + gap; padB.position.z = -1.14 - .55 - gap; lineM.color.lerpColors(cool, warm, clamp(x, 0, 1)); tag.hidden = x < 1; dirty = true;
  }
  const goal = { p: null, t: null };
  function goView(jump) { const asp = stage.clientWidth / stage.clientHeight, k = Math.max(1, 1.24 / asp), H = { iso: [V(-32 * k, 26 * k, 186 * k), V(2, -2, 0)], cal: [V(X0 - 58, 26, 66), V(X0 - Q.r.rotor * 1.27 + 4, 0, -1)], lev: [V(LX - 26, 6, 108), V(LX + 9, -9, 4)] }[ui.view]; if (!H) return; goal.p = H[0]; goal.t = H[1]; if (jump || matchMedia('(prefers-reduced-motion: reduce)').matches) { cam.position.copy(goal.p); ctl.target.copy(goal.t); goal.p = null; } dirty = true; }
  ctl.addEventListener('change', () => { dirty = true; }); ctl.addEventListener('start', () => { goal.p = null; ui.view = ''; marks(); });
  function size() { const W = stage.clientWidth, H = stage.clientHeight; if (!W || !H) return; R.setSize(W, H, false); cam.aspect = W / H; cam.updateProjectionMatrix(); if (ui.view) goView(true); dirty = true; } new ResizeObserver(size).observe(stage);
  // The wheel only rolls while the handbrake is being used, so an idle page draws nothing.
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches; let last = 0, vis = true, roll = 0; new IntersectionObserver(e => { vis = e[0].isIntersecting; }).observe(stage);
  function draw(t) {
    const dt = Math.min(.05, (t - last) / 1000 || 0); last = t; const lk = ui.pull >= Q.lb, want = !calm && !lk && roll > t ? 7 : 0; w += (want - w) * Math.min(1, dt * (lk ? 16 : 5)); if (Math.abs(w) > .02) { ang -= w * dt; spin.rotation.z = ang; dirty = true; }
    if (goal.p) { cam.position.lerp(goal.p, .16); ctl.target.lerp(goal.t, .16); if (cam.position.distanceTo(goal.p) < .3) goal.p = null; dirty = true; }
    ctl.update(); if (dirty) { dirty = false; R.render(scene, cam); }
  }
  (function loop(t) { requestAnimationFrame(loop); if (vis && !document.hidden) draw(t || 0); })();
  return { build, look, set, goView, size, roll: ms => { roll = performance.now() + ms; } };
}

// ---------- wiring ----------
const save = () => { try { localStorage.setItem('hia.handbrake', JSON.stringify(S)); } catch (e) {} };
let pend = 0; function update() { save(); if (location.hash.includes('rear=')) history.replaceState(null, '', location.pathname + location.search); if (pend) return; pend = requestAnimationFrame(() => { pend = 0; results(); v3 && v3.build(); }); }
function setK(k, v) { if (k === 'bore' || LIM[k]) v = +v; S[k] = v; if (k === 'lever') S.ratio = LEVERS.find(l => l.id === v).ratio; if (k === 'rear' || k === 'mode') { ui.pull = 0; stopYank(); } form(); update(); }
function stopYank() { cancelAnimationFrame(anim); anim = 0; }
function yank() {
  stopYank(); const top = Q.lb * 1.08, t0 = performance.now(), slow = matchMedia('(prefers-reduced-motion: reduce)').matches; v3 && v3.roll(5200);
  if (slow) { ui.pull = top; $('pull').value = top; pull(); return; }
  (function f(t) { const s = (t - t0) / 1000, x = s < .9 ? 0 : s < 1.35 ? (s - .9) / .45 : s < 3 ? 1 : s < 3.4 ? 1 - (s - 3) / .4 : 0; ui.pull = top * x; $('pull').value = ui.pull; pull(); anim = s < 3.5 ? requestAnimationFrame(f) : 0; })(t0);
}
form(); marks(); results();
try { v3 = make3d($('stage')); v3.build(); v3.size(); v3.goView(true); } catch (e) { console.warn(e); v3 = null; const d = document.createElement('p'); d.className = 'wf-fail'; d.textContent = 'The 3D view needs WebGL, which this browser has turned off. The numbers still work.'; $('stage').append(d); }
{ const tb = document.querySelector('.topbar'), f = () => root.style.setProperty('--wf-top', (tb && getComputedStyle(tb).display !== 'none' ? tb.offsetHeight : 0) + 'px'); f(); addEventListener('resize', f); setTimeout(f, 800); }
root.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const D = b.dataset;
  if (b.id === 'yank') yank();
  else if (D.set) { const i = D.set.indexOf('='), inBars = b.closest('.hb-bars'); setK(D.set.slice(0, i), D.set.slice(i + 1)); if (inBars && innerWidth <= 1100) root.scrollIntoView({ block: 'start', behavior: 'smooth' }); }
  else if (D.view) { ui.view = D.view; marks(); v3 && (v3.look(), v3.goView()); }
  else if (D.tg) { if (D.tg === 'look') { ui.look = ui.look === 'part' ? 'real' : 'part'; v3 && v3.look(); } else { ui.wheel = !ui.wheel; v3 && v3.build(); } marks(); }
  else if (D.act === 'reset') { S = cp(START); ui.pull = 0; stopYank(); form(); update(); }
  else if (D.act === 'share') { const q = new URLSearchParams(); for (const k in S) if (S[k] != null && (k === 'rear' || String(S[k]) !== String(START[k]))) q.set(k, S[k]); const u = location.origin + location.pathname + '#' + q, m = $('shmsg'); (navigator.clipboard ? navigator.clipboard.writeText(u) : Promise.reject()).then(() => { m.textContent = 'Link copied.'; }, () => { m.textContent = u; }); }
});
root.addEventListener('toggle', e => { if (e.target.id === 'more') ui.more = e.target.open; }, true);
root.addEventListener('change', e => {
  const t = e.target, k = t.dataset.n; if (k) { const v = parseFloat(t.value.replace(',', '.')); if (isFinite(v)) S[k] = clamp(v, ...LIM[k]); t.value = S[k] ?? rearOf(S)[k]; for (const c of root.querySelectorAll(`[data-set^="${k}="]`)) c.setAttribute('aria-pressed', +c.dataset.set.split('=')[1] === S[k]); update(); }
  else if (t.id === 'pistons') { S.pistons = clean({ pistons: t.value }).pistons || S.pistons; t.value = rearOf(S).pistons.join(', '); update(); }
  else if (t.id === 'lever' || t.id === 'bore' || t.id === 'rear') setK(t.id, t.value);
});
$('pull').addEventListener('input', e => { stopYank(); ui.pull = +e.target.value; v3 && v3.roll(1800); pull(); });
window.HIAHandbrake = { ui, get S() { return S; }, get Q() { return Q; } };
