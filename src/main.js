import {world} from './world.js';
import {reactions,rest} from './reactions.js';
const touches=reactions();
import {fallback} from './fallback.js';
import {sound} from './chimes.js';
import {background} from './grove.js';
import {TAU,clamp,lerp,smooth} from './geometry.js';

const $=id=>document.getElementById(id);
const $act=[...document.querySelectorAll('[data-act]')];
const steps=$act.map(n=>n.dataset.act);
const media=window.matchMedia('(prefers-reduced-motion: reduce)');
const touch=window.matchMedia('(pointer: coarse)').matches;
const ambient=sound();
let bg=background(),scene=null;
let reduced=$('reduce').checked=media.matches;
// The drawing and the colour view share a live camera and pose. The clock
// starts after geometry construction, so even a cached launch shows each step.
const INTRO_SECONDS=3.5;
let phase=1,introAt=null,lastStage='',pins=false;
function stage(next){
 if(lastStage===next)return;
 lastStage=next;document.body.dataset.stage=next;
 const label={plot:'苔枝 · 起稿',lines:'糯米 · 线稿',tint:'森林 · 着色',ink:'线稿模式',colour:''};
 $('chapter').textContent=label[next]||'';
 $('ink').setAttribute('aria-pressed',String(next==='ink'));
 $('ink').querySelector('span').textContent=next==='ink'?'实景':'线稿';
}
function introTick(){
 if(introAt===null)return;
 phase=clamp((clock-introAt)/INTRO_SECONDS);
 if(phase>=1){finishIntro();return}
 stage(phase<.182?'plot':phase<.536?'lines':'tint');
 dirty=true
}
function beginIntro(){
 if(scene?.mode!=='3d')return;
 menu(false);touches.clear();clearRings();act('');point.ts=-55;
 pins=false;introAt=clock;phase=.028;stage('plot');dirty=true
}
function finishIntro(){
 pins=false;introAt=null;phase=1;stage('colour');dirty=true
}
function toggleInk(){
 if(scene?.mode!=='3d')return;
 if(pins){finishIntro();announce();return}
 pins=true;introAt=null;phase=.477;stage('ink');dirty=true;
 if(action==='play')act('');
 announce('线稿模式 · 拖动可环视，按 B 回到实景',2)
}
$('replay').onclick=beginIntro;$('ink').onclick=toggleInk;
$('hold').onclick=toggleInk;$('skip').onclick=finishIntro;
let action='',started=0,clock=0,t=0,dirty=true,toastUntil=0,reducedChanged=false;
let then=performance.now(),raf=0;
const pressed=new Map();
let active=null,basePinch=null,point={x:0,y:0,ts:-90};
const home={yaw:.002,pitch:.132,zoom:1};
let camera={...home},goal={...home};
let age=0,reachAt=-5;
const pose={response:rest(),nap:0,pet:0,knead:0,stretch:0,open:1,tx:0,ty:0,flick:[0,0],play:{side:1,reach:0},stim:0,motion:1};
function hint(){
 if(!scene)return '';
 const is2d=scene.mode==='2d';
 switch(action){
  case 'pet':return ambient.on?'咕噜，咕噜……':'糯米蹭了蹭你的手';
  case 'play':return '移动'+(touch?'手指':'鼠标')+'逗它扑蝶 · 再点一次收起';
  case 'knead':return '左一下，右一下，踩出一块小面团';
  case 'stretch':return '爪尖往前伸，尾巴翘起来';
  case 'nap':return '嘘，糯米睡着了 · 轻碰它唤醒';
  default:return is2d?'轻点猫咪 · 插画模式':touch?'点点耳朵、脸颊或尾巴 · 拖动环视':'点一下耳朵、脸颊、后背或尾巴 · 拖动环视'
 }
}
function announce(msg=null,sec=0){
 $('hint').textContent=msg||hint();toastUntil=sec?clock+sec:0;dirty=true
}
function act(next,{repeat=false,quiet=false}={}){
 if(next){touches.clear();clearRings()}
 if(next&&(introAt!==null||(next==='play'&&pins)))finishIntro();
 if(action===next&&!repeat&&['play','nap','knead'].includes(next))next='';
 action=next;started=clock;age=0;
 if(next==='play'){reset(false);point.ts=-55;reachAt=-55}
 if(next==='nap')point.ts=-55;
 if(next&&next!=='pet'&&!quiet)ambient.chirp(next);
 for(const button of $act)button.setAttribute('aria-pressed',String(button.dataset.act===next));
 document.body.dataset.action=next||'idle';
 announce()
}
function reset(confirm=true){
 goal={...home};goal.yaw+=Math.round((camera.yaw-home.yaw)/TAU)*TAU;
 $('zoom').value=100;dirty=true;point.ts=-55;
 if(confirm)announce('已回到正面',1.2)
}
function zoomTo(x){
 goal.zoom=clamp(x,.78,1.45);$('zoom').value=Math.round(goal.zoom*100);dirty=true
}
function menu(open=true){
 $('options').hidden=!open;$('settings').setAttribute('aria-expanded',String(open));
 if(open)$('close').focus({preventScroll:true})
}
function immersive(active){
 document.body.classList.toggle('clean',active);
 $('clean').setAttribute('aria-pressed',String(active));
 $('clean').setAttribute('aria-label',active?'退出全屏':'全屏欣赏');
 $('clean').title=active?'退出全屏 (F)':'全屏欣赏 (F)';
 menu(false)
}
async function toggleView(){
 const enter=!document.body.classList.contains('clean');
 immersive(enter);
 try{
   if(enter&&document.fullscreenEnabled)await document.documentElement.requestFullscreen();
   else if(!enter&&document.fullscreenElement)await document.exitFullscreen()
 }catch{/* CSS clean view also works in browsers without fullscreen permission. */}
}
document.addEventListener('fullscreenchange',()=>immersive(!!document.fullscreenElement));
for(const button of $act)button.addEventListener('click',()=>{menu(false);act(button.dataset.act)});
$('settings').onclick=()=>menu($('options').hidden);
$('close').onclick=()=>{menu(false);$('settings').focus()};
$('reset').onclick=()=>reset();
$('clean').onclick=toggleView;
$('sound').onclick=async()=>{
 const before=ambient.on,on=await ambient.toggle();
 $('sound').setAttribute('aria-pressed',String(on));
 $('sound').setAttribute('aria-label',on?'静音':'开启声音');
 $('sound').title=on?'静音 (M)':'开启声音 (M)';
 announce(on?'已开启声音，摸摸糯米听呼噜声':before?'已静音':'浏览器未允许播放声音',2.4)
};
function setMotion(v){if(v&&introAt!==null)finishIntro();reduced=v;$('reduce').checked=v;dirty=true}
$('reduce').onchange=()=>{reducedChanged=true;setMotion($('reduce').checked)};
media.addEventListener?.('change',e=>{if(!reducedChanged)setMotion(e.matches)});
$('zoom').oninput=()=>zoomTo(+$('zoom').value/100);
document.addEventListener('pointerdown',e=>{if(!$('options').contains(e.target)&&!$('settings').contains(e.target))menu(false)});
let lastContact=-50;
function respond(where,e){
 if(!where)return;
 if(introAt!==null)finishIntro();
 const woke=action==='nap';
 if(woke||action==='pet'||action==='knead'||action==='stretch')act('');
 point.ts=-55;
 const seq=touches.tap(where,clock);
 const {part,side}=where;
 const names={ear:'耳朵动了动，糯米歪头听你',cheek:'糯米眯起眼，靠过来蹭了蹭',
     back:'抬起头，再把前爪往前伸',paw:'轻轻碰一下，糯米也伸出了爪',tail:'尾巴轻扫，糯米回头看了看'};
 document.body.dataset.contact=part;
 document.body.dataset.side=side<0?'left':'right';
 document.body.dataset.contacts=seq;
 announce((woke?'醒啦 · ':'')+names[part],1.86);
 if(ambient.on&&clock-lastContact>.39&&['ear','paw','tail'].includes(part))ambient.chirp(part);
 lastContact=clock;
 const mark=document.createElement('i');
 mark.className='contact';mark.setAttribute('aria-hidden','true');
 mark.style.left=e.clientX+'px';mark.style.top=e.clientY+'px';
 document.body.append(mark);
 // The ring is feedback only, never the hit target. Its clock follows the pose.
 rings.push({mark,born:clock,quiet:reduced});
 dirty=true
}
const rings=[];
function clearRings(){for(const {mark} of rings)mark.remove();rings.length=0}
function drawRings(){
 for(let i=rings.length-1;i>=0;i--){
   const {mark,born,quiet}=rings[i],x=(clock-born)/(quiet?.23:.462);
   if(x>=1){mark.remove();rings.splice(i,1);continue}
   const scale=quiet?.65:.45+1.37*(1-(1-x)**3);
   mark.style.opacity=String(.93*(1-x*x));
   mark.style.transform='translate(-50%,-50%) scale('+scale+')';
 }
}
function bind(canvas){
 const dist=()=>{const [a,b]=[...pressed.values()];return Math.hypot(a.x-b.x,a.y-b.y)};
 function pos(e){
   point.x=clamp((e.clientX/innerWidth-.5)*2,-1,1);
   point.y=clamp((.478-e.clientY/innerHeight)*2,-1,1);
   point.ts=clock;dirty=true
 }
 function pastSlop(e){
   return Math.hypot(e.clientX-active.x,e.clientY-active.y)>active.slop
 }
 canvas.addEventListener('pointerdown',e=>{
   if(e.button!==0&&e.button!==2)return;
   try{canvas.setPointerCapture(e.pointerId)}catch{/* already cancelled */}
   pressed.set(e.pointerId,{x:e.clientX,y:e.clientY});
   if(pressed.size>1){
     if(pressed.size===2)basePinch={distance:Math.max(8,dist()),zoom:goal.zoom};
     active=null;return
   }
   // Resolve the touched anatomy now, while it is still under the finger.
   // Commit only after an unambiguous primary release, never on down.
   const kind=e.button===2?'rotate':action==='play'?'toy':'candidate';
   const over=kind==='rotate'?null:scene.hit(e.clientX,e.clientY,e.pointerType==='touch'?7:3);
   active={x:e.clientX,y:e.clientY,yaw:goal.yaw,pitch:goal.pitch,id:e.pointerId,
     kind,over,dragged:false,slop:e.pointerType==='touch'?10:6};
   if(kind==='toy')pos(e)
 });
 canvas.addEventListener('pointermove',e=>{
   if(pressed.has(e.pointerId))pressed.set(e.pointerId,{x:e.clientX,y:e.clientY});
   if(pressed.size===2&&basePinch){zoomTo(basePinch.zoom*dist()/basePinch.distance);return}
   if(active&&active.id===e.pointerId){
     if(pastSlop(e))active.dragged=true;
     if(active.kind==='toy'){pos(e);return}
     if(!active.dragged)return;
     active.kind='rotate';
     goal.yaw=active.yaw-(e.clientX-active.x)*4.75/innerWidth;
     goal.pitch=clamp(active.pitch+(e.clientY-active.y)*2.58/innerHeight,-.014,.868);
     point.ts=-99;dirty=true
   }else if(!pressed.size&&e.pointerType!=='touch'){
     if((!reduced&&introAt===null&&clock-lastContact>.462)||action==='play')pos(e);
     canvas.style.cursor=action==='play'?'crosshair':scene.hit(e.clientX,e.clientY)?'pointer':'grab'
   }
 });
 function release(e){
   const tracked=pressed.delete(e.pointerId);
   if(pressed.size<2)basePinch=null;
   if(active?.id!==e.pointerId)return;
   const tap=tracked&&e.type==='pointerup'&&e.button===0&&active.kind!=='rotate'&&
      !active.dragged&&!pastSlop(e)&&!pressed.size&&active.over;
   active=null;
   if(tap)respond(tap,e)
 }
 for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,release);
 function abort(){pressed.clear();basePinch=null;active=null}
 window.addEventListener('blur',abort);
 document.addEventListener('visibilitychange',()=>{if(document.hidden)abort()});
 canvas.addEventListener('contextmenu',e=>e.preventDefault());
 canvas.addEventListener('dblclick',e=>{if(!scene.hit(e.clientX,e.clientY)&&action!=='play'&&clock-lastContact>.4)reset()});
 canvas.addEventListener('wheel',e=>{e.preventDefault();zoomTo(goal.zoom*Math.exp(-clamp(e.deltaY,-110,110)*.00142))},{passive:false})
}
window.addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey||e.isComposing)return;
 if(e.key==='Escape'){
   if(introAt!==null||pins){finishIntro();announce();return}
   if(!$('options').hidden){menu(false);$('settings').focus()}
   else if(document.body.classList.contains('clean'))toggleView();
   else{touches.clear();clearRings();act('')}
   return
 }
 if(e.target.tagName==='INPUT')return;
 const key=e.key.toLowerCase();
 if(key===' '&&e.target.closest('button'))return;
 if(key===' '){e.preventDefault();if(!e.repeat)act('pet');return}
 if('12345'.includes(key)&&key.length===1&&!e.repeat)act(steps[+key-1]);
 if(key==='i'&&!e.repeat)beginIntro();
 if(key==='b'&&!e.repeat)toggleInk();
 if(key==='r')reset();
 if(key==='f'&&!e.repeat){if(introAt!==null)finishIntro();toggleView()}
 if(key==='m'&&!e.repeat)$('sound').click();
 if(key==='='||key==='+')zoomTo(goal.zoom+.06);
 if(key==='-')zoomTo(goal.zoom-.06);
 if(key==='arrowleft'||key==='arrowright'){goal.yaw+=key==='arrowleft'?-.229:.229;dirty=true;e.preventDefault()}
 if(key==='arrowup'||key==='arrowdown'){goal.pitch=clamp(goal.pitch+(key==='arrowup'?.074:-.074),-.014,.868);dirty=true;e.preventDefault()}
});
function wave(x,centre,width){const u=Math.abs(x-centre)/width;return u>1?0:.5+.5*Math.cos(u*Math.PI)}
const trans=(value,target,rate,dt)=>Math.abs(value-target)<.001?target:lerp(value,target,1-Math.exp(-rate*dt));
const idlePose=rest();
function step(dt){
 clock+=dt;age=clock-started;introTick();
 const a=pose;
 if(touches.active){a.response=touches.sample(clock,reduced);dirty=true}
 else if(a.response!==idlePose){a.response=idlePose;dirty=true}
 drawRings();
 if(toastUntil&&clock>toastUntil)announce();
 if((action==='pet'&&age>1.79)||(action==='stretch'&&age>3.41)||(action==='knead'&&age>6.83))act('');
 const animated=!reduced||action==='stretch'||action==='knead'||action==='play';
 if(animated)t+=dt;
 a.motion=reduced?0:1;
 const rate=reduced?42:7.2;
 a.nap=trans(a.nap,action==='nap'?1:0,reduced?37:3.6,dt);
 a.pet=trans(a.pet,action==='pet'?1:0,rate,dt);
 a.knead=trans(a.knead,action==='knead'?1:0,rate,dt);
 a.stim=trans(a.stim,action==='play'?1:0,rate,dt);
 const reach=action==='stretch'?smooth(0,.735,age)*(1-smooth(2.25,3.31,age)):0;
 a.stretch=trans(a.stretch,reach,12,dt);
 let tx=0,ty=0;
 if(action==='play'){
   const manual=clock-point.ts<3.12;
   tx=manual?clamp(point.x*1.45+.16,-.94,1):.244+.536*Math.sin(t*1.917+.32);
   ty=manual?clamp(point.y*1.74-.128,-.85,.80):-.061+.52*Math.cos(t*2.537+.084);
   if(ty<-.31&&clock-reachAt>1.14){reachAt=clock;a.play.side=tx<-.04?-1:1}
 }else if(action==='pet'){tx=Math.sin(t*3.24)*.108;ty=.195}
 else if(action==='knead'){tx=.075*Math.sin(t*3.1);ty=-.295}
 else if(action==='stretch'){ty=-.125}
 else if(!action&&!reduced){
   const focus=(1-smooth(2.2,4.3,clock-point.ts));
   tx=lerp(.066*Math.sin(t*.75)+.176*wave(t%13.2,8.6,1.49),point.x*.74,focus);
   ty=lerp(.063*Math.sin(t*.734)+.121*wave(t%11.642,5.4,1.32),point.y*.796,focus)
 }
 a.tx=trans(a.tx,tx,action==='play'?7.91:5.8,dt);
 a.ty=trans(a.ty,ty,action==='play'?7.91:5.8,dt);
 a.play.reach=a.stim*wave(clock-reachAt,.342,.331);
 const blink=reduced?0:Math.max(wave(t%8.79,4.21,.178),wave(t%8.79,7.396,.182),wave(t%17.58,7.769,.11));
 const drowsy=reduced||action||touches.active?0:.152*wave(t%12.71,9.31,.821);
 const close=Math.max(blink,drowsy,a.nap*1.54,a.pet*(.897+.153*Math.sin(t*3.7)),a.knead*.447,a.stretch*1.61);
 a.open=clamp(1-close);
 a.flick=[wave(t%7.1,1.26,.18)+.31*wave(t%7.1,1.59,.109),wave(t%6.1,3.67,.15)];
 for(const k of Object.keys(goal))camera[k]=reduced?goal[k]:trans(camera[k],goal[k],active?19:8,dt);
 ambient.mix(t,Math.max(a.pet,a.knead*.74,a.nap*.85,a.response.purr));
 const changed=dirty||animated||Math.abs(a.nap-(action==='nap'?1:0))>.001||Math.abs(a.pet-(action==='pet'?1:0))>.001||a.knead>0||a.stim>0||a.stretch>0;
 if(changed){
   bg(camera.yaw,camera.pitch,t);scene.draw(t,a,camera,phase);dirty=false
 }

}
function tick(now){
 if(document.hidden)return;
 const dt=clamp((now-then)/1000,0,.127);then=now;
 step(dt);raf=requestAnimationFrame(tick)
}
document.addEventListener('visibilitychange',()=>{
 ambient.visibility();cancelAnimationFrame(raf);
 if(!document.hidden&&scene){dirty=true;then=performance.now();raf=requestAnimationFrame(tick)}
});
window.addEventListener('resize',()=>{clearRings();if(scene){scene.resize();dirty=true}});
async function start(force2D=false){
 cancelAnimationFrame(raf);
 const canvas=$('view');let next;
 try{
   if(force2D)throw Error('2d');
   next=world(canvas);
   phase=reduced?1:.028;
   next.draw(0,pose,camera,phase);
   canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();start(true)},{once:true})
 }catch(error){
   next=await fallback(canvas);
   $('manual').textContent='当前使用插画模式。点耳朵、脸颊、后背、爪子或尾巴会触发不同的回应。拖动体验景深位移。';
   next.draw(0,pose,camera)
 }
 scene=next;
 bind(scene.canvas);document.body.dataset.ready=scene.mode;
 act('');
 if(!reduced&&scene.mode==='3d')beginIntro();else finishIntro();
 then=performance.now();raf=requestAnimationFrame(tick)
}
requestAnimationFrame(()=>requestAnimationFrame(()=>start().catch(()=>{
 $('loading').textContent='暂时无法显示画面，请用新版 Edge 或 Chrome 重新打开。'
})));
