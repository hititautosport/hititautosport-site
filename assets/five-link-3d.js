/* Hit It Autosport — 3D model of the original Steeda 5-Link on a Ford 8.8 (used in blog-steeda-5-link).
   Inches. x forward, y up, z toward the passenger side, origin at the axle center.
   Where the numbers come from:
   - Lower arm bolts, axle height 11.75, track: measured, from the rear suspension calculator (FACT0).
   - Upper arms 12 in and parallel, panhard bar 41 in, roll center 8-12 in: Steeda's published numbers.
   - Bracket shapes, upper arm spacing and upper bolt height: scaled off a photo of the '96, good to about an inch.
   It's an illustration. Don't build parts from it. */
import * as THREE from './vendor/three/three.module.min.js';
import {OrbitControls} from './vendor/three/OrbitControls.js';
import {RoomEnvironment} from './vendor/three/RoomEnvironment.js';

const R=11.75, UZ=14, UA=[.5,7], ULEN=12, UANG=-Math.asin(2.25/12), UB=[UA[0]+ULEN*Math.cos(UANG),UA[1]+ULEN*Math.sin(UANG)];
const LA=[-.5,-3.625,21.25], LB=[16.9,-3.5,17.75], PX=-7.1, PZ=20.5, ZR=20;
const INFO={
 housing:['Ford 8.8 rear end','Ours came out of a \'95. The empty ears on top are where the factory upper arms bolted.'],
 ubr:['Upper arm brackets','Split collars clamp around the axle tubes, so the upper arms no longer use the factory ears.'],
 uca:['Upper arms','12 in and parallel. The factory ones are 9 in and angled in toward the middle.'],
 ph:['Panhard bar','The fifth link. 41 in of 4130 chromoly that locates the axle side to side.'],
 pbody:['Body-side panhard mount','Hangs from the driver-side rail. The long brace ties it across to the other side.'],
 paxle:['Axle-side panhard mount','Ties into the diff cover bolts and the passenger-side axle bracket.'],
 lca:['Lower arms','Still factory stamped arms on our car.'],
 spring:['Springs','2.5 in, 350 lb/in, in the stock spring location. Not a coilover.'],
 perch:['Upper spring perch conversions','Ours. They let a 2.5 in spring fit the factory spot.'],
 hub:['Axle flanges','Wheels and brakes left off so you can see everything.'],
 body:['Frame rails','Simplified. Only here to show what bolts to the car.']};

export function mount(host){
let renderer;try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:true})}catch(e){return false}
const $=s=>host.querySelector(s),stage=$('.fl3-stage');
renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
stage.prepend(renderer.domElement);
const scene=new THREE.Scene(),pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromScene(new RoomEnvironment(),.04).texture;
const cam=new THREE.PerspectiveCamera(28,1,2,2000),ctl=new OrbitControls(cam,renderer.domElement);
ctl.enableDamping=true;ctl.dampingFactor=.12;ctl.enablePan=false;ctl.minDistance=45;ctl.maxDistance=330;
renderer.domElement.style.touchAction='pan-y';                      // sideways drag turns it, up and down still scrolls the page
renderer.domElement.addEventListener('wheel',e=>{if(!e.ctrlKey)e.stopImmediatePropagation()},{capture:true});
scene.add(new THREE.HemisphereLight(0xffffff,0x3c4e5a,.7));
const key=new THREE.DirectionalLight(0xffffff,2.1);key.position.set(-70,110,40);key.castShadow=true;key.shadow.mapSize.set(2048,2048);
Object.assign(key.shadow.camera,{left:-60,right:60,top:60,bottom:-60,near:10,far:300});key.shadow.bias=-.0004;key.shadow.normalBias=.04;scene.add(key);
const rim=new THREE.DirectionalLight(0xf8a676,.7);rim.position.set(80,30,-70);scene.add(rim);
const ground=new THREE.Mesh(new THREE.PlaneGeometry(400,400),new THREE.ShadowMaterial({opacity:.32}));ground.rotation.x=-Math.PI/2;ground.position.y=-R;ground.receiveShadow=true;scene.add(ground);

