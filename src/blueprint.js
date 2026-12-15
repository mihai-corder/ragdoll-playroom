// Live engineering study. Each line is an actual edge (or a guard fibre)
// of a mesh used for the portrait. The geometry buffers and camera are
// shared; this is not an image-space outline or a prerecorded intro.
import * as T from 'three';
import { V,clamp } from './geometry.js';

function meshStudy(scene){
 const study=new T.Scene(), draws=[];
 const uniqueMats=new Map();
 function material(mesh,depthOnly){
   const surface=mesh.material;
   const moved=surface.userData.deform||'';
   const key=(depthOnly?'depth':mesh.name==='cornea'?'eye':mesh.name==='脸颊'?'face':'wire')+moved+(moved?surface.id:'');
   if(uniqueMats.has(key))return uniqueMats.get(key);
   const mat=new T.ShaderMaterial({
     uniforms:surface.uniforms||{},side:T.DoubleSide,
     depthWrite:depthOnly,depthTest:true,colorWrite:!depthOnly,
     polygonOffset:depthOnly,polygonOffsetFactor:1,polygonOffsetUnits:1,
     transparent:!depthOnly,blending:T.NormalBlending,
     vertexShader:`
       uniform float uTime;
       attribute float tip;
       varying float fade;
       varying vec3 vW;
       ${moved.split('/*DO*/')[0]}
       void main(){
         vec3 p=position;
         vec3 n=normal;
         ${moved.split('/*DO*/')[1]||''}
         vec4 world=modelMatrix*vec4(p,1.);
         vec3 N=normalize(mat3(modelMatrix)*n);
         vec3 V=normalize(cameraPosition-world.xyz);
         float angle=1.-abs(dot(N,V));
         float loaded=step(.002,tip);
         float edge=pow(clamp(angle,0.,1.),2.);
         fade=mix(.215+.437*edge,.099+.308*edge,loaded);
         ${mesh.name==='cornea'?`
            float r=length(vec2(uv.x*1.37,uv.y*pow(max(0.,1.-uv.x*uv.x),.69)));
            float pupil=length(uv*vec2(1.91,.891));
            float line=1.-smoothstep(.022,.095,abs(r-.893));
            float dark=1.-smoothstep(.472,.593,pupil);
            fade=.036+.115*line+.231*dark+.136*smoothstep(.873,.971,max(abs(uv.x),abs(uv.y)));
         `:''}
         vW=world.xyz;
         gl_Position=projectionMatrix*viewMatrix*world;
       }
     `,
     fragmentShader:`
       varying float fade;varying vec3 vW;
       void main(){
          gl_FragColor=vec4(.121,.197,.164,fade);
       }
     `
   });
   uniqueMats.set(key,mat);return mat
 }
 scene.traverse(obj=>{
   if(!obj.isMesh||!obj.material||!obj.geometry.attributes.position)return;
   const src=obj.geometry;
   let indexed=src.index?.array;
   if(!indexed)indexed=Uint32Array.from({length:src.attributes.position.count},(_,i)=>i);
   const limit=src.userData.baseCount??indexed.length;
   const solid=new T.BufferGeometry(),wires=new T.BufferGeometry();
   for(let [k,v] of Object.entries(src.attributes)){solid.setAttribute(k,v);wires.setAttribute(k,v)}
   if(!src.attributes.normal){
     const n=new T.Float32BufferAttribute(new Float32Array(src.attributes.position.count*3).fill(1),3);
     solid.setAttribute('normal',n);wires.setAttribute('normal',n)
   }
   // Skip the bulk of the coat in the drawing. Sparse real fibres still
   // trace the outline without burying the underlying topology in black.
   solid.setIndex(new T.BufferAttribute(indexed.subarray(0,limit),1));
   const edges=[];
   const isField=limit>34000;
   const simplified=obj.name==='脸颊'||isField;
   for(let i=0;i<limit;i+=3){
     const a=indexed[i],b=indexed[i+1],c=indexed[i+2];
     if(a!==b&&(!simplified||(i/3|0)%2===0))edges.push(a,b);
     if(b!==c&&(!simplified||(i/3|0)%2===1))edges.push(b,c);
     if(c!==a&&!simplified&&i%6===0)edges.push(c,a)
   }
   // The six corners of a hair's middle strip form two edges, then a tip.
   if(src.userData.fibreStride){
     const stride=src.userData.fibreStride;
     for(let root=0;root+stride-1<src.attributes.position.count;root+=stride*47)
       for(let n=0;n<stride-2;n+=2)edges.push(root+n,root+n+2)
   }else for(let i=limit;i+8<indexed.length;i+=9*13){
     edges.push(indexed[i],indexed[i+2],indexed[i+2],indexed[i+8])
   }
   wires.setIndex(edges);
   const prepass=new T.Mesh(solid,material(obj,true));
   const ink=new T.LineSegments(wires,material(obj,false));
   for(let part of [prepass,ink]){
     part.matrixAutoUpdate=false;part.frustumCulled=false;
     study.add(part)
   }
   draws.push({obj,prepass,ink})
 });
 return {study,align(){
   scene.updateMatrixWorld(true);
   for(let {obj,prepass,ink} of draws){
     ink.matrix.copy(obj.matrixWorld);prepass.matrix.copy(obj.matrixWorld);
     prepass.matrixWorldNeedsUpdate=ink.matrixWorldNeedsUpdate=true
   }
 }}
}

