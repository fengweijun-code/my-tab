import { showDialog, playMotion } from './motion.js'
import { changePreference } from './store.js'
import { engines } from './search.js'
import { groups, updateGroups } from './home.js'

const sheet = document.createElement('link')
sheet.rel = 'stylesheet'
sheet.href = 'settings.css'
await new Promise((resolve, reject) => {
  sheet.onload = resolve
  sheet.onerror = reject
  document.head.append(sheet)
})

const sections = [
  ['search', '搜索栏', 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6'],
  ['links', '快捷入口', 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z'],
  ['clock', '时间与日期', 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 7v5l3 2'],
  ['background', '主题与壁纸', 'M3 4h18v16H3zM3 16l5-5 4 4 3-3 6 6M16 8h.1'],
  ['layout', '页面布局', 'M3 4h18v16H3zM3 10h18m-6 0v10'],
  ['manage', '数据管理', 'M4 6a8 3 0 1 1 16 0 8 3 0 1 1-16 0Zm0 0v12a8 3 0 0 0 16 0V6M4 12a8 3 0 0 0 16 0'],
  ['about', '关于', 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0ZM12 11v6m0-10v.2']
]

export function openSettings(initial = sections[0][0]) {
  if (document.querySelector('dialog[open]')) return
  const dialog = document.createElement('dialog')
  dialog.className = 'preferences settings-panel'
  dialog.dataset.motion = 'drawer'
  dialog.setAttribute('closedby', 'any')
  dialog.setAttribute('aria-label', '设置')
  const version = document.querySelector('#settings').dataset.version
  dialog.innerHTML = `
    <aside><h2>设置</h2><div class="sections"></div><div class="version">My Tab · v${version}</div></aside>
    <div class="details">
      <header><h2 id="settings-title"></h2><button aria-label="关闭设置">×</button></header>
      <section aria-labelledby="settings-title"></section>
      <div role="alert"></div>
    </div>`
  const details = dialog.querySelector('.details')
  const choices = dialog.querySelector('.sections')
  const controls = document.createElement('div')
  controls.className = 'controls'
  controls.innerHTML = `
    <label class="preference" data-page="clock">显示时钟<input type="checkbox" role="switch" data-motion="jelly"></label>
    <label class="preference" data-page="search">搜索引擎<select id="preferred-engine"><button type="button"><selectedcontent></selectedcontent></button></select></label>
    <label class="preference" data-page="links">默认分组<select id="start-group"></select></label>`
  const toggle = controls.querySelector('input')
  const engine = controls.querySelector('#preferred-engine')
  const start = controls.querySelector('#start-group')
  const error = dialog.querySelector('[role=alert]')
  for (const [name] of engines) {
    const option = new Option(name, name)
    const logo = new Image(18, 18)
    logo.alt = ''
    logo.src = 'icons/' + name.toLowerCase() + '.svg'
    option.prepend(logo)
    engine.add(option)
  }
  function refresh() {
    toggle.checked = !document.querySelector('time').hidden
    engine.value = localStorage.getItem('searchEngine') || engines[0][0]
    start.replaceChildren(new Option('跟随首个分组', ''))
    for (const group of groups) start.add(new Option(group.name, group.id))
    start.value = groups.find(g => g.isDefault)?.id ?? ''
  }
  refresh()
  const storage = chrome.storage?.local
  storage?.onChanged.addListener(refresh)
  controls.onchange = async ({ target }) => {
    error.textContent = ''
    target.disabled = true
    try {
      if (target === start) {
        await updateGroups(groups.map(g => ({ ...g, isDefault: g.id === start.value })))
      } else {
        const change = target === toggle ? { showClock: toggle.checked } : { searchEngine: engine.value }
        await changePreference(change)
      }
    } catch {
      refresh()
      error.textContent = '保存失败，请检查存储空间或重新打开设置。'
      return
    } finally {
      target.disabled = false
    }
    playMotion(target, 'glow')
  }
  let cleanup
  async function display(id) {
    if (dialog.inert || choices.querySelector('[aria-pressed=true]')?.id === id) return
    cleanup?.()
    cleanup = null
    for (const button of choices.children) button.setAttribute('aria-pressed', button.id === id)
    const panel = document.createElement('section')
    details.querySelector('section').replaceWith(panel)
    details.querySelector('h2').textContent = sections.find(([key]) => key === id)[1]
    panel.setAttribute('aria-labelledby', 'settings-title')
    error.textContent = ''
    details.scrollTop = 0
    try {
      if (id === 'background') {
        const { openWallpaper } = await import('./wallpaper-settings.js')
        if (panel.isConnected) cleanup = openWallpaper(panel, dialog)
      } else if (id === 'manage') {
        const { openData } = await import('./data.js')
        if (panel.isConnected) openData(panel)
      } else if (id === 'about') {
        panel.textContent = 'My Tab · v' + version
        if (version !== chrome.runtime.getManifest().version) {
          panel.append(' · 请在 chrome://extensions/ 重新加载插件。')
        }
        const credit = document.createElement('p')
        credit.className = 'design-credit'
        credit.innerHTML = `玻璃材质与交互动效参考
          <a href="https://github.com/ruiqichenbiec/design-systems" target="_blank" rel="noopener noreferrer">Lens（透镜） · GitHub ↗</a>
          <small>© 2026 DayDreamInAReverie · MIT</small>`
        panel.append(credit)
      } else if (id === 'layout') {
        panel.textContent = '暂无布局选项'
      } else {
        for (const row of controls.children) row.hidden = row.dataset.page !== id
        panel.append(controls)
      }
    } catch {
      if (panel.isConnected) error.textContent = '无法加载设置，请重新打开新标签页。'
    }
  }
  for (const [id, label, path] of sections) {
    const button = document.createElement('button')
    button.id = id
    button.dataset.motion = 'spring'
    button.innerHTML = `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${path}"/></svg>${label}`
    button.onclick = () => display(id)
    choices.append(button)
  }
  dialog.querySelector('header button').onclick = () => dialog.close()
  document.body.append(dialog)
  dialog.oncancel = event => { if (dialog.inert) event.preventDefault() }
  showDialog(dialog, () => {
    cleanup?.()
    storage?.onChanged.removeListener(refresh)
  })
  display(initial)
  choices.querySelector('[aria-pressed=true]').focus()
}
