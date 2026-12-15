"""Offline, unmodified V3 product capture: five genuine pointer taps.
Run in the project root. The final video is NOT overwritten on a repeat run.
Set BROWSER to an installed Chromium .exe or use Playwright's own browser.
"""
import os,shutil,subprocess,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
out=root/'preview'
out.mkdir(exist_ok=True)
movie=out/'Nuomi-Contacts.mp4'
if movie.exists():raise SystemExit('Please move the existing preview/Nuomi-Contacts.mp4 first.')
ff=shutil.which('ffmpeg')
if not ff:
    import imageio_ffmpeg
    ff=imageio_ffmpeg.get_ffmpeg_exe()
fps=24
events={
    11:('ear',390,230),
    46:('cheek',425,429),
    94:('back',866,442),
    150:('paw',446,728),
    188:('tail',1058,637),
}
stills={13:'Ear',55:'Cheek',106:'Back',156:'Paw',199:'Tail'}
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=os.getenv('BROWSER') or None,args=['--enable-unsafe-swiftshader'])
    p=b.new_page(viewport={'width':1360,'height':940},device_scale_factor=1,offline=True,reduced_motion='no-preference')
    p.set_default_timeout(125000)
    errors=[];external=[];got=[]
    p.on('request',lambda req:external.append(req.url) if req.url.startswith(('http:','https:')) else None)
    p.on('pageerror',lambda err:errors.append(str(err)))
    p.on('console',lambda msg:errors.append(msg.text[:330]) if msg.type=='error' else None)
    p.add_init_script(path=str(root/'tools/frame_clock.js'))
    p.goto((root/'index.html').as_uri(),wait_until='load')
    p.wait_for_function('!!document.body.dataset.ready',polling=80)
    assert p.locator('body').get_attribute('data-ready')=='3d'
    p.keyboard.press('Escape')
    args=[ff,'-hide_banner','-loglevel','error','-f','image2pipe','-framerate',str(fps),
         '-vcodec','mjpeg','-i','-','-an','-c:v','libx264','-pix_fmt','yuv420p',
         '-preset','fast','-threads','3','-crf','20','-movflags','+faststart',str(movie)]
    encoder=subprocess.Popen(args,stdin=subprocess.PIPE)
    try:
        for i in range(10*fps):
            if i in events:
                want,x,y=events[i]
                p.mouse.click(x,y)
                state=p.evaluate('({...document.body.dataset})')
                print('tap',i,x,y,state,flush=True)
                got.append(state.get('contact'))
                assert got[-1]==want and int(state.get('contacts','0'))==len(got),(want,got,state)
            p.evaluate('dt=>advanceFrame(dt)',1000/fps)
            if i in stills and '--capture' in sys.argv:
                p.screenshot(path=str(out/('Contact-'+stills[i]+'.png')))
            encoder.stdin.write(p.screenshot(type='jpeg',quality=94))
    finally:
        encoder.stdin.close();status=encoder.wait();b.close()
    assert status==0 and not external and not errors,(status,errors,external)
    assert got==['ear','cheek','back','paw','tail'],got
    subprocess.run([ff,'-loglevel','error','-xerror','-i',str(movie),'-f','null','-'],check=True)
    print('PASS: 1360x940, 10 s, 24 fps, H.264, full decode OK.',movie,movie.stat().st_size,'bytes')
