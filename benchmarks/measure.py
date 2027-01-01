"""Real Chrome, a temporary profile and synthetic shortcuts only."""
from pathlib import Path
from tempfile import TemporaryDirectory
from time import perf_counter
import json
import platform
import shutil
from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
CASES = {'empty': (4, 0, 0), 'light': (4, 12, 6), 'daily': (5, 50, 12),
         'heavy': (10, 200, 30), 'large': (20, 1000, 50), 'single': (1, 500, 500)}
SITES = ['github.com', 'youtube.com', 'bilibili.com', 'google.com', 'douyin.com', 'zhihu.com']


def fixture(case):
    count, total, visible = CASES[case]
    groups = [dict(id=str(i), name=f'Group {i}', icon='代码') for i in range(count)]
    shortcuts = []
    for i in range(total):
        group = 0 if i < visible else 1 + (i-visible) % (count-1)
        site = SITES[i % len(SITES)]
        shortcuts.append(dict(id=str(i), group=str(group), name=f'Site {i}', url=f'https://{site}/{i}'))
    return dict(groups=groups, shortcuts=shortcuts)


def sample(context, case):
    start = perf_counter()
    page = context.new_page()
    try:
        page.set_default_timeout(8000)
        cdp = context.new_cdp_session(page)
        requests = []
        page.on('request', lambda r: requests.append(r.url) if r.url.startswith(('http:', 'https:')) else None)
        page.goto('chrome://newtab/', wait_until='domcontentloaded')
        elapsed = (perf_counter()-start)*1000
        if case != 'native':
            page.wait_for_selector('#new-group')
            if page.locator('nav a').count() != CASES[case][2]:
                raise RuntimeError('Unexpected shortcut count')
        metrics = page.evaluate("""async native => {
          const until = performance.now()+4500
          while (performance.now()<until) {
            const fcp=performance.getEntriesByName('first-contentful-paint')[0]?.startTime
            const p=window.myTabProbe
            if(fcp && (native || (p?.icons && p.input))) {
              await new Promise(r=>setTimeout(r,200))
              return native ? {fcp} : {...p, fcp}
            }
            await new Promise(r=>setTimeout(r,20))
          }
          return {error:JSON.stringify([location.protocol,window.myTabProbe,performance.getEntriesByType('paint')])}
        }""", case == 'native')
        if 'error' in metrics:
            raise RuntimeError(metrics['error'])
        metrics.update(tab=elapsed, heap=cdp.send('Runtime.getHeapUsage')['usedSize']/1048576,
                       requests=len(requests))
        if case not in ('single','native'):
            metrics['switch'] = page.evaluate("""async () => {
              const begin=performance.now()
              document.querySelectorAll('[data-group]')[1].click()
              await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
              return performance.now()-begin
            }""")
        return {k:round(v, 4) for k,v in metrics.items()}
    finally:
        page.close()


PROBE = (HERE/'probe.js').read_text(encoding='utf8')


def endurance(ctx, setup):
    """Offline and background-tab checks are kept separate from the baseline."""
    ctx.set_offline(True)
    setup.evaluate('data=>chrome.storage.local.set(data)', fixture('daily'))
    rows = [sample(ctx, 'daily') for _ in range(5)]
    with ctx.expect_page() as pending:
        setup.evaluate("chrome.tabs.create({active:false,url:chrome.runtime.getURL('index.html')})")
    hidden = pending.value
    hidden.wait_for_load_state('domcontentloaded')
    tabs = [setup,hidden]
    for _ in range(18):
        page = ctx.new_page()
        page.goto('chrome://newtab/')
        page.wait_for_selector('#new-group', timeout=8000)
        tabs.append(page)
    cdp = ctx.new_cdp_session(page)
    before = cdp.send('Runtime.getHeapUsage')['usedSize']
    switches = page.evaluate("""async () => {
      const buttons=document.querySelectorAll('[data-group]')
      const rows=[]
      for(let i=1;i<=100;i++){
        const start=performance.now()
        buttons[i%buttons.length].click()
        await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))
        rows.push({switch:performance.now()-start})
      }
      return rows
    }""")
    after = cdp.send('Runtime.getHeapUsage')['usedSize']
    memory = dict(before=before/1048576, after=after/1048576)
    if hidden.evaluate('document.hidden'):
        bg = ctx.new_cdp_session(hidden)
        bg.send('Performance.enable')
        def durations():
            return {m['name']:m['value'] for m in bg.send('Performance.getMetrics')['metrics']}
        first = durations()
        page.wait_for_timeout(5000)
        last = durations()
        if hidden.evaluate('document.hidden'):
            memory['backgroundCPU'] = 100*(last['TaskDuration']-first['TaskDuration'])/(last['Timestamp']-first['Timestamp'])
    print('20 tabs, 100 switches, offline OK', flush=True)
    return dict(offline=rows, multi=switches, memory=[memory])


def measure(folder, cases, rounds):
    native = cases == ['native']
    version = 'Chrome' if native else json.loads((folder/'manifest.json').read_text(encoding='utf8'))['version']
    with TemporaryDirectory(prefix='mytab-', dir=HERE) as temp, sync_playwright() as pw:
        if not native:
            copy = Path(temp)/'sample'
            shutil.copytree(folder, copy)
            index = copy/'index.html'
            index.write_text(index.read_text(encoding='utf8').replace('<head>', '<head><script src="probe.js"></script>'), encoding='utf8')
            (copy/'probe.js').write_text(PROBE, encoding='utf8')
        ctx = pw.chromium.launch_persistent_context(str(Path(temp)/"profile"), channel='chrome', headless=True,
            viewport={'width': 1366, 'height': 768}, ignore_default_args=['--disable-extensions'],
            args=['--enable-unsafe-extension-debugging'] if not native else [])
        try:
            if not native:
                ctx.browser.new_browser_cdp_session().send('Extensions.loadUnpacked', {'path': str(copy.resolve())})
                setup = ctx.new_page()
                setup.goto('chrome://newtab/')
                setup.wait_for_selector('#new-group', timeout=8000)
            results = dict(version=version, chrome=ctx.browser.version, os=platform.system(),
                           viewport='1366x768', protocol=1, cases={})
            if cases == ['endurance']:
                results['cases'] = endurance(ctx, setup)
                return results
            for case in cases:
                if not native:
                    setup.evaluate('data=>chrome.storage.local.set(data)', fixture(case))
                print(version, case, 'warm-up', flush=True)
                sample(ctx, case)
                rows = results['cases'][case] = []
                for i in range(rounds):
                    rows.append(sample(ctx, case))
                    if i == 0 or (i+1)%5 == 0 or i+1 == rounds:
                        print(case, i+1, '/', rounds, flush=True)
            return results
        finally:
            ctx.close()