const P=o=>new THREE.MeshPhysicalMaterial(o);
const REAL={housing:P({color:0x222528,metalness:.35,roughness:.48,clearcoat:.5,clearcoatRoughness:.35}),cast:P({color:0x34383c,metalness:.45,roughness:.66}),
 cover:P({color:0xb4babf,metalness:.9,roughness:.36}),pink:P({color:0xe87fc0,metalness:.05,roughness:.42,clearcoat:.7,clearcoatRoughness:.25}),
 moly:P({color:0xb1b8bd,metalness:.95,roughness:.3}),chrome:P({color:0xf0f2f4,metalness:1,roughness:.14}),zinc:P({color:0xc9b06a,metalness:.9,roughness:.36}),
 poly:P({color:0xc4281c,metalness:0,roughness:.5}),alum:P({color:0xd3d7db,metalness:1,roughness:.24}),rubber:P({color:0x1b1c1e,metalness:0,roughness:.9}),
 stamped:P({color:0x59626a,metalness:.6,roughness:.5,side:THREE.DoubleSide}),rust:P({color:0x5b4a40,metalness:.5,roughness:.65}),
 spring:P({color:0x2f6fd0,metalness:.25,roughness:.38,clearcoat:.7}),anod:P({color:0xf36615,metalness:.6,roughness:.32}),
 rail:P({color:0x8fa3b0,metalness:.2,roughness:.4,transparent:true,opacity:.3,depthWrite:false})};
const edgeMat=new THREE.LineBasicMaterial({color:0x0b0e10,transparent:true,opacity:.5}),railEdge=new THREE.LineBasicMaterial({color:0xaebecb,transparent:true,opacity:.55});
const meshes=[];
function mk(geo,part,real,o={}){const m=new THREE.Mesh(geo,REAL[real]);m.userData={part,real};const g=real==='rail';m.castShadow=!g;m.receiveShadow=!g;
 if(o.edge!==false){const e=new THREE.LineSegments(new THREE.EdgesGeometry(geo,o.ang||30),g?railEdge:edgeMat);e.raycast=()=>{};m.add(e)}meshes.push(m);return m}
const Y=new THREE.Vector3(0,1,0),V=(x,y,z)=>new THREE.Vector3(x,y,z);
function cyl(r,len,axis='y',seg=32,r2){const g=new THREE.CylinderGeometry(r,r2??r,len,seg);if(axis==='x')g.rotateZ(-Math.PI/2);if(axis==='z')g.rotateX(Math.PI/2);return g}
const hex=(r,len,axis)=>cyl(r,len,axis,6);
function at(m,x,y,z){m.position.set(x,y,z);return m}
function lathe(pts,seg=72){const g=new THREE.LatheGeometry(pts.map(p=>new THREE.Vector2(p[0],p[1])),seg);g.rotateX(Math.PI/2);return g}
function coil(L,R,wire,turns){const pts=[],n=turns*28;for(let i=0;i<=n;i++){const t=i/n,a=t*turns*Math.PI*2;pts.push(V(Math.cos(a)*R,wire+t*(L-2*wire),Math.sin(a)*R))}
 return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts),n*2,wire,10,false)}
const DZ=1.4,PY=-1.3;// center section sits toward the passenger side; pinion sits below the axle line
const sq=(a,w,h,n)=>{const c=Math.cos(a),q=Math.sin(a);return[Math.sign(c)*Math.abs(c)**(2/n)*w/2,Math.sign(q)*Math.abs(q)**(2/n)*h/2]};
// skin through cross-sections [x, width, height, squareness, y center], front and back capped
function loft(secs,seg=72){const pos=[],idx=[],N=seg;
 for(const[x,w,h,n,y=0]of secs)for(let i=0;i<N;i++){const[z,v]=sq(i/N*Math.PI*2,w,h,n);pos.push(x,y+v,z)}
 for(let k=0;k<secs.length-1;k++)for(let i=0;i<N;i++){const a=k*N+i,b=k*N+(i+1)%N,c=a+N,d=b+N;idx.push(a,c,b,b,c,d)}
 for(const[k,f]of[[0,1],[secs.length-1,0]]){const o=pos.length/3,[x,,,,y=0]=secs[k];pos.push(x,y,0);for(let i=0;i<N;i++)pos.push(...pos.slice((k*N+i)*3,(k*N+i)*3+3));for(let i=0;i<N;i++){const a=o+1+i,b=o+1+(i+1)%N;f?idx.push(o,a,b):idx.push(o,b,a)}}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return g}
