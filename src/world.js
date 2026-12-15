import * as T from 'three';
import {V,sharedClock,clamp,lerp} from './geometry.js';
import {makeCat} from './cat.js';
import {branch,flora,dust} from './grove.js';
import {companion} from './butterfly.js';
import {lens} from './blueprint.js';
import {picking} from './picking.js';
export function world(canvas){
 const context=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance'});
 if(!context)throw new Error('WebGL 2 unavailable');
 const renderer=new T.WebGLRenderer({canvas,context,alpha:true,antialias:true});
 const scene=new T.Scene();
 const hemi=new T.HemisphereLight(0xfffdf2,0xb2a296,1.72);
 const key=new T.DirectionalLight(0xffefda,1.98);key.position.set(-3,5,4);
 scene.add(hemi,key);
 const cam=new T.PerspectiveCamera(29,innerWidth/innerHeight,.05,60);
 const touch=matchMedia('(pointer: coarse)').matches;
 // Keep the same silhouette across desktop, touch and software renderers.
 const quality=touch||innerWidth<580?.58:1;
 const model=makeCat(scene,quality);branch(scene,quality);const sway=flora(scene);dust(scene);
 const lensPass=lens(renderer,scene,cam,touch);
 const toy=companion(scene),pointer=picking(scene,cam,canvas);
 let scale=1,pixelRatio=1;
 function resize(){
   const w=innerWidth,h=innerHeight;
   cam.aspect=w/h;cam.updateProjectionMatrix();
   scale=Math.max(1,.885/cam.aspect);
   pixelRatio=Math.min(devicePixelRatio||1,touch?1.48:1.78,Math.sqrt(3350000/(w*h)));
   renderer.setPixelRatio(pixelRatio);
   renderer.setSize(w,h,false);lensPass.resize(w,h,pixelRatio)
 }
 resize();
 const aim=V(),toyPos=V(),centre=V(),dir=V();
 function draw(t,a,camera,phase=1){
   const {yaw,pitch,zoom}=camera;
   const distance=7.366*scale/zoom;
   const zoomNear=clamp((zoom-1)/.45);
   const portrait=clamp((.94-cam.aspect)/.55);
   const clearUI=clamp((849-innerHeight)/239)*.211*(1-portrait);
   aim.set(.018*portrait-.27*zoomNear,.934+.186*zoomNear-.073*portrait-clearUI,.292);
   cam.position.copy(aim).addScaledVector(dir.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)),distance);
   cam.lookAt(aim);cam.updateMatrixWorld();
   model.pose(t,a);pointer.dirty();
   sharedClock.value=t;
   const {tx,ty,stim,play}=a;
   toyPos.set(-.4+tx*1.69+.048*Math.sin(7.8*t),1.291+ty*1.27+.061*Math.cos(t*5.34),1.588+.125*Math.sin(t*2.46));
   toyPos.x+=Math.sign(tx||1)*.057*play.reach;toyPos.y+=.137*play.reach;
   toy(t,toyPos,stim,!a.motion);
   sway(t);const eye=model.face.g.localToWorld(V(0,.074,.565));const focus=-eye.applyMatrix4(cam.matrixWorldInverse).z;
   lensPass.draw(phase,focus)
 }
 return {canvas,draw,resize,hit:pointer.hit,mode:'3d'}
}
