/* Geometry check for the rear suspension calculator. Run: node tests/rear-calc.test.js
   rear-calc-reference.json holds answers from a separate model that shares no code with the calculator:
   anti-squat from a force balance on the axle and body, roll center and roll steer from the 3D link constraints. */
const fs=require('fs'),path=require('path'),os=require('os');
const src=fs.readFileSync(path.join(__dirname,'../assets/rear-calc.js'),'utf8');
const tmp=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'rc-')),'core.js');
fs.writeFileSync(tmp,src.slice(src.indexOf('// ===== Core math'),src.indexOf('// ===== UI =====')));
const m=require(tmp),ref=JSON.parse(fs.readFileSync(path.join(__dirname,'rear-calc-reference.json'),'utf8'));let bad=0;
for(const r of ref){m.S=Object.assign(m.cp(m.D),r.S);const c=m.calc(r.s);
 // the 5-link number is a best-fit split between arms that fight, so it gets a little more room
 const T=[['fore-aft',c.k.dx,r.dx,.001],['pinion',c.pin,r.pin,.002],['anti-squat',c.as,r.AS,Math.max(.5,Math.abs(r.AS)*.005)],['roll center',c.p.rc,r.rc,r.S.loc==='ph'?.7:.15],['roll steer',c.rs,r.rs,.01]];
 for(const[n,v,w,t]of T)if(!(Math.abs(v-w)<=t)){bad++;console.log('FAIL',r.car,'at',r.s,n,v,'expected',w)}}
(async()=>{m.S=m.cp(m.D);const r=await m.autoFix(),f=r.c1.filter(x=>!x.info&&!x.ok).map(x=>x.id);if(f.length){bad++;console.log('FAIL auto fix on the factory car misses',f.join())}
 console.log(bad?bad+' failed':ref.length+' positions and Auto fix pass');process.exit(bad?1:0)})();
