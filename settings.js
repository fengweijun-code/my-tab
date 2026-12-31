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
    <div class="version">My Tab · v${version}</div>`
  if (reloadNeeded) {
    const hint = document.createElement('p')
    hint.textContent = 'Chrome 加载的版本与当前页面不一致。请在 chrome://extensions/ 重新加载 My Tab，再打开新标签页。'
    dialog.append(hint)
  }
  const toggle = dialog.querySelector('input')
  toggle.checked = !document.querySelector('time').hidden
  toggle.onchange = () => {
    localStorage.setItem('hideClock', toggle.checked ? '0' : '1')
    window.dispatchEvent(new Event('clockchange'))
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
