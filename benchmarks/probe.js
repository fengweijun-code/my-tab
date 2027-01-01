// Installed only by the external runner, before navigation.
(() => {
  const result = window.myTabProbe = { cls: 0, animated: 0 }
  const isOpening = window.isTabOpening = animation =>
    animation.effect?.target === document.body && animation.animationName === 'tab-open'
  let started = false
  document.addEventListener('animationend', e => {
    if (e.target === document.body && e.animationName === 'tab-open') result.fadeEnd = performance.now()
  }, true)
  for (const event of ['animationstart','transitionstart']) {
    document.addEventListener(event, e => {
      if (!started && e.target === document.body && e.animationName === 'tab-open') {
        started = true
        const timing = document.body.getAnimations().find(isOpening)?.effect.getTiming()
        if (timing?.duration === 180 && timing.iterations === 1 && timing.delay === 0) return
      }
      if (e.target.matches('html,body,main,#wall,#wallpaper')) result.animated = 1
    }, true)
  }
  if (PerformanceObserver.supportedEntryTypes.includes('longtask')) {
    result.longTasks = 0
    new PerformanceObserver(list => {
      result.longTasks += list.getEntries().length
    }).observe({ type:'longtask', buffered:true })
  }
  let start = 0, last = 0, score = 0
  new PerformanceObserver(list => {
    for (const e of list.getEntries()) {
      if (e.hadRecentInput) continue
      if (e.startTime - last > 1000 || e.startTime - start > 5000 || !start) {
        start = e.startTime
        score = 0
      }
      last = e.startTime
      result.cls = Math.max(result.cls, score += e.value)
    }
  }).observe({type:'layout-shift', buffered:true})

  const observer = new MutationObserver(() => {
    const input = document.querySelector('main input[type=search]')
    if (input && !result.input && document.querySelector('#engine')?.onclick) {
      input.focus()
      input.value = 'test'
      if (document.activeElement === input && input.value === 'test') result.input = performance.now()
      input.value = ''
    }
    if (!result.ready && document.querySelector('#add')?.onclick && document.querySelector('time')?.textContent) {
      result.ready = performance.now()
      observer.disconnect()
      const images = Array.from(document.images)
      Promise.all(images.map(i => i.decode().catch(() => {}))).then(() => {
        requestAnimationFrame(() => requestAnimationFrame(() => { result.icons = performance.now() }))
      })
    }
  })
  observer.observe(document, {childList:true, subtree:true, attributes:true})
})()
