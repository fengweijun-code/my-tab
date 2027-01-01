import { engines, choose } from './search.js'

export function openSettings() {
  if (document.querySelector('dialog')) return
  const dialog = document.createElement('dialog')
  dialog.className = 'preferences'
  dialog.setAttribute('aria-labelledby', 'settings-title')
  const version = document.querySelector('#settings').dataset.version
  const reloadNeeded = version !== chrome.runtime.getManifest().version
  dialog.innerHTML = `
    <header><h2 id="settings-title">设置</h2>
      <button aria-label="关闭设置">×</button>
    </header>
    <label class="preference">显示时钟<input type="checkbox"></label>
    <label class="preference">搜索引擎<select></select></label>
    <button id="background" class="preference">背景壁纸 <span aria-hidden="true">›</span></button>
    <button id="manage" class="preference">数据管理 <span aria-hidden="true">›</span></button>
    <div class="version">My Tab · v${version}</div>`
  if (reloadNeeded) {
    const hint = document.createElement('p')
    hint.textContent = 'Chrome 加载的版本与当前页面不一致。请在 chrome://extensions/ 重新加载 My Tab，再打开新标签页。'
    dialog.append(hint)
  }
  const toggle = dialog.querySelector('input')
  toggle.checked = !document.querySelector('time').hidden
  toggle.onchange = async () => {
    try {
      const { changePreference } = await import('./store.js')
      await changePreference({ showClock: toggle.checked })
    } catch {
      toggle.checked = !toggle.checked
      alert('时钟设置保存失败，请检查本地存储空间。')
    }
  }
  dialog.querySelector('#background').onclick = async () => {
    const { openWallpaper } = await import('./wallpaper-settings.js')
    if (!dialog.open) return
    dialog.close()
    dialog.remove()
    openWallpaper(openSettings)
  }
  dialog.querySelector('#manage').onclick = async () => {
    const { openData } = await import('./data.js')
    dialog.close()
    dialog.remove()
    openData(openSettings)
  }
  const select = dialog.querySelector('select')
  for (const [name] of engines) select.add(new Option(name, name))
  select.value = localStorage.getItem('searchEngine') || engines[0][0]
  select.onchange = () => choose(select.value)
  dialog.querySelector('header button').onclick = () => dialog.close()
  dialog.addEventListener('close', () => dialog.remove())
  document.body.append(dialog)
  dialog.showModal()
}
