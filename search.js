export const engines = [
  ['Google', 'https://www.google.com/search', 'q'],
  ['Bilibili', 'https://search.bilibili.com/all', 'keyword'],
  ['GitHub', 'https://github.com/search', 'q'],
  ['YouTube', 'https://www.youtube.com/results', 'search_query'],
  ['Twitch', 'https://www.twitch.tv/search', 'term'],
  ['Baidu', 'https://www.baidu.com/s', 'wd']
]

const trigger = document.querySelector('#engine')
const picker = trigger.parentElement
const menu = document.querySelector('#engines')
const input = trigger.form.querySelector('input')
const key = 'searchEngine'
let current

export function apply(name) {
  const engine = engines.find(([label]) => label === name) ?? engines[0]
  const [label, action, parameter] = engine
  current = label
  trigger.form.action = action
  input.name = parameter
  input.placeholder = '搜索 ' + label
  input.setAttribute('aria-label', input.placeholder)
  trigger.title = '切换搜索引擎，当前为 ' + label
  trigger.setAttribute('aria-label', trigger.title)
  trigger.querySelector('img').src = 'icons/' + label.toLowerCase() + '.svg'
  for (const button of menu.children) {
    button.setAttribute('aria-checked', button.value === current)
  }
}

function closeMenu() {
  menu.hidden = true
  trigger.setAttribute('aria-expanded', 'false')
}

function buildMenu() {
  for (const [label] of engines) {
    const button = document.createElement('button')
    button.type = 'button'
    button.value = label
    button.tabIndex = -1
    button.setAttribute('role', 'menuitemradio')
    button.setAttribute('aria-checked', label === current)
    const icon = new Image(20, 20)
    icon.alt = ''
    icon.src = 'icons/' + label.toLowerCase() + '.svg'
    button.append(icon, label)
    button.onclick = () => {
      choose(label)
      closeMenu()
      input.focus()
    }
    menu.append(button)
  }
}

function openMenu() {
  if (!menu.childElementCount) buildMenu()
  menu.hidden = false
  trigger.setAttribute('aria-expanded', 'true')
  menu.querySelector('[aria-checked="true"]').focus()
}

trigger.onclick = () => menu.hidden ? openMenu() : closeMenu()
picker.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !menu.hidden) {
    event.preventDefault()
    closeMenu()
    trigger.focus()
  }
  if (!['ArrowDown', 'ArrowUp'].includes(event.key)) return
  event.preventDefault()
  if (menu.hidden) return openMenu()
  const index = Array.from(menu.children).indexOf(event.target)
  const step = event.key === 'ArrowDown' ? 1 : -1
  menu.children[(index + step + engines.length) % engines.length].focus()
})
picker.addEventListener('focusout', event => {
  if (!picker.contains(event.relatedTarget)) closeMenu()
})
document.addEventListener('pointerdown', event => {
  if (!menu.hidden && !picker.contains(event.target)) closeMenu()
})
window.addEventListener('storage', event => {
  if (event.key === key) apply(event.newValue)
})
apply(localStorage.getItem(key))

export async function choose(label) {
  try {
    const { changePreference } = await import('./store.js')
    await changePreference({ searchEngine: label })
  } catch {
    document.querySelector('#error').textContent = '搜索引擎保存失败，请检查本地存储空间。'
  }
}
