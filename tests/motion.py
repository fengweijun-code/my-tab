"""Run after npm run build. Exercise feedback in a temporary Chrome profile."""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright

with TemporaryDirectory(dir='benchmarks') as tmp, sync_playwright() as pw:
    browser = pw.chromium.launch_persistent_context(
        str(Path(tmp).resolve()), channel='chrome', headless=True,
        ignore_default_args=['--disable-extensions'], args=['--enable-unsafe-extension-debugging'])
    try:
        browser.browser.new_browser_cdp_session().send(
            'Extensions.loadUnpacked', {'path': str(Path('dist').resolve())})
        tab = browser.new_page()
        tab.set_default_timeout(4000)
        errors = []
        tab.on('pageerror', lambda error: errors.append(str(error)))
        tab.emulate_media(reduced_motion='no-preference')
        tab.goto('chrome://newtab/')
        tab.wait_for_selector('#new-group')
        tab.evaluate("""async () => {
          const {playMotion} = await import('./motion.js')
          const button = document.querySelector('[data-group=study]')
          const effects = () => button.getAnimations().filter(a => a.id.startsWith('feedback-'))
          if (effects().length) throw Error('feedback on startup')
          button.click()
          if (effects()[0]?.id !== 'feedback-spring') throw Error('missing spring')
          const first = effects()[0]
          const next = playMotion(button, 'jelly')
          const highlight = playMotion(button, 'glow')
          if (first.playState !== 'idle' || effects().length !== 2) throw Error('channel conflict')
          await Promise.all([next.finished, highlight.finished])
          if (effects().length) throw Error('lingering effect')
        }""")
        tab.click('#settings')
        tab.click('#clock')
        toggle = tab.locator('[role=switch]')
        toggle.focus()
        tab.evaluate("""() => {
          window.observed = []
          const native = Element.prototype.animate
          Element.prototype.animate = function(frames, options) {
            if (this.matches('[role=switch]')) observed.push(options.id)
            return native.call(this, frames, options)
          }
        }""")
        tab.keyboard.press('Space')
        tab.wait_for_selector('time', state='hidden')
        tab.wait_for_selector('[role=switch]:enabled')
        assert tab.evaluate('observed') == ['feedback-jelly', 'feedback-glow']
        toggle.evaluate("""el => { el.getAnimations().forEach(a => a.pause()) }""")
        tab.emulate_media(reduced_motion='reduce')
        toggle.click()
        tab.wait_for_selector('time')
        tab.wait_for_selector('[role=switch]:enabled')
        assert tab.evaluate('observed.length') == 2
        assert toggle.evaluate('el => el.getAnimations().length') == 0
        assert not errors, errors
        print('motion: repeat, composition, cleanup, keyboard, save, reduced motion OK')
    finally:
        browser.close()
