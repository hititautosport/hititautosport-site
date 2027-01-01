/* Hit It Autosport — Rear Suspension Calculator (solid axle rear geometry).
   Built from the phone app by build.py. Edit the app, then rebuild; don't hand-edit this file. */
(function(){
const SCROLLTOP=()=>{const s=document.getElementById('scroller');if(s)s.scrollTop=0;else window.scrollTo(0,0)};
// ===== Core math: geometry, checks, scoring, search. No DOM in this file. =====
const R2D=180/Math.PI,D2R=Math.PI/180;
const D={name:'My car',loc:'f4',use:'drift',wb:101.3,R:11.75,hcg:19.5,launch:.6,
 lax:-.5,laz:8.125,lcx:16.9,lcz:8.25,lsp:42.5,lspc:35.5,
 uax:-1.25,uaz:15.625,ucx:6.59,ucz:14.625,uya:13.25,uyc:22.875,ups:28,wsp:30,
 phSide:'pass',phY:19,phLen:36,phCz:15,phAz:13,
 lf:877,rf:877,lr:662,rr:661,tf:60.6,tr:59.1,ks_f:425,mr_f:.62,kb_f:250,ks_r:210,mr_r:.69,kb_r:0,rcF:2,lat:1.1,dsL:46,
 phx:6.5,// how far behind the axle center the panhard bar sits
 uof:0,// third link, inches off center: + passenger side, - driver side
 wl:0,wpz:12,wpx:6.5,// what holds the axle side to side on a 5-link, 3-link or torque arm: 0 panhard bar, 1 Watts link pivoting on the axle, 2 on the chassis. wpz = Watts pivot height, wpx = how far behind the axle center it sits
 rh:0,dh:0};// rh = base ride height (fender lip, 0 = not entered). dh = how far this setup sits above (+) or below (-) where it was measured.
// Measured factory SN95 4-link (editable in Settings)
const FACT0={loc:'f4',wb:101.3,R:11.75,tf:60.6,tr:59.1,lax:-.5,laz:8.125,lcx:16.9,lcz:8.25,lsp:42.5,lspc:35.5,uax:-1.25,uaz:15.625,ucx:6.59,ucz:14.625,uya:13.25,uyc:22.875,lf:877,rf:877,lr:662,rr:661,hcg:19.5,ks_r:210,mr_r:.69,kb_r:0};
const GEO=['R','lax','laz','lcx','lcz','lsp','lspc','uax','uaz','ucx','ucz','uya','uyc','ups','uof','wsp','phSide','phY','phLen','phCz','phAz','phx','wl','wpz','wpx','hcg','wb','mr_r','kb_r','ks_f','ks_r','kb_f','mr_f'];
const EX={
 ph:['5-link (Steeda) starting point',{loc:'ph',uax:.5,uaz:18.75,ucx:12.287,ucz:16.5,ups:28,phCz:10,phAz:10,phLen:41,phY:20.5,phSide:'drv',R:11.75}],
 p3:['3-link + panhard starting point',{loc:'p3',lax:.5,laz:8,lcx:18.17,lcz:9.67,lsp:40,lspc:40,uax:4,uaz:19,ucx:26,ucz:18,phCz:15,phAz:13,R:12.5,hcg:20}],
 wa:['Wishbone, point on axle, starting point',{loc:'wa',lax:.5,laz:8,lcx:18.17,lcz:9.67,lsp:40,lspc:40,uax:6,uaz:17,ucx:28,ucz:17,wsp:36,R:12.5,hcg:20}],
 wc:['Wishbone, point on chassis, starting point',{loc:'wc',lax:.5,laz:8,lcx:18.17,lcz:9.67,lsp:40,lspc:40,uax:0,uaz:17.5,ucx:22,ucz:17.5,wsp:30,R:12.5,hcg:20}],
 ta:['Torque arm (Maximum Motorsports) starting point',{loc:'ta',uax:-1.25,uaz:15.625,ucx:41,ucz:12.5,phCz:7,phAz:7,phLen:37.5,phY:18.75,phSide:'pass',R:11.75}],
 drift:['Our drift 3-link (wishbone point on chassis, lower bolts 4″ back)',{loc:'wc',use:'drift',lax:-3.5,laz:8,lcx:18.17,lcz:9.67,lsp:40,lspc:40,uax:0,uaz:17.5,ucx:13,ucz:17.5,wsp:15,kb_r:0,mr_r:1,R:12.5,hcg:20}]};
// Picking 5-link or torque arm loads that kit's numbers over any that haven't been measured yet.
// 5-link: Steeda publishes the 12" uppers, 41" bar, 8-12" roll center and 65-98% anti-squat. The axle-end bolts, 28" spacing and
// bar side are scaled off a photo of our '96. With those, body bolts 16-17" up give 99-65%. Not tape-measured.
// Torque arm: Maximum Motorsports publishes a 37.5" panhard, a roll center about 9" under stock and just below the diff cover,
// and about 130% anti-squat at stock height, 110% an inch lower. It doesn't publish the arm length: 41" is what gives both.
// The front mount height is a placeholder. It doesn't change anti-squat, because only the lower arms set the meeting height.
const KITG={up:['uax','uaz','ucx','ucz'],bar:['phCz','phAz','phLen','phY','phSide']},KITS={ph:'Steeda',ta:'Maximum Motorsports'};
// The factory 4-link's upper bolts sit beside the diff. A single center link can't use them: it would end up inside the casting.
// These start it above the diff (3-link) or ahead of it over the pinion (wishbone point on axle). Typical numbers, not a kit.
const STARTS={p3:{uax:2,uaz:19,ucx:18,ucz:15},wa:{uax:6,uaz:16.75,ucx:20,ucz:13.5}};
function startKit(o,from,to){const F=Object.assign({},D,FACT()),kit=k=>KITS[k]?EX[k][1]:STARTS[k]?Object.assign({},F,{R:FACT0.R},STARTS[k]):F,a=kit(from),b=kit(to);if(from===to||a===b)return false;let did=false;
 const at=(src,k)=>src!==F&&/(uaz|ucz|Cz|Az)$/.test(k)?src[k]+o.R-src.R:src[k],same=(x,y)=>typeof y==='number'?Math.abs(x-y)<1e-6:x===y;
 for(const g of Object.values(KITG))if([F,a].some(src=>g.every(k=>same(o[k],at(src,k))))){for(const k of g)o[k]=at(b,k);did=true}
 return did}
const LOCS={
 f4:{n:'Factory 4-link',s:'Fox / SN95 stock layout',up:'Upper arms',d:'Two parallel lower arms and two short upper arms angled toward the middle of the axle. The angled uppers hold the axle side to side, so there is no panhard bar. Stock rubber bushings bind in roll, which adds stiffness this app doesn\'t count.'},
 ph:{n:'5-link',s:'4 arms + panhard bar',up:'Upper arms',d:'Two lower arms, two parallel upper arms and a panhard bar (Steeda and similar kits). The panhard bar holds the axle side to side and sets the roll center. Starts with the Steeda kit: 12″ uppers and a 41″ bar are Steeda\'s numbers, and the bolt heights are estimates. Measure yours before you trust the report.'},
 p3:{n:'3-link + panhard',s:'One center upper link',up:'Third link',d:'Two lower arms, one upper link in the middle and a panhard bar. Roll steer comes from the lower arms only.'},
 wa:{n:'Wishbone, point on axle',s:'Single joint on the axle',up:'Wishbone',d:'Two lower arms and a wishbone on top. Its single joint is on the axle and the two legs go to the frame. The wishbone holds the axle side to side, so there is no panhard bar.'},
 ta:{n:'Torque arm + panhard',s:'Long arm fixed to the axle',up:'Torque arm',d:'Two lower arms, a long torque arm bolted solid to the axle housing, and a panhard bar. The arm\'s front end rides in a mount that lets it slide fore-aft, so the arm lines meet straight under that mount: the meeting point can\'t move fore-aft, and nothing binds in roll. Starts with a Maximum Motorsports setup: the 37.5″ panhard is their number, and the 41″ arm is worked out from the anti-squat they publish. Measure yours before you trust the report.'},
 wc:{n:'Wishbone, point on chassis',s:'Single joint on the frame',up:'Wishbone',d:'Two lower arms and a wishbone on top. Its single joint is on the frame and the two legs go to the axle tubes. No panhard bar. In corners the lower arms push and pull against each other, so build them and the torque boxes stout.'}};
// layouts that need something across the car to hold the axle, and what this car uses for it
const sideLoc=o=>o.loc==='ph'||o.loc==='p3'||o.loc==='ta',watts=o=>sideLoc(o)&&!!o.wl,panhard=o=>sideLoc(o)&&!o.wl;
const layName=o=>watts(o)?{ph:'5-link',p3:'3-link',ta:'Torque arm'}[o.loc]+' + Watts link':LOCS[o.loc].n;
const USES={drift:['Drift','Bite that stays steady while the car is sideways'],auto:['Autocross','Hard launches out of slow corners'],road:['Road course','Smooth power-down mid-corner'],drag:['Drag','Maximum launch, watch for hop']};
// Starting windows from the Solid-Axle Rear Geometry Study (Dec 2026). Editable per profile in Settings.
const TGT0={
 drift:{asLo:20,asHi:60,bandLo:10,bandHi:75,pin:5,rcLo:14,rcHi:18,rsLo:0,rsHi:.08,icLo:50,icHi:70,ichLo:2,ichHi:7,llLo:0,llHi:1},
 auto:{asLo:70,asHi:110,bandLo:55,bandHi:125,pin:5,rcLo:9,rcHi:12,rsLo:0,rsHi:.08,icLo:50,icHi:70,ichLo:8,ichHi:13,llLo:0,llHi:1},
 road:{asLo:50,asHi:80,bandLo:35,bandHi:95,pin:5,rcLo:8,rcHi:11,rsLo:0,rsHi:.08,icLo:70,icHi:90,ichLo:8,ichHi:13,llLo:0,llHi:1},
 drag:{asLo:100,asHi:140,bandLo:85,bandHi:155,pin:4,rcLo:0,rcHi:40,rsLo:-.01,rsHi:.01,icLo:38,icHi:52,ichLo:8,ichHi:14,llLo:-.25,llHi:.25}};
// Earlier defaults: a stored profile still equal to these was never edited, so it takes the new ones.
const TGT_OLD={drift:{asLo:70,asHi:85,bandLo:55,bandHi:100,pin:5,rcLo:14,rcHi:16,rsLo:0,rsHi:.08},auto:{asLo:60,asHi:90,bandLo:45,bandHi:105,pin:5,rcLo:11,rcHi:13,rsLo:0,rsHi:.08},road:{asLo:50,asHi:65,bandLo:35,bandHi:80,pin:5,rcLo:10,rcHi:12,rsLo:0,rsHi:.08},drag:{asLo:100,asHi:130,bandLo:85,bandHi:145,pin:4,rcLo:11,rcHi:13,rsLo:0,rsHi:.08}};
function migTgt(tg){tg=tg||{};for(const u of Object.keys(TGT_OLD)){const s=tg[u];if(!s)continue;const o=TGT_OLD[u],nw=TGT0[u];if(Object.keys(o).every(k=>s[k]===o[k])&&Object.keys(s).every(k=>k in o||s[k]===nw[k]))delete tg[u];else if(Object.keys(s).every(k=>s[k]===nw[k]))delete tg[u]}return tg}
const CFG0={range:4,band:2,mv:2,mods:{bal:false,guide:true},traits:{},tgt:{},fact:{},lim:{},lock:{lsp:1,lspc:1,uya:1,uyc:1,ups:1,wsp:1,lax:1,uax:1}};
let S=JSON.parse(JSON.stringify(D)),CFG=JSON.parse(JSON.stringify(CFG0));
const FACT=()=>Object.assign({},FACT0,CFG.fact||{});
// Targets that can't be met by any car send Tune chasing nonsense. Returns what's wrong in plain words, or '' if they make sense.
const TPAIR=[['asLo','asHi','anti-squat at ride'],['bandLo','bandHi','anti-squat band'],['icLo','icHi','lines meet'],['ichLo','ichHi','lines meet height'],['llLo','llHi','lower arms uphill'],['rcLo','rcHi','roll center'],['rsLo','rsHi','roll steer']];
const TLIM={as:[-50,300,'Anti-squat','%'],band:[-100,400,'The anti-squat band','%'],ich:[-50,100,'Lines meet height','″'],ic:[5,1000,'Lines meet','″ ahead'],ll:[-6,6,'Lower arms uphill','″'],rc:[-10,45,'Roll center','″'],rs:[-.5,.5,'Roll steer',''],pin:[.5,20,'Pinion change','°']};
function tgtBad(t,k){for(const[q,[lo,hi,n,u]]of Object.entries(TLIM))for(const w of q==='pin'?['pin']:[q+'Lo',q+'Hi'])if((!k||w===k)&&!(t[w]>=lo&&t[w]<=hi))return`${n} has to be between ${lo} and ${hi}${u}.`;
 for(const[a,b,n]of TPAIR)if(!(t[a]<t[b]))return k===a?`That's not below the ${n} high (${t[b]}). Raise the high number first.`:k===b?`That's not above the ${n} low (${t[a]}). Lower the low number first.`:`The ${n} low is not below its high.`;
 if(t.asLo>t.bandHi||t.asHi<t.bandLo)return`Anti-squat at ride (${t.asLo}–${t.asHi}%) has to fit in the band (${t.bandLo}–${t.bandHi}%). Change the ${/^band/.test(k||'')?'ride numbers':'band'} first.`;return''}
const T=()=>Object.assign({},TGT0[S.use]||TGT0.drift,(CFG.tgt||{})[S.use]||{});
const withS=(o,fn)=>{const keep=S;S=o;try{return fn()}finally{S=keep}};
const cp=o=>JSON.parse(JSON.stringify(o));

// ----- side-view link geometry -----
const arm=p=>{const ta=p==='u'&&S.loc==='ta',ax=ta?0:S[p+'ax'],az=ta?S.R:S[p+'az'];return{len:Math.hypot(S[p+'cx']-ax,S[p+'cz']-az),ang:Math.atan2(S[p+'cz']-az,S[p+'cx']-ax)*R2D}};
const dyA=p=>p==='l'?(S.lsp-S.lspc)/2:(S.loc==='f4'?(S.uya-S.uyc)/2:S.loc==='wa'||S.loc==='wc'?S.wsp/2:0);
const len3=p=>Math.hypot(arm(p).len,dyA(p));
const getV=k=>/^[LU]len$/.test(k)?len3(k[0].toLowerCase()):/^[LU]ang$/.test(k)?arm(k[0].toLowerCase()).ang:S[k];
function setV(k,v){if(/^[LU](len|ang)$/.test(k)){const p=k[0].toLowerCase(),a=arm(p);let len=a.len,ang=a.ang;if(k.endsWith('len'))len=Math.sqrt(Math.max(v*v-dyA(p)**2,1));else ang=v;S[p+'cx']=S[p+'ax']+len*Math.cos(ang*D2R);S[p+'cz']=S[p+'az']+len*Math.sin(ang*D2R)}else S[k]=v}
const wts=()=>{const Wf=S.lf+S.rf,Wr=S.lr+S.rr,W=Wf+Wr||1;return{W,Wf,Wr,fr:Wf/W*100,rear:Wr/W*100,lt:(S.lf+S.lr)/W*100,cr:(S.rf+S.lr)/W*100}};
// Axle moves s inches (+ = bump/compressed). Solves axle fore-aft and rotation with both side-view arm lengths fixed.
function solve(s){
 const R=S.R,TA=S.loc==='ta',lo={x:S.lax,z:S.laz-R},uo=TA?{x:S.ucx,z:S.ucz-R}:{x:S.uax,z:S.uaz-R},Lc={x:S.lcx,z:S.lcz},Uc={x:S.ucx,z:S.ucz};
 const l1=Math.hypot(Lc.x-S.lax,Lc.z-S.laz),l2=Math.hypot(Uc.x-S.uax,Uc.z-S.uaz);
 const P=(o,dx,th)=>({x:dx+o.x*Math.cos(th)-o.z*Math.sin(th),z:R+s+o.x*Math.sin(th)+o.z*Math.cos(th)});
 // torque arm: its front end slides fore-aft in a body mount, so only its height is held
 const F=(dx,th)=>{const a=P(lo,dx,th),b=P(uo,dx,th);return[Math.hypot(a.x-Lc.x,a.z-Lc.z)-l1,TA?b.z-Uc.z:Math.hypot(b.x-Uc.x,b.z-Uc.z)-l2]};
 let dx=0,th=0;
 for(let i=0;i<40;i++){const q=F(dx,th);if(Math.abs(q[0])+Math.abs(q[1])<1e-10)break;const h=1e-6,a=F(dx+h,th),b=F(dx,th+h);
  const j11=(a[0]-q[0])/h,j21=(a[1]-q[1])/h,j12=(b[0]-q[0])/h,j22=(b[1]-q[1])/h,det=j11*j22-j12*j21;
  if(!isFinite(det)||Math.abs(det)<1e-12)break;dx-=(q[0]*j22-q[1]*j12)/det;th-=(j11*q[1]-j21*q[0])/det}
 const q=F(dx,th),ok=Math.abs(q[0])+Math.abs(q[1])<1e-4&&Math.abs(th)<.6,g=p=>({x:p.x,z:p.z-s});
 // drawn in the body frame: body fixed, ground and axle move
 if(TA){const f=g(P(uo,dx,th));return{ok,dx,th,ta:1,ax:{x:dx,z:R},la:g(P(lo,dx,th)),ua:{x:dx,z:R},lc:{x:Lc.x,z:Lc.z-s},uc:f}}
 return{ok,dx,th,ax:{x:dx,z:R},la:g(P(lo,dx,th)),ua:g(P(uo,dx,th)),lc:{x:Lc.x,z:Lc.z-s},uc:{x:Uc.x,z:Uc.z-s}};
}
// The same car sitting h inches higher (+) or lower (-), front and rear together. Body mounts and CG move with the
// body; the arms swing the axle fore-aft and rotate it, so its bolts move a little too. Link lengths don't change.
const DHMAX=6;
function atHeight(o,h){if(!h)return cp(o);return withS(o,()=>{const k=solve(-h);if(!k.ok)return null;const n=cp(S);
 const put=(p,a,c)=>{if(a){n[p+'ax']=a.x-k.dx;n[p+'az']=a.z}n[p+'cx']=c.x-k.dx;n[p+'cz']=c.z};
 put('l',k.la,k.lc);put('u',k.ta?null:k.ua,k.uc);
 if(!S.wl){n.phCz=S.phCz+h;n.phAz=phb(-h,k.th).za;n.phx=S.phx+k.dx}if(S.wl===2){n.wpz=S.wpz+h;n.wpx=S.wpx+k.dx}else if(S.wl===1){const z=S.wpz-S.R;n.wpz=S.R-S.wpx*Math.sin(k.th)+z*Math.cos(k.th);n.wpx=S.wpx*Math.cos(k.th)+z*Math.sin(k.th)}n.hcg=S.hcg+h;n.wb=S.wb-k.dx;n.dh=(S.dh||0)+h;return n})}
// Same setup at another ride height. Bolts already moved on the car stay moved by the same amount.
function toHeight(cur,base,h){const was=cur.dh||0;if(base.loc!==cur.loc)return atHeight(cur,h-was);
 const a=atHeight(base,was),b=atHeight(base,h);if(!a||!b)return null;const n=cp(cur);
 for(const k of['lax','laz','lcx','lcz','uax','uaz','ucx','ucz','phCz','phAz','phLen','phx','wpz','wpx','hcg','wb'])n[k]=cur[k]+b[k]-a[k];n.dh=h;
 return withS(n,()=>[-1,0,1].every(s=>solve(s).ok))?n:null}
// Lower arm angle in degrees, + = uphill toward the axle. Finds the ride height that gives it.
const upAng=o=>-withS(o,()=>arm('l').ang);
function heightForAngle(cur,base,deg){let pts=[];for(let h=-DHMAX;h<=DHMAX+1e-9;h+=.25){const o=toHeight(cur,base,h);if(o)pts.push([h,upAng(o)])}
 let best=null;for(let i=1;i<pts.length;i++){let[a,x]=pts[i-1],[b,y]=pts[i];if(b-a>.26||(x-deg)*(y-deg)>0)continue;for(let j=0;j<30;j++){const m=(a+b)/2,z=upAng(toHeight(cur,base,m));if((x-deg)*(z-deg)<=0){b=m;y=z}else{a=m;x=z}}
  const h=Math.round((a+b)/2*16)/16;if(best===null||Math.abs(h-(cur.dh||0))<Math.abs(best-(cur.dh||0)))best=h}
 return{h:best,lo:pts.length?Math.min(...pts.map(q=>q[1])):NaN,hi:pts.length?Math.max(...pts.map(q=>q[1])):NaN}}
// Watts link: the car leans about the bell crank pivot. That pivot usually hangs behind the axle and the roll axis isn't level,
// so calc() carries the axis forward to the axle to get the roll center. Checked against a separate model with a real bell crank.
function phb(s,th=0){if(S.wl)return{span:0,rc:S.wl===1?S.wpz:S.wpz-s,za:0,ang:0,shift:0,sign:1};// th = how far the axle has rotated: it swings the axle bolt up or down
 const za=S.R-S.phx*Math.sin(th)+(S.phAz-S.R)*Math.cos(th),Lt=S.phLen,zc=S.phCz-s,dz=zc-za,span=Math.sqrt(Math.max(Lt*Lt-dz*dz,1e-6)),sign=S.phSide==='pass'?1:-1;
 return{span,za,rc:zc-dz*(S.phY/span),ang:Math.atan2(dz,span)*R2D,shift:sign*(Math.sqrt(Math.max(Lt*Lt-(S.phCz-S.phAz)**2,1e-6))-span),sign}}
function roll(rcR){const w=wts(),a=S.wb*w.Wf/w.W,rcA=rcR+(S.rcF-rcR)*(a/S.wb),am=S.hcg-rcA;
 const kf=S.ks_f*S.mr_f**2+S.kb_f,kr=S.ks_r*S.mr_r**2+S.kb_r,Kf=kf*S.tf**2/2,Kr=kr*S.tr**2/2,K=Kf+Kr||1,g=S.lat;
 const dWf=w.W*g*am*(Kf/K)/S.tf+w.Wf*g*S.rcF/S.tf,dWr=w.W*g*am*(Kr/K)/S.tr+w.Wr*g*rcR/S.tr;
 return{rcA,am,dWf,dWr,tl:dWf/(dWf+dWr)*100,tgt:w.fr+5,grad:w.W*am/K*R2D,inR:w.Wr/2-dWr,inF:w.Wf/2-dWf}}
// Travel means the rear moves and the front stays at ride height, so the body tips nose-up as the rear
// compresses. Everything measured against the ground (anti-squat, meeting point, roll axis) needs that tip.
function tip(k,s){const p=s/S.wb,c=Math.cos(p),n=Math.sin(p),g=q=>({x:k.dx+(q.x-k.dx)*c-(q.z-S.R)*n,z:S.R+(q.x-k.dx)*n+(q.z-S.R)*c});
 return Object.assign({},k,{tip:p,la:g(k.la),ua:g(k.ua),lc:g(k.lc),uc:g(k.uc)})}
// U-joint angle change at the pinion: the axle's rotation less the driveshaft's own change in angle.
function ujoint(k,s){const X=9.9,Z=-1.3,zf=13.5+(S.dh||0),L=S.dsL||46,z0=S.R+Z,xf=X+Math.sqrt(Math.max(L*L-(zf-z0)**2,1)),x=k.dx+X*Math.cos(k.th)-Z*Math.sin(k.th),z=S.R+s+X*Math.sin(k.th)+Z*Math.cos(k.th);
 return(k.th-(Math.atan2(zf-z,xf-x)-Math.atan2(zf-z0,xf-X)))*R2D}
// The point the car leans about, at travel s: the Watts pivot, or where the panhard bar crosses the middle of the car.
// Same ground-based side view as the arms (k already tipped). It's usually behind the axle, so calc() follows the roll
// axis from there to the axle.
function sideAt(k,s){const p=k.tip,c=Math.cos(p),n=Math.sin(p);let x,z;
 if(!S.wl){const b=phb(s,k.th),t=S.phY/b.span,xa=k.dx-S.phx*Math.cos(k.th)-(S.phAz-S.R)*Math.sin(k.th);x=-S.phx+(xa+S.phx)*t;z=b.rc}
 else if(S.wl===1){const h=S.wpz-S.R,ct=Math.cos(k.th),st=Math.sin(k.th);x=k.dx-S.wpx*ct-h*st;z=S.R-S.wpx*st+h*ct}else{x=-S.wpx;z=S.wpz-s}
 return{x:k.dx+(x-k.dx)*c-(z-S.R)*n,z:S.R+(x-k.dx)*n+(z-S.R)*c}}
function calc(s){
 const k=tip(solve(s),s),w=wts(),a=S.wb*w.Wf/w.W,h=S.hcg-s*(1-a/S.wb);
 const d1={x:k.lc.x-k.la.x,z:k.lc.z-k.la.z},d2=k.ta?{x:-Math.sin(k.tip),z:Math.cos(k.tip)}:{x:k.uc.x-k.ua.x,z:k.uc.z-k.ua.z},cr=d1.x*d2.z-d1.z*d2.x;
 let ic=null,tan=NaN;
 // torque arm: the arm lines meet straight under its sliding front mount
 if(k.ta){const t=((k.uc.x-k.la.x)*d2.z-(k.uc.z-k.la.z)*d2.x)/cr;ic={x:k.la.x+t*d1.x,z:k.la.z+t*d1.z};tan=ic.z/(ic.x-k.dx)}
 else if(Math.abs(cr)>1e-6){const t=((k.ua.x-k.la.x)*d2.z-(k.ua.z-k.la.z)*d2.x)/cr;ic={x:k.la.x+t*d1.x,z:k.la.z+t*d1.z};const run=ic.x-k.dx;if(Math.abs(run)>.5)tan=ic.z/run}
 else tan=(d1.z/d1.x+d2.z/d2.x)/2;
 const as=tan*(S.wb-k.dx)/h*100,sl=d1.z/d1.x;let p,rs;
 const ly=S.lsp/2,lyc=S.lspc/2,dl=k.lc.x-k.la.x,lowPar=Math.abs(ly-lyc)<.125||Math.abs(dl)<.1;
 const LX=lowPar?NaN:k.la.x+ly*dl/(ly-lyc),LZ=lowPar?NaN:k.la.z+sl*(LX-k.la.x);
 const axis=(ax,az)=>{const m=lowPar||Math.abs(LX-ax)<.5?sl:(LZ-az)/(LX-ax);return{rc:az+m*(k.dx-ax),rs:-m}};
 const wp=sideLoc(S)?sideAt(k,s):null,pb=wp?phb(s,k.th):null,vx=wp?wp.x:k.dx;
 if(S.loc==='ph'){p=Object.assign(pb,{rc:wp.z});// four arms want different steer in roll: least-squares split, equal stiffness, as in the 3D view
  let AA=0,AB=0;for(const[q,b,y,yb]of[[k.la,k.lc,ly,lyc],[k.ua,k.uc,S.ups/2,S.ups/2]]){const dx=b.x-q.x,dy=yb-y,dz=b.z-q.z,L=Math.hypot(dx,dy,dz),A=(dy*(q.x-vx)-dx*y)/L,B=(dz*y-dy*(q.z-p.rc))/L;AA+=A*A;AB+=A*B}
  rs=AB/AA;p.rc=wp.z-rs*(k.dx-wp.x)}
 else if(S.loc==='p3'||S.loc==='ta'){const A=axis(wp.x,wp.z);p=Object.assign(pb,{rc:A.rc});rs=A.rs}
 else if(S.loc==='f4'){const ya=S.uya/2,yc=S.uyc/2,du=k.uc.x-k.ua.x;
  if(Math.abs(yc-ya)<.25||Math.abs(du)<.1){p={rc:NaN};rs=-sl}
  else{const cx=k.ua.x-ya*du/(yc-ya),cz=k.ua.z+(k.uc.z-k.ua.z)/du*(cx-k.ua.x),A=axis(cx,cz);p={rc:A.rc,ap:{x:cx,z:cz}};rs=A.rs}}
 else{const ap=S.loc==='wa'?k.ua:k.uc,A=axis(ap.x,ap.z);p={rc:A.rc,ap};rs=A.rs}
 // gap between the arm angles: + means the lines meet ahead of the axle
 const gap=k.ta?NaN:(Math.atan2(d1.z,d1.x)-Math.atan2(d2.z,d2.x))*R2D;
 return{k,ic,tan,as,h,a,w,p,rs,gap,uj:ujoint(k,s),pin:k.th*R2D,angL:Math.atan2(d1.z,d1.x)*R2D,angU:Math.atan2(d2.z,d2.x)*R2D};
}

// ----- one place for all checks: every page reads this -----
const STEP=.25;
function evalCar(){
 const r=CFG.range,ride=calc(0),rows=[];
 for(let s=-r;s<=r+1e-9;s+=STEP){const c=s===0?ride:calc(+s.toFixed(4)),ok=c.k.ok&&isFinite(c.as),il=c.ic?c.ic.x-c.k.dx:NaN;
  rows.push({s:+s.toFixed(4),ok,uj:c.uj,as:c.as,pin:c.pin-ride.pin,rc:c.p.rc,rs:c.rs,gap:c.gap,ic:c.ic,dx:c.k.dx,icL:il,icH:c.ic?c.ic.z:NaN,par:isFinite(c.gap)&&Math.abs(c.gap)<2})}
 const near=(arr)=>arr.length?arr.reduce((a,b)=>Math.abs(b.s)<Math.abs(a.s)?b:a).s:null;
 const good=rows.filter(q=>q.ok),bad=rows.filter(q=>!q.ok);
 const bandR=Math.min(CFG.band||2,r),asV=good.filter(q=>Math.abs(q.s)<=bandR+1e-9).map(q=>q.as),rr=rows.find(q=>q.s===0)||{};
 const k0=ride.k,lu=len3('u'),ll=len3('l');
 const M={ride,rows,r,bindAt:near(bad),
  bandR,asRide:ride.as,asMin:asV.length?Math.min(...asV):NaN,asMax:asV.length?Math.max(...asV):NaN,
  asLow:good.length?Math.min(...good.map(q=>q.as)):NaN,negAt:near(rows.filter(q=>!q.ok||q.as<=0)),
  gapMin:good.length&&!k0.ta?Math.min(...good.map(q=>q.gap)):NaN,behindAt:k0.ta?null:near(rows.filter(q=>!q.ok||q.gap<.1)),
  gapRide:ride.gap,par:!!rr.par,parAt:near(good.filter(q=>q.par&&Math.abs(q.s)<=bandR+1e-9)),
  icL:rr.icL,icH:rr.icH,
  pinMax:good.length?Math.max(...good.map(q=>Math.abs(q.pin))):NaN,
  ujMax:good.length?Math.max(...good.map(q=>Math.abs(q.uj))):NaN,rc:ride.p.rc,rs:ride.rs,
  // lower arm: + = uphill toward the axle (axle end higher than the body end)
  lslope:k0.la.z-k0.lc.z,ratio:ll>0?lu/ll:NaN};
 const pq=good.reduce((a,b)=>Math.abs(b.pin)>Math.abs(a.pin)?b:a,good[0]||{s:0});M.pinAt=pq.s;
 return M}
// ----- traits: optional wishes picked on Tune. Each one adds a check on top of the targets. One per group. -----
const TRAITS=[
 ['Anti-squat as it compresses',{rise:['Builds','Bite grows as the rear squats: at least 3% more for every inch, through droop and bump.'],drop:['Fades','Hits hard at first, then eases off as the rear squats: at least 3% less for every inch.'],steady:['Stays steady','Changes 15% or less across the travel the car really uses.']}],
 ['Amount of anti-squat',{more:['More','Aims for the top half of your anti-squat target.'],less:['Less','Aims for the bottom half of your anti-squat target.']}],
 ['Rear roll center',{rchi:['Higher','Top half of your target. Rotates quicker, less body roll.'],rclo:['Lower','Bottom half of your target. More rear grip, more body roll.']}],
 ['Rear steer in roll',{under:['A little understeer','Rear follows the front as the body leans. More stable.'],neutral:['Neutral','As close to no rear steer as it can get.']}],
 ['Driveline',{pinlo:['Less pinion change','Holds pinion change to 60% of your limit.']}]];
const noRCt=t=>t.rcLo<=0&&t.rcHi>=30;
function traitChecks(M,t){const on=CFG.traits||{},b=M.bandR,as=x=>{const q=M.rows.find(r=>Math.abs(r.s-x)<1e-6);return q&&q.ok?q.as:NaN},L=[],mid=(a,c)=>(a+c)/2;
 const up=(as(b)-as(0))/b,dn=(as(0)-as(-b))/b,add=(id,lab,v,lo,hi,u,d,sc,na)=>{if(on[id])L.push({id:'t_'+id,trait:1,lab,v,lo,hi,u,d,sc,na0:na})};
 add('rise','Trait: anti-squat builds per inch of compression',Math.min(up,dn),3,1e9,'%',1,2);
 add('drop','Trait: anti-squat fades per inch of compression',Math.min(-up,-dn),3,1e9,'%',1,2);
 add('steady',`Trait: anti-squat swing within ±${b}″`,M.asMax-M.asMin,-1e9,15,'%',0,4);
 add('more','Trait: more anti-squat at ride height',M.asRide,mid(t.asLo,t.asHi),t.asHi,'%',0,5);
 add('less','Trait: less anti-squat at ride height',M.asRide,t.asLo,mid(t.asLo,t.asHi),'%',0,5);
 add('rchi','Trait: higher roll center',M.rc,mid(t.rcLo,t.rcHi),t.rcHi,'″',1,.5,noRCt(t));
 add('rclo','Trait: lower roll center',M.rc,t.rcLo,mid(t.rcLo,t.rcHi),'″',1,.5,noRCt(t));
 add('under','Trait: a little roll understeer',M.rs,Math.max(.02,t.rsLo),Math.max(.06,t.rsHi),'',3,.02);
 add('neutral','Trait: neutral roll steer',M.rs,-.01,.015,'',3,.01);
 add('pinlo','Trait: less pinion change',M.pinMax,-1e9,t.pin*.6,'°',1,.5);
 return L}
// One list of checks every page reads. req = must pass; info = shown, never scored or counted.
function checks(M,t){t=t||T();const out=(x,lo,hi)=>!isFinite(x)?99:x<lo?lo-x:x>hi?x-hi:0,noRC=t.rcLo<=0&&t.rcHi>=30;
 const L=[
  {id:'as',lab:'Anti-squat at ride height',v:M.asRide,lo:t.asLo,hi:t.asHi,u:'%',d:0,sc:5},
  {id:'band',lab:`Anti-squat within ±${M.bandR}″`,v:[M.asMin,M.asMax],lo:t.bandLo,hi:t.bandHi,u:'%',d:0,sc:5},
  {id:'pin',lab:'Pinion change',v:M.pinMax,lo:-1e9,hi:t.pin,u:'°',d:1,sc:.5,req:1},
  {id:'rc',lab:'Roll center',v:M.rc,lo:t.rcLo,hi:t.rcHi,u:'″',d:1,sc:.5},
  {id:'rs',lab:'Roll steer',v:M.rs,lo:t.rsLo,hi:t.rsHi,u:'',d:3,sc:.02},
  {id:'ll',lab:'Lower arms, uphill toward the axle',v:M.lslope,lo:t.llLo,hi:t.llHi,u:'″',d:2,sc:.25},
  {id:'icl',lab:'Arm lines meet, distance ahead',v:M.icL,lo:t.icLo,hi:t.icHi,u:'″',d:0,sc:4},
  {id:'pos',lab:'Anti-squat never goes negative',v:M.asLow,lo:1,hi:1e9,u:'%',d:0,sc:5,req:1,yn:1,at:M.negAt},
  {id:'bind',lab:'Links don\'t bind',v:M.bindAt===null?1:0,lo:1,hi:1e9,u:'',d:0,sc:.2,req:1,yn:1,at:M.bindAt},
  {id:'ich',lab:'Arm lines meet, height',v:M.icH,lo:t.ichLo,hi:t.ichHi,u:'″',d:1,sc:1,info:1},
  {id:'ahead',lab:'Arm lines meet ahead of the axle',v:M.gapMin,lo:.1,hi:1e9,u:'°',d:1,sc:.25,yn:1,at:M.behindAt,info:1,warn:1},
  {id:'par',lab:'Arms not within 2° of parallel',v:M.parAt===null?1:0,lo:1,hi:1e9,u:'',d:0,sc:1,yn:1,at:M.parAt,info:1,warn:1},
  {id:'ratio',lab:'Upper at least 60% of lower length',v:M.ratio*100,lo:60,hi:1e9,u:'%',d:0,sc:5,info:1},...traitChecks(M,t)];
 for(const c of L){if(c.id==='band'){const a=out(c.v[0],c.lo,c.hi),b=out(c.v[1],c.lo,c.hi);c.out=Math.max(a,b);c.ok=c.out===0}else{c.out=out(c.v,c.lo,c.hi);c.ok=c.out===0}
  if((c.id==='rc'&&(!isFinite(M.rc)||noRC))||((c.id==='ahead'||c.id==='par')&&!isFinite(M.gapRide))){c.ok=true;c.out=0;c.na=1}
  // meeting-point distance is meaningless when the arms are near parallel
  if(c.id==='icl'&&(M.par||!isFinite(M.icL))){c.ok=true;c.out=0;c.na=1}
  if(c.na0){c.ok=true;c.out=0;c.na=1}
  if(c.id==='ratio'&&S.loc==='ta'){c.ok=true;c.na=1}
  if(M.bindAt!==null&&c.id==='pos'){c.ok=false;c.out=Math.max(c.out,5*c.sc)}}
 return L}
const allOk=L=>L.every(c=>c.info||c.ok);

// ----- what can move -----
function VARS(){const L=S.loc,w=L==='wa'||L==='wc',up=LOCS[L].up,ae=L==='wa'?'Point (axle)':L==='wc'?'Axle mounts':'Axle end',be=L==='wa'?'Frame mounts':L==='wc'?'Point (frame)':L==='ta'?'Front mount':'Body end';
 const v=[['laz','Lower arm axle bolt height'],['lax','Lower arm axle bolt fore-aft'],['lcz','Lower arm body bolt height'],['lcx','Lower arm body bolt fore-aft'],['lsp','Lower arms apart at axle'],['lspc','Lower arms apart at body'],
  ...(L==='ta'?[]:[['uaz',up+' '+ae.toLowerCase()+' height'],['uax',up+' '+ae.toLowerCase()+' fore-aft']]),['ucz',up+' '+be.toLowerCase()+' height'],['ucx',up+' '+be.toLowerCase()+' fore-aft']];
 if(L==='f4')v.push(['uya','Upper arms apart at axle'],['uyc','Upper arms apart at body']);
 if(L==='ph')v.push(['ups','Upper arms apart']);
 if(w)v.push(['wsp','Wishbone legs apart']);
 if(watts(S))v.push(['wpz','Watts pivot height']);else if(sideLoc(S))v.push(['phCz','Panhard body bolt height'],['phAz','Panhard axle bolt height']);
 return v}
// How far each bolt may go. Always counted from where it was measured, so moves can't add up past the limit.
// CFG.lim[k] = {lo,hi,st}: inches down/back, inches up/forward, hole spacing. Anything left out uses the move limit, any spot.
let ORG=()=>S;
function boltRange(keys){const o=ORG(),R={};KEEPOUT=!inDiff(o);for(const k of keys){const L=(CFG.lim||{})[k]||{};R[k]={o:o[k],lo:o[k]-(L.lo??CFG.mv),hi:o[k]+(L.hi??CFG.mv),st:L.st||0}}return R}
function fit(k,v,R){const q=R[k];if(!q.st)return Math.min(q.hi,Math.max(q.lo,v));
 return q.o+Math.min(Math.floor((q.hi-q.o)/q.st+1e-6),Math.max(-Math.floor((q.o-q.lo)/q.st+1e-6),Math.round((v-q.o)/q.st)))*q.st}
const vname=k=>(VARS().find(v=>v[0]===k)||[k,k])[1];

// Rough outline of an 8.8 center section. Returns how high a center-mounted axle pivot has to be to clear it, or 0 if it's clear.
// (Ring gear bulge and cover are square-ish, then it necks down to the pinion. 1.2 is room for the rod end.)
function inDiff(o){if(o.loc!=='p3'&&o.loc!=='wa')return 0;const x=o.uax,h=o.uaz-o.R,y=o.loc==='p3'?o.uof||0:0;if(x<-6.5||x>10||h<-6.5||Math.abs(y-1.4)>(x<=1?6.5:5))return 0;
 const top=(x<=1?5.2:x<=6?5.2-(x-1)*.6:1)+1.2;return h<top-.05?o.R+top:0}
let KEEPOUT=false;// Tune keeps the pivot out of the diff, unless that's where it was measured

// ----- scoring -----
const LOWK=['lax','laz','lcx','lcz','lsp','lspc'];
function score(M,base,keys){const t=T();let e=0;
 for(const c of checks(M,t)){if(c.info)continue;const mg=c.id==='bind'?0:c.req?(c.id==='pin'?.25:2*c.sc):c.lo>-1e8&&c.hi<1e8?Math.min(.06*(c.hi-c.lo),.2*c.sc):.2*c.sc;
  const vs=Array.isArray(c.v)?c.v:[c.v];let d=0;for(const x of vs){if(c.na)continue;const lo=c.lo>-1e8?c.lo+mg:c.lo,hi=c.hi<1e8?c.hi-mg:c.hi;d=Math.max(d,!isFinite(x)?25*c.sc:x<lo?lo-x:x>hi?x-hi:0)}
  e+=(c.req?REQW:c.trait?6:1)*(d/c.sc)**2+(c.ok?0:c.req?3:c.trait?2:.3)}
 if(isFinite(M.asRide))e+=.02*((M.asRide-(t.asLo+t.asHi)/2)/5)**2;
 if(base&&keys)for(const k of keys)e+=(LOWK.includes(k)?.2:.05)*((S[k]-base[k])/CFG.mv)**2;
 if(S.loc!=='ta'&&S.uaz-S.laz<5)e+=40*(5-(S.uaz-S.laz))**2;for(const k of['laz','lcz','uaz','ucz',...(watts(S)?['wpz']:['phCz','phAz'])])if(S[k]<3)e+=40*(3-S[k])**2;
 if(len3('l')<10)e+=40*(10-len3('l'))**2;if(len3('u')<6)e+=40*(6-len3('u'))**2;
 if(S.lsp<20||S.lspc<20)e+=40;if(KEEPOUT){const q=inDiff(S);if(q)e+=60+20*(q-S.uaz)**2}return e}
const scoreNow=(base,keys)=>score(evalCar(),base,keys);

// ----- single best moves: one bolt at a time -----
function bestMoves(){const base=cp(S),free=VARS().map(v=>v[0]).filter(k=>!CFG.lock[k]),R=boltRange(free),s0=scoreNow(),out=[];
 for(const k of free){let best=null;const q=R[k],ds=[];if(q.st)for(let n=-Math.floor((q.o-q.lo)/q.st+1e-6);q.o+n*q.st<=q.hi+1e-6;n++)ds.push(q.o+n*q.st-base[k]);
  else for(let n=Math.ceil((q.lo-base[k])/.125-1e-6);base[k]+n*.125<=q.hi+1e-6;n++)ds.push(n*.125);
  for(const d of ds){if(Math.abs(d)<1e-6)continue;const o=cp(base);o[k]=base[k]+d;const sc=withS(o,()=>scoreNow(base,[k]));if(!best||sc<best.sc-1e-9||(Math.abs(sc-best.sc)<1e-9&&Math.abs(d)<Math.abs(best.d)))best={k,d,sc}}
  if(best&&best.sc<s0-1e-6){const o=cp(base);o[k]+=best.d;best.S=o;best.gain=s0-best.sc;out.push(best)}}
 return out.sort((a,b)=>b.gain-a.gain)}

// ----- full search: fewest changes that meet the targets -----
function psearch(keys,start,base,iters,R){return withS(cp(start),()=>{const go=(k,v,d)=>fit(k,v+(d<0?-1:1)*Math.max(Math.abs(d),R[k].st),R);
 let best=scoreNow(base,keys);const st=keys.map(()=>.5);
 for(let it=0;it<iters;it++){let imp=false;
  for(let i=0;i<keys.length&&!imp;i++){const k=keys[i];for(const dir of[1,-1]){const old=S[k],nv=go(k,old,dir*st[i]);if(Math.abs(nv-old)<1e-9)continue;S[k]=nv;const s2=scoreNow(base,keys);if(s2<best-1e-9){best=s2;imp=true;break}S[k]=old}}
  if(!imp&&keys.length>1)pair:for(let i=0;i<keys.length;i++)for(let j=i+1;j<keys.length;j++)for(const di of[1,-1])for(const dj of[1,-1]){const ki=keys[i],kj=keys[j],oi=S[ki],oj=S[kj];S[ki]=go(ki,oi,di*st[i]);S[kj]=go(kj,oj,dj*st[j]);const s2=scoreNow(base,keys);if(s2<best-1e-9){best=s2;imp=true;break pair}S[ki]=oi;S[kj]=oj}
  if(!imp){let done=true;for(let i=0;i<st.length;i++){st[i]/=2;if(st[i]>.03)done=false}if(done)break}}
 return{S:cp(S),score:best}})}
let AUTO_STARTS=12,AUTO_SAMPLES=3000,REQW=30;
// Traits never cost a required check: if a trait search ends with one failing, search again with required
// checks weighted harder, then without the traits, and keep the first result that passes.
async function autoFix(prog){const safe=r=>r.c1.every(c=>!c.req||c.ok),r=await autoSearch(prog);
 if(!Object.keys(CFG.traits||{}).length||safe(r))return r;
 REQW=600;let r2;try{r2=await autoSearch(prog)}finally{REQW=30}if(safe(r2))return r2;
 const C=CFG,tr=C.traits;let r3;C.traits={};try{r3=await autoSearch(prog)}finally{C.traits=tr}
 r3.c0=checks(r3.M0);r3.c1=checks(r3.M1);if(!safe(r3))return r;r3.dropped=true;return r3}
async function autoSearch(prog){prog=prog||(()=>{});const tick=()=>new Promise(r=>setTimeout(r,0));
 const base=cp(S),free=VARS().map(v=>v[0]).filter(k=>!CFG.lock[k]),R=boltRange(free),ev=o=>withS(cp(o),()=>evalCar()),met=o=>allOk(checks(ev(o)));
 const bad=o=>withS(cp(o),()=>scoreNow()),moved=o=>free.filter(k=>Math.abs(o[k]-base[k])>1e-6);
 let cur={S:base,score:bad(base)},chosen=[];
 // 1) add one bolt at a time, the one that helps most. No cap on how many.
 while(!met(cur.S)&&chosen.length<free.length){let bc=null;const cands=free.filter(k=>!chosen.includes(k));
  for(let i=0;i<cands.length;i++){prog(`Trying ${chosen.length+1} change${chosen.length?'s':''}: ${i+1} of ${cands.length}`);await tick();
   const r=psearch([...chosen,cands[i]],cur.S,base,40,R);if(!bc||r.score<bc.r.score)bc={k:cands[i],r}}
  if(!bc||bad(bc.r.S)>=bad(cur.S)-1e-6)break;chosen.push(bc.k);cur={S:bc.r.S,score:bad(bc.r.S)}}
 // 2) still not there: open up every free bolt at once, from many starting points
 if(!met(cur.S)&&free.length>1){let seed=12345;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647,N=AUTO_STARTS;
  const starts=[cur.S,base],t0=Date.now();
  // sample the whole range first, then only climb from the most promising spots
  let pool=[];for(let i=0;i<AUTO_SAMPLES;i++){if(i%100===0){prog(`Sampling setups: ${Math.round(i/AUTO_SAMPLES*100)}%`);await tick();if(Date.now()-t0>4000)break}
   const o=cp(base);for(const k of free)o[k]=fit(k,R[k].lo+rnd()*(R[k].hi-R[k].lo),R);pool.push({o,v:bad(o)})}
  pool.sort((a,b)=>a.v-b.v);for(const p of pool){if(starts.length>=N+2)break;if(starts.slice(2).every(q=>free.some(k=>Math.abs(q[k]-p.o[k])>CFG.mv*.25)))starts.push(p.o)}
  for(let i=0;i<starts.length;i++){if(i>=2&&Date.now()-t0>12000)break;prog(`Opening up every free bolt: try ${i+1} of ${starts.length}`);await tick();
   const r=psearch(free,starts[i],base,300,R),rm=met(r.S),cm=met(cur.S);if((rm&&!cm)||(rm===cm&&bad(r.S)<bad(cur.S)-1e-6))cur={S:r.S,score:bad(r.S)};if(met(cur.S)&&i>=2)break}
  // close but not there: nudge every free bolt together. Bolt-by-bolt climbing can stall in a corner this gets out of.
  if(!met(cur.S)){const t1=Date.now();let hit=null;for(const s0 of[cur.S,...starts.slice(2,10)]){let o=cp(s0),v=bad(o),st=.4,n=0;prog('Fine-tuning all bolts together');
    while(st>.01&&Date.now()-t1<4000){let imp=false;for(let i=0;i<50;i++){if(++n%100===0)await tick();const q=cp(o);for(const k of free)q[k]=fit(k,q[k]+(rnd()*2-1)*Math.max(st,R[k].st),R);const x=bad(q);if(x<v){v=x;o=q;imp=true}}if(!imp)st/=1.6}
    if(met(o)){hit=o;break}if(v<bad(cur.S)-1e-6)cur={S:o,score:v}}
   if(hit)cur={S:hit,score:bad(hit)}}
  chosen=moved(cur.S)}
 // 3) fewest changes: put bolts back where they were if the targets still hold
 if(met(cur.S)&&chosen.length>1){const order=[...chosen].sort((a,b)=>Math.abs(cur.S[a]-base[a])-Math.abs(cur.S[b]-base[b]));
  for(let i=0;i<order.length;i++){const k=order[i];prog(`Trying to leave ${i+1} of ${order.length} bolts alone`);await tick();
   const t=cp(cur.S);t[k]=base[k];const rest=chosen.filter(x=>x!==k);
   if(met(t)){cur.S=t;chosen=rest;continue}
   if(rest.length){const r=psearch(rest,t,base,60,R);if(met(r.S)){cur.S=r.S;chosen=rest}}}}
 if(chosen.length){prog('Polishing');await tick();{const was=cur,r=psearch(chosen,cur.S,base,150,R);cur=met(was.S)&&!met(r.S)?was:r}cur.S=cp(cur.S);// never trade a met target for smaller moves
  for(const k of chosen)if(Math.abs(cur.S[k]-base[k])>1e-6)cur.S[k]=fit(k,Math.round(cur.S[k]*16)/16,R);
  const sc=o=>withS(cp(o),()=>scoreNow(base,chosen));let b=sc(cur.S);
  const cl=(k,v,n)=>fit(k,v+n*(R[k].st||1/16),R);
  for(let pass=0;pass<40;pass++){let imp=false;const ok0=met(cur.S);for(const k of chosen)for(const d of[1,-1]){const t=cp(cur.S);t[k]=cl(k,t[k],d);const v=sc(t);if(v<b-1e-9&&(!ok0||met(t))){b=v;cur.S=t;imp=true}}
   if(!imp&&!met(cur.S))pair:for(let i=0;i<chosen.length;i++)for(let j=i+1;j<chosen.length;j++)for(const di of[1,-1,2,-2])for(const dj of[1,-1,2,-2]){const t=cp(cur.S),ki=chosen[i],kj=chosen[j];t[ki]=cl(ki,t[ki],di);t[kj]=cl(kj,t[kj],dj);if(met(t)){cur.S=t;b=sc(t);imp=true;break pair}}
   if(!imp)break}
  chosen=chosen.filter(k=>Math.abs(cur.S[k]-base[k])>1e-6)}
 const M0=ev(base),M1=ev(cur.S);return{base,S:cur.S,keys:chosen,M0,M1,c0:checks(M0),c1:checks(M1)}}

// ----- why targets can't all be met -----
function conflicts(c){const tr=c.filter(x=>x.trait&&!x.ok).map(x=>x.lab.replace('Trait: ',''));const bad=c.filter(x=>!x.ok).map(x=>x.id),o=[],has=k=>bad.includes(k);
 if(has('pin'))o.push('Pinion change starts at about 57 × travel ÷ how far ahead the arm lines meet, and short uppers make it worse. To cut it, the lines need to meet farther ahead, which takes arms closer to parallel or longer arms.');
 if(has('icl'))o.push('Where the arm lines meet is set by the arm angles. Moving it changes anti-squat too unless the height moves with it: height needed ≈ target anti-squat × CG height ÷ wheelbase × distance ahead.');
 if(has('ll'))o.push('Lower arm angle sets most of the roll steer. Getting anti-squat from the lowers buys roll oversteer; set the lowers level to about 1″ uphill toward the axle, then tune anti-squat with the upper.');
 if(has('band'))o.push('Anti-squat changes a lot through travel because the meeting point moves as the arms swing. Longer arms move it less.');
 if(has('rc'))o.push(watts(S)?'Roll center follows the height of the Watts link pivot. Move the pivot.':sideLoc(S)?'Roll center is set by the panhard bar height. Move both of its bolts.':S.loc==='f4'?'On the factory 4-link, roll center comes from where the upper arms point. Their height and angle also move anti-squat, so the two trade off.':'Roll center follows the wishbone point height. Moving it also changes anti-squat, so the two trade off.');
 if(has('rs'))o.push('Roll steer comes from the lower arm angle (and the upper/wishbone on some setups). Front bolt lower than the rear gives roll understeer.');
 if(tr.length)o.push(`Couldn't get this trait along with everything else: ${tr.join(', ')}. Unlock more bolts, raise how far a bolt can move, or drop a trait.`);
 return o}
if(typeof module!=='undefined')module.exports={get S(){return S},set S(v){S=v},get CFG(){return CFG},set CFG(v){CFG=v},D,FACT0,EX,startKit,calc,evalCar,checks,bestMoves,autoFix,withS,cp,len3,setV,getV,score,conflicts,T,TGT0,tgtBad,atHeight,toHeight,heightForAngle,upAng,boltRange,VARS,phb,layName,inDiff,STARTS,set ORG(v){ORG=v}};
// ===== UI =====
const MEM={};let DIRTY=false;
const ls={get(k){return k in MEM?JSON.parse(MEM[k]):null},set(k,v){MEM[k]=JSON.stringify(v);if(k!=='sar.ui')DIRTY=true}};
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
const f=(v,d=1)=>isFinite(v)?(+v).toFixed(d):'—';
const fs=(v,d=1)=>isFinite(v)?(v>0?'+':v<0?'−':'')+Math.abs(v).toFixed(d):'—';
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
function frac(v){if(!isFinite(v))return'—';const n=Math.round(Math.abs(v)*16),w=Math.floor(n/16);let r=n%16,dn=16;while(r&&r%2===0){r/=2;dn/=2}return(v<0&&n?'−':'')+(w?w:'')+(r?(w?'\u2011':'')+r+'/'+dn:(w?'':'0'))+'″'}
function parseNum(t){t=String(t).trim().replace(/[″"]/g,'').replace(/[−–]/g,'-');const m=t.match(/^(-)?\s*(\d+(?:\.\d+)?)?(?:[\s-]+)?(?:(\d+)\/(\d+))?$/);if(!m||(!m[2]&&!m[3]))return NaN;let v=(m[2]?+m[2]:0)+(m[3]?m[3]/m[4]:0);return m[1]?-v:v}
let toastT;function toast(m){const t=$('#toast');t.textContent=m;t.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>t.hidden=true,2200)}

// ----- load + migrate -----
function fixCfg(c){c.mods=Object.assign({},c.mods||{},{bal:false});c.tgt=migTgt(c.tgt||{});if(!(c.tgtv>=2)){delete c.tgt.drift;c.tgtv=2}return c}
(function load(){
 const c=ls.get('sar.cfg');if(c){fixCfg(c);CFG=Object.assign(cp(CFG0),c);CFG.mods=Object.assign({},CFG0.mods,c.mods||{});CFG.tgt=c.tgt||{};CFG.traits=c.traits||{};CFG.lock=c.lock||cp(CFG0.lock);CFG.lim=c.lim||{}}
 let car=ls.get('sar.car');
 if(!car){const old=ls.get('fl5.cur');if(old&&typeof old==='object'){car={};for(const k in D)if(k in old)car[k]=old[k];car.name='My car'}
  const os=ls.get('fl5.saves');if(Array.isArray(os)&&!ls.get('sar.saves'))ls.set('sar.saves',os.filter(s=>s&&s.name&&s.S).map(s=>({name:s.name,S:Object.assign({},D,s.S)})))}
 S=Object.assign(cp(D),FACT(),car||{});if(!LOCS[S.loc])S.loc='f4';if(!USES[S.use])S.use='drift';
})();
const UI=Object.assign({tab:'report',step:0,mview:'steps',travel:0,zoom:'close',open:{locks:1}},ls.get('sar.ui')||{});UI.travel=0;UI.open=UI.open||{locks:1};
const op=id=>`data-d="${id}" ${UI.open[id]?'open':''}`;
// 3D view (assets/rear-3d.js, hand-written, not from build.py): on unless the visitor picked the side view or WebGL is missing
const v3d=()=>UI.v3d!=='2d'&&window.HIA3D!==false;
let moves=null,auto=null,hist=[],busy=false,sym=null,DL=null,BASE=Object.assign(cp(S),ls.get('sar.base')||{});
const saveBase=()=>{ls.set('sar.base',BASE);stamp()},setBase=o=>{BASE=cp(o||S);if(BASE.dh){if(BASE.rh)S.rh=BASE.rh+=BASE.dh;S.dh=BASE.dh=0}saveBase()};
// the measured car, sitting at this setup's ride height: what bolt moves are counted from
const refBase=()=>{const B=Object.assign(cp(D),BASE,{dh:0});return atHeight(B,S.dh||0)||B};ORG=refBase;
const saveCar=()=>{ls.set('sar.car',S);stamp()},saveCfg=now=>{ls.set('sar.cfg',CFG);stamp(now)},saveUI=()=>ls.set('sar.ui',{v3d:UI.v3d,tab:UI.tab,step:UI.step,mview:UI.mview,zoom:UI.zoom,open:UI.open,cmpCar:UI.cmpCar,cmpA:UI.cmpA,cmpB:UI.cmpB});
// Usage counts for the owner portal (Analytics). Anonymous: no names, IPs, cookies or measurements.
const SB_URL="https://fwikgcxmdibizkconcok.supabase.co",SB_KEY="sb_publishable_6SQxrwoYjR0RLzQ6x_KpRw_8TScfGpU";
let OWNER=false;try{OWNER=localStorage.getItem("hia_owner")==="1"}catch(e){}
const LOG_ON=!OWNER&&(/(^|\.)hititautosport\.com$/.test(location.hostname)&&!navigator.webdriver||/[?&]bclogtest\b/.test(location.search));
const SENT=new Set();
function track(ev,detail,once){if(!LOG_ON)return;try{const key=once?ev+'|'+(detail||''):'';if(once&&SENT.has(key))return;if(once)SENT.add(key);
 let sid=null;try{sid=sessionStorage.getItem("hia_sid")}catch(e){}
 if(!sid){sid=((window.crypto&&crypto.randomUUID)?crypto.randomUUID():(Math.random().toString(36).slice(2)+Date.now().toString(36))).slice(0,36);try{sessionStorage.setItem("hia_sid",sid)}catch(e){}}
 const row={session_id:sid,tool:'rear_calc',event:ev,detail:detail?String(detail).slice(0,20):null,layout:ev==='used'?String(S.loc).slice(0,4):null,use_profile:ev==='used'?String(S.use).slice(0,8):null};
 fetch(SB_URL+"/rest/v1/site_events",{method:"POST",keepalive:true,headers:{"apikey":SB_KEY,"Content-Type":"application/json","Prefer":"return=minimal"},body:JSON.stringify(row)}).catch(()=>{})}catch(e){}}
function changed(){moves=null;auto=null;saveCar();track('used',null,1)}

// ----- website: nothing is stored. Export a .txt to keep your work. -----
if(!((CFG.tgtv||0)>=2)){CFG.tgtv=2}
function setSaves(sv){ls.set('sar.saves',sv)}
function stamp(){}
const flushState=()=>flushActive();
const syncNote=()=>'Nothing is saved on this site. Tap <b>Export</b> and keep the .txt file to pick up where you left off.';

// ----- names that depend on the layout -----
function NM(){const L=S.loc,w=L==='wa'||L==='wc';return{up:LOCS[L].up,upl:LOCS[L].up.toLowerCase(),
 ae:L==='wa'?'point (single joint on the axle)':L==='wc'?'axle mounts (leg ends)':L==='ta'?'axle':'axle bolt',
 be:L==='wa'?'frame mounts (leg ends)':L==='wc'?'point (single joint on the frame)':L==='ta'?'front mount':'body bolt',
 aeS:L==='wa'?'Point':L==='wc'?'Axle mounts':'Axle bolt',beS:L==='wa'?'Frame mounts':L==='wc'?'Point':'Body bolt',w}}

// ----- measuring steps (one bolt per screen) -----
const PLUMB='<b>Inches ahead of axle</b>: hang a plumb bob from the center of the axle tube and one from the bolt center, then measure between the strings along the floor. Behind the axle is a minus number.';
function STEPS(){const n=NM(),L=S.loc,st=[
 {id:'car',t:'Car at ride height',d:{v:'side',hl:'ax'},how:'Level ground, car at ride height, tires at pressure, driver weight in if you can. Bounce it and let it settle before measuring. Every height is floor to the center of the bolt or tube. <b>Pinion angle</b>: set it where you run it before you measure, 2° for example. This calculator calls that 0° and shows how far it moves from there. If the axle is on a stand, tip it to that angle first or the axle bolts will measure a little off.',f:[['rh','Base ride height, rear fender lip','in',.125,'Optional. Floor to the fender lip, straight up through the axle center. Tune can raise or lower the car from here.'],['R','Axle center height','in',.125,'Floor to the center of the axle tube (about the loaded tire radius).'],['wb','Wheelbase','in',.1],['hcg','Center of gravity height','in',.25,'Best guess. A lowered SN95 is about 19–20″. It only scales anti-squat %, it doesn\'t move the arms.'],['dsL','Driveshaft length','in',.25,'U-joint center to U-joint center. 46″ is an estimate. Only used for the U-joint angle on the pinion card.']]},
 {id:'la',t:'Lower arm · axle bolt',d:{v:'side',hl:'la'},how:'<b>Height</b>: floor to the bolt center. '+PLUMB,f:[['laz','Height','in',.125],['lax','Inches ahead of axle','in',.125]]},
 {id:'lsp',t:'Lower arms · how far apart',d:{v:'top',hl:'l'},how:'Across the car, center of one bolt to center of the other. Measure at the axle end, then at the body end. If they angle inward, the app uses that for roll steer and the true side-view length.',f:[['lsp','Apart at the axle','in',.25],['lspc','Apart at the body','in',.25]]},
 {id:'lc',t:'Lower arm · body bolt',d:{v:'side',hl:'lc'},how:'<b>Height</b>: floor to the bolt center. <b>Length</b>: straight line, bolt center to bolt center. The app works out how far ahead it sits. If you\'d rather plumb-bob it, enter "inches ahead" and the length updates.',f:[['lcz','Height','in',.125],['Llen','Length, bolt to bolt','in',.125],['lcx','Inches ahead of axle','in',.125]]},
 ...(L==='ta'?[]:[{id:'ua',t:n.up+' · '+n.ae,d:{v:'side',hl:'ua'},how:'<b>Height</b>: floor to the center of the '+(n.w&&L==='wa'?'joint':'bolt')+'. '+PLUMB,f:[['uaz','Height','in',.125],['uax','Inches ahead of axle','in',.125]]}])];
 if(L==='f4')st.push({id:'usp',t:'Upper arms · how far apart',d:{v:'top',hl:'u'},how:'The factory uppers angle toward the middle of the axle. Across the car, center to center: at the axle bracket bolts, then at the body bolts.',f:[['uya','Apart at the axle','in',.25],['uyc','Apart at the body','in',.25]]});
 if(L==='p3')st.push({id:'uof',t:'Third link · side to side',d:{v:'top',hl:'u'},how:'How far the third link sits from the middle of the car. Both ends move together, so it runs straight ahead. Leave it at 0 if it is centered.',f:[['uof','Off center','in',.25]]});
 if(L==='ph')st.push({id:'usp',t:'Upper arms · how far apart',d:{v:'top',hl:'u'},how:'Across the car, center of one upper arm to center of the other. They run parallel, so one number covers both ends.',f:[['ups','Apart, center to center','in',.25]]});
 if(n.w)st.push({id:'usp',t:'Wishbone · legs apart',d:{v:'top',hl:'u'},how:'Across the car, center to center of the two leg mounts '+(L==='wa'?'on the frame':'on the axle tubes')+'. Spreading them makes the legs longer; the leg length updates.',f:[['wsp','Leg mounts apart','in',.5]]});
 st.push({id:'uc',t:n.up+' · '+n.be,d:{v:'side',hl:'uc'},how:'<b>Height</b>: floor to the center. <b>Length</b>: '+(n.w?'leg length, joint center to joint center':'bolt center to bolt center')+'. The app works out how far ahead it sits, or enter "inches ahead" and the length updates.',f:[['ucz','Height','in',.125],['Ulen',n.w?'Leg length, joint to joint':'Length, bolt to bolt','in',.125],['ucx','Inches ahead of axle','in',.125]]});
 if(L==='ta')st.splice(st.findIndex(x=>x.id==='uc'),1,{id:'uc',t:'Torque arm · front mount',d:{v:'side',hl:'uc'},how:'<b>Height</b>: floor to the center of the front mount pivot. <b>Inches ahead of axle</b>: plumb bob from the axle tube center and from the mount, measured along the floor. The arm itself is bolted solid to the axle, so this mount is the only point to measure.',f:[['ucz','Height','in',.125],['ucx','Inches ahead of axle','in',.25],['Ulen','Arm length, axle center to mount','in',.25]]});
 if(watts(S))st.push({id:'wl',t:'Watts link · center pivot',d:{v:'rear'},how:'<b>Height</b>: floor to the center of the bolt the bell crank turns on, in the middle of the car. '+(S.wl===1?'Yours is on the axle.':'Yours is on the chassis.')+' <b>Behind the axle</b>: from the axle center back to that bolt, measured along the floor with a plumb bob. Ahead of the axle is minus. The car leans about this bolt, so both numbers set the roll center. Both links should be the same length and sit level at ride height.',f:[['wpz','Pivot height','in',.125],['wpx','Inches behind axle center','in',.125]]});
 else if(sideLoc(S))st.push({id:'ph',t:'Panhard bar',d:{v:'rear'},how:'Heights are floor to bolt center. Length is bolt center to bolt center. <b>Body bolt from center</b>: how far the body bolt sits from the middle of the car, measured across. <b>Behind the axle</b>: from the axle center back to the bar, measured along the floor with a plumb bob. Ahead of the axle is minus. It sets how the roll center carries forward to the axle.',side:1,f:[['phCz','Body bolt height','in',.125],['phAz','Axle bolt height','in',.125],['phLen','Length, bolt to bolt','in',.125],['phY','Body bolt from center of car','in',.25],['phx','Inches behind axle center','in',.125]]});
 if(CFG.mods.bal){st.push({id:'wt',t:'Corner weights',d:null,how:'From the scales, with driver weight in if you can.',f:[['lf','Left front','lb',5],['rf','Right front','lb',5],['lr','Left rear','lb',5],['rr','Right rear','lb',5]]});
  st.push({id:'spr',t:'Springs and sway bars',d:null,how:'<b>Spring leverage</b> is how far the spring moves per inch of wheel travel. Stock Fox/SN95 rear spring on the lower arm: perch distance from the front bolt ÷ arm length (about 0.69). Coilover at the axle: close to 1. Sway bar rates are at the wheel; leave the estimate if you don\'t know.',f:[['tf','Front track','in',.1],['tr','Rear track','in',.1],['ks_f','Front spring','lb/in',25],['mr_f','Front spring leverage','',.01],['kb_f','Front sway bar at wheel','lb/in',10],['ks_r','Rear spring','lb/in',25],['mr_r','Rear spring leverage','',.01],['kb_r','Rear sway bar at wheel','lb/in',10],['rcF','Front roll center (estimate)','in',.25],['lat','Cornering force','g',.05]]})}
 return st}

// ----- drawing helpers -----
function frame(W,H,xmin,xmax,zmin,zmax,pad=0){const sc=Math.min((W-2*pad)/(xmax-xmin),(H-2*pad)/(zmax-zmin)),ox=(W-(xmax-xmin)*sc)/2,oy=(H-(zmax-zmin)*sc)/2;return{X:x=>+(ox+(x-xmin)*sc).toFixed(1),Z:z=>+(H-oy-(z-zmin)*sc).toFixed(1),sc}}
const DEFS=`<defs><radialGradient id="tg" cx="40%" cy="35%"><stop offset="0" stop-color="#535a60"/><stop offset="1" stop-color="#21262b"/></radialGradient><linearGradient id="hg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e1e5e7"/><stop offset=".5" stop-color="#9ea8af"/><stop offset="1" stop-color="#677178"/></linearGradient><linearGradient id="gg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f3d46"/><stop offset="1" stop-color="#192025"/></linearGradient><marker id="ar" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0L10,5L0,10z" fill="#ffd166"/></marker></defs>`;
const ST={gnd:'fill="url(#gg)"',gl:'stroke="#f36615" stroke-width="1.5"',tire:'fill="url(#tg)" stroke="#6d777e" stroke-width="1.5"',rim:'fill="none" stroke="#9ea8af" stroke-width="1.2"',lo:'stroke="#f0f2f3" stroke-width="5" stroke-linecap="round"',up:'stroke="#62b0ff" stroke-width="5" stroke-linecap="round"',ph:'stroke="#a8d4ff" stroke-width="4" stroke-linecap="round"',bu:'fill="#1d252b" stroke="#fff" stroke-width="2"',ex:'stroke="#afb9c0" stroke-width="1.2" stroke-dasharray="5 5" opacity=".7"',as:'stroke="#ff5a5f" stroke-width="2.2"',dim:'stroke="#ffd166" stroke-width="1.6"',lb:'fill="#ebedef" font-size="12" font-family="Barlow,sans-serif" font-weight="600"'};
const line=(X,Z,a,b,st)=>`<line x1="${X(a.x)}" y1="${Z(a.z)}" x2="${X(b.x)}" y2="${Z(b.z)}" ${st}/>`;
const txt=(x,y,t,a='start',col='#ebedef',sz=12)=>`<text x="${x}" y="${y}" text-anchor="${a}" fill="${col}" font-size="${sz}" font-family="Barlow,sans-serif" font-weight="700" paint-order="stroke" stroke="#192025" stroke-width="3">${t}</text>`;
const ring=(x,y)=>`<circle cx="${x}" cy="${y}" r="11" fill="none" stroke="#ffd166" stroke-width="2.5"><animate attributeName="r" values="9;14;9" dur="1.6s" repeatCount="indefinite"/></circle>`;

// Side view. Body is fixed; the axle and ground move with travel s.
function sideSVG(W,H,s,opt={}){const c=calc(s),k=c.k,car=opt.zoom==='car';
 const g=opt.ghost,gk=g?withS(g,()=>calc(s)).k:null,xmax=car?S.wb+14:Math.max(S.lcx,S.ucx,g?g.lcx:0,g?g.ucx:0,18)+12,zmax=car?Math.max(36,S.hcg+10):Math.max(26,S.ucz+7,S.lcz+10);
 const top=opt.top||0,{X:X0,Z:Z0,sc}=frame(W,H-top,-20,xmax,-3-(opt.dims?3:0),zmax,4),X=X0,Z=z=>Z0(z)+top;s=+s,o=[DEFS];
 o.push(`<rect x="0" y="${Z(0)}" width="${W}" height="${H}" ${ST.gnd}/><line x1="0" x2="${W}" y1="${Z(0)}" y2="${Z(0)}" ${ST.gl}/>`);
 const zr=Math.max(S.lcz,S.ucz)+3-s;o.push(`<rect x="0" y="${Z(zr+3)}" width="${W}" height="${(3*sc).toFixed(1)}" fill="#394853" opacity=".8"/>`);for(const[bx,bz]of[[k.lc.x,k.lc.z+s],[k.uc.x,k.uc.z+s]])o.push(`<path d="M${X(bx-2.2)},${Z(zr)}L${X(bx+2.2)},${Z(zr)}L${X(bx+.7)},${Z(bz-s)}L${X(bx-.7)},${Z(bz-s)}Z" fill="#5a6e7c" opacity=".85"/>`);
 if(car)o.push(`<circle cx="${X(S.wb)}" cy="${Z(S.R)}" r="${(S.R*sc).toFixed(1)}" ${ST.tire} opacity=".6"/>`);
 o.push(`<circle cx="${X(k.dx)}" cy="${Z(S.R)}" r="${(S.R*sc).toFixed(1)}" ${ST.tire} ${opt.dims?'opacity=".35"':''}/><circle cx="${X(k.dx)}" cy="${Z(S.R)}" r="${(Math.min(8.5,S.R*.72)*sc).toFixed(1)}" ${ST.rim}/>`);
 const cpt={x:k.dx,z:0};
 if(opt.lines!==false){const xe=car?S.wb:xmax;
  if(c.ic&&k.ta)o.push(line(X,Z,k.la,c.ic,ST.ex),line(X,Z,k.uc,c.ic,ST.ex));else if(c.ic)o.push(line(X,Z,k.la,c.ic,ST.ex),line(X,Z,k.ua,c.ic,ST.ex));else{const e=(a,b)=>({x:a.x+(b.x-a.x)*30,z:a.z+(b.z-a.z)*30});o.push(line(X,Z,k.la,e(k.la,k.lc),ST.ex),line(X,Z,k.ua,e(k.ua,k.uc),ST.ex))}
  if(isFinite(c.tan))o.push(line(X,Z,cpt,{x:xe,z:c.tan*(xe-cpt.x)},ST.as));
  if(car){const ax=S.wb*(1-c.w.rear/100);o.push(line(X,Z,cpt,{x:S.wb,z:c.h},'stroke="#ffffff55" stroke-width="1.5" stroke-dasharray="3 4"'),`<circle cx="${X(ax)}" cy="${Z(c.h)}" r="6" fill="#ffd166" stroke="#192025" stroke-width="2"/>`,txt(X(ax)+9,Z(c.h)-6,'CG'),txt(X(S.wb)-4,Z(c.h)-8,'100% line','end','#dbe0e3',11))}}
 // axle housing rotates with the axle
 o.push(`<g transform="translate(${X(k.dx)},${Z(S.R)}) rotate(${(-(k.th+(k.tip||0))*R2D).toFixed(2)})"><rect x="0" y="${(-1.5*sc).toFixed(1)}" width="${(10*sc).toFixed(1)}" height="${(3*sc).toFixed(1)}" rx="${sc.toFixed(1)}" fill="url(#hg)"/><circle r="${(5*sc).toFixed(1)}" fill="url(#hg)" stroke="#677178"/><circle cx="${(10*sc).toFixed(1)}" r="${(1.6*sc).toFixed(1)}" fill="#ffd166" stroke="#192025"/></g>`);
 o.push(`<path d="M${X(k.la.x)},${Z(k.la.z)}L${X(k.dx)},${Z(S.R)}L${X(k.ua.x)},${Z(k.ua.z)}" fill="none" stroke="#9ea8af" stroke-width="3" stroke-linejoin="round"/>`);
 const mv=n=>gk&&(Math.abs(g[n+'x']-S[n+'x'])>1e-6||Math.abs(g[n+'z']-S[n+'z'])>1e-6),PT=['la','lc','ua','uc'];
 o.push(line(X,Z,k.la,k.lc,ST.lo),line(X,Z,k.ua,k.uc,ST.up));
 if(gk){const gl='stroke="#ffd166" stroke-width="2" stroke-dasharray="6 4" opacity=".95"';if(mv('la')||mv('lc'))o.push(line(X,Z,gk.la,gk.lc,gl));if(mv('ua')||mv('uc'))o.push(line(X,Z,gk.ua,gk.uc,gl))}
 if(gk)for(const n of PT)if(mv(n))o.push(`<circle cx="${X(gk[n].x)}" cy="${Z(gk[n].z)}" r="${car?3:4.5}" fill="#1d252b" fill-opacity=".5" stroke="#ffd166" stroke-width="1.6" stroke-dasharray="2.5 2"/>`);
 for(const n of PT)o.push(`<circle cx="${X(k[n].x)}" cy="${Z(k[n].z)}" r="${car?3:4.5}" ${mv(n)?'fill="#f36615" stroke="#fff" stroke-width="2"':ST.bu}/>`);
 if(!car&&!opt.dims){const m=(a,b)=>({x:(a.x+b.x)/2,z:(a.z+b.z)/2}),mu=m(k.ua,k.uc),ml=m(k.la,k.lc);o.push(txt(X(mu.x),Z(mu.z)-10,NM().up,'middle'),txt(X(ml.x),Z(ml.z)+20,'Lower arm','middle'))}
 if(c.ic&&opt.lines!==false){const ix=X(c.ic.x),iz=Z(c.ic.z);if(ix>-20&&ix<W+20&&iz>-20&&iz<H+20)o.push(`<circle cx="${ix}" cy="${iz}" r="6" fill="#ff5a5f" stroke="#fff" stroke-width="2"/>`,txt(ix+9,iz-8,'Arm lines meet','start','#ffb3b5',11))}
 if(opt.dims)o.push(dimsSVG(X,Z,k,opt.dims));
 return{svg:o.join(''),c}}
function dimsSVG(X,Z,k,hl){const o=[],gy=Z(0);
 const P={ax:{x:k.dx,z:S.R},la:k.la,lc:k.lc,ua:k.ua,uc:k.uc}[hl];if(!P)return'';
 const vdim=(p,lab)=>{o.push(`<line x1="${X(p.x)}" y1="${gy}" x2="${X(p.x)}" y2="${Z(p.z)+6}" ${ST.dim} marker-start="url(#ar)" marker-end="url(#ar)"/>`,txt(X(p.x)+6,(gy+Z(p.z))/2+4,lab,'start','#ffd166',13))};
 if(hl==='ax'){vdim(P,'Axle center '+frac(S.R));o.push(ring(X(P.x),Z(P.z)))}
 else{vdim(P,'Height '+frac(S[hl[0]+(hl[1]==='a'?'az':'cz')]));
  // plumb lines and fore-aft distance along the floor
  const y=gy+14;o.push(`<line x1="${X(k.dx)}" y1="${Z(S.R)}" x2="${X(k.dx)}" y2="${y+4}" stroke="#ffd16688" stroke-width="1" stroke-dasharray="3 3"/>`,`<line x1="${X(P.x)}" y1="${Z(P.z)}" x2="${X(P.x)}" y2="${y+4}" stroke="#ffd16688" stroke-width="1" stroke-dasharray="3 3"/>`);
  if(Math.abs(P.x-k.dx)>.3)o.push(`<line x1="${X(k.dx)}" y1="${y}" x2="${X(P.x)}" y2="${y}" ${ST.dim} marker-start="url(#ar)" marker-end="url(#ar)"/>`);
  const ahead=S[hl[0]+(hl[1]==='a'?'ax':'cx')];o.push(txt((X(k.dx)+X(P.x))/2,y+15,(ahead<0?'Behind axle ':'Ahead of axle ')+frac(Math.abs(ahead)),'middle','#ffd166',12));
  if(hl[1]==='c'){const a=hl[0]==='l'?k.la:k.ua,nx=-(P.z-a.z),nz=P.x-a.x,L=Math.hypot(nx,nz)||1,off=2.2,o1={x:a.x+nx/L*off,z:a.z+nz/L*off},o2={x:P.x+nx/L*off,z:P.z+nz/L*off};
   o.push(`<line x1="${X(o1.x)}" y1="${Z(o1.z)}" x2="${X(o2.x)}" y2="${Z(o2.z)}" stroke="#a8d4ff" stroke-width="1.6" marker-start="url(#ar)" marker-end="url(#ar)"/>`,txt((X(o1.x)+X(o2.x))/2,(Z(o1.z)+Z(o2.z))/2-6,'Length '+frac(len3(hl[0])),'middle','#a8d4ff',12))}
  o.push(ring(X(P.x),Z(P.z)))}
 return o.join('')}
// Top view (looking down): forward is up the screen.
function topSVG(W,H,loc,opt={}){const g=opt.g||S,L=loc||g.loc,tr=58,R=12;
 const lax=g.lax,lcx=Math.max(g.lcx,lax+10),ly=g.lsp/2,lyc=g.lspc/2;
 const uax=g.uax,ucx=g.ucx,top=Math.max(lcx,ucx,20)+4;
 const{X,Z}=frame(W,H,-tr/2-4,tr/2+4,-R-6,top,opt.pad||6),P=(y,x)=>`${X(y)},${Z(x)}`,o=[DEFS];
 const sm=opt.small;
 o.push(`<rect x="${X(-tr/2-3)}" y="${Z(R)}" width="${X(-tr/2+3)-X(-tr/2-3)}" height="${Z(-R)-Z(R)}" rx="3" fill="url(#tg)" stroke="#6d777e"/><rect x="${X(tr/2-3)}" y="${Z(R)}" width="${X(tr/2+3)-X(tr/2-3)}" height="${Z(-R)-Z(R)}" rx="3" fill="url(#tg)" stroke="#6d777e"/>`);
 o.push(`<line x1="${X(-tr/2+3)}" y1="${Z(0)}" x2="${X(tr/2-3)}" y2="${Z(0)}" stroke="#9ea8af" stroke-width="${sm?4:7}" stroke-linecap="round"/><circle cx="${X(0)}" cy="${Z(0)}" r="${sm?4:8}" fill="url(#hg)"/>`);
 const lw=sm?3:5,ar=(a,b,c,w)=>`<line x1="${a.split(',')[0]}" y1="${a.split(',')[1]}" x2="${b.split(',')[0]}" y2="${b.split(',')[1]}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"/>`;
 for(const sgn of[-1,1])o.push(ar(P(sgn*ly,lax),P(sgn*lyc,lcx),'#f0f2f3',lw));
 const uc='#62b0ff';
 if(L==='f4')for(const sgn of[-1,1])o.push(ar(P(sgn*g.uya/2,uax),P(sgn*g.uyc/2,ucx),uc,lw));
 else if(L==='ph')for(const sgn of[-1,1])o.push(ar(P(sgn*g.ups/2,uax),P(sgn*g.ups/2,ucx),uc,lw));
 else if(L==='p3')o.push(ar(P(g.uof||0,uax),P(g.uof||0,ucx),uc,lw));
 else if(L==='ta')o.push(ar(P(4,0),P(0,ucx),uc,lw+1));
 else if(L==='wa')for(const sgn of[-1,1])o.push(ar(P(0,uax),P(sgn*g.wsp/2,ucx),uc,lw));
 else if(L==='wc')for(const sgn of[-1,1])o.push(ar(P(sgn*g.wsp/2,uax),P(0,ucx),uc,lw));
 if(L==='ph'||L==='p3'||L==='ta'){if(g.wl)o.push(ar(P(-20,-5),P(-1,-5),'#a8d4ff',sm?2.5:4),ar(P(1,-5),P(20,-5),'#a8d4ff',sm?2.5:4),`<circle cx="${X(0)}" cy="${Z(-5)}" r="${sm?3.5:6}" fill="#ffd166" stroke="#1b1f23" stroke-width="1.5"/>`);else o.push(ar(P(-22,-5),P(20,-5),'#a8d4ff',sm?2.5:4))}
 if(!sm){for(const[y,x]of[[ly,lax],[-ly,lax],[lyc,lcx],[-lyc,lcx]])o.push(`<circle cx="${X(y)}" cy="${Z(x)}" r="3.5" ${ST.bu}/>`);
  const hd=(y1,y2,x,lab,col)=>{o.push(`<line x1="${X(y1)}" y1="${Z(x)}" x2="${X(y2)}" y2="${Z(x)}" stroke="${col}" stroke-width="1.6" marker-start="url(#ar)" marker-end="url(#ar)"/>`,txt(X(0),Z(x)-6,lab,'middle',col,13))};
  if(opt.hl==='l'){hd(-ly,ly,lax-4,'At axle '+frac(g.lsp),'#ffd166');hd(-lyc,lyc,lcx+2.5,'At body '+frac(g.lspc),'#ffd166')}
  if(opt.hl==='u'&&L==='p3'){const u=g.uof||0;o.push(`<line x1="${X(0)}" x2="${X(0)}" y1="${Z(-6)}" y2="${Z(ucx+3)}" stroke="#838f97" stroke-width="1.2" stroke-dasharray="5 4"/>`);if(Math.abs(u)>=.5)hd(Math.min(0,u),Math.max(0,u),ucx+1.5,'','#ffd166');o.push(txt(X(u),Z(-10),offText(u),'middle','#ffd166',13))}
  if(opt.hl==='u'&&L==='ph')hd(-g.ups/2,g.ups/2,uax-3,'Apart '+frac(g.ups),'#ffd166');
  if(opt.hl==='u'&&L==='f4'){hd(-g.uya/2,g.uya/2,uax-3,'At axle '+frac(g.uya),'#ffd166');hd(-g.uyc/2,g.uyc/2,ucx+2.5,'At body '+frac(g.uyc),'#ffd166')}
  if(opt.hl==='u'&&(L==='wa'||L==='wc'))hd(-g.wsp/2,g.wsp/2,(L==='wa'?ucx:uax)+(L==='wa'?2.5:-3),'Legs apart '+frac(g.wsp),'#ffd166');
  o.push(txt(X(0),Z(top)+2,'FRONT ↑','middle','#afb9c0',11))}
 return o.join('')}
// Rear view (looking forward from behind)
// Watts link seen from behind, at travel s: pivot, the two ends of the bell crank, and where the links bolt on
function wattsPts(s){const c=2.75,Lk=19,on1=S.wl===1,z=on1?S.wpz:S.wpz-s,d=on1?-s:s,a=Math.asin(Math.max(-1,Math.min(1,(Lk-Math.sqrt(Math.max(Lk*Lk-d*d,1)))/c)));
 return{p:{x:0,z},t:{x:-c*Math.sin(a),z:z+c*Math.cos(a)},b:{x:c*Math.sin(a),z:z-c*Math.cos(a)},ot:{x:-Lk,z:z+c+d},ob:{x:Lk,z:z-c+d}}}
function rearSVG(W,H,s){const c=calc(s),tr=S.tr||59,R=S.R,o=[DEFS],{X,Z}=frame(W,H,-tr/2-10,tr/2+10,-2,Math.max(26,(watts(S)?S.wpz:S.phCz)+6,isFinite(c.p.rc)?c.p.rc+6:0),6),P=(y,z)=>({x:y,z});
 o.push(`<rect x="0" y="${Z(0)}" width="${W}" height="${H}" ${ST.gnd}/><line x1="0" x2="${W}" y1="${Z(0)}" y2="${Z(0)}" ${ST.gl}/>`);
 for(const sg of[-1,1])o.push(`<rect x="${X(sg*tr/2-5)}" y="${Z(R*2)}" width="${X(5)-X(-5)}" height="${Z(0)-Z(2*R)}" rx="6" fill="url(#tg)" stroke="#6d777e"/>`);
 o.push(`<rect x="${X(-tr/2+5)}" y="${Z(R+1.5)}" width="${X(tr/2-5)-X(-tr/2+5)}" height="${Z(R-1.5)-Z(R+1.5)}" rx="3" fill="url(#hg)"/><circle cx="${X(0)}" cy="${Z(R)}" r="${X(5)-X(0)}" fill="url(#hg)" stroke="#677178"/>`);
 o.push(`<line x1="${X(-tr/2-8)}" x2="${X(tr/2+8)}" y1="${Z(Math.max(watts(S)?S.wpz+3:S.phCz,S.ucz)+3-s)}" y2="${Z(Math.max(watts(S)?S.wpz+3:S.phCz,S.ucz)+3-s)}" stroke="#5a6e7c" stroke-width="6" stroke-linecap="round"/>`);
 if(watts(S)){const q=wattsPts(s),dt=v=>`<circle cx="${X(v.x)}" cy="${Z(v.z)}" r="4" ${ST.bu}/>`;
  o.push(line(X,Z,q.ot,q.t,ST.ph),line(X,Z,q.ob,q.b,ST.ph),`<line x1="${X(q.t.x)}" y1="${Z(q.t.z)}" x2="${X(q.b.x)}" y2="${Z(q.b.z)}" stroke="#ffd166" stroke-width="8" stroke-linecap="round"/>`,[q.ot,q.ob,q.t,q.b].map(dt).join(''),txt(X(q.ot.x),Z(q.ot.z)-9,S.wl===1?'To frame':'To axle','middle','#dbe0e3',11),txt(X(q.ob.x),Z(q.ob.z)+18,S.wl===1?'To frame':'To axle','middle','#dbe0e3',11))}
 else if(sideLoc(S)){const p=phb(s,c.k.th),sg=p.sign,b={x:sg*S.phY,z:S.phCz-s},a={x:sg*(S.phY-p.span),z:p.za};
  o.push(line(X,Z,b,a,ST.ph),`<circle cx="${X(b.x)}" cy="${Z(b.z)}" r="4" ${ST.bu}/><circle cx="${X(a.x)}" cy="${Z(a.z)}" r="4" ${ST.bu}/>`,txt(X(b.x),Z(b.z)-9,'Body bolt','middle','#dbe0e3',11),txt(X(a.x),Z(a.z)+18,'Axle bolt','middle','#dbe0e3',11))}
 if(isFinite(c.p.rc)){o.push(`<line x1="${X(0)}" x2="${X(0)}" y1="${Z(0)}" y2="${Z(c.p.rc)}" stroke="#ffd16688" stroke-dasharray="3 3"/>`,`<circle cx="${X(0)}" cy="${Z(c.p.rc)}" r="6" fill="#ff5a5f" stroke="#fff" stroke-width="2"/>`,txt(X(0)+10,Z(c.p.rc)-6,'Roll center '+f(c.p.rc,1)+'″','start','#ffb3b5',12))}
 return o.join('')}

// ----- charts: x = travel from droop to bump, one range for everything -----
function chartSVG(rows,key,o={}){const W=340,H=170,L=38,Rr=10,Tp=10,B=26,r=CFG.range,pts=rows.filter(q=>q.ok&&isFinite(q[key]));
 if(!pts.length)return'<p class="note">No numbers in this range.</p>';
 const vs=pts.map(q=>q[key]);let lo=Math.min(...vs),hi=Math.max(...vs);
 for(const b of[o.band,o.ride])if(b){if(isFinite(b[0])&&b[0]>-1e8)lo=Math.min(lo,b[0]);if(isFinite(b[1])&&b[1]<1e8)hi=Math.max(hi,b[1])}
 if(o.zero){lo=Math.min(lo,0);hi=Math.max(hi,0)}const pad=(hi-lo)*.08||1;lo-=pad;hi+=pad;
 const X=s=>L+(s+r)/(2*r)*(W-L-Rr),Y=v=>Tp+(hi-v)/(hi-lo)*(H-Tp-B),out=[];
 if(o.band){const bx=o.bandX||r,x0=X(-bx),x1=X(bx),a=Math.max(lo,o.band[0]),b=Math.min(hi,o.band[1]);if(b>a)out.push(`<rect x="${x0}" y="${Y(b)}" width="${x1-x0}" height="${Y(a)-Y(b)}" fill="#f36615" opacity=".18"/>`);for(const v of o.band)if(v>lo&&v<hi)out.push(`<line x1="${x0}" x2="${x1}" y1="${Y(v)}" y2="${Y(v)}" stroke="#f47a33" stroke-dasharray="4 4" opacity=".8"/>`);if(bx<r)for(const x of[x0,x1])out.push(`<line x1="${x}" x2="${x}" y1="${Tp}" y2="${H-B}" stroke="#f47a33" stroke-width="1.2" opacity=".7"/>`)}
 if(o.zero&&0>lo&&0<hi)out.push(`<line x1="${L}" x2="${W-Rr}" y1="${Y(0)}" y2="${Y(0)}" stroke="#ff5a5f" stroke-width="1.2" opacity=".8"/>`);
 for(let s=-r;s<=r;s++)out.push(`<line x1="${X(s)}" x2="${X(s)}" y1="${Tp}" y2="${H-B}" stroke="#ffffff${s===0?'40':'14'}"/>`);
 if(o.ride)out.push(`<line x1="${X(0)}" x2="${X(0)}" y1="${Y(Math.min(hi,o.ride[1]))}" y2="${Y(Math.max(lo,o.ride[0]))}" stroke="#ffb98a" stroke-width="7" stroke-linecap="round" opacity=".45"/>`);
 out.push(`<polyline fill="none" stroke="#f47a33" stroke-width="3" stroke-linejoin="round" points="${pts.map(q=>X(q.s).toFixed(1)+','+Y(q[key]).toFixed(1)).join(' ')}"/>`);
 for(const q of pts)if(o.bad&&o.bad(q[key])&&Math.abs(q.s)<=(o.bandX||r)+1e-9)out.push(`<circle cx="${X(q.s)}" cy="${Y(q[key])}" r="3" fill="#ff5a5f"/>`);
 const cur=pts.reduce((a,b)=>Math.abs(b.s-UI.travel)<Math.abs(a.s-UI.travel)?b:a);out.push(`<circle cx="${X(cur.s)}" cy="${Y(cur[key])}" r="5.5" fill="#fff" stroke="#f36615" stroke-width="2.5"/>`);
 const yl=v=>`<text x="${L-5}" y="${Y(v)+4}" text-anchor="end" fill="#afb9c0" font-size="11" font-family="Barlow,sans-serif">${f(v,o.d??0)}</text>`;out.push(yl(hi-pad),yl(lo+pad));
 out.push(`<text x="${L}" y="${H-7}" fill="#afb9c0" font-size="11" font-family="Barlow,sans-serif">${r}″ droop</text><text x="${X(0)}" y="${H-7}" text-anchor="middle" fill="#afb9c0" font-size="11" font-family="Barlow,sans-serif">ride</text><text x="${W-Rr}" y="${H-7}" text-anchor="end" fill="#afb9c0" font-size="11" font-family="Barlow,sans-serif">${r}″ bump</text>`);
 const at=s=>{const q=pts.reduce((a,b)=>Math.abs(b.s-s)<Math.abs(a.s-s)?b:a);return f(q[key],o.d??0)+(o.u||'')};
 return`<div class="chart"><div class="cread"><span>${r}″ droop <b>${at(-r)}</b></span><span>ride <b>${at(0)}</b></span><span>${r}″ bump <b>${at(r)}</b></span></div><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.lab||key)} through travel">${out.join('')}</svg></div>`}

// ----- saved setups belong to a car -----
function curCar(){const c=(ls.get('sar.saves')||[])[0];if(c){c.setups=c.setups||[];c.name=S.name}return c||null}
const GK=['R','wb','hcg','dsL','lax','laz','lcx','lcz','lsp','lspc','uax','uaz','ucx','ucz','uya','uyc','ups','uof','wsp','phCz','phAz','phLen','phY','phx','wpz','wpx','phSide','loc'];
// numbers that don't apply to this layout, and how to write the ones that do
const skipK=(k,o)=>k==='loc'||k==='phSide'||(k==='wpz'||k==='wpx')&&!watts(o)||/^ph/.test(k)&&!panhard(o)||k==='uof'&&o.loc!=='p3';
const offText=v=>Math.abs(v)<1e-6?'Centered':frac(Math.abs(v))+(v>0?' to passenger':' to driver'),val=(k,v)=>k==='uof'?offText(v):frac(v);
function diffs(a,b){const o=[],da=a.dh||0,db=b.dh||0;if(da!==db){o.push('Ride height: '+dhText(db-da));if(a.loc===b.loc)a=atHeight(Object.assign(cp(D),a),db-da)||a}if(a.loc===b.loc&&sideLoc(a)&&(a.wl||0)!==(b.wl||0))o.push('Layout: '+layName(a)+' → '+layName(b));for(const k of GK){if(k!=='loc'&&k!=='phSide'&&skipK(k,b))continue;if(a[k]===b[k]||(typeof a[k]==='number'&&Math.abs(a[k]-b[k])<1e-6))continue;if(k==='loc')o.push('Layout: '+layName(a)+' → '+layName(b));else if(k==='phSide')o.push('Panhard side changed');else o.push((XN[k]||withS(b,()=>vname(k)))+': '+val(k,a[k])+' → '+val(k,b[k]))}return o}
function saveSetupSheet(){const c=curCar(),n=(c?c.setups.length:0)+1,d=new Date(),def=`Setup ${n} · ${d.toLocaleDateString(undefined,{month:'short',day:'numeric'})}`;
 $('#shBox').innerHTML=`<div class="hd"><h2 id="shT">Add this setup</h2><button type="button" class="x" data-close aria-label="Close">×</button></div><p class="note" style="font-size:16px">Adds the current geometry to the setups for <b>${esc(S.name||'My car')}</b> so you can compare it. Setups stay until you leave the page, and every one goes in your exported .txt file.</p><div class="fld" style="margin-top:12px"><label for="setname">Setup name</label><input id="setname" class="txt" maxlength="60" value="${esc(def)}" autocomplete="off"></div>${hist.length&&c?'':''}<div class="row" style="margin-top:16px"><button type="button" class="btn grow" data-close>Cancel</button><button type="button" class="btn pri grow" data-act="dosavesetup">Add setup</button></div>`;
 $('#shBox').style.height='auto';$('#sheet').hidden=false;$('#sheet').dataset.id='save';setTimeout(()=>{const i=$('#setname');i&&i.select()},50)}
function doSaveSetup(){track('setup_added');const nm=(($('#setname')||{}).value||'').trim().slice(0,60)||'Setup',sv=ls.get('sar.saves')||[],car=(S.name||'My car').trim().slice(0,60);S.name=car;
 let i=sv.length?0:-1;if(i<0){sv.push({name:car,S:cp(Object.assign({},BASE,{name:car})),setups:[]});i=0}sv[0].name=car;
 const st=sv[i].setups=sv[i].setups||[],j=st.findIndex(s=>s.name===nm),rec={name:nm,at:Date.now(),S:cp(S)};if(j>=0)st[j]=rec;else st.push(rec);
 setSaves(sv);saveCar();closeSheet();toast(`Added "${nm}". Export to keep it.`);render()}
function setupsHTML(){const c=curCar();if(!c)return`<p class="note">Add setups from Report or Tune to compare them. They stay until you leave the page and all go in your exported .txt file.</p>`;
 if(!c.setups.length)return`<p class="note">No setups yet. Use "Add this setup" on Report or Tune.</p>`;
 return`<div class="fields">${c.setups.map((s,i)=>{const M=withS(Object.assign(cp(D),s.S),()=>evalCar()),df=diffs(c.S,s.S),on=!diffs(s.S,S).length;
  return`<div class="move" style="${on?'border-color:#f47a33':''}"><div><b>${esc(s.name)}</b>${on?' <span class="pill ok">Loaded</span>':''}<div class="note" style="margin:2px 0 0">${new Date(s.at).toLocaleDateString()} · AS ${f(M.asRide,0)}% · pinion ±${f(M.pinMax,1)}° · RC ${f(M.rc,1)}″</div></div><div class="row"><button type="button" class="btn sm pri" data-loadset="${i}">Load</button><button type="button" class="btn sm dang" data-delset="${i}" aria-label="Delete ${esc(s.name)}">✕</button></div>
  <div class="eff" style="display:block"><div class="note" style="margin:0;font-size:13px">${df.length?'Changes from the measured car:':'Same as the measured car.'}</div>${df.slice(0,8).map(x=>`<div style="font-size:14px;color:#dbe0e3">• ${esc(x)}</div>`).join('')}${df.length>8?`<div class="note" style="font-size:13px">+${df.length-8} more</div>`:''}</div></div>`}).join('')}</div>`}

// ----- compare two setups of one car -----
const CA='#62b0ff',CB='#ffb547';
function cmpOpts(car){const o=[{id:'m',n:'Measured car',S:car.S}];car.setups.forEach((s,i)=>o.push({id:'s'+i,n:s.name,S:s.S}));if(car.name===S.name)o.push({id:'cur',n:'On screen now (unsaved)',S:cp(S)});return o}
function cmpState(){const sv=ls.get('sar.saves')||[];if(!sv.length)return null;let ci=sv.findIndex(s=>s.name===UI.cmpCar);if(ci<0)ci=Math.max(0,sv.findIndex(s=>s.name===S.name));const car=sv[ci];car.setups=car.setups||[];
 const opts=cmpOpts(car),pick=(id,def)=>opts.find(o=>o.id===id)||opts[def]||opts[0];const A=pick(UI.cmpA,0),B=opts.find(o=>o.id===UI.cmpB)||opts.find(o=>o.id!==A.id)||opts[0];UI.cmpCar=car.name;UI.cmpA=A.id;UI.cmpB=B.id;
 const full=x=>Object.assign(cp(D),cp(x.S));return{sv,car,opts,A:{...A,S:full(A)},B:{...B,S:full(B)}}}
function multiChart(series,key,o={}){const W=340,H=170,L=38,Rr=10,Tp=10,B=26,r=CFG.range;let vs=[];for(const s of series)for(const q of s.rows)if(q.ok&&isFinite(q[key]))vs.push(q[key]);if(!vs.length)return'<p class="note">No numbers in this range.</p>';
 let lo=Math.min(...vs),hi=Math.max(...vs);if(o.band){lo=Math.min(lo,o.band[0]);hi=Math.max(hi,o.band[1])}if(o.zero){lo=Math.min(lo,0);hi=Math.max(hi,0)}const pad=(hi-lo)*.08||1;lo-=pad;hi+=pad;
 const X=s=>L+(s+r)/(2*r)*(W-L-Rr),Y=v=>Tp+(hi-v)/(hi-lo)*(H-Tp-B),out=[];
 if(o.band){const bx=o.bandX||r,x0=X(-bx),x1=X(bx),a=Math.max(lo,o.band[0]),b=Math.min(hi,o.band[1]);if(b>a)out.push(`<rect x="${x0}" y="${Y(b)}" width="${x1-x0}" height="${Y(a)-Y(b)}" fill="#f36615" opacity=".18"/>`);for(const v of o.band)if(v>lo&&v<hi)out.push(`<line x1="${x0}" x2="${x1}" y1="${Y(v)}" y2="${Y(v)}" stroke="#f47a33" stroke-dasharray="4 4" opacity=".6"/>`);if(bx<r)for(const x of[x0,x1])out.push(`<line x1="${x}" x2="${x}" y1="${Tp}" y2="${H-B}" stroke="#f47a33" stroke-width="1.2" opacity=".7"/>`)}
 if(o.zero&&0>lo&&0<hi)out.push(`<line x1="${L}" x2="${W-Rr}" y1="${Y(0)}" y2="${Y(0)}" stroke="#ff5a5f" stroke-width="1.2" opacity=".8"/>`);
 for(let s=-r;s<=r;s++)out.push(`<line x1="${X(s)}" x2="${X(s)}" y1="${Tp}" y2="${H-B}" stroke="#ffffff${s===0?'40':'14'}"/>`);
 series.forEach((s,i)=>{const pts=s.rows.filter(q=>q.ok&&isFinite(q[key]));out.push(`<polyline fill="none" stroke="${s.c}" stroke-width="3" ${i?'stroke-dasharray="7 4"':''} stroke-linejoin="round" points="${pts.map(q=>X(q.s).toFixed(1)+','+Y(q[key]).toFixed(1)).join(' ')}"/>`)});
 const yl=v=>`<text x="${L-5}" y="${Y(v)+4}" text-anchor="end" fill="#afb9c0" font-size="11" font-family="Barlow,sans-serif">${f(v,o.d??0)}</text>`;out.push(yl(hi-pad),yl(lo+pad));
 out.push(`<text x="${L}" y="${H-7}" fill="#afb9c0" font-size="11" font-family="Barlow,sans-serif">${r}″ droop</text><text x="${X(0)}" y="${H-7}" text-anchor="middle" fill="#afb9c0" font-size="11" font-family="Barlow,sans-serif">ride</text><text x="${W-Rr}" y="${H-7}" text-anchor="end" fill="#afb9c0" font-size="11" font-family="Barlow,sans-serif">${r}″ bump</text>`);
 const at=(s,x)=>{const q=s.rows.find(q=>Math.abs(q.s-x)<1e-6);return q&&q.ok&&isFinite(q[key])?f(q[key],o.d??0)+(o.u||''):'—'};
 const tb=`<table class="tbl" style="margin-top:4px;font-size:14px"><thead><tr><th></th><th>${r}″ droop</th><th>Ride</th><th>${r}″ bump</th></tr></thead><tbody>${series.map(s=>`<tr><td><span style="display:inline-block;width:14px;height:4px;border-radius:2px;background:${s.c};vertical-align:middle;margin-right:6px"></span>${s.tag}</td><td>${at(s,-r)}</td><td>${at(s,0)}</td><td>${at(s,r)}</td></tr>`).join('')}</tbody></table>`;
 return`<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(o.lab||key)} compared">${out.join('')}</svg></div>${tb}`}
function cmpSide(W,H,A,B){const ka=withS(A,()=>calc(0)),kb=withS(B,()=>calc(0)),xm=Math.max(A.lcx,A.ucx,B.lcx,B.ucx,18)+12,zm=Math.max(26,A.ucz+7,B.ucz+7,A.lcz+10,B.lcz+10);
 const{X,Z,sc}=frame(W,H,-20,xm,-3,zm,4),o=[DEFS];o.push(`<rect x="0" y="${Z(0)}" width="${W}" height="${H}" ${ST.gnd}/><line x1="0" x2="${W}" y1="${Z(0)}" y2="${Z(0)}" ${ST.gl}/>`);
 o.push(`<circle cx="${X(0)}" cy="${Z(A.R)}" r="${(A.R*sc).toFixed(1)}" ${ST.tire} opacity=".35"/>`);
 for(const[c,col,dash]of[[ka,CA,''],[kb,CB,'stroke-dasharray="8 5"']]){const k=c.k;
  if(c.ic)o.push(`<line x1="${X(k.la.x)}" y1="${Z(k.la.z)}" x2="${X(c.ic.x)}" y2="${Z(c.ic.z)}" stroke="${col}" stroke-width="1" opacity=".5" stroke-dasharray="3 4"/><line x1="${X(k.ua.x)}" y1="${Z(k.ua.z)}" x2="${X(c.ic.x)}" y2="${Z(c.ic.z)}" stroke="${col}" stroke-width="1" opacity=".5" stroke-dasharray="3 4"/>`);
  for(const[a,b]of[[k.la,k.lc],[k.ua,k.uc]])o.push(`<line x1="${X(a.x)}" y1="${Z(a.z)}" x2="${X(b.x)}" y2="${Z(b.z)}" stroke="${col}" stroke-width="4.5" stroke-linecap="round" ${dash}/>`);
  for(const p of[k.la,k.lc,k.ua,k.uc])o.push(`<circle cx="${X(p.x)}" cy="${Z(p.z)}" r="4" fill="#1d252b" stroke="${col}" stroke-width="2"/>`);
  if(c.ic){const ix=X(c.ic.x),iz=Z(c.ic.z);if(ix>0&&ix<W&&iz>0&&iz<H)o.push(`<circle cx="${ix}" cy="${iz}" r="5" fill="${col}" stroke="#192025" stroke-width="2"/>`)}}
 return o.join('')}
function pCompare(){const st=cmpState();
 const head=`<div class="ph"><div><h2>Compare</h2><p class="lead">Two setups of one car, on the same charts.</p></div><button type="button" class="btn sm" data-go="setup">← Setup</button></div>`;
 if(!st)return head+`<section class="card"><h3>No saved cars yet</h3><p>Save a car on the Setup page, then save setups from Report or Tune. They show up here to compare.</p><button type="button" class="btn pri wide" style="margin-top:10px" data-go="setup">Go to Setup</button></section>`;
 const{sv,car,opts,A,B}=st,sel=(id,v)=>`<select id="${id}" class="txt">${opts.map(o=>`<option value="${o.id}" ${o.id===v?'selected':''}>${esc(o.n)}</option>`).join('')}</select>`;
 const MA=withS(A.S,()=>evalCar()),MB=withS(B.S,()=>evalCar()),t=withS(A.S,()=>T()),cA=withS(A.S,()=>checks(MA,t)),cB=withS(B.S,()=>checks(MB,t));
 const fv=x=>x.na?'n/a':x.yn?(x.ok?'Yes':'No'):Array.isArray(x.v)?f(x.v[0],x.d)+'–'+f(x.v[1],x.d)+x.u:f(x.v,x.d)+x.u;
 const df=diffs(A.S,B.S),same=A.id===B.id,ser=[{rows:MA.rows,c:CA,tag:'A'},{rows:MB.rows,c:CB,tag:'B'}];
 const tag=(c,l)=>`<span style="display:inline-grid;place-items:center;width:22px;height:22px;border-radius:6px;background:${c};color:#192025;font-weight:800;font-size:13px;margin-right:6px">${l}</span>`;
 return head+`<section class="card"><div class="fields"><div class="fld"><label for="cmpcar">Car</label><select id="cmpcar" class="txt">${sv.map(s=>`<option ${s.name===car.name?'selected':''}>${esc(s.name)}</option>`).join('')}</select></div>
 <div class="fld"><label for="cmpA">${tag(CA,'A')}Solid line</label>${sel('cmpA',A.id)}</div><div class="fld"><label for="cmpB">${tag(CB,'B')}Dashed line</label>${sel('cmpB',B.id)}</div></div>
 ${opts.length<2?'<p class="note">This car has no saved setups yet. Save one from Report or Tune to compare it with the measured car.</p>':same?'<p class="note">A and B are the same. Pick a different one.</p>':''}${rangeSeg()}</section>
 <section class="card"><h3>Side view at ride height</h3><div class="diag" style="margin-top:8px"><svg viewBox="0 0 360 220" role="img" aria-label="Both setups overlaid">${cmpSide(360,220,A.S,B.S)}</svg></div><div class="legend" style="padding:8px 0 0"><span><i style="background:${CA}"></i>A: ${esc(A.n)}</span><span><i style="background:${CB}"></i>B: ${esc(B.n)}</span></div>
 <div class="sec"><h4>What's different, A → B</h4>${df.length?`<ul>${df.map(x=>`<li>${esc(x)}</li>`).join('')}</ul>`:'<p>No geometry differences.</p>'}</div></section>
 <section class="card"><h3>Numbers</h3><p class="note">Targets for ${USES[A.S.use]?USES[A.S.use][0].toLowerCase():'drift'}, checked over ±${CFG.range}″.</p><table class="tbl"><thead><tr><th>Check</th><th>${tag(CA,'A')}</th><th>${tag(CB,'B')}</th></tr></thead><tbody>${cA.map((c,i)=>`<tr><td>${c.lab}</td><td class="${c.ok?'ok':'no'}">${fv(c)}</td><td class="${cB[i].ok?'ok':'no'}">${fv(cB[i])}</td></tr>`).join('')}</tbody></table></section>
 <section class="card"><h3>Anti-squat</h3>${multiChart(ser,'as',{bandX:MA.bandR,band:[t.bandLo,t.bandHi],u:'%',lab:'Anti-squat'})}</section>
 <section class="card"><h3>Pinion change</h3>${multiChart(ser,'pin',{band:[-t.pin,t.pin],d:1,u:'°',lab:'Pinion change'})}</section>
 <section class="card"><h3>Roll center</h3>${multiChart(ser,'rc',{band:[t.rcLo,t.rcHi],d:1,u:'″',lab:'Roll center'})}</section>
 <section class="card"><h3>Arm lines meet, distance ahead</h3>${multiChart(ser.map(s=>({...s,rows:s.rows.map(q=>({...q,icL:q.par||Math.abs(q.icL)>300?NaN:q.icL}))})),'icL',{band:[t.icLo,t.icHi],d:0,u:'″',lab:'Meeting point distance'})}</section>
 <section class="card"><h3>Roll steer</h3>${multiChart(ser,'rs',{band:[t.rsLo,t.rsHi],d:3,lab:'Roll steer'})}</section>
 <section class="card"><h3>Angle between the arm lines</h3><p class="note">Above the red line, the lines meet ahead of the axle.</p>${multiChart(ser,'gap',{zero:1,d:1,u:'°',lab:'Arm line angle'})}</section>
 <div class="row"><button type="button" class="btn grow" data-cmpload="A">Load A</button><button type="button" class="btn grow" data-cmpload="B">Load B</button></div>`}

// ----- pages -----
const ICON={setup:'<path d="M4 6h16M4 12h10M4 18h7"/><circle cx="18" cy="16" r="3"/>',measure:'<path d="M3 17 17 3l4 4L7 21z"/><path d="m7 13 2 2m1-5 2 2m1-5 2 2"/>',report:'<path d="M4 20V10m6 10V4m6 16v-7m4 7H2"/>',tune:'<circle cx="7" cy="7" r="3"/><circle cx="17" cy="17" r="3"/><path d="M10 7h11M3 17h11M3 7h1m16 10h1"/>',settings:'<circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M5 19l2-2M17 7l2-2"/>'};
const TABS=[['setup','Setup'],['measure','Measure'],['tune','Tune'],['report','Report'],['settings','Settings']];
function flushActive(){const a=document.activeElement;if(a&&a.matches&&a.matches('input[data-k],input[data-tgt],input[data-fact]'))commit(a)}
function render(){flushActive();
 $('#nav').innerHTML=TABS.map(([k,n])=>`<button type="button" data-tab="${k}" ${UI.tab===k?'aria-current="page"':''}><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>${n}</button>`).join('');
 $('#sub').textContent=`${S.name||'My car'} · ${layName(S)} · ${USES[S.use][0]}`;
 const P={setup:pSetup,measure:pMeasure,report:pReport,tune:pTune,settings:pSettings,compare:pCompare}[UI.tab]||pSetup;
 $('#app').innerHTML=`<div class="page">${P()}</div><footer class="foot"><a href="/"><img src="images/logo-wordmark.png" alt="Hit It Autosport" width="140" height="23"></a><p>Free tool from <a href="/">Hit It Autosport</a>. Estimates only: check clearance at full bump, droop and roll, and test before you race. <a href="resources.html">More calculators and guides</a></p></footer>`;after();saveUI()}
function after(){if(UI.tab==='report')drawStage();document.dispatchEvent(new Event('rearcalc:render'))}

function pSetup(){const t=T(),sv=ls.get('sar.saves')||[];
 return`<div class="ph"><div><h2>Setup</h2><p class="lead">Pick the layout and what the car is for. Then measure.</p></div></div>
 <details class="card guide" data-d="guide" ${UI.open.guide===0?'':'open'}><summary><h3>Quick guide</h3></summary>
 <ol class="gsteps"><li><b>Setup</b> Pick your rear layout and what the car is for.</li><li><b>Measure</b> Enter your pivot points. The diagrams show where to measure.</li><li><b>Tune</b> Run Auto fix, or pick single bolt moves yourself.</li><li><b>Report</b> See it move in 3D, what meets the targets and what to change.</li><li><b>Export</b> Nothing saves on this site, so export a .txt file to pick up later.</li></ol>
 <p class="note">Our targets are a starting point. Want different numbers? Change them in Settings.</p>
 <button type="button" class="btn sm" data-go="settings">Change targets in Settings</button></details>
 <section class="card"><h3>Car</h3><div class="fields"><div class="fld"><label for="cname">Name</label><input id="cname" class="txt" value="${esc(S.name||'')}" maxlength="60" autocomplete="off"></div>
 </div>
 <p class="note">Every car starts from the factory SN95 numbers. Open a .txt file and that car becomes the baseline instead.</p><p class="note" style="font-size:13px">${syncNote()}</p><div class="row" style="margin-top:10px"><button type="button" class="btn sm pri" data-act="exp">Export</button><button type="button" class="btn sm" data-act="openfile">Open a .txt file</button><button type="button" class="btn sm ghost" data-act="newcar">Start a new car</button></div></section>
 <section class="card"><div class="row"><h3 class="grow">Setups for ${esc(S.name||'this car')}</h3><button type="button" class="btn sm pri" data-act="savesetup">Add current</button></div>${setupsHTML()}${curCar()?`<button type="button" class="btn wide" style="margin-top:10px" data-go="compare">Compare setups →</button>`:''}</section>
 <section class="card"><h3>Rear suspension type</h3><p>Tap the one on the car. The drawing is looking down from above, front of the car at the top.</p><div class="types" style="margin-top:10px">${Object.entries(LOCS).map(([k,v])=>`<button type="button" class="type" data-loc="${k}" aria-pressed="${S.loc===k&&!watts(S)&&!UI.wpick}"><svg viewBox="0 0 92 70" aria-hidden="true">${topSVG(92,70,k,{small:1,pad:2,g:Object.assign({},D,FACT0,k==='f4'?{}:{lax:.5,lcx:18,lsp:40,lspc:40,uax:k==='wa'?6:k==='wc'?0:3.5,ucx:k==='p3'?26:k==='wa'?28:k==='wc'?22:13,wsp:30})})}</svg><span><b>${v.n}</b><span>${v.s}</span></span></button>${k==='p3'?wattsCard():''}`).join('')}</div><p class="note" style="margin-top:10px">${UI.wpick?'':watts(S)?LOCS[S.loc].d.replace(/ and a panhard bar/,' and a Watts link').replace(/ The panhard bar holds[^.]*\./,'').replace(/ and a 41″ bar are/,' are').replace(/ the 37.5″ panhard is their number, and/,''):LOCS[S.loc].d}</p></section>
 <section class="card"><h3>What the car is for</h3><p>This sets the targets the report and Tune aim for. You can edit them in Settings.</p><div class="uses" style="margin-top:10px">${Object.entries(USES).map(([k,v])=>`<button type="button" class="use" data-use="${k}" aria-pressed="${S.use===k}"><b>${v[0]}</b><span>${v[1]}</span></button>`).join('')}</div>
 <table class="tbl"><tbody><tr><td>Anti-squat at ride height</td><td>${t.asLo}–${t.asHi}%</td></tr><tr><td>Anti-squat within ±${Math.min(CFG.band||2,CFG.range)}″</td><td>${t.bandLo}–${t.bandHi}%</td></tr><tr><td>Pinion change, max</td><td>±${f(t.pin,1)}°</td></tr><tr><td>Arm lines meet</td><td>${t.icLo}–${t.icHi}″ ahead, ${t.ichLo}–${t.ichHi}″ high</td></tr><tr><td>Roll center</td><td>${t.rcLo<=0&&t.rcHi>=30?'No target':f(t.rcLo,1)+'–'+f(t.rcHi,1)+'″'}</td></tr><tr><td>Roll steer</td><td>${f(t.rsLo,2)} to ${f(t.rsHi,2)}</td></tr><tr><td>Lower arms</td><td>${f(t.llLo,1)}–${f(t.llHi,1)}″ uphill toward axle</td></tr></tbody></table><p class="note" style="font-size:13px">Starting windows from the Solid-Axle Rear Geometry Study. Build in adjustment around them, then test.</p></section>
 <button type="button" class="btn pri wide" data-go="measure">Next: measure →</button>`}

// Watts link gets its own card: people look for it by name. Tapping it asks which arms go with it, then where the pivot bolts on.
const WATTSNEW='<b>Preliminary.</b> The Watts link is new to this calculator and the numbers it starts with are estimates, not from a real car. Measure yours, and double-check before you cut, drill or weld anything.';
function wattsCard(){const on=watts(S)||UI.wpick,g=Object.assign({},D,FACT0,{wl:1,lax:.5,lcx:18,lsp:40,lspc:40,uax:3.5,ucx:13});
 return`<button type="button" class="type" data-watts aria-pressed="${on}"><svg viewBox="0 0 92 70" aria-hidden="true">${topSVG(92,70,'ph',{small:1,pad:2,g})}</svg><span><b>Watts link</b><span>Bell crank in the middle, a link to each side</span></span></button>${on?`<div class="wpick" id="wpick"><div class="prelim" role="note">${WATTSNEW}</div><h4>Which arms does it have?</h4><div class="seg" role="group" aria-label="Arms">${[['p3','3-link'],['ph','5-link'],['ta','Torque arm']].map(([k,n])=>`<button type="button" data-wloc="${k}" aria-pressed="${watts(S)&&!UI.wpick&&S.loc===k}">${n}</button>`).join('')}</div><p class="note"><b>3-link:</b> two lower arms and one upper. <b>5-link:</b> two lowers and two uppers. <b>Torque arm:</b> two lowers and one long arm bolted to the axle.</p>
 ${UI.wpick?'':`<h4>Where does the center pivot bolt on?</h4><div class="seg" role="group" aria-label="Pivot">${[[1,'Axle'],[2,'Chassis']].map(([k,n])=>`<button type="button" data-wl="${k}" aria-pressed="${S.wl===k}">${n}</button>`).join('')}</div><p class="note">${S.wl===1?'On the axle or diff cover, with the links going out to the frame. Roll center stays at nearly the same height off the ground.':'On the chassis, with the links going out to the axle tubes. Roll center rides up and down with the body.'}</p><p class="note">Every number starts as a Mustang. On anything else, measure all of yours, wheelbase included.</p>`}</div>`:''}`}
// Change the rear layout on both the measured car and this setup. wl: 0 no Watts link, 1 pivot on the axle, 2 on the chassis
let wStart=null;
function setLayout(loc,wl){const was=S.loc,had=watts(S),dh=S.dh;UI.wpick=false;if(dh)S=toHeight(S,BASE,0)||S;
 S.wl=BASE.wl=0;const kit=startKit(S,was,loc);startKit(BASE,was,loc);S.loc=BASE.loc=loc;let t=kit&&KITS[loc]?'Started with '+KITS[loc]+' numbers. Measure yours.':kit&&STARTS[loc]?'Starts with the axle pivot clear of the diff. Measure yours.':'';
 // until the pivot is measured, start it at the roll center this layout's panhard bar would give
 if(wl&&(BASE.wpz===D.wpz||BASE.wpz===wStart)&&!(had&&was===loc)){wStart=S.wpz=BASE.wpz=Math.round(Math.max(5,Math.min(20,phb(0).rc||12))*8)/8;t=`Pivot height starts at ${frac(wStart)}. Measure yours.`}
 S.wl=BASE.wl=wl;if(dh)S=toHeight(S,BASE,dh)||S;if(t)toast(t);saveBase();changed();render()}
// slide the third link: the bar, the number box and the drawing stay in step
const OFFMAX=14;
const slideHTML=()=>`<input type="range" id="uofr" min="${-OFFMAX}" max="${OFFMAX}" step=".25" value="${S.uof||0}" aria-label="Slide the third link toward driver or passenger"><div class="slab"><span>Driver</span><b id="uofn">${offText(S.uof||0)}</b><span>Passenger</span></div>`;
const diffHTML=()=>{const q=inDiff(S),w=S.loc==='wa'?'wishbone\'s axle joint':'third link\'s axle pivot';return q?`<div class="warnbox" id="diffw"><b>The ${w} is inside the diff.</b> Raise it to about ${frac(Math.ceil(q*4)/4)} or more${S.loc==='p3'?', or slide it off to the side':', or move it ahead of the diff'}. Sized for a Ford 8.8, so check yours.</div>`:'<div id="diffw"></div>'};
function offSync(){const r=$('#uofr'),n=$('#uofn'),w=$('#diffw'),d=$('#offd');if(r)r.value=S.uof;if(n)n.textContent=offText(S.uof);if(w)w.outerHTML=diffHTML();if(d)d.innerHTML=measDiag({d:{v:'top',hl:'u'}})}
function offCard(){return S.loc!=='p3'?'':`<section class="card" id="offset"><h3>Third link, side to side</h3><p>Slide it off center, both ends together. Anti-squat, pinion, roll center and roll steer here don't change with it. What it changes is how evenly the two rear tires load under power, and this calculator doesn't work that out yet.</p><div id="offd" style="margin-top:10px">${measDiag({d:{v:'top',hl:'u'}})}</div><div class="fields">${fieldHTML(['uof','Off center: + passenger, − driver','in',.25])}</div></section>`}
function fieldHTML([k,l,u,st,help]){let v=getV(k);if(k==='rh'&&!v)v=NaN;return`<div class="fld"><label for="f-${k}">${l}${u?` <i>${u}</i>`:''}</label><div class="stp"><button type="button" data-k="${k}" data-st="${-st}" aria-label="Less ${l}">−</button><input id="f-${k}" data-k="${k}" inputmode="text" autocomplete="off" value="${isFinite(v)?+(+v).toFixed(3):''}"><button type="button" data-k="${k}" data-st="${st}" aria-label="More ${l}">+</button></div>${k==='uof'?slideHTML():''}${help?`<div class="calc">${help}</div>`:''}${/len$/.test(k)?`<div class="calc" id="calc-${k}">${lenNote(k)}</div>`:''}${SPK[k]?`<div class="calc" id="calc-${k}">${lenNote(k)}</div>`:''}</div>`}
const SPK={lsp:'l',lspc:'l',uya:'u',uyc:'u',ups:'u',wsp:'u'};
function lenNote(k){if(SPK[k]){const p=SPK[k];return`${p==='l'?'Lower arm':NM().w?'Wishbone leg':'Upper arm'} length now ${frac(len3(p))} bolt to bolt (side view stays ${frac(arm(p).len)})`}const p=k[0].toLowerCase(),a=arm(p),dy=dyA(p);return`Side view ${f(a.len,2)}″ at ${fs(a.ang,1)}° ${Math.abs(dy)>.05?`· ${f(Math.abs(dy),2)}″ sideways`:''}`}
function measDiag(st){if(!st.d)return'';const W=360,H=st.d.v==='top'?260:230;
 const svg=st.d.v==='top'?topSVG(W,H,null,{hl:st.d.hl}):st.d.v==='rear'?rearSVG(W,H,0):sideSVG(W,H,0,{dims:st.d.hl,lines:false}).svg;return`<div class="diag"><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Where to measure">${svg}</svg></div>`}
const TAPE=.5,TAPEMIN=15;
function tapeErr(k){const at=d=>withS(Object.assign(cp(S),{[k]:S[k]+d}),()=>{const c=calc(0);return c.k.ok?c.as:NaN}),v=[at(-TAPE),at(TAPE)];if(!v.every(isFinite))return null;const lo=Math.min(...v),hi=Math.max(...v),now=calc(0).as;return{lo,hi,now,sw:Math.max(hi-now,now-lo)}}
function twiceHTML(id){const k={ua:'uaz',uc:'ucz'}[id],e=k&&tapeErr(k);return e&&e.sw>=TAPEMIN?`<div class="twice"><b>Measure this height twice.</b> Being ½″ off here moves anti-squat about ${f(e.sw,0)} points: anywhere from ${f(e.lo,0)}% to ${f(e.hi,0)}% instead of ${f(e.now,0)}%.</div>`:''}
function pMeasure(){if(S.dh)return`<div class="ph"><div><h2>Measure</h2></div></div><section class="card"><h3>${dhText(S.dh)} right now</h3><p>Measurements go in at the height you measured the car. Put it back to that height to check or edit them. Your bolt moves stay.</p><button type="button" class="btn pri wide" style="margin-top:10px" data-act="dhzero">Back to measured height</button></section>`;
 const st=STEPS();UI.step=Math.min(UI.step,st.length);
 const head=`<div class="ph"><div><h2>Measure</h2><p class="lead">One spot at a time. The yellow ring is what to measure.</p></div></div><div class="seg" role="group" aria-label="View"><button type="button" data-mview="steps" aria-pressed="${UI.mview==='steps'}">Step by step</button><button type="button" data-mview="list" aria-pressed="${UI.mview==='list'}">All numbers</button></div>`;
 if(UI.mview==='list')return head+st.map(s=>`<section class="card"><h3>${s.t}</h3>${twiceHTML(s.id)}${s.side?sideSel():''}<div class="fields">${s.f.map(fieldHTML).join('')}</div></section>`).join('')+`<button type="button" class="btn pri wide" data-go="tune">Next: tune →</button>`;
 if(UI.step>=st.length)return head+`<section class="card"><h3>All measured</h3><p>Check the report. Anything that looks off usually comes from a height or a fore-aft number with the wrong sign.</p><div class="steplist">${st.map((s,i)=>`<button type="button" data-step="${i}">${s.t}<span>Edit</span></button>`).join('')}</div></section><button type="button" class="btn pri wide" data-go="tune">Next: tune →</button>`;
 const s=st[UI.step];
 return head+`<div class="prog" aria-hidden="true">${st.map((_,i)=>`<i class="${i<UI.step?'done':i===UI.step?'on':''}"></i>`).join('')}</div>
 <section class="card"><div class="kick">Step ${UI.step+1} of ${st.length}</div><h3 style="margin-top:2px">${s.t}</h3><div style="margin-top:10px" id="mdiag">${measDiag(s)}</div><div class="how">${s.how}</div>${s.id==='ua'||s.id==='uof'?diffHTML():''}${twiceHTML(s.id)}${s.side?sideSel():''}<div class="fields">${s.f.map(fieldHTML).join('')}</div></section>
 <div class="row"><button type="button" class="btn grow" data-step="${UI.step-1}" ${UI.step?'':'disabled'}>← Back</button><button type="button" class="btn pri grow" data-step="${UI.step+1}">${UI.step===st.length-1?'Finish':'Next →'}</button></div>
 <details class="card" ${op('jump')}><summary>Jump to a step</summary><div class="steplist">${st.map((x,i)=>`<button type="button" data-step="${i}">${i+1}. ${x.t}<span>${i===UI.step?'Here':''}</span></button>`).join('')}</div></details>`}
const sideSel=()=>`<div class="fld" style="margin-top:10px"><label>Body bolt is on the</label><div class="seg"><button type="button" data-side="drv" aria-pressed="${S.phSide==='drv'}">Driver side</button><button type="button" data-side="pass" aria-pressed="${S.phSide==='pass'}">Passenger side</button></div></div>`;

const rangeSeg=()=>`<div class="fld"><label>Charts, pinion and safety checks, each way</label><div class="seg" role="group" aria-label="Full travel checked">${[2,3,4,5].map(r=>`<button type="button" data-range="${r}" aria-pressed="${CFG.range===r}">±${r}″</button>`).join('')}</div></div><div class="fld"><label>Anti-squat band checked within</label><div class="seg" role="group" aria-label="Anti-squat band travel">${[1,1.5,2,2.5,3].filter(b=>b<=CFG.range).map(b=>`<button type="button" data-band="${b}" aria-pressed="${Math.min(CFG.band||2,CFG.range)===b}">±${b}″</button>`).join('')}</div><div class="calc">The travel the car really uses. Anti-squat has to stay in its band here. Pinion and the safety checks cover the full chart.</div></div>`;
function kpis(M,ch){const t=T(),g=id=>ch.find(c=>c.id===id),pl=c=>c.na?'':c.ok?'<span class="pill ok">✓</span>':'<span class="pill no">!</span>';
 const as=g('as'),band=g('band'),asOk=as.ok&&band.ok,req=['pos','bind'].map(g),warn=['ahead','par'].map(g).filter(c=>!c.na),sOk=req.every(c=>c.ok),wOk=warn.every(c=>c.ok);
 const rsw=M.rs>.005?'roll understeer':M.rs<-.005?'roll oversteer':'neutral',icl=g('icl'),ich=g('ich'),icW=icl.ok&&!icl.na&&!ich.ok,ll=g('ll'),noRC=t.rcLo<=0&&t.rcHi>=30;
 const where=c=>c.at===null||c.at===undefined?'':` at ${c.at>0?'bump':c.at<0?'droop':'ride'} ${c.at?f(Math.abs(c.at),2)+'″':''}`;
 const te=tapeErr('ucz'),teT=te&&te.sw>=TAPEMIN?`<span class="t">${f(te.lo,0)}–${f(te.hi,0)}% with ½″ of error in ${S.loc==='wa'?'wishbone frame mount':S.loc==='wc'?'wishbone point':S.loc==='ta'?'torque arm front mount':'upper arm body bolt'} height</span>`:'';
 let h=`<div class="kpis">
 <button type="button" class="kpi ${asOk?'':'bad'}" data-sheet="as"><span class="k">Anti-squat</span><span class="v">${f(M.asRide,0)}<small>%</small></span><span class="t">${f(M.asMin,0)}–${f(M.asMax,0)}% within ±${M.bandR}″</span><span class="t">Target ${t.asLo}–${t.asHi}%</span>${teT}${asOk?'<span class="pill ok">✓</span>':'<span class="pill no">!</span>'}<span class="more">Details →</span></button>
 <button type="button" class="kpi ${icl.ok?'':'bad'}" data-sheet="ic"><span class="k">Arm lines meet</span><span class="v">${icl.na?'—':f(M.icL,0)}<small>″ ahead</small></span><span class="t">${icl.na?(M.par?'Arms near parallel: distance means little':'—'):f(M.icH,1)+'″ high'}</span><span class="t">Target ${t.icLo}–${t.icHi}″ ahead, ${f(t.ichLo,0)}–${f(t.ichHi,0)}″ high</span>${icW?`<span class="hu">Too ${M.icH>t.ichHi?'high':'low'}. Heads-up, not scored.</span><span class="pill wn" aria-label="Heads-up">!</span>`:pl(icl)}<span class="more">Details →</span></button>
 <button type="button" class="kpi ${g('pin').ok?'':'bad'}" data-sheet="pin"><span class="k">Pinion change</span><span class="v">±${f(M.pinMax,1)}<small>°</small></span><span class="t">From your angle at ride height</span><span class="t">Worst at ${M.pinAt>0?'bump':'droop'} ${f(Math.abs(M.pinAt),1)}″</span><span class="t">Limit ±${f(t.pin,1)}°</span>${pl(g('pin'))}<span class="more">Details →</span></button>
 <button type="button" class="kpi ${g('rc').ok?'':'bad'}" data-sheet="rc"><span class="k">Roll center</span><span class="v">${f(M.rc,1)}<small>″</small></span><span class="t">Height off the ground</span><span class="t">${noRC?'No target for this profile':`Target ${f(t.rcLo,1)}–${f(t.rcHi,1)}″`}</span>${pl(g('rc'))}<span class="more">Details →</span></button>
 <button type="button" class="kpi ${g('rs').ok?'':'bad'}" data-sheet="rs"><span class="k">Roll steer</span><span class="v">${f(M.rs,3)}</span><span class="t">${rsw}</span><span class="t">Target ${f(t.rsLo,2)} to ${f(t.rsHi,2)}</span>${pl(g('rs'))}<span class="more">Details →</span></button>
 <button type="button" class="kpi ${ll.ok?'':'bad'}" data-sheet="ll"><span class="k">Lower arms</span><span class="v">${fs(M.lslope,2)}<small>″</small></span><span class="t">${M.lslope>.05?'Uphill toward the axle':M.lslope<-.05?'Downhill toward the axle':'Level'}</span><span class="t">Target ${f(t.llLo,1)} to ${f(t.llHi,1)}″ uphill</span>${pl(ll)}<span class="more">Details →</span></button>
 <button type="button" class="kpi wide ${sOk?'':'bad'}" data-sheet="safe"><span class="k">Safety checks, through ±${M.r}″</span>${sOk?'<span class="pill ok">✓ Pass</span>':'<span class="pill no">Fail</span>'}<div class="checks">${req.map(c=>`<div class="chk"><span class="ic ${c.ok?'ok':'no'}">${c.ok?'✓':'✕'}</span><span>${c.lab}${c.ok?'':`<small>Fails${where(c)}</small>`}</span></div>`).join('')}${warn.map(c=>`<div class="chk"><span class="ic ${c.ok?'ok':'wn'}">${c.ok?'✓':'!'}</span><span>${c.lab}${c.ok?'':`<small>Heads-up${where(c)}. Not a must-pass.</small>`}</span></div>`).join('')}</div><span class="more">Details →</span></button>`;
 if(CFG.mods.bal){const w=wts(),r=M.ride&&roll(M.rc);h+=`<button type="button" class="kpi wide" data-sheet="bal"><span class="k">Balance</span><span class="t">Rear weight <b>${f(w.rear,1)}%</b> · Cross weight <b>${f(w.cr,1)}%</b> · Front share of load transfer <b>${f(r.tl,1)}%</b> (aim ${f(r.tgt,1)}%)</span><span class="more">Details →</span></button>`}
 return h+'</div>'}
// what to change on the car: measured baseline → current setup
const XN={R:'Axle center height',wb:'Wheelbase',hcg:'CG height',dsL:'Driveshaft length',phLen:'Panhard bar length',phY:'Panhard body bolt from center',uof:'Third link, side to side',wpx:'Watts pivot, behind axle center',phx:'Panhard bar, behind axle center'};
function buildHTML(){const B=refBase(),rows=[];
 for(const k of GK){if(skipK(k,S))continue;const a=+B[k],b=+S[k];if(!isFinite(a)||!isFinite(b)||Math.abs(a-b)<1e-6)continue;rows.push({k,lab:XN[k]||vname(k),a,b})}
 const arms=[['l','Lower arm, bolt to bolt'],['u',S.loc==='ta'?'Torque arm, axle center to mount':NM().w?'Wishbone leg, joint to joint':LOCS[S.loc].up.replace(/s$/,'')+', bolt to bolt']].map(([p,l])=>({l,a:withS(B,()=>len3(p)),b:len3(p)})).filter(x=>frac(x.a)!==frac(x.b));
 if(+B.phLen!==+S.phLen&&panhard(S))arms.push({l:'Panhard bar, bolt to bolt',a:+B.phLen,b:+S.phLen});
 const lay=B.loc!==S.loc||layName(B)!==layName(S)?`<div class="warnbox" style="margin-top:8px">Layout changed: measured as <b>${layName(B)}</b>, this setup is <b>${layName(S)}</b>.</div>`:'';
 if(!rows.length&&!lay&&!S.dh)return`<section class="card"><h3>What to change on the car</h3><p>Nothing yet. This is the car as measured. Tune finds the bolt moves that get you to your targets, and they'll show up here as a build list.</p><button type="button" class="btn pri wide" style="margin-top:10px" data-go="tune">Go to Tune →</button></section>`;
 return`<section class="card"><h3>What to change on the car</h3><p>From the car as measured to this setup. ${rows.length+(S.dh?1:0)} change${rows.length+(S.dh?1:0)===1?'':'s'}.</p>${lay}${S.dh?`<div class="okbox" style="margin-top:8px"><b>Ride height: ${dhText(S.dh).toLowerCase()}.</b> ${S.rh?`${frac(S.rh)} → ${frac(S.rh+S.dh)} at the rear fender lip. `:''}Set this first. Every height below is at the new ride height, and "Measured" shows where that bolt ends up if you only change the height.</div>`:''}
 ${rows.length?`<table class="tbl"><thead><tr><th>Mount</th><th>Measured</th><th>Set to</th></tr></thead><tbody>${rows.map(r=>`<tr><td>${r.lab}<br><small style="color:#ff9a5c;font-weight:600">${moveText(r.k,r.b-r.a)}</small></td><td>${val(r.k,r.a)}</td><td><b>${val(r.k,r.b)}</b></td></tr>`).join('')}</tbody></table>`:'<p class="note">No bolts moved.</p>'}
 ${arms.length?`<div class="sec"><h4>Arms to build</h4></div><table class="tbl"><thead><tr><th>Arm</th><th>Measured</th><th>New</th></tr></thead><tbody>${arms.map(x=>`<tr><td>${x.l}</td><td>${frac(x.a)}</td><td><b>${frac(x.b)}</b></td></tr>`).join('')}</tbody></table>`:''}
 <p class="note" style="font-size:13px">Heights are floor to bolt center at ride height. Fore-aft is from the axle center, ahead is plus. After moving bolts, reset pinion angle and check clearance at full bump, droop and roll.</p>
 <div class="row" style="margin-top:10px"><button type="button" class="btn sm pri grow" data-act="savesetup">Add this setup</button><button type="button" class="btn sm ghost grow" data-act="tobase">Back to measured</button></div></section>${posHTML()}`}
function posHTML(){const B=refBase(),keys=[...VARS().map(v=>v[0]),...(panhard(S)?['phLen','phY','phx']:[]),...(S.loc==='p3'?['uof']:[]),...(watts(S)?['wpx']:[]),'R','wb','hcg'];
 return`<details class="card" ${op('pos')}><summary>Where every mount sits now</summary><p class="note">The full setup. Orange = changed from the measured car.</p><table class="tbl"><tbody>${keys.map(k=>{const ch=Math.abs((+B[k])-(+S[k]))>1e-6;return`<tr><td>${XN[k]||vname(k)}</td><td class="${ch?'ok':''}">${val(k,S[k])}</td></tr>`}).join('')}<tr><td>Lower arm, bolt to bolt</td><td>${frac(len3('l'))}</td></tr><tr><td>${S.loc==='ta'?'Torque arm, axle center to mount':NM().w?'Wishbone leg, joint to joint':LOCS[S.loc].up.replace(/s$/,'')+', bolt to bolt'}</td><td>${frac(len3('u'))}</td></tr></tbody></table></details>`}
function pReport(){const M=evalCar(),ch=checks(M),soft=ch.filter(c=>!c.info&&!c.na&&(!c.req||c.id==='pin')),met=soft.filter(c=>c.ok).length,safe=ch.filter(c=>c.id==='pos'||c.id==='bind').every(c=>c.ok),rat=ch.find(c=>c.id==='ratio');
 return`<button type="button" class="sumbar ${safe?met===soft.length?'ok':'':'bad'}" data-act="toscore"><span class="n"><b>${met}</b> of ${soft.length} targets met</span><span class="seg7" aria-hidden="true">${soft.map(c=>`<i class="${c.ok?'on':''}"></i>`).join('')}</span><span class="s">${safe?'Safety OK':'Safety fails'}</span></button>
 <div class="stage">${v3d()?'<div class="r3d-host" data-where="report"></div>':''}<div class="fig" id="fig"${v3d()?' hidden':''}><svg id="sv" role="img" aria-label="Side view of the rear suspension"></svg><div class="ro" id="ro"></div></div>
 <div class="trav"><label for="tv" style="font-size:14px;color:#ced4d9">Travel</label><input type="range" id="tv" min="${-CFG.range}" max="${CFG.range}" step=".125" value="${UI.travel}"><output id="tvo"></output></div>
 <div style="padding:0 12px 10px;display:grid;gap:8px">${window.HIA3D!==false?`<div class="seg" role="group" aria-label="Picture"><button type="button" data-v3d="3d" aria-pressed="${v3d()}">3D</button><button type="button" data-v3d="2d" aria-pressed="${!v3d()}">Side view</button></div>`:''}${v3d()?'':`<div class="seg" role="group" aria-label="View"><button type="button" data-zoom="close" aria-pressed="${UI.zoom!=='car'}">Close-up</button><button type="button" data-zoom="car" aria-pressed="${UI.zoom==='car'}">Whole car</button></div>`}</div>${v3d()?'':`<div class="legend"><span><i style="background:#f0f2f3"></i>Lower arm</span><span><i style="background:#62b0ff"></i>${NM().up}</span><span><i style="background:#ff5a5f"></i>Anti-squat line</span><span><i style="background:#afb9c0"></i>Arm lines</span>${ghostCar()?'<span><i class="gh"></i>As measured</span><span><i class="mvd"></i>Moved bolt</span>':''}</div>`}</div>
 <div class="ph"><div><h2>Report</h2><p class="lead">Where this setup lands, and what to change on the car to get there.</p></div></div>
 <section class="card" id="score"><div class="sum"><div class="big">${met}/${soft.length}</div><div><b>targets met</b><div class="note" style="margin:0">${safe?'Safety checks pass.':'<span style="color:#ff9a9b">A safety check fails. Don\'t build this.</span>'} ${met<soft.length?'Tune can find the fix.':''}</div></div></div>${rangeSeg()}<div class="row" style="margin-top:12px"><button type="button" class="btn grow ghost" data-go="compare">Compare setups</button><button type="button" class="btn grow pri" data-act="exp">Export report</button></div></section>
 ${buildHTML()}
 ${watts(S)?`<div class="prelim" role="note">${WATTSNEW}</div>`:''}${inDiff(S)?diffHTML():''}${S.loc==='f4'?`<div class="warnbox"><b>Factory 4-link binds in roll.</b> The angled uppers fight the lowers when the body rolls, and only bushing flex lets it move. These numbers can't show that; expect a sudden jump in roll stiffness and snap oversteer. A 3-link or torque arm with a panhard removes it.</div>`:''}
 ${kpis(M,ch)}
 ${rat&&!rat.na?`<p class="note" style="text-align:center">${NM().up} ${/s$/.test(NM().up)?'are':'is'} ${f(rat.v,0)}% of the lower arm length${rat.ok?'.':'. Aim for 60% or more if it fits: longer means anti-squat and pinion change less through travel.'}</p>`:''}
 ${met<soft.length||!safe?`<button type="button" class="btn pri wide" data-go="tune">Find the fix in Tune →</button>`:''}`}
// the car as measured, when any arm bolt has moved from it (drawn as dashed arms in Side view)
function ghostCar(){const B=refBase();return B.loc===S.loc&&['lax','laz','lcx','lcz','uax','uaz','ucx','ucz'].some(k=>Math.abs(B[k]-S[k])>1e-6)?B:null}
function drawStage(){const fig=$('#fig');if(!fig)return;const W=fig.clientWidth||360,H=fig.clientHeight||240,sv=$('#sv');sv.setAttribute('viewBox',`0 0 ${W} ${H}`);
 const{svg,c}=sideSVG(W,H,UI.travel,{zoom:UI.zoom,top:58,ghost:ghostCar()});sv.innerHTML=svg;const tv=UI.travel;
 $('#ro').innerHTML=`<b>${f(c.as,0)}<small>% anti-squat</small></b><span>${tv>0?'Compressed '+frac(tv):tv<0?'Extended '+frac(-tv):'At ride height'} · pinion ${fs(c.pin-calc(0).pin,1)}°${isFinite(c.p.rc)?` · roll center ${f(c.p.rc,1)}″`:''}</span>${c.k.ok?'':'<br><span class="warn">The links bind here.</span>'}`;
 $('#tvo').textContent=(tv>0?'+':tv<0?'−':'')+frac(Math.abs(tv)).replace('−','');
 document.dispatchEvent(new CustomEvent('rearcalc:travel',{detail:UI.travel}))}

// ----- detail sheets -----
const TXT={
 ic:{t:'Where the arm lines meet',what:'In side view, extend the upper and lower arm lines forward until they cross. Anti-squat comes from how high that point is compared with how far ahead it is. Two setups with the same anti-squat % can feel very different: a short, high meeting point hits the tire hard and fast, a long, low one loads it smoothly.',how:''},
 ll:{t:'Lower arm angle',what:'How much the lower arms rise or fall from the body bolt to the axle bolt at ride height. On a solid axle it sets most of the roll steer. Downhill toward the axle adds anti-squat but buys roll oversteer, the worst trade for drift. Level to about 1″ uphill toward the axle keeps the rear stable; get anti-squat from the upper instead.',how:''},
 as:{t:'Anti-squat',what:'How much of the launch weight shift the arms carry instead of the springs. At 100% the rear stays level under throttle. Under 100% it squats. Over 100% the arms push the rear up and can hop the tires.',
  how:'It comes from where the side-view arm lines meet: higher, or closer to the axle, means more anti-squat. Moving the lower arm\'s body bolt up, or the upper\'s body bolt down, generally adds it. Tune shows exactly what each hole does.',
  use:{drift:'For drift, steady matters more than the number. If anti-squat changes a lot as the body moves, the bite changes every time the car shifts its weight. Keep it in a narrow band.',auto:'Higher helps hard launches out of slow corners. Watch for hop.',road:'Lower and steady gives smoother power-down mid-corner.',drag:'High for the hit, but too high and the tires hop. Check bushings first.'}},
 pin:{t:'Pinion change',what:'How much the axle tips nose up or down as it moves. The angle you set at ride height is only right at ride height. The driveshaft tilts as the axle moves too, so the U-joint itself can see less change than the pinion does. Too much means vibration and U-joint wear.',
  how:'Near ride height, pinion change is about 57 × travel ÷ how far ahead the arm lines meet. Short uppers pull that point in as the axle moves, so the worst case can be double. Lines meeting far ahead (arms close to parallel, or long arms) = little change. Equal-length parallel arms = none.'},
 rc:{t:'Roll center',what:'The height the rear of the car leans around in a corner. A higher rear roll center makes the rear take load sooner: looser, quicker to rotate, less body roll. Lower gives more rear grip and more roll.',
  how:{ph:'Set by the panhard bar height. Move both bolts the same amount and keep the bar close to level at ride height so it doesn\'t push the axle sideways as it moves.',p3:'Set by the panhard bar height. Move both bolts the same amount and keep the bar close to level at ride height.',ta:'Set by the panhard bar height. Move both bolts the same amount and keep the bar close to level at ride height.',w1:'It follows the height of the Watts link pivot. On the axle that stays put as the car moves, so the chart is nearly flat.',w2:'It follows the height of the Watts link pivot. On the chassis that rides up and down with the body.',f4:'On the factory 4-link it comes from where the angled upper arms point. Their height and angle also change anti-squat, so the two trade off.',wa:'Follows the wishbone point height (with a little help from the lower arms\' angle).',wc:'Follows the wishbone point height (with a little help from the lower arms\' angle).'},
  use:{drift:'Drift cars usually want it a bit higher so the rear transitions quickly, but too high and the rear gets snappy.'}},
 rs:{t:'Roll steer',what:'When the body leans, the arms steer the rear axle a little. The number is degrees of rear steer per degree of body roll. Plus = roll understeer (the rear follows the front, more stable). Minus = roll oversteer (the rear steps out easier).',
  how:'Mostly the lower arm angle in side view. Front bolt lower than the rear = understeer. Front bolt higher = oversteer. On the factory 4-link and wishbones the upper adds to it. On a 5-link the uppers and lowers want different steer, so the bushings split it; that number assumes equal stiffness.',use:{drift:'A little understeer keeps the rear predictable once it\'s sideways. Oversteer helps initiation but makes the rear nervous.'}},
 safe:{t:'Safety checks',what:'Checked over the whole chart travel. The must-pass checks are build-or-don\'t-build. The heads-up checks are things to look at, not deal-breakers.',
  how:'<b>Anti-squat never goes negative.</b> Negative means the rear squats harder under throttle. <b>Links don\'t bind.</b> If the arms can\'t reach a point in travel, the suspension binds there. <b>Arm lines cross behind / near parallel.</b> With nearly parallel arms the meeting point runs off toward infinity and can flip behind the axle, but anti-squat % stays smooth. It only matters if anti-squat goes negative or jumps, which the checks above catch.'},
 bal:{t:'Balance',what:'Weight split and how the cornering load splits front to rear.',how:'The front share of load transfer aims for about the front weight % + 5. More front share = more push. Springs, bars and roll centers move it.'}};
// how-to-adjust guides: plain rules, then a table worked out on this car
const ADJ={
 ic:['Height needed ≈ target anti-squat × (CG height ÷ wheelbase) × distance ahead. Example: 40% at 60″ with a 20″ CG on a 101″ car is 0.40 × 0.198 × 60 ≈ 4.8″ high.','Arms closer to parallel push the point farther ahead (smoother, softer hit). More angle between them pulls it closer (harder hit).','When the arms are within about 2° of parallel, the point runs off toward infinity: judge the setup by anti-squat % instead.','On a torque arm, the point sits straight under the arm\'s front mount, so fore-aft is fixed by the arm length.'],
 ll:['Set the lowers level to about 1″ uphill toward the axle at each car\'s ride height. A height-adjustable axle-end mount is the way to correct it after lowering.','Lowering the car drops the body end, which tips the lowers uphill toward the axle: more roll understeer, less anti-squat from the lowers.','Then tune anti-squat with the upper or wishbone frame-end height, which barely touches roll steer.'],
 as:['Raise the lower arm body bolt: more anti-squat (the arm lines meet higher).','Lower the lower arm axle bolt: more anti-squat.','Lower the upper arm body bolt, or raise its axle end: more anti-squat (the lines meet sooner).','Do the opposite of any of these for less.','Longer arms: anti-squat changes less as the body moves, so the bite stays steadier.'],
 pin:['Pinion change comes from the axle rotating as it moves. Rule of thumb near ride height: 57 × travel ÷ how far ahead the arm lines meet. Short factory uppers can double that by full travel.','Make the upper and lower arms closer to the same length: less change. Equal-length parallel arms give none.','Lines that meet close to the axle mean big pinion change, and usually big anti-squat swings too.','On a shorter upper or wishbone, moving its body end forward (longer) usually helps most.'],
 rc:{ph:['Move both panhard bolts the same amount: the roll center moves about the same amount.','Keep the bar close to level at ride height. A tilted bar pulls the axle sideways as the suspension moves.','A longer bar moves the axle sideways less through travel.'],p3:['Move both panhard bolts the same amount: the roll center moves about the same amount.','Keep the bar close to level at ride height.','The lower arm angle adds a little in roll.'],
  ta:['Move both panhard bolts the same amount: the roll center moves about the same amount.','Keep the bar close to level at ride height.'],
  w1:['The further the pivot sits behind the axle, the more the roll center at the axle can differ from the pivot height.','Raise or lower the bell crank pivot: the roll center moves about that much.','Move the outer link ends with it so both links stay level at ride height. Unequal or tilted links push the axle sideways.'],
  w2:['Raise or lower the bell crank pivot: the roll center moves about that much.','Changing ride height moves it too, because the pivot is on the body.','Move the outer link ends with it so both links stay level at ride height.'],
  f4:['Roll center comes from where the two angled upper arms point, plus the lower arms.','Raising the upper arm ends raises it, but it also changes anti-squat. The factory layout can\'t set the two separately.','Spreading the upper arm ends changes where they point and moves it too.'],
  wa:['The roll center sits close to the height of the wishbone\'s single joint on the axle. Raise or lower that joint.','The lower arms\' angle tilts the roll axis and adds a little.'],wc:['The roll center sits close to the height of the wishbone point on the frame. Raise or lower the point.','The lower arms\' angle tilts the roll axis and adds a little.']},
 rs:['Mostly the lower arm angle in side view. Body bolt lower than the axle bolt: roll understeer (plus). Body bolt higher: roll oversteer (minus).','Lower arms angled inward in top view change where the roll axis points and add to it.','On the factory 4-link and wishbones, the upper or wishbone adds to it too.'],
 safe:['The lines cross behind the axle at droop when the arms get close to parallel.','Give them more angle toward each other at ride height: lower the upper body end, or raise the lower body end. Watch anti-squat while you do.','A longer upper or wishbone keeps the angle more even through travel.']};
const SENS={ic:[['Distance ahead',M=>M.par?NaN:M.icL,0,'″',(M,t)=>M.par?99:Math.abs(M.icL-(t.icLo+t.icHi)/2)]],ll:[['Lower arm rise toward the axle',M=>M.lslope,2,'″',(M,t)=>Math.abs(M.lslope-(t.llLo+t.llHi)/2)]],as:[['Anti-squat at ride height',M=>M.asRide,0,'%',(M,t)=>Math.abs(M.asRide-(t.asLo+t.asHi)/2)],['Anti-squat change through travel',M=>M.asMax-M.asMin,0,' pts',M=>M.asMax-M.asMin]],
 pin:[['Pinion change, worst point',M=>M.pinMax,1,'°',M=>M.pinMax]],rc:[['Roll center height',M=>M.rc,1,'″',(M,t)=>Math.abs(M.rc-(t.rcLo+t.rcHi)/2)]],
 rs:[['Roll steer',M=>M.rs,3,'',(M,t)=>Math.abs(M.rs-(t.rsLo+t.rsHi)/2)]],safe:[['Smallest angle between the arm lines',M=>M.gapMin,1,'°',M=>-M.gapMin]]};
const dirW=(k,d)=>/^(lsp|lspc|uya|uyc|ups|wsp)$/.test(k)?(d>0?'Wider':'Narrower'):/z$/.test(k)?(d>0?'Raise':'Lower'):(d>0?'Forward':'Back');
function sensHTML(id){const L=SENS[id];if(!L)return'';const base=cp(S),M0=evalCar(),t=T(),step=.5;
 const rows=VARS().map(([k,l])=>{const r={k,l,v:[]};for(const d of[step,-step]){const o=cp(base);o[k]+=d;const M=withS(o,()=>evalCar());r.v.push({d,M})}return r});
 return L.map(([lab,get,dd,u,bad])=>{const b0=get(M0),bd0=bad(M0,t);
  const rr=rows.map(r=>({...r,e:r.v.map(x=>({d:x.d,dv:get(x.M)-b0,better:bad(x.M,t)<bd0-1e-9,worse:bad(x.M,t)>bd0+1e-9,ok:isFinite(get(x.M))}))})).filter(r=>r.e.some(x=>x.ok&&Math.abs(x.dv)>=Math.pow(10,-dd)/2)).sort((a,b)=>Math.max(...b.e.map(x=>Math.abs(x.dv)||0))-Math.max(...a.e.map(x=>Math.abs(x.dv)||0))).slice(0,8);
  if(!rr.length)return`<div class="sec"><h4>${lab}: what moves it on this car</h4><p>None of the bolts move it noticeably.</p></div>`;
  return`<div class="sec"><h4>${lab}: what moves it on this car</h4><p class="note" style="margin:0">Each bolt moved ½″ by itself, from your current numbers (${f(b0,dd)}${u}). Orange = toward the target, red = away.</p>
  <table class="tbl"><tbody>${rr.map(r=>`<tr><td>${r.l}${CFG.lock[r.k]?' <small style="color:#838f97">(locked in Tune)</small>':''}</td>${r.e.map(x=>`<td class="${x.better?'ok':x.worse?'no':''}" style="white-space:nowrap">${x.ok?fs(x.dv,dd)+u:'binds'}<br><small style="color:#afb9c0;font-weight:500">${dirW(r.k,x.d)} ½″</small></td>`).join('')}</tr>`).join('')}</tbody></table></div>`}).join('')}
function sheetHTML(id){const M=evalCar(),t=T(),ch=checks(M),g=k=>ch.find(c=>c.id===k),X=TXT[id],r=CFG.range,u=v=>X.use&&X.use[S.use]?`<div class="sec"><h4>For ${USES[S.use][0].toLowerCase()}</h4><p>${X.use[S.use]}</p></div>`:'';
 const tblR=(key,d,unit)=>`<table class="tbl"><thead><tr><th>Travel</th><th>Value</th></tr></thead><tbody>${[...new Set([-r,-2,-1,0,1,2,r])].filter(s=>Math.abs(s)<=r).sort((a,b)=>a-b).map(s=>{const q=M.rows.find(x=>Math.abs(x.s-s)<1e-6);return`<tr><td>${s<0?frac(-s)+' droop':s>0?frac(s)+' bump':'Ride height'}</td><td>${q&&q.ok?f(q[key],d)+unit:'binds'}</td></tr>`}).join('')}</tbody></table>`;
 let b='';
 if(id==='as')b=`${status([g('as'),g('band')])}${chartSVG(M.rows,'as',{bandX:M.bandR,band:[t.bandLo,t.bandHi],ride:[t.asLo,t.asHi],u:'%',lab:'Anti-squat',bad:v=>v<t.bandLo||v>t.bandHi})}<p class="note">Shaded band = target within ±${M.bandR}″ (${t.bandLo}–${t.bandHi}%), the travel the car really uses. Bar at ride = target at ride height (${t.asLo}–${t.asHi}%).</p>${tblR('as',0,'%')}`;
 if(id==='pin')b=`${status([g('pin')])}${chartSVG(M.rows,'pin',{band:[-t.pin,t.pin],d:1,u:'°',lab:'Pinion change',bad:v=>Math.abs(v)>t.pin})}<p class="note">Shaded band = your ±${f(t.pin,1)}° limit. 0° is wherever your pinion sits at ride height. If yours is set at 2°, that 2° is the zero here.</p>${tblR('pin',1,'°')}<div class="sec"><h4>At the rear U-joint</h4><p>Worst change in U-joint angle: <b>±${f(M.ujMax,1)}°</b> over ±${r}″, with a ${f(S.dsL||46,1)}″ driveshaft. For reference, not scored. Set the driveshaft length on Measure, Car at ride height.</p></div>${tblR('uj',1,'°')}`;
 if(id==='rc')b=`${status([g('rc')])}<div class="diag" style="margin-top:8px"><svg viewBox="0 0 360 200" role="img" aria-label="Rear view">${rearSVG(360,200,0)}</svg></div>${chartSVG(M.rows,'rc',{band:[t.rcLo,t.rcHi],d:1,u:'″',lab:'Roll center'})}<p class="note">Height above the ground at each point of travel.</p>`;
 if(id==='rs')b=`${status([g('rs')])}${chartSVG(M.rows,'rs',{band:[t.rsLo,t.rsHi],d:3,lab:'Roll steer'})}`;
 if(id==='ic'){const rows=M.rows.map(q=>({...q,icL:q.par||!isFinite(q.icL)||Math.abs(q.icL)>300?NaN:q.icL}));b=`${status([g('icl')])}${M.par?'<div class="warnbox" style="margin-top:8px">The arms are within 2° of parallel at ride height, so the meeting point is far off and its distance means little. Judge this setup by anti-squat %.</div>':''}<div class="sec"><h4>Distance ahead of the axle</h4></div>${chartSVG(rows,'icL',{band:[t.icLo,t.icHi],d:0,u:'″',lab:'Distance ahead'})}<div class="sec"><h4>Height off the ground</h4><p class="note" style="margin:0">Study window for ${USES[S.use][0].toLowerCase()}: ${f(t.ichLo,0)}–${f(t.ichHi,0)}″ high. Shown for reference; anti-squat % is what gets checked.</p></div>${chartSVG(M.rows,'icH',{band:[t.ichLo,t.ichHi],d:1,u:'″',lab:'Height'})}`}
 if(id==='ll')b=`${status([g('ll')])}<div class="diag" style="margin-top:8px"><svg viewBox="0 0 360 220" role="img" aria-label="Side view">${sideSVG(360,220,0,{lines:false}).svg}</svg></div><table class="tbl"><tbody><tr><td>Axle bolt height</td><td>${frac(S.laz)}</td></tr><tr><td>Body bolt height</td><td>${frac(S.lcz)}</td></tr><tr><td>Rise toward the axle</td><td>${fs(M.lslope,2)}″</td></tr><tr><td>Roll steer from it</td><td>${f(M.rs,3)} (${M.rs>.005?'understeer':M.rs<-.005?'oversteer':'neutral'})</td></tr></tbody></table>`;
 if(id==='safe')b=`<div class="sec"><h4>Must pass</h4></div><div class="checks">${['pos','bind'].map(g).map(c=>`<div class="chk"><span class="ic ${c.ok?'ok':'no'}">${c.ok?'✓':'✕'}</span><span>${c.lab}${c.ok?'':`<small>Fails at ${c.at>0?'bump':'droop'} ${f(Math.abs(c.at),2)}″</small>`}</span></div>`).join('')}</div><div class="sec"><h4>Heads-up only</h4></div><div class="checks">${['ahead','par'].map(g).filter(c=>!c.na).map(c=>`<div class="chk"><span class="ic ${c.ok?'ok':'wn'}">${c.ok?'✓':'!'}</span><span>${c.lab}${c.ok?'':`<small>At ${c.at>0?'bump':c.at<0?'droop':'ride'} ${f(Math.abs(c.at),2)}″</small>`}</span></div>`).join('')||'<p class="note">Not used on a torque arm.</p>'}</div>
  ${isFinite(M.gapRide)?`<div class="sec"><h4>Angle between the arm lines</h4><p>Above zero, the lines meet ahead of the axle. Below the red line they cross behind, which only matters if anti-squat goes negative or jumps.</p></div>${chartSVG(M.rows,'gap',{zero:1,d:1,u:'°',lab:'Arm line angle'})}`:''}`;
 if(id==='bal'){const w=wts(),rr=roll(M.rc);b=`<table class="tbl"><tbody><tr><td>Rear weight</td><td>${f(w.rear,1)}%</td></tr><tr><td>Cross weight (RF + LR)</td><td>${f(w.cr,1)}%</td></tr><tr><td>Left side</td><td>${f(w.lt,1)}%</td></tr><tr><td>Front share of load transfer</td><td>${f(rr.tl,1)}% (aim ${f(rr.tgt,1)}%)</td></tr><tr><td>Body roll</td><td>${f(rr.grad,2)}°/g</td></tr><tr><td>Inside rear tire at ${f(S.lat,2)} g</td><td>${f(rr.inR,0)} lb</td></tr></tbody></table>`}
 const tk=watts(S)?'w'+S.wl:S.loc,how=typeof X.how==='object'?X.how[tk]:X.how,adj=ADJ[id]?(Array.isArray(ADJ[id])?ADJ[id]:ADJ[id][tk]):null;
 return`<div class="hd"><h2 id="shT">${X.t}</h2><button type="button" class="x" data-close aria-label="Close">×</button></div>${b}<div class="sec"><h4>What it is</h4><p>${X.what}</p>${id==='safe'?`<p>${X.how}</p>`:''}</div>${adj?`<div class="sec"><h4>How to adjust it</h4><ul>${adj.map(x=>`<li>${x}</li>`).join('')}</ul></div>`:`<div class="sec"><h4>What changes it</h4><p>${how}</p></div>`}${id==='bal'?'':sensHTML(id)}${u()}${id!=='bal'?`<button type="button" class="btn pri wide" style="margin-top:16px" data-go="tune" data-close>See moves that fix it →</button>`:''}`}
function status(cs){return cs.map(c=>c.na?`<div class="okbox" style="margin-top:8px">Not available for this layout.</div>`:`<div class="${c.ok?'okbox':'warnbox'}" style="margin-top:8px"><b>${c.lab}</b>: ${Array.isArray(c.v)?f(c.v[0],c.d)+'–'+f(c.v[1],c.d):f(c.v,c.d)}${c.u} · target ${c.lo<-1e8?'up to '+f(c.hi,c.d):c.hi>1e8?'at least '+f(c.lo,c.d):f(c.lo,c.d)+' to '+f(c.hi,c.d)}${c.u}. ${c.ok?'On target.':'Off target.'}</div>`).join('')}
let ASK=null;
function ask(title,msg,yes,fn,danger){ASK=fn;$('#shBox').innerHTML=`<div class="hd"><h2 id="shT">${title}</h2><button type="button" class="x" data-close aria-label="Close">×</button></div><p class="note" style="font-size:16px">${msg}</p><div class="row" style="margin-top:18px"><button type="button" class="btn grow" data-close>Cancel</button><button type="button" class="btn ${danger?'dang':'pri'} grow" data-act="askyes">${yes}</button></div>`;$('#shBox').style.height='auto';$('#sheet').hidden=false;$('#sheet').dataset.id='ask'}
function openSheet(id){$('#shBox').style.height='';$('#shBox').innerHTML=sheetHTML(id);const s=$('#sheet');s.hidden=false;s.dataset.id=id;$('#shBox').scrollTop=0;setTimeout(()=>{const x=$('#shBox .x');x&&x.focus()},30)}
function closeSheet(){$('#sheet').hidden=true}

// ----- tune -----
function effChips(M0,M1){const o=[],add=(lab,a,b,d,u,better)=>{if(Math.abs(a-b)<Math.pow(10,-d)/2)return;o.push(`<span class="${better===null?'':better?'up':'dn'}">${lab} ${f(a,d)}→${f(b,d)}${u}</span>`)},t=T(),dist=(v,lo,hi)=>v<lo?lo-v:v>hi?v-hi:0;
 add('AS at ride',M0.asRide,M1.asRide,0,'%',dist(M1.asRide,t.asLo,t.asHi)<dist(M0.asRide,t.asLo,t.asHi)?true:dist(M1.asRide,t.asLo,t.asHi)>dist(M0.asRide,t.asLo,t.asHi)?false:null);
 add('AS lowest',M0.asMin,M1.asMin,0,'%',M1.asMin>M0.asMin&&M0.asMin<t.bandLo?true:M1.asMin<M0.asMin&&M1.asMin<t.bandLo?false:null);
 add('AS highest',M0.asMax,M1.asMax,0,'%',M1.asMax<M0.asMax&&M0.asMax>t.bandHi?true:M1.asMax>M0.asMax&&M1.asMax>t.bandHi?false:null);
 add('Pinion ±',M0.pinMax,M1.pinMax,1,'°',M1.pinMax<M0.pinMax?true:M1.pinMax>t.pin?false:null);
 if(!M0.par&&!M1.par&&isFinite(M0.icL)&&isFinite(M1.icL))add('Lines meet',M0.icL,M1.icL,0,'″ ahead',dist(M1.icL,t.icLo,t.icHi)<dist(M0.icL,t.icLo,t.icHi)?true:dist(M1.icL,t.icLo,t.icHi)>dist(M0.icL,t.icLo,t.icHi)?false:null);
 add('Lowers',M0.lslope,M1.lslope,2,'″ up',dist(M1.lslope,t.llLo,t.llHi)<dist(M0.lslope,t.llLo,t.llHi)?true:dist(M1.lslope,t.llLo,t.llHi)>dist(M0.lslope,t.llLo,t.llHi)?false:null);
 if(isFinite(M0.rc))add('Roll center',M0.rc,M1.rc,1,'″',dist(M1.rc,t.rcLo,t.rcHi)<dist(M0.rc,t.rcLo,t.rcHi)?true:dist(M1.rc,t.rcLo,t.rcHi)>dist(M0.rc,t.rcLo,t.rcHi)?false:null);
 add('Roll steer',M0.rs,M1.rs,3,'',dist(M1.rs,t.rsLo,t.rsHi)<dist(M0.rs,t.rsLo,t.rsHi)?true:dist(M1.rs,t.rsLo,t.rsHi)>dist(M0.rs,t.rsLo,t.rsHi)?false:null);
 return o.join('')}
const dhText=h=>h?(h>0?'Raised ':'Lowered ')+frac(Math.abs(h)):'At measured height';
// '2 holes' when the bolt only goes in pre-drilled holes
const holes=(k,d)=>{const st=((CFG.lim||{})[k]||{}).st;if(!st)return'';const n=Math.round(Math.abs(d)/st*100)/100;return` · ${n} hole${n===1?'':'s'}`};
function moveText(k,d){if(k==='wpx'||k==='phx')return(d>0?'Back ':'Forward ')+frac(Math.abs(d));if(k==='uof')return'Slide '+frac(Math.abs(d))+(d>0?' toward passenger':' toward driver');const z=/z$/.test(k),x=/x$/.test(k)||/^(lsp|lspc|uya|uyc|ups|wsp)$/.test(k);const dir=/^(lsp|lspc|uya|uyc|ups|wsp)$/.test(k)?(d>0?'Wider by ':'Narrower by '):z?(d>0?'Raise ':'Lower '):(d>0?'Forward ':'Back ');return dir+frac(Math.abs(d))}
function traitHTML(){const on=CFG.traits;
 return`<section class="card" id="traits"><h3>Traits you want</h3><p>Optional. Tap any you'd like and Auto fix aims for them on top of your targets. A trait can cost you one of the softer targets, never a required safety check. Tap again to clear.</p>${TRAITS.filter(([n])=>n!=='Rear roll center'||!noRCt(T())).map(([n,g])=>`<div class="sec"><h4>${n}</h4><div class="locks">${Object.entries(g).map(([k,v])=>`<button type="button" class="lock" data-trait="${k}" aria-pressed="${!!on[k]}">${v[0]}</button>`).join('')}</div>${Object.entries(g).filter(([k])=>on[k]).map(([,v])=>`<p class="note" style="font-size:14px">${v[1]}</p>`).join('')}</div>`).join('')}</section>`}
// ----- Tune: ride height -----
const rhNow=()=>S.rh?`Now <b>${frac(S.rh+S.dh)}</b> at the rear fender lip (base ${frac(S.rh)})`:S.dh?`<b>${dhText(S.dh)}</b> from where you measured it`:'At the height you measured it';
const angText=a=>Math.abs(a)<.05?'level':`${f(Math.abs(a),1)}° ${a>0?'uphill':'downhill'} toward the axle`;
function rideHTML(){const t=T(),L=Math.abs(S.lcx-S.lax)||1,dg=v=>f(Math.atan2(v,L)*R2D,1);
 return`<section class="card" id="ride"><h3>Ride height</h3><p>Raise or lower the whole car and every number follows. Body mounts move with it. Your bolt moves stay.</p>
 <div class="fields">${fieldHTML(['rh','Base ride height, rear fender lip','in',.125,'Optional. Floor to fender lip with the car as you measured it.'])}
 <div class="fld"><label for="dh">Raise (+) or lower (−) from base <i>in</i></label><div class="stp"><button type="button" data-dh="-.25" aria-label="Lower ¼ inch">−</button><input id="dh" inputmode="text" autocomplete="off" value="${+(S.dh||0).toFixed(3)}"><button type="button" data-dh=".25" aria-label="Raise ¼ inch">+</button></div><div class="calc" id="rhnow">${rhNow()}</div></div>
 <div class="fld"><label for="wang">Lower arm angle you want <i>° uphill</i></label><div class="angrow"><input id="wang" class="txt" inputmode="text" autocomplete="off" placeholder="e.g. 1.5"><button type="button" class="btn sm pri" data-act="angfind">Set height</button></div><div class="calc">Now ${angText(upAng(S))}. Your target is ${dg(t.llLo)}° to ${dg(t.llHi)}°. Use a minus for downhill.</div></div></div>
 ${S.dh?`<p class="note">${S.dh<0?`Lowering takes ${frac(-S.dh)} away from bump travel.`:`Raising takes ${frac(S.dh)} away from droop travel.`} Front and rear move together here, and CG height moves with them.</p><button type="button" class="btn sm" style="margin-top:8px" data-act="dhzero">Back to measured height</button>`:''}</section>`}
let dhKey='';
function setDh(h,say){h=Math.round(Math.max(-DHMAX,Math.min(DHMAX,h))*16)/16;if(h===(S.dh||0)){if(say)toast(say);return render()}
 const n=toHeight(S,Object.assign(cp(D),BASE,{dh:0}),h);if(!n){toast('The arms can\'t reach that height.');return render()}
 if(!hist.length||JSON.stringify(S)!==dhKey)hist.push(cp(S));S=n;dhKey=JSON.stringify(S);changed();toast(say||(S.dh?dhText(S.dh)+' from base':'Back to measured height'));render()}
// ----- Tune: limits for each bolt -----
function limHTML(free){const on=free.filter(v=>!CFG.lock[v[0]]);if(!on.length)return'';
 return`<div class="sec"><h4>Limits and pre-drilled holes</h4><p class="note">How far each bolt can go from where you measured it. Blank uses the ${CFG.mv}″ move limit. If a bracket has holes drilled already, put in their spacing and Tune only uses real holes. Two holes below and none above, 1″ apart: 2, 0 and 1.</p><div class="lims">${on.map(([k,l])=>{const L=(CFG.lim||{})[k]||{},z=/z$/.test(k),w=/^(lsp|lspc|uya|uyc|ups|wsp)$/.test(k),nm=z?['Down','Up']:w?['Narrower','Wider']:['Back','Forward'];
  return`<div class="lim"><b>${l}</b>${[['lo',nm[0],CFG.mv+'″'],['hi',nm[1],CFG.mv+'″'],['st','Hole spacing','Any spot']].map(([q,t,ph])=>`<label>${t}<input class="txt" data-lim="${k}" data-q="${q}" inputmode="text" autocomplete="off" placeholder="${ph}" value="${L[q]===undefined?'':L[q]}"></label>`).join('')}</div>`}).join('')}</div>${Object.keys(CFG.lim||{}).length?'<button type="button" class="btn sm" style="margin-top:10px" data-act="limclear">Clear all limits</button>':''}</div>`}
function setLim(inp){const k=inp.dataset.lim,q=inp.dataset.q,t=inp.value.trim(),v=t===''?null:parseNum(t),L=Object.assign({},(CFG.lim||{})[k]);
 if(v!==null&&!(v>=0&&v<=12&&(q!=='st'||v===0||v>=.125))){toast(q==='st'?'Hole spacing should be ⅛″ to 12″.':'Use 0 to 12 inches.');inp.value=L[q]===undefined?'':L[q];return}
 if(v===null||(q==='st'&&v===0)){delete L[q];inp.value=''}else L[q]=v;
 if(!CFG.lim)CFG.lim={};if(Object.keys(L).length)CFG.lim[k]=L;else delete CFG.lim[k];saveCfg();moves=null;auto=null;refreshMoves()}
// redraw only the results, so tapping from one box to the next keeps the keyboard up
function refreshMoves(){if(busy)return;const M=evalCar(),ch=checks(M);moves=bestMoves();const m=$('#moves'),a=$('#autobox');if(m)m.innerHTML=movesHTML(M,ch);if(a)a.innerHTML=autoHTML()}
function movesHTML(M,ch){return busy?'<p class="note">Auto fix is running. Single moves come back when it\'s done.</p>':moves.length?moves.slice(0,6).map((m,i)=>{const M1=withS(m.S,()=>evalCar()),c1=checks(M1),fx=ch.filter((c,j)=>!c.ok&&c1[j].ok).map(c=>c.lab),br=ch.filter((c,j)=>c.ok&&!c1[j].ok).map(c=>c.lab);return`<div class="move"><div><b>${vname(m.k)}</b><div class="note" style="margin:2px 0 0">${moveText(m.k,m.d)}${holes(m.k,m.d)} (${frac(S[m.k])} → ${frac(m.S[m.k])})</div>${fx.length?`<div style="font-size:14px;color:#a8d4ff;margin-top:4px">✓ Fixes: ${fx.join(', ')}</div>`:''}${br.length?`<div style="font-size:14px;color:#ffb3b5;margin-top:2px">✕ New problem: ${br.join(', ')}</div>`:''}${!fx.length&&!br.length?'<div style="font-size:14px;color:#afb9c0;margin-top:4px">Gets closer, doesn\'t fully fix anything yet</div>':''}</div><button type="button" class="btn sm pri" data-apply="${i}">Apply</button><div class="eff">${effChips(M,M1)}</div></div>`}).join(''):noMoveHTML(ch.filter(c=>!c.ok&&!c.info).length)}
function pTune(){const M=evalCar(),ch=checks(M),bad=ch.filter(c=>!c.ok&&!c.info),free=VARS();
 if(!moves&&!busy)moves=bestMoves();
 const groups=[['Lower arms',free.filter(v=>v[0][0]==='l')],[NM().up,free.filter(v=>v[0][0]==='u'||v[0]==='wsp')],['Panhard bar',free.filter(v=>v[0].startsWith('ph'))],['Watts link',free.filter(v=>v[0]==='wpz')]].filter(g=>g[1].length);
 return`<div class="ph"><div><h2>Tune</h2><p class="lead">Auto fix finds the fewest bolt moves that hit your targets. Or pick single moves yourself below it. Upper-link moves are preferred: getting anti-squat from the lowers costs roll oversteer.</p></div></div>
 <section class="card"><h3>${bad.length?`${bad.length} off target`:'Everything is on target'}</h3>${bad.length?`<div class="checks">${bad.map(c=>`<div class="chk"><span class="ic no">✕</span><span>${c.lab}<small>${Array.isArray(c.v)?f(c.v[0],c.d)+'–'+f(c.v[1],c.d):f(c.v,c.d)}${c.u} · target ${c.lo<-1e8?'up to '+f(c.hi,c.d):c.hi>1e8?'at least '+f(c.lo,c.d):f(c.lo,c.d)+'–'+f(c.hi,c.d)}${c.u}${c.req?' · required':''}</small></span></div>`).join('')}</div>`:'<p>Nothing to fix. Moves below are only shown if they get closer to the middle of the targets.</p>'}
 <div class="fields">${rangeSeg()}<div class="fld"><label>How far a bolt can move from where you measured it</label><div class="seg">${[1,2,3,4].map(v=>`<button type="button" data-mv="${v}" aria-pressed="${CFG.mv===v}">${v}″</button>`).join('')}</div></div></div></section>
 ${(()=>{const B=refBase(),n=GK.filter(k=>!skipK(k,S)&&isFinite(+B[k])&&Math.abs(+B[k]-(+S[k]))>1e-6).length;return n?`<div class="row" style="justify-content:space-between"><span class="note" style="margin:0"><b>${n}</b> mount${n>1?'s':''} changed from the measured car.</span><button type="button" class="btn sm" data-go="report">See build list →</button></div>`:''})()}
 ${hist.length?`<div class="okbox"><b>${hist.length} change${hist.length>1?'s':''} made.</b> Save it as a setup on ${esc(S.name||'this car')} so you can come back to it.<button type="button" class="btn pri wide" style="margin-top:10px" data-act="savesetup">Save this setup</button></div>`:''}
 ${rideHTML()}
 ${inDiff(S)?diffHTML():''}${offCard()}
 <details class="card" ${op('locks')}><summary>What can you move?</summary><p class="note">Orange = free to move. Tap to lock anything you can't change.</p>${groups.map(([n,vs])=>`<div class="sec"><h4>${n}</h4><div class="locks">${vs.map(([k,l])=>`<button type="button" class="lock" data-lock="${k}" aria-pressed="${!CFG.lock[k]}">${l.replace(/^(Lower arm|Lower arms|Upper arms|Third link|Wishbone|Panhard|Watts) /,'').replace(/^./,c=>c.toUpperCase())}</button>`).join('')}</div></div>`).join('')}${limHTML(free)}</details>
 ${traitHTML()}
 <section class="card"><h3>Auto fix</h3><p>Searches for the fewest bolt moves that meet every target${Object.keys(CFG.traits).length?' and the traits you picked':''}, within the move limit.</p><div id="autobox">${autoHTML()}</div></section>
 <section class="card"><h3>Best single moves</h3><p>Ranked by how much closer they get you. Apply one, and the list updates.</p>
 <div class="fields" id="moves">${movesHTML(M,ch)}</div>
 ${hist.length?`<div class="row" style="margin-top:10px"><button type="button" class="btn sm" data-act="undo">Undo last</button><button type="button" class="btn sm ghost" data-act="undoall">Undo all ${hist.length}</button></div>`:''}</section>
 ${CFG.mods.guide?guideHTML():''}
 <button type="button" class="btn pri wide" data-go="report">Next: see the report →</button>`}
function noMoveHTML(off){const n=VARS().filter(v=>!CFG.lock[v[0]]).length;return`<p class="note">${!n?'Every bolt is locked. Open <b>What can you move?</b> above and tap the ones you can change.':!off?'You\'re on target, and no single move gets you closer to the middle.':`No single bolt gets you closer by itself from here. That\'s normal: the last targets often take two or more bolts moving together, and that\'s what Auto fix does. ${n<VARS().length?`You can also unlock more bolts (${VARS().length-n} locked now) or raise the move limit.`:'You can also raise the move limit.'}`}</p>`}
function autoHTML(){if(busy)return`<div class="busy"><span class="spin"></span><span id="prog">Searching…</span></div>`;if(!auto)return`<button type="button" class="btn pri wide" data-act="auto" style="margin-top:10px">Run auto fix</button>`;
 const a=auto,ok=allOk(a.c1),rows=a.c0.map((c,i)=>{const d=a.c1[i];if(c.info)return'';fv=x=>x.na?'n/a':x.yn?(x.ok?'Yes':'No'):Array.isArray(x.v)?f(x.v[0],x.d)+'–'+f(x.v[1],x.d)+x.u:f(x.v,x.d)+x.u;return`<tr><td>${c.lab}</td><td class="${c.ok?'ok':'no'}">${fv(c)}</td><td class="${d.ok?'ok':'no'}">${fv(d)}</td></tr>`}).join('');
 const cf=ok?[]:conflicts(a.c1);
 return`<div class="${ok?'okbox':'warnbox'}" style="margin-top:10px">${!a.keys.length?(allOk(a.c0)?'Already on target. Nothing to change.':'No change helped. Unlock more, raise the move limit, or loosen the targets in Settings.'):ok?`Every target${a.c1.some(c=>c.trait)?' and trait':''} met with ${a.keys.length} change${a.keys.length>1?'s':''}.`:`Closest it can get with ${a.keys.length} change${a.keys.length>1?'s':''}.${a.c1.some(c=>c.req&&!c.ok)?' <b>A required check still fails. Don\'t build this.</b>':''}${a.dropped?' Chasing the traits you picked would have failed a required check, so these moves go for your targets only.':''}`}</div>
 ${a.keys.length?`<table class="tbl"><thead><tr><th>Move</th><th>Now</th><th>New</th></tr></thead><tbody>${a.keys.map(k=>`<tr><td>${vname(k)}<br><small style="color:#ff9a5c">${moveText(k,a.S[k]-a.base[k])}${holes(k,a.S[k]-a.base[k])}</small></td><td>${frac(a.base[k])}</td><td><b>${frac(a.S[k])}</b></td></tr>`).join('')}</tbody></table>`:''}
 <table class="tbl"><thead><tr><th>Check</th><th>Now</th><th>After</th></tr></thead><tbody>${rows}</tbody></table>
 ${cf.length?`<div class="sec"><h4>Why it can't hit everything</h4><ul>${cf.map(x=>`<li>${x}</li>`).join('')}</ul></div>`:''}
 <div class="row" style="margin-top:12px">${a.keys.length?'<button type="button" class="btn pri grow" data-act="autoapply">Apply these moves</button>':''}<button type="button" class="btn grow" data-act="auto">Run again</button></div>
 <p class="note">Positions are rounded to 1/16″. After moving bolts, reset pinion angle and check clearance at full bump, droop and roll.</p>`}
const SYM=[['Pushes mid-corner',['Soften the front sway bar. Usually the first thing to try.','Raise the rear roll center a little.','Stiffer rear spring, or a stiffer rear bar if you run one.','A couple psi more in the rear tires.','More negative front camber.']],
 ['Loose mid-corner',['Lower the rear roll center a little.','Softer rear spring, or soften or disconnect the rear bar.','Stiffer front sway bar.','A couple psi less in the rear tires.']],
 ['Pushes on turn-in',['More rear rebound, one click at a time.','A little front toe-out.','Softer front sway bar.']],
 ['Loose on turn-in or lift',['Less rear rebound.','Check roll steer: less roll oversteer settles the rear.','Lower the rear roll center a little.','Less rear brake bias.']],
 ['Loose on throttle exit',['More front rebound.','Softer rear spring or bar.','Lower the rear roll center a little.','A couple psi less in the rear tires.']],
 ['Spins or hops on launch',['Hops: check bushings and axle clamps first, then bring anti-squat down toward 100%.','Spins without hopping: a little more anti-squat or a softer rear spring plants the tires.','A couple psi less in the rear tires.']],
 ['Bite changes mid-drift',['Check the anti-squat curve: a big change through travel means grip changes as the body moves. Aim for a narrow band.','Check roll steer: oversteer makes the rear nervous once sideways.','Make sure the links don\'t bind at full droop or bump.']],
 ['Turns better one way',['Check cross weight. Get it close to 50% with the driver in.']]];
function guideHTML(){return`<details class="card" ${op('guide')}><summary>Handling guide</summary><p class="note">What the car is doing → what to try first. Change one thing at a time and write it down.</p><div class="locks">${SYM.map((s,i)=>`<button type="button" class="lock" data-sym="${i}" aria-pressed="${sym===i}">${s[0]}</button>`).join('')}</div>${sym!==null?`<ol class="sec" style="padding-left:20px">${SYM[sym][1].map(x=>`<li>${x}</li>`).join('')}</ol>`:''}</details>`}

// ----- settings -----
const TF=[['icLo','Lines meet, at least','in ahead',1],['icHi','Lines meet, at most','in ahead',1],['ichLo','Lines meet height, low (info)','in',.5],['ichHi','Lines meet height, high (info)','in',.5],['llLo','Lower arms uphill, min','in',.125],['llHi','Lower arms uphill, max','in',.125],['asLo','Anti-squat at ride, low','%',1],['asHi','Anti-squat at ride, high','%',1],['bandLo','Anti-squat band, never below','%',1],['bandHi','Anti-squat band, never above','%',1],['pin','Pinion change, max either way','°',.5],['rcLo','Roll center, low','in',.25],['rcHi','Roll center, high','in',.25],['rsLo','Roll steer, low','',.01],['rsHi','Roll steer, high','',.01]];
const FF=[['wb','Wheelbase'],['R','Axle center height'],['hcg','Center of gravity'],['laz','Lower axle bolt height'],['lax','Lower axle bolt ahead of axle'],['lcz','Lower body bolt height'],['lcx','Lower body bolt ahead of axle'],['lsp','Lowers apart at axle'],['lspc','Lowers apart at body'],['uaz','Upper axle bolt height'],['uax','Upper axle bolt ahead of axle'],['ucz','Upper body bolt height'],['ucx','Upper body bolt ahead of axle'],['uya','Uppers apart at axle'],['uyc','Uppers apart at body']];
function pSettings(){const tu=USES[UI.tuse]?UI.tuse:S.use;UI.tuse=tu;const t=Object.assign({},TGT0[tu],(CFG.tgt||{})[tu]||{}),F=FACT(),sv=ls.get('sar.saves')||[],nm=USES[tu][0];
 const tog=(k,n,d)=>`<div class="tog"><span>${n}<small>${d}</small></span><button type="button" class="sw" role="switch" aria-checked="${!!CFG.mods[k]}" data-mod="${k}" aria-label="${n}"></button></div>`;
 const num=(id,l,u,st,v,attr)=>`<div class="fld"><label for="${id}">${l}${u?` <i>${u}</i>`:''}</label><div class="stp"><button type="button" data-${attr}="${id.split('-')[1]}" data-st="${-st}" aria-label="Less">−</button><input id="${id}" data-${attr}="${id.split('-')[1]}" inputmode="text" value="${+(+v).toFixed(3)}"><button type="button" data-${attr}="${id.split('-')[1]}" data-st="${st}" aria-label="More">+</button></div></div>`;
 return`<div class="ph"><div><h2>Settings</h2><p class="lead">Turn parts of the app on or off and edit the targets.</p></div></div>
 <section class="card"><h3>Sections</h3>${tog('guide','Handling guide','Car does this → try this, on the Tune page.')}</section>
 <section class="card"><h3>Checks</h3><div class="fields">${rangeSeg()}<div class="fld"><label>How far Tune can move a bolt</label><div class="seg">${[1,2,3,4].map(v=>`<button type="button" data-mv="${v}" aria-pressed="${CFG.mv===v}">${v}″</button>`).join('')}</div></div></div><p class="note">Every chart, card and search uses these same two ranges.</p></section>
 <section class="card"><h3>Target profiles</h3><p>Pick a profile and set its numbers. They're kept for this visit and go in your .txt export. The car uses the profile picked on Setup (now: <b>${USES[S.use][0]}</b>).</p><div class="uses" style="margin-top:10px" role="group" aria-label="Profile to edit">${Object.entries(USES).map(([k,v])=>`<button type="button" class="use" data-tuse="${k}" aria-pressed="${tu===k}"><b>${v[0]}</b><span>${k===S.use?'This car uses it':'&nbsp;'}</span></button>`).join('')}</div><h4 style="margin-top:14px">${nm} targets</h4><div class="tgrid">${TF.map(([k,l,u,st])=>num('t-'+k,l,u,st,t[k],'tgt')).join('')}</div><p class="note" id="tgtsaved" style="font-size:13px">${(CFG.tgt||{})[tu]&&Object.keys(CFG.tgt[tu]).some(k=>CFG.tgt[tu][k]!==TGT0[tu][k])?`Saved to the ${nm} profile.`:`${nm} profile is on its default numbers.`}</p><div class="row" style="margin-top:8px"><button type="button" class="btn sm pri" data-act="tgtsave">Save ${nm} targets</button>${tu!==S.use?`<button type="button" class="btn sm" data-act="tgtuse">Use ${nm} for this car</button>`:''}<button type="button" class="btn sm ghost" data-act="tgtreset">Reset to defaults</button></div></section>
 <details class="card" ${op('fact')}><summary>Factory SN95 numbers</summary><p class="note">What every new car starts from. Measured on a lowered car (about 1–1.5″); the upper body bolt height is an estimate set so roll center matches Steeda's 16″.</p><div class="tgrid">${FF.map(([k,l])=>num('fa-'+k,l,'in',.125,F[k],'fact')).join('')}</div><div class="row" style="margin-top:10px"><button type="button" class="btn sm" data-act="factory">Load into Measure</button><button type="button" class="btn sm ghost" data-act="factreset">Reset these</button></div></details>
 <section class="card"><h3>Keep your work</h3><p>Nothing is saved on this site. Export a .txt file to pick up where you left off later. PDF and image exports are for reading and sharing; only the .txt can be opened again.</p><div class="row" style="margin-top:10px"><button type="button" class="btn sm pri" data-act="exp">Export</button><button type="button" class="btn sm" data-act="openfile">Open a .txt file</button></div></section>
 <details class="card" ${op('how')}><summary>How the numbers work</summary><div class="sec"><p><b>Side view.</b> Both arm lengths stay fixed while the axle moves; the app solves for where the axle must sit and how much it rotates at each ¼″ of travel. Travel means the rear moves and the front stays at ride height, so the body tips slightly; anti-squat, the meeting point and roll steer include that.</p><p><b>Anti-squat</b> = (height where the arm lines meet ÷ distance ahead of the tire patch) × wheelbase ÷ CG height. Parallel arms use their slope.</p><p><b>Arm lengths</b> you enter are straight bolt to bolt. If the arms angle inward, the app takes out the sideways part to get the side-view length.</p><p><b>Roll center and roll steer</b> come from the roll axis: through the panhard bar or Watts link pivot (5-link, 3-link, torque arm), the wishbone point, or where the factory upper arms point, and the point where the lower arms aim in top view.</p><p>A panhard bar or Watts pivot usually sits behind the axle. The roll center shown is at the axle, so it can read a little different from the height of the bar or pivot itself.</p><p><b>Pinion change</b> is the axle's rotation relative to ride height.</p><p>Every chart, card and search reads the same checks over the same travel range.</p></div></details>
 <section class="card"><h3>Start over</h3><p>Clears the car, its setups and any target changes on this page.</p><button type="button" class="btn sm dang" style="margin-top:10px" data-act="wipe">Reset app</button></section>`}

// ----- events -----
function setTab(t){UI.tab=t;UI.wpick=false;closeSheet();render();SCROLLTOP();track('tab',t,1)}
document.addEventListener('click',e=>{const b=e.target.closest('button,[data-close]');if(!b)return;const d=b.dataset;
 if(d.tab)return setTab(d.tab);
 if('close' in d&&!d.go){closeSheet();return}
 if(d.go){if(UI.wpick&&UI.tab==='setup'){const w=$('#wpick');if(w)w.scrollIntoView({behavior:'smooth',block:'center'});return toast('Pick which arms go with the Watts link first')}closeSheet();return setTab(d.go)}
 if(d.sheet)return openSheet(d.sheet);
 if(d.loc)return setLayout(d.loc,0);
 if('watts' in d){if(!watts(S)){UI.wpick=true;render()}const w=$('#wpick');if(w)w.scrollIntoView({behavior:'smooth',block:'center'});return}
 if(d.wloc)return setLayout(d.wloc,S.wl||1);
 if(d.wl!==undefined)return setLayout(S.loc,+d.wl);
 if(d.use){S.use=d.use;changed();render();return}
 if(d.tuse){flushActive();UI.tuse=d.tuse;render();return}
 if(d.mview){UI.mview=d.mview;render();return}
 if(d.step!==undefined&&!d.k){UI.step=+d.step;render();SCROLLTOP();return}
 if(d.side){S.phSide=d.side;BASE.phSide=d.side;saveBase();changed();render();return}
 if(d.v3d){UI.v3d=d.v3d;render();return}
 if(d.zoom){UI.zoom=d.zoom;render();return}
 if(d.band){CFG.band=+d.band;saveCfg();moves=null;auto=null;render();return}
 if(d.range){CFG.range=+d.range;UI.travel=Math.max(-CFG.range,Math.min(CFG.range,UI.travel));saveCfg();moves=null;auto=null;render();return}
 if(d.mv){CFG.mv=+d.mv;saveCfg();moves=null;auto=null;render();return}
 if(d.trait){if(busy)return toast("Auto fix is still searching");const g=TRAITS.find(x=>d.trait in x[1])[1],was=CFG.traits[d.trait];for(const k in g)delete CFG.traits[k];if(!was)CFG.traits[d.trait]=1;saveCfg();moves=null;auto=null;render();return}
 if(d.lock){if(CFG.lock[d.lock])delete CFG.lock[d.lock];else CFG.lock[d.lock]=1;saveCfg();moves=null;auto=null;render();return}
 if(d.dh){return setDh((S.dh||0)+(+d.dh))}
 if(d.mod){CFG.mods[d.mod]=!CFG.mods[d.mod];saveCfg();render();return}
 if(d.sym!==undefined){sym=sym===+d.sym?null:+d.sym;render();return}
 if(d.apply!==undefined){const m=moves[+d.apply];hist.push(cp(S));S=Object.assign(S,{[m.k]:m.S[m.k]});changed();toast(`${vname(m.k)}: ${moveText(m.k,m.d)}`);render();return}
 if(d.st&&(d.k||d.tgt||d.fact)){const inp=b.parentElement.querySelector('input');const v=d.k==='rh'&&!inp.value.trim()?26:parseNum(inp.value)+(+d.st);if(isFinite(v)){inp.value=+v.toFixed(4);commit(inp)}return}
 if(d.cmpload){const st=cmpState(),x=st&&st[d.cmpload];if(x){hist=[];S=Object.assign(cp(x.S),{name:st.car.name});BASE=Object.assign(cp(D),cp(st.car.S));saveBase();changed();toast('Loaded '+x.n);setTab('report')}return}
 if(d.loadsave!==undefined){const s=(ls.get('sar.saves')||[])[+d.loadsave];if(s){S=Object.assign(cp(D),s.S,{name:s.name});setBase();changed();toast('Loaded '+s.name);setTab('report')}return}
 if(d.delsave!==undefined){const i=+d.delsave,s=(ls.get('sar.saves')||[])[i];if(s)ask('Delete '+esc(s.name)+'?','This deletes the car and all '+((s.setups||[]).length)+' of its saved setups.','Delete',()=>{const sv=ls.get('sar.saves')||[];sv.splice(i,1);setSaves(sv);render()},1);return}
 if(d.loadset!==undefined){const c=curCar(),s=c&&c.setups[+d.loadset];if(s){hist=[];S=Object.assign(cp(D),cp(s.S),{name:c.name});BASE=Object.assign(cp(D),cp(c.S),{name:c.name});saveBase();changed();toast('Loaded '+s.name);setTab('report')}return}
 if(d.delset!==undefined){const i=+d.delset,c=curCar(),s=c&&c.setups[i];if(s)ask('Delete '+esc(s.name)+'?','The car and its other setups stay.','Delete',()=>{const sv=ls.get('sar.saves')||[],ci=sv.length?0:-1;if(ci>=0){sv[ci].setups.splice(i,1);setSaves(sv)}render()},1);return}
 switch(d.act){
  case'savecar':{const nm=(S.name||'My car').trim().slice(0,60),sv=ls.get('sar.saves')||[],i=sv.findIndex(s=>s.name===nm);if(i>=0)sv[i].S=cp(S);else sv.push({name:nm,S:cp(S),setups:[]});setBase();setSaves(sv);toast('Saved measurements for '+nm);render();break}
  case'loadsaved':{const i=$('#csaved').value;if(i==='')return toast('Pick a saved car first');const s=(ls.get('sar.saves')||[])[+i];S=Object.assign(cp(D),s.S,{name:s.name});setBase();changed();toast('Loaded '+s.name);render();break}
  case'newcar':ask('Start a new car?','It starts from the factory SN95 numbers and clears this car\'s setups, locked bolts, bolt limits and edited targets. Export first if you want to keep them.','Start new',()=>{ls.set('sar.saves',[]);CFG.lock=cp(CFG0.lock);CFG.lim={};CFG.tgt={};CFG.traits={};saveCfg();S=Object.assign(cp(D),FACT(),{name:'New car'});setBase();changed();hist=[];UI.step=0;render()});break;
  case'askyes':{const fn=ASK;ASK=null;closeSheet();fn&&fn();break}
  case'dhzero':setDh(0);break;
  case'angfind':{const t=parseNum($('#wang').value);if(!isFinite(t))return toast('Type the angle you want first');const g=heightForAngle(S,Object.assign(cp(D),BASE,{dh:0}),t);
   if(g.h===null)return toast(`Ride height alone can't get there. Within ${DHMAX}″ the arms go from ${f(g.lo,1)}° to ${f(g.hi,1)}°.`);setDh(g.h,`${dhText(g.h)}: lower arms ${angText(t)}`);break}
  case'limclear':CFG.lim={};saveCfg();moves=null;auto=null;render();break;
  case'savesetup':saveSetupSheet();break;
  case'dosavesetup':doSaveSetup();break;
  case'tobase':ask('Back to the measured car?','Puts every mount back to the measured numbers. Add this setup first if you want to keep it.','Go back',()=>{hist.push(cp(S));const keep={name:S.name,use:S.use};S=Object.assign(cp(D),cp(BASE),keep);changed();render()});break;
  case'undo':if(hist.length){S=hist.pop();changed();render()}break;
  case'undoall':if(hist.length){S=hist[0];hist=[];changed();render()}break;
  case'auto':runAuto();break;
  case'autoapply':if(auto){hist.push(cp(S));S=Object.assign(S,auto.S);changed();toast('Moves applied');setTab('report')}break;
  case'tgtreset':{const u=UI.tuse||S.use;ask('Reset '+USES[u][0]+' targets?','Puts this profile back to its default numbers.','Reset',()=>{delete CFG.tgt[u];saveCfg(true);moves=null;auto=null;render()},1);break}
  case'tgtsave':flushActive();saveCfg(true);toast(USES[UI.tuse||S.use][0]+' targets saved');render();break;
  case'tgtuse':S.use=UI.tuse;changed();toast('This car now uses '+USES[S.use][0]);render();break;
  case'factreset':CFG.fact={};saveCfg();render();break;
  case'toscore':{const el=$('#score'),sc=$('#scroller');if(el&&sc)sc.scrollBy({top:el.getBoundingClientRect().top-$('.top').getBoundingClientRect().bottom-10,behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'auto':'smooth'});break}
  case'exp':openExport();break;
  case'openfile':{const i=$('#imp');i.value='';i.click();break}
  case'dotxt':doExport('txt');break;case'dopdf':doExport('pdf');break;case'dojpg':doExport('jpg');break;
  case'wipe':ask('Reset the calculator?','Clears the car, its setups and any target changes. Export first if you want to keep them.','Reset',()=>{ls.set('sar.saves',[]);CFG=cp(CFG0);S=Object.assign(cp(D),FACT());setBase();hist=[];changed();setTab('setup')},1);break}
});
document.addEventListener('toggle',e=>{const d=e.target;if(d.tagName==='DETAILS'&&d.dataset.d){UI.open[d.dataset.d]=d.open?1:0;saveUI()}},true);
$('#sheet').addEventListener('click',e=>{if(e.target.id==='sheet')closeSheet()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#sheet').hidden)closeSheet()});
// Under this a panhard bar swings so far that the roll center numbers mean nothing.
const PHMIN=12;
function commit(inp,typing){const d=inp.dataset;if(d.tgt&&typing)return;const v=d.k==='rh'&&!inp.value.trim()?0:parseNum(inp.value);if(!isFinite(v))return;
 if(d.k==='rh'&&v&&(v<10||v>60)){if(!typing){toast('Ride height should be between 10 and 60 inches.');inp.value=S.rh||''}return}
 if(d.k==='phLen'&&v<PHMIN){if(!typing){if(Math.abs(v-S.phLen)>1e-9)toast(`Panhard bar has to be at least ${PHMIN}″. Shorter than that, the roll center numbers aren\'t real. Have a Watts link? Pick it on Setup.`);inp.value=+S.phLen.toFixed(3)}return}
 const u=UI.tuse||S.use,cur=d.k?getV(d.k):d.tgt?Object.assign({},TGT0[u],CFG.tgt[u]||{})[d.tgt]:d.fact?FACT()[d.fact]:NaN;if(Math.abs(v-cur)<1e-9)return;
 if(d.k){setV(d.k,v);if(UI.tab==='measure'){for(const k of(/^L(len|ang)$/.test(d.k)?['lcx','lcz']:/^U(len|ang)$/.test(d.k)?['ucx','ucz']:[d.k]))BASE[k]=S[k];saveBase()}if(d.k==='rh'){BASE.rh=S.rh=v;saveBase();saveCar();const n=$('#rhnow');if(n)n.innerHTML=rhNow();return}changed();
  // update dependent fields on the same screen without re-rendering (keeps the keyboard up)
  for(const el of $$('input[data-k]'))if(el!==inp){const nv=getV(el.dataset.k);if(isFinite(nv))el.value=el.dataset.k==='rh'&&!nv?'':+(+nv).toFixed(3)}
  for(const el of $$('[id^=calc-]'))el.textContent=lenNote(el.id.slice(5));
  if(d.k==='uof'){if(Math.abs(S.uof)>OFFMAX){S.uof=Math.sign(S.uof)*OFFMAX;if(UI.tab==='measure')BASE.uof=S.uof;inp.value=S.uof}offSync();if(UI.tab==='tune')refreshMoves()}else if(/^ua|^R$/.test(d.k)){const w=$('#diffw');if(w)w.outerHTML=diffHTML()}
  const st=STEPS()[UI.step];if(UI.mview==='steps'&&st&&$('#mdiag'))$('#mdiag').innerHTML=measDiag(st)}
 else if(d.tgt){const nt=Object.assign({},TGT0[u],CFG.tgt[u]||{},{[d.tgt]:v}),no=tgtBad(nt,d.tgt);if(no){inp.value=+(+cur).toFixed(3);return toast(no)}CFG.tgt[u]=nt;saveCfg();moves=null;auto=null;const n=$('#tgtsaved');if(n)n.textContent=`Saved to the ${USES[u][0]} profile.`}
 else if(d.fact){CFG.fact[d.fact]=v;saveCfg()}}
document.addEventListener('change',e=>{const t=e.target;if(t.dataset.lim)return setLim(t);if(t.id==='uofr'){S.uof=+t.value;if(UI.tab==='measure'){BASE.uof=S.uof;saveBase()}changed();if(UI.tab==='tune')refreshMoves();return}if(t.id==='dh'){const v=parseNum(t.value);return isFinite(v)?setDh(v):render()}
 if(t.matches('input[data-k],input[data-tgt],input[data-fact]')){commit(t)}
 if(t.id==='cmpcar'){UI.cmpCar=t.value;UI.cmpA=UI.cmpB=null;render();return}
 if(t.id==='cmpA'||t.id==='cmpB'){UI[t.id]=t.value;render();return}
 if(t.id==='cname'){S.name=t.value.trim().slice(0,60)||'My car';{const sv=ls.get('sar.saves')||[];if(sv[0]){sv[0].name=S.name;setSaves(sv)}}saveCar();$('#sub').textContent=`${S.name} · ${layName(S)} · ${USES[S.use][0]}`}
 if(t.id==='imp'&&t.files[0]){const fl=t.files[0];if(fl.size>2e6){toast('That file is too big to be a calculator export');return}fl.text().then(importTxt).catch(()=>toast('That file could not be read'))}});
document.addEventListener('input',e=>{const t=e.target;if(t.id==='uofr'){const i=$('input[data-k=uof]');S.uof=+t.value;if(i)i.value=S.uof;offSync();const m=$('#mdiag');if(m&&STEPS()[UI.step])m.innerHTML=measDiag(STEPS()[UI.step]);return}
 if(t.id==='tv'){UI.travel=+t.value;drawStage()}
 if(t.matches('input[data-k],input[data-tgt],input[data-fact]')){const v=parseNum(t.value);if(isFinite(v)&&!/[\/\s-]$/.test(t.value))commit(t,1)}});
// thumb drag on the stage
let drag=null;
document.addEventListener('pointerdown',e=>{const fig=e.target.closest('#fig');if(!fig||e.target.closest('.zoom'))return;drag={y:e.clientY,t:UI.travel,h:fig.clientHeight};fig.setPointerCapture(e.pointerId)});
document.addEventListener('pointermove',e=>{if(!drag)return;const per=UI.zoom==='car'?drag.h/16:drag.h/12;let v=drag.t+(e.clientY-drag.y)/per;v=Math.max(-CFG.range,Math.min(CFG.range,Math.round(v*8)/8));if(v!==UI.travel){UI.travel=v;const tv=$('#tv');if(tv)tv.value=v;drawStage()}});
document.addEventListener('pointerup',()=>{drag=null});document.addEventListener('pointercancel',()=>{drag=null});
// What a search depends on. If any of it changes while Auto fix runs, its answer is for the old car, so it stops.
const autoKey=()=>JSON.stringify([Object.assign({},S,{name:''}),CFG.lock,CFG.lim,CFG.mv,CFG.range,CFG.band,CFG.tgt]);
async function runAuto(){if(busy)return;busy=true;const box=$('#autobox');if(box)box.innerHTML=autoHTML();const key=autoKey(),same=()=>{if(autoKey()!==key)throw new Error('carchanged')};
 try{const r=await autoFix(m=>{same();const p=$('#prog');if(p)p.textContent=m+'…'});same();auto=r;track('autotune')}catch(e){if(e.message!=='carchanged')throw e;toast('Numbers changed, so Auto fix stopped. Run it again.')}
 finally{busy=false;if(UI.tab==='tune')render()}
 if(UI.tab==='tune'&&auto){const b=$('#autobox');if(b)b.scrollIntoView({behavior:'smooth',block:'start'})}}
window.addEventListener('resize',()=>{if(UI.tab==='report')drawStage()});
// Bridge for assets/rear-3d.js: read the live setup, share the travel slider. Keep this block if the app is rebuilt.
window.HIARear={get S(){return S},get range(){return CFG.range},get band(){return Math.min(CFG.band||2,CFG.range)},get travel(){return UI.travel},get tab(){return UI.tab},
 calc,phb,withS,frac,LOCS,T,render,
 setTravel(v){UI.travel=Math.max(-CFG.range,Math.min(CFG.range,v));const tv=$('#tv');if(tv)tv.value=UI.travel;if(UI.tab==='report')drawStage()}};
render();DIRTY=false;

// ===== Website build: export (TXT, PDF, JPEG) and TXT import. Nothing is stored on the site. =====
const SITE='https://hititautosport.com/rear-suspension-calculator',SITE_S='hititautosport.com/rear-suspension-calculator';
const DATA_MARK='----- DATA (do not edit below this line) -----',DATA_TAG='HIA-REAR-CALC-1';
const asc=s=>String(s).replace(/[″]/g,'"').replace(/[‑−–—]/g,'-').replace(/→/g,'->').replace(/✓/g,'OK').replace(/✕/g,'X').replace(/·/g,'-').replace(/[’]/g,"'").replace(/[“”]/g,'"');
const pdfTxt=s=>asc(s).replace(/[^\x20-\xff]/g,'');
const noTags=s=>String(s).replace(/<[^>]+>/g,'').replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'");
const stampName=()=>{const d=new Date(),p=n=>String(n).padStart(2,'0');return`${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`};
const fileBase=()=>('HIA-rear-suspension-'+(S.name||'car').replace(/[^A-Za-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40)+'-'+stampName()).replace(/--+/g,'-');

// ----- one set of numbers that every export reads -----
function repData(){const keepT=UI.travel;UI.travel=0;try{
 const M=evalCar(),ch=checks(M),t=T(),g=id=>ch.find(c=>c.id===id),noRC=t.rcLo<=0&&t.rcHi>=30,st=c=>c.na?'n/a':c.ok?'OK':'Off target';
 const rsw=M.rs>.005?'roll understeer':M.rs<-.005?'roll oversteer':'neutral';
 const res=[
  ['Anti-squat at ride height',f(M.asRide,0)+'%',`${t.asLo}–${t.asHi}%`,st(g('as'))],
  [`Anti-squat within ±${M.bandR}″ of travel`,`${f(M.asMin,0)}–${f(M.asMax,0)}%`,`${t.bandLo}–${t.bandHi}%`,st(g('band'))],
  ['Arm lines meet',g('icl').na?(M.par?'Arms near parallel':'—'):`${f(M.icL,0)}″ ahead, ${f(M.icH,1)}″ high`,`${t.icLo}–${t.icHi}″ ahead, ${f(t.ichLo,0)}–${f(t.ichHi,0)}″ high`,g('icl').ok&&!g('icl').na&&!g('ich').ok?'Heads-up':st(g('icl'))],
  ['Pinion change, worst case',`±${f(M.pinMax,1)}°`,`±${f(t.pin,1)}° max`,st(g('pin'))],
  ['Roll center height',f(M.rc,1)+'″',noRC?'No target':`${f(t.rcLo,1)}–${f(t.rcHi,1)}″`,st(g('rc'))],
  ['Roll steer',`${f(M.rs,3)} (${rsw})`,`${f(t.rsLo,2)} to ${f(t.rsHi,2)}`,st(g('rs'))],
  ['Lower arms',`${fs(M.lslope,2)}″ ${M.lslope>.05?'uphill to axle':M.lslope<-.05?'downhill to axle':'level'}`,`${f(t.llLo,1)} to ${f(t.llHi,1)}″ uphill`,st(g('ll'))]];
 const rat=g('ratio');if(rat&&!rat.na)res.push([`${NM().up.replace(/s$/,'')} vs lower arm length`,f(rat.v,0)+'%','60% or more',rat.ok?'OK':'Heads-up']);
 const where=c=>c.at===null||c.at===undefined?'':` at ${c.at>0?'bump':c.at<0?'droop':'ride'} ${c.at?f(Math.abs(c.at),2)+'″':''}`;
 const safe=['pos','bind'].map(g).map(c=>[c.lab,c.ok?'Pass':'FAIL'+where(c),'Must pass']).concat(['ahead','par'].map(g).filter(c=>!c.na).map(c=>[c.lab,c.ok?'OK':'Heads-up'+where(c),'Warning only']));
 const soft=ch.filter(c=>!c.info&&!c.na&&(!c.req||c.id==='pin')),met=soft.filter(c=>c.ok).length,safeOk=ch.filter(c=>c.id==='pos'||c.id==='bind').every(c=>c.ok);
 // measurements
 const keys=[...VARS().map(v=>v[0]),...(panhard(S)?['phLen','phY','phx']:[]),...(S.loc==='p3'?['uof']:[]),...(watts(S)?['wpx']:[]),'R','wb','hcg'];
 const meas=keys.map(k=>[XN[k]||vname(k),val(k,S[k]),+(+S[k]).toFixed(3)]);
 if(S.rh)meas.unshift(['Ride height, rear fender lip',frac(S.rh+S.dh),+(S.rh+S.dh).toFixed(3)]);
 meas.push(['Lower arm, bolt to bolt',frac(len3('l')),+len3('l').toFixed(3)]);
 meas.push([S.loc==='ta'?'Torque arm, axle center to mount':NM().w?'Wishbone leg, joint to joint':LOCS[S.loc].up.replace(/s$/,'')+', bolt to bolt',frac(len3('u')),+len3('u').toFixed(3)]);
 if(watts(S))meas.push(['Watts link pivot is on the',S.wl===1?'Axle':'Chassis','']);
 if(panhard(S))meas.push(['Panhard body bolt side',S.phSide==='drv'?'Driver side':'Passenger side','']);
 // build list: measured car → this setup
 const B=refBase(),build=[];
 if(S.dh)build.push(['Ride height',S.rh?frac(S.rh):'Measured',S.rh?frac(S.rh+S.dh):dhText(S.dh),dhText(S.dh)]);
 for(const k of GK){if(skipK(k,S))continue;const a=+B[k],b=+S[k];if(!isFinite(a)||!isFinite(b)||Math.abs(a-b)<1e-6)continue;build.push([XN[k]||vname(k),val(k,a),val(k,b),moveText(k,b-a)])}
 const layoutChanged=layName(B)!==layName(S)?`Layout changed: measured as ${layName(B)}, this setup is ${layName(S)}.`:'';
 // charts
 const icRows=M.rows.map(q=>({...q,icL:q.par||!isFinite(q.icL)||Math.abs(q.icL)>300?NaN:q.icL}));
 const CH=[['Anti-squat',chartSVG(M.rows,'as',{bandX:M.bandR,band:[t.bandLo,t.bandHi],ride:[t.asLo,t.asHi],u:'%',bad:v=>v<t.bandLo||v>t.bandHi}),`Target ${t.asLo}–${t.asHi}% at ride, ${t.bandLo}–${t.bandHi}% within ±${M.bandR}″`],
  ['Pinion change',chartSVG(M.rows,'pin',{band:[-t.pin,t.pin],d:1,u:'°',bad:v=>Math.abs(v)>t.pin}),`Limit ±${f(t.pin,1)}°`],
  ['Roll center height',chartSVG(M.rows,'rc',noRC?{d:1,u:'″'}:{band:[t.rcLo,t.rcHi],d:1,u:'″'}),noRC?'No target for this profile':`Target ${f(t.rcLo,1)}–${f(t.rcHi,1)}″`],
  ['Roll steer',chartSVG(M.rows,'rs',{band:[t.rsLo,t.rsHi],d:3}),`Target ${f(t.rsLo,2)} to ${f(t.rsHi,2)}`],
  ['Arm lines meet: distance ahead',chartSVG(icRows,'icL',{band:[t.icLo,t.icHi],d:0,u:'″'}),`Target ${t.icLo}–${t.icHi}″ ahead`],
  ['Arm lines meet: height',chartSVG(M.rows,'icH',{band:[t.ichLo,t.ichHi],d:1,u:'″'}),`Study window ${f(t.ichLo,0)}–${f(t.ichHi,0)}″`]]
  .map(([title,html,sub])=>{const m=html.match(/<svg[\s\S]*<\/svg>/);if(!m)return null;const reads=[...html.matchAll(/<span>([\s\S]*?)<\/span>/g)].map(x=>noTags(x[1])).join('   ');return{title,sub,svg:m[0],reads}}).filter(Boolean);
 const saves=(curCar()||{}).setups||[];
 const setups=saves.map(s=>{const MM=withS(Object.assign(cp(D),s.S),()=>evalCar());return[s.name,new Date(s.at).toLocaleDateString(),`AS ${f(MM.asRide,0)}% · pinion ±${f(MM.pinMax,1)}° · RC ${f(MM.rc,1)}″`]});
 const tg=TF.map(([k,l,u])=>[l,String(+(+t[k]).toFixed(3))+(u==='%'?'%':u==='in'?'″':u==='in ahead'?'″ ahead':u==='°'?'°':'')]);
 return{name:S.name||'My car',layout:layName(S),use:USES[S.use][0],date:new Date().toLocaleString(undefined,{month:'short',day:'numeric',year:'numeric',hour:'numeric',minute:'2-digit'}),
  res,safe,met,total:soft.length,safeOk,meas,build,layoutChanged,charts:CH,setups,tg,range:CFG.range,f4:S.loc==='f4'}}finally{UI.travel=keepT}}

// ----- TXT: readable on top, data at the bottom so it can be opened again -----
function txtExport(){const R=repData(),L=[],pad=(s,n)=>{s=asc(s);return s.length>=n?s+' ':s+' '+'.'.repeat(n-s.length-1)+' '};
 L.push('HIT IT AUTOSPORT - REAR SUSPENSION CALCULATOR',SITE,'='.repeat(60),`Car:        ${R.name}`,`Layout:     ${R.layout}`,`Built for:  ${R.use}`,`Exported:   ${R.date}`,'',
  'TO PICK UP WHERE YOU LEFT OFF',`Open ${SITE_S}, tap "Open a .txt file" on Setup,`,'and pick this file. Only this .txt file can be opened again.','PDF and image exports are for reading and sharing only.',"Don't edit the DATA section at the bottom or the file won't open.",'',
  `RESULTS AT RIDE HEIGHT  (${R.met}/${R.total} targets met, safety checks ${R.safeOk?'pass':'FAIL'})`);
 for(const[a,b,c,d]of R.res)L.push('  '+pad(a,38)+asc(b).padEnd(26)+asc('target '+c).padEnd(42)+d);
 L.push('','SAFETY CHECKS (through ±'+R.range+'" of travel)');for(const[a,b,c]of R.safe)L.push('  '+pad(a,38)+asc(b).padEnd(26)+c);
 L.push('','MEASUREMENTS (inches)','  Heights are floor to bolt center at ride height. Fore-aft is from the axle center, ahead is +.');
 for(const[a,b,c]of R.meas)L.push('  '+pad(a,38)+asc(b).padEnd(12)+(c===''?'':'('+c+')'));
 L.push('','WHAT TO CHANGE ON THE CAR (measured -> this setup)');if(R.layoutChanged)L.push('  '+asc(R.layoutChanged));
 if(R.build.length)for(const[a,b,c,d]of R.build)L.push('  '+pad(a,38)+asc(b+' -> '+c).padEnd(26)+asc(d));else L.push('  Nothing. This is the car as measured.');
 L.push('',`SAVED SETUPS (${R.setups.length})`);if(R.setups.length)for(const[a,b,c]of R.setups)L.push('  - '+asc(a)+' ('+b+'): '+asc(c));else L.push('  None.');
 L.push('',`TARGETS (${R.use} profile)`);for(const[a,b]of R.tg)L.push('  '+pad(a,38)+asc(b));
 if(watts(S))L.push('','PRELIMINARY: the Watts link is new to this calculator and its starting numbers are estimates.','Measure yours and double-check before you cut, drill or weld anything.');
 L.push('','Estimates only. Check clearance at full bump, droop and roll, and test before you race.','Free tool from Hit It Autosport - hititautosport.com','',DATA_MARK,DATA_TAG);
 const data={app:'hia-rear-calc',v:1,at:Date.now(),car:S,base:BASE,cfg:{range:CFG.range,band:CFG.band,mv:CFG.mv,mods:{guide:!!CFG.mods.guide},traits:CFG.traits||{},tgt:CFG.tgt||{},fact:CFG.fact||{},lock:CFG.lock||{},lim:CFG.lim||{},tgtv:CFG.tgtv||2},saves:ls.get('sar.saves')||[]};
 L.push(JSON.stringify(data));return L.join('\r\n')+'\r\n'}

// ----- import: read the DATA block, keep only numbers and names we know -----
const numOK=v=>typeof v==='number'&&isFinite(v)&&Math.abs(v)<5000;
function cleanCar(o){const r=cp(D);if(!o||typeof o!=='object')return r;
 for(const k of Object.keys(D)){const v=o[k];if(typeof D[k]==='number'){if(numOK(v))r[k]=v}else if(k==='name'){if(typeof v==='string')r.name=v.trim().slice(0,60)||'My car'}else if(k==='loc'){if(typeof v==='string'&&Object.prototype.hasOwnProperty.call(LOCS,v))r.loc=v}else if(k==='use'){if(typeof v==='string'&&Object.prototype.hasOwnProperty.call(USES,v))r.use=v}else if(k==='phSide'){if(v==='drv'||v==='pass')r.phSide=v}}
 if(![0,1,2].includes(r.wl))r.wl=0;return r}
function parseTxt(text){const i=String(text).indexOf(DATA_MARK);if(i<0)throw new Error('nomark');const rest=text.slice(i+DATA_MARK.length),j=rest.indexOf('{');if(j<0)throw new Error('nodata');
 const o=JSON.parse(rest.slice(j).trim());if(!o||o.app!=='hia-rear-calc')throw new Error('notours');return o}
function applyImport(o){const car=cleanCar(o.car),base=Object.assign(cleanCar(o.base||o.car),{name:car.name,dh:0});car.dh=Math.max(-DHMAX,Math.min(DHMAX,car.dh));
 const c=o.cfg||{},cfg=cp(CFG0);if([2,3,4,5].includes(c.range))cfg.range=c.range;if([1,1.5,2,2.5,3].includes(c.band))cfg.band=c.band;if([1,2,3,4].includes(c.mv))cfg.mv=c.mv;
 cfg.mods={bal:false,guide:c.mods?c.mods.guide!==false:true};cfg.tgtv=2;
 const bad=[];cfg.tgt={};for(const u of Object.keys(USES)){const x=(c.tgt||{})[u];if(!x||typeof x!=='object')continue;const y={};for(const[k]of TF)if(numOK(x[k]))y[k]=x[k];if(!Object.keys(y).length)continue;if(tgtBad(Object.assign({},TGT0[u],y)))bad.push(USES[u][0]);else cfg.tgt[u]=y}
 cfg.traits={};for(const[,g]of TRAITS){const k=Object.keys(g).find(k=>(c.traits||{})[k]);if(k)cfg.traits[k]=1}
 cfg.fact={};for(const[k]of FF)if(numOK((c.fact||{})[k]))cfg.fact[k]=c.fact[k];
 if(c.lock&&typeof c.lock==='object'){cfg.lock={};for(const v of VARS().map(x=>x[0]).concat(Object.keys(CFG0.lock)))if(c.lock[v])cfg.lock[v]=1}
 cfg.lim={};for(const k of Object.keys(D)){const x=(c.lim||{})[k];if(!x||typeof x!=='object'||!/^(l|u|ph|w[sp])/.test(k))continue;const y={};for(const q of['lo','hi','st'])if(numOK(x[q])&&x[q]>=(q==='st'?.125:0)&&x[q]<=12)y[q]=x[q];if(Object.keys(y).length)cfg.lim[k]=y}
 const sv=(Array.isArray(o.saves)?o.saves:[]).slice(0,20).filter(s=>s&&typeof s.name==='string').map(s=>({name:s.name.slice(0,60),at:numOK(s.at/1e9)?s.at:Date.now(),S:cleanCar(Object.assign({},s.S,{name:s.name})),setups:(Array.isArray(s.setups)?s.setups:[]).slice(0,100).filter(x=>x&&typeof x.name==='string').map(x=>({name:x.name.slice(0,60),at:numOK(x.at/1e9)?x.at:Date.now(),S:cleanCar(x.S)}))}));
 CFG=fixCfg(cfg);S=car;BASE=base;hist=[];moves=null;auto=null;ls.set('sar.saves',sv);ls.set('sar.cfg',CFG);ls.set('sar.base',BASE);ls.set('sar.car',S);UI.step=0;UI.travel=0;DIRTY=false;return bad}
function importTxt(text){let o;try{o=parseTxt(text)}catch(e){toast(e.message==='nomark'||e.message==='notours'?'That isn\'t a calculator .txt export':'That file could not be read');return}
 const go=()=>{const bad=applyImport(o);track('import');toast(bad.length?`Opened ${S.name||'car'}. Its ${bad.join(' and ')} targets couldn't work, so they're back to defaults.`:panhard(S)&&S.phLen<PHMIN?`Opened ${S.name||'car'}. Its panhard bar is under ${PHMIN}″, so don't trust the roll center until you fix that length. Have a Watts link? Pick it on Setup.`:'Opened '+(S.name||'car'));setTab('report')};
 if(DIRTY)ask('Open this file?','It replaces the car, setups and targets on screen. Export first if you want to keep them.','Open file',go);else go()}

// ----- drawing for PDF and image -----
const LOGO_SRC='images/logo-wordmark.png';let LOGO=null;
function loadImg(src){return new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=src})}
async function logo(){if(LOGO)return LOGO;try{LOGO=await loadImg(LOGO_SRC)}catch(e){LOGO=null}return LOGO}
function svgImg(inner,vw,vh){const s=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vw} ${vh}" width="${vw*3}" height="${vh*3}">${inner}</svg>`;return loadImg('data:image/svg+xml;charset=utf-8,'+encodeURIComponent(s))}
const svgInner=s=>{const m=s.match(/^<svg[^>]*>([\s\S]*)<\/svg>$/);return m?m[1]:s};
const svgVB=s=>{const m=s.match(/viewBox="0 0 ([\d.]+) ([\d.]+)"/);return m?[+m[1],+m[2]]:[340,170]};
function panelBG(x,ctx,w,h){const g=ctx.createLinearGradient(0,0,0,h);g.addColorStop(0,'#29353e');g.addColorStop(1,'#1d252b');ctx.fillStyle=g;ctx.fillRect(x[0],x[1],w,h)}
// a picture (side view, top view or chart) on the app's navy panel, as a canvas
async function panel(inner,vw,vh,scale){const img=await svgImg(inner,vw,vh),c=document.createElement('canvas');c.width=Math.round(vw*scale);c.height=Math.round(vh*scale);const x=c.getContext('2d');panelBG([0,0],x,c.width,c.height);x.drawImage(img,0,0,c.width,c.height);return c}
async function pictures(R){const SW=640,SH=340,TW=360,TH=260;
 const side=await panel(sideSVG(SW,SH,0,{zoom:'close',top:14}).svg,SW,SH,2.5);
 const top=await panel(topSVG(TW,TH,null,{}),TW,TH,2.5);
 const charts=[];for(const c of R.charts){const[vw,vh]=svgVB(c.svg);charts.push(Object.assign({cv:await panel(svgInner(c.svg),vw,vh,3)},c))}
 return{side,top,charts}}

// ----- PDF (jsPDF, loaded only when someone asks for a PDF) -----
let PDFLIB=null;
function loadPdfLib(){if(PDFLIB)return PDFLIB;PDFLIB=new Promise((res,rej)=>{const s=document.createElement('script');s.src='assets/vendor/jspdf.umd.min.js';s.onload=()=>window.jspdf?res(window.jspdf.jsPDF):rej(new Error('pdf'));s.onerror=()=>{PDFLIB=null;rej(new Error('pdf'))};document.head.appendChild(s)});return PDFLIB}
async function pdfExport(){const[jsPDF,R,lg]=await Promise.all([loadPdfLib(),Promise.resolve(repData()),logo()]);const P=await pictures(R);
 const doc=new jsPDF({unit:'pt',format:'letter'}),PW=612,PH=792,M=40,CW=PW-2*M;let y=0;
 const navy=[29,42,52],blue=[31,111,214],ink=[22,27,32],mute=[86,99,109],red=[200,50,55],green=[30,130,80],orange=[242,107,29];
 const head=()=>{doc.setFillColor(...navy);doc.rect(0,0,PW,58,'F');doc.setFillColor(...orange);doc.rect(0,58,PW,4,'F');
  if(lg){const h=24,w=h*lg.width/lg.height;doc.addImage(lg,'PNG',M,17,w,h)}doc.setTextColor(255,255,255);doc.setFont('helvetica','bold');doc.setFontSize(13);doc.text('REAR SUSPENSION CALCULATOR',PW-M,33,{align:'right'});doc.setFont('helvetica','normal');doc.setFontSize(9);doc.setTextColor(185,196,204);doc.text(pdfTxt(SITE_S),PW-M,46,{align:'right'});y=90};
 const pages=[];const newPage=()=>{if(pages.length)doc.addPage();pages.push(1);head()};
 const need=h=>{if(y+h>PH-50)newPage()};
 const h2=t=>{if(y>100)y+=8;need(80);doc.setTextColor(...ink);doc.setFont('helvetica','bold');doc.setFontSize(13);doc.text(pdfTxt(t).toUpperCase(),M,y);doc.setDrawColor(...orange);doc.setLineWidth(1.5);doc.line(M,y+5,M+40,y+5);y+=20};
 const para=(t,sz=9,col=mute)=>{doc.setFont('helvetica','normal');doc.setFontSize(sz);doc.setTextColor(...col);const ls=doc.splitTextToSize(pdfTxt(t),CW);need(ls.length*sz*1.3);doc.text(ls,M,y);y+=ls.length*sz*1.3+4};
 const table=(cols,rows,opt={})=>{const ws=cols.map(c=>c[1]*CW),sz=opt.sz||9;doc.setFontSize(sz);
  const hdr=()=>{doc.setFillColor(236,239,241);doc.rect(M,y-11,CW,16,'F');doc.setFont('helvetica','bold');doc.setTextColor(...mute);let x=M+4;cols.forEach((c,i)=>{doc.text(pdfTxt(c[0]),x,y);x+=ws[i]});y+=14};
  need(40);hdr();
  for(const r of rows){doc.setFont('helvetica','normal');const cells=r.map((v,i)=>doc.splitTextToSize(pdfTxt(v),ws[i]-8)),h=Math.max(...cells.map(c=>c.length))*sz*1.25+4;
   if(y+h>PH-50){newPage();hdr()}let x=M+4;cells.forEach((c,i)=>{const v=String(r[i]);doc.setTextColor(...(opt.stat===i?(/^(OK|Pass)/.test(v)?green:/^(Off|FAIL)/.test(v)?red:/Heads/.test(v)?orange:mute):i===0?ink:ink));doc.setFont('helvetica',opt.bold===i||opt.stat===i?'bold':'normal');doc.text(c,x,y);x+=ws[i]});
   doc.setDrawColor(220,225,229);doc.setLineWidth(.5);doc.line(M,y+h-9,M+CW,y+h-9);y+=h}y+=8};
 const pic=(cv,w)=>{const h=w*cv.height/cv.width;need(h+8);doc.addImage(cv.toDataURL('image/jpeg',.92),'JPEG',M+(CW-w)/2,y,w,h);y+=h+26};
 newPage();
 doc.setTextColor(...ink);doc.setFont('helvetica','bold');doc.setFontSize(22);doc.text(pdfTxt(R.name),M,y);y+=18;
 doc.setFont('helvetica','normal');doc.setFontSize(10);doc.setTextColor(...mute);doc.text(pdfTxt(`${R.layout} - ${R.use} targets - exported ${R.date}`),M,y);y+=18;
 pic(P.side,CW);
 doc.setFont('helvetica','bold');doc.setFontSize(12);doc.setTextColor(...(R.safeOk?ink:red));doc.text(pdfTxt(`${R.met}/${R.total} targets met. ${R.safeOk?'Safety checks pass.':"A safety check fails. Don't build this."}`),M,y);y+=18;
 h2('Results at ride height');table([['Item',.34],['This setup',.28],['Target',.24],['Status',.14]],R.res,{stat:3,bold:1});
 h2(`Safety checks (through ±${R.range}" of travel)`);table([['Check',.5],['Result',.3],['Type',.2]],R.safe,{stat:1});
 if(R.f4)para('Factory 4-link binds in roll. The angled uppers fight the lowers when the body rolls; these numbers cannot show that.',9,red);
 newPage();h2(`Through travel (${R.range}" droop to ${R.range}" bump)`);
 const gw=(CW-14)/2;let col=0,rowH=0;
 for(const c of P.charts){const ih=gw*c.cv.height/c.cv.width,h=ih+44;if(col===0){need(h);rowH=h}const x=M+col*(gw+14);
  doc.setFont('helvetica','bold');doc.setFontSize(10);doc.setTextColor(...ink);doc.text(pdfTxt(c.title),x,y);doc.setFont('helvetica','normal');doc.setFontSize(8);doc.setTextColor(...mute);doc.text(pdfTxt(c.sub),x,y+11);
  doc.addImage(c.cv.toDataURL('image/jpeg',.92),'JPEG',x,y+16,gw,ih);doc.text(doc.splitTextToSize(pdfTxt(c.reads),gw),x,y+ih+26);
  col++;if(col===2){col=0;y+=rowH+6}}
 if(col)y+=rowH+6;
 para('Shaded bands are the targets. The white dot is ride height. Charts cover the full travel range set in the calculator.');
 newPage();h2('Layout, from above');pic(P.top,CW*.62);
 h2('Measurements (inches)');para('Heights are floor to bolt center at ride height. Fore-aft is from the axle center; ahead is plus.');table([['Mount',.56],['Fraction',.22],['Decimal',.22]],R.meas.map(r=>[r[0],r[1],String(r[2])]),{bold:1});
 h2('What to change on the car');if(R.layoutChanged)para(R.layoutChanged,9,ink);
 if(R.build.length)table([['Mount',.34],['Measured',.16],['Set to',.16],['Move',.34]],R.build,{bold:2});else para('Nothing. This is the car as measured.',9,ink);
 if(R.setups.length){h2(`Saved setups (${R.setups.length})`);table([['Setup',.36],['Saved',.18],['Numbers',.46]],R.setups)}
 h2(`Targets used (${R.use})`);table([['Target',.7],['Value',.3]],R.tg,{bold:1});
 para('Estimates only. After moving bolts, reset pinion angle and check clearance at full bump, droop and roll. Test before you race.',9,ink);
 para('To pick up where you left off, export a .txt file. Only the .txt file can be opened again in the calculator.');
 const n=doc.getNumberOfPages();for(let i=1;i<=n;i++){doc.setPage(i);doc.setFont('helvetica','normal');doc.setFontSize(8);doc.setTextColor(...mute);doc.text(pdfTxt('Free tool from Hit It Autosport - '+SITE_S),M,PH-24);doc.text(`Page ${i} of ${n}`,PW-M,PH-24,{align:'right'})}
 return doc.output('blob')}

// ----- JPEG: one tall image for sharing -----
async function jpgExport(){const[R,lg]=[repData(),await logo()],P=await pictures(R),W=1080,pad=48,cw=W-2*pad,c=document.createElement('canvas'),x=c.getContext('2d');
 const fam='Barlow,"Helvetica Neue",Arial,sans-serif';
 const layout=draw=>{let y=0;const T=(t,sz,col,wt='600',al='left',xx=pad)=>{if(draw){x.font=`${wt} ${sz}px ${fam}`;x.fillStyle=col;x.textAlign=al;x.fillText(t,xx,y)}};
  // header
  if(draw){x.fillStyle='#292e31';x.fillRect(0,0,W,150);x.fillStyle='#f26b1d';x.fillRect(0,150,W,10);if(lg){const h=52;x.drawImage(lg,pad,48,h*lg.width/lg.height,h)}
   x.font=`700 34px ${fam}`;x.fillStyle='#fff';x.textAlign='right';x.fillText('REAR SUSPENSION CALCULATOR',W-pad,78);x.font=`500 24px ${fam}`;x.fillStyle='#ced4d9';x.fillText(SITE_S,W-pad,114)}
  y=240;T(R.name,52,'#ffffff','700');y+=44;T(`${R.layout} · ${R.use} targets · ${R.date}`,26,'#afb9c0','500');y+=26;
  const sh=cw*P.side.height/P.side.width;if(draw)x.drawImage(P.side,pad,y,cw,sh);y+=sh+56;
  T(`${R.met}/${R.total} targets met · ${R.safeOk?'Safety checks pass':'A safety check fails'}`,32,R.safeOk?'#ffffff':'#ff8a8e','700');y+=30;
  for(const[a,b,cc,d]of R.res){y+=44;if(draw){x.fillStyle='#ffffff10';x.fillRect(pad,y-32,cw,40)}T(a,24,'#dbe0e3','500',undefined,pad+12);T(b,26,'#ffffff','700','left',pad+420);T(d,24,d==='OK'?'#7fe0a8':d==='n/a'?'#afb9c0':'#ff8a8e','700','right',W-pad-12)}
  y+=30;for(const[a,b]of R.safe){y+=38;T(a,24,'#dbe0e3','500',undefined,pad+12);T(b,24,/^(Pass|OK)/.test(b)?'#7fe0a8':/FAIL/.test(b)?'#ff8a8e':'#ffd166','700','right',W-pad-12)}
  y+=70;T('THROUGH TRAVEL',30,'#ffffff','700');y+=20;
  const gw=(cw-24)/2;for(let i=0;i<P.charts.length;i+=2){let rowH=0;for(let j=0;j<2&&i+j<P.charts.length;j++){const ch=P.charts[i+j],xx=pad+j*(gw+24),ih=gw*ch.cv.height/ch.cv.width;
    if(draw){x.font=`700 24px ${fam}`;x.fillStyle='#fff';x.textAlign='left';x.fillText(ch.title,xx,y+34);x.font=`500 19px ${fam}`;x.fillStyle='#afb9c0';x.fillText(ch.sub,xx,y+60);x.drawImage(ch.cv,xx,y+72,gw,ih)}rowH=Math.max(rowH,ih+92)}y+=rowH}
  y+=40;T('Estimates only. Check clearance and test before you race.',22,'#afb9c0','500');y+=34;T('Free tool from Hit It Autosport · hititautosport.com',22,'#f47a33','700');y+=48;return y};
 const H=Math.ceil(layout(false));c.width=W;c.height=H;const g=x.createLinearGradient(0,0,0,H);g.addColorStop(0,'#202930');g.addColorStop(1,'#151b1f');x.fillStyle=g;x.fillRect(0,0,W,H);layout(true);
 return new Promise(res=>c.toBlob(res,'image/jpeg',.9))}

// ----- save a file: share sheet on phones that support files, download link everywhere else -----
async function deliver(blob,name,type){const file=new File([blob],name,{type});
 try{if(navigator.canShare&&navigator.canShare({files:[file]})&&/iPhone|iPad|Android/i.test(navigator.userAgent)){await navigator.share({files:[file],title:name});return true}}catch(e){if(e&&e.name==='AbortError')return false}
 const u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),30000);return true}
let EXBUSY=false;
async function doExport(kind){if(EXBUSY)return;EXBUSY=true;const btn=$(`[data-act="do${kind}"]`);if(btn){btn.disabled=true;btn.dataset.l=btn.innerHTML;btn.querySelector('b').textContent='Working…'}
 try{flushActive();let ok;
  if(kind==='txt'){ok=await deliver(new Blob([txtExport()],{type:'text/plain'}),fileBase()+'.txt','text/plain');if(ok){DIRTY=false;track('export','txt');toast('Text file ready. Keep it to pick up where you left off.')}}
  else if(kind==='pdf'){ok=await deliver(await pdfExport(),fileBase()+'.pdf','application/pdf');if(ok){track('export','pdf');toast('PDF ready')}}
  else{ok=await deliver(await jpgExport(),fileBase()+'.jpg','image/jpeg');if(ok){track('export','jpg');toast('Image ready')}}
  if(ok)closeSheet()}
 catch(e){console.warn('export failed',e);if(kind==='pdf')track('pdf_failed');toast(kind==='pdf'?'PDF could not be made. Check your connection and try again.':'Export failed. Try again.')}
 finally{EXBUSY=false;if(btn&&document.body.contains(btn)){btn.disabled=false;btn.innerHTML=btn.dataset.l}}}
function openExport(){flushActive();loadPdfLib().catch(()=>{});
 $('#shBox').innerHTML=`<div class="hd"><h2 id="shT">Export</h2><button type="button" class="x" data-close aria-label="Close">×</button></div>
 <p class="note" style="font-size:16px;margin-top:0">Nothing is saved on this site. Export to keep <b>${esc(S.name||'this car')}</b>, its setups and your targets.</p>
 <div class="exp"><button type="button" class="expo pri" data-act="dotxt"><b>Text file (.txt)</b><span>Measurements, results and every setup. <u>The only file you can open again here</u> to pick up where you left off.</span></button>
 <button type="button" class="expo" data-act="dopdf"><b>PDF report</b><span>Results, safety checks, all the charts, measurements and the build list. Good for printing or sending.</span></button>
 <button type="button" class="expo" data-act="dojpg"><b>Image (.jpg)</b><span>Side view, results and charts on one image for posting or texting.</span></button></div>
 <div class="infobox" style="margin-top:12px"><b>Only a .txt file can be opened again.</b> PDFs and images are for reading and sharing. Keep the .txt to pick up where you left off.</div>
 <div class="row" style="margin-top:14px"><button type="button" class="btn grow ghost" data-act="openfile">Open a .txt file</button></div>`;
 $('#shBox').style.height='auto';$('#sheet').hidden=false;$('#sheet').dataset.id='export';setTimeout(()=>{const b=$('#shBox .x');b&&b.focus()},30)}
addEventListener('beforeunload',e=>{if(DIRTY){e.preventDefault();e.returnValue=''}});

})();
