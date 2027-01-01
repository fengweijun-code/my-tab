import { afterExit } from './motion.js'
import { notice } from './notice.js'
const sheet = document.createElement('link')
sheet.rel = 'stylesheet'
sheet.href = 'context-menu.css'
await new Promise((resolve, reject) => {
  sheet.onload = resolve
  sheet.onerror = reject
  document.head.append(sheet)
})

const icons = {
  add: 'M12 5v14M5 12h14',
  folder: 'M3 6h7l2 2h9v12H3z M12 11v6M9 14h6',
  image: 'M3 4h18v16H3z M3 17l6-6 4 4 3-3 5 5 M16 8h.1',
  focus: 'M3 9V4h5M16 4h5v5M21 15v5h-5M8 20H3v-5',
  data: 'M4 4h16v6H4z M4 14h16v6H4z M7 7h.2 M7 17h.2',
  settings: 'M4 7h4m4 0h8M4 17h8m4 0h4M8 5h4v4H8zM12 15h4v4h-4z',
  clock: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 7v5l3 2',
  edit: 'M4 16 16 4l4 4L8 20H4z M14 6l4 4',
  move: 'M4 12h16m-6-6 6 6-6 6',
  remove: 'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',
  home: 'M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10',
  back: 'M20 12H4m6-6-6 6 6 6',
  group: 'M3 5h7l2 3h9v11H3z'
}

const menu = document.createElement('div')
menu.id = 'context-menu'
menu.popover = 'auto'
menu.dataset.motion = 'menu'
menu.setAttribute('role', 'menu')
menu.setAttribute('aria-label', '快捷操作')
menu.oncontextmenu = event => { if (!event.shiftKey) event.preventDefault() }
menu.ontoggle = event => {
  if (event.newState === 'closed') afterExit(menu, () => {
    menu.replaceChildren()
    menu.onkeydown = null
  })
}
document.body.append(menu)
const close = () => {
  if (menu.matches(':popover-open')) menu.hidePopover()
}
window.addEventListener('resize', close)
window.addEventListener('blur', close)
window.addEventListener('storage', event => {
  if (event.key === 'wallpaper') close()
})
window.addEventListener('scroll', close)
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !document.querySelector('dialog[open], :popover-open, #engines:not([hidden])')) {
    document.body.classList.remove('minimal')
  }
}, true)

function show(rows, x, y, target, back) {
  const buttons = rows.filter(Boolean).map(({ label, icon, action, next }) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.tabIndex = -1
    button.setAttribute('role', 'menuitem')
    if (icon === 'remove') button.className = 'danger'
    button.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + icons[icon] + '"/></svg><span></span>'
    button.lastChild.textContent = label
    if (next && icon !== 'back') {
      button.setAttribute('aria-label', label)
      button.setAttribute('aria-haspopup', 'menu')
      button.classList.add('next')
    }
    button.onclick = async () => {
      if (!target.isConnected) return close()
      if (next) return next()
      close()
      try { await action() }
      catch (error) { await notice(error.message || '操作失败，请重试。') }
    }
    return button
  })
  const list = document.createElement('div')
  list.className = 'menu-items'
  list.append(...buttons)
  menu.replaceChildren(list)
  menu.onkeydown = event => {
    const i = buttons.indexOf(document.activeElement)
    const positions = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: buttons.length - 1 }
    if (event.key === 'Tab') return close()
    if (event.key === 'ArrowLeft' && back) return back()
    if (event.key === 'ArrowRight' && buttons[i]?.classList.contains('next')) return buttons[i].click()
    if (!Object.hasOwn(positions, event.key)) return
    event.preventDefault()
    buttons[(positions[event.key] + buttons.length) % buttons.length].focus()
  }
  if (!menu.matches(':popover-open')) menu.showPopover()
  menu.style.left = Math.max(6, Math.min(x, innerWidth - menu.offsetWidth - 6)) + 'px'
  menu.style.top = Math.max(6, Math.min(y, innerHeight - menu.offsetHeight - 6)) + 'px'
  menu.style.setProperty('--anchor', (x - menu.offsetLeft) + 'px ' + (y - menu.offsetTop) + 'px')
  buttons[0].focus({ preventScroll: true })
}

async function clockVisibility(showClock) {
  const { changePreference } = await import('./store.js')
  await changePreference({ showClock })
}

export function openMenu({ target, x, y, groups, items, active, edit, groupEditor, updateGroups, save }) {
  const link = target.closest('nav a')
  const button = target.closest('#groups [data-group]')
  const clock = document.querySelector('time')
  const minimal = document.body.classList.contains('minimal')
  const settings = () => document.querySelector('#settings').click()
  const toggle = {
    label: minimal ? '退出极简模式' : '极简模式', icon: 'focus',
    action: () => document.body.classList.toggle('minimal')
  }
  const display = rows => show(rows, x, y, target)
  if (link) {
    const item = items.find(s => s.id === link.dataset.shortcut)
    if (!item) return
    const back = () => display(rows)
    const move = () => show([
      { label: '返回', icon: 'back', next: back },
      ...groups.filter(g => g.id !== active).map(g => ({
        label: g.name, icon: 'group',
        action: () => save(items.map(s => s === item ? { ...s, group: g.id } : s))
      }))
    ], x, y, target, back)
    const rows = [
      { label: '编辑网站', icon: 'edit', action: () => edit(item) },
      groups.length > 1 && { label: '移动至分组', icon: 'move', next: move },
      { label: '删除网站', icon: 'remove', action: async () => {
        if (await notice('删除“' + item.name + '”？', true)) return save(items.filter(s => s !== item))
      } }
    ]
    return display(rows)
  }
  if (button) {
    const group = groups.find(g => g.id === button.dataset.group)
    if (!group) return
    return display([
      { label: '编辑分组', icon: 'edit', action: () => groupEditor(group) },
      !group.isDefault && { label: '设为默认分组', icon: 'home',
        action: () => updateGroups(groups.map(g => ({ ...g, isDefault: g === group }))) },
      groups.length > 1 && { label: '删除分组', icon: 'remove', action: () => groupEditor(group, true) }
    ])
  }
  if (target.closest('time')) return display([
    { label: '时钟设置', icon: 'settings', action: async () => {
      const { openSettings } = await import('./settings.js')
      openSettings('clock')
      document.querySelector('.preferences input[type=checkbox]')?.focus()
    } },
    { label: '隐藏时钟', icon: 'clock', action: () => clockVisibility(false) },
    toggle
  ])
  display([
    !minimal && { label: '添加网站', icon: 'add', action: () => edit() },
    !minimal && { label: '添加分组', icon: 'folder', action: () => groupEditor() },
    { label: '更换壁纸', icon: 'image', action: async () => {
      const { openSettings } = await import('./settings.js')
      openSettings('background')
    } },
    clock.hidden && { label: '显示时钟', icon: 'clock', action: () => clockVisibility(true) },
    toggle,
    { label: '数据管理', icon: 'data', action: async () => {
      const { openSettings } = await import('./settings.js')
      openSettings('manage')
    } },
    { label: '设置', icon: 'settings', action: settings }
  ])
}
