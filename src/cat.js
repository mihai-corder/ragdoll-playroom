import * as T from 'three';
import { V,PI,TAU,headCentre,padPoints,rnd,random,col,mul,blend,lerp,clamp,smooth,pelt,group,Batch,surfaceMaterial } from './geometry.js';
import {joint,chain,axial,skin} from './motionRig.js';
import {target} from './picking.js';
import {rest} from './reactions.js';
import {chestLocks,mantleLocks} from './silk.js';
import { portrait } from './portrait.js';
const vanilla=col(0xf3ede4),cream=col(0xf7f4ef),milk=col(0xfffbf5),toast=col(0xb7a18f),mocha=col(0x806656),umber=col(0x4e3d3b),seal=col(0x382824);

function tail(cat,quality){
 const pivot=group(cat,1.12,.684,-.485);
 // The tail's centre line and the fibre roots share a length parameter.
 // The sway gets stronger towards the curved free end, never moving the root.
 const path=new T.CatmullRomCurve3([
   V(0,0,0),V(.41,-.05,.264),V(.55,-.173,.741),V(.414,-.368,1.18),
   V(.146,-.61,1.451),V(.137,-.942,1.589),V(.435,-1.27,1.651),V(.932,-1.32,1.59),V(1.18,-1.12,1.48)
 ]);
 const frames=path.computeFrenetFrames(150,false);
 const b=new Batch(),I=34,J=126;
 function ring(q,a,fibre){
   const r=(.171+.074*Math.sin(q*PI))*(.02+.98*Math.sqrt(1-clamp((q-.904)/.097)**2));
   const f=q*149,i=f|0;
   const basis=frames.normals[i].clone().lerp(frames.normals[i+1],f-i);
   const n=basis.multiplyScalar(Math.cos(a)).addScaledVector(frames.binormals[i],Math.sin(a)).normalize();
   const p=path.getPointAt(q).addScaledVector(n,r);
   const c=blend(mocha,seal,.364+.575*smooth(.03,.86,q)+.044*Math.sin(q*17+a*.821));
   if(!fibre){b.vertex(p,n,c,0,q);b.uv[b.uv.length-2]=a*4;b.uv[b.uv.length-1]=q*68;return}
   let d=path.getTangentAt(q).addScaledVector(n,rnd(.279,.758)).add(V(rnd(-.17,.17),-.139,rnd(-.185,.185))).normalize();
   b.hair(p,n,d,rnd(.127,.235),rnd(.0021,.0067),mul(c,rnd(.898,1.086)),q)
 }
 for(let j=0;j<=J;j++)for(let i=0;i<=I;i++){
   ring(j/J,i/I*TAU,false);
   if(i&&j){let k=j*(I+1)+i;b.quad(k-I-2,k-I-1,k-1,k)}
 }
 for(let i=0;i<30300*quality;i++)ring(random(),rnd(0,TAU),true);
 const obj=target(b.finish(pivot),'tail',1,.051);
 const joints=chain(pivot,Array.from({length:7},(_,i)=>path.getPointAt(i/6)),
     ['尾根','尾椎 1','尾椎 2','尾椎 3','尾椎 4','尾椎 5','尾尖']);
 const sync=skin(obj,joints,(_x,_y,q)=>q*6);
 return {pivot,obj,sync,pose(t,a,r){
   const swing=a.motion*(1-.83*a.nap);
   const flick=.58*a.play.reach+.35*a.stretch+.167*a.pet+.25*r.reach;
   for(let i=0;i<7;i++){
      const q=i/6,w=r.wave[i],p=t*1.776-i*.685;
      const inner=1-smooth(.14,.765,q);
      const coil=smooth(.39,.891,q);
      joints.bones[i].rotation.set(
        -.062*flick-.031*swing*Math.sin(p-.39)-(.121*inner+.052*coil)*w,
         .034*swing*Math.sin(p*.827)-.041*flick+(.061-.069*coil)*w,
         .064*swing*Math.cos(p)-.036*swing*Math.sin(p*.63)+.076*flick+
           (.108*inner-.295*coil)*w
      )
   }
 }}
}

