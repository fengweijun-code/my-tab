import { showDialog } from './motion.js'
import { notice } from './notice.js'
import { createApp, h } from './vue.js'

export function openEditor(item, commit) {
  if (document.querySelector('dialog[open]')) return
  const dialog = document.createElement('dialog')
  dialog.setAttribute('aria-labelledby', 'title')
  document.body.append(dialog)
  let saving = false
  let customIcon = item?.customIcon ?? null
  let processing = false
  async function persist(value) {
    if (saving) return
    saving = true
    try {
      await commit(value)
      dialog.close()
    } catch (error) {
      console.error(error)
      dialog.querySelector('[role=alert]').textContent =
        error.message || '保存失败，请检查本地存储空间。'
    } finally {
      saving = false
    }
  }

  function submit(event) {
    event.preventDefault()
    if (processing) return
    const { address, label } = event.target.elements
    const raw = address.value.trim()
    let url
    try {
      if (!raw || /^(?!https?:)[a-z][\w+.-]*:(?!\d+(?:[/?#]|$))/i.test(raw)) throw new Error()
      url = new URL(/^https?:\/\//i.test(raw) ? raw : 'https://' + raw)
      if (url.username || url.password) throw new Error()
    } catch {
      dialog.querySelector('[role=alert]').textContent = '请输入有效的 HTTP 或 HTTPS 网站地址'
      address.focus()
      return
    }
    persist({ url: url.href, name: label.value.trim() || url.hostname, customIcon })
  }

  async function remove() {
    if (await notice('删除“' + item.name + '”？', true)) {
      persist(null)
    }
  }

  const app = createApp({
    render: () => h('form', { novalidate: true, onSubmit: submit }, [
      h('h2', { id: 'title' }, item ? '编辑网站' : '添加网站'),
      h('label', ['网站地址', h('input', {
        name: 'address', required: true, autofocus: true,
        placeholder: 'example.com', value: item?.url,
        onInput: () => { dialog.querySelector('[role=alert]').textContent = '' }
      })]),
      h('label', ['网站名称', h('input', {
        name: 'label', placeholder: '选填，默认使用域名', value: item?.name
      })]),
      h('div', { class: 'icon-editor' }),
      h('p', { role: 'alert' }),
      h('footer', [
        item && h('button', { type: 'button', class: 'delete', onClick: remove }, '删除'),
        h('button', { type: 'button', onClick: () => dialog.close() }, '取消'),
        h('button', { type: 'submit' }, '保存')
      ])
    ])
  })
  app.mount(dialog)
  setupIconEditor(dialog, customIcon, value => { customIcon = value }, busy => {
    processing = busy
    dialog.querySelector('[type=submit]').disabled = busy
  })
  showDialog(dialog, () => app.unmount())
}

async function compress(file) {
  if (!['image/png','image/jpeg','image/webp','image/svg+xml'].includes(file.type)) {
    throw new Error('请选择 PNG、JPG、WebP 或 SVG 图片。')
  }
  if (file.size > 5 * 1024 * 1024) throw new Error('图片不能超过 5 MiB。')
  const img = new Image()
  const url = URL.createObjectURL(file)
  try {
    img.src = url
    await img.decode()
    const { naturalWidth: w, naturalHeight: h } = img
    if (!w || !h || w * h > 32000000) throw new Error()
    const canvas = document.createElement('canvas')
    for (const size of [192, 128, 96]) {
      const ratio = size / Math.max(w, h)
      canvas.width = Math.max(1, Math.round(w * ratio))
      canvas.height = Math.max(1, Math.round(h * ratio))
      const ctx = canvas.getContext('2d')
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      const src = canvas.toDataURL('image/webp', .9)
      if (src.length <= 32768) return src
    }
  } catch {
    throw new Error('图片损坏、尺寸过大或无法解码，请换一张图片。')
  } finally {
    URL.revokeObjectURL(url)
  }
  throw new Error('图标压缩失败，请换一张图片。')
}

function setupIconEditor(dialog, initial, update, busy) {
  if (!document.querySelector('#icon-css')) {
    const link = document.createElement('link')
    link.id = 'icon-css'
    link.rel = 'stylesheet'
    link.href = 'editor.css'
    document.head.append(link)
  }
  const box = dialog.querySelector('.icon-editor')
  box.innerHTML = `
    <input type="file" hidden accept="image/png,image/jpeg,image/webp,image/svg+xml">
    <div class="icon-drop">
      <button type="button" class="icon-upload">选择图标</button>
      <small>拖入图片或 Ctrl + V 粘贴 · 最大 5 MiB</small>
    </div>
    <div class="icon-tools" hidden>
      <div class="icon-row">
        <div class="icon-preview" title="拖动调整位置" tabindex="0" role="group" aria-label="拖动或按方向键移动图标"><img alt="" draggable="false"></div>
        <div><select aria-label="图标样式"><option value="circle">圆形</option><option value="rounded">圆角矩形</option><option value="plain">无边框</option></select>
        <label>缩放<input aria-label="缩放" type="range" min="50" max="250" step="1"><output></output></label></div>
      </div>
      <div class="icon-actions"><button type="button">重置位置与缩放</button><button type="button">恢复默认图标</button></div>
    </div>`
  const file = box.querySelector('[type=file]')
  const upload = box.querySelector('.icon-upload')
  const preview = box.querySelector('.icon-preview')
  const image = preview.querySelector('img')
  const zoom = box.querySelector('[type=range]')
  const shape = box.querySelector('select')
  const tools = box.querySelector('.icon-tools')
  const error = dialog.querySelector('[role=alert]')
  const [center, clear] = box.querySelectorAll('.icon-actions button')
  let icon = initial && { ...initial }
  let loading = false
  let drag

  function paint() {
    update(icon)
    tools.hidden = !icon
    upload.textContent = icon ? '更换图标' : '选择图标'
    if (!icon) return
    if (image.src !== icon.src) image.src = icon.src
    shape.value = preview.dataset.shape = icon.shape
    zoom.value = icon.zoom
    box.querySelector('output').textContent = icon.zoom + '%'
    image.style.transform = 'translate(' + icon.x + '%, ' + icon.y + '%) scale(' + icon.zoom / 100 + ')'
  }
  async function load(blob) {
    if (!blob || loading) return
    loading = true
    busy(true)
    error.textContent = ''
    try {
      icon = { src:await compress(blob), shape:icon?.shape ?? 'circle', zoom:100, x:0, y:0 }
      paint()
    } catch (e) {
      error.textContent = e.message
    } finally {
      busy(false)
      loading = false
    }
  }
  upload.onclick = () => file.click()
  file.onchange = () => { load(file.files[0]); file.value = '' }
  dialog.onpaste = e => {
    const blob = e.clipboardData.files[0]
    if (blob) { e.preventDefault(); load(blob) }
  }
  dialog.ondragover = e => {
    if (!e.dataTransfer.types.includes('Files')) return
    e.preventDefault()
    box.classList.add('over')
  }
  dialog.ondragleave = e => {
    if (!dialog.contains(e.relatedTarget)) box.classList.remove('over')
  }
  dialog.ondrop = e => {
    e.preventDefault()
    box.classList.remove('over')
    load(e.dataTransfer.files[0])
  }
  shape.onchange = () => { icon.shape = shape.value; paint() }
  zoom.oninput = () => { icon.zoom = zoom.valueAsNumber; paint() }
  center.onclick = () => { Object.assign(icon, { zoom:100, x:0, y:0 }); paint() }
  clear.onclick = () => { icon = null; error.textContent = ''; paint() }
  const clamp = n => Math.round(Math.max(-45, Math.min(45, n)))
  preview.onpointerdown = e => {
    if (e.button !== 0) return
    preview.setPointerCapture(e.pointerId)
    drag = { x:e.clientX, y:e.clientY, a:icon.x, b:icon.y }
  }
  preview.onlostpointercapture = () => { drag = null }
  preview.onpointermove = e => {
    if (!drag) return
    icon.x = clamp(drag.a + (e.clientX - drag.x) * 100 / preview.clientWidth)
    icon.y = clamp(drag.b + (e.clientY - drag.y) * 100 / preview.clientHeight)
    paint()
  }
  preview.onkeydown = e => {
    if (!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)) return
    e.preventDefault()
    icon.x = clamp(icon.x + (e.key === 'ArrowRight') - (e.key === 'ArrowLeft'))
    icon.y = clamp(icon.y + (e.key === 'ArrowDown') - (e.key === 'ArrowUp'))
    paint()
  }
  paint()
}
