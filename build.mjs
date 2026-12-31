import { cp, mkdir, readFile, writeFile, copyFile } from 'node:fs/promises'
import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'

const { version } = JSON.parse(await readFile('manifest.json', 'utf8'))
const pkg = JSON.parse(await readFile('package.json', 'utf8'))
const changelog = await readFile('CHANGELOG.md', 'utf8')
const [latest, previous] = Array.from(
  changelog.matchAll(/^## v(\S+)/gm), match => match[1]
)
if (!latest || version !== pkg.version || version !== latest) {
  throw new Error(
    `Version mismatch: manifest.json=${version}, package.json=${pkg.version}, CHANGELOG.md=${latest}`
  )
}

// Validate the newest release only. Historical entries may skip versions.
if (previous) {
  const [major, minor, patch] = previous.split('.').map(Number)
  const allowed = [
    [major, minor, patch + 1],
    [major, minor + 1, 0],
    [major + 1, 0, 0]
  ].map(parts => parts.join('.'))
  if (!allowed.includes(version)) {
    throw new Error(`Invalid version after ${previous}. Expected one of: ${allowed.join(', ')}`)
  }
}

const template = await readFile('Search.html', 'utf8')
const css = await readFile('style.css', 'utf8')
const search = await renderToString(createSSRApp({ template }))
const page = `<!doctype html>
<html lang="zh-CN">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>新标签页</title>
  <style>${css}</style>
</head>
<body>
  <aside id="groups" aria-label="快捷入口分组"></aside>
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

await mkdir('dist', { recursive: true })
await writeFile('dist/index.html', page)
for (const file of ['manifest.json', 'home.js', 'search.js', 'editor.js']) {
  await copyFile(file, 'dist/' + file)
}
await copyFile('node_modules/vue/dist/vue.runtime.esm-browser.prod.js', 'dist/vue.js')

await cp('icons', 'dist/icons', { recursive: true })
