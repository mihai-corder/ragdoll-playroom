"""Offline V3 regression: actual desktop and touch input, no direct application hooks.
The test clock only keeps the cat still between gestures. Set BROWSER or install
Playwright's Chromium. Optional: --2d forces the canvas fallback; --capture saves
original browser frames to preview/ for visual review.
"""
import os,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
capture='--capture' in sys.argv
fallback='--2d' in sys.argv
out=root/'preview'
if capture:out.mkdir(exist_ok=True)
mode='2d' if fallback else '3d'
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('BROWSER') or None,args=['--enable-unsafe-swiftshader'])
    ctx=b.new_context(viewport={'width':1360,'height':940},device_scale_factor=1,has_touch=True,offline=True,reduced_motion='no-preference')
    p=ctx.new_page();p.set_default_timeout(135000)
    errors=[];external=[]
    p.on('request',lambda req:external.append(req.url) if req.url.startswith(('http:','https:')) else None)
    p.on('pageerror',lambda err:errors.append(str(err)))
    p.on('console',lambda msg:errors.append(msg.text[:420]) if msg.type=='error' else None)
    p.add_init_script(path=str(root/'tools/frame_clock.js'))
    if fallback:
        p.add_init_script('const gc=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(t,...a){return t==="webgl2"?null:gc.call(this,t,...a)}')
    p.goto((root/'index.html').as_uri(),wait_until='load')
    p.wait_for_function('!!document.body.dataset.ready',polling=80)
    def state():return p.evaluate('({...document.body.dataset})')
    def num():return int(state().get('contacts','0'))
    def draw(n=1,delta=120):
        for _ in range(n):p.evaluate('ms=>advanceFrame(ms)',delta)
    def snap(name):
        if capture:p.screenshot(path=str(out/(mode+'-'+name+'.png')))
    assert state()['ready']==mode,state()
    p.keyboard.press('Escape');draw()
    assert state()['stage']=='colour'
    snap('idle')
    def tap(part,x,y,side=None,touch=False):
        before=num()
        if touch:p.touchscreen.tap(x,y)
        else:
            p.mouse.move(x,y);p.mouse.down()
            assert num()==before,'pointerdown fired a tap'
            p.mouse.up()
        data=state()
        print(mode,part,x,y,data,flush=True)
        assert num()==before+1 and data.get('contact')==part,(part,x,y,data)
        if side:assert data['side']==side,(side,data)
    for i,(part,x,y,side,frames) in enumerate([
       ('ear',390,221,'left',1),('ear',683,234,'right',1),
       ('cheek',418,435,'left',3),('back',851,430,None,5),
       ('paw',445,727,'left',2),('paw',662,734,'right',2),
       ('tail',1042,638,None,4)]):
        tap(part,x,y,side)
        if capture:
            draw(frames);snap(str(i)+'-'+part)
            p.keyboard.press('Escape');draw()
    p.keyboard.press('Escape')
    # Consecutive short taps remain independent voices, not a global pet reset.
    tap('cheek',421,433,'left');tap('cheek',421,433,'left');tap('back',862,436)
    draw();assert p.locator('.contact').count()==3 and state()['action']=='idle'
    p.keyboard.press('Escape');draw()
    mark=num()
    p.mouse.click(123,260);p.mouse.click(440,435,button='right')
    p.mouse.move(420,435);p.mouse.down();p.mouse.move(642,412);p.mouse.move(420,435);p.mouse.up()
    assert num()==mark,'background / right mouse / return drag triggered a response'
    # Both cancellation paths must disarm the original held button.
    for reason in ['pointercancel','lostpointercapture']:
        p.mouse.move(422,434);p.mouse.down()
        p.locator('#view').dispatch_event(reason,{'pointerId':1,'pointerType':'mouse','clientX':422,'clientY':434,'button':0})
        p.mouse.up()
        assert num()==mark,reason
    # Real browser multi-touch pinch via its input interface, not app events.
    cdp=ctx.new_cdp_session(p)
    def touch(kind,pts):
        cdp.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[{'x':x,'y':y,'id':i} for i,(x,y) in enumerate(pts)]})
    touch('touchStart',[(460,427),(603,431)])
    touch('touchMove',[(413,427),(674,431)])
    touch('touchEnd',[])
    assert num()==mark,'pinch triggered a tap'
    assert int(p.locator('#zoom').input_value())>100
    p.keyboard.press('r')
    p.keyboard.press('5');assert state()['action']=='nap'
    tap('cheek',430,431,touch=True)
    assert state()['action']=='idle'
    p.keyboard.press('Escape')
    if mode=='3d':
        p.keyboard.press('b');draw();assert state()['stage']=='ink'
        tap('cheek',422,431,touch=True);assert state()['stage']=='ink'
        p.keyboard.press('Escape')
    p.emulate_media(reduced_motion='reduce')
    p.set_viewport_size({'width':390,'height':844})
    p.wait_for_timeout(130);draw()
    assert p.locator('#reduce').is_checked()
    snap('mobile')
    for part,x,y in [('ear',67,315),('cheek',104,397),('back',278,405),('tail',349,535)]:
        tap(part,x,y,touch=True)
    draw(2);snap('mobile-soft')
    assert not errors and not external,(errors,external)
    print('PASS: desktop/touch, 5 regions, bilateral ear/paw, overlap, drag, cancellation, pinch, wake, reduced motion, offline.',mode,flush=True)
    b.close()
