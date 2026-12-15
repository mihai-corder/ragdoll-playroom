"""Refresh the 2D fallback from the local Three.js model, never the live site."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json,os,subprocess
subprocess.run(['node','tools/bake.mjs'],check=True)
with sync_playwright() as p:
    b=p.chromium.launch(executable_path=os.getenv('BROWSER') or None,args=['--enable-unsafe-swiftshader'])
    page=b.new_page(viewport={'width':1440,'height':960},offline=True)
    page.goto(Path('tools/plates.local.html').resolve().as_uri(),wait_until='load',timeout=90000)
    layers={}
    for name in ['forest','body','pawL','pawR','tail','earL','earR','awake','blink']:
        source=page.evaluate('(id)=>getLayer(id)',name)
        assert source.startswith('data:image/webp;base64,') and len(source)>1024
        layers[name]=source
    Path('src/layers.js').write_text('export default '+json.dumps(layers)+';\n',encoding='utf-8')
    b.close()
subprocess.run(['node','build.mjs'],check=True)
