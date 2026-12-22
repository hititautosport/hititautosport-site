/* Hit It Autosport — handbrake lockup. Data and math only, no drawing (tests/handbrake.test.mjs checks it).
   Rear brakes match the list in brake-calc.js; the test fails if the two drift apart.
   lock: 'cable' = the caliper has its own cable lever, 'epb' = electric motor, 'shoe' = small drum in the rotor hat, null = none. */
export const REARS = [
  { id: 'sn95r', name: '94–04 GT/V6 · 38mm single (factory)', pistons: [38], pad: 38, rotor: 10.5, lock: 'cable', note: 'Factory GT/V6.' },
  { id: 'cobrar', name: '94–04 Cobra / 01 Bullitt / 03–04 Mach 1 · 38mm single on 11.65"', pistons: [38], pad: 38, rotor: 11.65, lock: 'cable', note: 'Factory Cobra, Bullitt and Mach 1.' },
  { id: 'sn95big', name: '38mm factory caliper on 13.8" rotor (relocation bracket)', pistons: [38], pad: 38, rotor: 13.8, lock: 'cable', note: 'Factory caliper moved out over a 13–14 GT500 rear rotor.' },
  { id: 'taurus', name: '93–97 Taurus/Sable · 43mm single', pistons: [43], pad: 40, rotor: 10.5, lock: 'cable', note: 'Bolts to the SN95 rear.' },
  { id: 'tauruscobra', name: 'Taurus 43mm single on 11.65" Cobra rotor', pistons: [43], pad: 40, rotor: 11.65, lock: 'cable', note: 'Taurus caliper with the Cobra bracket and rotor.' },
  { id: 's197r', name: '05–14 Mustang · 42.8mm single on 11.8"', pistons: [42.77], pad: 40, rotor: 11.8, lock: 'cable', note: 'S197 rear.' },
  { id: 's550r', name: '15–23 S550 GT · 45mm single on 13"', pistons: [45], pad: 40, rotor: 13, lock: 'cable', part: 1, note: 'Factory S550 GT rear.' },
  { id: 'explorer20', name: '20+ Explorer EPB · 41mm single on 12.6" (Range Industries kit)', pistons: [41], pad: 40, rotor: 12.6, lock: 'epb', note: 'Electric parking brake caliper.' },
  { id: 'explorer20hd', name: '20+ Explorer ST/PIU EPB · 45mm single on 13.78" (Range Industries kit)', pistons: [45], pad: 40, rotor: 13.78, lock: 'epb', note: 'Electric parking brake caliper on the 350mm vented rotor.' },
  { id: 'wil_cpb', name: 'Wilwood CPB kit (140-10158) · single 1.62" on 12.88"', pistons: [41.15], pad: 40, rotor: 12.88, lock: 'cable', brand: 'wil', note: 'Combination parking brake caliper: hydraulic, plus its own cable lever. Fits 94–04 solid axles, not Cobra IRS. Wilwood says 95–98 cars need custom rear lines.' },
  { id: 'wil_dyna', name: 'Wilwood Forged Dynalite kit (140-7146) · 4-piston 1.38" on 12.19"', pistons: [35.05, 35.05], pad: 45, rotor: 12.19, lock: 'shoe', opposed: 1, brand: 'wil', extra: 1, note: 'Separate parking brake.', check: 'This kit is for 8.8 axles with a 2.5" axle offset. Wilwood lists 3.25" for 94–04 Mustang axles, so measure yours first' },
  { id: 'baer6p_r13', name: 'Baer Pro+ rear 6P · 6-piston 1.1875/1.125/1.0" on 13" (unconfirmed)', pistons: [30.16, 28.58, 25.4], pad: 55, rotor: 13, lock: 'shoe', opposed: 1, note: 'Solid axle only, drum-in-hat parking brake.', check: 'Baer says rear piston sizes vary by application. Confirm with Baer' },
  { id: 'baer6s_r14', name: 'Baer Extreme+ rear 6S · 6-piston 1.1875/1.125/1.0" on 14" (unconfirmed)', pistons: [30.16, 28.58, 25.4], pad: 60, rotor: 14, lock: 'shoe', opposed: 1, note: 'Solid axle only, 18" wheels min.', check: 'Baer says rear piston sizes vary by application. Confirm with Baer' },
  { id: 'custom', name: 'Custom…', pistons: [38], pad: 38, rotor: 11.65, lock: 'cable', note: 'Enter one side of the caliper only: every piston on a sliding caliper, half of them on an opposed one.' }
];
export const LEVERS = [
  { id: 'wil', name: 'Wilwood 340-14768 / 14769 · 11:1', ratio: 11 },
  { id: 'sikky', name: 'Sikky pull-back · 9:1', ratio: 9 },
  { id: 'custom', name: 'Other: enter the ratio', ratio: 8 }
];
export const BORES = [['5/8"', .625], ['.70"', .7], ['3/4"', .75], ['13/16"', .8125], ['7/8"', .875], ['1"', 1]];
export const START = { mode: 'hyd', rear: 's550r', lever: 'wil', ratio: 11, bore: .75, stroke: 1.25, W: 3200, fs: 56.5, h: 20, L: 101.3, tw: 265, ta: 35, dia: 18, grip: 1, mu: .4, cRatio: 7, cGain: 14, pistons: null, pad: null, rotor: null };
// Easy one-hand range we grade against, in lb at the grip
export const EASY = [25, 60];
const CABLE_EFF = .75, SPREAD = .35;
export const clampArea = p => p.reduce((s, d) => s + Math.PI / 4 * d * d, 0) / 645.16;   // one side of one caliper, in²
export const rearOf = s => { const r = REARS.find(x => x.id === s.rear) || REARS[0]; return r.id === 'custom' ? { ...r, pistons: s.pistons || r.pistons, pad: s.pad || r.pad, rotor: s.rotor || r.rotor } : r; };
export const tireR = s => (s.dia * 25.4 + 2 * s.tw * s.ta / 100) / 2 / 25.4;

