const clock = document.querySelector('time')
let timer
function tick() {
  clearTimeout(timer)
  if (document.hidden) return
  const now = new Date()
  clock.textContent = now.toTimeString().slice(0, 5)
  timer = setTimeout(tick, 60000 - now.getTime() % 60000)
}
document.addEventListener('visibilitychange', tick)
tick()

const nav = document.querySelector('nav')
const add = document.querySelector('#add')
const rail = document.querySelector('#groups')
const defaults = [
  { id: 'home', name: '常用', icon: '主页' },
  { id: 'dev', name: '开发', icon: '代码' },
  { id: 'study', name: '学习', icon: '书本' },
  { id: 'play', name: '娱乐', icon: '游戏' },
  { id: 'shop', name: '购物', icon: '购物袋' }
]
let groups = defaults
let active = 'home'
let movingGroup
let items = []
let dragging
const storage = globalThis.chrome?.storage?.local

function report() {
  document.querySelector('#error').textContent = '快捷入口读写失败，请重新加载扩展。'
}

async function edit(item) {
  const group = active
  const { openEditor } = await import('./editor.js')
  openEditor(item, async value => {
    const next = [...items]
    if (!item) next.push({ id: crypto.randomUUID(), group, ...value })
    else {
      const index = next.findIndex(entry => entry.id === item.id)
      if (index < 0) throw new Error('网站已被删除')
      if (value) next[index] = { ...item, ...value }
      else next.splice(index, 1)
    }
    await save(next)
  })
}

async function save(shortcuts, updatedGroups) {
  const changes = { shortcuts }
  if (updatedGroups) changes.groups = updatedGroups
  if (storage) await storage.set(changes)
  else {
    localStorage.setItem('shortcuts', JSON.stringify(shortcuts))
    if (updatedGroups) localStorage.setItem('groups', JSON.stringify(updatedGroups))
  }
  if (updatedGroups) setGroups(updatedGroups)
  if (JSON.stringify(items) !== JSON.stringify(shortcuts)) render(shortcuts)
  document.querySelector('#error').textContent = ''
}

const brands = new Map([
  ['bilibili.com', 'bilibili'], ['b23.tv', 'bilibili'],
  ['douyin.com', 'douyin'], ['github.com', 'github'],
  ['youtube.com', 'youtube'], ['youtu.be', 'youtube'],
  ['zhihu.com', 'zhihu'], ['google.com', 'google'], ['www.google.com', 'google']
])

async function favicon(pageUrl) {
  const src = new URL(chrome.runtime.getURL('/_favicon/'))
  src.searchParams.set('pageUrl', pageUrl)
  src.searchParams.set('size', '32')
  const response = await fetch(src)
  if (!response.ok) throw new Error('Favicon unavailable')
  return new Uint8Array(await response.arrayBuffer())
}

// Chrome can return its generic icon with a successful response.
let generic
function loadIcon(tile, item) {
  const icon = new Image(32, 32)
  icon.alt = ''
  icon.draggable = false
  const initial = () => { tile.textContent = Array.from(item.name)[0].toUpperCase() }

  async function fallback() {
    if (!globalThis.chrome?.runtime?.id) return initial()
    try {
      generic ??= favicon('https://my-tab-placeholder.invalid/').catch(() => null)
      const [bytes, placeholder] = await Promise.all([favicon(item.url), generic])
      if (bytes.length === placeholder?.length && bytes.every((b, i) => b === placeholder[i])) {
        return initial()
      }
      const url = URL.createObjectURL(new Blob([bytes], { type: 'image/png' }))
      icon.onload = () => URL.revokeObjectURL(url)
      icon.onerror = () => { URL.revokeObjectURL(url); initial() }
      icon.src = url
    } catch {
      initial()
    }
  }

  tile.append(icon)
  const host = new URL(item.url).hostname.replace(/\.$/, '')
  const domain = host.split('.').slice(-2).join('.')
  const brand = brands.get(domain === 'google.com' ? host : domain)
  if (!brand) return fallback()
  icon.onerror = fallback
  icon.src = 'icons/' + brand + '.svg'
}

function shortcut(item) {
  const link = document.createElement('a')
  link.href = item.url
  link.title = item.name + ' · 右键编辑'
  const tile = document.createElement('span')
  loadIcon(tile, item)
  const label = document.createElement('small')
  label.textContent = item.name
  link.append(tile, label)
  link.oncontextmenu = event => {
    event.preventDefault()
    edit(item)
  }
  link.ondragstart = () => { dragging = item.id }
  link.ondragover = event => {
    if (!dragging || dragging === item.id) return
    event.preventDefault()
    link.classList.add('target')
  }
  link.ondragleave = () => link.classList.remove('target')
  link.ondrop = event => {
    event.preventDefault()
    link.classList.remove('target')
    const from = items.findIndex(entry => entry.id === dragging)
    const to = items.indexOf(item)
    dragging = null
    if (from < 0 || from === to) return
    const next = [...items]
    next.splice(to, 0, ...next.splice(from, 1))
    save(next).catch(report)
  }
  return link
}

