/**
 * Build the exchange rig from the same generated model the webpage uses.
 * The lightweight GLB is for editing and inspection. It keeps a sample of the
 * groom, static vertex tints for shaders and baked joint tracks. Pass --dense
 * to retain every ribbon. Neither file is fetched by index.html.
 */
import * as T from 'three';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {V,clamp,lerp,smooth,blend,col} from '../src/geometry.js';
import {makeCat} from '../src/cat.js';
import {reactions,rest} from '../src/reactions.js';

const root=fileURLToPath(new URL('../',import.meta.url));
const dense=process.argv.includes('--dense'),skip=dense?1:32;
const output=path.join(root,'assets',dense?'Nuomi-FullGroom.glb':'Nuomi-Rig.glb');
const stage=new T.Scene(),model=makeCat(stage,1);
const a={nap:0,pet:0,knead:0,stretch:0,play:{reach:0,side:1},open:1,
  tx:0,ty:0,flick:[0,0],stim:0,motion:1,response:rest()};
model.pose(0,a);

const doc={asset:{version:'2.0',generator:'Ragdoll Playroom · Nuomi model exporter 4'},
  scene:0,scenes:[{name:'Nuomi',nodes:[]}],nodes:[],meshes:[],buffers:[],
  bufferViews:[],accessors:[],skins:[],materials:[],animations:[]};
const bytes=[];let total=0;
const add=(list,obj)=>list.push(obj)-1;
const f32=data=>new Float32Array(data);
const common={mode:4};
const meters=.185;
function append(data,type,dimension,components,target,normalized=false,bounds=false){
 const raw=Buffer.from(data.buffer,data.byteOffset,data.byteLength);
 const offset=total;bytes.push(raw);total+=raw.length;
 if(total%4){const pad=4-total%4;bytes.push(Buffer.alloc(pad));total+=pad}
 const view=add(doc.bufferViews,{buffer:0,byteOffset:offset,byteLength:raw.length,...(target?{target}:{})});
 const acc={bufferView:view,componentType:type,count:data.length/components,type:dimension};
 if(normalized)acc.normalized=true;
 if(bounds){
   const min=Array(components).fill(Infinity),max=Array(components).fill(-Infinity);
   for(let i=0;i<data.length;i++){
     const j=i%components;
     if(!Number.isFinite(data[i]))throw new Error('Non-finite geometry');
     min[j]=Math.min(min[j],data[i]);max[j]=Math.max(max[j],data[i])
   }
   acc.min=min;acc.max=max
 }
 return add(doc.accessors,acc)
}
const positions=p=>append(f32(p),5126,'VEC3',3,34962,false,true);
const bones=[];
model.cat.traverse(o=>{if(o.isBone)bones.push(o)});
if(bones.length!==21)throw new Error('Unexpected number of joints');
const names={
 '骶骨':'Sacrum','腰椎':'Lumbar','胸椎':'Thorax','肩带':'Chest','颈椎':'Neck','枕骨':'Head',
 '左肩':'Shoulder.L','左肘':'Elbow.L','左腕':'Wrist.L','右肩':'Shoulder.R','右肘':'Elbow.R',
 '右腕':'Wrist.R','左耳':'Ear.L','右耳':'Ear.R','尾根':'Tail.00','尾尖':'Tail.06'
};
for(let k=1;k<6;k++)names['尾椎 '+k]='Tail.0'+k;
const find=n=>bones.findIndex(x=>x.name===n);
const rootIndex=find('骶骨');
function nearest(o){
 for(let p=o.parent;p;p=p.parent)if(p.isBone)return bones.indexOf(p);
 return rootIndex
}
const parents=bones.map((o,i)=>i===rootIndex?-1:nearest(o));
function anchor(i){
  // The webpage's small head offset is part of the skull's authoring pose.
  const o=bones[i].name==='枕骨'?model.face.g:bones[i];
  const m=o.matrixWorld.clone();for(let k=12;k<=14;k++)m.elements[k]*=meters;
  return m
}
function trs(i){
 const p=V(),q=new T.Quaternion(),s=V(),m=anchor(i);
 if(parents[i]>=0)m.premultiply(anchor(parents[i]).invert());
 m.decompose(p,q,s);
 return {translation:p.toArray(),rotation:q.normalize().toArray(),scale:s.toArray()}
}
for(let i=0;i<bones.length;i++)doc.nodes.push({name:names[bones[i].name],...trs(i)});
for(let i=0;i<parents.length;i++){
 if(parents[i]<0)doc.scenes[0].nodes.push(i);
 else (doc.nodes[parents[i]].children??=[]).push(i)
}
const ibm=bones.flatMap((_,i)=>anchor(i).invert().toArray());
doc.skins.push({name:'Nuomi · 21 joints',joints:bones.map((_,i)=>i),skeleton:rootIndex,
  inverseBindMatrices:append(f32(ibm),5126,'MAT4',16)});
