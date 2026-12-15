// Numerical regression on the production skeleton. No browser or graphics API.
import assert from 'node:assert/strict';
import * as T from 'three';
import { makeCat } from '../src/cat.js';
import { V } from '../src/geometry.js';
import { reactions,rest } from '../src/reactions.js';
import { picking } from '../src/picking.js';
const scene=new T.Scene();
const m=makeCat(scene,.035);
const a={nap:0,pet:0,knead:0,stretch:0,play:{reach:0,side:1},open:1,tx:0,ty:0,flick:[0,0],stim:0,motion:1,response:rest()};
const bones=[];
m.cat.traverse(b=>{if(b.isBone)bones.push(b)});
assert.equal(bones.length,21);
const get=name=>m.cat.getObjectByName(name).getWorldPosition(V());
m.pose(0,a);
const origin=get('枕骨'),L=get('左腕'),R=get('右腕'),tip=get('尾尖');
let rise=0,lift=0,turn=0,tail=0,displacement=0;
for(const part of ['ear','cheek','back','paw','tail']){
  const events=reactions(),s={part,side:-1};
  events.tap(s,0);let prior=null;
  for(let j=0;j<=192;j++){
    const t=j/64,r=events.sample(t,false);
    if(j===17){
      events.tap(s,t);
      assert.deepEqual(r,events.sample(t,false),'a repeated tap introduced a reset')
    }
    m.pose(0,{...a,response:r});
    const head=get('枕骨');
    if(prior)displacement=Math.max(displacement,head.distanceTo(prior));
    prior=head;
    if(part==='back')rise=Math.max(rise,head.y-origin.y);
    if(part==='paw')lift=Math.max(lift,get('左腕').y-L.y);
    if(part==='tail')tail=Math.max(tail,get('尾尖').distanceTo(tip));
    if(part==='ear')turn=Math.max(turn,Math.abs(m.face.ears[0].rotation.z));
    if(part!=='back')assert(get('右腕').distanceTo(R)<1e-5,'planted wrist slipped');
    if(part!=='paw'&&part!=='back')assert(get('左腕').distanceTo(L)<1e-5);
    for(const b of bones)assert(b.matrixWorld.elements.every(Number.isFinite),b.name);
  }
  assert(get('枕骨').distanceTo(origin)<1e-5,'head failed to settle');
  assert(get('左腕').distanceTo(L)<1e-5,'paw failed to settle')
}
assert(rise>.085&&lift>.25&&turn>.55&&tail>.22&&displacement<.09);
console.log('PASS: 21 articulated bones, repeated taps, planted wrists, recovery.',{rise,lift,turn,tail,displacement});
const cam=new T.PerspectiveCamera(29,1360/940,.05,60);
const clip={getBoundingClientRect:()=>({left:0,top:0,width:1360,height:940})};
const pointer=picking(scene,cam,clip);

const target=V(0,.934,.292);
for(const angle of [-.92,-.55,0,.52,.86]){
  cam.position.copy(target).add(V(Math.sin(angle)*7.302,.969,Math.cos(angle)*7.302));
  cam.lookAt(target);cam.updateMatrixWorld();
  const pos=m.face.ears[0].localToWorld(V(-.136,.304,.032)).project(cam);
  const hit=pointer.hit((1+pos.x)*680,(1-pos.y)*470);
  assert.equal(hit?.part,'ear','ear not picked at '+angle);
  assert.equal(hit.side,-1);
  const cheek=m.face.g.localToWorld(V(-.17,-.085,.463)).project(cam);
  assert.equal(pointer.hit(680*(1+cheek.x),470*(1-cheek.y))?.part,'cheek')
}
console.log('PASS: same ear and face tracked over five camera angles.');