// flat web, drawn in x-y, t thick
function web(pts,t){const h=new THREE.Shape(pts.map(q=>new THREE.Vector2(...q))),g=new THREE.ExtrudeGeometry(h,{depth:t,bevelEnabled:true,bevelThickness:.06,bevelSize:.06,bevelSegments:2});g.translate(0,0,-t/2);return g}
function axle88(axle){const add=(...m)=>axle.add(...m),H=(g,o)=>mk(g,'housing','cast',o),B=(g,o)=>mk(g,'housing','housing',o),CV=(g,o)=>mk(g,'housing','cover',o);
 // center section: square at the cover, necking down into the pinion snout
 add(at(H(loft([[-4.05,10.9,11,4],[-3.5,10.9,11,4],[-3.42,10,10.1,3.7],[-1.5,9.7,9.9,3.4],[.8,9.1,9.4,3,-.05],[2.4,7.9,8.4,2.7,-.2],[3.7,6.1,6.7,2.4,-.55],[4.8,4.7,5.1,2.2,-.95],[5.9,4,4.1,2,PY],[7.9,3.7,3.7,2,PY],[8.05,4.1,4.1,2,PY],[8.75,4.1,4.1,2,PY]]),{ang:35}),0,0,DZ));
 // ring gear side of the casting is fuller (driver side)
 {const m=H(new THREE.SphereGeometry(4.55,48,32),{edge:false});m.scale.set(1,1,.62);add(at(m,.45,0,DZ-1.9))}
 // stamped cover, bolts, ID tag
 add(at(CV(loft([[-4.28,10.9,11,4],[-4.06,10.9,11,4]]),{ang:35}),0,0,DZ),at(CV(loft([[-5.2,5.6,5.8,2.6],[-5.12,6.9,7.1,2.9],[-4.85,8,8.2,3.3],[-4.28,8.75,8.9,3.7]]),{edge:false}),0,0,DZ));
 {const P=[],M=720;let L=0,q0=null;for(let i=0;i<=M;i++){const q=sq(Math.PI/2-i/M*Math.PI*2,9.95,10.05,4);if(q0)L+=Math.hypot(q[0]-q0[0],q[1]-q0[1]);P.push([L,q]);q0=q}
  for(let b=0;b<10;b++){const q=P.find(e=>e[0]>=L*(b+.5)/10)[1];add(at(mk(cyl(.42,.08,'x',20),'hw','moly',{edge:false}),-4.32,q[1],DZ+q[0]),at(mk(hex(.3,.3,'x'),'hw','moly',{edge:false}),-4.48,q[1],DZ+q[0]));
   if(b===1){const t=mk(new THREE.BoxGeometry(.05,.75,1.5),'hw','alum',{edge:false});add(at(t,-4.38,q[1]-.45,DZ+q[0]-.55))}}}
 // pinion snout: ribs, seal, companion flange with 4 bolts
 for(const[y0,y1]of[[3.6,.45],[-4.3,-2.95]])add(at(H(web([[2.2,y0],[7.7,y1],[7.7,PY],[2.2,PY]],.5)),0,0,DZ));
 for(const d of[-1,1]){const w=H(web([[1.8,0],[7.6,0],[7.6,1.75],[4.6,2.6],[1.8,4.4]],.5));w.rotation.x=d*Math.PI/2;add(at(w,0,PY+.5,DZ))}
 add(at(mk(cyl(1.55,.3,'x',36),'bush','rubber',{edge:false}),8.85,PY,DZ),at(mk(cyl(1.2,.5,'x',32),'hw','chrome',{edge:false}),9.05,PY,DZ),at(mk(cyl(2.05,.42,'x',48),'ds','alum'),9.45,PY,DZ));
 for(let i=0;i<4;i++){const a=i/4*Math.PI*2+Math.PI/4;add(at(mk(hex(.3,.35,'x'),'hw','zinc',{edge:false}),9.1,PY+Math.sin(a)*1.65,DZ+Math.cos(a)*1.65))}
 // fill plug, front face on the passenger side
 add(at(mk(cyl(.62,.5,'z',24),'housing','cast'),2,-1.2,DZ+4.35),at(mk(new THREE.BoxGeometry(.4,.4,.2),'hw','zinc',{edge:false}),2,-1.2,DZ+4.68));
 // tubes pressed into cast bosses, held by plug welds
 for(const d of[-1,1]){const zi=DZ+d*3.6,zo=DZ+d*8.1,ze=d*26.4,boss=new THREE.CylinderGeometry(d>0?1.95:2.75,d>0?2.75:1.95,4.5,40);boss.rotateX(Math.PI/2);
  add(at(H(boss),0,0,(zi+zo)/2),at(H(cyl(2.12,.45,'z',40)),0,0,zo-d*.2),at(B(cyl(1.4,Math.abs(ze-zi),'z',36)),0,0,(ze+zi)/2));
  for(const a of[.2,1,1.8]){const an=a*Math.PI/2+Math.PI*.5;add(at(mk(new THREE.SphereGeometry(.3,14,10),'hw','moly',{edge:false}),Math.cos(an)*1.98,Math.sin(an)*1.98,zo-d*1.1))}
  // webs from the casting down to the bosses
  {const g=web([[3.6,1.2],[3.6,4.5],[4.6,4.2],[7.4,2.1],[7.4,1.2]],.45);g.rotateY(-Math.PI/2*d);add(at(H(g),0,0,DZ));const m=H(web([[3.6,-1.2],[7.4,-1.2],[7.4,-2.1],[4.6,-4.2],[3.6,-4.5]],.45).rotateY(-Math.PI/2*d));add(at(m,0,0,DZ))}
  add(at(B(cyl(1.75,.9,'z',36)),0,0,d*25.9),at(B(cyl(2.7,.45,'z',40)),0,0,d*26.6))}
 // factory upper-arm ears, cast into every Mustang 8.8 and left empty with this kit
 for(const d of[-1,1])add(at(H(cyl(1.25,1.15,'z',32)),D88.x,D88.y,d*D88.z),at(H(new THREE.BoxGeometry(2.3,3.6,1.15)),D88.x,2.1,d*D88.z),at(H(new THREE.BoxGeometry(1.1,2.2,Math.abs(d*D88.z-DZ)-3.6)),D88.x,1.7,(d*D88.z+DZ+d*4)/2))}
