// Wait only for our own exit, never for child animations or a fixed timer.
export async function afterExit(element, cleanup) {
  const transitions = element.getAnimations().filter(a =>
    a instanceof CSSTransition && a.transitionProperty === 'opacity')
  if (transitions.length) await Promise.allSettled(transitions.map(a => a.finished))
  if (!element.matches('[open], :popover-open')) cleanup()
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
