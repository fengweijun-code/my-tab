import { cp, mkdir, readFile, writeFile, copyFile } from 'node:fs/promises'
import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'

const { version } = JSON.parse(await readFile('manifest.json', 'utf8'))
const pkg = JSON.parse(await readFile('package.json', 'utf8'))
const changelog = await readFile('CHANGELOG.md', 'utf8')
const [latest, previous] = Array.from(
  changelog.matchAll(/^## v(\S+)/gm), match => match[1]
)
const parseVersion = value => {
  const match = value?.match(/^(\d+\.\d+\.\d+)(?:r([2-9]\d*|1\d+)?)?$/)
  if (!match) return null
  return {
    base: match[1],
    rev: match[1] === value ? 0 : (match[2] ? Number(match[2]) : 1),
    parts: match[1].split('.').map(Number)
  }
}

const current = parseVersion(latest)
if (!current || version !== pkg.version || version !== current.base) {
  throw new Error(
    `Version mismatch: manifest.json=${version}, package.json=${pkg.version}, CHANGELOG.md=${latest}`
  )
}

// Validate the newest release only. Historical entries may skip versions.
if (previous) {
  const prev = parseVersion(previous)
  if (!prev) {
    throw new Error(`Invalid previous version in CHANGELOG.md: ${previous}`)
  }
  if (current.rev > 0) {
    if (current.base !== prev.base || current.rev !== prev.rev + 1) {
      const expected = prev.rev === 0 ? `${prev.base}r` : `${prev.base}r${prev.rev + 1}`
      throw new Error(`Invalid rule revision after ${previous}. Expected: ${expected}`)
    }
  } else {
    const [major, minor, patch] = prev.parts
    const allowed = [
      [major, minor, patch + 1],
      [major, minor + 1, 0],
      [major + 1, 0, 0]
    ].map(parts => parts.join('.'))
    if (!allowed.includes(current.base)) {
      throw new Error(`Invalid version after ${previous}. Expected one of: ${allowed.join(', ')}`)
    }
  }
}

const template = await readFile('Search.html', 'utf8')
const css = (await readFile('style.css', 'utf8')) + (await readFile('glass.css', 'utf8')) + (await readFile('motion.css', 'utf8'))
const search = await renderToString(createSSRApp({ template }))
// A static displacement map bends only the backdrop around the search field.
const lens = await readFile('search-lens.svg', 'utf8')
const page = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>新标签页</title>
  <script type="module" async blocking="render" fetchpriority="high" src="wallpaper.js"></script>
  <style>${css}</style>
</head>
<body>
  ${lens}
  <aside id="groups" aria-label="快捷入口分组"></aside>
  <button id="settings" data-version="${version}" aria-label="设置" title="设置">
    <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" aria-hidden="true">
      <path d="M10 2h4l.7 2.6 2 .9 2.4-1.1 2.2 3.7-2 1.9v4l2 1.9-2.2 3.7-2.4-1.1-2 .9L14 22h-4l-.7-2.6-2-.9-2.4 1.1-2.2-3.7 2-1.9v-4l-2-1.9 2.2-3.7 2.4 1.1 2-.9Z"/>
      <circle cx="12" cy="12" r="3.5"/>
    </svg>
  </button>
  <main>
    <time aria-label="本地时间"></time>
    ${search}
    <nav aria-label="常用网站">
      <button id="add" aria-label="添加网站"><span>
        <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24">
          <path d="M4 12H20M12 4V20" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
        </svg>
      </span>添加</button>
    </nav>
    <p id="error" role="alert"></p>
  </main>
  <script type="module" src="search.js"></script>
  <script type="module" src="home.js"></script>
</body>
</html>`

const out = 'dist'
await mkdir(out, { recursive: true })
await writeFile(out + '/index.html', page)
for (const file of ['manifest.json', 'home.js', 'motion.js', 'notice.js', 'context-menu.js', 'context-menu.css', 'search.js', 'editor.js', 'editor.css', 'settings.js', 'settings.css', 'wallpaper.js', 'wallpaper-settings.js', 'data.js', 'store.js', 'data.css']) {
  await copyFile(file, out + '/' + file)
}
await copyFile('node_modules/vue/dist/vue.runtime.esm-browser.prod.js', out + '/vue.js')

await cp('icons', out + '/icons', { recursive: true })