const D88={x:-1.25,y:3.875,z:6.625};

const root=new THREE.Group();scene.add(root);
const G={};const grp=(id,dx,dy,dz)=>{const g=new THREE.Group();g.userData.off=V(dx,dy,dz);root.add(g);return G[id]=g};
const box=(x,y,z)=>new THREE.BoxGeometry(x,y,z);
// flat plate drawn in z-y, t thick along x. holes: [z,y,r] round or [z,y0,y1,r] slot
function plateX(pts,t,holes=[]){const s=new THREE.Shape(pts.map(p=>new THREE.Vector2(-p[0],p[1])));
 for(const h of holes){const q=new THREE.Path(),z=-h[0];if(h.length===3)q.absarc(z,h[1],h[2],0,Math.PI*2,true);
  else{const r=h[3];q.absarc(z,h[2],r,0,Math.PI,false);q.absarc(z,h[1],r,Math.PI,Math.PI*2,false);q.closePath()}s.holes.push(q)}
 const g=new THREE.ExtrudeGeometry(s,{depth:t,bevelEnabled:false,curveSegments:20});g.translate(0,0,-t/2);g.rotateY(Math.PI/2);return g}
// plate drawn in x-y, t thick along z
function plateZ(pts,t,holes=[]){const s=new THREE.Shape(pts.map(p=>new THREE.Vector2(...p)));for(const h of holes){const q=new THREE.Path();q.absarc(h[0],h[1],h[2],0,Math.PI*2,true);s.holes.push(q)}
 const g=new THREE.ExtrudeGeometry(s,{depth:t,bevelEnabled:false,curveSegments:20});g.translate(0,0,-t/2);return g}
const mirror=(pts,s)=>s>0?pts:pts.map(p=>[-p[0],p[1]]).reverse();
function between(m,a,b){m.position.copy(a).add(b).multiplyScalar(.5);m.quaternion.setFromUnitVectors(Y,b.clone().sub(a).normalize());return m}
function bolt(g,x,y,z,ax,len,part){g.add(at(mk(cyl(.3,len,ax,16),part,'zinc',{edge:false}),x,y,z));for(const d of[-1,1]){const p=[x,y,z];p[ax==='x'?0:2]+=d*len/2;g.add(at(mk(hex(.56,.42,ax),part,'zinc',{ang:20}),...p))}}

