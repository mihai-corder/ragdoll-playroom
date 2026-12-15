import * as T from 'three';
import { PI,TAU,V,random,rnd,smooth,clamp,lerp,col,mul,blend,Batch,group,place,ball,curve,surfaceMaterial,sharedClock,texture } from './geometry.js';

const palette=['#122c24','#25513a','#326941','#67965c','#aac177','#dbdc9f'];
function glow(ctx,x,y,r,c,alpha,soft=.83){
 const g=ctx.createRadialGradient(x,y,0,x,y,r);
 g.addColorStop(0,c);g.addColorStop(soft,c+'bb');g.addColorStop(1,c+'00');
 ctx.fillStyle=g;ctx.globalAlpha=alpha;ctx.fillRect(x-r,y-r,2*r,2*r)
}
function grad(ctx,w,h,top,bottom){
 const g=ctx.createLinearGradient(0,0,0,h);
 g.addColorStop(0,top);g.addColorStop(1,bottom);
 ctx.fillStyle=g;ctx.fillRect(0,0,w,h)
}
export function background(){
 const c=document.getElementById('forest'),w=c.width=1750,h=c.height=1250;
 const g=c.getContext('2d');grad(g,w,h,'#527653','#0a2b22');
 // Several defocused canopy layers, with a single sunlit clearing.
 for(let i=0;i<173;i++){
   const x=rnd(-.13,1.12),y=rnd(-.1,1.1);
   let light=clamp(.18+.5*(1-y)+.218*x+rnd(-.38,.1));
   const colour=palette[Math.round(light*4)];
   glow(g,x*w,y*h,rnd(140,427),colour,rnd(.18,.61),rnd(0,.32))
 }
 glow(g,.71*w,.24*h,.52*w,'#729a61',.257,.01);
 glow(g,.256*w,.3*h,.41*w,'#0b392a',.57,.03);
 glow(g,.47*w,.53*h,.28*w,'#426d54',.544,.024);
 glow(g,.843*w,.088*h,.253*w,'#cbd599',.318,.06);
 for(let j=0;j<6;j++){
   const x=rnd(0,w),y=rnd(0,h*.88);
   for(let i=0;i<13;i++){
     const x1=x+rnd(-236,236),y1=y+rnd(-187,187);
     glow(g,x1,y1,rnd(25,168),random()>.23?'#cee895':'#f5f4b5',rnd(.023,.116),rnd(.52,.912))
   }
 }
 for(let i=0;i<54;i++)glow(g,rnd(0,w),rnd(0,h),rnd(6,85),'#dfecb5',rnd(.018,.131),rnd(.12,.87));
 // Out-of-focus branches in the clearing: a second sense of scale.
 g.globalAlpha=.208;g.filter='blur(34px)';g.lineCap='round';
 for(let i=0;i<7;i++){
   const side=i%2?-1:1,off=side<0?0:w, y=i*121-143;
   g.strokeStyle=side<0?'#163126':'#233f2f';g.lineWidth=65+i*5;
   g.beginPath();g.moveTo(off,y);g.quadraticCurveTo(off-side*114,y+291,off-side*(380+i*27),y+443);g.stroke()
 }
 g.filter='none';g.globalAlpha=1;
 // Very fine film grain to keep broad green gradients from banding.
 const im=g.getImageData(0,0,w,h),data=im.data;
 for(let i=0;i<data.length;i+=4){const a=rnd(-1.6,1.6);data[i]+=a;data[i+1]+=a;data[i+2]+=a}
 g.putImageData(im,0,0);
 const fg=document.getElementById('edge');
 fg.width=w;fg.height=h;const e=fg.getContext('2d');
 for(let side of [-1,1]){
   const x=side<0?-54:w+54;
   for(let i=0;i<11;i++){
     e.save();e.translate(x,h-rnd(0,h*.296));e.rotate(side*rnd(.15,1.32));
     let size=rnd(90,351);
     let fill=e.createLinearGradient(-side*size,0,0,0);fill.addColorStop(0,i%2?'#557a33':'#799d52');fill.addColorStop(1,'#142c1e');
     e.globalAlpha=rnd(.54,.94);e.fillStyle=fill;e.beginPath();e.ellipse(-side*size*.51,0,size*.58,size*.18,0,0,TAU);e.fill();e.restore()
   }
 }
 return function parallax(yaw,pitch,t){
   c.style.transform='translate3d('+(-3.1*Math.sin(yaw))+'%, '+(2.1*(pitch-.166))+'%,0)';
   fg.style.transform='translate3d('+(2.9*Math.sin(yaw)+.45*Math.sin(t*.4))+'%, '+(-3.6*(pitch-.166)+.51*Math.cos(t*.53))+'%,0)'
 }
}

