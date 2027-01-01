/* Geometry check for the rear suspension calculator. Run: node tests/rear-calc.test.js
   rear-calc-reference.json holds answers from a separate model that shares no code with the calculator:
   anti-squat from a force balance on the axle and body, roll center and roll steer from the 3D link constraints. */
const fs=require('fs'),path=require('path'),os=require('os');
const src=fs.readFileSync(path.join(__dirname,'../assets/rear-calc.js'),'utf8');
const tmp=path.join(fs.mkdtempSync(path.join(os.tmpdir(),'rc-')),'core.js');
fs.writeFileSync(tmp,src.slice(src.indexOf('// ===== Core math'),src.indexOf('// ===== UI =====')));
const m=require(tmp),ref=JSON.parse(fs.readFileSync(path.join(__dirname,'rear-calc-reference.json'),'utf8'));let bad=0;
for(const r of ref){m.S=Object.assign(m.cp(m.D),{ups:24,phx:0},r.S);const c=m.calc(r.s);
 // the 5-link number is a best-fit split between arms that fight, so it gets a little more room
 const T=[['fore-aft',c.k.dx,r.dx,.001],['pinion',c.pin,r.pin,.002],['anti-squat',c.as,r.AS,Math.max(.5,Math.abs(r.AS)*.005)],['roll center',c.p.rc,r.rc,r.S.loc==='ph'?.7:.15],['roll steer',c.rs,r.rs,.01]];
 for(const[n,v,w,t]of T)if(!(Math.abs(v-w)<=t)){bad++;console.log('FAIL',r.car,'at',r.s,n,v,'expected',w)}}
// 5-link: picking it loads the Steeda numbers, going back restores the factory ones, and measured numbers are left alone
const near=(n,v,w,t)=>{if(!(Math.abs(v-w)<=t)){bad++;console.log('FAIL 5-link',n,v,'expected',w)}};
{const o=m.cp(m.D);m.S=o;m.startKit(o,'f4','ph');o.loc='ph';const c=m.calc(0);near('upper length',m.len3('u'),12,.01);near('roll center',c.p.rc,10,.5);near('bar height',m.phb(0).rc,10,.01);near('anti-squat',c.as,81.5,3);
 for(const[h,as]of[[16,98],[17,65]]){m.S=Object.assign(m.cp(o),{ucz:h,ucx:.5+Math.sqrt(144-(18.75-h)**2)});near('Steeda range at '+h,m.calc(0).as,as,2)}
 m.S=o;m.startKit(o,'ph','f4');o.loc='f4';for(const k in m.D)if(typeof m.D[k]==='number')near('back to '+k,o[k],m.D[k],1e-6);
 const q=m.cp(m.D);q.uaz=17;q.R=12.5;m.startKit(q,'f4','ph');near('keeps measured',q.uaz,17,0);near('bar follows ride height',q.phAz,10.75,1e-6)}
// torque arm: matches Maximum Motorsports' 110% on a car an inch down and 130% at stock height, and swaps cleanly with the 5-link
{const o=m.cp(m.D);m.startKit(o,'f4','ph');m.startKit(o,'ph','ta');o.loc='ta';m.S=o;near('TA lowered',m.calc(0).as,110,4);near('TA roll center',m.calc(0).p.rc,7,.2);near('TA bar height',m.phb(0).rc,7,.01);
 m.S=Object.assign(m.cp(o),{lcz:o.lcz+1,ucz:o.ucz+1,hcg:o.hcg+1});near('TA stock',m.calc(0).as,130,4);
 m.startKit(o,'ta','ph');near('TA to 5-link',o.phLen,41,0);m.startKit(o,'ph','f4');for(const k in m.D)if(typeof m.D[k]==='number')near('TA round trip '+k,o[k],m.D[k],1e-6)}