// ----- 8.8 and axle flanges -----
const ax=grp('housing',0,0,0);axle88(ax);
for(const d of[-1,1]){ax.add(at(mk(cyl(3,.45,'z',48),'hub','rust'),0,0,d*29.3),at(mk(cyl(1.35,.9,'z',32),'hub','rust'),0,0,d*29.8),at(mk(cyl(.75,2.9,'z',24),'hub','moly',{edge:false}),0,0,d*27.9));
 for(let i=0;i<5;i++){const a=i/5*Math.PI*2+.3;ax.add(at(mk(cyl(.25,1.9,'z',12),'hub','zinc',{edge:false}),Math.cos(a)*2.25,Math.sin(a)*2.25,d*30.3))}
 // welded lower arm brackets
 for(const o of[-1.5,1.5])ax.add(at(mk(plateZ([[-2.6,-3.4],[-1.6,-4.8],[.7,-4.8],[2,-3],[2.1,.6],[-2.5,.6]],.22,[[LA[0],LA[1],.32]]),'housing','housing'),0,0,d*LA[2]+o));
 ax.add(at(mk(box(.22,3.6,3),'housing','housing'),-2.5,-1.6,d*LA[2]));}

// ----- clamp-on upper arm brackets -----
for(const d of[-1,1]){const g=grp('ubr'+d,-5,13,0);
 for(const o of[-1.65,1.65]){const s=new THREE.Shape();s.absarc(0,0,2.05,0,Math.PI*2,false);const h=new THREE.Path();h.absarc(0,0,1.43,0,Math.PI*2,true);s.holes.push(h);
  const r=new THREE.ExtrudeGeometry(s,{depth:.95,bevelEnabled:true,bevelThickness:.05,bevelSize:.05,bevelSegments:2,curveSegments:40});r.translate(0,0,-.475);g.add(at(mk(r,'ubr','pink',{ang:40}),0,0,d*UZ+o));
  g.add(at(mk(box(4.35,.07,1.08),'ubr','rubber',{edge:false}),0,-.35,d*UZ+o));                                    // split line
  for(const q of[-1.72,1.72])g.add(at(mk(cyl(.2,.9,'y',12),'ubr','zinc',{edge:false}),q,-1.35,d*UZ+o));
  g.add(at(mk(plateZ([[-1.55,1.35],[1.55,1.35],[UA[0]+1.1,UA[1]],[UA[0]+.75,UA[1]+.85],[UA[0],UA[1]+1.15],[UA[0]-.75,UA[1]+.85],[UA[0]-1.1,UA[1]]],.25,[[UA[0],UA[1],.32]]),'ubr','pink'),0,0,d*UZ+o*.82))}
 // rear web with the round window
 g.add(at(mk(plateX([[-1.5,1.7],[1.5,1.7],[1.5,5.1],[-1.5,5.1]],.22,[[0,3.1,.85]]),'ubr','pink'),-1.2,0,d*UZ))}

// ----- upper arms -----
function arm(g,a,b,r,part,mat){const e=[a,b];for(const p of e)g.add(at(mk(cyl(1.02,2.1,'z',36),part,'alum'),p.x,p.y,p.z),at(mk(cyl(.86,2.4,'z',32),part,'poly',{edge:false}),p.x,p.y,p.z));
 const L=a.distanceTo(b);g.add(between(mk(cyl(r,L-1.8,'y',32),part,mat),a,b))}
for(const d of[-1,1]){const g=grp('uca'+d,13,13,0);arm(g,V(...UA,d*UZ),V(...UB,d*UZ),.72,'uca','pink');bolt(g,...UA,d*UZ,'z',3.7,'uca');bolt(g,...UB,d*UZ,'z',3.7,'uca')}

