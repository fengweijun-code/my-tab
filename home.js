import { showDialog } from './motion.js'
import { apply } from './search.js'

export function syncPreferences({ searchEngine, showClock }) {
  localStorage.setItem('searchEngine', searchEngine)
  localStorage.setItem('hideClock', showClock ? '0' : '1')
  apply(searchEngine)
  syncClock()
}

const clock = document.querySelector('time')
const settings = document.querySelector('#settings')
settings.onclick = async () => (await import('./settings.js')).openSettings()
function syncClock() {
  clock.hidden = localStorage.getItem('hideClock') === '1'
  tick()
}
window.addEventListener('storage', e => { if (e.key === 'hideClock') syncClock() })
let timer
function tick() {
  clearTimeout(timer)
  if (clock.hidden || document.hidden) return
  const now = new Date()
  clock.textContent = now.toTimeString().slice(0, 5)
  timer = setTimeout(tick, 60000 - now.getTime() % 60000)
}
document.addEventListener('visibilitychange', tick)
syncClock()

const nav = document.querySelector('nav')
const add = document.querySelector('#add')
const rail = document.querySelector('#groups')
const legacyHome = { id: 'home', name: '常用', icon: '主页' }
export const defaults = [
  { id: 'dev', name: '开发', icon: '代码' },
  { id: 'study', name: '学习', icon: '书本' },
  { id: 'play', name: '娱乐', icon: '游戏' },
  { id: 'shop', name: '购物', icon: '购物袋' }
]
export let groups = defaults
let active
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
  const expected = { groups, shortcuts: items }
  const changes = { shortcuts }
  if (updatedGroups) changes.groups = updatedGroups
  if (storage) {
    const { commit } = await import('./store.js')
    await commit(changes, updatedGroups ? '删除分组' : '网站变更', expected)
  }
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
  ['twitch.tv', 'twitch'], ['baidu.com', 'baidu'], ['zhihu.com', 'zhihu'], ['google.com', 'google'], ['www.google.com', 'google']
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
  if (item.customIcon) {
    const { src, shape, zoom, x, y } = item.customIcon
    tile.dataset.shape = shape
    icon.style.transform = 'translate(' + x + '%, ' + y + '%) scale(' + zoom / 100 + ')'
    icon.onerror = () => {
      delete tile.dataset.shape
      tile.replaceChildren()
      loadIcon(tile, { ...item, customIcon: null })
    }
    icon.src = src
    return
  }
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
  link.title = item.name + ' · 右键管理'
  link.dataset.shortcut = item.id
  const tile = document.createElement('span')
  loadIcon(tile, item)
  const label = document.createElement('small')
  label.textContent = item.name
  link.append(tile, label)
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
// Only the old built-in group has the reserved id "home". Convert it once.
function upgrade(previous, shortcuts) {
  const old = previous.find(g => g.id === 'home')
  const assigned = shortcuts.map(item => {
    if (previous.some(g => g.id === item.group)) return item
    return { ...item, group: old?.id ?? previous[0].id }
  })
  if (!old) return { groups: previous, shortcuts: assigned }
  const keep = previous.length === 1 || old.name !== legacyHome.name ||
    old.icon !== legacyHome.icon || assigned.some(item => item.group === old.id)
  const next = previous.filter(g => keep || g !== old).map(g =>
    g === old ? { ...g, id: 'legacy-home' } : g)
  return {
    groups: next,
    shortcuts: assigned.map(item => item.group === old.id ? { ...item, group: 'legacy-home' } : item)
  }
}

