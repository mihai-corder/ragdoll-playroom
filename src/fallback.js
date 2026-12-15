// Canvas fallback keeps the same artwork, using nine passes rendered from the
// project's own 3D model at build time. It is never needed by the WebGL view.
import layers from './layers.js';
export async function fallback(canvas){
 let ctx=canvas.getContext('2d');
 if(!ctx){
   const fresh=document.createElement('canvas');
   for(let a of canvas.attributes)fresh.setAttribute(a.name,a.value);
   canvas.replaceWith(fresh);canvas=fresh;ctx=canvas.getContext('2d')
 }
 const images={};
 const layersHit=[];
 const pixel=document.createElement('canvas');
 pixel.width=pixel.height=1;
 const pick=pixel.getContext('2d',{willReadFrequently:true});
 await Promise.all(Object.entries(layers).map(async([name,url])=>{
   const i=new Image();i.src=url;
   try{await i.decode()}catch{if(!i.naturalWidth)throw Error('无法读取插画')}
   images[name]=i
 }));
 const ratio=Math.min(devicePixelRatio||1,1.5);
 let scale=1,offsetX=0,offsetY=0;
 function resize(){canvas.width=Math.round(innerWidth*ratio);canvas.height=Math.round(innerHeight*ratio)}
 resize();
 function layer(key,x,y,sx=1,sy=1,rot=0,alpha=1,ax=574,ay=384){
   if(alpha<=0)return;
   ctx.save();ctx.translate(ax+x,ay+y);ctx.rotate(rot);ctx.scale(sx,sy);ctx.globalAlpha=alpha;
   if(key!=='forest'&&key!=='blink'){
     const frame=ctx.getTransform().translate(-ax,-ay);
     layersHit.push({key,inverse:frame.inverse()})
   }
   ctx.drawImage(images[key],-ax,-ay);ctx.restore()
 }
 function draw(t,a,cam){
   const {nap,pet,stretch,play,knead,open,tx,ty,stim}=a;
   const sx=Math.sin(t*5.94),r=a.response;
   layersHit.length=0;
   scale=Math.min(innerHeight/960,innerWidth/930)*cam.zoom;
   const displace=60*Math.sin(cam.yaw);
   offsetX=innerWidth/2-720*scale;
   offsetY=innerHeight/2-482*scale-Math.max(0,820-innerHeight)*.088;
   ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);
   ctx.scale(ratio,ratio);ctx.translate(offsetX,offsetY);ctx.scale(scale,scale);
   for(let i=-2;i<=2;i++){
     ctx.save();ctx.translate(720+i*1440,0);ctx.scale(i%2?-1:1,1);ctx.translate(-720,0);
     layer('forest',displace*.28,0);ctx.restore()
   }
   // Give the flat illustration a soft lower vignette instead of a cut seam.
   ctx.save();ctx.globalCompositeOperation='destination-in';
   const fade=ctx.createLinearGradient(0,876,0,961);
   fade.addColorStop(0,'#fff');fade.addColorStop(1,'#ffffff00');
   ctx.fillStyle=fade;ctx.fillRect(-4200,-1400,9800,3000);ctx.restore();
   layer('body',displace*.6,13*nap-11*r.lift,1+.062*stretch,1+.012*Math.sin(t*2.4)-.06*nap+.09*r.arch,0,1,764,705);
   for(let d of [-1,1]){
     const up=(.5+d*.5*sx)*knead,j=d<0?0:1;
     layer(d<0?'pawL':'pawR',displace+d*(stretch*23+12*r.reach+19*r.paw[j]),
       -30*up+39*stretch-(d===play.side?89*play.reach:0)-68*r.paw[j]+16*r.reach,
       1,1+.08*up,-d*(.07*up+.22*r.toes[j]),1,589+d*118,693)
   }
   layer('tail',displace*.6,-5*r.arch,1,1,-.045*Math.sin(1.8*t)*a.motion-.202*r.wave[1]-.14*r.wave[4],1,1097,536);
   ctx.save();
   ctx.translate(574+tx*18+displace+4*sx*knead+47*r.lean+33*r.lookBack,
       384+91*nap+16*pet+55*stretch-ty*15+3*Math.sin(t*2.4)-53*r.lift-13*r.up);
   ctx.rotate(.09*tx-.12*pet-.15*nap+.025*sx*knead+.215*r.tilt);
   ctx.scale(1-.028*Math.abs(tx)-.063*r.lookBack,1);ctx.translate(-574,-384);
   for(let j=0;j<2;j++){
     const d=j?1:-1;
     layer(j?'earR':'earL',0,0,1-.175*r.swivel[j],1,d*(.694*r.ear[j]+.152*a.flick[j]),1,574+133*d,294)
   }
   layer('awake',0,0);
   const blink=Math.max(1-open,.95*r.rub,.37*r.wink[0],.37*r.wink[1]);
   if(blink>.01)layer('blink',0,0,1,1,0,Math.min(1,blink));
   ctx.restore();
   // Let the low end of the hanging tail taper into the surrounding field
   // on tall displays, instead of exposing the rectangular image boundary.
   if(offsetY+957*scale<innerHeight){
     ctx.save();ctx.globalCompositeOperation='destination-in';
     ctx.fillStyle=fade;ctx.fillRect(-4200,-1400,9800,3000);ctx.restore()
   }
   if(stim>.1){
     const x=640+tx*278,y=399-ty*243;
     ctx.save();ctx.translate(x,y);ctx.scale(.64+.31*Math.sin(t*21),1);ctx.rotate(.26);
     ctx.fillStyle='#ffd461';ctx.strokeStyle='#503729';ctx.lineWidth=3;
     for(let d of [-1,1]){
       ctx.beginPath();ctx.ellipse(d*17,-8,23,14,d*-.61,0,Math.PI*2);ctx.fill();ctx.stroke();
       ctx.beginPath();ctx.ellipse(d*12,11,16,8,d*.51,0,Math.PI*2);ctx.fill();ctx.stroke()
     }
     ctx.restore()
   }
 }
 function hit(x,y,radius=0){
   // The backup uses the alpha silhouette of each moving layer, in draw
   // order. Transparent gaps stay draggable even when zoomed or panned.
   function at(X,Y){
     const point=new DOMPoint(X*ratio,Y*ratio);
     for(let i=layersHit.length-1;i>=0;i--){
       const {key,inverse}=layersHit[i],p=point.matrixTransform(inverse);
       if(p.x<0||p.x>=1440||p.y<0||p.y>=960)continue;
       pick.clearRect(0,0,1,1);
       pick.drawImage(images[key],Math.floor(p.x),Math.floor(p.y),1,1,0,0,1,1);
       if(pick.getImageData(0,0,1,1).data[3]<61)continue;
       const part=key==='awake'?'cheek':key==='body'?'back':key==='tail'?'tail':key.slice(0,-1);
       const side=key.endsWith('L')?-1:key.endsWith('R')?1:p.x<574?-1:1;
       return {part,side}
     }
     return null
   }
   return at(x,y)||(radius&&(at(x,y+radius)||at(x-radius,y)||at(x+radius,y)||at(x,y-radius)))||null
 }
 return {canvas,draw,resize,hit,mode:'2d'}
}
