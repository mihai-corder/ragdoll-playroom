import * as T from 'three';
import {texture,group,place,ball,curve,PI,TAU} from './geometry.js';

function wingTexture(){
 return texture(400,440,g=>{
   g.lineCap='round';g.lineJoin='round';
   const outline=new Path2D('M 14 237 C 75 121 183 26 332 20 C 410 29 332 161 264 191 C 378 265 232 398 142 346 L 111 406 L 119 338 Q 57 362 14 237 Z');
   const gold=g.createLinearGradient(113,308,299,61);
   gold.addColorStop(0,'#ffae31');gold.addColorStop(.51,'#ffdb5b');gold.addColorStop(1,'#fff3b0');
   g.fillStyle=gold;g.strokeStyle='#45352a';g.lineWidth=16;g.fill(outline);g.stroke(outline);
   g.save();g.clip(outline);
   g.fillStyle='#443331';
   g.fill(new Path2D('M 363 1 L 204 12 Q 352 49 264 191 C 252 224 341 287 218 364 L 414 355 L 414 -21Z'));
   g.lineWidth=7;
   for(let [x,y] of [[106,97],[230,43],[282,83],[283,139],[278,188],[281,244],[262,301],[199,339],[148,350],[98,349]]){
     g.beginPath();g.moveTo(20,236);g.quadraticCurveTo(x*.70,208+(y-222)*.31,x,y);g.stroke()
   }
   for(let [x,y,r] of [[283,53,8],[309,68,12],[305,105,8],[291,135,6],[260,280,13],[222,315,11],[174,327,7],[123,327,4]]){
     g.fillStyle='#fff1c9';g.beginPath();g.arc(x,y,r,0,TAU);g.fill()
   }
   for(let [x,y,r] of [[175,282,27],[227,124,23]]){
     for(let [f,c] of [[1,'#252d2b'],[.61,'#54b6a3'],[.29,'#fff8cc']]){
       g.beginPath();g.fillStyle=c;g.arc(x,y,r*f,0,TAU);g.fill()
     }
   }
   g.restore()
 })
}
export function companion(scene){
 const body=group(scene);
 const mat=new T.MeshBasicMaterial({map:wingTexture(),side:T.DoubleSide,transparent:true,alphaTest:.16,depthWrite:true});
 const wings=[];
 for(let d of [-1,1]){
   const g=group(body);
   const plane=place(g,new T.PlaneGeometry(.205,.223),mat,.102*d,.003,0);
   plane.scale.x=d;wings.push(g);
   curve(body,[[0,.035,0],[d*.012,.068,0],[d*.031,.081,.008]],.0014,0x241d1c)
 }
 ball(body,0x3a2a24,[0,0,.005],[.013,.069,.015]);
 ball(body,0x211a12,[0,.049,.005],[.017,.017,.016]);
 return (t,at,level,reduced)=>{
   body.visible=level>.04;
   if(!body.visible)return;
   body.position.copy(at);body.scale.setScalar(.88*level);
   body.rotation.set(-.17,.31*Math.sin(t*2.37),-.29+.39*Math.sin(t*3.24));
   wings[0].rotation.y=(reduced?.477:.583+.546*Math.sin(t*24.67));
   wings[1].rotation.y=-wings[0].rotation.y
 }
}