async function init() {
  const pending = JSON.parse(localStorage.getItem('shortcuts') || '[]')
  const localGroups = JSON.parse(localStorage.getItem('groups'))
  const data = storage ? await storage.get(['groups', 'shortcuts', 'preferences']) : {}
  const saved = data.shortcuts ?? []
  const shortcuts = [...saved, ...pending.filter(p => !saved.some(s => s.id === p.id))]
  const previous = data.groups ?? localGroups ?? [legacyHome, ...defaults]
  const next = upgrade(previous.length ? previous : defaults, shortcuts)
  if (storage) {
    const changes = {}
    if (JSON.stringify(next.groups) !== JSON.stringify(data.groups)) changes.groups = next.groups
    if (pending.length || JSON.stringify(next.shortcuts) !== JSON.stringify(saved)) changes.shortcuts = next.shortcuts
    if (Object.keys(changes).length) await storage.set(changes)
    if (pending.length) localStorage.removeItem('shortcuts')
    if (localGroups) localStorage.removeItem('groups')
    if (data.preferences && (data.preferences.searchEngine !== localStorage.getItem('searchEngine') ||
        data.preferences.showClock === clock.hidden)) syncPreferences(data.preferences)
    storage.onChanged.addListener(changes => {
      if (changes.preferences?.newValue) syncPreferences(changes.preferences.newValue)
      if (changes.groups) setGroups(changes.groups.newValue ?? defaults)
      if (changes.shortcuts) render(changes.shortcuts.newValue ?? [])
    })
  } else {
    localStorage.setItem('groups', JSON.stringify(next.groups))
    localStorage.setItem('shortcuts', JSON.stringify(next.shortcuts))
    window.addEventListener('storage', event => {
      if (event.key === 'groups') setGroups(JSON.parse(event.newValue) ?? defaults)
      if (event.key === 'shortcuts') render(JSON.parse(event.newValue || '[]'))
    })
  }
  setGroups(next.groups)
  render(next.shortcuts)
  add.onclick = () => edit()
}

export const paths = {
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
  return groups.some(g => g.id === item.group) ? item.group : groups[0].id
}

export function showDefault() {
  selectGroup((groups.find(g => g.isDefault) ?? groups[0]).id)
}

