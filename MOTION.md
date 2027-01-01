# My Tab 动效指南

新组件先选下表里的一种效果。页面已经加载 `motion.js`，构建时 `motion.css` 会合并到页面样式。无需额外安装依赖。

| 想要的效果 | 用法 | 默认时长 |
|---|---|---|
| 弹窗浮起、收回 | 原生 dialog 默认，也可指定 `data-motion="popup"` | 180 / 130 ms |
| 从右侧滑入、滑出 | `data-motion="drawer"` | 220 / 160 ms |
| 从锚点展开、收起 | `data-motion="menu"` | 135 / 100 ms |
| 点击后轻微回弹 | `data-motion="spring"` | 220 ms |
| 点击后横向拉伸、纵向压缩并回正 | `data-motion="jelly"` | 260 ms |
| 短暂蓝色高光 | `data-motion="glow"` | 340 ms |

前面三种由显示状态驱动，后面三种由点击或代码触发。spring 和 jelly 是短关键帧，适合按钮和开关，不包含拖动位置、速度或吸附计算。新标签页首屏仍由 style.css 单独控制。

## 直接用

```html
<button data-motion="spring">切换分组</button>
<input type="checkbox" role="switch" aria-label="显示时钟" data-motion="jelly">
<div popover data-motion="menu">…</div>
```

动态创建的元素同样有效。用原生按钮让键盘激活产生 click。菜单使用 showPopover / hidePopover 或 hidden 控制，不要在关闭时立刻清空内容。常驻普通元素如需单独指定反馈，也可以用 data-feedback。

## 弹窗与抽屉

```js
import { showDialog } from './motion.js'

const dialog = document.createElement('dialog')
dialog.dataset.motion = 'drawer' // 普通弹窗省略这一行
dialog.setAttribute('aria-label', '选项')
const close = document.createElement('button')
close.textContent = '关闭'
close.onclick = () => dialog.close()
dialog.append(close)
document.body.append(dialog)
showDialog(dialog, () => {
  // 在此卸载 Vue、解绑监听或释放临时资源。节点由 showDialog 移除。
})
```

抽屉的尺寸、停靠位置、分栏由组件 CSS 定义。将分栏和定位写在常驻类上，仅把 display: grid 绑定至 [open]。关闭第一帧就会失去 open 属性，布局规则必须保留到退出结束。需要点击外部关闭时设置 closedby="any"。

常驻 popover 若要释放菜单项，在关闭事件中使用 `afterExit(menu, () => menu.replaceChildren())`。重开时会跳过旧清理。参见 context-menu.js。

## 保存成功后再反馈

```js
import { playMotion } from './motion.js'

await savePreferences()
playMotion(control, 'glow')
```

保存失败时不要播放成功高光。保留文字或勾选等状态提示。初次渲染、跨页同步不要模拟点击。playMotion 返回 Animation 或在跳过时返回 undefined。无需等待动效结束才继续业务操作。

## 避免冲突

- spring 与 jelly 共用 scale，重复触发替换旧动画。glow 使用 filter，可同时运行。控件已有 scale 或 filter 时，把反馈放到内部图标或单独包裹层上。
- 全屏容器只用进出场。不要给整个抽屉或整页加 glow；局部高光也有绘制成本。
- 用户开启减少动态效果时跳过动效。标签页进入后台时停止正在播放的短反馈。没有常驻逐帧循环。
- 增加新效果时，维护 motion.js 的反馈表、声明式选择器、对应测试和上表。进出场规则集中在 motion.css。不要用固定延时删除节点。

## 验证

在项目根目录运行 `npm.cmd run build`，然后分别运行 `python -B tests/motion.py` 和 `python -B tests/context_menu.py`。前者验证反馈叠加、快速重触发、键盘与减少动态，后者验证进出场、关闭过程的分栏稳定性和快速重开。