function render(shortcuts) {
  items = shortcuts.filter(item => /^https?:\/\//i.test(item.url))
  nav.replaceChildren(...items.filter(item => groupOf(item) === active).map(shortcut), add)
}

document.addEventListener('dragend', () => {
  movingGroup = null
  rail.querySelector('.target')?.classList.remove('target')
  dragging = null
  nav.querySelector('.target')?.classList.remove('target')
})
async function init() {
  const pending = JSON.parse(localStorage.getItem('shortcuts') || '[]')
  if (storage) {
    const data = await storage.get({ shortcuts: [], groups: defaults })
    const { shortcuts } = data
    setGroups(data.groups)
    if (pending.length) {
      const merged = [...shortcuts, ...pending.filter(p => !shortcuts.some(s => s.id === p.id))]
      await save(merged)
      localStorage.removeItem('shortcuts')
    } else render(shortcuts)
    storage.onChanged.addListener(changes => {
      if (changes.groups) setGroups(changes.groups.newValue ?? defaults)
      if (changes.shortcuts) render(changes.shortcuts.newValue ?? [])
    })
  } else {
    setGroups(JSON.parse(localStorage.getItem('groups')) ?? defaults)
    render(pending)
    window.addEventListener('storage', event => {
      if (event.key === 'groups') setGroups(JSON.parse(event.newValue) ?? defaults)
      if (event.key === 'shortcuts') render(JSON.parse(event.newValue || '[]'))
    })
  }
  add.onclick = () => edit()
}

const paths = {
  '主页': 'M3 10 12 3l9 7v10H15v-7H9v7H3Z',
  '代码': 'm7 7-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
  '书本': 'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
  '游戏': 'M8 6h8q4 0 5 6l1 5q0 5-6-1H8q-6 6-6 1l1-5q1-6 5-6M6 11h4m-2-2v4m7-1h.1M18 10h.1',
  '购物袋': 'M4 7h16l1 14H3ZM9 9V6a3 3 0 0 1 6 0v3',
  '收藏': 'M12 2l3 6.5 7 1-5 5 1 7-6-3.5-6 3.5 1-7-5-5 7-1Z',
  '文件夹': 'M2 5h8l2 3h10v12H2Z',
  '工作': 'M3 7h18v13H3ZM9 7V4h6v3M3 12q9 4 18 0m-9 1v3',
  '音乐': 'M10 17a3.5 3 0 1 1-3.5-3H10V6l10-3v12a3.5 3 0 1 1-3.5-3H20',
  '视频': 'M3 5h13v14H3ZM16 10l6-3v10l-6-3Z',
  '新增': 'M12 4v16M4 12h16'
}

function symbol(key) {
  const ns = 'http://www.w3.org/2000/svg'
  const svg = document.createElementNS(ns, 'svg')
  const path = document.createElementNS(ns, 'path')
  svg.setAttribute('viewBox', '0 0 24 24')
  svg.setAttribute('aria-hidden', 'true')
  path.setAttribute('d', paths[key] || paths['文件夹'])
  svg.append(path)
  return svg
}

function groupOf(item) {
  return groups.some(g => g.id === item.group) ? item.group : 'home'
}

function selectGroup(id) {
  active = id
  for (const button of rail.querySelectorAll('[data-group]')) {
    button.setAttribute('aria-pressed', button.dataset.group === id)
  }
  rail.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  render(items)
}

async function updateGroups(next) {
  if (storage) await storage.set({ groups: next })
  else localStorage.setItem('groups', JSON.stringify(next))
  setGroups(next)
}

function setGroups(next) {
  if (rail.childElementCount && JSON.stringify(groups) === JSON.stringify(next)) return
  tip.hidden = true
  groups = next
  const more = document.createElement('button')
  more.id = 'new-group'
  more.setAttribute('aria-label', '新建分组')
  more.append(symbol('新增'))
  more.onclick = () => groupEditor()
  rail.replaceChildren(...groups.map(groupButton), more)
  selectGroup(groups.some(g => g.id === active) ? active : 'home')
}

function groupButton(group) {
  const button = document.createElement('button')
  button.dataset.group = group.id
  button.setAttribute('aria-label', group.name)
  button.setAttribute('aria-description', '右键编辑，拖动排序')
  button.append(symbol(group.icon))
  button.onclick = () => selectGroup(group.id)
  button.oncontextmenu = event => {
    event.preventDefault()
    groupEditor(group)
  }
  button.draggable = true
  button.ondragstart = event => {
    movingGroup = group.id
    event.dataTransfer.setData('text/plain', group.name)
    event.dataTransfer.effectAllowed = 'move'
  }
  button.ondragover = event => {
    if (movingGroup ? movingGroup === group.id : !dragging || group.id === active) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'move'
    button.classList.add('target')
  }
  button.ondragleave = () => button.classList.remove('target')
  button.ondrop = event => {
    event.preventDefault()
    button.classList.remove('target')
    if (movingGroup) {
      const next = [...groups]
      const from = groups.findIndex(g => g.id === movingGroup)
      movingGroup = null
      if (from < 0) return
      next.splice(groups.indexOf(group), 0, ...next.splice(from, 1))
      updateGroups(next).catch(report)
    } else if (dragging) {
      const next = items.map(item => item.id === dragging ? { ...item, group: group.id } : item)
      dragging = null
      save(next).catch(report)
    }
  }
  return button
}

function groupEditor(group) {
  const dialog = document.createElement('dialog')
  dialog.setAttribute('aria-labelledby', 'group-heading')
  dialog.innerHTML = `<form>
    <h2 id="group-heading"></h2>
    <label>分组名称<input name="groupName" maxlength="16" required autofocus></label>
    <fieldset><legend>分组图标</legend><div class="symbols"></div></fieldset>
    <p role="alert"></p>
    <footer><button type="button" class="delete">删除</button>
      <button type="button" class="cancel">取消</button><button>保存</button></footer>
  </form>`
  const form = dialog.querySelector('form')
  const field = form.elements.groupName
  const remove = form.querySelector('.delete')
  const error = form.querySelector('[role=alert]')
  form.querySelector('h2').textContent = group ? '编辑分组' : '新建分组'
  field.value = group?.name ?? ''
  let icon = group?.icon ?? '文件夹'
  const choices = form.querySelector('.symbols')
  for (const name of Object.keys(paths)) {
    if (name === '新增') continue
    const option = document.createElement('button')
    option.type = 'button'
    option.setAttribute('aria-label', name)
    option.setAttribute('aria-pressed', name === icon)
    option.append(symbol(name))
    option.onclick = () => {
      icon = name
      for (const el of choices.children) el.setAttribute('aria-pressed', el === option)
    }
    choices.append(option)
  }
  form.querySelector('.cancel').onclick = () => dialog.close()
  remove.hidden = !group || group.id === 'home'
  remove.onclick = async () => {
    const home = groups.find(g => g.id === 'home')
    if (!confirm('删除“' + group.name + '”？其中的网站会移到“' + home.name + '”。')) return
    try {
      const next = items.map(item => item.group === group.id ? { ...item, group: 'home' } : item)
      await save(next, groups.filter(g => g.id !== group.id))
      dialog.close()
    } catch { error.textContent = '删除失败，请重试。' }
  }
  form.onsubmit = async event => {
    event.preventDefault()
    const name = field.value.trim()
    if (!name || groups.some(g => g.name === name && g.id !== group?.id)) {
      error.textContent = '请输入不重复的分组名称。'
      return
    }
    const entry = { id: group?.id ?? crypto.randomUUID(), name, icon }
    try {
      await updateGroups(group ? groups.map(g => g.id === entry.id ? entry : g) : [...groups, entry])
      if (!group) selectGroup(entry.id)
      dialog.close()
    } catch { error.textContent = '保存失败，请重试。' }
  }
  dialog.onclose = () => dialog.remove()
  document.body.append(dialog)
  dialog.showModal()
}



const tip = document.createElement('div')
tip.id = 'group-tip'
tip.hidden = true
tip.setAttribute('aria-hidden', 'true')
document.body.append(tip)
function showName(event) {
  const button = event.target.closest('button')
  if (!button) return
  const rect = button.getBoundingClientRect()
  tip.textContent = button.getAttribute('aria-label')
  tip.hidden = false
  const bottom = matchMedia('(max-width: 780px)').matches
  const x = bottom ? rect.left + (rect.width - tip.offsetWidth) / 2 : rect.right + 16
  tip.style.left = Math.max(6, Math.min(innerWidth - tip.offsetWidth - 6, x)) + 'px'
  tip.style.top = (bottom ? rect.top - tip.offsetHeight - 14 : rect.top + (rect.height - tip.offsetHeight) / 2) + 'px'
}
for (const type of ['mouseover', 'focusin', 'dragenter']) rail.addEventListener(type, showName)
for (const type of ['mouseout', 'focusout', 'click', 'scroll', 'dragleave', 'drop', 'contextmenu']) {
  rail.addEventListener(type, () => { tip.hidden = true })
}

init().catch(report)
