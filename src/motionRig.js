import * as T from 'three';
import {V,clamp,smooth,surfaceMaterial} from './geometry.js';

// Parent-relative bind transforms. The cervical chain carries the head and
// the shoulders; axial changes therefore propagate to the face, ears and eyes.
export function joint(parent,point,name){
 const bone=new T.Bone();bone.position.copy(point);bone.name=name;parent.add(bone);return bone
}
export function chain(parent,points,names){
 const bones=[];
 for(let i=0;i<points.length;i++){
   const p=points[i].clone();if(i)p.sub(points[i-1]);
   bones.push(joint(i?bones[i-1]:parent,p,names[i]))
 }
 parent.updateWorldMatrix(true,true);
 return new T.Skeleton(bones)
}

// Both the fur coat and the line-art pass read the same skin palette. A
// fibre uses its root's weights even along the tip, retaining the groom.
export function skin(mesh,skeleton,bindAt){
 const bones=skeleton.bones,n=bones.length;
 const attr=mesh.geometry.attributes,positions=attr.position;
 const weights=new Float32Array(positions.count*2);
 let firstHair=positions.count;
 if(mesh.geometry.userData.baseCount<mesh.geometry.index.count)
   firstHair=mesh.geometry.index.getX(mesh.geometry.userData.baseCount);
 const stride=mesh.geometry.userData.fibreStride||5;
 for(let i=0;i<positions.count;i++){
   const base=i<firstHair?i:firstHair+stride*Math.floor((i-firstHair)/stride);
   const q=clamp(bindAt(positions.getX(base),positions.getY(base),attr.param.getX(base)),0,n-1);
   const idx=Math.min(n-2,Math.floor(q));
   weights[i*2]=idx;weights[i*2+1]=q-idx
 }
 mesh.geometry.setAttribute('jointBlend',new T.BufferAttribute(weights,2));
 const palette=bones.map(()=>new T.Matrix4());
 const code='attribute vec2 jointBlend; uniform mat4 uRig['+n+'];\n/*DO*/\n'+
   'int bone=int(jointBlend.x);mat4 bend=uRig[bone]*(1.-jointBlend.y)+uRig[bone+1]*jointBlend.y;'+
   'p=(bend*vec4(p,1.)).xyz;n=normalize(mat3(bend)*n);';
 mesh.material=surfaceMaterial({uRig:{value:palette}},code);
 mesh.frustumCulled=false;
 // Rest pose is relative to the skeleton's parent. This keeps a moving
 // tail root from being applied twice when its bones also interpolate.
 const parent=bones[0].parent;
 const restInv=skeleton.boneInverses.map(m=>m.clone().multiply(parent.matrixWorld));
 const inv=new T.Matrix4(),rel=new T.Matrix4();
 mesh.userData.skin={palette,weights};
 return function sync(){
   inv.copy(mesh.matrixWorld).invert();
   rel.copy(parent.matrixWorld).invert().multiply(mesh.matrixWorld);
   for(let i=0;i<n;i++)palette[i].copy(inv).multiply(bones[i].matrixWorld).multiply(restInv[i]).multiply(rel)
 }
}
export function axial(cat){
 const spine=chain(cat,[V(1.132,.665,-.357),V(.50,.712,-.271),V(-.086,.758,-.076),
      V(-.435,.776,.197),V(-.456,.942,.279),V(-.536,1.306,.524)],
    ['骶骨','腰椎','胸椎','肩带','颈椎','枕骨']);
 const [sacrum,lumbar,thorax,shoulder,neck,skull]=spine.bones;
 function pose(r,a,t){
   const {nap,stretch,pet,knead,tx,ty,play}=a;
   const stride=knead*Math.sin(5.94*t);
   const brace=play.reach*play.side;
   sacrum.rotation.z=-.086*r.spine[0]-.021*stretch;
   lumbar.rotation.z=.159*r.spine[0]-.064*r.arch+.098*stretch;
   thorax.rotation.z=-.073*r.spine[0]+.032*r.arch-.026*stretch;
   lumbar.rotation.y=.021*r.spine[1]+.042*r.lookBack;
   thorax.rotation.y=.042*r.lookBack-.041*r.spine[1]+.031*brace;
   shoulder.rotation.set(-.061*r.lift+.044*nap-.049*r.rub,
     .084*r.lookBack+.062*tx,.018*stride-.048*r.spine[1]-.033*brace-.041*pet);
   neck.rotation.set(-.082*r.up-.049*ty+.053*nap+.044*stretch,
     .074*r.gaze+.083*r.lookBack+.071*tx,-.077*r.spine[1]-.035*r.tilt-.049*pet);
   neck.position.y=.166+.062*r.lift-.031*stretch+.022*r.rub;
   skull.position.set(-.08+.047*r.lean,.364+.041*r.lift-.032*r.rub,.245+.051*r.rub+.033*r.reach)
 }
 return {spine,shoulder,skull,pose}
}
