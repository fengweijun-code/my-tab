// Wait only for our own exit, never for child animations or a fixed timer.
export async function afterExit(element, cleanup) {
  const transitions = element.getAnimations().filter(a =>
    a instanceof CSSTransition && a.transitionProperty === 'opacity')
  if (transitions.length) await Promise.allSettled(transitions.map(a => a.finished))
  const showing = element.matches('[open], :popover-open') ||
    (!element.matches('dialog, [popover]') && !element.hidden)
  if (!showing) cleanup()
}

// Native close paths (Esc, light dismiss, method=dialog, close()) converge here.
export function showDialog(dialog, dispose) {
  dialog.addEventListener('close', () => {
    dialog.inert = true
    afterExit(dialog, () => {
      dispose?.()
      dialog.remove()
    })
  }, { once: true })
  dialog.showModal()
}

// Feedback owns scale or filter only. Surface transitions keep transform/opacity.
const feedback = {
  spring: { property: 'scale', frames: ['.94', '1.035', '.995', '1'], duration: 220 },
  jelly: { property: 'scale', frames: ['1.07 .94', '.97 1.03', '1.01 .99', '1'], duration: 260 },
  glow: { property: 'filter', frames: [
    'drop-shadow(0 0 0 transparent)', 'drop-shadow(0 0 5px #69bfffaa)',
    'drop-shadow(0 0 0 transparent)'
  ], duration: 340 }
}
const reduced = matchMedia('(prefers-reduced-motion: reduce)')
const running = new Map()

function stopFeedback() {
  for (const animation of running.keys()) animation.cancel()
  running.clear()
}
reduced.addEventListener('change', stopFeedback)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stopFeedback()
})

export function playMotion(element, name = element.dataset.feedback || element.dataset.motion) {
  if (!Object.hasOwn(feedback, name)) throw new TypeError('Unknown feedback: ' + name)
  if (document.hidden || reduced.matches || !element.isConnected ||
      element.closest('[inert], [hidden], [aria-disabled="true"], dialog:not([open])')) return
  const { property, frames, duration } = feedback[name]
  for (const [animation, channel] of running) {
    if (animation.effect.target === element && channel === property) {
      animation.cancel()
      running.delete(animation)
    }
  }
  const animation = element.animate({ [property]: frames }, { id: 'feedback-' + name, duration, easing: 'ease-out' })
  running.set(animation, property)
  const release = () => running.delete(animation)
  animation.finished.then(release, release)
  return animation
}

// Click includes keyboard activation. Saving and other async actions opt in explicitly.
document.addEventListener('click', event => {
  if (!(event.target instanceof Element)) return
  const control = event.target.closest('[data-feedback], [data-motion="spring"], [data-motion="jelly"], [data-motion="glow"]')
  if (control && !control.matches(':disabled') && !event.defaultPrevented &&
      Object.hasOwn(feedback, control.dataset.feedback || control.dataset.motion)) playMotion(control)
})
