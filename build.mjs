import { build } from 'esbuild';
import fs from 'node:fs';
const read=p=>fs.readFileSync(p,'utf8');
const r=await build({entryPoints:['src/main.js'],bundle:true,minify:true,target:['es2020'],format:'iife',write:false,legalComments:'inline'});
const js=r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html=read('src/template.html')
  .replace('/*STYLE*/',()=>read('src/scene.css'))
  .replace('/*APP*/',()=>js)
  .replace('<!--NOTICE-->',()=>'<\u0021--\n'+read('node_modules/three/LICENSE')+'\n-->');
fs.writeFileSync('index.html',html);
console.log('Offline page: '+Buffer.byteLength(html)+' bytes');
