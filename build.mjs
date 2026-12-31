import { mkdir, readFile, writeFile, copyFile } from 'node:fs/promises'
import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'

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
<body>${search}</body>
</html>`

await mkdir('dist', { recursive: true })
await writeFile('dist/index.html', page)
await copyFile('manifest.json', 'dist/manifest.json')