// ride height: a lowered car's arms, pinion and panhard must match the original car at that much travel, for every layout
for(const l of['f4','ph','p3','wa','wc','ta'])for(const h of[-1.5,-.5,1]){const o=Object.assign(m.cp(m.D),m.EX[l]?m.EX[l][1]:{});m.S=o;const L=m.len3('l'),U=m.len3('u'),p0=m.calc(-h).pin,dx0=m.calc(-h).k.dx,want=[-2,0,2].map(s=>{const c=m.calc(s-h);return[c.pin-p0,c.k.dx-dx0,c.k.ta||!c.p.span?0:c.p.span]});
 const n=m.toHeight(o,o,h);m.S=n;near(l+' lower length',m.len3('l'),L,1e-6);if(l!=='ta')near(l+' upper length',m.len3('u'),U,1e-6);near(l+' body bolt',n.lcz,o.lcz+h,1e-6);near(l+' CG',n.hcg,o.hcg+h,1e-9);
 [-2,0,2].forEach((s,i)=>{const c=m.calc(s);near(l+' pinion at '+s,c.pin,want[i][0],1e-5);near(l+' fore-aft at '+s,c.k.dx,want[i][1],1e-5);if(want[i][2])near(l+' panhard at '+s,c.p.span,want[i][2],2e-3)});
 const b=m.toHeight(n,o,0);for(const k in m.D)if(typeof m.D[k]==='number')near(l+' back to '+k,b[k],o[k],1e-6);
 const mv=Object.assign(m.cp(o),{ucz:o.ucz+1}),q=m.toHeight(mv,o,h),ref=m.toHeight(o,o,h);near(l+' moved bolt stays moved',q.ucz-ref.ucz,1,1e-9);near(l+' other bolts stay put',q.laz-ref.laz,0,1e-9);
 const g=m.heightForAngle(o,o,m.upAng(n));near(l+' height for angle',g.h,h,.07)}
// Watts link, checked against the 3D view's own link solver (it only knows "the pivot can't move sideways"): roll the axle a
// hair and see what height it turns about and how much it steers. Pivot over the axle, and 6.5" behind it.
// The 5-link gets the same extra room as it does with a panhard: its arms fight in roll, so the solver splits the difference.
{const t=fs.readFileSync(path.join(__dirname,'../assets/rear-3d.js'),'utf8'),i=t.indexOf('let PHX='),j=t.indexOf('let LAY=layout()');
 const K=new Function('S','phb',t.slice(i,j)+';return{kin,layout,rot}');
 for(const l of['ph','p3','ta'])for(const wl of[1,2])for(const wpx of[0,6.5])for(const z of[9,13]){const o=Object.assign(m.cp(m.D),m.EX[l][1],{wl,wpz:z,wpx});m.S=o;const k=K(o,m.phb),C=k.layout();
  for(const s of[-2,0,1.5]){const d=.02,h=o.tr/2,a=k.kin(s-d,s+d,C).q,b=k.kin(s+d,s-d,C).q,e=k.kin(s,s,C).q,ro=(a[3]-b[3])/2,c=m.calc(s),n=l+' wl'+wl+' z'+z+' at '+s;
   near(n+' pushed sideways',e[2],0,1e-5);near(n+' roll center',e[1]-(a[2]-b[2])/2/ro-s,c.p.rc,l==='ph'?.7:.06);if(!wpx&&s===0)near(n+' rc rule',c.p.rc,z,1e-9);
   if(s===0){const st=q=>{const M=k.rot(q[3],q[4],q[5]);return Math.atan2(M[0][2],M[2][2])};near(n+' roll steer',Math.abs((st(a)-st(b))/2/ro),Math.abs(c.rs),.004)}}
  const n=m.toHeight(o,o,-1);near(l+' pivot after lowering',n.wpz,wl===1?z:z-1,wl===1?.35:1e-9);m.S=o;const c1=m.calc(1);m.S=n;near(l+' roll center after lowering',m.calc(0).p.rc,c1.p.rc,l==='ph'?.3:.25);m.S=o;const v=m.VARS().map(x=>x[0]);if(!v.includes('wpz')||v.includes('phCz')){bad++;console.log('FAIL Watts moves',v.join())}}}
// single center links must not start inside the diff, Tune must not put them there, and going back to the factory 4-link restores it
for(const l of['p3','wa']){const o=m.cp(m.D);if(!m.inDiff(Object.assign(m.cp(o),{loc:l}))){bad++;console.log('FAIL factory bolts should read as inside the diff',l)}
 m.startKit(o,'f4',l);o.loc=l;if(m.inDiff(o)){bad++;console.log('FAIL starts inside the diff',l)}m.startKit(o,l,'f4');for(const k in m.D)if(typeof m.D[k]==='number')near(l+' back to factory '+k,o[k],m.D[k],1e-6)}