function target(samples,depthMap){
 const rt=new T.WebGLRenderTarget(1,1,{samples,depthBuffer:true,magFilter:T.LinearFilter,minFilter:T.LinearFilter});
 if(depthMap)rt.depthTexture=new T.DepthTexture(1,1,T.UnsignedIntType);
 return rt
}
export function lens(renderer,scene,cam,touch){
 const ink=meshStudy(scene),draft=target(4,false),image=target(touch?2:4,true);
 const screen=new T.Scene(),flat=new T.OrthographicCamera(-1,1,1,-1,0,2);
 const vars={
   uPhoto:{value:image.texture},uDepth:{value:image.depthTexture},uInk:{value:draft.texture},
   uPx:{value:new T.Vector2()},uAspect:{value:1},uFocus:{value:7.5},
   uRatio:{value:1},uStep:{value:0},uNear:{value:cam.near},uFar:{value:cam.far}
 };
 const composite=new T.ShaderMaterial({
   uniforms:vars,depthTest:false,depthWrite:false,transparent:false,
   vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,.0,1.);}`,
   fragmentShader:`
     uniform sampler2D uPhoto;uniform sampler2D uDepth;uniform sampler2D uInk;
     uniform vec2 uPx;uniform float uRatio;uniform float uAspect;
     uniform float uFocus;uniform float uStep;uniform float uNear;uniform float uFar;
     varying vec2 vUv;
     float depthAt(vec2 uv){
       float d=texture2D(uDepth,uv).r;
       return uNear*uFar/(uFar-d*(uFar-uNear));
     }
     float hash(vec2 p){return fract(54.132*fract(dot(p,vec2(.06711,.00584))));}
     float grid(vec2 p,float units,float thick){
       vec2 v=abs(fract(p/units-.5)-.5)*units;
       return 1.-smoothstep(thick,thick+.59,min(v.x,v.y));
     }
     vec4 photo(vec2 uv){
       float d=depthAt(uv);
       vec4 sharp=texture2D(uPhoto,uv);
       // Thin lens defocus. Kinetic focal distance tracks the face as the
       // camera rotates. Samples behind the focal plane stay behind the fur.
       float blur=smoothstep(.279,1.843,abs(d-uFocus));
       vec4 c=sharp;
       if(blur>.029&&sharp.a>.002){
         vec2 radius=uPx*min(4.6,.388+3.7*blur)*uRatio;
         float wt=1.;
         c=sharp;
         for(int i=0;i<12;i++){
            float a=float(i)*2.399963;
            vec2 du=vec2(cos(a),sin(a))*radius*sqrt((float(i)+.65)/12.);
            float dt=depthAt(uv+du);
            float w=(1.-smoothstep(.29,1.47,abs(dt-d)))*.862;
            c+=texture2D(uPhoto,uv+du)*w;wt+=w;
         }
         c=mix(sharp,c/wt,.46+.48*blur);
       }
       if(c.a>.001){
         vec3 x=c.rgb;
         float l=dot(x,vec3(.249,.686,.065));
         x=mix(vec3(l),x,.928);
         x=clamp((x-.416)*1.034+.403,0.,1.);
         x+=vec3(.026,.021,.011)*(1.-smoothstep(.15,.69,l));
         x+=.013*(hash(gl_FragCoord.xy)-.5);
         c.rgb=x;
       }
       return c;
     }
     void main(){
       if(uStep>=1.){gl_FragColor=photo(vUv);return;}
       vec2 p=gl_FragCoord.xy/uRatio;
       float fine=grid(p,5.,.133);float major=grid(p,25.,.162);
       vec3 paper=vec3(.952,.949,.914)-vec3(.039,.034,.041)*fine-vec3(.067,.058,.063)*major;
       paper+=.015*(hash(gl_FragCoord.xy)-.5);
       vec4 ink=texture2D(uInk,vUv);
       float traceY=vUv.y+.08*sin(vUv.x*7.)+.033*cos(8.*vUv.y);
       float progress=smoothstep(-.02,.399,uStep);
       float traced=1.-smoothstep(progress*1.26-.109,progress*1.26+.035,traceY);
       float shade=clamp(ink.a*1.238,0.,1.)*traced;
       vec4 drawing=vec4(mix(paper,vec3(.116,.198,.164),shade),1.);
       if(uStep<=.536){gl_FragColor=drawing;return;}
       float sweep=.179*length((vUv-vec2(.461,.596))*vec2(uAspect,.937));
       float x=clamp((uStep-.536)/.464,0.,1.);
       float tint=smoothstep(.0,1.,x*1.26-clamp(sweep,.0,.23));
       gl_FragColor=mix(drawing,photo(vUv),tint);
     }
   `
 });
 const board=new T.Mesh(new T.PlaneGeometry(2,2),composite);board.frustumCulled=false;screen.add(board);
 // Built-in materials normally render to the sRGB display. We use an
 // intermediate target in display values for the optical blend.
 scene.traverse(m=>{
   const mat=m.material;
   if(!m.isMesh||!mat||mat.isShaderMaterial)return;
   mat.onBeforeCompile=shader=>{
      shader.fragmentShader=shader.fragmentShader.replace('#include <colorspace_fragment>',
        'gl_FragColor.rgb=mix(gl_FragColor.rgb*12.92,1.055*pow(max(gl_FragColor.rgb,vec3(0.)),vec3(.4166667))-.055,step(vec3(.0031308),gl_FragColor.rgb));')
   }
 });
 return {
   resize(w,h,ratio){
     const W=Math.round(w*ratio),H=Math.round(h*ratio);
     draft.setSize(W,H);image.setSize(W,H);vars.uPx.value.set(1/W,1/H);vars.uRatio.value=ratio;vars.uAspect.value=w/h
   },
   draw(phase,focus){
     vars.uStep.value=phase;vars.uFocus.value=focus;
     if(phase<1){
       ink.align();renderer.setRenderTarget(draft);renderer.clear();renderer.render(ink.study,cam)
     }
     if(phase>.536){
       renderer.setRenderTarget(image);renderer.clear();renderer.render(scene,cam)
     }
     renderer.setRenderTarget(null);renderer.clear();renderer.render(screen,flat)
   }
 }
}
