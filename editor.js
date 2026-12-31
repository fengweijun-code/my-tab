import { createApp, h } from './vue.js'

export function openEditor(item, commit) {
  if (document.querySelector('dialog')) return
  const dialog = document.createElement('dialog')
  dialog.setAttribute('aria-labelledby', 'title')
  document.body.append(dialog)
  let saving = false
  async function persist(value) {
    if (saving) return
    saving = true
    try {
      await commit(value)
      dialog.close()
    } catch (error) {
      console.error(error)
      dialog.querySelector('[role=alert]').textContent =
        '保存失败，请在 chrome://extensions/ 重新加载 My Tab，再打开新标签页。'
    } finally {
      saving = false
    }
  }

  function submit(event) {
    event.preventDefault()
    const { address, label } = event.target.elements
    const raw = address.value.trim()
    let url
    try {
      if (!raw || /^(?!https?:)[a-z][\w+.-]*:(?!\d+(?:[/?#]|$))/i.test(raw)) throw new Error()
      url = new URL(/^https?:\/\//i.test(raw) ? raw : 'https://' + raw)
      if (url.username || url.password) throw new Error()
    } catch {
      address.setCustomValidity('请输入有效的 HTTP 或 HTTPS 网站地址')
      address.reportValidity()
      return
    }
    persist({ url: url.href, name: label.value.trim() || url.hostname })
  }

  function remove() {
    if (confirm('删除“' + item.name + '”？')) {
      persist(null)
    }
  }

  const app = createApp({
    render: () => h('form', { onSubmit: submit }, [
      h('h2', { id: 'title' }, item ? '编辑网站' : '添加网站'),
      h('label', ['网站地址', h('input', {
        name: 'address', required: true, autofocus: true,
        placeholder: 'example.com', value: item?.url,
        onInput: e => e.target.setCustomValidity('')
      })]),
      h('label', ['网站名称', h('input', {
        name: 'label', placeholder: '选填，默认使用域名', value: item?.name
      })]),
      h('p', { role: 'alert' }),
      h('footer', [
        item && h('button', { type: 'button', class: 'delete', onClick: remove }, '删除'),
        h('button', { type: 'button', onClick: () => dialog.close() }, '取消'),
        h('button', { type: 'submit' }, '保存')
      ])
    ])
  })
  app.mount(dialog)
  dialog.onclose = () => {
    app.unmount()
    dialog.remove()
  }
  dialog.showModal()
}
