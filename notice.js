import { showDialog } from './motion.js'
export function notice(message, destructive = false) {
  const dialog = document.createElement('dialog')
  dialog.setAttribute('aria-labelledby', 'notice-title')
  dialog.innerHTML = `<form method="dialog"><h2 id="notice-title"></h2>
    <footer><button value="cancel" autofocus>取消</button>
    <button value="ok">确定</button></footer></form>`
  dialog.querySelector('h2').textContent = message
  const ok = dialog.querySelector('[value=ok]')
  if (destructive) {
    ok.className = 'confirm-delete'
    ok.textContent = '确认删除'
  } else dialog.querySelector('[value=cancel]').remove()
  document.body.append(dialog)
  return new Promise(resolve => {
    showDialog(dialog, () => resolve(dialog.returnValue === 'ok'))
  })
}
