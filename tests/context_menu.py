"""Run after npm run build. Uses an isolated Chrome profile."""
from pathlib import Path
from tempfile import TemporaryDirectory
from playwright.sync_api import sync_playwright

with TemporaryDirectory(dir='benchmarks', prefix='mytab-') as tmp, sync_playwright() as pw:
    browser = pw.chromium.launch_persistent_context(
        str(Path(tmp).resolve()), channel='chrome', headless=True,
        ignore_default_args=['--disable-extensions'], args=['--enable-unsafe-extension-debugging'])
    try:
        browser.browser.new_browser_cdp_session().send(
            'Extensions.loadUnpacked', {'path': str(Path('dist').resolve())})
        tab = browser.new_page()
        tab.set_default_timeout(3500)
        errors = []
        tab.on('pageerror', lambda error: errors.append(str(error)))
        tab.emulate_media(reduced_motion='no-preference')
        tab.goto('chrome://newtab/')
        tab.wait_for_selector('#new-group')
        menu = tab.locator('#context-menu:popover-open')

        def open_menu(selector=None):
            if selector:
                tab.click(selector, button='right')
            else:
                tab.mouse.click(1278, 718, button='right')
            menu.wait_for()
            box = menu.bounding_box()
            assert box['x'] + box['width'] <= 1280 and box['y'] + box['height'] <= 720

        def choose(label):
            menu.get_by_role('menuitem', name=label, exact=True).click()

        def escape():
            tab.keyboard.press('Escape')
            tab.wait_for_selector('dialog, #context-menu:popover-open', state='detached')

        assert not tab.evaluate("performance.getEntriesByType('resource').some(e=>e.name.endsWith('/settings.css'))")
        # Observe real CSS transitions without depending on screenshot timing.
        tab.emulate_media(reduced_motion='no-preference')
        tab.evaluate('''() => {
          window.motionLog = []
          document.addEventListener('transitionrun', e => {
            if (e.propertyName !== 'opacity' || e.pseudoElement) return
            const el = e.target
            if (!el.matches('dialog,#engines,#context-menu')) return
            el.dataset.motionStarted = 'true'
            motionLog.push([el.id || 'dialog', el.matches('[open],:popover-open,#engines:not([hidden])')])
          })
        }''')
        for trigger, surface in [('#settings','dialog'), ('#add','dialog'), ('#new-group','dialog'),
                                 ('#engine','#engines'), (None,'#context-menu')]:
            tab.evaluate('motionLog.length = 0')
            if trigger:
                tab.click(trigger)
            else:
                open_menu()
            tab.wait_for_selector(surface + '[data-motion-started]', state='attached')
            tab.eval_on_selector(surface, 'el => Promise.all(el.getAnimations().map(a => a.finished)).then(() => true)')
            tab.keyboard.press('Escape')
            tab.wait_for_selector(surface, state='hidden')
            name = surface.lstrip('#')
            assert tab.evaluate('motionLog') == [[name, True], [name, False]], surface
        # The drawer must preserve its tracks after Chrome clears [open].
        for width in (1280, 375):
            tab.set_viewport_size(dict(width=width, height=720))
            tab.click('#settings')
            frames = tab.eval_on_selector('.settings-panel', '''async el => {
              await Promise.all(el.getAnimations().map(a => a.finished))
              const layout = () => [...el.children].map(c =>
                [c.offsetLeft, c.offsetTop, c.offsetWidth, c.offsetHeight])
              const samples = [layout()]
              el.querySelector('header button').click()
              while (el.isConnected && el.offsetWidth) {
                samples.push(layout())
                await new Promise(requestAnimationFrame)
              }
              return samples
            }''')
            print(width, 'drawer frames', len(frames), frames[:2])
            assert len(frames) > 1 and all(f == frames[0] for f in frames), frames
            tab.wait_for_selector('dialog', state='detached')
        tab.set_viewport_size(dict(width=1280, height=720))
        # A closing menu must not clear the next menu's buttons.
        open_menu()
        tab.evaluate('''() => {
          const menu = document.querySelector('#context-menu')
          menu.hidePopover()
          menu.showPopover()
        }''')
        tab.wait_for_selector('#context-menu:popover-open button')
        escape()
        tab.click('#settings')
        assert tab.locator('#groups').bounding_box()['x'] > 1200
        assert tab.locator('#settings').bounding_box()['x'] > 1200
        assert tab.locator('.settings-panel').bounding_box()['x'] > 700
        drawer = tab.locator('.settings-panel')
        assert drawer.evaluate("el => getComputedStyle(el).transitionDuration.split(',')[0]") == '0.22s'
        drawer.evaluate("el => Promise.all(el.getAnimations().map(a => a.finished)).then(() => true)")
        assert drawer.evaluate("el => el.getBoundingClientRect().right === innerWidth")
        assert not tab.locator('.sections #general').count()
        assert tab.is_visible('#search[aria-pressed=true]')
        assert tab.is_visible('#preferred-engine') and not tab.is_visible('#start-group')
        tab.click('#links')
        assert not tab.is_visible('#preferred-engine')
        tab.click('#start-group')
        assert tab.eval_on_selector('#start-group', "s => s.matches(':open') && getComputedStyle(s,'::picker(select)').appearance === 'base-select'")
        tab.keyboard.press('Escape')
        tab.select_option('#start-group', 'study')
        tab.wait_for_selector('#start-group:enabled')
        assert tab.evaluate("async () => (await chrome.storage.local.get('groups')).groups.some(g => g.id === 'study' && g.isDefault)")
        tab.reload()
        tab.wait_for_selector('[data-group=study][aria-pressed=true]')
        tab.emulate_media(reduced_motion='reduce')
        tab.click('#settings')
        assert drawer.evaluate("el => getComputedStyle(el).transitionDuration") == '0s'
        tab.click('#links')
        tab.select_option('#start-group', '')
        tab.wait_for_selector('#start-group:enabled')
        assert tab.evaluate("async () => !(await chrome.storage.local.get('groups')).groups.some(g => g.isDefault)")
        tab.mouse.click(110, 110)
        tab.emulate_media(reduced_motion='no-preference')
        tab.wait_for_selector('dialog', state='detached')
        tab.reload()
        tab.wait_for_selector('[data-group=dev][aria-pressed=true]')
        assert tab.eval_on_selector('main input', """el => el.dispatchEvent(
          new MouseEvent('contextmenu', {bubbles:true, cancelable:true}))""")
        assert not tab.evaluate("performance.getEntriesByType('resource').some(e=>e.name.includes('context-menu'))")
        open_menu()
        tab.keyboard.press('End')
        assert tab.evaluate('document.activeElement.textContent') == '设置'
        escape()
        open_menu()
        choose('添加网站')
        tab.fill('[name=address]', 'github.com')
        tab.click('dialog footer button:last-child')
        tab.wait_for_selector('nav a')
        open_menu('nav a img')
        choose('编辑网站')
        tab.wait_for_selector('[name=address]')
        escape()
        open_menu('nav a')
        choose('移动至分组')
        choose('学习')
        tab.wait_for_selector('nav a', state='detached')
        tab.click('[data-group=study]')
        tab.wait_for_selector('nav a')
        open_menu('[data-group=study]')
        choose('设为默认分组')
        tab.wait_for_selector('[data-group=study][aria-pressed=true]')
        open_menu('[data-group=study]')
        choose('删除分组')
        tab.select_option('[name=target]', 'dev')
        tab.click('.confirm-delete')
        tab.wait_for_selector('[data-group=study]', state='detached')
        tab.wait_for_selector('nav a')
        open_menu('nav a')
        choose('删除网站')
        tab.click('dialog [value=cancel]')
        tab.wait_for_selector('dialog', state='detached')
        assert tab.locator('nav a').count() == 1
        open_menu('nav a')
        choose('删除网站')
        tab.click('dialog [value=ok]')
        tab.wait_for_selector('dialog', state='detached')
        tab.wait_for_selector('nav a', state='detached')
        open_menu('time')
        choose('隐藏时钟')
        tab.wait_for_selector('time', state='hidden')
        open_menu()
        choose('显示时钟')
        tab.wait_for_selector('time')
        open_menu('time')
        choose('时钟设置')
        tab.wait_for_selector('dialog input[type=checkbox]:focus')
        escape()
        open_menu()
        choose('极简模式')
        assert tab.is_hidden('nav') and tab.is_visible('main input')
        open_menu()
        escape()
        assert tab.is_hidden('nav')
        tab.keyboard.press('Escape')
        tab.wait_for_selector('nav')
        for label, selector in [('更换壁纸', '.wall-preview'), ('数据管理', '#export-data'),
                                ('添加分组', '[name=groupName]'), ('设置', '#background')]:
            open_menu()
            choose(label)
            tab.wait_for_selector(selector)
            escape()
        # The menu should let the underlying page show through without copying the wallpaper.
        tab.evaluate('''async () => {
          const canvas = document.createElement('canvas')
          canvas.width = 1280
          canvas.height = 720
          const ctx = canvas.getContext('2d')
          ctx.fillStyle = '#184438'
          ctx.fillRect(0,0,640,720)
          ctx.fillStyle = '#593247'
          ctx.fillRect(640,0,640,720)
          const blob = await new Promise(resolve => canvas.toBlob(resolve))
          const {saveWallpaper} = await import('./wallpaper.js')
          await saveWallpaper([{size:[1280,720],blob}], '#263f38')
        }''')
        tab.wait_for_selector('#wallpaper')
        tab.evaluate('document.querySelector("#wallpaper").decode()')
        tab.mouse.click(560, 100, button='right')
        menu.wait_for()
        assert not menu.locator('canvas').count()
        assert menu.evaluate("el => getComputedStyle(el).backdropFilter.includes('blur(')")
        escape()
        print('translucent wallpaper menu OK')
        tab.set_viewport_size({'width': 375, 'height': 440})
        # Let the resize handler close any previous popover before opening a new one.
        tab.evaluate('() => new Promise(resolve => requestAnimationFrame(() => resolve()))')
        tab.mouse.click(373, 438, button='right')
        menu.wait_for()
        box = menu.bounding_box()
        assert box['x'] + box['width'] <= 375 and box['y'] + box['height'] <= 440
        escape()
        tab.evaluate('''async () => {
          const {groups} = await chrome.storage.local.get('groups')
          await chrome.storage.local.set({groups: groups.slice(0,1)})
        }''')
        tab.wait_for_selector('[data-group=play]', state='detached')
        open_menu('[data-group=dev]')
        assert not menu.get_by_text('删除分组').count()
        escape()
        assert not errors, errors
        print('context menus, native input, keyboard, move, migration, clock and minimal mode OK')
    finally:
        browser.close()