function mossiness(x,a){
 return .46+.24*Math.sin(2.51*x+1.44*Math.sin(4.37*a))+.139*Math.sin(6.41*x+4*a)+.114*Math.sin(11.47*x+10*a)+.067*Math.sin(42*x+24*a)
}
function barkPoint(x,a){
 const m=mossiness(x,a),y=Math.cos(a),z=Math.sin(a);
 const bump=.024*Math.sin(7*x+4*a)+.023*Math.cos(a*13+1.9*x)+.018*Math.sin(a*16+Math.sin(3.22*x));
 const height=.023*x+.037*Math.sin(1.58*x+.12)-.021;
 const r=.593+bump+.021*m;
 return V(x,height-.57+r*y,.065*Math.sin(x*.69)+z*(1.126+bump*1.75))
}
const mossShine=col(0x6b783b),mossShade=col(0x1e3019);
function mossColour(x,a){
 let f=mossiness(x,a);
 return blend(mossShade,mossShine,clamp(f*.91+.085*Math.cos(x*3+a*40)))
}
const oakShader=surfaceMaterial({},'',`
  vec2 uv=vec2(vW.x*.79,vW.y*6.25+vW.z*2.);
  float grains=.5+.5*sin(uv.y*36.+sin(uv.x*3.1+uv.y*12.)+1.5*sin(uv.y*9.+uv.x*1.9));
  float noise=fract(sin(dot(floor(uv*vec2(38.,22.)),vec2(72.632,39.388)))*16427.197);
  float bark=1.-smoothstep(.05,.56,N.y);
  base*=.88+.19*noise+bark*.21*(grains-.55);
  float d=length((vW.xz-vec2(-.045,-.14))*vec2(.546,1.176));
  base*=.273+.727*smoothstep(.5,1.31,d);
  // A lifted paw releases the contact umbra, leaving a wider and softer
  // pool of shadow. Its position follows the solved ankle, including IK.
  for(int i=0;i<2;i++){
    float lift=smoothstep(.00,.41,uPads[i].y);
    vec2 p=vW.xz-uPads[i].xz-vec2(.023+.069*lift,.039);
    float distance2=dot(p*p,vec2(14.98,10.51));
    base*=1.-(.826-.51*lift)*exp(-distance2*(1.-.353*lift));
  }
  base*=1.-.55*exp(-dot(pow(abs(vW.xz-vec2(1.42,.733)),vec2(2.)),vec2(6.,4.)));
  base=mix(base,vec3(.196,.386,.229),.88*smoothstep(3.55,16.,abs(vW.x)));
`);
export function branch(scene,quality){
 const b=new Batch(),I=288,J=78;
 for(let i=0;i<=I;i++)for(let j=0;j<=J;j++){
   const u=(i/I-.5)*14;
   const x=u+Math.sign(u)*Math.pow(Math.max(0,Math.abs(u)-4.6),3)*1.67,a=(j/J-.5)*TAU;
   const p=barkPoint(x,a),n=V(-.016,Math.cos(a)*1.6,Math.sin(a)).normalize();
   const f=mossiness(x,a);
   const c=blend(col(0x5d4127),col(0x845b35),clamp(f+.19*Math.sin(a*31+x)));
   const shade=smooth(.06,.58,n.y+.36*(f-.5));
   const paint=mul(blend(c,mossColour(x,a),shade),rnd(.869,1.059));
   b.vertex(p,n,paint);
   if(i&&j){let k=i*(J+1)+j;b.quad(k-J-2,k-J-1,k-1,k)}
 }
 for(let i=0;i<38900*quality;i++){
   const x=rnd(-4.4,4.4),a=rnd(-1.74,1.77),f=mossiness(x,a);
   const p=barkPoint(x,a),n=V(-.016,Math.cos(a)*1.6,Math.sin(a)).normalize();
   if(n.y+.34*(f-.5)<rnd(-.089,.46))continue;
   const c=mul(mossColour(x,a),rnd(.74,1.3));
   const d=n.clone().add(V(rnd(-.44,.44),.428,rnd(-.44,.44))).normalize();
   b.hair(p,n,d,rnd(.031,.098)*(.72+.737*f),rnd(.004,.014),c);
 }
 b.finish(scene,oakShader).userData.contact={part:"branch",pad:0}
}

