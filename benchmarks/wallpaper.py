"""Isolated Chrome wallpaper experiment. Run through run.py wallpaper."""
import base64
import json
import platform
import shutil
from contextlib import contextmanager
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright
from measure import HERE, fixture

WIDTHS = [1920, 2560, 3840]
MODES = ['base','idb','cache','static']


def prepare(pw, folder, target, picture=None, jpeg=False):
    shutil.copytree(folder, target)
    for name in ('wall.js','probe.js'):
        shutil.copyfile(HERE/name,target/name)
    index = target/'index.html'
    page = index.read_text(encoding='utf8').replace('<head>', '''<head>
      <style>#wall{position:fixed;inset:0;width:100%;height:100%;object-fit:cover;z-index:-1}</style>
      <script src="probe.js"></script><script src="wall.js"></script>''')
    index.write_text(page, encoding='utf8')
    browser = pw.chromium.launch(channel='chrome',headless=True)
    try:
        tab = browser.new_page()
        tab.set_content('<input type=file>')
        if picture:
            tab.set_input_files('input',picture)
        images = tab.evaluate((HERE/'wall_fixture.js').read_text(encoding='utf8'),[WIDTHS,jpeg])
        sizes = {}
        for w in WIDTHS:
            blob = base64.b64decode(images[str(w)])
            (target/f'wall-{w}.webp').write_bytes(blob)
            sizes[str(w)] = len(blob)
            if jpeg:
                jpg = base64.b64decode(images['jpeg'+str(w)])
                (target/f'wall-{w}.jpg').write_bytes(jpg)
                sizes['jpeg'+str(w)] = len(jpg)
        return sizes
    finally:
        browser.close()


@contextmanager
def launch(pw, target, viewport=1366):
    ctx = pw.chromium.launch_persistent_context(str(target.parent/'profile'),channel='chrome',
        headless=True, viewport={'width':viewport,'height':round(viewport*9/16)},ignore_default_args=['--disable-extensions'],
        args=['--enable-unsafe-extension-debugging'])
    try:
        ctx.browser.new_browser_cdp_session().send('Extensions.loadUnpacked',{'path':str(target)})
        ctx.set_default_timeout(8000)
        yield ctx
    finally:
        ctx.close()


def seed(ctx, jpeg=False):
    page=ctx.new_page()
    page.goto('chrome://newtab/')
    page.wait_for_selector('#new-group')
    page.evaluate('data=>chrome.storage.local.set(data)',fixture('daily'))
    page.evaluate('widths=>seedWall(widths)',[WIDTHS,'jpg' if jpeg else 'webp'])
    return page


def select(page, mode, width):
    page.evaluate('v=>localStorage.setItem("wallCase",v)',f'{mode}:{width}')


def sample(ctx, mode, width):
    page=ctx.new_page()
    requests=[]
    page.on('request',lambda req: requests.append(req.url) if req.url.startswith(('http:', 'https:')) else None)
    page.goto('chrome://newtab/', wait_until='domcontentloaded')
    result=page.evaluate("""async expected=>{
      if (scenario!==expected) throw Error('Wrong case '+scenario)
      const until=performance.now()+3500
      do {
        if (wall.error) throw Error(wall.error)
        const paint = performance.getEntriesByName('first-paint')[0]
        const fcp = performance.getEntriesByName('first-contentful-paint')[0]
        const {input,ready}=myTabProbe
        if(paint && fcp && input && ready && (backend==='base'||(wall.paint && wall.decode !== undefined))){
          if(document.querySelectorAll('nav a').length!==12) throw Error('Wrong fixture')
          const elapsed=performance.now()
          await new Promise(r=>setTimeout(r,200))
          const {cls,longTasks,fadeEnd}=myTabProbe
          const animated=myTabProbe.animated || document.getAnimations().some(a=>
            !window.isTabOpening(a) && a.effect?.target?.matches('html,body,main,#wall,#wallpaper'))
          return {fp:paint.startTime,fcp:fcp.startTime,input,ready,...wall,cls,longTasks,animated:+animated,elapsed,
                  ...(fadeEnd !== undefined ? {fadeEnd} : {})}
        }
        await new Promise(r=>setTimeout(r,10))
      }while(performance.now()<until)
      throw Error(JSON.stringify({wall,probe:myTabProbe,paints:performance.getEntriesByType('paint')}))
    }""",f'{mode}:{width}')
    if result['longTasks'] is None:
        raise RuntimeError('Long task observation unavailable')
    result['requests']=len(requests)
    if mode!='base':
        result['gap']=max(0,result['paint']-result['fp'])
    return page,{k:round(v,3) for k,v in result.items()}

