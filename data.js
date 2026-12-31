import { showDefault } from './home.js'
import { read, commit, merge, validate, fresh } from './store.js'

const version = document.querySelector('#settings').dataset.version
const maxBytes = 10 * 1024 * 1024
const summary = data => data.groups.length + ' 个分组 · ' + data.shortcuts.length + ' 个网站'
const preferences = data => {
  const home = data.groups.find(g => g.isDefault) ?? data.groups[0]
  return '首页 ' + home.name + ' · ' + data.preferences.searchEngine + ' · 时钟' + (data.preferences.showClock ? '开启' : '关闭')
}

function download(data) {
  const json = JSON.stringify({ app:'my-tab', schema:1, version, exportedAt:new Date().toISOString(), data })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([json], {type:'application/json'}))
  a.download = 'my-tab-' + version + '-' + new Date().toISOString().slice(0,10) + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

async function parse(file) {
  if (file.size > maxBytes) throw new Error('文件不能超过 10 MiB。')
  let backup
  try { backup = JSON.parse((await file.text()).replace(/^\uFEFF/, '')) }
  catch { throw new Error('文件无法读取，请选择有效的 JSON 文件。') }
  if (backup?.app !== 'my-tab') throw new Error('这不是 My Tab 配置文件。')
  if (backup.schema !== 1 || typeof backup.version !== 'string' || !/^\d+\.\d+\.\d+$/.test(backup.version)) throw new Error('备份格式版本不兼容。')
  const config = validate(backup.data)
  const sources = new Set(config.shortcuts.map(s => s.customIcon?.src).filter(Boolean))
  for (const src of sources) {
    const image = new Image()
    image.src = src
    try { await image.decode() } catch { throw new Error('备份包含损坏的图标。') }
    if (image.naturalWidth > 192 || image.naturalHeight > 192) throw new Error('备份图标尺寸过大。')
  }
  return config
}

export function openData(back) {
  if (!document.querySelector('#data-css')) {
    const css = document.createElement('link')
    css.id = 'data-css'
    css.rel = 'stylesheet'
    css.href = 'data.css'
    document.head.append(css)
  }
  const dialog = document.createElement('dialog')
  dialog.className = 'preferences data'
  dialog.setAttribute('aria-labelledby','data-title')
  dialog.innerHTML = `
    <header><button aria-label="返回设置">‹</button><h2 id="data-title">数据管理</h2>
      <button aria-label="关闭">×</button></header>
    <div class="data-panel"></div>
    <p role="alert"></p>`
  const panel = dialog.querySelector('.data-panel')
  const error = dialog.querySelector('[role=alert]')
  const close = () => { dialog.close(); dialog.remove() }
  dialog.querySelector('header button').onclick = () => { close(); back() }
  dialog.querySelector('header button:last-child').onclick = close
  dialog.onclose = () => dialog.remove()
  document.body.append(dialog)
  dialog.showModal()

  function task(action) {
    return async () => {
      panel.inert = true
      error.textContent = ''
      try { await action() }
      catch (e) { error.textContent = e.message }
      finally { panel.inert = false }
    }
  }

  async function overview(message = '') {
    const { current, snapshots } = await read()
    panel.innerHTML = `
      <p role="status"></p>
      <div class="summary"><strong></strong><small></small></div>
      <div class="transfer"><button id="export-data">导出 JSON</button>
        <button id="import-data">导入 JSON</button></div>
      <input type="file" accept=".json,application/json" hidden>
      <h3>自动备份</h3>
      <small>更改前保留最近 3 份配置，仅存本机。卸载前请导出。</small>
      <div id="history"></div>
      <button id="reset-data">恢复默认设置</button>`
    panel.querySelector('[role=status]').textContent = message
    panel.querySelector('strong').textContent = summary(current)
    panel.querySelector('small').textContent = preferences(current)
    panel.querySelector('#export-data').onclick = task(async () => download((await read()).current))
    const file = panel.querySelector('input')
    panel.querySelector('#import-data').onclick = () => file.click()
    file.onchange = task(async () => {
      const selected = file.files[0]
      file.value = ''
      if (selected) preview(current, await parse(selected), '导入')
    })
    const history = panel.querySelector('#history')
    if (!snapshots.length) history.textContent = '暂无备份'
    for (const snapshot of snapshots) {
      const row = document.createElement('div')
      row.innerHTML = '<div><b></b><small></small></div><button>恢复</button>'
      row.querySelector('b').textContent = new Date(snapshot.at).toLocaleString('zh-CN',{hour12:false})
      row.querySelector('small').textContent = snapshot.reason + ' · ' + summary(snapshot.data)
      row.querySelector('button').onclick = task(() => preview(current, validate(snapshot.data), '恢复快照'))
      history.append(row)
    }
    panel.querySelector('#reset-data').onclick = task(() => preview(current, validate(fresh()), '恢复默认'))
  }

  function preview(current, incoming, reason) {
    const importing = reason === '导入'
    panel.innerHTML = `
      <h3></h3>
      <label>导入方式<select><option value="merge">合并导入</option><option value="replace">覆盖导入</option></select></label>
      <small class="source"></small>
      <div class="summary"><strong></strong><small></small></div>
      <p class="impact"></p>
      <small>确认前不会修改数据。写入前自动备份当前配置。</small>
      <footer><button>取消</button><button id="commit-data"></button></footer>`
    panel.querySelector('h3').textContent = reason + '预览'
    panel.querySelector('label').hidden = !importing
    panel.querySelector('.source').textContent = '当前 ' + summary(current) + (importing ? '。文件含 ' + summary(incoming) : '')
    const mode = panel.querySelector('select')
    const confirm = panel.querySelector('#commit-data')
    panel.querySelector('footer button').onclick = task(() => overview())
    function update() {
      const combining = importing && mode.value === 'merge'
      const next = combining ? merge(current, incoming) : incoming
      const action = importing ? (combining ? '合并导入' : '覆盖导入') : reason
      const added = next.shortcuts.length - current.shortcuts.length
      const repeats = incoming.shortcuts.length - new Set(incoming.shortcuts.map(s => JSON.stringify([s.group,s.url]))).size
      panel.querySelector('strong').textContent = '操作后 ' + summary(next)
      panel.querySelector('.summary small').textContent = preferences(next)
      panel.querySelector('.impact').textContent = combining
        ? '按名称合并分组，保留本机偏好。新增 ' + added + ' 个网站，跳过同组重复网址 ' + (incoming.shortcuts.length-added) + ' 个。'
        : (importing && repeats ? '文件内有 ' + repeats + ' 个同组重复网址，将原样保留。' : '') +
          (reason === '恢复默认' ? '清空全部网站并重置分组和偏好。保留备份记录。' : '将替换本机所有分组、网站和偏好。')
      confirm.textContent = '确认' + action
      confirm.classList.toggle('confirm-delete', !combining)
      confirm.onclick = task(async () => {
        const changed = await commit(next, action, current)
        if (changed && !combining) showDefault()
        await overview(changed ? action + '成功' : '配置相同，无需更新。')
      })
    }
    mode.onchange = update
    update()
  }
  task(() => overview())()
}
