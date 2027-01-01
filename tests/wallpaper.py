"""Run after npm run build. Exercise the installed extension in an isolated Chrome profile."""
from pathlib import Path
from tempfile import TemporaryDirectory

from playwright.sync_api import sync_playwright


def apply_image(page, width, height, color='#1c2927'):
    page.click('#settings')
    page.click('#background')
    page.locator('dialog input[type=file]').evaluate("""async (input, [w,h,color]) => {
      const canvas = document.createElement('canvas')
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = color
      ctx.fillRect(0, 0, w, h)
      const blob = await new Promise(resolve => canvas.toBlob(resolve))
      const data = new DataTransfer()
      data.items.add(new File([blob], 'fixture.png', {type:'image/png'}))
      input.files = data.files
      input.dispatchEvent(new Event('change'))
    }""", [width, height, color])
    page.click('#wall-apply')
    page.wait_for_selector('dialog', state='detached')
    return page.evaluate('JSON.parse(localStorage.wallpaper)')


def check_image(page, width, height):
    actual = page.evaluate("""async expected => {
      for (let i=0; i<100; i++) {
        const img = document.getElementById('wallpaper')
        if (img?.naturalWidth === expected[0] && img.naturalHeight === expected[1]) return expected
        await new Promise(resolve => setTimeout(resolve, 25))
      }
      const img = document.getElementById('wallpaper')
      return [img?.naturalWidth, img?.naturalHeight]
    }""", [width, height])
    assert actual == [width, height], actual


with TemporaryDirectory(dir='benchmarks', prefix='mytab-') as tmp, sync_playwright() as pw:
    browser = pw.chromium.launch_persistent_context(
        str(Path(tmp).resolve()), channel='chrome', headless=True,
        viewport=dict(width=1280, height=720), device_scale_factor=1,
        ignore_default_args=['--disable-extensions'], args=['--enable-unsafe-extension-debugging'])
    try:
        browser.browser.new_browser_cdp_session().send(
            'Extensions.loadUnpacked', {'path': str(Path('dist').resolve())})
        tab = browser.new_page()
        tab.set_default_timeout(5000)
        tab.emulate_media(reduced_motion='no-preference')
        tab.goto('chrome://newtab/')
        assert tab.evaluate("getComputedStyle(document.body).animationDuration") == '0.18s'
        assert tab.evaluate("getComputedStyle(document.body).animationName") == 'tab-open'
        assert not tab.locator('main input').is_disabled()
        index = apply_image(tab, 1600, 1200)
        assert tab.locator('html.dark-wallpaper').count() == 1
        assert index.pop('color') == '#1c2927'
        assert tab.evaluate('document.documentElement.style.backgroundColor') == 'rgb(28, 41, 39)'
        assert index.pop('crop') == [1280, 720]
        check_image(tab, 1280, 720)
        other = browser.new_page()
        other.goto('chrome://newtab/')
        check_image(other, 1280, 720)
        tab.bring_to_front()
        for show in (False, True):
            tab.click('#settings')
            tab.click('#background')
            tab.click('.background-choice')
            tab.reload()
            for page in (tab, other):
                if show:
                    check_image(page, 1280, 720)
                else:
                    page.wait_for_selector('#wallpaper', state='detached')
                    assert page.evaluate("getComputedStyle(document.documentElement).backgroundImage.includes('radial-gradient')")
                assert page.evaluate('JSON.parse(localStorage.wallpaper).id') == index['id']
        other.close()
        cdp = browser.new_cdp_session(tab)
        for width, height in [(800, 960), (1280, 720)]:
            cdp.send('Emulation.setDeviceMetricsOverride', dict(
                width=width, height=700, screenWidth=1280, screenHeight=720,
                deviceScaleFactor=1, mobile=False))
            check_image(tab, 1280, height)
        # v0.7.0 stored only the original aspect ratios.
        tab.evaluate('v => localStorage.wallpaper = JSON.stringify(v)', index)
        tab.emulate_media(reduced_motion='reduce')
        tab.reload()
        assert tab.evaluate("getComputedStyle(document.body).animationName") == 'none'
        check_image(tab, 1280, 960)
        color = tab.evaluate('''async () => {
          for (let i = 0; i < 100; i++) {
            const {color} = JSON.parse(localStorage.wallpaper)
            if (color) return color
            await new Promise(resolve => setTimeout(resolve, 25))
          }
        }''')
        # Legacy colors come from the lossy JPEG, not the original PNG.
        rgb = tuple(bytes.fromhex(color[1:]))
        assert all(abs(a - b) <= 3 for a, b in zip(rgb, (28, 41, 39))), color
        tab.reload()
        check_image(tab, 1280, 960)
        assert tab.evaluate('document.documentElement.style.backgroundColor') == f'rgb{rgb}'
        assert 'crop' not in apply_image(tab, 1600, 900)
        check_image(tab, 1280, 720)
        assert 'crop' not in apply_image(tab, 640, 480)
        check_image(tab, 640, 480)
        apply_image(tab, 640, 480, '#fffaf1')
        tab.reload()
        check_image(tab, 640, 480)
        assert tab.locator('html.has-wallpaper:not(.dark-wallpaper)').count() == 1
        assert tab.eval_on_selector('time', 'el => getComputedStyle(el).color') == 'rgb(31, 52, 73)'
        tab.click('#settings')
        tab.click('#background')
        tab.click('dialog .delete')
        tab.wait_for_selector('#wallpaper', state='detached')
        assert not tab.evaluate('localStorage.wallpaper')
        assert not tab.evaluate('document.documentElement.style.backgroundColor')
        assert not tab.evaluate("document.documentElement.classList.contains('has-wallpaper')")
        print('wallpaper color, crop, resize, legacy index, small image and reset OK')
    finally:
        browser.close()
