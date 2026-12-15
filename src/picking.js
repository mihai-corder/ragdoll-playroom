import * as T from 'three';
import {V} from './geometry.js';
export function target(mesh,part,side=0,pad=.025){
 mesh.userData.contact={part,side,pad};return mesh
}

// Ray-test the *current* coat, not a projected circle or a static screen box.
// Retain just the indexed base triangles. Fine individual hairs are replaced
// by a tiny normal offset fitted to the coat; the bark can occlude a far paw.
export function picking(scene,camera,dom){
 const picker=new T.Raycaster(),ndc=new T.Vector2();
 const material=new T.MeshBasicMaterial({side:T.DoubleSide});
 const list=[],updates=[],results=[];
 const A=V(),B=V(),pos=V(),inv=new T.Matrix4();
 let dirty=true;
 scene.traverse(mesh=>{
   const meta=mesh.userData.contact;
   if(!meta)return;
   const src=mesh.geometry;
   const index=src.index.array.subarray(0,src.userData.baseCount);
   let n=0;
   for(const v of index)n=Math.max(n,v+1);
   if(!n)return;
   const geometry=new T.BufferGeometry();
   const coords=new Float32Array(n*3);
   const rest=new Float32Array(n*3);
   const normals=src.attributes.normal.array;
   const p=src.attributes.position.array;
   for(let i=0;i<n*3;i++)rest[i]=coords[i]=p[i]+meta.pad*normals[i];
   geometry.setAttribute('position',new T.BufferAttribute(coords,3));
   geometry.setIndex(new T.BufferAttribute(index,1));
   const proxy=new T.Mesh(geometry,material);
   proxy.matrixAutoUpdate=false;
   proxy.matrixWorld=mesh.matrixWorld;
   proxy.userData.contact=meta;
   geometry.computeBoundingSphere();geometry.computeBoundingBox();
   list.push(proxy);
   const skin=mesh.userData.skin;
   if(!skin)return;
   updates.push(()=>{
      const {weights,palette}=skin;
      for(let i=0;i<n;i++){
        const b=weights[2*i],w=weights[2*i+1];
        A.fromArray(rest,i*3);B.copy(A);
        A.applyMatrix4(palette[b]).lerp(B.applyMatrix4(palette[b+1]),w).toArray(coords,i*3)
      }
      geometry.computeBoundingSphere();geometry.computeBoundingBox()
   })
 });
 function ray(x,y,w,h){
   ndc.set(2*x/w-1,1-2*y/h);picker.setFromCamera(ndc,camera);
   results.length=0;picker.intersectObjects(list,false,results);
   const nearest=results[0];
   if(!nearest)return null;
   const {part,side}=nearest.object.userData.contact;
   if(part==='branch')return null;
   pos.copy(nearest.point);
   pos.applyMatrix4(inv.copy(nearest.object.matrixWorld).invert());
   return {part,side:side||(pos.x<0?-1:1)}
 }
 function hit(clientX,clientY,radius=0){
   if(dirty){for(const f of updates)f();dirty=false}
   const rect=dom.getBoundingClientRect();
   const x=clientX-rect.left,y=clientY-rect.top;
   const check=(dx,dy)=>ray(x+dx,y+dy,rect.width,rect.height);
   const exact=check(0,0);
   if(exact||!radius)return exact;
   return check(0,radius)||check(-radius,0)||check(radius,0)||check(0,-radius)
 }
 return {hit,dirty(){dirty=true}}
}