function selectGroup(id) {
  active = id
  for (const button of rail.querySelectorAll('[data-group]')) {
    button.setAttribute('aria-pressed', button.dataset.group === id)
  }
  rail.querySelector('[aria-pressed=true]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  render(items)
}

export async function updateGroups(next) {
  const expected = { groups }
  if (storage) {
    const { commit } = await import('./store.js')
    await commit({ groups: next }, '分组变更', expected)
  }
  else localStorage.setItem('groups', JSON.stringify(next))
  setGroups(next)
}

function setGroups(next) {
  if (rail.childElementCount && JSON.stringify(groups) === JSON.stringify(next)) return
  tip.hidden = true
  groups = next.length ? next : defaults
  const more = document.createElement('button')
  more.id = 'new-group'
  more.dataset.motion = 'spring'
  more.setAttribute('aria-label', '新建分组')
  more.append(symbol('新增'))
  more.onclick = () => groupEditor()
  rail.replaceChildren(...groups.map(groupButton), more)
  const start = groups.find(g => g.isDefault) ?? groups[0]
  selectGroup(groups.some(g => g.id === active) ? active : start.id)
}

function groupButton(group) {
  const button = document.createElement('button')
  button.dataset.group = group.id
  button.dataset.motion = 'spring'
  button.setAttribute('aria-label', group.name)
  button.setAttribute('aria-description', '右键管理，拖动排序')
  button.append(symbol(group.icon))
  button.onclick = () => selectGroup(group.id)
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

function deleteGroup(form, dialog, group) {
  const count = items.filter(item => groupOf(item) === group.id).length
  form.innerHTML = `<h2 id="group-heading"></h2>
    <label>将网站移至<select name="target"><option value="">请选择分组</option></select></label>
    <p role="alert"></p>
    <footer><button type="button">取消</button><button class="confirm-delete">确认删除</button></footer>`
  form.querySelector('h2').textContent = '删除“' + group.name + '”？'
  const target = form.elements.target
  target.parentElement.hidden = !count
  target.required = Boolean(count)
  for (const g of groups) {
    if (g.id !== group.id) target.add(new Option(g.name, g.id))
  }
  if (count) {
    form.querySelector('.confirm-delete').textContent = '迁移 ' + count + ' 个网站并删除'
    target.focus()
  }
  form.querySelector('button').onclick = () => dialog.close()
  form.onsubmit = async event => {
    event.preventDefault()
    const remaining = groups.filter(g => g.id !== group.id)
    const affected = items.filter(item => groupOf(item) === group.id)
    const error = form.querySelector('[role=alert]')
    if (count && !target.value) {
      error.textContent = '请选择迁移目标分组。'
      target.focus()
      return
    }
    if (!remaining.length || remaining.length === groups.length || affected.length !== count ||
        (count && !remaining.some(g => g.id === target.value))) {
      error.textContent = '分组已变更，请取消后重试。'
      return
    }
    try {
      const next = items.map(item => groupOf(item) === group.id ? { ...item, group: target.value } : item)
      await save(next, remaining)
      dialog.close()
    } catch { error.textContent = '删除失败，请重试。' }
  }
}

function groupEditor(group, deleting = false) {
  const dialog = document.createElement('dialog')
  dialog.setAttribute('aria-labelledby', 'group-heading')
  dialog.innerHTML = `<form novalidate>
    <h2 id="group-heading"></h2>
    <label>分组名称<input name="groupName" maxlength="16" required autofocus></label>
    <fieldset><legend>分组图标</legend><div class="symbols"></div></fieldset>
    <label class="default-group"><input type="checkbox" name="start">设为新标签页默认分组</label>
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
  form.elements.start.checked = Boolean(group?.isDefault)
  let icon = group?.icon ?? '文件夹'
  const choices = form.querySelector('.symbols')
  for (const name of Object.keys(paths)) {
    if (name === '新增') continue
    const option = document.createElement('button')
    option.type = 'button'
    option.dataset.motion = 'spring'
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
  remove.hidden = !group || groups.length === 1
  remove.onclick = () => deleteGroup(form, dialog, group)
  form.onsubmit = async event => {
    event.preventDefault()
    const name = field.value.trim()
    if (!name || groups.some(g => g.name === name && g.id !== group?.id)) {
      error.textContent = '请输入不重复的分组名称。'
      return
    }
    const isDefault = form.elements.start.checked
    const entry = { id: group?.id ?? crypto.randomUUID(), name, icon, isDefault }
    try {
      const next = groups.map(g => {
        if (g.id === entry.id) return entry
        return isDefault && g.isDefault ? { ...g, isDefault: false } : g
      })
      if (!group) next.push(entry)
      await updateGroups(next)
      if (!group) selectGroup(entry.id)
      dialog.close()
    } catch { error.textContent = '保存失败，请重试。' }
  }
  document.body.append(dialog)
  if (deleting) deleteGroup(form, dialog, group)
  showDialog(dialog)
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
  const x = bottom ? rect.left + (rect.width - tip.offsetWidth) / 2 : rect.left - tip.offsetWidth - 16
  tip.style.left = Math.max(6, Math.min(innerWidth - tip.offsetWidth - 6, x)) + 'px'
  tip.style.top = (bottom ? rect.top - tip.offsetHeight - 14 : rect.top + (rect.height - tip.offsetHeight) / 2) + 'px'
}
for (const type of ['mouseover', 'focusin', 'dragenter']) rail.addEventListener(type, showName)
for (const type of ['mouseout', 'focusout', 'click', 'scroll', 'dragleave', 'drop', 'contextmenu']) {
  rail.addEventListener(type, () => { tip.hidden = true })
}

let menuRequest = 0
document.addEventListener('contextmenu', async event => {
  const request = ++menuRequest
  const target = event.target
  if (event.shiftKey || target.closest('form, dialog, input, textarea, [contenteditable], #context-menu')) return
  event.preventDefault()
  const { clientX: x, clientY: y } = event
  try {
    const { openMenu } = await import('./context-menu.js')
    if (request !== menuRequest || !target.isConnected || document.querySelector('dialog[open]')) return
    openMenu({ target, x, y, groups, items, active, edit, groupEditor, updateGroups, save })
  } catch { report() }
})

init().catch(report)
