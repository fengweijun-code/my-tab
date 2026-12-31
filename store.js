import { defaults, paths, syncPreferences } from './home.js'
import { engines } from './search.js'

const storage = globalThis.chrome?.storage?.local
export const fresh = () => ({
  groups: defaults, shortcuts: [], preferences: { searchEngine: 'Google', showClock: true }
})

function check(valid, message) {
  if (!valid) throw new Error(message)
}

function text(value, length = 128) {
  return typeof value === 'string' && value.trim() && value.length <= length && !/[\x00-\x1f]/.test(value)
}

// Rebuild only known fields, never copy arbitrary JSON properties into storage.
export function validate(data) {
  check(data && Array.isArray(data.groups) && data.groups.length && Array.isArray(data.shortcuts), '缺少有效的分组或网站列表。')
  const prefs = data.preferences
  check(typeof prefs?.showClock === 'boolean' && engines.some(([name]) => name === prefs.searchEngine), '搜索引擎或时钟设置不兼容。')
  const ids = new Set(), names = new Set(), links = new Set()
  const groups = data.groups.map(g => {
    check(text(g?.id) && g.id !== 'home' && text(g.name,16) && typeof g.icon === 'string' && Object.hasOwn(paths, g.icon) && g.icon !== '新增', '分组名称、编号或图标无效。')
    check(!names.has(g.name.trim()) && !ids.has(g.id), '分组名称或编号重复。')
    check(g.isDefault === undefined || typeof g.isDefault === 'boolean', '默认分组标记无效。')
    names.add(g.name.trim())
    ids.add(g.id)
    return { id:g.id, name:g.name.trim(), icon:g.icon, isDefault:!!g.isDefault }
  })
  check(groups.filter(g => g.isDefault).length <= 1, '只能指定一个默认分组。')
  const shortcuts = data.shortcuts.map((s, index) => {
    check(text(s?.id) && !links.has(s.id) && text(s.name, 1024) && ids.has(s.group), '第 ' + (index+1) + ' 个网站名称、编号或所属分组异常。')
    const invalid = '第 ' + (index+1) + ' 个网址无效，仅支持不带登录凭据的 HTTP 或 HTTPS 地址。'
    check(text(s.url, 65536) && /^https?:\/\//i.test(s.url), invalid)
    let url
    try { url = new URL(s.url) } catch { throw new Error(invalid) }
    check(!url.username && !url.password && url.hostname, invalid)
    links.add(s.id)
    const site = { id:s.id, name:s.name, url:url.href, group:s.group }
    if (s.customIcon != null) {
      const { src, shape, zoom, x, y } = s.customIcon
      check(typeof src === 'string' && src.length <= 32768 &&
        /^data:image\/webp;base64,UklGR[A-Za-z0-9+/]+={0,2}$/.test(src) &&
        ['circle', 'rounded', 'plain'].includes(shape) &&
        [zoom,x,y].every(Number.isInteger) && zoom >= 50 && zoom <= 250 &&
        Math.abs(x) <= 45 && Math.abs(y) <= 45, '第 ' + (index+1) + ' 个网站的图标无效。')
      site.customIcon = { src, shape, zoom, x, y }
    }
    return site
  })
  return { groups, shortcuts, preferences:{searchEngine:prefs.searchEngine, showClock:prefs.showClock} }
}

export async function read() {
  check(storage, '未检测到 Chrome 存储权限，请重新加载插件。')
  const data = await storage.get(['groups','shortcuts','preferences','snapshots'])
  const current = validate({
    groups:data.groups ?? defaults, shortcuts:data.shortcuts ?? [],
    preferences:data.preferences ?? {
      searchEngine:localStorage.getItem('searchEngine') || 'Google',
      showClock:localStorage.getItem('hideClock') !== '1'
    }
  })
  return { current, snapshots:data.snapshots ?? [] }
}

export async function commit(changes, reason, expected = {}) {
  return navigator.locks.request('my-tab-config', async () => {
    const { current, snapshots } = await read()
    const before = JSON.stringify(current)
    check(before === JSON.stringify(validate({ ...current, ...expected })), '配置已在其他标签页更改，请重新预览。')
    const next = validate({ ...current, ...changes, preferences:{ ...current.preferences, ...changes.preferences } })
    if (before === JSON.stringify(next)) return false
    const history = [{ at: Date.now(), reason, data:current }, ...snapshots].slice(0,3)
    try {
      const updates = { snapshots: history }
      for (const key of Object.keys(changes)) updates[key] = next[key]
      await storage.set(updates)
    } catch {
      throw new Error('配置或备份写入失败，请检查本地空间。')
    }
    if (changes.preferences) syncPreferences(next.preferences)
    return true
  })
}

export async function changePreference(preferences) {
  if (!storage) {
    syncPreferences({ searchEngine:localStorage.getItem('searchEngine') || 'Google',
      showClock:localStorage.getItem('hideClock') !== '1', ...preferences })
    return
  }
  await commit({ preferences }, '偏好变更')
}

export function merge(current, incoming) {
  const groups = [...current.groups], shortcuts = [...current.shortcuts]
  const byName = new Map(groups.map(g => [g.name, g.id]))
  const mapping = new Map()
  for (const group of incoming.groups) {
    if (!byName.has(group.name)) {
      const id = crypto.randomUUID()
      groups.push({ ...group, id, isDefault:false })
      byName.set(group.name, id)
    }
    mapping.set(group.id, byName.get(group.name))
  }
  const key = (group, url) => JSON.stringify([group,url])
  const existing = new Set(shortcuts.map(s => key(s.group,s.url)))
  for (const s of incoming.shortcuts) {
    const group = mapping.get(s.group)
    if (existing.has(key(group,s.url))) continue
    existing.add(key(group,s.url))
    shortcuts.push({ ...s, group, id:crypto.randomUUID() })
  }
  return { groups, shortcuts, preferences:current.preferences }
}
