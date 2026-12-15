// The sound of purring is made from filtered air and a slow amplitude
// envelope. Everything is synthesised locally, and is silent until opted in.
export function sound(){
 let ctx,bus,purr,tick,enabled=false,noise;
 function init(){
   const Audio=window.AudioContext||window.webkitAudioContext;
   if(!Audio)return false;
   ctx=new Audio();bus=ctx.createGain();bus.gain.value=.23;bus.connect(ctx.destination);
   noise=ctx.createBuffer(1,ctx.sampleRate*3,ctx.sampleRate);
   const raw=noise.getChannelData(0);
   for(let j=0;j<raw.length;j++)raw[j]=Math.random()*2-1;
   const air=ctx.createBufferSource();air.buffer=noise;air.loop=true;
   const low=ctx.createBiquadFilter();low.type='lowpass';low.frequency.value=236;
   const breath=ctx.createGain();breath.gain.value=.65;
   tick=ctx.createOscillator();tick.type='sine';tick.frequency.value=25.8;
   const tremolo=ctx.createGain();tremolo.gain.value=.67;tick.connect(tremolo).connect(breath.gain);
   purr=ctx.createGain();purr.gain.value=0;
   air.connect(low).connect(breath).connect(purr).connect(bus);air.start();tick.start();
   return true
 }
 async function toggle(){
  try{
   if(!ctx&&!init())return false;
   await ctx.resume();enabled=!enabled;
   bus.gain.setTargetAtTime(enabled?.26:0,ctx.currentTime,.044);if(enabled)chirp('hello');
   return enabled
  }catch{enabled=false;return false}
 }
 function chirp(kind){
  if(!enabled||!ctx)return;
  const now=ctx.currentTime;
  const tone=ctx.createOscillator(),level=ctx.createGain();
  tone.type='sine';let base=kind==='play'?673:kind==='nap'?318:466;
  tone.frequency.setValueAtTime(base,now);
  tone.frequency.exponentialRampToValueAtTime(base*1.24,now+.079);
  tone.frequency.exponentialRampToValueAtTime(base*.895,now+.242);
  level.gain.setValueAtTime(0,now);level.gain.linearRampToValueAtTime(.131,now+.041);level.gain.exponentialRampToValueAtTime(.0004,now+.286);
  tone.connect(level).connect(bus);tone.start(now);tone.stop(now+.31)
 }
 function mix(t,cuddle){
   if(!enabled||!ctx)return;
   purr.gain.setTargetAtTime((.19+cuddle*1.41)*(.71+.267*Math.sin(t*5.26)),ctx.currentTime,.111);
   tick.frequency.setTargetAtTime(25.2+.9*Math.sin(t*5.26),ctx.currentTime,.07)
 }
 function visibility(){if(ctx&&enabled){if(document.hidden)ctx.suspend().catch(()=>{});else ctx.resume().catch(()=>{})}}
 return {toggle,chirp,mix,visibility,get on(){return enabled}}
}
