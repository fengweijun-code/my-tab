import { usePastel, saveWallpaper, targetSize, selectSize, sizeIndex, wallpaperColor } from './wallpaper.js'

async function prepare(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 25 * 1024 ** 2)
    throw new Error('请选择不超过 25 MB 的 JPG、PNG 或 WebP 图片。')
  const source = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d', { alpha: false })
  try {
    const { width, height } = source
    const [w, h] = targetSize()
    const limit = Math.min(1, 8192 / Math.max(width, height), Math.sqrt(16000000 / (width * height)))
    const scales = [1920, 2560, 3840].map(edge => edge / Math.max(width, height))
    const cover = Math.max(w / width, h / height)
    scales.push(cover)
    const variants = []
    async function encode(x, y, cropped = false) {
      canvas.width = x
      canvas.height = y
      ctx.fillStyle = '#fafbfc'
      ctx.fillRect(0, 0, x, y)
      ctx.imageSmoothingQuality = 'high'
      const sw = cropped ? w / cover : width
      const sh = cropped ? h / cover : height
      ctx.drawImage(source, (width - sw) / 2, (height - sh) / 2, sw, sh, 0, 0, x, y)
      const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.88))
      if (!blob) throw new Error('图片转换失败，请换一张图片。')
      variants.push({ size: [x, y], blob, cropped })
    }
    for (const scale of scales.sort((a, b) => a - b)) {
      const x = Math.ceil(width * Math.min(limit, scale))
      const y = Math.ceil(height * Math.min(limit, scale))
      const last = variants.at(-1)?.size
      if (last && last[0] === x && last[1] === y) continue
      await encode(x, y)
    }
    // Avoid an extra JPEG for near-matching aspect ratios or undersized images.
    if (cover <= limit && w * h <= width * height * cover ** 2 * 0.95) {
      await encode(w, h, true)
    }
    return { variants, color: wallpaperColor(source) }
  } finally {
    source.close()
    canvas.width = canvas.height = 0
  }
}

export function openWallpaper(back) {
  const dialog = document.createElement('dialog')
  dialog.className = 'preferences wallpaper-panel'
  dialog.setAttribute('aria-labelledby', 'wall-title')
  dialog.innerHTML = `
    <header><h2 id="wall-title">背景壁纸</h2><button aria-label="关闭">×</button></header>
    <div class="wall-preview"></div>
    <button class="background-choice" hidden></button>
    <input aria-label="选择本地图片" type="file" accept="image/jpeg,image/png,image/webp">
    <p role="status">支持 JPG、PNG、WebP，最大 25 MB。</p>
    <small>壁纸仅保存在本机，不随配置导出或恢复。</small>
    <footer>
      <button class="delete">移除壁纸</button>
      <button id="wall-back">返回</button>
      <button id="wall-apply" disabled>应用</button>
    </footer>`
  const find = selector => dialog.querySelector(selector)
  const preview = find('.wall-preview')
  const current = document.getElementById('wallpaper')
  if (current?.naturalWidth) {
    const canvas = document.createElement('canvas')
    const ratio = Math.min(680 / current.naturalWidth, 680 / current.naturalHeight)
    canvas.width = Math.max(1, Math.round(current.naturalWidth * ratio))
    canvas.height = Math.max(1, Math.round(current.naturalHeight * ratio))
    canvas.getContext('2d').drawImage(current, 0, 0, canvas.width, canvas.height)
    preview.append(canvas)
  }
  const choice = find('.background-choice')
  const pastel = Boolean(localStorage.getItem('pastelBackground'))
  choice.hidden = !localStorage.getItem('wallpaper')
  choice.textContent = pastel ? '切回我的壁纸' : '切换到浅色流光 · 保留我的壁纸'
  choice.onclick = () => {
    usePastel(!pastel)
    dialog.close()
  }
  const input = find('input')
  const apply = find('#wall-apply')
  const reset = find('.delete')
  const status = find('[role=status]')
  let variants = []
  let color
  let url
  let saving = false
  reset.disabled = !localStorage.getItem('wallpaper')
  input.onchange = async () => {
    const file = input.files[0]
    if (!file) return
    choice.hidden = true
    variants = []
    input.disabled = apply.disabled = reset.disabled = true
    status.textContent = '正在处理图片…'
    try {
      const prepared = await prepare(file)
      variants = prepared.variants
      color = prepared.color
      if (!dialog.open) return
      const [w, h] = targetSize()
      const size = selectSize(sizeIndex(variants))
      const { blob } = variants.find(v => v.size === size)
      const selected = size[0] >= w && size[1] >= h
      if (url) URL.revokeObjectURL(url)
      const img = new Image()
      img.alt = '壁纸预览'
      url = URL.createObjectURL(blob)
      img.src = url
      preview.replaceChildren(img)
      status.textContent = size.join(' × ') + (selected ? ' · 居中铺满' : ' · 分辨率偏低，铺满后可能不够清晰')
      apply.disabled = false
    } catch (error) {
      status.textContent = error.name === 'Error' ? error.message : '图片无法读取，请重新选择。'
      input.value = ''
      choice.hidden = !localStorage.getItem('wallpaper')
    } finally {
      input.disabled = false
      reset.disabled = !localStorage.getItem('wallpaper')
    }
  }
  async function save(items) {
    saving = true
    choice.disabled = true
    input.disabled = apply.disabled = reset.disabled = true
    try {
      await saveWallpaper(items, color)
      dialog.close()
    } catch {
      status.textContent = '保存失败，请检查本地存储空间。'
      input.disabled = false
      apply.disabled = !variants.length
      reset.disabled = !localStorage.getItem('wallpaper')
    } finally {
      saving = false
      choice.disabled = false
    }
  }
  reset.onclick = () => save([])
  apply.onclick = () => save(variants)
  find('header button').onclick = () => dialog.close()
  find('#wall-back').onclick = () => dialog.close('back')
  dialog.oncancel = event => { if (saving) event.preventDefault() }
  dialog.onclose = () => {
    if (url) URL.revokeObjectURL(url)
    dialog.remove()
    if (dialog.returnValue === 'back') back()
  }
  document.body.append(dialog)
  dialog.showModal()
}