function leaf(batch,base,axis,tangent,w,color,tipShade,flop=.16){
 const L=10,n=V().crossVectors(axis,tangent).normalize();if(n.y<0)n.multiplyScalar(-1);
 for(let j=0;j<=L;j++){
   const f=j/L,centre=base.clone().addScaledVector(axis,f);
   centre.y+=flop*Math.sin(PI*f);
   const r=w*Math.pow(Math.sin(PI*f),.76);
   const c=blend(color,tipShade,f);
   for(let i=-1;i<=1;i++){
     const p=centre.clone().addScaledVector(tangent,r*i).addScaledVector(n,i===0?r*.17:0);
     const k=batch.vertex(p,n.clone().addScaledVector(tangent,i*.34).normalize(),mul(c,i===0?1.146:i<0?.934:1),f,f);
     if(j&&i>-1)batch.quad(k-4,k-3,k-1,k)
   }
 }
}
export function flora(scene){
 const b=new Batch(),sprouts=[];
 const locations=[[-2.3,.73],[-2.02,.77],[2.09,.64],[2.37,.59],[2.49,.71],[-1.66,.41],[-3.2,.32],[2.79,.087],[-2.98,.67],[3.11,.61],[-1.57,1.015],[2.28,1.24]];
 for(let [x,a] of locations){
   const base=barkPoint(x,a);base.y+=.046;
   for(let i=0;i<10;i++){
     const ang=rnd(0,TAU),l=rnd(.122,.536);
     const dir=V(Math.cos(ang),rnd(.01,.87),Math.sin(ang)).multiplyScalar(l);
     const tangent=V(-Math.sin(ang),-.27,Math.cos(ang)).normalize();
     leaf(b,base,dir,tangent,rnd(.035,.086),col(0x295429),random()<.42?col(0x95ae52):col(0x75934b),.111*l)
   }
   if(Math.abs(x)<1.79)continue;
   const h=rnd(.163,.419),dx=rnd(-.16,.16);
   const flower=group(scene,base.x,base.y,base.z);
   curve(flower,[[0,0,0],[dx*.53,.46*h,.017],[dx,h,0]],.0053,0x6d923b);
   const petal=group(flower,dx,h,0);
   petal.rotation.set(-.683+rnd(-.35,.17),rnd(-.7,.7),rnd(0,TAU));
   const size=rnd(.39,.884);petal.scale.setScalar(size);
   for(let i=0;i<7;i++){
     const q=i*TAU/7;
     const pet=ball(petal,0xfff8e6,[.048*Math.cos(q),.048*Math.sin(q),.004],[.039,.018,.0089]);pet.rotation.z=q
   }
   ball(petal,0xe7a128,[0,0,.009],[.031,.031,.018]);
   sprouts.push(flower)
 }
 b.finish(scene,surfaceMaterial({},`attribute float param;/*DO*/p.x+=.021*sin(uTime*1.81+p.x*4.1+p.z*2.)*param; p.y+=.017*sin(uTime+p.z*4.)*param;`));
 return t=>sprouts.forEach((s,i)=>s.rotation.z=.067*Math.sin(t*1.76+i*2.565)+.039*Math.sin(t*.89+i))
}
export function dust(scene){
 const total=125,pts=new Float32Array(total*3),sizes=new Float32Array(total),id=new Float32Array(total);
 for(let i=0;i<total;i++){
   pts[i*3]=rnd(-5,5);pts[i*3+1]=rnd(-1,4.7);pts[i*3+2]=rnd(-4,3.1);
   sizes[i]=rnd(1.38,5.4);id[i]=rnd(0,88)
 }
 const geometry=new T.BufferGeometry();
 for(let [k,d,s] of [['position',pts,3],['size',sizes,1],['id',id,1]])geometry.setAttribute(k,new T.BufferAttribute(d,s));
 const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{uTime:sharedClock},
  vertexShader:`
   attribute float size;attribute float id;uniform float uTime;varying float vAlpha;
   void main(){
    vec3 p=position;
    p.x+=.26*sin(.36*uTime+id)+.12*cos(.69*uTime+id);
    p.y+=.25*sin(uTime*.41+2.4*id);
    vec4 mv=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*mv;
    gl_PointSize=size*(10./(-mv.z));vAlpha=.38+.25*sin(id+uTime*.644);
   }`,
  fragmentShader:`
    varying float vAlpha;
    void main(){float falloff=1.-smoothstep(.01,.5,length(gl_PointCoord-.5));gl_FragColor=vec4(1.,.987,.69,falloff*vAlpha);}
  `
 });
 scene.add(new T.Points(geometry,mat))
}
