import * as T from 'three';
import {V,sharedClock} from '../src/geometry.js';
import {makeCat} from '../src/cat.js';
import {background,branch,flora,dust} from '../src/grove.js';
import {companion} from '../src/butterfly.js';
const canvas=document.getElementById('view');
background();
const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,preserveDrawingBuffer:true});
renderer.setPixelRatio(1);
const scene=new T.Scene();
const hemi=new T.HemisphereLight(0xfffdf2,0xb2a296,1.72);
const key=new T.DirectionalLight(0xffefda,1.98);key.position.set(-3,5,4);
scene.add(hemi,key);
const cam=new T.PerspectiveCamera(29,1.5,.05,60);
cam.position.set(.0146,1.904,7.594);cam.lookAt(0,.934,.292);
const bg=new T.Group();scene.add(bg);
const model=makeCat(scene,1);branch(bg,1);flora(bg);
const butterfly=companion(scene);
const params={nap:0,pet:0,knead:0,stretch:0,play:{reach:0,side:1},open:1,tx:0,ty:0,flick:[0,0],stim:0,motion:1};
model.pose(0,params);
window.getLayer=(id)=>{
  renderer.setSize(1440,960,false);
  model.cat.visible=(id!=='forest');bg.visible=!model.cat.visible;
  const L=model.layers;
  function inside(node,root){while(node){if(node===root)return true;node=node.parent}return false}
  const restore=[];
  model.cat.traverse(obj=>{
    if(!obj.isMesh)return;
    const region=inside(obj,model.face.ears[0])?'earL':inside(obj,model.face.ears[1])?'earR':
      inside(obj,L.head)?'head':inside(obj,L.pawL)?'pawL':inside(obj,L.pawR)?'pawR':
      inside(obj,L.tail)?'tail':'body';
    obj.visible=(id==='awake'||id==='blink'?region==='head':id===region);
    // Discard hidden limb roots just as the 3D depth test does. These
    // overlap the torso even when a paw or the tail rotates slightly.
    if(region==='body'&&['pawL','pawR','tail'].includes(id)){
       const original=obj.material,order=obj.renderOrder;
       const mask=original.clone();
       mask.uniforms=original.uniforms;
       mask.colorWrite=false;mask.depthWrite=true;obj.renderOrder=-4;
       obj.visible=true;obj.material=mask;
       restore.push(()=>{obj.material=original;obj.renderOrder=order;mask.dispose()})
    }
  });
  if(id==='blink')model.pose(0,{...params,open:0});
  butterfly(0,V(),0,true);renderer.render(scene,cam);
  const url=canvas.toDataURL('image/webp',.856);for(const f of restore)f();return url
};
document.body.dataset.ready='layers';
