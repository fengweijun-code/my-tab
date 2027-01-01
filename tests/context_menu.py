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
        tab.once('dialog', lambda dialog: dialog.dismiss())
        choose('删除网站')
        assert tab.locator('nav a').count() == 1
        open_menu('nav a')
        tab.once('dialog', lambda dialog: dialog.accept())
        choose('删除网站')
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