def warm(ctx, setup, rounds, modes=MODES):
    results={}
    for w in WIDTHS:
        rows={mode:[] for mode in modes}
        for i in range(-1,rounds):
            offset=i%len(modes)
            order=modes[offset:]+modes[:offset]
            for mode in order:
                select(setup,mode,w)
                tab, metrics=sample(ctx,mode,w)
                tab.close()
                if i>=0:
                    rows[mode].append(metrics)
            if i==0 or (i>=0 and (i+1)%5==0):
                print(w,i+1,'/',rounds,flush=True)
        results[str(w)]=rows
    return results


def memory(cdp):
    try:
        import psutil
    except ImportError:
        return None
    total=0
    for proc in cdp.send('SystemInfo.getProcessInfo')['processInfo']:
        try:
            total+=psutil.Process(proc['id']).memory_info().rss
        except psutil.Error:
            return None
    return round(total/1048576,1)


def multi(ctx,setup,count=20,modes=MODES):
    cdp=ctx.browser.new_browser_cdp_session()
    results={}
    for mode in modes:
        select(setup,mode,3840)
        tabs=[]
        rows=[]
        setup.wait_for_timeout(300)
        before=memory(cdp)
        for i in range(count):
            tab,result=sample(ctx,mode,3840)
            tabs.append(tab)
            rows.append(result)
        after=memory(cdp)
        for tab in tabs:
            tab.close()
        results[mode]=dict(rows=rows, before=before, after=after)
        print(mode,count,'tabs',before,after,flush=True)
    return results


def cold(pw,target,rounds,modes=MODES,viewport=1366):
    # The choice survives process restart. Do not preload the measured page.
    rows={mode:[] for mode in modes}
    sequence=[m for i in range(rounds) for m in modes[i%len(modes):]+modes[:i%len(modes)]]
    for i,mode in enumerate(sequence):
        with launch(pw,target,viewport) as ctx:
            page,result=sample(ctx,mode,3840)
            rows[mode].append(result)
            select(page,sequence[i+1] if i+1<len(sequence) else 'base',3840)
        print('restart',i+1,'/',len(sequence),flush=True)
    return rows


def experiment(folder,rounds=30,picture=None,restarts=3,tabs=20,early=False):
    with TemporaryDirectory(prefix='mytab-',dir=HERE) as tmp, sync_playwright() as pw:
        target=Path(tmp)/'extension'
        sizes=prepare(pw,folder,target,picture,jpeg=early)
        with launch(pw,target) as ctx:
            setup=seed(ctx)
            data=dict(version=json.loads((folder/'manifest.json').read_text(encoding='utf8'))['version'],
                      os=platform.system(),chrome=ctx.browser.version, sizes=sizes, custom=bool(picture))
            if early:
                data['warm']=warm(ctx,setup,rounds,['base','static','early','jpeg'])
                return data
            data['warm']=warm(ctx,setup,rounds)
            data['multi']=multi(ctx,setup,tabs)
            select(setup,'base',3840)
        data['cold']=cold(pw,target,restarts)
        return data

JPEG = ['base', 'jpgIDB', 'jpgCache']


def photo_experiment(folder, rounds=30, picture=None, restarts=3, tabs=20):
    """Compare native-pixel JPEG and fixed 4K at matched 16:9 viewports."""
    with TemporaryDirectory(prefix='mytab-', dir=HERE) as tmp, sync_playwright() as pw:
        target = Path(tmp)/'extension'
        sizes = prepare(pw, folder, target, picture, jpeg=True)
        data = dict(version=json.loads((folder/'manifest.json').read_text(encoding='utf8'))['version'],
                    os=platform.system(), sizes=sizes, custom=bool(picture), warm={}, variant='photo')
        for w in WIDTHS:
            with launch(pw, target, w) as ctx:
                data['chrome'] = ctx.browser.version
                setup = seed(ctx, jpeg=True)
                modes = JPEG + (['jpgIDB4K','jpgCache4K'] if w < 3840 else [])
                rows = {mode:[] for mode in modes}
                for i in range(-1, rounds):
                    offset = i % len(modes)
                    for mode in modes[offset:] + modes[:offset]:
                        source = 3840 if mode.endswith('4K') else w
                        select(setup,mode,source)
                        tab, result = sample(ctx,mode,source)
                        tab.close()
                        if i >= 0:
                            rows[mode].append(result)
                    if i >= 0 and (i+1)%5 == 0:
                        print(w, i+1, '/', rounds, flush=True)
                data['warm'][str(w)] = rows
                if w == 3840:
                    data['multi'] = multi(ctx,setup,tabs,JPEG)
                select(setup,'base',3840)
        data['cold'] = cold(pw,target,restarts,JPEG,3840)
        return data
