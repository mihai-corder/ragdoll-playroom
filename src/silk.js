// Curved, combed locks over the shorter guard coat. Each ribbon has a
// continuous root, direction and taper, and travels with its parent skin.
// The line study uses selected centre edges, not the sides of every ribbon.
import {V,Batch,rnd,random,lerp,blend,mul,smooth,clamp} from './geometry.js';
const SEGMENTS=4;
export function locks(parent,count,scatter){
 const buf=new Batch();buf.baseCount=0;
 const p=V(),tangent=V(),axis=V(),side=V(),norm=V(),left=V(),right=V();
 for(let j=0;j<count;j++){
   const fiber=scatter(j);if(!fiber)continue;
   let {root,comb,fall,bend,normal,colour,endColour,width}=fiber;
   const twist=rnd(-.72,.72),brightness=rnd(.938,1.046);
   const midRoot=root.clone().add(comb);
   const end=root.clone().add(fall);
   const midTip=end.clone().add(bend);
   const shade=mul(colour,brightness);
   const glint=mul(endColour||colour,brightness*1.05);
   const initial=buf.tip.length;
   for(let k=0;k<=SEGMENTS;k++){
     const t=k/SEGMENTS,s=1-t;
     p.copy(root).multiplyScalar(s*s*s).addScaledVector(midRoot,3*t*s*s)
       .addScaledVector(midTip,3*s*t*t).addScaledVector(end,t*t*t);
     tangent.subVectors(midRoot,root).multiplyScalar(s*s)
       .addScaledVector(axis.subVectors(midTip,midRoot),2*s*t)
       .addScaledVector(axis.subVectors(end,midTip),t*t).normalize();
     norm.copy(normal).addScaledVector(tangent,.15*t).normalize();
     side.crossVectors(norm,tangent);
     if(side.lengthSq()<.00001)side.set(1,0,0);
     side.normalize().applyAxisAngle(tangent,twist*.83+t*twist*.23).multiplyScalar(width*(.031+.969*(1-t**1.43)));
     const colour=mul(blend(shade,glint,t),.92+.08*smooth(0,.54,t));
     const id=buf.vertex(left.copy(p).sub(side),norm,colour,.09+t*.91,0,-1);
     buf.vertex(right.copy(p).add(side),norm,colour,.09+t*.91,0,1);
     for(let x=id;x<=id+1;x++){buf.uv[2*x]=tangent.x;buf.uv[2*x+1]=tangent.z+(tangent.y<0?3:0)}
     if(k)buf.quad(id-2,id-1,id,id+1)
   }
 }
 const mesh=buf.finish(parent);
 mesh.name='丝绒层';mesh.geometry.userData.fibreStride=2*(SEGMENTS+1);
 return mesh
}
export function chestLocks(bib,quality,cream,toast){
 return locks(bib,10400*quality,()=>{
   const y=rnd(-.39,.644);
   const a=rnd(-1.51,1.534),h=Math.sqrt(1-y*y);
   const x=h*Math.sin(a),z=h*Math.cos(a);
   const root=V(.652*x*(1-.088*y+.037*Math.cos(x*5)),
       .67*y+.046*Math.sin(5*x)-.082*z,.612*z);
   const n=V(x,.65*y,z).normalize();
   const side=x<0?-1:1;
   const tuft=.756*Math.sin(a*14+3*y+.58*Math.sin(4*a))+.244*Math.cos(a*31+9*y);
   const wave=Math.sin(8*a-6*y+.67*Math.sin(21*a));
   const length=rnd(.229,.418)*(.851+.235*tuft+.118*wave)*smooth(-.71,-.03,y);
   const drift=length*(.348*x+.176*wave+.11*tuft+rnd(-.08,.08));
   const comb=V(.071*x-.026*tuft,-.077,.056*z).addScaledVector(n,.047);
   const fall=V(drift,-length,.058*z+rnd(-.018,.059)-.013*tuft);
   const bend=V(.035*x+.055*tuft,.101,.042*z+.017*wave);
   const colour=blend(cream,toast,.049+.105*smooth(.116,.64,y)+.017*wave);
   return {root,comb,fall,bend,normal:n,colour,width:rnd(.00131,.00377)}
 })
}
export function mantleLocks(torso,quality,paint,warp){
 return locks(torso,9800*quality,()=>{
   const x=rnd(-.89,.94),h=Math.sqrt(1-x*x),angle=rnd(-1.641,1.861);
   const y=h*Math.cos(angle),z=h*Math.sin(angle);
   const s=V(x,y,z),root=V(x*1.396,.672*y,.785*z);warp(root,s);
   const n=V(x/1.396,y/.672,z/.785).normalize();
   const clump=.66*Math.cos(19.1*x+3.1*angle+1.33*Math.sin(4.6*angle))+
               .34*Math.cos(35.1*x+7*angle);
   const wave=Math.sin(21.9*x+5.3*angle+Math.sin(24*x+angle));
   const len=rnd(.171,.359)*(.982+.23*clump+.169*x);
   const q=rnd(.019,.077);
   const comb=V(.055,-.028,.009*z).addScaledVector(n,q+.028);
   const fall=V(len*(.493+.183*wave+.083*clump),-len*(.811-.33*y+.149*x),
        len*(.195+.043*wave)*z).addScaledVector(n,q);
   const bend=V(-.054*clump,.098,.043*z);
   return {root,normal:n,comb,fall,bend,colour:paint(root,s),width:rnd(.00171,.00406)}
 })
}
