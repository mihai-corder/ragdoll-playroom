// Independent tap voices, in seconds. No voice can rewind a previous motion.
// The brief catch, delayed weight transfer and slower return use separate
// envelopes, so a second contact blends into the first instead of snapping.
import {clamp, smooth} from './geometry.js';
const pair=()=>[0,0];
const soft=x=>Math.tanh(x*1.24)/.89;
export function rest(){
 return {ear:pair(),swivel:pair(),wink:pair(),paw:pair(),toes:pair(),
         spine:pair(),wave:Array(7).fill(0),gaze:0,up:0,tilt:0,
         rub:0,lean:0,brush:0,lift:0,lookBack:0,arch:0,reach:0,purr:0,alert:0}
}
export function reactions(){
 let events=[],serial=0;
 function tap({part,side},time){
   const previous=events[events.length-1];
   const repeat=previous&&previous.part===part&&previous.side===side&&time-previous.time<.41;
   // A later attack never replaces the earlier recovery. Interleave the
   // reflexes even if two events land between the same two rendered frames.
   let attack=repeat?Math.max(time,Math.min(time+.14,previous.time+.092)):time;
   events.push({part,side,time:attack,gain:repeat?.68:1,parity:++serial%2});
   if(events.length>20)events.shift();
   return serial
 }
 function sample(time,quiet){
   const r=rest();
   events=events.filter(e=>time-e.time<2.54);
   for(const e of events){
     const t=time-e.time,s=e.side,i=s>0?1:0,j=1-i;
     if(t<0)continue;
     function arc(a,b,c,d){
       return e.gain*smooth(a,b,t)*(1-smooth(c,d,t))
     }
     if(quiet){
       // User-invoked, low-amplitude, held poses. No repetitive twitch.
       const h=arc(0,.14,.52,.88);
       if(e.part==='ear'){r.ear[i]+=.37*h;r.tilt+=.24*s*h}
       if(e.part==='cheek'){r.rub+=.52*h;r.lean+=.28*s*h}
       if(e.part==='back'){r.lift+=.29*h;r.arch+=.29*h}
       if(e.part==='tail'){r.lookBack+=.19*h;r.wave[1]+=.35*h}
       if(e.part==='paw'){r.paw[i]+=.32*h;r.toes[i]+=.21*h}
       continue
     }
     switch(e.part){
      case 'ear':{
       const tent=arc(0,.102,.131,.283),echo=arc(.229,.311,.341,.528);
       r.ear[i]+=1.28*tent+.58*echo;
       r.swivel[i]+=arc(.024,.167,.293,.89)-.157*arc(.834,.962,1,1.226);
       r.ear[j]+=.21*arc(.113,.236,.249,.526);
       r.wink[i]+=.52*arc(.02,.138,.15,.31);
       r.wink[j]+=.21*arc(.04,.144,.17,.282);
       r.tilt+=s*(.83*arc(.036,.31,.393,.889)-.125*arc(.83,1.06,1.08,1.39));
       r.gaze+=s*.88*arc(.014,.171,.389,1.077);
       r.up+=.52*arc(.024,.245,.37,.89);
       r.alert+=.77*arc(.038,.244,.383,1.32);
       r.spine[1]+=s*.51*arc(.096,.381,.449,1.04);
       break
      }
      case 'cheek':{
       const press=arc(0,.316,.719,1.42),returning=arc(.696,1.057,1.139,1.73);
       r.rub+=press+.43*returning;
       r.lean+=s*(press-.203*returning);
       r.tilt+=s*(.927*press-.28*returning);
       r.gaze-=s*.387*arc(.063,.373,.617,1.197);
       r.up+=.78*arc(.043,.465,.776,1.487);
       r.brush+=.82*arc(.134,.39,.617,1.232);
       r.ear[i]+=.30*press;r.ear[j]+=.17*returning;
       r.wink[i]+=.55*arc(.011,.154,.476,1.17);
       r.wink[j]+=.29*arc(.062,.198,.437,1.036);
       r.purr+=arc(.039,.277,1.034,1.843);
       r.spine[1]+=s*.97*arc(.078,.482,.825,1.577);
       break
      }
      case 'back':{
       const arch=arc(.015,.469,.751,1.655);
       r.arch+=arch;
       r.spine[0]+=arc(0,.278,.536,1.28)-.112*arc(1.18,1.43,1.5,1.906);
       r.lift+=arc(.072,.572,.893,1.844)-.197*arc(.0,.091,.11,.254);
       r.up+=.93*arc(.042,.384,.691,1.71);
       r.gaze+=.376*arc(.13,.53,.681,1.535);
       r.reach+=arc(.222,.77,1.11,1.988);
       r.wink[0]+=.578*arc(.146,.37,.751,1.311);
       r.wink[1]+=.613*arc(.159,.395,.779,1.361);
       r.purr+=.83*arc(.035,.31,.795,1.673);
       break
      }
      case 'paw':{
       r.paw[i]+=arc(.006,.236,.349,.629)+.24*arc(.629,.737,.747,.94);
       r.toes[i]+=arc(.099,.301,.412,.569);
       r.spine[1]-=s*.84*arc(0,.203,.321,.765);
       r.tilt+=s*.54*arc(.057,.249,.392,.943);
       r.up-=.916*arc(.021,.201,.329,1.045);
       r.gaze+=s*.537*arc(.03,.173,.341,.95);
       r.alert+=.56*arc(.012,.151,.286,.917);
       break
      }
      case 'tail':{
       r.lookBack+=arc(.079,.437,.701,1.544);
       r.gaze+=.91*arc(.053,.239,.559,1.337);
       r.up-=.396*arc(.116,.392,.60,1.372);
       r.alert+=arc(.066,.259,.611,1.405);
       r.ear[1]+=.71*arc(.063,.183,.193,.395);
       r.swivel[1]+=.86*arc(.096,.21,.511,.845);
       break
      }
     }
     const amount={back:.52,tail:1,paw:.25,cheek:.22,ear:.15}[e.part];
     for(let b=0;b<7;b++){
       const k=b*.043+(e.part==='tail'?0:.22);
       r.wave[b]+=amount*(arc(k,k+.238,k+.286,k+.66)
                     -.56*arc(k+.524,k+.78,k+.86,k+1.236)
                     +.256*arc(k+1.146,k+1.374,k+1.48,k+1.981))
     }
   }
   for(const key in r) r[key]=Array.isArray(r[key])?r[key].map(soft):soft(r[key]);
   return r
 }
 return {tap,sample,clear(){events=[]},get active(){return !!events.length}}
}
