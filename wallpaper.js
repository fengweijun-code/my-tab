const key = 'wallpaper'
let revision = 0
let displayed = ''

async function images(mode, run) {
  const db = await new Promise((resolve, reject) => {
    const req = indexedDB.open('my-tab-wallpaper', 1)
    req.onupgradeneeded = () => req.result.createObjectStore('images')
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('images', mode)
      tx.onabort = () => reject(tx.error)
      const result = run(tx.objectStore('images'))
      // Image decoding can start at read success. Writes must wait for commit.
      if (mode === 'readonly') result.onsuccess = () => resolve(result.result)
      else tx.oncomplete = () => resolve()
    })
  } finally {
    db.close()
  }
}

export function targetSize() {
  return [Math.ceil(Math.max(screen.width, innerWidth) * devicePixelRatio),
          Math.ceil(Math.max(screen.height, innerHeight) * devicePixelRatio)]
}

// Only use a crop if the viewport would hide the same edges with object-fit: cover.
export function selectSize({ sizes, crop }) {
  const [width, height] = targetSize()
  const full = sizes.find(([w, h]) => w >= width && h >= height) || sizes.at(-1)
  if (!crop || crop[0] !== width || crop[1] !== height) return full
  const sourceAspect = full[0] / full[1]
  const screenAspect = width / height
  const viewAspect = innerWidth / innerHeight
  if (sourceAspect < screenAspect) return viewAspect >= screenAspect ? crop : full
  return viewAspect <= screenAspect ? crop : full
}

export function sizeIndex(variants) {
  const sizes = variants.filter(v => !v.cropped).map(v => v.size)
  const crop = variants.find(v => v.cropped)?.size
  return { sizes, crop }
}

// Average the visible center crop once. Only the resulting color is stored.
export function wallpaperColor(source) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 8
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  const w = source.naturalWidth || source.width
  const h = source.naturalHeight || source.height
  const scale = Math.max(innerWidth / w, innerHeight / h) || 1
  const sw = innerWidth / scale || w
  const sh = innerHeight / scale || h
  ctx.fillStyle = '#fafbfc'
  ctx.fillRect(0, 0, 8, 8)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(source, (w - sw) / 2, (h - sh) / 2, sw, sh, 0, 0, 8, 8)
  const pixels = ctx.getImageData(0, 0, 8, 8).data
  const rgb = [0, 0, 0]
  for (let i = 0; i < pixels.length; i += 4) {
    for (let c = 0; c < 3; c++) rgb[c] += pixels[i + c]
  }
  return '#' + rgb.map(sum => Math.round(sum / 64).toString(16).padStart(2, '0')).join('')
}

export async function saveWallpaper(variants, color) {
  const index = JSON.stringify({ id: crypto.randomUUID(), color, ...sizeIndex(variants) })
  await images('readwrite', store => {
    store.clear()
    for (const { size, blob } of variants) store.put(blob, size)
  })
  localStorage.removeItem('pastelBackground')
  if (variants.length) localStorage.setItem(key, index)
  else localStorage.removeItem(key)
  update()
}

export function usePastel(enabled) {
  if (enabled) localStorage.setItem('pastelBackground', '1')
  else localStorage.removeItem('pastelBackground')
  update()
}

// Reuse the cached 8×8 average. No image sampling on the startup path.
function applyColor(root, color = '#60656d') {
  root.style.backgroundColor = color
  const rgb = parseInt(color.slice(1), 16)
  const lightness = .213 * (rgb >> 16) + .715 * ((rgb >> 8) & 255) + .072 * (rgb & 255)
  root.classList.toggle('dark-wallpaper', lightness < 156)
}

async function refresh() {
  const index = !localStorage.getItem('pastelBackground') && localStorage.getItem(key)
  const root = document.documentElement
  root.classList.toggle('has-wallpaper', Boolean(index))
  if (!index) {
    root.classList.remove('dark-wallpaper')
    root.style.removeProperty('background-color')
    revision++
    displayed = ''
    document.getElementById('wallpaper')?.remove()
    return
  }
  const metadata = JSON.parse(index)
  // Set the initial background before yielding to IndexedDB.
  applyColor(root, metadata.color || '#60656d')
  const size = selectSize(metadata)
  const next = metadata.id + ':' + size
  if (displayed === next) {
    revision++
    return
  }
  const token = ++revision
  const blob = await images('readonly', store => store.get(size))
  if (!blob || token !== revision) return
  const img = new Image()
  img.id = 'wallpaper'
  img.alt = ''
  img.fetchPriority = 'high'
  img.decoding = 'sync'
  img.src = URL.createObjectURL(blob)
  try {
    // Mount early on startup. Keep an existing wallpaper until its replacement is ready.
    const previous = document.getElementById('wallpaper')
    if (previous) await img.decode()
    if (!document.body) await new Promise(resolve =>
      document.addEventListener('DOMContentLoaded', resolve, { once: true }))
    if (token !== revision) return
    if (previous) previous.replaceWith(img)
    else document.body.prepend(img)
    displayed = next
    if (!previous) await img.decode()
    if (!metadata.color) {
      // Backfill older caches after paint without re-encoding any wallpaper.
      requestIdleCallback(() => {
        if (!img.isConnected || localStorage.getItem(key) !== index) return
        try {
          metadata.color = wallpaperColor(img)
          if (localStorage.getItem(key) === index) {
            localStorage.setItem(key, JSON.stringify(metadata))
            applyColor(root, metadata.color)
          }
        } catch {
          // Color caching is optional. Keep the decoded wallpaper visible.
        }
      })
    }
  } catch (error) {
    if (img.isConnected) {
      img.remove()
      displayed = ''
    }
    throw error
  } finally {
    URL.revokeObjectURL(img.src)
  }
}

function update() {
  refresh().catch(() => console.warn('无法读取本地壁纸'))
}
window.addEventListener('storage', event => {
  if (event.key === key || event.key === 'pastelBackground' || event.key === null) update()
})
window.addEventListener('resize', update)
update()