function paws(cat,belt,side,quality){
 const name=side<0?'左':'右',index=side<0?0:1;
 const shoulder=joint(belt,V(-.043+side*.359,-.132,.098),name+'肩');
 const elbow=joint(shoulder,V(),name+'肘');
 const wrist=joint(elbow,V(),name+'腕');
 const origin=V(),goal=V(),axis=V(),bend=V(),elbowPoint=V(),direction=V();
 const down=V(0,-1,0),inverse=new T.Quaternion();
 const sleeve=(parent,r,detail)=>target(pelt(parent,{
   rad:[r,.32,r*1.07],count:detail*quality,steps:26,
   paint(p,s){return blend(cream,toast,.177*smooth(-.66,.65,s.y))},
   groom(p,s,n){return [V(.18*s.x,-1,.267*s.z).addScaledVector(n,.34),.071,.0051]}
 }),'paw',side,.025);
 const arm=sleeve(shoulder,.203,4380);
 const forearm=sleeve(elbow,.174,3890);
 const foot=target(pelt(wrist,{
   rad:[.217,.158,.352],count:6100*quality,steps:32,
   paint(p,s){return blend(milk,col(0xd2b9a0),.36*smooth(-.28,-.99,s.y))},
   groom(p,s,n){return [V(.25*s.x,-.208,.86).addScaledVector(n,.427),.034,.0052]}
 }),'paw',side,.028);
 foot.name='前爪';const toes=[];
 for(let i=-1.5;i<=1.5;i+=1){
   const toe=target(pelt(wrist,{
     rad:[.081,.094,.138],steps:18,count:670*quality,
     paint(p,s){return blend(milk,col(0xcaac93),.19*smooth(.22,-.79,s.y))},
     groom(p,s,n){return [V(.23*s.x,-.31,1).addScaledVector(n,.29),.024,.0036]}
   }),'paw',side,.019);
   toe.position.set(i*.089,-.029,.211-.017*Math.abs(i));toes.push({toe,i})
 }
 function segment(start,end,bone,coat,next){
   const axis=direction.subVectors(end,start);
   const len=Math.max(.001,axis.length());
   // The two sleeve meshes follow their actual bones, not a screen tween.
   // Set the child's frame in the parent's basis; no Euler-angle singularity.
   bone.parent.getWorldQuaternion(inverse).invert();
   bone.quaternion.setFromUnitVectors(down,axis.normalize()).premultiply(inverse);
   coat.position.set(0,-len*.5,0);
   coat.scale.y=(len*.5+.115)/.32;
   next.position.set(0,-len,0);bone.updateWorldMatrix(true,false)
 }
 return {shoulder,wrist,foot,side,
   pose(t,knead,stretch,play,nap,r){
    const phase=t*5.94+side*PI*.5;
    const up=(.5+.5*Math.sin(phase))*knead;
    const reach=(side===play.side?play.reach:0);
    const tap=r.paw[index],curl=r.toes[index];
    const lift=.136*up+.421*reach+.033*stretch+.36*tap;
    const fwd=.092*up+.305*stretch+.202*reach+.171*r.reach+.18*curl;
    shoulder.position.set(-.043+side*(.359+.068*tap+.024*up+.053*stretch+reach*.117),
      -.132+.181*tap+.111*reach+.048*up-.016*nap,.098+.034*reach+.044*r.reach);
    shoulder.getWorldPosition(origin);
    goal.set(-.478+side*(.419+.042*up+.064*stretch+.146*reach+.084*curl+.026*r.reach),
             (side===1?-.051:-.023)+lift-.005*nap+.017*r.reach,
             .697+fwd+(side===1?.064:-.089));
    cat.localToWorld(goal);
    // Analytic two-link solve. If the thorax rises, a planted paw does not
    // slide through the moss; only kneading, stretching or tapping lifts it.
    axis.subVectors(goal,origin);
    const d=Math.max(axis.length(),.001);axis.normalize();
    bend.set(.129*side,-.11,-1);
    bend.addScaledVector(axis,-bend.dot(axis)).normalize();
    const half=d*.5;
    const reachLimit=Math.max(.469,half+.009);
    const bendLength=Math.sqrt(Math.max(.001,reachLimit*reachLimit-half*half));
    elbowPoint.copy(origin).addScaledVector(axis,half).addScaledVector(bend,bendLength);
    segment(origin,elbowPoint,shoulder,arm,elbow);segment(elbowPoint,goal,elbow,forearm,wrist);
    elbow.getWorldQuaternion(inverse).invert();
    wrist.rotation.set(.167+(side===1?.054:0)-.186*up-.55*reach+.042*nap+.144*stretch-.498*tap+.279*curl,
      .043+.154*side-reach*.28*side-.181*side*curl,-side*.24*tap);
    wrist.quaternion.premultiply(inverse);
    wrist.scale.set(1.019+.06*(knead-up),.912-.117*(knead-up),1.061+.057*up);
    for(const {toe,i} of toes){
      toe.rotation.set(.33*curl,i*(.116+.071*tap),0);
      toe.position.y=-.029-.019*curl;
      toe.position.x=i*(.089+.014*tap)
    }
  }}
}