// ----- lower arms: stamped, open at the bottom, with the spring pocket -----
for(const d of[-1,1]){const g=grp('lca'+d,10,-7,0),a=V(LA[0],LA[1],d*LA[2]),b=V(LB[0],LB[1],d*LB[2]);
 for(const p of[a,b])g.add(at(mk(cyl(1.15,2.2,'z',36),'lca','stamped'),p.x,p.y,p.z),at(mk(cyl(.92,2.35,'z',32),'lca','rubber',{edge:false}),p.x,p.y,p.z));
 bolt(g,a.x,a.y,a.z,'z',3.7,'lca');bolt(g,b.x,b.y,b.z,'z',3.7,'lca');
 const N=24,pos=[],idx=[];for(let i=0;i<=N;i++){const t=.045+i/N*.91,x=a.x+(b.x-a.x)*t,z=a.z+(b.z-a.z)*t,pk=Math.exp(-(((t-.34)/.17)**2)),w=1.05+1.5*pk,top=a.y+(b.y-a.y)*t+.75-.9*pk-1.1*Math.sin(Math.PI*t)*.6,h=1.7+.3*pk;
  for(const[zz,yy]of[[-w-.35,top-h],[-w,top-h],[-w,top-.25],[-w+.25,top],[w-.25,top],[w,top-.25],[w,top-h],[w+.35,top-h]])pos.push(x,yy,z+zz)}
 for(let i=0;i<N;i++)for(let k=0;k<7;k++){const p=i*8+k;idx.push(p,p+1,p+8,p+1,p+9,p+8)}
 const s=new THREE.BufferGeometry();s.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));s.setIndex(idx);const sg=s.toNonIndexed();sg.computeVertexNormals();s.computeVertexNormals();g.add(mk(s,'lca','stamped',{edge:false}));
 // spring + perch
 const t=.34,sx=a.x+(b.x-a.x)*t,sz=a.z+(b.z-a.z)*t,sy=-4.75,H=8;const sp=grp('spring'+d,10,3,0);sp.add(at(mk(coil(H,1.45,.24,7.5),'spring','spring',{edge:false}),sx,sy,sz));
 const pe=grp('perch'+d,10,9,0),py=sy+H,ry=railY(sx)-1.6;pe.add(at(mk(cyl(1.95,.35,'y',40),'perch','anod'),sx,py+.18,sz),at(mk(cyl(1.15,1,'y',32),'perch','anod'),sx,py-.4,sz),at(mk(cyl(1.3,Math.max(.4,ry-py-.35),'y',32),'perch','anod'),sx,(ry+py+.35)/2,sz))}

// ----- frame rails (see-through) -----
function railY(x){const q=[[30,-.6],[21,-.6],[9.5,9.75],[-16,9.75]];for(let i=0;i<3;i++){const[a,b]=[q[i],q[i+1]];if(x<=a[0]&&x>=b[0])return a[1]+(a[0]-x)/(a[0]-b[0])*(b[1]-a[1])}return 9.75}
const bd=grp('body',0,17,0);
for(const d of[-1,1]){const s=[[30,-2.2],[21,-2.2],[9,8.15],[-16,8.15],[-16,11.35],[10,11.35],[22,1],[30,1]];bd.add(at(mk(plateZ(s,2.8),'body','rail'),0,0,d*ZR));
 for(const o of[-1.5,1.5]){bd.add(at(mk(plateZ([[15.4,-4.4],[18.2,-4.4],[19.4,-1.8],[15.8,1.9]],.2,[[LB[0],LB[1],.32]]),'body','rail'),0,0,d*LB[2]+o));
  bd.add(at(mk(plateZ([[UB[0]-1.2,UB[1]-1],[UB[0]+1.2,UB[1]-1],[UB[0]+1.7,9.2],[UB[0]-1.7,9.2]],.2,[[...UB,.32]]),'body','rail'),0,0,d*UZ+o))}}
bd.add(at(mk(box(3.2,2.2,2*ZR-2.8),'body','rail'),UB[0],10.3,0));

// ----- panhard: body side (driver) -----
const S0=-4.1,S1=.65;                                                 // slot ends, a little past Steeda's 8-12 in range
{const g=grp('pbody',-9,6,-5),z=-PZ;
 for(const o of[-1.15,1.15])g.add(at(mk(plateX([[z-1.35,-5.2],[z+1.35,-5.2],[z+1.35,8.1],[z-1.35,8.1]],.22,[[z,S0,S1,.34]]),'pbody','pink'),PX+o,0,0));
 g.add(at(mk(box(2.5,13.3,.22),'pbody','pink'),PX,1.45,z-1.45));g.add(at(mk(box(3.4,.3,3.4),'pbody','pink'),PX,8.1,z));
 const a=V(PX-2.05,-4.7,z-1.4),b=V(PX-2.05,8.4,ZR);g.add(between(mk(box(1.5,a.distanceTo(b),1.5),'pbody','pink'),a,b),at(mk(box(3.4,.3,3.4),'pbody','pink'),PX-.6,8.1,ZR),at(mk(box(1.6,1.6,3),'pbody','pink'),PX-1.3,-4.6,z))}