const spinal=['骶骨','腰椎','胸椎','肩带','颈椎','枕骨'].map(find);
const caudal=['尾根','尾椎 1','尾椎 2','尾椎 3','尾椎 4','尾椎 5','尾尖'].map(find);
const mtl=(name,r)=>add(doc.materials,{name,doubleSided:true,pbrMetallicRoughness:{
    baseColorFactor:[1,1,1,1],metallicFactor:0,roughnessFactor:r}});
const coat=mtl('Seal bicolour · vertex tint',.87),eyes=mtl('Blue iris · baked tint',.21),
      pad=mtl('Rose nose leather',.46),whiskers=mtl('Whiskers and lashes',.68);
const linear=x=>x<.04045?x/12.92:((x+.055)/1.055)**2.4;
const encoded=rgb=>rgb.map(x=>Math.round(255*clamp(linear(clamp(x)))));
function tint(o,i){
 const attrs=o.geometry.attributes;
 if(o.name==='cornea'){
   const u=attrs.uv.getX(i),v=attrs.uv.getY(i);
   const h=v*Math.pow(Math.max(0,1-u*u),.66),r=Math.hypot(u*1.29,h*.95);
   const fibers=.057*Math.sin(Math.atan2(h,u)*81+2.6*r);
   const c=blend(col(0x184781),col(0x7697b7),clamp(.51-h*.32+fibers));
   const outer=blend(c,col(0x17161a),smooth(.80,1.042,r));
   const dark=1-smooth(.548,.627,Math.hypot(u*1.44,h*.819));
   const pupil=blend(outer,col(0x090e15),dark);
   return encoded(blend(pupil,col(0xf8f6e8),1-smooth(.044,.15,Math.hypot(u+.17,h-.278))))
 }
 if(o.name==='鼻垫'){
    const u=Math.abs(attrs.uv.getX(i)),v=attrs.uv.getY(i);
    const w=(u-.643)/.185,slot=Math.hypot(w,(v-.039-.19*w+.16*w*w)/.151);
    return encoded(blend(col(0xd88e83),col(0x472626),1-smooth(.42,1.11,slot)))
 }
 if(attrs.color)return encoded([attrs.color.getX(i),attrs.color.getY(i),attrs.color.getZ(i)]);
 const c=o.material.color||new T.Color(.33,.29,.25);
 return [c.r,c.g,c.b].map(x=>Math.round(255*clamp(x)))
}
function isEye(o){
 return o.name==='cornea'||(o.parent===model.face.g&&o.geometry.attributes.position.count===110&&!o.frustumCulled)
}
function eyeId(o){
 return o.geometry.attributes.position.getX(0)<0?0:1
}
const closed=new Map();
model.pose(0,{...a,open:0});
model.cat.traverse(o=>{
 if(o.isMesh&&isEye(o))closed.set(o,o.geometry.attributes.position.array.slice())
});
model.pose(0,a);
const regions=new Map(),sides=[];
function region(name,material,eye=-1){
 if(!regions.has(name))regions.set(name,{name,material,eye,P:[],N:[],C:[],J:[],W:[],I:[],D:[]});
 return regions.get(name)
}
function meshRegion(o){
 if(isEye(o)){const s=eyeId(o);return region('Eye.'+(s?'R':'L'),eyes,s)}
 if(o.name==='鼻垫')return region('Nose',pad);
 const bone=bones[nearest(o)].name;
 if(['左耳','右耳'].includes(bone))return region('Pinna.'+(bone==='左耳'?'L':'R'),coat);
 if(bone==='枕骨'){
   if(o.material.isMeshBasicMaterial)return region('Muzzle and whiskers',whiskers);
   return region(o.name==='脸颊'?'Face':'Cheek and nape locks',coat)
 }
 if(bone.startsWith('左')||bone.startsWith('右'))return region('Forelimb.'+(bone.startsWith('左')?'L':'R'),coat);
 if(o.userData.skin?.palette.length===7)return region('Plume',coat);
 if(o.name==='背部')return region('Saddle',coat);
 if(o.name==='围脖')return region('Chest',coat);
 if(o.name==='丝绒层')return region('Long guard coat',coat);
 return region('Hindquarters',coat)
}
const point=V(),normal=V(),delta=V();
model.cat.traverse(o=>{
 if(!o.isMesh)return;
 const g=o.geometry,oData=o.userData.skin;
 if(!g.attributes.normal)g.computeVertexNormals();
 const attr=g.attributes;
 const idx=g.index?.array||Uint32Array.from({length:attr.position.count},(_,i)=>i);
 const base=g.userData.baseCount??idx.length;
 const step=g.userData.fibreStride?(g.userData.fibreStride/2-1)*6:9;
 const nrm=new T.Matrix3().getNormalMatrix(o.matrixWorld);
 const rigid=nearest(o);
 const map=oData?.palette.length===7?caudal:spinal;
 const out=meshRegion(o);
 const used=new Map();
 function vertex(i){
   if(used.has(i))return used.get(i);
   const id=out.P.length/3;used.set(i,id);
   point.fromBufferAttribute(attr.position,i).applyMatrix4(o.matrixWorld).multiplyScalar(meters);
   normal.fromBufferAttribute(attr.normal,i).applyMatrix3(nrm);
   if(normal.lengthSq()<1e-8)normal.set(0,0,1);else normal.normalize();
   out.P.push(point.x,point.y,point.z);
   out.N.push(normal.x,normal.y,normal.z);out.C.push(...tint(o,i),255);
   if(out.eye!==-1){
     delta.fromArray(closed.get(o),i*3).applyMatrix4(o.matrixWorld).multiplyScalar(meters).sub(point);
     out.D.push(delta.x,delta.y,delta.z)
   }
   if(oData){
      const bone=oData.weights[i*2],fraction=Math.round(255*oData.weights[i*2+1]);
      out.J.push(map[bone],map[bone+1],0,0);out.W.push(255-fraction,fraction,0,0)
   }else{
      out.J.push(rigid,0,0,0);out.W.push(255,0,0,0)
   }
   return id
 }
 for(let i=0;i<base;i++)out.I.push(vertex(idx[i]));
 // Keep complete fibres, never isolated triangles from a larger ribbon.
 for(let i=base;i+step<=idx.length;i+=step*skip)
    for(let j=0;j<step;j++)out.I.push(vertex(idx[i+j]))
});
let vertexCount=0,triangleCount=0;
for(const o of regions.values()){
 if(!o.I.length)continue;
 const small=o.P.length/3<65535;
 if(!o.P.every(Number.isFinite)||o.J.some(i=>i<0||i>=21))throw Error('Invalid skin');
 vertexCount+=o.P.length/3;triangleCount+=o.I.length/3;
 const primitive={
   ...common,material:o.material,
   attributes:{
    POSITION:positions(o.P),
    NORMAL:append(f32(o.N),5126,'VEC3',3,34962),
    COLOR_0:append(Uint8Array.from(o.C),5121,'VEC4',4,34962,true),
    JOINTS_0:append(Uint8Array.from(o.J),5121,'VEC4',4,34962),
    WEIGHTS_0:append(Uint8Array.from(o.W),5121,'VEC4',4,34962,true)
   },
   indices:append(small?Uint16Array.from(o.I):Uint32Array.from(o.I),small?5123:5125,'SCALAR',1,34963)
 };
 const mesh={name:o.name,primitives:[primitive]};
 if(o.eye>=0){
   primitive.targets=[{POSITION:positions(o.D)}];mesh.weights=[0];mesh.extras={targetNames:['Blink']}
 }
 const node=add(doc.nodes,{name:o.name,mesh:add(doc.meshes,mesh),skin:0});
 doc.scenes[0].nodes.push(node);
 if(o.eye>=0)sides[o.eye]=node
}
// Retain five independent gestures, including eyelid shape keys and the
// compensated elbow rotation. Tracks without changes are omitted.
for(const [part,ticks] of [['ear',37],['cheek',48],['back',55],['paw',35],['tail',58]]){
 const live=reactions();live.tap({part,side:part==='tail'?1:-1},0);
 const times=[],frames=[],blinks=[[],[]];
 const clip={name:part,samplers:[],channels:[]};
 for(let j=0;j<=ticks;j++){
   const t=j/24,r=live.sample(t,false);
   model.pose(0,{...a,response:r});
   times.push(t);frames.push(bones.map((_,i)=>trs(i)));
   for(let k=0;k<2;k++)blinks[k].push(clamp(.914*r.rub+r.wink[k]))
 }
 const input=append(f32(times),5126,'SCALAR',1,0,false,true);
 function track(node,path,items,dim,count){
   const output=append(f32(items),5126,dim,count);
   const sampler=add(clip.samplers,{input,output,interpolation:'LINEAR'});
   clip.channels.push({sampler,target:{node,path}})
 }
 for(let i=0;i<bones.length;i++)for(const [key,size] of [['translation',3],['rotation',4],['scale',3]]){
   const data=frames.flatMap(frame=>frame[i][key]);
   if(!data.some((v,j)=>Math.abs(v-data[j%size])>1e-5))continue;
   if(size===4)for(let k=4;k<data.length;k+=4){
     let d=0;for(let j=0;j<4;j++)d+=data[k+j]*data[k+j-4];
     if(d<0)for(let j=0;j<4;j++)data[k+j]*=-1
   }
   track(i,key,data,'VEC'+size,size)
 }
 for(let i=0;i<2;i++)if(blinks[i].some(x=>x>.001))track(sides[i],'weights',blinks[i],'SCALAR',1);
 doc.animations.push(clip)
}
doc.buffers=[{byteLength:total}];
const js=Buffer.from(JSON.stringify(doc),'utf8');
const json=Buffer.concat([js,Buffer.alloc((4-js.length%4)%4,32)]);
const header=Buffer.alloc(20);
header.writeUInt32LE(0x46546c67,0);header.writeUInt32LE(2,4);
header.writeUInt32LE(28+json.length+total,8);
header.writeUInt32LE(json.length,12);header.writeUInt32LE(0x4e4f534a,16);
const second=Buffer.alloc(8);
second.writeUInt32LE(total,0);second.writeUInt32LE(0x004e4942,4);
fs.mkdirSync(path.dirname(output),{recursive:true});
fs.writeFileSync(output,Buffer.concat([header,json,second,...bytes]));
console.log(JSON.stringify({output,vertexCount,triangleCount,meshes:doc.meshes.length,joints:bones.length,
  clips:doc.animations.map(a=>a.name),eyelids:sides.length,bytes:fs.statSync(output).size}))