export function makeCat(scene,quality=1){
 const cat=group(scene);const rig=axial(cat);
 function backShape(p,s){
   // Longer, almost level saddle. Both the pelt and its longer overlay
   // strands use this surface so the coat rises with the spine.
   p.y*=1+.303*s.x*s.x;
   p.y+=.013*s.x+.039*Math.sin(s.x*PI)-.046*(1-s.y*s.y)*Math.sin(2*s.x+1);
   p.z-=.136*s.x;p.z*=1.059+.059*Math.cos(6*s.x+.527)
 }
 function backColour(p,s){
   const saddle=s.y+.146*s.x+.091*Math.sin(4.1*p.x+4.3*p.z)+.035*Math.cos(10*p.x+7*p.z);
   const c=blend(vanilla,toast,.812*smooth(-.15,1.179,saddle));
   return blend(c,mocha,.341*smooth(.524,1,s.x))
 }
 const torso=pelt(cat,{
   rad:[1.396,.672,.785],steps:58,count:54800*quality,
   warp:backShape,paint:backColour,
   groom(p,s,n){
     const wave=Math.sin(14*p.x+4*p.y+2*Math.sin(6*p.z));
     return [V(.701+.147*wave,-.914-.247*s.x,.27*s.z).addScaledVector(n,.405),
       .148+.047*smooth(-.51,.78,s.x)+.012*wave,.00521]
   }
 });torso.position.set(.363,.736,-.237);torso.name='背部';
 const bib=pelt(cat,{
   rad:[.652,.67,.612],steps:52,count:30200*quality,
   warp(p,s){p.x*=1-.088*s.y+.037*Math.cos(s.x*5);p.y+=.046*Math.sin(5*s.x)-.082*s.z},
   paint(p,s){return blend(cream,toast,.172*smooth(.11,.99,s.y)+.113*smooth(.62,1,Math.abs(s.x)))},
   groom(p,s,n){
     const locks=.12*Math.sin(17*s.x+7*s.y+.5*Math.sin(s.z*16))+.105*Math.sin(23*s.x-6*s.y);
     return [V(.547*s.x-.026+locks,-.941,.152).addScaledVector(n,.384),.145+.091*smooth(.02,.91,s.z),.00486]
   }
 });
 bib.position.set(-.376,.854,.22);bib.name='围脖';
 const coat=mantleLocks(torso,quality,backColour,backShape);
 const ruff=chestLocks(bib,quality,cream,toast);
 target(torso,'back',0,.073);target(bib,'back',0,.074);
 const torsoSync=skin(torso,rig.spine,x=>(.785-x)/.547);
 const bibSync=skin(bib,rig.spine,(x,y)=>2.21+1.89*smooth(-.57,.626,y));
 const coatSync=skin(coat,rig.spine,x=>(.785-x)/.547);
 const ruffSync=skin(ruff,rig.spine,(x,y)=>2.21+1.89*smooth(-.57,.626,y));
 const pawsL=paws(cat,rig.shoulder,-1,quality),pawsR=paws(cat,rig.shoulder,1,quality);
 const face=portrait(rig.skull,quality);
 const t=tail(cat,quality);
 // Hind feet fold under either flank. Their fur follows the curve of the
 // haunch rather than the forward comb of the chest.
 const rear=[];
 for(let side of [-1,1]){
   const hip=pelt(cat,{
     rad:[.507,.508,.407],steps:30,count:5460*quality,
     paint(p,s){
       const tan=smooth(-.57,.85,s.y+.29*s.x);
       return blend(blend(vanilla,toast,.095+.633*tan),mocha,.23*smooth(.14,.97,s.x))
     },
     groom(p,s,n){return [V(.39-.51*s.y,-.83,.18*s.z).addScaledVector(n,.472),.096,.009]}
   });
   hip.position.set(1.034,.507,-.286+side*.379);
   const heel=pelt(cat,{
     rad:[.359,.148,.204],steps:22,count:2470*quality,
     paint(p,s){return blend(milk,toast,.153+.143*smooth(-.43,.93,s.x))},
     groom(p,s,n){return [V(-.76,-.328,.18*s.z).addScaledVector(n,.582),.051,.006]}
   });
   heel.position.set(.675,.131,-.226+side*.49);
   heel.rotation.y=-side*.107;
   target(hip,'back',side,.049);target(heel,'back',side,.022);rear.push({hip,heel})
 }
 const noContact=rest();
 const layers={head:face.g,pawL:pawsL.shoulder,pawR:pawsR.shoulder,tail:t.obj};
 function pose(now,a){
   const {nap,pet,knead,stretch,play,open,tx,ty,flick,stim,motion}=a;
   const r=a.response||noContact;
   rig.pose(r,a,now);
   const breath=Math.sin(2.44*now+.09)+.2*Math.sin(4.88*now);
   const press=Math.sin(5.94*now)*knead;
   const swat=play.reach;
   const drift=Math.sin(.973*now+.61);
   const listen=motion*(1-nap)*(1-stretch)*(1-stim)*(1-pet)*(1-knead)*
     smooth(.55,.966,Math.sin(.773*now-.54));
   torso.scale.set(1-.03*nap+.067*stretch,1+.016*breath-.046*nap+.114*stretch+.097*r.arch,1+.017*breath);
   torso.position.y=.615+.01*breath-.021*nap+.087*stretch+.058*r.arch;
   torso.position.x=.357+.081*stretch;
   bib.scale.set(1+.006*breath+.035*nap,1+.014*breath-.177*nap-.15*stretch+.062*r.lift,1+.028*breath);
   bib.position.set(-.451+.028*press+.056*r.lean,.743+.012*breath-.106*nap-.087*stretch+.053*r.lift,.247+.07*stretch+.042*r.rub);
   const faceDir=.165+.161*tx+.101*r.gaze+.352*r.lookBack;
   face.g.position.set(.035*press+.024*tx+.054*nap+.037*r.lean,
     .019*breath+.013*drift-.363*nap-.081*pet-.189*stretch-.039*knead+.067*swat+.021*r.lift+.016*listen,
     .087*nap+.088*stretch+.023*pet+.046*r.brush);
   face.g.scale.set(.853,.856,.879);
   face.g.rotation.order='YXZ';
   face.g.rotation.set(-.041-.129*ty+.023*nap+.05*stretch-.143*pet+.021*drift+.03*press-.123*r.up-.053*r.rub,faceDir-.112*nap+.063*pet,-.051+.022*drift+.075*listen-.063*tx+.137*pet+.13*nap+.041*press+stim*.034*Math.sin(2.9*now)-.131*r.tilt-.024*r.lean+.061*r.lookBack);
   face.update(now,open,clamp(tx+.69*r.gaze,-1,1),clamp(ty+.67*r.up,-1,1),
     Math.max(stim,.73*r.alert),flick,pet,nap,r);
   for(let paw of [pawsL,pawsR])paw.pose(now,knead,stretch,play,nap,r);
   t.pose(now,a,r);
   for(const {hip,heel} of rear){
     hip.scale.y=1+.012*breath+.092*stretch;
     hip.position.y=.497+.055*stretch;
     heel.position.x=.675+.055*stretch
   }
   t.pivot.position.y=.684+.041*stretch-.053*nap+.035*r.arch;
   cat.updateMatrixWorld(true);
   headCentre.value.setFromMatrixPosition(face.g.matrixWorld);
   padPoints.value[0].setFromMatrixPosition(pawsL.wrist.matrixWorld);
   padPoints.value[1].setFromMatrixPosition(pawsR.wrist.matrixWorld);
   torsoSync();bibSync();coatSync();ruffSync();t.sync();
 }
 return {cat,layers,face,pose}
}
