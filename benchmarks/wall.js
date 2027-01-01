// Only loaded by a temporary benchmark copy. Start the read during HTML parsing.
const wall = window.wall = {}
const scenario = localStorage.getItem('wallCase') || 'base:0'
const [backend, width] = scenario.split(':')
const localJPEG = backend.startsWith('jpg')
const ext = localJPEG || backend==='jpeg' ? 'jpg' : 'webp'
const path = new URL('wall-' + width + '.' + ext, location.href).href

function request(req) {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function dbOpen() {
  const req = indexedDB.open('wall-fixture', 1)
  req.onupgradeneeded = () => req.result.createObjectStore('images')
  return request(req)
}

window.seedWall = async ([widths, format]) => {
  const db = await dbOpen()
  const cache = await caches.open('walls')
  for (const w of widths) {
    const url = new URL('wall-' + w + '.' + format, location.href).href
    const source = await (await fetch(url)).blob()
    const tx = db.transaction('images','readwrite')
    tx.objectStore('images').put(source,url)
    await new Promise((resolve,reject) => {
      tx.oncomplete = resolve
      tx.onabort = () => reject(tx.error)
    })
    // Cache keys must use HTTP(S). No request is sent to this address.
    await cache.put('https://fixture.invalid/'+w, new Response(source))
  }
  db.close()
}

async function read() {
  if (backend === 'cache' || backend.startsWith('jpgCache')) {
    const store = await caches.open('walls')
    return (await store.match('https://fixture.invalid/'+width)).blob()
  }
  const db = await dbOpen()
  try { return await request(db.transaction('images').objectStore('images').get(path)) }
  finally { db.close() }
}

async function display() {
  new PerformanceObserver(list => {
    for (const e of list.getEntries()) {
      if (e.identifier === 'wall' && e.renderTime) wall.paint = e.renderTime
    }
  }).observe({type:'element', buffered:true})
  const image = new Image()
  image.id = 'wall'
  image.setAttribute('elementtiming','wall')
  image.fetchPriority = 'high'
  image.alt = ''
  const start = performance.now()
  const early = localJPEG || backend==='jpeg'||backend==='early'
  const bundled = backend==='static'||(early && !localJPEG)
  if (early) image.decoding='sync'
  if (bundled) image.src = path
  else {
    const blob = await read()
    wall.read = performance.now() - start
    image.src = URL.createObjectURL(blob)
  }
  const requested = performance.now()
  const mount = async () => {
    if (!document.body) await new Promise(resolve => {
      const observer = new MutationObserver(() => {
        if (document.body) {observer.disconnect(); resolve()}
      })
      observer.observe(document.documentElement,{childList:true})
    })
    document.body.prepend(image)
    wall.insert = performance.now()
  }
  if (early) await mount()
  await image.decode()
  wall.decode = performance.now()-requested
  if (image.naturalWidth !== Number(width)) throw Error('Wrong image dimensions')
  if (!early) await mount()
  if (!bundled) URL.revokeObjectURL(image.src)
}
if (backend !== 'base') display().catch(e => { wall.error = String(e) })
