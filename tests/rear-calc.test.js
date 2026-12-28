/* Geometry check for the rear suspension calculator. Run: node tests/rear-calc.test.js
   rear-calc-reference.json holds answers from a separate model that shares no code with the calculator:
   anti-squat from a force balance on the axle and body, roll center and roll steer from the 3D link constraints. */
const fs=require('fs'),path=require('path'),os=require('os');
const src=fs.readFileSync(path.join(__dirname,'../assets/rear-calc.js'),'utf8');
const tmp=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'rc-')),'core.js');
fs.writeFileSync(tmp,src.slice(src.indexOf('// ===== Core math'),src.indexOf('// ===== UI =====')));
const m=require(tmp),ref=JSON.parse(fs.readFileSync(path.join(__dirname,'rear-calc-reference.json'),'utf8'));let bad=0;
for(const r of ref){m.S=Object.assign(m.cp(m.D),{ups:24},r.S);const c=m.calc(r.s);
 // the 5-link number is a best-fit split between arms that fight, so it gets a little more room
 const T=[['fore-aft',c.k.dx,r.dx,.001],['pinion',c.pin,r.pin,.002],['anti-squat',c.as,r.AS,Math.max(.5,Math.abs(r.AS)*.005)],['roll center',c.p.rc,r.rc,r.S.loc==='ph'?.7:.15],['roll steer',c.rs,r.rs,.01]];
 for(const[n,v,w,t]of T)if(!(Math.abs(v-w)<=t)){bad++;console.log('FAIL',r.car,'at',r.s,n,v,'expected',w)}}
// 5-link: picking it loads the Steeda numbers, going back restores the factory ones, and measured numbers are left alone
const near=(n,v,w,t)=>{if(!(Math.abs(v-w)<=t)){bad++;console.log('FAIL 5-link',n,v,'expected',w)}};
{const o=m.cp(m.D);m.S=o;m.startKit(o,'f4','ph');o.loc='ph';const c=m.calc(0);near('upper length',m.len3('u'),12,.01);near('roll center',c.p.rc,10,.01);near('anti-squat',c.as,81.5,3);
 for(const[h,as]of[[16,98],[17,65]]){m.S=Object.assign(m.cp(o),{ucz:h,ucx:.5+Math.sqrt(144-(18.75-h)**2)});near('Steeda range at '+h,m.calc(0).as,as,2)}
 m.S=o;m.startKit(o,'ph','f4');o.loc='f4';for(const k in m.D)if(typeof m.D[k]==='number')near('back to '+k,o[k],m.D[k],1e-6);
 const q=m.cp(m.D);q.uaz=17;q.R=12.5;m.startKit(q,'f4','ph');near('keeps measured',q.uaz,17,0);near('bar follows ride height',q.phAz,10.75,1e-6)}
// torque arm: matches Maximum Motorsports' 110% on a car an inch down and 130% at stock height, and swaps cleanly with the 5-link
{const o=m.cp(m.D);m.startKit(o,'f4','ph');m.startKit(o,'ph','ta');o.loc='ta';m.S=o;near('TA lowered',m.calc(0).as,110,4);near('TA roll center',m.calc(0).p.rc,7,.01);
 m.S=Object.assign(m.cp(o),{lcz:o.lcz+1,ucz:o.ucz+1,hcg:o.hcg+1});near('TA stock',m.calc(0).as,130,4);
 m.startKit(o,'ta','ph');near('TA to 5-link',o.phLen,41,0);m.startKit(o,'ph','f4');for(const k in m.D)if(typeof m.D[k]==='number')near('TA round trip '+k,o[k],m.D[k],1e-6)}
(async()=>{m.S=m.cp(m.D);const r=await m.autoFix(),f=r.c1.filter(x=>!x.info&&!x.ok).map(x=>x.id);if(f.length){bad++;console.log('FAIL auto fix on the factory car misses',f.join())}
 console.log(bad?bad+' failed':ref.length+' positions and Auto fix pass');process.exit(bad?1:0)})();
