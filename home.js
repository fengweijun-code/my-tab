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
let items = []
let dragging
const storage = globalThis.chrome?.storage?.local

function report() {
  document.querySelector('#error').textContent = '快捷入口读写失败，请重新加载扩展。'
}

async function edit(item) {
  const { openEditor } = await import('./editor.js')
  openEditor(item, async value => {
    const next = [...items]
    if (!item) next.push({ id: crypto.randomUUID(), ...value })
    else {
      const index = next.findIndex(entry => entry.id === item.id)
      if (index < 0) throw new Error('网站已被删除')
      if (value) next[index] = { ...item, ...value }
      else next.splice(index, 1)
    }
    await save(next)
  })
}

async function save(shortcuts) {
  if (storage) await storage.set({ shortcuts })
  else localStorage.setItem('shortcuts', JSON.stringify(shortcuts))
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
  nav.replaceChildren(...items.map(shortcut), add)
}

document.addEventListener('dragend', () => {
  dragging = null
  nav.querySelector('.target')?.classList.remove('target')
})
async function init() {
  const pending = JSON.parse(localStorage.getItem('shortcuts') || '[]')
  if (storage) {
    const { shortcuts } = await storage.get({ shortcuts: [] })
    if (pending.length) {
      const merged = [...shortcuts, ...pending.filter(p => !shortcuts.some(s => s.id === p.id))]
      await save(merged)
      localStorage.removeItem('shortcuts')
    } else render(shortcuts)
    storage.onChanged.addListener(changes => {
      if (changes.shortcuts) render(changes.shortcuts.newValue ?? [])
    })
  } else {
    render(pending)
    window.addEventListener('storage', event => {
      if (event.key === 'shortcuts') render(JSON.parse(event.newValue || '[]'))
    })
  }
  add.onclick = () => edit()
}
init().catch(report)