export function solve(s, over) {
  const r = over || rearOf(s), Rt = tireR(s), A = clampArea(r.pistons), re = r.rotor / 2 - r.pad / 25.4 / 2;
  // Only the rears are braking, so weight comes off them as they bite: N = W*rear% / (1 + grip*h/L)
  const N = s.W * (1 - s.fs / 100) / (1 + s.grip * s.h / s.L), F = s.grip * N;
  const clamp = F / 2 * Rt / (2 * s.mu * re);                       // lb squeezing each rotor at lockup
  const psi = clamp / A, bA = Math.PI / 4 * s.bore ** 2, pull = psi * bA / s.ratio;
  // Stroke estimate: running clearance, plus pads, caliper and hoses giving as pressure builds
  const vol = 2 * A * (.02 + .012 * psi / 1000), stroke = vol / bA;
  const cable = clamp / s.cGain, cpull = 2 * cable / CABLE_EFF / s.cRatio;
  return { r, Rt, A, re, N, F, clamp, psi, pull, stroke, handle: stroke * s.ratio, cable, cpull, clo: cpull * (1 - SPREAD), chi: cpull * (1 + SPREAD),
    lb: s.mode === 'cable' ? cpull : pull, cableOk: r.lock === 'cable' };
}
export const grade = lb => lb < EASY[0] ? 'light' : lb <= EASY[1] ? 'good' : lb <= 90 ? 'heavy' : 'bad';
export const bores = s => BORES.map(([n, b]) => { const q = solve({ ...s, mode: 'hyd', bore: b }); return { n, b, pull: q.pull, stroke: q.stroke, handle: q.handle, fits: q.stroke <= s.stroke * .8 }; });
export const allRears = s => REARS.filter(r => r.id !== 'custom').map(r => { const q = solve(s, r); return { r, lb: q.lb, psi: q.psi, ok: s.mode !== 'cable' || q.cableOk }; });