// third link offset: the 3D solver must agree that it leaves pinion and roll steer alone
{const t=fs.readFileSync(path.join(__dirname,'../assets/rear-3d.js'),'utf8'),K=new Function('S','phb',t.slice(t.indexOf('let PHX='),t.indexOf('let LAY=layout()'))+';return{kin,layout,rot}');
 const at=u=>{const o=m.cp(m.D);m.startKit(o,'f4','p3');Object.assign(o,{loc:'p3',wl:1,wpz:12,uof:u});m.S=o;const k=K(o,m.phb),C=k.layout(),h=o.tr/2*Math.PI/180,y=q=>{const M=k.rot(q[3],q[4],q[5]);return Math.atan2(M[0][2],M[2][2])},a=k.kin(h,-h,C).q,b=k.kin(-h,h,C).q;return{rs:(y(a)-y(b))/(a[3]-b[3]),pin:k.kin(2,2,C).q[5]}};
 const c=at(0);for(const u of[-6,3,9]){const d=at(u);near('offset '+u+' roll steer',d.rs,c.rs,.003);near('offset '+u+' pinion',d.pin,c.pin,1e-6)}}
// panhard bar behind the axle: same check against the 3D view's solver
{const t=fs.readFileSync(path.join(__dirname,'../assets/rear-3d.js'),'utf8'),K=new Function('S','phb',t.slice(t.indexOf('let PHX='),t.indexOf('let LAY=layout()'))+';return{kin,layout}');
 for(const l of['ph','p3','ta'])for(const phx of[0,6.5,-4])for(const[c0,a0]of[[10,10],[13,11.5]]){const o=Object.assign(m.cp(m.D),m.EX[l][1],{phx,phCz:c0,phAz:a0,phLen:38,phY:19});m.S=o;const k=K(o,m.phb),C=k.layout();
  for(const s of[-2,0,2]){const d=.02,a=k.kin(s-d,s+d,C).q,b=k.kin(s+d,s-d,C).q,e=k.kin(s,s,C).q;near('panhard '+l+' '+phx+'\" behind, '+c0+'/'+a0+' at '+s,e[1]-(a[2]-b[2])/(a[3]-b[3])-s,m.calc(s).p.rc,l==='ph'?.7:.06)}}}
// targets: every default profile makes sense, and the ones that can't work are refused
for(const u in m.TGT0){const t=m.TGT0[u];if(m.tgtBad(t)){bad++;console.log('FAIL default targets',u,m.tgtBad(t))}
 for(const x of[{asLo:150,asHi:20},{pin:0},{pin:-5},{rcLo:20,rcHi:5},{icLo:80,icHi:80},{asLo:200,asHi:250},{asLo:NaN}])if(!m.tgtBad(Object.assign({},t,x))){bad++;console.log('FAIL impossible targets accepted',u,JSON.stringify(x))}}
// limits count from the measured car, and holes are real holes
{const o=m.cp(m.D);m.S=o;m.ORG=()=>o;const C=m.CFG;C.lim={laz:{lo:2,hi:0,st:1},ucz:{lo:.5,hi:.5}};C.lock=Object.assign({},C.lock);let n=0,mv=m.bestMoves();
 while(mv.length&&n++<80){const x=mv[0];m.S=Object.assign(m.cp(m.S),{[x.k]:x.S[x.k]});mv=m.bestMoves()}
 const legal=(t,S)=>{for(const k of['laz','lcz','lcx','uaz','ucz','ucx']){const d=S[k]-o[k],L=C.lim[k]||{};if(d<-(L.lo??C.mv)-1e-6||d>(L.hi??C.mv)+1e-6||(L.st&&Math.abs(d/L.st-Math.round(d/L.st))>1e-6)){bad++;console.log('FAIL limits',t,k,d)}}};
 legal('single moves',m.S);global.legal=legal;global.LO=o}
(async()=>{{const o=m.cp(m.D);m.startKit(o,'f4','p3');o.loc='p3';m.ORG=()=>o;m.CFG.lim={};for(const use of['drift','auto']){m.S=Object.assign(m.cp(o),{use});const q=await m.autoFix();console.log('3-link auto fix',use,'misses:',q.c1.filter(x=>!x.info&&!x.ok).map(x=>x.id).join()||'none');if(m.inDiff(q.S)){bad++;console.log('FAIL auto fix put the third link in the diff')}}
 m.CFG.lim={laz:{lo:2,hi:0,st:1},ucz:{lo:.5,hi:.5}};m.ORG=()=>LO;m.S=m.cp(LO);const r=await m.autoFix();legal('auto fix',r.S);m.CFG.lim={};m.S=m.cp(LO);m.ORG=()=>m.S;}
 m.S=m.cp(m.D);const r=await m.autoFix(),f=r.c1.filter(x=>!x.info&&!x.ok).map(x=>x.id);if(f.length){bad++;console.log('FAIL auto fix on the factory car misses',f.join())}
 console.log(bad?bad+' failed':ref.length+' positions and Auto fix pass');process.exit(bad?1:0)})();
