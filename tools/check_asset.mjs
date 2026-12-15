// Round trip through an independent loader. Check that each clip moves the
// expected geometry, that eyelids work and that all skin weights sum to one.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
const data=fs.readFileSync(new URL('../assets/Nuomi-Rig.glb',import.meta.url));
const asset=await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength),'');
const rig=asset.scene;
const meshes=[],bones=[];
rig.traverse(x=>{if(x.isSkinnedMesh)meshes.push(x);if(x.isBone)bones.push(x)});
assert.equal(meshes.length,15);assert.equal(bones.length,21);
assert.deepEqual(asset.animations.map(a=>a.name),['ear','cheek','back','paw','tail']);
assert.equal(meshes.filter(m=>m.morphTargetInfluences?.length===1).length,2);
function validate(){
 rig.updateMatrixWorld(true);
 for(const mesh of meshes){
   mesh.skeleton.update();
   mesh.computeBoundingBox();
   const b=mesh.boundingBox;
   for(const x of [...b.min.toArray(),...b.max.toArray()])assert(Number.isFinite(x)&&Math.abs(x)<.9,mesh.name);
 }
}
validate();
for(const m of meshes){
 const w=m.geometry.getAttribute('skinWeight');
 assert(w);for(let i=0;i<w.count;i++)
  assert(Math.abs(1-w.getX(i)-w.getY(i)-w.getZ(i)-w.getW(i))<.001);
}
const mixer=new T.AnimationMixer(rig);
for(const clip of asset.animations){
 const before=bones.map(o=>o.matrixWorld.clone());
 const act=mixer.clipAction(clip);act.play();
 mixer.update(clip.name==='ear'?.116:clip.name==='paw'?.237:.472);validate();
 const changed=bones.filter((b,i)=>before[i].elements.some((x,j)=>Math.abs(x-b.matrixWorld.elements[j])>.0001));
 assert(changed.length>2,clip.name);
 if(clip.name==='cheek')assert(meshes.some(o=>o.morphTargetInfluences?.[0]>.82));
 console.log(clip.name,changed.length,'moving joints');
 act.stop();rig.updateMatrixWorld(true)
}
console.log('PASS: 21 joints, 15 mesh regions, normalized skin, five working clips and a blinking morph.');
