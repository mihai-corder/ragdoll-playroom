import * as T from 'three';
import {joint} from './motionRig.js';
import {locks} from './silk.js';
import {target} from './picking.js';
import {V,TAU,PI,rnd,random,col,blend,mul,clamp,smooth,lerp,group,ball,curve,place,Batch,pelt} from './geometry.js';

// The entire head, orbital rims, muzzle, nose and whisker follicles refer
// to the same skin. Measurements are in the model's own head coordinates.
const cream=col(0xfaf7ee),milk=col(0xfffcf4),biscuit=col(0xe5d6c6);
const seal=col(0x46322a),umber=col(0x2a1e1b),mist=col(0x92725f);
const sq=x=>x*x;
const bump=(x,y)=>Math.exp(-x*x-y*y);
const S=[.784,.682,.682];
const E=.297,Y=.043,EW=.134,EH=.086;
function widthAt(y){
 return S[0]*(1+.023*y-.259*smooth(.064,-.63,y)+.039*bump(0,(y-.102)/.213))
}
function height(k){return S[1]*k*(k<0?1:1-.129*k*k)}
function latitude(y){
 let v=y/S[1];
 if(v<=0)return v;
 let x=v;
 for(let i=0;i<3;i++)x-=(x*(1-.129*x*x)-v)/(1-.387*x*x);
 return x
}
function skinX(y){return widthAt(y)*Math.sqrt(Math.max(.0001,1-sq(latitude(y))))}
function upper(x,y){
 const w=widthAt(y),ax=Math.abs(x);
 const t=Math.sqrt(Math.max(0,1-sq(x/w)-sq(latitude(y))));
 const plane=.024*bump(x/.509,(y-.238)/.213);
 const brow=.045*bump((ax-.292)/.192,(y-.218-.15*(ax-.26))/.11);
 const socket=-.056*bump((ax-E)/.190,(y-Y)/.116);
 const cheek=.073*bump((ax-.438)/.182,(y+.081)/.158);
 const bridge=.076*bump(x/.135,(y+.045)/.228)+.062*bump(x/.119,(y+.164)/.138);
 const pad=.168*bump((ax-.114)/.166,(y+.249)/.136);
 const chin=.258*bump(x/.202,(y+.458)/.14);
 const upperLip=.026*bump(x/.225,(y+.308)/.089);
 const crease=-.013*bump((ax-.095)/.097,(y+.344)/.024);
 const philtrum=-.005*bump(x/.015,(y+.267)/.061);
 return S[2]*t+plane+brow+socket+cheek+bridge+pad+chin+upperLip+crease+philtrum
}
function faceNormal(p,s){
 if(s.z<=.217)return V(s.x/S[0],(s.y-.086)/S[1],s.z/S[2]).normalize();
 const {x,y}=p,h=.002;
 return V(upper(x-h,y)-upper(x+h,y),upper(x,y-h)-upper(x,y+h),2*h).normalize()
}
function eyeDist(x,y){
 const u=(Math.abs(x)-E)/EW, v=(y-Y-.019*u)/EH;
 return Math.hypot(u,v*(1+.155*Math.abs(u)))
}
function headColour(p,s){
 const {x,y,z}=p,ax=Math.abs(x),dist=eyeDist(x,y);
 const fleck=.008*Math.sin(28*y+3*x)+.004*Math.sin(61*y-18*x)+.007*Math.cos(39*x+21*y);
 const warm=.063*Math.cos(7*y+8*x)+.036*Math.cos(21*y+19*x);
 // Soft, asymmetric inverted white V; it passes between the blue eyes
 // rather than bleaching their dark points. In profile the dark mask
 // turns the corner below the temple before fading into the neck ruff.
 const split=ax+.015*Math.sin(y*11)-.022;
 const blaze=.019+.417*(.291-y)+.233*sq(.258-y)+fleck+.014*(x<0?1:-1);
 const Vshape=smooth(blaze-.041,blaze+.038,split);
 const white=(1-Vshape)*smooth(.947,1.369,dist)*smooth(.155,.441,z)*smooth(.417,.317,y);
 const near=bump((ax-E)/.344,(y-.054)/.316);
 const cap=smooth(-.059,.221,s.y+.147*s.x*fleck)*smooth(.223,.335,y);
 const point=Math.max(smooth(.43,.76,ax)*smooth(-.27,.46,y),cap);
 const mask=clamp(.192+.826*near+.452*point+.09*Math.cos(9*x+4*y));
 let m=blend(mist,seal,clamp(.066+.904*mask+warm));
 m=blend(m,umber,clamp(.397*bump((ax-E)/.198,(y-Y)/.165)+.476*smooth(1.81,.953,dist)));
 m=blend(m,col(0x181516),.77*smooth(1.49,.997,dist));
 const temple=smooth(.42,.802,ax)*smooth(-.197,.111,y);
 m=blend(m,biscuit,.216*temple+.112*smooth(.38,.57,y));
 const browLift=bump((ax-.202)/.188,(y-.204)/.096);
 m=blend(m,mist,.167*browLift);
 const side=smooth(-.39,.226,s.z);
 let c=blend(blend(mist,biscuit,.365+.121*s.y),m,side);
 const fang=.052*bump((ax-.403)/.166,(y+.19)/.21);
 const limit=-.142+.124*smooth(.405,.83,ax);
 const ruff=smooth(limit+.094,limit-.117,y+fang+fleck+.017*Math.sin(18*x-7*y));
 const pale=Math.max(white,ruff, .27*smooth(-.04,-.29,y)*smooth(.4,.72,ax));
 c=blend(c,seal,.161*bump((ax-.403)/.184,(y+.164)/.194));
 c=blend(c,cream,pale);
 c=blend(c,milk,.628*bump(ax/.289,(y+.273)/.288)*smooth(.132,.572,s.z));
 c=blend(c,col(0xe7c8b9),.269*bump(x/.111,(y+.15)/.079));
 c=blend(c,col(0x977a70),.416*bump((ax-.088)/.107,(y+.336+.031*ax)/.023)*smooth(.47,.708,s.z));
 c=blend(c,col(0xc1aa97),.25*bump((ax-.227)/.123,(y+.249)/.098)*smooth(.42,.677,s.z));
 return c
}
function createEye(parent,side){
 const geo=new T.BufferGeometry(),idx=[],pts=[],uv=[];
 const W=54,H=32;
 for(let j=0;j<=H;j++)for(let i=0;i<=W;i++){
   const u=i*2/W-1,v=j*2/H-1;
   pts.push(u,v,0);uv.push(u,v);
   if(i&&j){let k=j*(W+1)+i;idx.push(k-W-2,k-W-1,k-1,k-1,k-W-1,k)}
 }
 geo.setIndex(idx);geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 const uniforms={uLook:{value:new T.Vector2()},uBlink:{value:1},uEnergy:{value:0},uSide:{value:side},uClock:{value:0}};
 // The eyelid, cornea and tear duct are all tied to the facial surface.
 // A small reflected break in the canopy replaces the two cartoon catchlights.
 const mat=new T.ShaderMaterial({
   uniforms,side:T.DoubleSide,
   vertexShader:`
    varying vec2 vCoord;
    varying vec2 vDomain;
    varying vec3 vReflect;
    uniform float uBlink;
    uniform float uSide;
    void main(){
      float u=uv.x;
      float edge=max(0.,1.-u*u);
      float lid=pow(edge,uv.y>0.?.784:.572);
      float y=mix(.091*lid,(uv.y+.062*(1.-abs(uv.y)))*lid,uBlink)+u*uSide*.213;
      vDomain=uv;vCoord=vec2(u,y);
      vec3 normal=normalize(vec3(u*.643+uSide*.157,y*.626,.949-.117*u*u));
      vec3 N=normalize(mat3(modelMatrix)*normal);
      vec3 incoming=normalize((modelMatrix*vec4(position,1.)).xyz-cameraPosition);
      vReflect=reflect(incoming,N);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
   fragmentShader:`
    varying vec2 vCoord;varying vec2 vDomain;varying vec3 vReflect;
    uniform vec2 uLook;uniform float uBlink;uniform float uEnergy;uniform float uSide;uniform float uClock;
    float hash(float x){return fract(sin(x*57.13)*15815.263);}
    float band(float x){return mix(hash(floor(x)),hash(floor(x)+1.),smoothstep(.0,1.,fract(x)));}
    void main(){
      vec2 uv=vCoord;
      vec2 q=vec2((uv.x-.151*uLook.x+.049*uSide+.012)*1.324,
                  (uv.y-.092*uLook.y+.011)*.944);
      float r=length(q),a=atan(q.y,q.x);
      float spokes=band(a*42.6+.89*r)+.47*band(a*95.6-1.73*r)+.31*band(a*173.6+1.04*r)-.888;
      float cloud=.53*band(a*6.37+r*1.9)+.47*band(a*13.97-r*.63);
      float curl=.045*sin(14.*a-r*3.)+.013*sin(31.*a+r*7.);
      float ring=smoothstep(.592,.83,r+curl);
      vec3 c=mix(vec3(.077,.16,.286),vec3(.202,.373,.532),ring);
      c+=vec3(.087,.151,.155)*(spokes*.913+cloud*.72);
      c+=vec3(.06,.082,.083)*(1.-smoothstep(.032,.157,abs(r-.734+curl)));
      c+=vec3(.096,.117,.083)*smoothstep(.04,.73,-q.y);
      c=mix(c,vec3(.046,.082,.136),smoothstep(.748,1.015,r+.037*spokes));
      c=mix(c,vec3(.101,.075,.071),smoothstep(1.032,1.174,r));
      float pupil=.581+.024*sin(.884*uClock)+.013*sin(1.781*uClock+.64)+.092*uEnergy;
      float lens=length(q*vec2(1.094-.069*uEnergy,.813));
      float dark=1.-smoothstep(pupil-.013,pupil+.031+.011*spokes,lens);
      c=mix(c,vec3(.023,.027,.043)+vec3(.031,.045,.061)*smoothstep(-.29,.706,q.y),dark);
      float upper=smoothstep(.082,.98,uv.y);
      float rim=1.-max(abs(vDomain.y),abs(vDomain.x));
      float lash=smoothstep(.027,.144,rim-.175*(1.-uBlink));
      c*=1.-.713*upper;
      c=mix(vec3(.095,.072,.078),c,lash);
      // Convex cornea: a cool patch of sky through softly broken oak leaves.
      // Its orientation follows the real camera reflection, not the pupil.
      vec3 d=normalize(vReflect);
      float horizon=.223+.231*band(d.x*6.36)+.051*sin(37.*d.x+2.6*d.z);
      float canopy=smoothstep(horizon-.186,horizon+.101,d.y);
      float leaves=.27+.55*band(d.x*14.+d.z*5.)+.18*band(d.z*36.-d.x*9.);
      float shade=1.-smoothstep(.371,.92,vDomain.y);
      c+=vec3(.195,.253,.324)*shade*canopy*leaves*(1.-.51*upper);
      float reflection=distance(d,normalize(vec3(-.149,.384,.912))*1.);
      float glint=1.-smoothstep(.051,.137,reflection);
      glint*=.34+.596*smoothstep(-.014,.019,abs(d.x+.123)+.014*sin(d.y*19.));
      c+=vec3(.783,.844,.879)*glint*shade;
      c+=vec3(.351,.476,.528)*(1.-smoothstep(.029,.059,distance(d,normalize(vec3(.087,.277,.95)))))*shade;
      float moisture=1.-smoothstep(.017,.082,abs(vDomain.y+.887));
      c+=vec3(.127,.16,.182)*moisture*(1.-smoothstep(.415,.784,abs(uv.x)));
      c=mix(c,vec3(.299,.164,.157),.694*smoothstep(.798,.993,-vDomain.x*uSide));
      c*=.69+.31*lash;
      gl_FragColor=vec4(mix(vec3(.091,.071,.065),c,smoothstep(.034,.326,uBlink)),1.);
    }`
 });
 const obj=place(parent,geo,mat);obj.frustumCulled=false;let prior=-1;
 obj.name='cornea';
 // Two narrow bands on the same moving rim form a dark lash line and
 // the pink-grey wet lower margin. Both meet the actual lid at full blink.
 const liners=[-1,1].map(sign=>{
   const raw=new T.BufferGeometry();
   const tris=[];
   for(let u=0;u<W;u++){const k=2*u;tris.push(k,k+1,k+2,k+1,k+3,k+2)}
   raw.setIndex(tris);
   raw.setAttribute('position',new T.Float32BufferAttribute(new Float32Array((W+1)*6),3));
   const tone=sign>0?0x261c1d:0x6b5850;
   const m=place(parent,raw,new T.MeshBasicMaterial({color:tone,side:T.DoubleSide}));
   m.frustumCulled=false;
   return {sign,pos:raw.attributes.position}
 });
 return function update(open,tx,ty,energy,t){
   uniforms.uLook.value.set(tx,ty);uniforms.uEnergy.value=energy;uniforms.uBlink.value=open;
   uniforms.uClock.value=t;if(Math.abs(prior-open)<.0005)return;prior=open;
   const pos=geo.attributes.position;
   for(let i=0;i<pos.count;i++){
     const u=uv[2*i],v=uv[2*i+1],lid=Math.pow(Math.max(0,1-u*u),v>0?.784:.572);
     const x=E*side+u*EW;
     const y=Y+side*u*.0184+EH*lid*(.091*(1-open)+(v+.062*(1-Math.abs(v)))*(.059+.915*open));
     const z=upper(x,y)+.007+.033*lid*(1-v*v)*open;
     pos.setXYZ(i,x,y,z)
   }
   pos.needsUpdate=true;
   for(let rim of liners){
     for(let i=0;i<=W;i++){
       const j=(rim.sign>0?H*(W+1):0)+i;
       const x=pos.getX(j),y=pos.getY(j),z=pos.getZ(j);
       const width=(rim.sign>0?.0098:.0056)*Math.pow(Math.sin(i*PI/W),.67)*(.35+.65*open);
       rim.pos.setXYZ(2*i,x,y,z+.002);
       rim.pos.setXYZ(2*i+1,x,y+rim.sign*width,upper(x,y+rim.sign*width)+.011)
     }
     rim.pos.needsUpdate=true
   }
 }
}

function createEar(head,side,quality){
 const pivot=joint(head,V(side*.506,.36,.002),side===1?'右耳':'左耳');
 const b=new Batch(),I=48,J=44;
 const ear=(u,v,front,hair)=>{
   const arch=Math.max(0,1-u*u);
   const w=.274*(1-v**1.81)**.519+.004;
   const p=V(side*(.212*v+w*u),.638*v-.093+.036*arch-.041*u+.035*u*v,front?(.127-.105*v+.046*(1-arch)-.114*arch*Math.sin(v*PI)):(-.153+.155*v-.078*arch*(1-v)));
   p.z+=.07*u*(1-v);
   const n=V(side*(u*.78-.07),v*.48,front?1:-1).normalize();
   if(!front)p.z+=.19*Math.pow(Math.abs(u),4)*(1-v);
   const inEar=Math.max(Math.abs(u),Math.abs((v-.418)/.432));
   const dark=blend(umber,seal,.808*smooth(.95,.14,v));
   let c=front?blend(blend(col(0x6e544b),col(0xb6857c),.86*v+.10),dark,smooth(.62,.936,inEar)):dark;
   if(front)c=blend(c,biscuit,.38*smooth(.35,.06,v));
   if(!hair){b.vertex(p,n,c);b.uv[b.uv.length-2]=u*11;b.uv[b.uv.length-1]=v*23;return}
   const soft=front&&inEar<.891&&v<.769&&v>.058;
   if(soft&&random()<.817)return;
   const edge=soft?.098*smooth(.07,.758,Math.abs(u))+.021:.037;
   const dir=V(side*(soft?-.91*u+rnd(-.192,.138):.092+.161*u),soft?.671+rnd(-.26,.388):1,front?.39:-.15).addScaledVector(n,.19).normalize();
   if(soft&&Math.abs(u)>.211)c=blend(c,cream,rnd(.153,.671));
   b.hair(p,n,dir,edge*rnd(.47,1.5),rnd(.0015,.0051),mul(c,rnd(.9,1.08)))
 };
 const slab=(I+1)*(J+1);
 for(let layer=0;layer<2;layer++)for(let j=0;j<=J;j++)for(let i=0;i<=I;i++){
   ear(2*i/I-1,j/J,layer===0,false);
   const k=layer*slab+j*(I+1)+i;
   if(i&&j)b.quad(k-I-2,k-I-1,k-1,k);
   if(layer&&j&&(!i||i===I))b.quad(k,k-slab,k-I-1,k-slab-I-1);
   if(layer&&i&&j===J)b.quad(k,k-1,k-slab,k-1-slab);
 }
 for(let i=0;i<6600*quality;i++)ear(rnd(),rnd(0,.995),random()<.72,true);
 target(b.finish(pivot),'ear',side,.022);
 // Fine, uneven curls emerge from the margins of the pinna. The
 // uppermost tip remains dark and rounded rather than a white spike.
 locks(pivot,1050*quality,()=>{
   const edge=random()<.55?1:-1,v=.072+.581*Math.pow(random(),1.39);
   const u=edge*rnd(.493,.824),arch=1-u*u,w=.274*(1-v**1.81)**.519+.004;
   const root=V(side*(.212*v+w*u),.638*v-.093+.036*arch-.041*u+.035*u*v,
     .127-.105*v+.046*(1-arch)-.114*arch*Math.sin(v*PI)+.07*u*(1-v));
   const length=rnd(.051,.151)*(.93+.243*Math.cos(v*38+edge*.697))*(1.02-.57*v);
   const x=-edge*side*length,y=length*(.794-.487*v)+rnd(-.039,.041);
   const creamMix=rnd(.239,.731)*smooth(.739,.225,v);
   return {root,normal:V(0,.23,1),comb:V(.52*x,.012,.045),fall:V(x,y,.027+rnd(-.027,.031)),
    bend:V(-.23*x,-.014,.021+rnd(-.007,.024)),colour:blend(mist,cream,creamMix),
    endColour:blend(mist,cream,.635),width:rnd(.00084,.00296)}
 });
 return pivot
}

function muzzle(head){
 // The leather is a rounded, conformal surface, not an extruded symbol.
 // Each alar cleft is recessed into its own wing. The colour pass reads
 // those same local coordinates for the taper, rim and fine pores.
 const pos=[],uv=[],idx=[],W=82,H=38;
 const sample=(u,v)=>{
   const e=Math.abs(u),x=u*.081;
   const bottom=-.234+.057*e**1.24;
   const top=-.143+.007*Math.sin(PI*e)-.034*e**4;
   const y=lerp(bottom,top,v);
   const b=(y+.178)/.048;
   const w=(e-.643)/.185;
   const canal=b-.039-.19*w+.16*w*w;
   const pad=.047*Math.sqrt(Math.max(0,1-u*u))*Math.sin(Math.PI*v)**.484;
   const wing=.021*bump((e-.72)/.24,(b-.037)/.45);
   const furrow=-.0045*bump(u/.076,(b+.75)/1.15);
   const groove=-.018*bump(w,canal/.169);
   return [x,y,upper(x,y)+.009+pad+wing+furrow+groove,u,b]
 };
 for(let j=0;j<=H;j++)for(let i=0;i<=W;i++){
   const [x,y,z,u,b]=sample(2*i/W-1,j/H);pos.push(x,y,z);uv.push(u,b);
   if(i&&j){const k=j*(W+1)+i;idx.push(k-W-2,k-W-1,k-1,k-1,k-W-1,k)}
 }
 const geo=new T.BufferGeometry();geo.setIndex(idx);
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3));
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
 const mat=new T.ShaderMaterial({side:T.DoubleSide,
   vertexShader:`
    varying vec2 vSkin;varying vec3 vNose;
    void main(){vSkin=uv;vNose=mat3(modelMatrix)*normal;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
   `,
   fragmentShader:`
    varying vec2 vSkin;varying vec3 vNose;
    void main(){
      vec2 pt=vSkin;float e=abs(pt.x);
      float w=(e-.643)/.185;
      float depth=pt.y-.039-.19*w+.16*w*w;
      float slot=length(vec2(w,depth/.151));
      float rim=1.-smoothstep(.0,.493,abs(slot-1.176));
      vec2 q=pt*vec2(37.,19.);
      q.x+=.5*mod(floor(q.y),2.);
      float pores=smoothstep(.161,.461,length(fract(q)-.5));
      float salt=fract(51.93*fract(dot(floor(q),vec2(.05631,.01273))));
      vec3 N=normalize(vNose);
      vec3 K=normalize(vec3(-.49,.79,.58));
      float light=.282+.718*max(0.,dot(N,K));
      vec3 c=mix(vec3(.632,.315,.263),vec3(.921,.636,.61),.248+.629*light);
      c*=.912+.047*pores+.053*salt;
      c*=.863+.137*smoothstep(-.974,.023,pt.y);
      c*=1.-.143*exp(-pt.x*pt.x*146.)*(1.-smoothstep(-.59,.49,pt.y));
      c+=vec3(.186,.116,.094)*rim*smoothstep(.0,.41,depth);
      c+=vec3(.127,.106,.091)*pow(max(0.,dot(N,normalize(vec3(-.235,.387,1.)))),17.);
      c=mix(c,vec3(.216,.104,.092),.91*(1.-smoothstep(.51,1.216,slot)));
      c*=1.-.106*smoothstep(.812,.994,e);
      gl_FragColor=vec4(c,1.);
    }
   `
 });
 const leather=place(head,geo,mat);leather.name='鼻垫';
 // Darkest near the lip, lighter where the groove merges into short fur.
 function lip(points,r,c,opacity){
   return curve(head,points.map(([x,y])=>[x,y,upper(x,y)+.005]),r,c,opacity)
 }
 lip([[0,-.228],[0,-.25],[0,-.282],[0,-.316],[0,-.324]],.00241,0x795c54,.622);
 for(let s of [-1,1]){
   const seam=[[0,-.324],[.016,-.332],[.033,-.335],[.058,-.337],[.092,-.339],[.124,-.341],[.143,-.34]];
   lip(seam.map(([x,y])=>[s*x,y]),.0031,0x695047,.529);
   lip([[.024*s,-.348],[.068*s,-.354],[.107*s,-.351]],.0021,0xb9827b,.254);
   for(let i=0;i<13;i++){
     const x=s*(.112+i%4*.034+(i/4|0)*.008+.005*Math.sin(i*4.1));
     const y=-.211-(i/4|0)*.026+.009*(i%4)+.003*Math.cos(i*1.442);
     const z=upper(x,y);
     const size=.004+.0015*Math.cos(i*2.91);
     ball(head,new T.MeshBasicMaterial({color:0x96705c,transparent:true,opacity:.241}),
           [x,y,z+.013],[size*1.28,size*.852,size])
   }
 }
}

function cheekRuff(head,quality){
  // Long secondary guard hairs drape across the jaw/neck seam. Their
  // roots follow the facial surface and the ends form irregular soft locks.
  const fibres=new Batch();
  for(let i=0;i<18900*quality;i++){
    const side=random()<.5?-1:1;
    const y=rnd(-.551,-.149),maxX=skinX(y);
    const x=side*maxX*rnd(.003,.997),z=upper(x,y);
    if(z<.111||Math.abs(x)<.096+rnd(.057,.151)||(Math.abs(x)<.294&&y>-.359+rnd(-.054,.051)))continue;
    const root=V(x,y,z);
    const edge=smooth(.22,.604,Math.abs(x));
    const density=smooth(-.118,-.356,y);
    const brush=.679*Math.sin(x*19.23+6*y)+.321*Math.sin(35.49*x+14*y);
    const n=V(x*1.3,-.274,z+.147).normalize();
    const d=V(x*.484+.124*brush,-.671-.158*brush,.065-.153*edge+.08*Math.sin(17*x)).add(V(rnd(-.106,.106),rnd(-.128,.128),rnd(-.115,.091))).normalize();
    const span=(.062+.103*density+.117*edge)*smooth(.076,.394,Math.abs(x));
    const l=span*(1+.301*brush+.141*Math.sin(x*19.))*rnd(.57,1.346);
    const c=blend(headColour(root,V(x/S[0],y/S[1],z/S[2])),milk,.291*density);
    fibres.hair(root,n,d,l,rnd(.00121,.00379),mul(c,rnd(.935,1.038)))
  }
  fibres.finish(head);
  // Soft chin down is short at the lip and longer behind the jaw.
  // Hide the geometric edge without draping a beard from the mouth.
  locks(head,3150*quality,()=>{
    const y=rnd(-.612,-.438),x=skinX(y)*rnd(-.94,.94);
    const z=upper(x,y);
    const a=Math.abs(x);
    const f=.6*Math.sin(x*29+y*12)+.4*Math.sin(x*51-y*17);
    const root=V(x,y,z),n=V(1.7*x,-.396,z+.074).normalize();
    const len=rnd(.105,.223)*(.91+.116*f)*smooth(-.394,-.512,y)*(.77+.36*smooth(.021,.372,a));
    return {root,normal:n,comb:V(x*.069+.009*f,-.052,.032),
        fall:V(x*.144+.015*f,-len,-.069+.034*f),
        bend:V(.039*x-.016*f,.046,.071),colour:cream,width:rnd(.00114,.00296)}
  });
  // Let the nape flow over the collar. The mixed lengths soften the neck
  // in profile without hiding the jaw or drawing a painted line at the ear.
  locks(head,5200*quality,()=>{
    const a=rnd(1.31,4.95),h=rnd(-.728,.191),r=Math.sqrt(1-h*h);
    const u=r*Math.sin(a),v=r*Math.cos(a),y=height(h),x=u*widthAt(y);
    const root=V(x,y,S[2]*v);
    const n=V(u,h*.798,v).normalize();
    const curl=.57*Math.sin(14*a+4*h)+.43*Math.sin(28*a+5*h);
    const length=rnd(.098,.261)*(.969+.21*curl);
    const colour=headColour(root,V(u,h,v));
    return {root,normal:n,comb:V(.042*u,-.046,.054*v),
      fall:V(x*.082+.043*curl,-length,.044*v-.044),
      bend:V(.017*u+.029*curl,.059,.007*v),
      colour,endColour:blend(colour,milk,.661),width:rnd(.00169,.00327)}
  });
  locks(head,9900*quality,()=>{
    const y=rnd(-.455,.044),a=rnd(-1.495,1.495);
    const x=skinX(y)*Math.sin(a),ax=Math.abs(x);
    if(ax<.27||(ax<.36&&y>-.32))return;
    if(ax<.45&&y>-.117)return;
    const z=upper(x,y);
    const edge=smooth(.231,.612,ax),sign=x<0?-1:1;
    const tuft=.68*Math.sin(31*x+6*y+.491*Math.sin(5*x))+.32*Math.sin(15*x+16*y);
    const curl=.579*Math.cos(27*x+8.21*y)+.421*Math.cos(45*x+6*y);
    const L=rnd(.109,.256)*(.806+.194*curl+.128*edge)*smooth(.151,.493,ax);
    const normal=V(1.21*x,-.131,.14+z).normalize();
    const root=V(x,y,z);
    const comb=V(.054*sign*edge+.023*tuft,-.022,.025).addScaledVector(normal,.029);
    const fall=V(sign*edge*(.026+L*.507)+.038*tuft,-L,.029-.189*edge+.039*curl);
    const bend=V(.028*sign*edge+.053*tuft,.065,.058);
    const c=headColour(root,V(x/S[0],y/S[1],z/S[2]));
    const colour=blend(c,milk,.035+.202*smooth(-.058,-.299,y));
    return {root,comb,fall,bend,normal,colour,endColour:blend(colour,milk,.582),width:rnd(.00094,.00286)}
  })
}
function whiskers(head,side){
 const root=V(side*.143,-.24,upper(.143,-.24)+.014);
 const base=group(head,root.x,root.y,root.z),batch=new Batch();
 function strand(points,r,colour){
   const arc=new T.CubicBezierCurve3(...points.map(p=>V(...p).sub(root)));
   let k;
   for(let j=0;j<=27;j++){
     const t=j/27,p=arc.getPoint(t),n=V(0,1,.1),s=r*(1-.988*t**1.83);
     const ix=batch.vertex(p.clone().add(V(0,-s,0)),n,colour);
     batch.vertex(p.clone().add(V(0,s,0)),n,colour);
     if(j)batch.quad(k,k+1,ix,ix+1);k=ix
   }
 }
 for(let i=0;i<16;i++){
   const f=i/15,x=(.128+.024*(i%4)+rnd(-.008,.009))*side;
   const y=-.189-f*.086+.007*Math.sin(i*4.09);
   const z=upper(x,y)+.015;
   const end=(rnd(.701,1.281)-.151*f)*side;
   const lift=.146-.423*f+rnd(-.068,.041);
   strand([[x,y,z],[side*.389,y+lift*.183+.038,z+.099],
      [side*.667,y+lift*.662+.081*Math.cos(3.86*i)+.119,z+.132], [end,y+lift-.153*f,rnd(.401,.836)]],
      rnd(.00081,.00191),col(i%5===1?0xcdbdad:0xfffdf2))
 }
 for(let i=0;i<4;i++){
   let x=side*(.178+i*.031+rnd(-.012,.021)),y=.201+i*.021+rnd(-.017,.026);
   strand([[x,y,upper(x,y)+.011],[x*1.29,y+.117,.681],[x*1.439+rnd(-.046,.054),y+.204+rnd(-.056,.052),.641],
     [side*(.444+.031*i+rnd(-.081,.063)),.541-.031*i-.047*Math.cos(i*8.7),.387]],.00102,col(0xfaf9eb))
 }
 const mat=new T.MeshBasicMaterial({transparent:true,opacity:.511,vertexColors:true,side:T.DoubleSide,depthWrite:false});
 batch.finish(base,mat);return base
}
export function portrait(cat,quality){
 const g=group(cat,-.43,1.435,.48);
 const mask=pelt(g,{
  rad:S,steps:96,count:81000*quality,paint:headColour,normal:faceNormal,
  warp(p,s){
    p.y=height(s.y);p.x*=widthAt(p.y)/S[0];
    if(s.z>0)p.z=lerp(p.z,upper(p.x,p.y),smooth(.034,.245,s.z))
  },
  groom(p,s,n){
    const reach=eyeDist(p.x,p.y),ax=Math.abs(p.x),side=Math.sign(p.x);
    const front=smooth(.24,.82,s.z),centre=front*smooth(.589,.248,ax);
    if(s.z>.45&&reach<1.012+.036*Math.sin(p.x*318+p.y*186))return [n,0,0];
    const feather=smooth(.079,-.19,p.y);
    const v=V(s.x*.714,(1-feather)*.95-.909*feather,-.404);
    if(centre>.07){
      const swirl=V(p.x-side*E,p.y-Y,0).normalize();
      v.lerp(swirl,.627*centre*smooth(1.956,1.027,reach));
      if(ax<.16&&p.y<.036)v.lerp(V(p.x*3.1,.993,.054),smooth(.16,.02,ax)*front*.667)
    }
    if(p.y<.07){
      const chest=smooth(.078,-.371,p.y);
      v.y-=.637*chest;v.z+=.188*chest;v.x*=1-.382*chest
    }
    v.addScaledVector(n,-v.dot(n)).normalize().addScaledVector(n,.323);
    let len=lerp(.073,.028,front)+.137*feather*smooth(.196,.876,Math.abs(s.x))+.11*smooth(-.243,-.618,p.y);
    if(s.z>.419)len*=lerp(.43,1.013,smooth(1.14,1.61,reach));
    if(p.y<-.119&&p.y>-.382&&ax<.231&&s.z>.692)len*=.339;
    if(p.y<-.316&&ax<.194&&s.z>.57)len*=.391;
    return [v,len,lerp(.0047,.00331,centre)]
  }
 });
 target(mask,'cheek',0,.039);mask.name='脸颊';cheekRuff(g,quality);
 const eyes=[-1,1].map(s=>createEye(g,s));
 const ears=[-1,1].map(s=>createEar(g,s,quality));
 const whisk=[-1,1].map(s=>whiskers(g,s));
 muzzle(g);
 return {g,mask,ears,update(t,open,tx,ty,energy,flick,pet,nap,r){
   for(let i=0;i<2;i++){
     let sign=i?1:-1;
     eyes[i](open*(1-clamp(r.wink[i]+.914*r.rub)),tx,ty,energy,t);
     ears[i].rotation.z=-sign*(.023+.037*Math.sin(t*.86+i*3)+.49*flick[i]+.294*pet+.25*nap+.577*r.ear[i]+.098*r.swivel[i]);
     ears[i].rotation.x=.145+.18*pet-.185*energy+.035*Math.sin(t*1.5+i*2)-.416*r.ear[i]+.161*r.swivel[i];
     ears[i].rotation.y=.155*tx+sign*(.1*energy-.19*flick[i]-.562*r.swivel[i]-.155*r.ear[i]);
     whisk[i].rotation.y=-sign*(.05*Math.sin(t*1.7)+.195*energy-.177*nap+.257*r.brush-.126*r.lookBack);
     whisk[i].rotation.z=sign*(.026*Math.sin(t*2.62+i)+.09*pet-.087*nap+.082*r.brush-.106*r.wink[i])
   }
 }}
}