// ----- panhard: axle side (passenger) -----
{const g=grp('paxle',-9,-4,5),z=PZ;
 for(const o of[-1.15,1.15])g.add(at(mk(plateX([[z-1.35,-5.3],[z+1.35,-5.3],[z+1.35,2.1],[z-1.35,2.1]],.22,[[z,S0,S1,.34]]),'paxle','pink'),PX+o,0,0));
 g.add(at(mk(box(2.5,7.4,.22),'paxle','pink'),PX,-1.6,z+1.45),at(mk(box(2.5,.22,2.7),'paxle','pink'),PX,2.1,z));
 // gussets forward to the lower arm bracket
 for(const o of[-1.72,1.72])g.add(at(mk(plateZ([[PX+1,-5.3],[-1.6,-5],[.4,-4.6],[.4,-2.7],[-2.2,-1.6],[PX+1,-.8]],.22,[[LA[0],LA[1],.32],[-3.4,-3.4,.4]]),'paxle','pink'),0,0,LA[2]+o));
 // plate on the cover bolts, and the tube out to the mount
 const cz=DZ;g.add(at(mk(plateX([[cz+2.3,5.2],[cz+3.4,5.5],[cz+4.6,4.8],[cz+5.4,2.6],[cz+7.8,.6],[cz+8.2,-.5],[cz+7.8,-1.7],[cz+5.6,-3.1],[cz+4.6,-4.9],[cz+3.4,-5.5],[cz+2.3,-5.2],[cz+2.5,-4.4],[cz+3.7,-3.6],[cz+4.3,0],[cz+3.7,3.6],[cz+2.5,4.4]],.25),'paxle','pink'),-4.58,0,0));
 for(const[y,q]of[[4.9,3.1],[0,4.95],[-4.9,3.1]])g.add(at(mk(hex(.36,.4,'x'),'paxle','zinc',{ang:20}),-4.85,y,cz+q));
 const a=V(-5.1,-.55,cz+6.3),b=V(PX+1.6,-1.6,z-1.2);g.add(between(mk(box(1.1,a.distanceTo(b),1.1),'paxle','pink'),a,b))}
// ----- panhard bar -----
const bar=grp('ph',-15,0,0),slide=new THREE.Group();bar.add(slide);
slide.add(at(mk(cyl(.62,2*PZ-5,'z',36),'ph','moly'),PX,0,0));
for(const d of[-1,1]){slide.add(at(mk(cyl(.92,.95,'x',32),'ph','chrome'),PX,0,d*PZ),at(mk(new THREE.SphereGeometry(.62,20,14),'ph','alum',{edge:false}),PX,0,d*PZ),at(mk(cyl(.38,2.4,'z',20),'ph','chrome',{edge:false}),PX,0,d*(PZ-1.7)),at(mk(hex(.66,.5,'z'),'ph','zinc',{ang:20}),PX,0,d*(PZ-2.3)));
 slide.add(at(mk(cyl(.3,2.9,'x',16),'ph','zinc',{edge:false}),PX,0,d*PZ));for(const o of[-1.45,1.45])slide.add(at(mk(cyl(.72,.12,'x',24),'ph','chrome',{edge:false}),PX+o*.9,0,d*PZ),at(mk(hex(.56,.42,'x'),'ph','zinc',{ang:20}),PX+o*1.05,0,d*PZ))}

