"""Validate the live, unmodified release through its offline file:// entry.
BROWSER selects an optional installed Chromium application; --capture saves
three original browser frames, not renders from a separate scene.
"""
import os,sys,time
from pathlib import Path
from playwright.sync_api import sync_playwright
capture='--capture' in sys.argv
destination=Path('preview')
if capture:destination.mkdir(exist_ok=True)
entry=Path('index.html').resolve().as_uri()
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('BROWSER') or None,args=['--enable-unsafe-swiftshader'])
    p=b.new_page(viewport={'width':1360,'height':940},device_scale_factor=1,offline=True,reduced_motion='no-preference')
    errors=[];requests=[]
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('console',lambda m:errors.append(m.text[:450]) if m.type=='error' else None)
    p.on('request',lambda req: requests.append(req.url) if req.url.startswith(('http:','https:')) else None)
    p.set_default_timeout(110000)
    def wait(stage):
        p.wait_for_function("s=>document.body.dataset.stage===s",arg=stage,polling=25)
        print(stage,round(time.perf_counter()-start,2),'seconds',flush=True)
    def frame(name):
        return p.screenshot(path=str(destination/name) if capture else None,timeout=85000)
    start=time.perf_counter()
    p.goto(entry)
    wait('plot')
    assert p.locator('body').get_attribute('data-ready')=='3d'
    wait('lines')
    p.wait_for_timeout(765)
    first=frame('Nuomi-Wireframe.png')
    wait('tint')
    p.wait_for_timeout(713)
    during=frame('Nuomi-Reveal.png')
    wait('colour')
    p.wait_for_timeout(93)
    final=frame('Nuomi-Portrait.png')
    assert len({first,during,final})==3
    p.locator('#replay').click()
    wait('plot')
    p.locator('#hold').click()
    wait('ink')
    p.keyboard.press('ArrowRight');p.wait_for_timeout(330)
    p.keyboard.press('b')
    wait('colour')
    p.keyboard.press('i')
    wait('plot');p.keyboard.press('Escape');wait('colour')
    p.locator('#replay').click()
    p.locator('#skip').click()
    wait('colour')
    p.emulate_media(reduced_motion='reduce')
    p.reload()
    p.wait_for_selector('body[data-ready="3d"]')
    assert p.locator('body').get_attribute('data-stage')=='colour'
    p.keyboard.press('b');wait('ink')
    for i in range(14):p.keyboard.press('ArrowRight')
    p.wait_for_timeout(330)
    assert p.locator('body').get_attribute('data-stage')=='ink'
    p.keyboard.press('Escape');wait('colour')
    p.keyboard.press('r')
    assert not errors and not requests,(errors,requests)
    print('PASS: real-time drawing, progressive tint, material view, hold, replay, skip, orbit, reduced motion and offline operation.',flush=True)
    b.close()
