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

export async function saveWallpaper(variants) {
  const index = JSON.stringify({ id: crypto.randomUUID(), ...sizeIndex(variants) })
  await images('readwrite', store => {
    store.clear()
    for (const { size, blob } of variants) store.put(blob, size)
  })
  if (variants.length) localStorage.setItem(key, index)
  else localStorage.removeItem(key)
  update()
}

async function refresh() {
  const index = localStorage.getItem(key)
  if (!index) {
    revision++
    displayed = ''
    document.getElementById('wallpaper')?.remove()
    return
  }
  const metadata = JSON.parse(index)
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
  if (event.key === key || event.key === null) update()
})
window.addEventListener('resize', update)
update()