// ----- state, picking, controls -----
let ex=0,exT=0,sel=null,dirty=2,goal=null,raf=0,visible=true;
const hiMat={},hi=k=>{if(!hiMat[k]){const c=REAL[k].clone();c.emissive=new THREE.Color(0xf36615);c.emissiveIntensity=.5;if(k==='rail')c.opacity=.55;hiMat[k]=c}return hiMat[k]};
function pick(p){sel=p;for(const m of meshes)m.material=p&&m.userData.part===p?hi(m.userData.real):REAL[m.userData.real];
 $('.fl3-info').innerHTML=p?'<b>'+INFO[p][0]+'</b> '+INFO[p][1]:'<b>Tap any part</b> to see what it is. Drag sideways to turn it.';
 for(const b of host.querySelectorAll('[data-part]'))b.setAttribute('aria-pressed',b.dataset.part===p);wake()}
function place(){for(const k in G)G[k].position.copy(G[k].userData.off).multiplyScalar(ex);renderer.shadowMap.needsUpdate=true}
const VIEW={iso:[-1,.42,-.72],rear:[-1,.1,0],side:[-.02,.05,-1],top:[-.03,1,0],under:[-1,-.55,-.12]};
const dist=()=>{const a=cam.aspect,v=Math.tan(cam.fov*Math.PI/360),r=exT>.5?45:33;return Math.max(r/(v*a),(ex>.5||exT>.5?27:19)/v)};
let cur='iso';
function view(n,now){cur=n;const dir=V(...VIEW[n]).normalize(),c=V(2,exT?1:0,0),p=c.clone().addScaledVector(dir,dist());ground.visible=n!=='under';
 if(now||matchMedia('(prefers-reduced-motion:reduce)').matches){cam.position.copy(p);ctl.target.copy(c)}else goal={p,c};
 for(const b of host.querySelectorAll('[data-view]'))b.setAttribute('aria-pressed',b.dataset.view===n);wake()}
function frame(){raf=0;let go=false;
 if(Math.abs(exT-ex)>.002){ex+=(exT-ex)*.14;go=true;place()}else if(ex!==exT){ex=exT;place();go=true}
 if(goal){cam.position.lerp(goal.p,.14);ctl.target.lerp(goal.c,.14);if(cam.position.distanceTo(goal.p)<.15)goal=null;go=true}
 if(ctl.update())go=true;if(cam.position.y<-R+1&&ground.visible)ground.visible=false;else if(cam.position.y>-R+2)ground.visible=true;
 renderer.render(scene,cam);if(go||--dirty>0)wake(1)}
function wake(k){if(!k)dirty=2;if(!raf&&visible)raf=requestAnimationFrame(frame)}
function size(){const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;const a=cam.aspect;cam.aspect=w/h;cam.updateProjectionMatrix();renderer.setSize(w,h);if(Math.abs(a-cam.aspect)>.01)view(cur,true);wake()}
new ResizeObserver(size).observe(stage);new IntersectionObserver(e=>{visible=e[0].isIntersecting;if(visible)wake()}).observe(stage);
ctl.addEventListener('start',()=>{goal=null});ctl.addEventListener('change',()=>wake());
const ray=new THREE.Raycaster();let dn=null;
renderer.domElement.addEventListener('pointerdown',e=>{dn=[e.clientX,e.clientY]});
renderer.domElement.addEventListener('pointerup',e=>{if(!dn||Math.hypot(e.clientX-dn[0],e.clientY-dn[1])>7)return;const r=stage.getBoundingClientRect();
 ray.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),cam);const h=ray.intersectObjects(meshes.filter(m=>m.userData.part!=='body'&&m.visible),false)[0];
 pick(h&&h.object.userData.part!==sel?h.object.userData.part:null)});
host.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
 if(d.view)view(d.view);else if(d.part)pick(sel===d.part?null:d.part);
 else if(d.act==='apart'){exT=exT?0:1;b.setAttribute('aria-pressed',!!exT);b.textContent=exT?'Put it back':'Take it apart';view(cur)}
 else if(d.act==='body'){bd.visible=!bd.visible;b.setAttribute('aria-pressed',bd.visible);renderer.shadowMap.needsUpdate=true;wake()}});
const sl=$('.fl3-h');function height(){const v=+sl.value;slide.position.y=v-R;$('.fl3-hv').textContent=v.toFixed(1)+'″';renderer.shadowMap.needsUpdate=true;wake()}
sl.addEventListener('input',height);height();place();pick(null);size();view('iso',true);
host.classList.add('ready');host.__fl={view,pick,cam,renderer,apart(v){exT=ex=v;place();view(cur,true)}};
return true}
