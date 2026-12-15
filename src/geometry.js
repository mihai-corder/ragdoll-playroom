// All palettes are expressed in display RGB. The portrait shaders deliberately
// work in display space, much like the hand-painted values of a colour script.
import * as T from 'three';
export const PI=Math.PI, TAU=PI*2, V=(...xyz)=>new T.Vector3(...xyz);
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
export const lerp=(a,b,t)=>a+(b-a)*t;
export function smooth(a,b,x) {const k=clamp((x-a)/(b-a));return k*k*(3-2*k)}
export const col=h=>[(h>>16)/255,((h>>8)&255)/255,(h&255)/255];
export const blend=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
export const mul=(a,v)=>[a[0]*v,a[1]*v,a[2]*v];
let seed=72072631;
export function random(){seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296}
export const rnd=(a=-1,b=1)=>lerp(a,b,random());
export function group(parent,x=0,y=0,z=0){const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g}
export function place(parent,geo,mat,x=0,y=0,z=0){const m=new T.Mesh(geo,mat);m.position.set(x,y,z);parent.add(m);return m}
export function ball(parent,c,xyz,rad){const fine=Math.max(...rad)>.076;const m=place(parent,new T.SphereGeometry(1,fine?24:12,fine?14:8),typeof c==='number'?new T.MeshStandardMaterial({color:c,roughness:.68}):c,...xyz);m.scale.set(...rad);return m}
export function curve(parent,points,r,c,opacity=1){
 const mat=new T.MeshBasicMaterial({color:c,opacity,transparent:opacity<1,depthWrite:opacity===1});
 const geom=new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>V(...p))),14,r,5,false);
 return place(parent,geom,mat);
}
export function texture(w,h,draw){const cv=document.createElement('canvas');cv.width=w;cv.height=h;draw(cv.getContext('2d'),cv);const t=new T.CanvasTexture(cv);t.colorSpace=T.SRGBColorSpace;return t}
export const sharedClock={value:0};
export const headCentre={value:V(-.474,1.372,.526)};
export const padPoints={value:[V(-.908,-.02,.628),V(-.092,-.052,.77)]};
export function surfaceMaterial(extra={},deform='',shade='') {
 return new T.ShaderMaterial({
   userData:{deform},uniforms:{uTime:sharedClock,uHead:headCentre,uPads:padPoints,...extra},side:T.DoubleSide,vertexColors:true,
   vertexShader:`
    uniform float uTime;
    attribute float tip;
    attribute float lateral;
    attribute vec2 weave;
    varying vec3 vStrand;
    varying float vLateral;
    varying vec3 vColor;
    varying vec3 vN;
    varying vec3 vW;
    varying float vTip;
    ${deform.split('/*DO*/')[0]}
    void main(){
      vec3 p=position;
      vec3 n=normal;
      ${deform.split('/*DO*/')[1]||''}
      // Each fibre stores its comb direction in the two otherwise unused
      // texture channels. Keep the highlight on the moving strands.
      float downward=step(1.5,weave.y);
      float dz=weave.y-3.*downward;
      vec3 tangent=vec3(weave.x,(1.-2.*downward)*sqrt(max(0.,1.-weave.x*weave.x-dz*dz)),dz);
      ${extra.uRig?'tangent=mat3(bend)*tangent;':''}
      vStrand=normalize(mat3(modelMatrix)*tangent);
      vec4 wc=modelMatrix*vec4(p,1.);
      vW=wc.xyz;
      vN=normalize(mat3(modelMatrix)*n);
      vColor=color;
      vTip=tip;vLateral=lateral;
      gl_Position=projectionMatrix*viewMatrix*wc;
    }`,
   fragmentShader:`
    uniform vec3 uHead;
    uniform vec3 uPads[2];
    varying vec3 vStrand;
    varying float vLateral;
    varying vec3 vColor;
    varying vec3 vN;
    varying vec3 vW;
    varying float vTip;
    void main(){
      vec3 N=normalize(vN);
      vec3 V=normalize(cameraPosition-vW);
      vec3 K=normalize(vec3(-.74,.83,.186));
      vec3 B=normalize(vec3(.56,.86,-.7));
      float key=dot(N,K);
      float sky=N.y*.5+.5;
      float soft=smoothstep(-.58,.931,key);
      float edge=pow(clamp(1.-dot(N,V),0.,1.),3.2);
      float back=max(0.,dot(N,B));
      // Softbox skylight, bounced green from moss, dappled key and guard-hair transmission.
      float dapple=sin(5.5*vW.x+3.6*vW.y+1.6*sin(5.7*vW.z))*sin(3.27*vW.y+2.1*vW.z);
      float lightmask=1.-.206*smoothstep(.064,.79,dapple);
      vec3 base=vColor*(vec3(.445,.461,.497)+vec3(.164,.17,.195)*sky+vec3(.502,.457,.378)*soft*lightmask);
      base+=vec3(.012,.021,.003)*(1.-smoothstep(.0,.46,sky));
      // Anisotropic skylight along the transparent guard coat. The darker
      // root and silky tip behave differently at grazing angles.
      float pale=smoothstep(.44,.893,dot(vColor,vec3(.319,.49,.191)));
      float hair=smoothstep(.012,.16,vTip);
      vec3 T=normalize(vStrand);
      vec3 H=normalize(K+V);
      float line=dot(T,H);
      float sheen=pow(max(0.,1.-line*line),6.);
      float lineB=dot(T,normalize(B+V));
      sheen+=.81*pow(max(0.,1.-lineB*lineB),12.)*back;
      float scuff=.987+.012*cos(9.*vLateral+3.6*vTip);
      base+=vec3(.032,.044,.054)*hair*sheen*(.44+vTip*.56)*(.62+.38*sky);
      base*=scuff*(1.+.016*pale);
      base+=vec3(.038,.046,.051)*pale*(1.-soft);
      // Ambient occlusion where the chin shades the bib and where fur meets bark.
      vec3 offset=(vW-uHead)/vec3(.776,.61,.684);
      float shadow=smoothstep(-.04,.49,-offset.y)*smoothstep(.115,.78,-offset.z+.21)*exp(-.93*dot(offset.xz,offset.xz));
      base*=1.-.293*shadow;
      float bibShade=exp(-1.46*offset.x*offset.x-4.41*(offset.z-.34)*(offset.z-.34)-4.13*(offset.y+.939)*(offset.y+.939));
      base*=1.-.315*bibShade;
      // Dappled daylight and local occlusion where the ruff meets the shoulders.
      float curl=sin(11.28*vW.y+3.4*vW.z+3.92*sin(vW.x*3.88))+sin(vW.x*9.56+vW.z*8.58);
      float fold=.036*curl*(1.-smoothstep(.46,1.2,abs(offset.x)));
      base*=1.+fold*(1.-smoothstep(-.78,-.22,offset.y));
      float underarm=exp(-43.*pow(abs(vW.x+.466),2.)-14.*pow(abs(vW.z-.676),2.)-5.3*vW.y*vW.y);
      base*=1.-.387*underarm;
      float limb=exp(-46.*pow(abs(vW.x-.175),2.)-8.*pow(abs(vW.z-.371),2.)-4.*vW.y*vW.y);
      base*=1.-.26*limb;
      base*=.802+.198*smoothstep(.057,.417,vW.y);
      base+=vColor*vec3(.074,.052,.028)*max(0.,key);
      base+=vec3(.523,.486,.384)*edge*(.112+.883*back)*(.264+vTip*.67);
      base+=vec3(.039,.042,.047)*hair*back*(.44+.53*vTip);
      base+=vec3(.101,.09,.064)*pow(back,3.);
      ${shade}
      base -= .483*max(vec3(0.),base-vec3(.865));gl_FragColor=vec4(base,1.);
    }`
 });
}
export const coat=surfaceMaterial();
export class Batch{
 constructor(){this.pos=[];this.n=[];this.c=[];this.tip=[];this.idx=[];this.info=[];this.lateral=[];this.uv=[];this.baseCount=null}
 vertex(p,n,c,tip=0,data=0,lateral=0){
   const i=this.tip.length;
   this.pos.push(p.x,p.y,p.z);this.n.push(n.x,n.y,n.z);this.c.push(...c);this.tip.push(tip);this.info.push(data);this.lateral.push(lateral);this.uv.push(0,0);return i
 }
 quad(a,b,c,d){this.idx.push(a,b,c,c,b,d)}
 finish(parent,mat=coat){
   const g=new T.BufferGeometry();
   for(const [name,data,size] of [['position',this.pos,3],['normal',this.n,3],['color',this.c,3],['tip',this.tip,1],['param',this.info,1],['lateral',this.lateral,1],['weave',this.uv,2]])
     g.setAttribute(name,new T.Float32BufferAttribute(data,size));
   g.setIndex(this.idx);g.computeBoundingSphere();g.userData.baseCount=this.baseCount??this.idx.length;return place(parent,g,mat)
 }
 // A fibre is rooted just under the pelt. Its bend and root occlusion follow
 // the local growth direction. No billboard cards or fur image assets.
 hair(p,n,d,l,w,c,info=0){
   if(l<.0005)return;
   if(this.baseCount===null)this.baseCount=this.idx.length;
   const side=V().crossVectors(n,d);
   if(side.lengthSq()<1e-6) side.set(1,0,0);
   side.normalize().applyAxisAngle(d,rnd(-.96,.96)).multiplyScalar(w);
   const root=p.clone().addScaledVector(n,-Math.min(.008,l*.11));
   const mid=p.clone().addScaledVector(d,l*.5).addScaledVector(n,l*.083);
   const end=p.clone().addScaledVector(d,l);
   const a=mul(c,.871),b=mul(c,1.005),tip=mul(c,1.061);
   const k=this.vertex(root.clone().sub(side),n,a,.04,info,-1);
   this.vertex(root.add(side),n,a,.04,info,1);
   this.vertex(mid.clone().addScaledVector(side,-.59),n,b,.55,info,-.6);
   this.vertex(mid.addScaledVector(side,.59),n,b,.55,info,.6);
   this.vertex(end,n,tip,1,info);
   for(let j=k;j<k+5;j++){this.uv[2*j]=d.x;this.uv[2*j+1]=d.z+(d.y<0?3:0)}
   this.idx.push(k,k+1,k+2,k+2,k+1,k+3,k+2,k+3,k+4)
 }
}
export function pelt(parent,config){
 const {rad,count,paint,groom,warp,mat=coat,steps=64,normal}=config;
 const b=new Batch(),W=steps*2,H=steps;
 const emit=(x,y,z,hair)=>{
   const s=V(x,y,z),p=V(x*rad[0],y*rad[1],z*rad[2]);
   if(warp)warp(p,s);
   const n=normal?normal(p,s):V(x/rad[0],y/rad[1],z/rad[2]).normalize();
   let c=paint(p,s,n);
   if(!hair){b.vertex(p,n,mul(c,.944));return}
   let [dir,len,w]=groom(p,s,n);
   if(len<=0)return;
   const wave=Math.sin(17*p.x+11*p.y+Math.sin(p.z*15))*Math.sin(16*p.z+8*p.y);
   const tuft=.61*Math.cos(48*p.x+17*p.y+7*p.z+1.874*Math.sin(p.y*7))+ .39*Math.sin(47*p.z+26*p.x+13*p.y);
   dir.normalize().addScaledVector(n,rnd(-.044,.122)).add(V(rnd(-.062,.062)+tuft*.131,rnd(-.073,.073)+wave*.135,rnd(-.067,.067)+tuft*.095)).normalize();
   let l=len*rnd(.755,1.146)*(1+.168*wave+.136*tuft);
   const guard=random()<.069;if(guard)l*=1.356;
   // Project fibres that accidentally point into the pelt back over the
   // surface. Inward-growing fibres leave visibly bald spots at grazing light.
   if(dir.dot(n)<.25)dir.addScaledVector(n,.34-dir.dot(n)).normalize();
   const tone=rnd(.951,1.051)+.037*wave+.056*tuft;
   b.hair(p,n,dir,l,w*(guard?.27:rnd(.524,.986)),mul(c,tone))
 };
 for(let j=0;j<=H;j++)for(let i=0;i<=W;i++){
   let a=TAU*i/W,phi=PI*j/H;emit(Math.sin(phi)*Math.cos(a),Math.cos(phi),Math.sin(phi)*Math.sin(a),false);
   b.uv[b.uv.length-2]=i*2/3;b.uv[b.uv.length-1]=j*2/3;
   if(i&&j){let k=(W+1)*j+i;b.quad(k-W-2,k-W-1,k-1,k)}
 }
 for(let i=0;i<count;i++){
   const y=rnd(),r=Math.sqrt(1-y*y),a=rnd(0,TAU);emit(r*Math.cos(a),y,r*Math.sin(a),true)
 }
 return b.finish(parent,mat)
}
