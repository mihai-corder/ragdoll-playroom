from pathlib import Path
from playwright.sync_api import sync_playwright
import sys,os
disabled='--2d' in sys.argv
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path=os.getenv('BROWSER') or None,args=['--enable-unsafe-swiftshader'])
 ctx=b.new_context(viewport={'width':876,'height':612},device_scale_factor=1,has_touch=True,reduced_motion='reduce',offline=True)
 p=ctx.new_page();p.set_default_timeout(75000);errors=[];external=[]
 p.on('pageerror',lambda e:errors.append(str(e)))
 p.on('request',lambda req:external.append(req.url) if not req.url.startswith(('file:','data:')) else None)
 if disabled:p.add_init_script('const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(type,...args){return type==="webgl2"?null:get.call(this,type,...args)}')
 p.goto(Path('index.html').resolve().as_uri(),wait_until='domcontentloaded',timeout=65000)
 p.wait_for_function('!!document.body.dataset.ready',timeout=75000,polling=250)
 print('mode',p.locator('body').get_attribute('data-ready'),flush=True)
 assert p.locator('body').get_attribute('data-ready')==('2d' if disabled else '3d')
 assert p.locator('#reduce').is_checked()
 def current():
  return p.locator('body').get_attribute('data-action')
 def press(k):
  p.keyboard.press(k)
 def validate(expected):
  assert current()==expected,(current(),expected)
  active=p.locator('nav [aria-pressed=true]').count()
  assert active==int(expected!='idle'), active
 for i,step in enumerate(['pet','play','knead','stretch','nap']):
  press(str(i+1));validate(step)
 press('Escape');validate('idle')
 p.touchscreen.tap(355,247);validate('idle');assert p.locator('body').get_attribute('data-contacts')=='1'
 p.locator('[data-act=play]').tap();validate('play')
 p.mouse.move(782,423);p.locator('[data-act=play]').tap();validate('idle')
 p.mouse.move(35,195);p.mouse.down();p.mouse.move(187,190);p.mouse.up();validate('idle')
 p.mouse.wheel(0,-100);p.wait_for_timeout(200)
 assert int(p.locator('#zoom').input_value())>100
 press('r');assert p.locator('#zoom').input_value()=='100'
 p.locator('#settings').click();assert p.locator('#options').is_visible()
 press('Escape');assert not p.locator('#options').is_visible()
 press('m');p.wait_for_timeout(260);assert p.locator('#sound').get_attribute('aria-pressed')=='true'
 press('m');p.wait_for_timeout(150);assert p.locator('#sound').get_attribute('aria-pressed')=='false'
 press('f');p.wait_for_timeout(200);assert not p.locator('header').is_visible()
 press('f');p.wait_for_timeout(200);assert p.locator('header').is_visible()
 for w,h in [(320,640),(390,844),(844,390),(1366,768)]:
  p.set_viewport_size({'width':w,'height':h})
  rs=p.locator('header,nav,.tools > button').evaluate_all('(els)=>els.map(el=>{let r=el.getBoundingClientRect();return [r.x,r.y,r.right,r.bottom]})')
  assert all(rect[0]>=0 and rect[1]>=0 and rect[2]<=w+1 and rect[3]<=h+1 for rect in rs),(w,h,rs)
  assert rs[0][2]<rs[1][0],rs
 assert not errors,errors
 assert not external,external
 print("PASS: offline, buttons 1..5, Escape, direct touch, toggle toy, pointer drag, zoom wheel, reset, reduced motion, preferences, sound, fullscreen, four viewports, no errors",flush=True)
 b.close()
