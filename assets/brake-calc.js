/* Hit It Autosport — Brake Combo Calculator.
   Draws itself into any element with id="brake-calc". Used by brake-calculator.html and the brake blog post. */
(function(){
"use strict";
var root=document.getElementById("brake-calc");
if(!root) return;
// ---- Brake combo calculator engine (Hit It Autosport) ----
const MM2_PER_IN2 = 645.16;
const circ = d => Math.PI / 4 * d * d; // mm^2
const FRONTS = [
 {id:"sn95gt9498", name:"94–98 GT/V6 · single 66mm (floating)", pistons:[66], pad:45, rotor:10.84, note:"Factory 94–98 GT/V6"},
 {id:"sn95gt9904", name:"99–04 GT/V6 · PBR dual 45mm (floating)", pistons:[45,45], pad:50, rotor:10.84, note:"Factory 99–04 GT/V6"},
 {id:"cobra9498", name:"94–98 Cobra / 95 Cobra R · PBR dual 38mm", pistons:[38,38], pad:50, rotor:13.0, note:"Factory 13\" Cobra"},
 {id:"cobra9904", name:"99–04 Cobra / 01 Bullitt / 03–04 Mach 1 · PBR dual 40.5mm", pistons:[40.5,40.5], pad:50, rotor:13.0, note:"Factory 13\" Cobra"},
 {id:"cobrar00", name:"2000 Cobra R · Brembo 4-piston 36/40mm", pistons:[36,40], pad:50, rotor:13.0, note:"Ford Performance M-2300-X kit"},
 {id:"fiat", name:"Fiat Coupe 20V Turbo Brembo · 4-piston 38/42mm", pistons:[38,42], pad:50, rotor:13.0, note:"Swap, usually on 13\" Cobra rotors"},
 {id:"ats", name:"13–19 Cadillac ATS Brembo · 4-piston 42/42mm", pistons:[42,42], pad:55, rotor:13.0, note:"13\" Cobra rotor; needs S&S Engineering caliper inserts, so a parts-store caliper isn't a straight bolt-on"},
 {id:"xts", name:"13–19 Cadillac XTS Brembo · 4-piston 42/42mm, 14\" (unconfirmed)", pistons:[42,42], pad:55, rotor:14.0, note:"14\" GT500 rotor; needs S&S Engineering caliper inserts, so a parts-store caliper isn't a straight bolt-on", check:"42mm comes from forum posts only. I couldn't find a factory or Brembo listing"},
 {id:"s197gt", name:"05–10 GT / 11–14 V6 · PBR dual 42.7mm on 12.4\"", pistons:[42.67,42.67], pad:50, rotor:12.4, note:"Factory S197 floating caliper"},
 {id:"s197gt11", name:"11–14 GT (non-Brembo) · PBR dual 42.7mm on 13.2\"", pistons:[42.67,42.67], pad:50, rotor:13.2, note:"Same caliper as the 05–10 GT on the 11–14 GT's 13.2\" rotor"},
 {id:"gt500", name:"07–12 GT500 / 11–14 GT Brembo / 12–13 Boss · 4-piston 44/40mm", pistons:[44,40], pad:55, rotor:14.0, note:"Needs an SN95 adapter bracket (kits available)"},
 {id:"gt500_6", name:"13–14 GT500 · Brembo 6-piston 38/34/30mm", pistons:[38,34,30], pad:60, rotor:15.0, note:"Needs 19\" wheels"},
 {id:"s550gt", name:"15–23 S550 GT base · 4-piston 46mm", pistons:[46,46], pad:60, rotor:13.86, note:"Needs an SN95 adapter bracket (kits have existed, check availability)"},
 {id:"s550pp", name:"15–23 S550 GT Performance Pack · Brembo 6-piston 36mm", pistons:[36,36,36], pad:60, rotor:15.0, note:"Needs 19\" wheels"},
 {id:"wil_fnsl6r13", name:"Wilwood FNSL6R kit (140-9107) · 6-piston 1.62/1.12/1.12\" on 12.88\"", pistons:[41.15,28.45,28.45], pad:52, rotor:12.88, note:"Wilwood lists 4.04 in² piston area. Bolt-on for 94–04, 17\" wheels min"},
 {id:"wil_fnsl6r14", name:"Wilwood FNSL6R kit (140-9117) · 6-piston 1.62/1.12/1.12\" on 14\"", pistons:[41.15,28.45,28.45], pad:52, rotor:14.0, note:"Same caliper as the 12.88\" kit on a 14\" rotor. 18\" wheels min"},
 {id:"wil_aero6", name:"Wilwood AERO6 kit (140-16403) · 6-piston 1.62/1.12/1.12\" on 14\" (unconfirmed)", pistons:[41.15,28.45,28.45], pad:60, rotor:14.0, note:"Wilwood SN95 AERO6 kit. 18\" wheels min", check:"Retailers list 4.04 in² for this kit, but some AERO6 calipers are 1.75/1.38/1.38\". Check the caliper part number"},
 {id:"wil_fsl4r12", name:"Wilwood FSL4R race kit (140-10692) · 4-piston 1.88/1.62\" on 12.19\"", pistons:[47.75,41.15], pad:62, rotor:12.19, note:"Road race kit, Wilwood lists 4.84 in² piston area. 15\" wheels min"},
 {id:"wil_fsl4r13", name:"Wilwood FSL4R race kit (140-14113/14114) · 4-piston 1.88/1.62\" on 12.88\"", pistons:[47.75,41.15], pad:62, rotor:12.88, note:"Road race kit for 4-piston / 12.88\" class rules"},
 {id:"baer6p13", name:"Baer Pro+ 6P · 6-piston 1.625/1.375/1.1875\" on 13\"", pistons:[41.28,34.93,30.16], pad:55, rotor:13.0, note:"Piston sizes from Baer's 6P front rebuild kit. 17\" wheels min"},
 {id:"baer6p14", name:"Baer Pro+ 6P · 6-piston 1.625/1.375/1.1875\" on 14\"", pistons:[41.28,34.93,30.16], pad:55, rotor:14.0, note:"Piston sizes from Baer's 6P front rebuild kit. 18\" wheels min"},
 {id:"baer6s14", name:"Baer Extreme+ 6S · 6-piston 1.625/1.375/1.1875\" on 14\"", pistons:[41.28,34.93,30.16], pad:60, rotor:14.0, note:"Monoblock 6S, piston sizes from Baer's 6S front rebuild kit. 18\" wheels min"},
 {id:"st40_332", name:"StopTech ST-40 · 4-piston 36/40mm on 332mm (13.07\") (unconfirmed)", pistons:[36,40], pad:55, rotor:13.07, note:"Fits 94–04, 17\" wheels min", check:"From SN95 owners' posts, not StopTech. StopTech built ST-40s with several piston combos, and some are 38/42mm. Measure yours"},
 {id:"st40_355", name:"StopTech ST-40 · 4-piston 36/40mm on 355mm (13.98\") (unconfirmed)", pistons:[36,40], pad:55, rotor:13.98, note:"Fits 94–04, 18\" wheels min", check:"From SN95 owners' posts, not StopTech. Some ST-40s are 38/42mm. Measure yours"},
 {id:"aero_ac251", name:"Aerospace Components AC-251 (drag) · 4-piston 1.75\" on 11.75\" (unconfirmed)", pistons:[44.45,44.45], pad:45, rotor:11.75, note:"Drag race kit, 13/16\" thick rotor", check:"The kit listing doesn't give piston size. 1.75\" is from Aerospace's matching AC-02-CVR vented-rotor caliper"},
 {id:"custom", name:"Custom…", pistons:[42,42], pad:55, rotor:13.0, note:""}
];
const REARS = [
 {id:"sn95r", name:"94–04 GT/V6 · 38mm single (factory)", pistons:[38], pad:38, rotor:10.5, note:"Factory GT/V6"},
 {id:"cobrar", name:"94–04 Cobra / 01 Bullitt / 03–04 Mach 1 · 38mm single on 11.65\"", pistons:[38], pad:38, rotor:11.65, note:"Factory Cobra, Bullitt and Mach 1"},
 {id:"sn95big", name:"38mm factory caliper on 13.8\" rotor (relocation bracket)", pistons:[38], pad:38, rotor:13.8, note:"Spacer bracket or S&S adapter + 13.8\" 13–14 GT500 rear rotor"},
 {id:"taurus", name:"93–97 Taurus/Sable · 43mm single", pistons:[43], pad:40, rotor:10.5, note:"Bolts to the SN95 rear; use the Cobra bracket for 11.65\" rotors. The Lincoln LS rear is also 43mm"},
 {id:"tauruscobra", name:"Taurus 43mm single on 11.65\" Cobra rotor", pistons:[43], pad:40, rotor:11.65, note:"Taurus caliper with the Cobra bracket and rotor"},
 {id:"s197r", name:"05–14 Mustang · 42.8mm single on 11.8\"", pistons:[42.77], pad:40, rotor:11.8, note:"S197 rear"},
 {id:"s550r", name:"15–23 S550 GT · 45mm single on 13\"", pistons:[45], pad:40, rotor:13.0, note:"Factory S550 GT rear"},
 {id:"explorer20", name:"20+ Explorer EPB · 41mm single on 12.6\" (Range Industries kit)", pistons:[41], pad:40, rotor:12.6, note:"Electric parking brake caliper on the 320mm solid rotor. Same caliper as the 2024+ Mustang EcoBoost, which Ford lists at 41mm"},
 {id:"explorer20hd", name:"20+ Explorer ST/PIU EPB · 45mm single on 13.78\" (Range Industries kit)", pistons:[45], pad:40, rotor:13.78, note:"Red-caliper ST, Aviator and Police Interceptor rear on the 350mm vented rotor. Same caliper as the 2024+ Mustang GT, which Ford lists at 45mm"},
 {id:"wil_cpb", name:"Wilwood CPB kit (140-10158) · single 1.62\" on 12.88\"", pistons:[41.15], pad:40, rotor:12.88, note:"Combination parking brake caliper. Fits 94–04 GT/V6 solid axle, not 99/01/03–04 Cobra IRS"},
 {id:"baer6p_r13", name:"Baer Pro+ rear 6P · 6-piston 1.1875/1.125/1.0\" on 13\" (unconfirmed)", pistons:[30.16,28.58,25.4], pad:55, rotor:13.0, note:"Solid axle only, drum-in-hat parking brake", check:"From Baer's 6P rear rebuild kit, but Baer says rear piston sizes vary by application. Confirm with Baer"},
 {id:"baer6s_r14", name:"Baer Extreme+ rear 6S · 6-piston 1.1875/1.125/1.0\" on 14\" (unconfirmed)", pistons:[30.16,28.58,25.4], pad:60, rotor:14.0, note:"Solid axle only, 18\" wheels min", check:"From Baer's 6S rear rebuild kit, but Baer says rear piston sizes vary by application. Confirm with Baer"},
 {id:"custom", name:"Custom…", pistons:[38], pad:38, rotor:11.65, note:""}
];
const ROTORS = [10.5,10.84,11.65,11.75,11.8,12.19,12.4,12.6,12.88,13.0,13.07,13.2,13.78,13.8,13.86,13.98,14.0,15.0];
const BORES = [["21mm / 0.827\" (82–93 Fox 2.3 & 5.0)",0.8268],["7/8\" (79–81 Fox)",0.875],["15/16\" (94–95 Cobra)",0.9375],["1\" (93 Cobra, 99–04 V6)",1.0],["1-1/16\" (94–95 GT/V6)",1.0625],["1-1/8\" (84–86 SVO)",1.125]];

// one-side clamping area in in^2 (opposed: pistons on one side; floating: all pistons)
const clampArea = pistons => pistons.reduce((s,d)=>s+circ(d),0) / MM2_PER_IN2;

function solve(c){
  // c: {Af, Ar (in^2), rotF, rotR (in), padF, padR (mm), muF, muR, W, fs, h, L, Rt, mu,
  //     ratio, gain, bore, valve:{on,knee,slope}, push, abs}
  const reF = c.rotF/2 - c.padF/25.4/2, reR = c.rotR/2 - c.padR/25.4/2;
  const kF = 4*c.muF*c.Af*reF/c.Rt, kR = 4*c.muR*c.Ar*reR/c.Rt; // lb force per psi
  const hwBias = kF/(kF+kR);
  const idealBias = c.fs + c.mu*c.h/c.L;
  const vp = (p,knee,slope,on) => (!on || p<=knee) ? p : knee + slope*(p-knee);
  function locks(knee,slope,on){
    let pf=null, pr=null, aF=null, aR=null;
    for(let p=0;p<=4000;p+=1){
      const Ff=kF*p, Fr=kR*vp(p,knee,slope,on);
      const a=(Ff+Fr)/c.W;
      const Nf=c.W*(c.fs+a*c.h/c.L), Nr=c.W-Nf;
      if(pf===null && Ff>=c.mu*Nf){pf=p;aF=a;}
      if(pr===null && (Nr<=0 || Fr>=c.mu*Nr)){pr=p;aR=a;}
      if(pf!==null && pr!==null) break;
    }
    return {pf,pr,aF,aR};
  }
  const v = c.valve;
  const L0 = locks(v.knee,v.slope,v.on);
  // valve tuning: largest knee where fronts lock first with 3% margin
  const NOV = locks(0,1,false);
  let tune;
  if (NOV.pf!==null && (NOV.pr===null || NOV.pr >= NOV.pf*1.03)) {
    tune = {status:"ok", knee:null};
  } else {
    let best=null;
    for(let k=1500;k>=0;k-=10){ const r=locks(k,v.slope,true); if(r.pf!==null && (r.pr===null || r.pr>=r.pf*1.03)){best=k;break;} }
    tune = best===null ? {status:"no"} : {status: best<100 ? "marginal":"valve", knee:best};
  }
  const pAt = F => F*c.ratio*c.gain/(Math.PI/4*c.bore*c.bore);
  const psiPerLb = pAt(1);
  const first = (L0.pr!==null && (L0.pf===null || L0.pr<L0.pf)) ? "rear" : "front";
  const pFirst = first==="front" ? L0.pf : L0.pr;
  const aFirst = first==="front" ? L0.aF : L0.aR;
  return {hwBias, idealBias, kF, kR, reF, reR, lock:L0, tune, psiPerLb,
    pedalFront: L0.pf/psiPerLb, pedalRear: L0.pr===null?null:L0.pr/psiPerLb,
    first, pFirst, pedalFirst: pFirst/psiPerLb, eff: aFirst/c.mu,
    pushPsi: pAt(c.push), pushPct: pAt(c.push)/pFirst};
}


root.className='bc';
root.innerHTML="<section class=\"card\">\n  <h2>Car</h2>\n  <div class=\"grid\">\n    <div><label>Weight with driver (lb)</label><input id=\"bc-W\" type=\"number\" value=\"3300\"></div>\n    <div><label>Front weight (%)</label><input id=\"bc-fs\" type=\"number\" step=\"0.1\" value=\"56.5\"></div>\n    <div><label>CG height (in)</label><input id=\"bc-h\" type=\"number\" step=\"0.5\" value=\"20\"></div>\n    <div><label>Wheelbase (in)</label><input id=\"bc-L\" type=\"number\" step=\"0.1\" value=\"101.3\"></div>\n    <div><label>Tire width (mm)</label><input id=\"bc-tw\" type=\"number\" value=\"315\"></div>\n    <div><label>Aspect ratio</label><input id=\"bc-ta\" type=\"number\" value=\"30\"></div>\n    <div><label>Wheel (in)</label><input id=\"bc-tr\" type=\"number\" value=\"18\"></div>\n    <div><label>Tire grip (g)</label><input id=\"bc-mu\" type=\"number\" step=\"0.05\" value=\"1.2\"></div>\n    <div class=\"full note\">Grip: about 1.0 for street tires, 1.1\u20131.25 for 200tw autocross tires, 1.3+ for slicks. Lower it to check cold-tire or dusty-surface behavior.</div>\n  </div>\n</section>\n\n<section class=\"card\">\n  <h2>Pedal &amp; master cylinder</h2>\n  <div class=\"grid\">\n    <div class=\"full\"><label>Assist</label>\n      <select id=\"bc-assist\"><option value=\"manual\">Manual (no booster)</option><option value=\"vac\">Vacuum booster</option><option value=\"hydro\">Hydroboost</option></select></div>\n    <div><label>Pedal ratio</label><input id=\"bc-ratio\" type=\"number\" step=\"0.01\" value=\"5.32\">\n      <div class=\"chips\"><span class=\"chip\" data-ratio=\"5.32\">MM manual 5.32</span><span class=\"chip\" data-ratio=\"6\">6:1 pedal</span><span class=\"chip\" data-ratio=\"3.8\">Stock boosted ~3.8</span></div></div>\n    <div><label>Assist gain (\u00d7)</label><input id=\"bc-gain\" type=\"number\" step=\"0.1\" value=\"1\">\n      <div class=\"note\">Estimate. Vacuum ~3\u00d7, hydroboost ~6\u00d7. Measure with a gauge for real numbers.</div></div>\n    <div><label>Master cylinder bore</label><select id=\"bc-bore\"></select><div class=\"note\" id=\"bc-boreNote\"></div></div>\n    <div><label>Custom bore (in)</label><input id=\"bc-boreC\" type=\"number\" step=\"0.001\" value=\"0.9375\" disabled></div>\n  </div>\n</section>\n\n<section class=\"card\">\n  <h2>Front brakes</h2>\n  <div class=\"grid\">\n    <div class=\"full\"><label>Caliper</label><select id=\"bc-fCal\"></select><div class=\"note\" id=\"bc-fNote\"></div></div>\n    <div class=\"full\" id=\"bc-fCustom\" hidden><label>Piston diameters (mm, comma-separated)</label><input id=\"bc-fPist\" value=\"42,42\">\n      <div class=\"note\">Opposed (fixed) caliper: enter one side's pistons only. Floating caliper: enter every piston.</div></div>\n    <div><label>Rotor</label><select id=\"bc-fRot\"></select></div>\n    <div><label>Custom rotor (in)</label><input id=\"bc-fRotC\" type=\"number\" step=\"0.01\" value=\"13\" disabled></div>\n    <div><label>Pad height (mm)</label><input id=\"bc-fPad\" type=\"number\" value=\"55\"></div>\n    <div><label>Pad friction (\u03bc)</label><input id=\"bc-muF\" type=\"number\" step=\"0.01\" value=\"0.45\"></div>\n  </div>\n</section>\n\n<section class=\"card\">\n  <h2>Rear brakes</h2>\n  <div class=\"grid\">\n    <div class=\"full\"><label>Caliper</label><select id=\"bc-rCal\"></select><div class=\"note\" id=\"bc-rNote\"></div></div>\n    <div class=\"full\" id=\"bc-rCustom\" hidden><label>Piston diameters (mm, comma-separated)</label><input id=\"bc-rPist\" value=\"38\"></div>\n    <div><label>Rotor</label><select id=\"bc-rRot\"></select></div>\n    <div><label>Custom rotor (in)</label><input id=\"bc-rRotC\" type=\"number\" step=\"0.01\" value=\"11.65\" disabled></div>\n    <div><label>Pad height (mm)</label><input id=\"bc-rPad\" type=\"number\" value=\"38\"></div>\n    <div><label>Pad friction (\u03bc)</label><input id=\"bc-muR\" type=\"number\" step=\"0.01\" value=\"0.45\"></div>\n    <div class=\"full note\">A bigger rotor on the same caliper adds rear leverage, exactly like a bigger piston. A slightly lower-friction rear pad is the easiest way to pull bias back forward.</div>\n  </div>\n</section>\n\n<section class=\"card\">\n  <h2>Proportioning valve</h2>\n  <div class=\"grid\">\n    <div class=\"full\"><label class=\"toggle\"><input id=\"bc-vOn\" type=\"checkbox\"> Adjustable valve in the rear line</label></div>\n    <div><label>Knee point (psi)</label><input id=\"bc-knee\" type=\"number\" step=\"10\" value=\"500\"></div>\n    <div><label>Slope above knee</label><input id=\"bc-slope\" type=\"number\" step=\"0.01\" value=\"0.43\">\n      <div class=\"note\">0.43 \u2248 a typical adjustable valve's maximum cut (about 57%).</div></div>\n    <div class=\"full\"><label class=\"toggle\"><input id=\"bc-autoK\" type=\"checkbox\" checked> Auto-set the knee to the suggested starting point</label></div>\n    <div class=\"full note\"><b>What the knee is:</b> the pressure where the valve starts cutting. Below the knee the rears get full master cylinder pressure. Above it they get only the slope's share of each extra psi. A lower knee means less rear brake.</div>\n  </div>\n</section>\n\n<section class=\"card\">\n  <h2>Driver</h2>\n  <div class=\"grid\">\n    <div><label>Hard, repeatable push (lb)</label><input id=\"bc-push\" type=\"number\" value=\"95\">\n      <div class=\"note\">Not a one-time max. Fit drivers usually design for lockup around 90\u2013110 lb.</div></div>\n    <div><label>&nbsp;</label><label class=\"toggle\"><input id=\"bc-abs\" type=\"checkbox\"> Car has working ABS</label></div>\n  </div>\n</section>\n\n<div class=\"bc-go\"><button type=\"button\" class=\"btn orange\" id=\"bc-go\">Calculate</button><span class=\"note\" id=\"bc-stale\" hidden>Inputs changed. Press Calculate to update the results.</span></div>\n\n<section class=\"card\" id=\"bc-results\">\n  <h2>Results</h2>\n  <div class=\"kpis\">\n    <div class=\"kpi\"><div class=\"t\">Hardware bias</div><div class=\"v\" id=\"bc-kBias\">\u2013</div><div class=\"s\">front, at equal pressure</div></div>\n    <div class=\"kpi\"><div class=\"t\">Pedal to lock</div><div class=\"v\" id=\"bc-kPedal\">\u2013</div><div class=\"s\" id=\"bc-kPedalS\">first axle to lock</div></div>\n    <div class=\"kpi\"><div class=\"t\">Lockup pressure</div><div class=\"v\" id=\"bc-kPsi\">\u2013</div><div class=\"s\" id=\"bc-kPsiS\"></div></div>\n    <div class=\"kpi\"><div class=\"t\">Braking used</div><div class=\"v\" id=\"bc-kEff\">\u2013</div><div class=\"s\">of tire grip at first lock</div></div>\n  </div>\n  <div class=\"barwrap\">\n    <div class=\"bar\" id=\"bc-biasBar\"><div class=\"mark\" id=\"bc-mHw\" style=\"background:#fff\"></div><div class=\"mark\" id=\"bc-mIdeal\" style=\"background:var(--orange)\"></div></div>\n    <div class=\"barlbl\"><span>55% front</span><span>Target 70\u201375%</span><span>85% front</span></div>\n    <div class=\"legend\"><span style=\"--c:#fff\">Your hardware bias</span><span style=\"--c:var(--orange)\">Ideal at your grip (dynamic)</span></div>\n  </div>\n  <div class=\"verdicts\" id=\"bc-verdicts\"></div>\n  <svg id=\"bc-chart\" viewBox=\"0 0 360 300\" style=\"width:100%;max-width:560px;margin-top:14px;display:block\"></svg>\n  <div class=\"legend\"><span style=\"--c:var(--orange)\">Ideal braking curve</span><span style=\"--c:#fff\">Your setup</span><span style=\"--c:#ff5a5a\">Front lock line</span><span style=\"--c:#6fb2ff\">Rear lock line</span></div>\n  <details><summary>Bias targets and how to read this</summary>\n    <p><b>Hardware bias</b> is the front share of brake torque at equal line pressure, before any valve. A factory SN95 GT is about 73/27 per <a href=\"https://stangnet.com/mustang-forums/goto/post?id=9266315\" target=\"_blank\" rel=\"noopener\">Maximum Motorsports' bias chart</a>, and forum builders generally call 70\u201375% front ideal for these cars. One <a href=\"https://trackmustangsonline.com/threads/rinerautomotives-cam-t-mustang.17844/page-13\" target=\"_blank\" rel=\"noopener\">CAM-T SN95 build</a> runs about 70/30 with ATS-style fronts and a 13.8\" rear rotor on the factory caliper.</p>\n    <p><b>Ideal (dynamic)</b> is the front share the tires can actually use at your grip level, after weight transfer. It's higher than the hardware number, so most cars need a proportioning valve to close the gap at the limit.</p>\n    <p>An adjustable valve can only <i>reduce</i> rear pressure. Ford Performance's valve adjusts its knee from 100\u20131000 psi. Below about 68% hardware bias you're leaning on the valve. Below about 65% most valves run out. Above about 78% the rear is underused, and no valve can add it back.</p>\n    <p>Set it up by the old rule: adjust until the fronts lock just before the rears. Better yet, put gauges on a front and a rear bleeder.</p>\n  </details>\n  <details><summary>Assumptions</summary>\n    <p>Brake torque = 2 \u00d7 pad \u03bc \u00d7 line pressure \u00d7 clamp area \u00d7 effective radius (rotor radius minus half the pad height). Lockup is when an axle's brake force exceeds grip \u00d7 its dynamic load. Tire rolling radius is about 97% of its unloaded radius. Piston sizes come from factory and manufacturer specs. Calipers marked (unconfirmed) rely on forum posts or a size that varies by build, so measure yours. Expect \u00b110\u201315%. This is a starting point for gauge testing, not a substitute for it.</p>\n  </details>\n</section>\n</main>\n<p class=\"note full\" style=\"grid-column:1/-1\">Estimates only. Brakes are safety-critical: verify with line pressure gauges and test in a safe area before driving on the street.</p>\n";
const $=id=>document.getElementById("bc-"+id);
const fmt=(x,d=0)=>x==null||!isFinite(x)?"–":x.toFixed(d);
function fillSel(sel,items,fn){sel.innerHTML="";items.forEach((it,i)=>{const o=document.createElement("option");o.value=i;o.textContent=fn(it);sel.appendChild(o);});}
fillSel($("fCal"),FRONTS,x=>x.name); fillSel($("rCal"),REARS,x=>x.name);
const rotOpts=[...ROTORS.map(r=>r+"\""),"Custom…"];
fillSel($("fRot"),rotOpts,x=>x); fillSel($("rRot"),rotOpts,x=>x);
fillSel($("bore"),[...BORES.map(b=>b[0]),"Custom…"],x=>x);
function setRot(selId,cId,val){const i=ROTORS.indexOf(val); if(i>=0){$(selId).value=i;$(cId).disabled=true;} else {$(selId).value=ROTORS.length;$(cId).disabled=false;$(cId).value=val;}}
function boreNote(){const v=$("bore").value==BORES.length?num("boreC"):BORES[$("bore").value][1];const r=(0.9375/v)**2, d=Math.round(Math.abs(r-1)*100), el=$("boreNote");el.textContent=(d<2?"Same pedal travel as 15/16\".":"About "+d+"% "+(r>1?"more":"less")+" pedal travel than 15/16\", for "+Math.round(Math.abs(1/r-1)*100)+"% "+(r>1?"less":"more")+" push.")+(v<0.93?" Fox units are made for rear drums. With big multi-piston calipers the pedal can get long and soft, so check travel before you trust it.":"");}
function applyCal(side){
  const list=side==="f"?FRONTS:REARS, c=list[$(side+"Cal").value];
  $(side+"Custom").hidden=c.id!=="custom";
  if(c.id!=="custom") $(side+"Pist").value=c.pistons.join(",");
  $(side+"Pad").value=c.pad; setRot(side+"Rot",side+"RotC",c.rotor);
  const nt=$(side+"Note"); nt.textContent=c.note+(c.id!=="custom"?` · clamp area ${clampArea(c.pistons).toFixed(2)} in²`:"");
  if(c.check){const w=document.createElement("span");w.className="bc-check";w.textContent="Unconfirmed sizes: "+c.check+". ";nt.prepend(w);}
}
$("fCal").value=FRONTS.findIndex(x=>x.id==="s550gt"); $("rCal").value=REARS.findIndex(x=>x.id==="s550r");
applyCal("f"); applyCal("r"); $("bore").value=2; boreNote(); $("muR").value=0.38; $("vOn").checked=true;
$("fCal").onchange=()=>{applyCal("f");stale()}; $("rCal").onchange=()=>{applyCal("r");stale()};
["fRot","rRot"].forEach(id=>$(id).onchange=()=>{$(id+"C").disabled=$(id).value!=ROTORS.length;stale()});
$("bore").onchange=()=>{$("boreC").disabled=$("bore").value!=BORES.length;boreNote();stale()};
$("boreC").addEventListener("input",boreNote);
$("assist").onchange=()=>{const a=$("assist").value;
  if(a==="manual"){$("gain").value=1;$("ratio").value=5.32;$("gain").disabled=true;}
  else{$("gain").disabled=false;$("gain").value=a==="vac"?3:6;$("ratio").value=3.8;} stale();};
$("gain").disabled=true;
root.querySelectorAll("[data-ratio]").forEach(ch=>ch.onclick=()=>{$("ratio").value=ch.dataset.ratio;stale()});
root.querySelectorAll("input").forEach(el=>el.addEventListener("input",stale));
$("autoK").onchange=()=>{$("knee").disabled=$("autoK").checked;stale()}; $("knee").disabled=true;
function num(id){return parseFloat($(id).value)}
function pist(id){return $(id).value.split(/[,\s]+/).map(parseFloat).filter(x=>x>0)}
function calc(){
  const fC=FRONTS[$("fCal").value], rC=REARS[$("rCal").value];
  const fP=fC.id==="custom"?pist("fPist"):fC.pistons, rP=rC.id==="custom"?pist("rPist"):rC.pistons;
  const rotF=$("fRot").value==ROTORS.length?num("fRotC"):ROTORS[$("fRot").value];
  const rotR=$("rRot").value==ROTORS.length?num("rRotC"):ROTORS[$("rRot").value];
  const bore=$("bore").value==BORES.length?num("boreC"):BORES[$("bore").value][1];
  const tw=num("tw"),ta=num("ta"),tr=num("tr");
  const Rt=((tr*25.4+2*tw*ta/100)/2/25.4)*0.97;
  const c={Af:clampArea(fP),Ar:clampArea(rP),rotF,rotR,padF:num("fPad"),padR:num("rPad"),muF:num("muF"),muR:num("muR"),
    W:num("W"),fs:num("fs")/100,h:num("h"),L:num("L"),Rt,mu:num("mu"),ratio:num("ratio"),gain:$("assist").value==="manual"?1:num("gain"),
    bore,valve:{on:$("vOn").checked,knee:num("knee"),slope:num("slope")},push:num("push")};
  if(Object.values(c).some(v=>typeof v==="number"&&!(v>0))&&!(c.muR>=0)) return;
  let s=solve(c); const abs=$("abs").checked;
  if($("autoK").checked){const sug=s.tune.status==="ok"?1000:(s.tune.status==="no"?0:Math.max(0,s.tune.knee));
    if(num("knee")!==sug){$("knee").value=sug;c.valve.knee=sug;s=solve(c);}}
  $("kBias").textContent=fmt(s.hwBias*100,1)+"%";
  $("kPedal").textContent=fmt(s.pedalFirst)+" lb";
  $("kPedalS").textContent=(s.first==="front"?"fronts":"rears")+" lock first · "+fmt(s.psiPerLb,1)+" psi per lb";
  $("kPsi").textContent=fmt(s.pFirst)+" psi";
  $("kPsiS").textContent="front lock "+fmt(s.lock.pf)+" · rear "+(s.lock.pr==null?"never":fmt(s.lock.pr))+" (MC psi)";
  $("kEff").textContent=fmt(Math.min(1,s.eff)*100)+"%";
  const pos=x=>Math.max(0,Math.min(100,(x*100-55)/30*100))+"%";
  $("mHw").style.left=pos(s.hwBias); $("mIdeal").style.left=pos(s.idealBias);
  const V=[];
  const add=(cls,txt)=>V.push(`<div class="verdict"><div class="dot ${cls}"></div><div>${txt}</div></div>`);
  // bias
  const hb=fmt(s.hwBias*100,1)+"%";
  if(s.hwBias<0.65) add("bad",`Hardware bias ${hb} front is very rear-heavy. Most adjustable valves can't pull it back. Use a smaller rear caliper or rotor, or a lower-friction rear pad.`);
  else if(s.hwBias<0.70) add("warn",`Hardware bias ${hb} front is a bit rear-leaning, under the 70–75% most SN95 setups use. It works if the valve does part of the work.`);
  else if(s.hwBias<=0.76) add("good",`Hardware bias ${hb} front is in the 70–75% range where most SN95 setups that work end up.`);
  else if(s.hwBias<=0.80) add("info",`Hardware bias ${hb} front is front-leaning. It's stable, with a little rear braking left unused. A valve is only for fine-tuning.`);
  else add("warn",`Hardware bias ${hb} front is front-heavy. The rears are underused, and a valve can't add rear pressure. Go to a bigger rear brake if you want more.`);
  // tunability
    if(s.tune.status==="ok") add("good","The fronts lock first with no valve needed. A valve is optional, for fine-tuning.");
  else if(s.tune.status==="valve"){add("good",`Tunable with an adjustable rear valve. Start the knee around <b>${s.tune.knee} psi</b>, so the fronts lock just before the rears.`);}
  else if(s.tune.status==="marginal"){add("warn",`Only barely tunable. It needs a knee around ${s.tune.knee} psi, which is at or below the bottom of most valves' range. Try a lower-friction rear pad or a smaller rear.`);}
  else add("bad","Not tunable with a typical adjustable valve. The rears lock first even at maximum cut. Reduce rear brake torque: smaller piston, smaller rotor, or lower-friction pad.");
  if(c.valve.on || s.tune.status!=="ok"){
    if(s.first==="rear") add("bad",`With the current settings the <b>rears lock first</b> at ${fmt(s.lock.pr)} psi. That's spin risk on a non-ABS car.`);
  }
  // driver
  const pct=s.pushPct*100;
  const pctShow=pct<100?Math.min(pct,99.4):(pct<110?Math.min(pct,109.4):pct); // never round "under" up to the next band
  if(abs){
    if(pct>=110) add("good",`At ${fmt(c.push)} lb you make ${fmt(s.pushPsi)} psi, ${fmt(pctShow)}% of lockup, so you reach ABS with margin.`);
    else if(pct>=100) add("warn",`At ${fmt(c.push)} lb you make ${fmt(s.pushPsi)} psi, just ${fmt(pctShow)}% of lockup. ABS will barely engage. Try a smaller bore.`);
    else add("bad",`At ${fmt(c.push)} lb you make ${fmt(s.pushPsi)} psi, only ${fmt(pctShow)}% of lockup. You can't reach ABS, so you're leaving grip unused. Try a smaller bore or more assist.`);
  } else {
    if(pct>=85&&pct<=100) add("good",`At ${fmt(c.push)} lb you make ${fmt(s.pushPsi)} psi, ${fmt(pctShow)}% of lockup. That's the sweet spot: a full push stays just under lockup.`);
    else if(pct>100) add("warn",`At ${fmt(c.push)} lb you make ${fmt(s.pushPsi)} psi, ${fmt(pctShow)}% of lockup. A full push will lock the ${s.first}s, so the driver has to modulate. A bigger bore gives more room.`);
    else add("bad",`At ${fmt(c.push)} lb you make ${fmt(s.pushPsi)} psi, only ${fmt(pctShow)}% of lockup. The driver can't reach the limit. Try a smaller bore, more pedal ratio or assist, or bigger front pistons.`);
  }
  $("verdicts").innerHTML=V.join("");
  draw(c,s);
  return {c,s};
}
function draw(c,s){
  const svg=$("chart"), W=360,H=300,ml=40,mb=34,mt=10,mr=10;
  const xmax=Math.max(1.3,c.mu*1.1), ymax=0.5;
  const X=v=>ml+v/xmax*(W-ml-mr), Y=v=>H-mb-v/ymax*(H-mb-mt);
  let g="";
  for(let i=0;i<=xmax+1e-9;i+=0.2){g+=`<line x1="${X(i)}" y1="${Y(0)}" x2="${X(i)}" y2="${Y(ymax)}" style="stroke:var(--line)"/><text x="${X(i)}" y="${H-mb+14}" text-anchor="middle">${i.toFixed(1)}</text>`;}
  for(let j=0;j<=ymax+1e-9;j+=0.1){g+=`<line x1="${X(0)}" y1="${Y(j)}" x2="${X(xmax)}" y2="${Y(j)}" style="stroke:var(--line)"/><text x="${ml-6}" y="${Y(j)+4}" text-anchor="end">${j.toFixed(1)}</text>`;}
  g+=`<text x="${(ml+W-mr)/2}" y="${H-4}" text-anchor="middle">Front braking force (g)</text><text transform="translate(11 ${(H-mb)/2}) rotate(-90)" text-anchor="middle">Rear braking (g)</text>`;
  const k=c.h/c.L; let ideal="";
  for(let a=0;a<=1.6;a+=0.02){const x=a*(c.fs+a*k), y=a*(1-c.fs-a*k); if(x>xmax||y<0)break; ideal+=(ideal?"L":"M")+X(x)+" "+Y(y);}
  g+=`<path d="${ideal}" fill="none" style="stroke:var(--orange)" stroke-width="2.5"/>`;
  // front lock line: x(1-mu k) - mu k y = mu fs  -> x = (mu fs + mu k y)/(1-mu k)
  const mu=c.mu, fx=y=>(mu*c.fs+mu*k*y)/(1-mu*k);
  g+=`<path d="M${X(fx(0))} ${Y(0)}L${X(fx(ymax))} ${Y(ymax)}" style="stroke:#d64545" stroke-dasharray="5 4" stroke-width="1.5"/>`;
  // rear lock line: y(1+mu k) = mu(1-fs) - mu k x
  const ry=x=>(mu*(1-c.fs)-mu*k*x)/(1+mu*k);
  g+=`<path d="M${X(0)} ${Y(ry(0))}L${X(xmax)} ${Y(Math.max(-1,ry(xmax)))}" style="stroke:#3d7fb8" stroke-dasharray="5 4" stroke-width="1.5"/>`;
  const pEnd=s.pFirst; let path="";
  for(let p=0;p<=pEnd;p+=Math.max(1,pEnd/80)){const pr=(!c.valve.on||p<=c.valve.knee)?p:c.valve.knee+c.valve.slope*(p-c.valve.knee);
    path+=(path?"L":"M")+X(s.kF*p/c.W)+" "+Y(s.kR*pr/c.W);}
  g+=`<path d="${path}" fill="none" style="stroke:var(--ink)" stroke-width="2.5"/>`;
  const pr=(!c.valve.on||pEnd<=c.valve.knee)?pEnd:c.valve.knee+c.valve.slope*(pEnd-c.valve.knee);
  g+=`<circle cx="${X(s.kF*pEnd/c.W)}" cy="${Y(s.kR*pr/c.W)}" r="5" fill="${s.first==="front"?"#d64545":"#3d7fb8"}" style="stroke:var(--paper)"/>`;
  svg.innerHTML=`<rect x="0" y="0" width="${W}" height="${H}" fill="transparent"/>`+g;
}
function stale(){ $("results").classList.add("is-stale"); $("stale").hidden=false; }
function fresh(){ $("results").classList.remove("is-stale"); $("stale").hidden=true; }

// Combo tracking: one anonymous row per Calculate press (Supabase, Hit It HQ).
// No names, IPs or cookies; SID is a random id for this page visit only.
const SB_URL="https://fwikgcxmdibizkconcok.supabase.co", SB_KEY="sb_publishable_6SQxrwoYjR0RLzQ6x_KpRw_8TScfGpU";
const SID=(()=>{let id=null;try{id=sessionStorage.getItem("hia_sid");}catch(e){}
  if(!id){id=((window.crypto&&crypto.randomUUID)?crypto.randomUUID():(Math.random().toString(36).slice(2)+Date.now().toString(36))).slice(0,36);try{sessionStorage.setItem("hia_sid",id);}catch(e){}}
  return id;})();
const PAGE=/brake-calculator/.test(location.pathname)?"calculator":(/manual-brake/.test(location.pathname)?"blog":"other");
let OWNER=false;try{OWNER=localStorage.getItem("hia_owner")==="1";}catch(e){}
const LOG_ON=!OWNER&&(/(^|\.)hititautosport\.com$/.test(location.hostname)||/[?&]bclogtest\b/.test(location.search));
let lastKey="";
function rng(v,a,b,d){ return (typeof v==="number"&&isFinite(v)&&v>=a&&v<=b)?+v.toFixed(d):null; }
function logRun(r){
  if(!LOG_ON||!r) return;
  try{
    const c=r.c, s=r.s, fC=FRONTS[$("fCal").value], rC=REARS[$("rCal").value];
    const row={
      front_id:fC.id, front_pistons:fC.id==="custom"?$("fPist").value.slice(0,40):null, front_rotor:rng(c.rotF,8,20,2),
      rear_id:rC.id, rear_pistons:rC.id==="custom"?$("rPist").value.slice(0,40):null, rear_rotor:rng(c.rotR,8,20,2),
      bore_in:rng(c.bore,0.5,1.5,4), assist:$("assist").value, pedal_ratio:rng(c.ratio,1,12,2),
      valve_on:!!c.valve.on, abs:$("abs").checked, push_lb:rng(c.push,0,400,1),
      tire:(`${$("tw").value}/${$("ta").value}/${$("tr").value}`).slice(0,20),
      hw_bias:rng(s.hwBias,0,1,4), pedal_to_lock:rng(s.pedalFirst,0,100000,1), tune_status:String(s.tune.status).slice(0,12)
    };
    const key=JSON.stringify(row); if(key===lastKey) return; lastKey=key;
    row.session_id=SID; row.page=PAGE;
    fetch(SB_URL+"/rest/v1/brake_calc_runs",{method:"POST",keepalive:true,
      headers:{"apikey":SB_KEY,"Content-Type":"application/json","Prefer":"return=minimal"},body:JSON.stringify(row)}).catch(()=>{});
  }catch(e){}
}
$("go").onclick=()=>{ const r=calc(); if(!r) return; fresh(); logRun(r);
  const res=$("results"), top=res.getBoundingClientRect().top;
  if(top>window.innerHeight*0.6||top<0) res.scrollIntoView({behavior:"smooth",block:"start"}); };

calc();

})();
