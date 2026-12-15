import { build } from 'esbuild';
import fs from 'node:fs';
const out=await build({entryPoints:['tools/plates.js'],bundle:true,minify:true,target:'es2020',format:'iife',write:false});
const js=out.outputFiles[0].text.replace(/<\/script/gi,'<\\/script');
const html='<meta charset="utf-8"><body><canvas id="view"></canvas><canvas id="forest"></canvas><canvas id="edge"></canvas><script>'+js+'</script></body>';
fs.writeFileSync('tools/plates.local.html',html);
