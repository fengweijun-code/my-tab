# My Tab 更新日志

## 版本规则

版本定级、边界确认和发布检查见 [版本管理手册](./VERSIONING.md)。

> **说明**：`v0.2.0` 与 `v0.2.1` 为开发阶段整理记录，无独立提交或标签；本仓库首个正式提交为 `v0.1.0`（`c0ed3a5`）。`v0.2.2` 发布说明涵盖自 `v0.1.0` 以来的全部累计变更。

## v0.8.3 (2027-01-01)

#### 视觉与对比度优化（`wallpaper.js` / `glass.css` / `style.css` / `context-menu.css` / `settings.*`）
- **基于平均色的深浅前景自适应（`wallpaper.js`）**：新增 `applyColor()` 复用缓存的 `8×8` 平均色计算感知亮度（`0.213R + 0.715G + 0.072B < 156`），启动零额外采样切换 `html.dark-wallpaper`；关闭壁纸或切回流光时同步移除。
- **区分浅色 / 深色壁纸样式**：将原 `.has-wallpaper` 暗色覆盖迁移至 `.dark-wallpaper`，并为浅色壁纸补充专属毛玻璃底色与白光文字阴影（`.has-wallpaper:not(.dark-wallpaper)`）；深色壁纸下仅反转内置单色品牌图标（`github.svg`、`douyin.svg`），保留彩色品牌图标与自定义图标原色。同步更新 `prefers-reduced-transparency: reduce` 深浅降级配色。
- **浅色流光与统一透镜材质**：调整 `--pastel` 多层圆弧色带与薄荷/暖橙/粉调环境光；新增并复用 `--ink`、`--selected-ink`、`--selected`、`--edge`、`--lift`、`--depth` 变量，统一搜索框、`#engine` 按钮（`60px` 宽）、圆形快捷入口、分组栏（`28px` 圆角）、右键菜单（`190px` 宽、`18px` 圆角）、弹窗（`24px` 圆角）、底部按钮（`18px` 圆角）、开关滑块渐变及选中态样式；时钟字号改为 `clamp(68px, 8.6vh, 86px)`，补充焦点描边。
- **首屏防空栏闪动（`style.css`）**：新增 `#groups:empty { display: none; }`，分组数据就绪前不绘制空栏。

#### 设置与致谢（`settings.js` / `settings.css` / `README*.md`）
- **搜索引擎选项图标化**：`#preferred-engine` 改用 `<selectedcontent>` 与选项内嵌本地 SVG 图标（`18×18`），补充自定义 `::picker-icon` 旋转箭头。
- **设计致谢**：在设置「关于」分区、`README.md`（`Design credits`）及 `README.zh-CN.md`（`设计致谢`）注明参考 [Lens（透镜）素材库（`ruiqichenbiec/design-systems`）](https://github.com/ruiqichenbiec/design-systems)（© 2026 DayDreamInAReverie，MIT），并说明效果由本地实现、不加载 Lens 运行库。

#### 测试与版本管理（`tests/` / `manifest.json` / `package.json`）
- 更新 `tests/data_management.py` 校验 `#preferred-engine selectedcontent img[src="icons/youtube.svg"]`；扩展 `tests/wallpaper.py` 支持自定义测试图底色，校验深色壁纸 `html.dark-wallpaper` 与浅色壁纸（`#fffaf1`）深色文字 `rgb(31, 52, 73)`。
- `manifest.json` 与 `package.json` 版本号由 `0.8.2` 升级至 `0.8.3`。

## v0.8.2 (2027-01-01)

#### 动效库扩展（`motion.js` / `motion.css` / `home.js` / `settings.*` / `glass.css`）
- **新增短反馈动画（`motion.js`）**：提供 `playMotion()` 与声明式点击委托（支持键盘激活，自动跳过禁用与默认阻止事件），包含三类基于 Web Animations API 的短反馈：
  - `spring`（轻微回弹，`scale: .94 → 1.035 → .995 → 1`，`220ms`）
  - `jelly`（横向拉伸/纵向压缩弹性形变，`scale: 1.07 .94 → .97 1.03 → 1.01 .99 → 1`，`260ms`）
  - `glow`（蓝色高光 `drop-shadow(0 0 5px #69bfffaa)`，`340ms`）
- **通道隔离与降级保护**：反馈仅占用 `scale` 或 `filter`，与进出场 `transform` / `opacity` 过渡互不干扰；同元素同通道重复触发时自动取消旧动画，`glow` 可与 `spring`/`jelly` 并行叠加；在 `prefers-reduced-motion: reduce`、页面进入后台、节点未连接或处于 `[inert]`/`[hidden]`/`[aria-disabled="true"]`/关闭弹窗内时自动跳过或取消。
- **选择器收敛（`motion.css`）**：将进出场过渡选择器收敛为 `[data-motion="popup"]`、`[data-motion="drawer"]`、`[data-motion="menu"]`，避免与新增反馈属性冲突。
- **业务接入与细节**：分组按钮与 `#new-group`（`home.js`）、设置导航按钮（`settings.js`）接入 `spring`（移除 `glass.css` 中 `#groups button:active` 缩放规则避免冲突）；时钟开关接入 `jelly`，滑块过渡调整为 `180ms cubic-bezier(.2,.8,.3,1.1)`（`settings.css`）；偏好/默认分组保存成功后显式触发 `glow`（失败不播放）。保留原有 `180 ms` 新标签页淡入过渡。

#### 文档、协议与测试（`MOTION.md` / `tests/motion.py` / `LICENSE` / `README*.md` / `manifest.json` / `package.json`）
- 新增 [动效使用指南（`MOTION.md`）](MOTION.md) 与 `tests/motion.py` 交互回归测试（覆盖无启动误播、重复替换、通道叠加、清理、键盘触发与保存高光、减少动态效果跳过/取消）。
- 新增 [MIT 许可证（`LICENSE`）](LICENSE)（`Copyright (c) 2026-2027 fengweijun-code`）并更新 `README.md` / `README.zh-CN.md` 协议链接。
- `manifest.json` 与 `package.json` 版本号由 `0.8.1` 升级至 `0.8.2`。

## v0.8.1 (2027-01-01)

#### 设置抽屉与右侧布局（`settings.js` / `settings.css` / `style.css` / `home.js` / `data.js` / `wallpaper-settings.js`）
- **右侧停靠**：分组栏（`#groups`）与设置按钮（`#settings`）由左侧移至右侧（`right: 20px` / `27px`，窄屏 `≤ 780px` 下 `#groups` 距右 `60px`、`#settings` 距右 `8px`）；桌面端 `#group-tip` 改为在图标左侧弹出。
- **透镜分栏设置抽屉**：重构为右侧滑入的玻璃分栏抽屉（`width: min(556px, 100vw)`，`158px` 导航栏 + 可滚动内容区，`≤ 540px` 窄屏切换为顶部横向导航），支持 `closedby="any"` 点击外部关闭，首次打开时按需加载 `settings.css`。
- **7 大分区**：包含「搜索栏」（搜索引擎选择）、「快捷入口」（默认启动分组下拉，支持「跟随首个分组」或指定分组）、「时间与日期」（自定义胶囊开关 `role="switch"`，含 `forced-colors` 回退）、「主题与壁纸」（内嵌复用抽屉，`dialog.inert` 防写入误关）、「页面布局」（预留「暂无布局选项」）、「数据管理」（内嵌复用抽屉）与「关于」（版本与重载提示）。控制项实时监听 `chrome.storage.local.onChanged`，关闭抽屉时自动解除监听。
- **入口统一**：右键菜单的「时钟设置」「更换壁纸」「数据管理」统一改为打开对应设置分区（`openSettings(section)`）；`home.js` 导出 `groups` 与 `updateGroups`。

#### 统一玻璃控件与页内弹窗（`glass.css` / `data.css` / `editor.css` / `notice.js` / `editor.js` / `home.js`）
- **深浅玻璃变量统一**：`.has-wallpaper` 下弹窗与下拉菜单切换为暗色半透面板（`color-scheme: dark`）并统一定义 `--control`、`--action`、`--muted`、`--danger`，同步更新 `data.css`、`editor.css` 与 `#group-tip` 玻璃样式；兼容 `prefers-reduced-transparency` 降级实色。
- **统一下拉、复选框与校验提示**：`dialog select` / `::picker(select)` 改用 `appearance: base-select` 玻璃菜单与自定义勾选；统一 `file-selector-button`、复选框（含 `forced-colors` 回退）及焦点描边。网站编辑（`editor.js`）与分组编辑/删除迁移（`home.js`）改用 `novalidate` 并在弹窗内 `[role=alert]` 呈现校验错误。
- **自定义提示框（`notice.js`）**：替代 `context-menu.js` 中的原生 `alert()` / `confirm()`，支持单按钮通知与红色「确认删除」危险确认弹窗。

#### 共用进退场动效与构建（`motion.css` / `motion.js` / `Search.html` / `build.mjs` / `benchmarks/pack.py`）
- **CSS 动效（`motion.css`）**：基于 `allow-discrete` 与 `@starting-style` 统一进退场时长（抽屉 `220/160 ms` 含右侧贴边 `drawer-settle` 轻微回弹、弹窗 `180/130 ms`、右键菜单与下拉选择器 `135/100 ms`），全部受 `prefers-reduced-motion: no-preference` 控制；抽屉关闭过渡期间保持原有网格分栏尺寸不变。
- **动效生命周期（`motion.js`）**：新增 `afterExit()`（仅等待元素自身 `opacity` 过渡并在清理前确认仍处于关闭态，防止快速重开误清内容）与 `showDialog()`，统一接入 `home.js`、`editor.js`、`settings.js`、`notice.js`、`context-menu.js`（关闭态检测改为 `dialog[open]`，右键菜单按点击位置设置 `--anchor`）。
- **构建与打包**：`Search.html` 的 `#engines` 增加 `data-motion="menu"`；`build.mjs` 内联 `motion.css` 并将 `motion.js`、`notice.js`、`settings.css` 纳入 `dist/` 与 `benchmarks/pack.py`；`manifest.json` 与 `package.json` 升至 `0.8.1`。

#### 测试（`tests/`）
- 扩展 `tests/context_menu.py`：覆盖 `settings.css` 按需加载、5 类浮层真实 `transitionrun` 进退场、桌面及 `375px` 抽屉关闭分栏稳定、菜单快速重开防误清、右侧停靠、默认分组选择与页内 `notice()` 删除确认；更新 `tests/data_management.py` 在操作时钟开关前先切至 `#clock` 分区。

## v0.8.0 (2027-01-01)

#### 浅色流光与玻璃界面（`glass.css` / `search-lens.svg` / `style.css` / `wallpaper*.js`）
- **默认浅色流光背景与毛玻璃质感**：`build.mjs` 将 `glass.css` 合并内联至主样式，并在页面嵌入静态 SVG 位移滤镜 `search-lens.svg`（`#search-lens`，`scale="14"`）为搜索框边缘提供轻微背景折射；分组栏、设置按钮、快捷入口与弹窗统一采用半透明高光玻璃材质，适配 `prefers-reduced-motion`（`150ms` 悬停微抬与按压缩放）与 `prefers-reduced-transparency`（降级纯色背景）。
- **无损切换背景模式**：已有壁纸继续默认显示；`wallpaper.js` 新增 `usePastel()`（`localStorage` 键名 `pastelBackground`，支持跨标签页同步），「背景壁纸」弹窗新增「切换到浅色流光 · 保留我的壁纸 / 切回我的壁纸」按钮，可随时切换而无需删除原图；原「恢复默认」按钮更名为「移除壁纸」，应用新壁纸时自动清除流光开关。
- **细节调整（`style.css`）**：`time` 宽度收敛为 `fit-content` 并居中，确保时钟右键仅命中数字区域；`.wall-preview` 默认底色改为 `var(--pastel)`；清理已被 `glass.css` 替代的旧版 `.has-wallpaper` 纯白底覆盖规则。

#### 统一右键菜单与极简模式（`context-menu.js` / `context-menu.css` / `home.js`）
- **按需加载与 Popover 菜单**：以 `home.js` 单一 `contextmenu` 委托取代原有的独立右键事件（带 `menuRequest` 防竞态与节点有效性校验）；首次右键时动态加载 `context-menu.js` 并等待 `context-menu.css` 加载完成，基于原生 `popover="auto"`（`role="menu"`）实现视口边缘 `6px` 避让与关闭自动清理。
- **四类上下文菜单**：
  - 空白区域：添加网站 / 添加分组（极简模式隐藏）、更换壁纸、显示时钟（隐藏时出现）、极简模式切换、数据管理、设置。
  - 网站入口（`data-shortcut`）：编辑网站、移动至分组（二级菜单，支持返回）、删除网站（确认后删除）。
  - 分组按钮：编辑分组、设为默认分组（已是默认时隐藏）、迁移删除（仅剩 1 组时隐藏，直达 `groupEditor(group, true)` 删除迁移视图）。
  - 时钟区域：时钟设置（自动聚焦开关）、隐藏时钟、极简模式切换。
- **极简模式（`body.minimal`）**：隐藏设置按钮、分组栏、快捷入口与提示气泡，仅影响当前标签页；可通过空白处右键或按 `Escape`（无打开的弹窗/菜单时）退出。
- **原生菜单与无障碍支持**：`form`、`dialog`、`input`、`textarea`、`[contenteditable]`、`#context-menu` 以及按住 `Shift` 右键均保留浏览器原生菜单；支持 `ArrowUp` / `ArrowDown` / `Home` / `End` / `ArrowLeft` / `ArrowRight` / `Tab` 键盘导航，并在 `resize` / `blur` / `scroll` / 壁纸变更时自动收起；菜单同步适配 `.has-wallpaper` 暗色半透与 `prefers-reduced-transparency` 降级。同步将快捷入口与分组提示更新为「右键管理」。

#### 测试、构建与文档（`tests/` / `build.mjs` / `benchmarks/pack.py` / `README*.md`）
- 新增 `tests/context_menu.py` 端到端测试（覆盖原生输入框保留菜单、按需加载、桌面及 `375×440` 边缘避让、键盘导航、增删改移、时钟显隐、极简模式、壁纸半透毛玻璃菜单与单组禁止删除）；扩展 `tests/wallpaper.py` 验证双标签页与刷新下浅色流光/壁纸无损切换。
- `build.mjs` 与 `benchmarks/pack.py` 纳入 `context-menu.js` 与 `context-menu.css`。
- 移除 `README.md` 与 `README.zh-CN.md` 顶部的标语引用块（`Fast to open, yours to keep.`）。
- `manifest.json` 与 `package.json` 版本号由 `0.7.3` 升级至 `0.8.0`（按 `VERSIONING.md` 规则新增统一右键菜单及玻璃主题定级次版本）。

## v0.7.3 (2027-01-01)

#### 改进与体验
- **首屏开场淡入过渡（`style.css`）**：
  - 新增 `@keyframes tab-open`（`opacity: 0.01 → 1`，`180ms ease-out`），在保留根节点壁纸底色的同时让壁纸与控件整体平滑显现；起始透明度设为 `0.01` 以维持首帧绘制与元素计时可观测。
  - 搜索框无需等待动画结束即可直接输入；仅在 `@media (prefers-reduced-motion: no-preference)` 下启用，系统开启「减少动态效果」时直接显示。

#### 性能探针与测试（`PERFORMANCE.md` / `benchmarks/` / `tests/wallpaper.py`）
- **区分开场淡入与额外动画（`probe.js` / `wallpaper.py`）**：
  - `probe.js` 新增 `window.isTabOpening` 与单次豁免校验（仅放行 `body` 上 `duration: 180`、`iterations: 1`、`delay: 0` 的一次 `tab-open` 动画），并监听 `animationend` 单独记录淡入结束时间 `fadeEnd`。
  - `wallpaper.py` 将采样等待窗口由 `100 ms` 调整至 `200 ms`（与常规场景统一），确保覆盖 180 ms 淡入完成；活跃动画检查排除 `isTabOpening()`。
- **报告与文档更新（`report.html` / `wallpaper.html` / `PERFORMANCE.md`）**：
  - 将「整页或壁纸动画」指标明确为「额外整页或壁纸动画」，并在报告中新增 `fadeEnd`（淡入结束时间）列；`PERFORMANCE.md` 同步说明壁纸绘制时间不含等待淡入结束的时间及 `fadeEnd` 口径。
- **端到端测试与版本管理（`tests/wallpaper.py` / `manifest.json` / `package.json`）**：
  - `tests/wallpaper.py` 增加 `prefers-reduced-motion: no-preference` 下 `tab-open`（`0.18s`）与输入框立即可用断言，以及 `reduce` 模式下禁用动画断言。
  - `manifest.json` 与 `package.json` 版本号由 `0.7.2` 升级至 `0.7.3`。

## v0.7.2 (2027-01-01)

#### 改进与修复
- **壁纸首屏底色与前景样式（`wallpaper.js` / `wallpaper-settings.js` / `build.mjs` / `style.css`）**：
  - `build.mjs` 为 `<head>` 中的壁纸脚本增加 `blocking="render"`，确保首帧绘制前即可应用背景底色与前景样式类，消除白屏闪动与文字颜色跳变。
  - 新增 `wallpaperColor()`：导入壁纸时在 `8×8` 画布上采样当前可见中心裁切区域（`#fafbfc` 底色填充）并计算平均 RGB 十六进制色值，仅随索引存入 `localStorage`（`wallpaper`），不额外保存图片。
  - `refresh()` 在等待 IndexedDB 读取前同步设置 `document.documentElement` 的 `.has-wallpaper` 类与 `backgroundColor`（无缓存色时默认中性灰 `#60656d`）；`style.css` 将 `#wallpaper ~` 选择器改为 `.has-wallpaper`，首帧即生效白字阴影与毛玻璃按钮样式。
  - **旧缓存无感兼容**：缺少 `color` 的旧壁纸在高清图解码挂载后通过 `requestIdleCallback()` 自动计算并回填颜色（校验索引未变更且异常不影响壁纸显示），无需重新选图；恢复默认时同步清除底色与 `.has-wallpaper`。

#### 测试与版本管理（`tests/wallpaper.py` / `manifest.json` / `package.json`）
- 扩展 `tests/wallpaper.py`：使用 `#1c2927` 实色测试图校验导入时底色提取与根节点样式、旧索引去除 `color` 后的空闲回填（允许有损 JPEG `±3` 通道误差）与刷新持久化，以及恢复默认后的底色和类名清理。
- `manifest.json` 与 `package.json` 版本号由 `0.7.1` 升级至 `0.7.2`。

## v0.7.1 (2027-01-01)

#### 性能优化与改进
- **壁纸按屏幕比例预裁剪（`wallpaper-settings.js` / `wallpaper.js`）**：
  - 导入壁纸时保留原比例多档 JPEG（`1920 / 2560 / 3840` + `cover`），新增 `encode()` 居中裁剪逻辑；仅当原图分辨率足够（`cover <= limit`）且可减少至少 **5%** 解码像素时，额外生成一张与屏幕物理尺寸（`targetSize()`）一致的裁剪 JPEG，避免近比例或小图产生冗余副本。
  - 新增 `sizeIndex()` 在 `localStorage`（`wallpaper`）中分别记录原比例尺寸列表 `sizes` 与可选裁剪尺寸 `crop`；新增 `selectSize()` 在渲染与预览时共用选档逻辑——仅当 `crop` 与当前物理尺寸一致且窗口比例会按 `object-fit: cover` 裁切同侧边缘时启用裁剪图，否则回退至原比例缓存，避免窗口缩放或换屏时损失可见区域。
- **加快壁纸加载与解码启动（`build.mjs` / `wallpaper.js`）**：
  - `build.mjs` 为 `<head>` 中的壁纸脚本增加 `fetchpriority="high"`。
  - `wallpaper.js` 的 `images()` 调整为只读事务在 `result.onsuccess` 时立即 resolve 以尽早启动图片解码；写入事务仍等待 `tx.oncomplete` 提交完成。
- **兼容性**：兼容 `v0.7.0` 仅含 `sizes` 的壁纸索引格式；已有壁纸需重新选择原图并点击应用后才会生成预裁剪缓存。

#### 测试与版本管理（`tests/wallpaper.py` / `manifest.json` / `package.json`）
- 新增 `tests/wallpaper.py` 端到端 Playwright 测试（隔离临时 Chrome 配置），覆盖预裁剪生成、窗口缩放切换回原比例与裁剪图、`v0.7.0` 旧索引兼容、等比图与小图跳过裁剪及恢复默认清理。
- `manifest.json` 与 `package.json` 版本号由 `0.7.0` 升级至 `0.7.1`。

## v0.7.0 (2027-01-01)

#### 新增功能
- **本地背景壁纸模块（`wallpaper.js` / `wallpaper-settings.js` / `settings.js` / `build.mjs`）**：
  - 在设置面板新增「背景壁纸 ›」入口（`#background`），按需加载原生弹窗，支持选择 **JPG / PNG / WebP** 图片（单张上限 `25 MB`，尺寸限制最大边 `8192px` / `1600 万` 像素），并在预览中提示当前适配分辨率与清晰度状态（`居中铺满` / `分辨率偏低`）。
  - 在本机通过 `createImageBitmap` 与 `<canvas>` 预生成多档 JPEG 变体（边缘 `1920 / 2560 / 3840` px 及当前视口物理像素，质量 `0.88`，背景填充 `#fafbfc` 并按尺寸去重），统一存入本地 IndexedDB（`my-tab-wallpaper` / `images`），`localStorage` 仅保留尺寸索引（`wallpaper`）。
  - 在 `dist/index.html` 的 `<head>` 中以 `<script type="module" async src="wallpaper.js"></script>` 尽早启动读取，按当前物理像素匹配最合适尺寸并设置 `fetchPriority = 'high'` / `decoding = 'sync'`；替换已有壁纸时先完成解码再切换，避免闪烁，并在结束后释放 Blob URL。
  - 支持多标签页 `storage` 同步与窗口 `resize` 自适应切换；支持「恢复默认」与「返回设置」，保存过程中拦截关闭弹窗。
  - 壁纸仅保存在本机，不随 JSON 配置导出或恢复，不增加扩展权限。

#### 界面与样式（`style.css`）
- 将原 `#manage` 菜单按钮样式泛化为 `button.preference`，统一「背景壁纸」与「数据管理」入口样式。
- 新增 `#wallpaper` 固定全屏底层样式（`object-fit: cover`、`z-index: -1`）；有壁纸时将时钟与快捷入口标签切换为带阴影白字（`text-shadow`），并将「添加」圆按钮与设置按钮切换为半透白底（`#fffffff2`）以保证可读性。
- 新增 `.wall-preview`（16:9 预览框）、`.wallpaper-panel` 状态文案、换行页脚与禁用态样式。

#### 性能验收与测试工具（`PERFORMANCE.md` / `benchmarks/`）
- 在 [PERFORMANCE.md](PERFORMANCE.md) 新增正式「验收标准」表格与说明，并将外部判定阈值抽离至 `benchmarks/criteria.js`（注入 `report.html` 与 `wallpaper.html`）。
- 增强常规测试探针（`probe.js` / `measure.py`）：新增 Long Tasks 长任务计数、根元素/主界面/`#wall`/`#wallpaper` 动画与过渡监听，并在耐久模式采集隐藏后台标签页的 5 秒主线程忙碌率参考值。
- 新增壁纸专项实验（`run.py` 菜单 7：`wallpaper.py`、`wallpaper.html`、`wall.js`、`wall_fixture.js`、`WALLPAPER.md`），支持第二阶段本地 JPEG 视口适配实验、原始 WebP 实验与提前插入补测；`benchmarks/pack.py` 同步纳入壁纸模块与新工具文件。

#### 构建与版本管理（`build.mjs` / `manifest.json` / `package.json`）
- `manifest.json` 与 `package.json` 版本号由 `0.6.1` 升级至 `0.7.0`（按 `VERSIONING.md` 规则新增独立背景壁纸模块定级次版本）。
- `build.mjs` 将 `wallpaper.js` 与 `wallpaper-settings.js` 纳入 `dist/` 输出清单。

## v0.6.1 (2027-01-01)

#### 新增功能
- **快捷入口自定义图标（`editor.js` / `editor.css` / `home.js`）**：
  - 添加或编辑网站时支持点击选择、拖入弹窗或 `Ctrl + V` 粘贴上传 PNG、JPEG、WebP、SVG 图片（单张上限 `5 MiB`，拦截超 `3200 万` 像素或损坏文件）。
  - 在本机通过 `<canvas>` 按 `192` / `128` / `96` px 依次缩放压缩为静态 WebP（质量 `0.9`），确保 Data URL 不超过 `32768` 字符；处理期间禁用保存按钮并拦截重复提交，完成后自动释放临时 Object URL。
  - 按需注入 `editor.css` 提供实时 `88×88` 预览：支持 3 种边框样式（圆形 / 圆角矩形 / 无边框）、缩放滑块（`50%`–`250%`）、鼠标拖拽及方向键微调位置（`-45%`–`45%`，步进 `1%`），并提供「重置位置与缩放」与「恢复默认图标」（保存后回退默认图标）。
  - 主页渲染应用 `data-shape` 与位姿变换，自定义图标加载失败时自动回退至品牌 SVG、Chrome Favicon 或首字母图标；同时将编辑弹窗兜底保存错误提示细化为显示实际错误原因或存储空间提示。

#### 校验、备份与构建（`store.js` / `data.js` / `build.mjs` / `benchmarks/pack.py` / `style.css`）
- `store.js` 的 `validate()` 增加 `customIcon` 白名单校验（WebP `UklGR` Data URL 且 `≤ 32768` 字符、合法 `shape`、整数 `zoom` `50–250`、`x`/`y` `±45`）。
- `data.js` 导入解析时对去重后的自定义图标执行实际解码与尺寸上限校验（`≤ 192×192` px），拦截损坏或超尺寸备份图标。
- 自定义图标随网站进入本地快照与 JSON 备份，旧配置无需迁移；沿用现有合并规则（同组同网址保留本机图标）。
- `style.css` 新增 `[data-shape]` 圆形、圆角矩形（`25%`）与无边框样式；`build.mjs` 与 `benchmarks/pack.py` 纳入 `editor.css`。
- `manifest.json` 与 `package.json` 版本号由 `0.6.0` 升级至 `0.6.1`。

## v0.6.0 (2026-12-31)

#### 新增功能
- **数据管理模块（`data.js` / `data.css` / `store.js`）**：
  - 在设置面板新增「数据管理 ›」入口（`#manage`），按需动态加载 `data.js` 并注入 `data.css`，支持返回设置页；不增加任何扩展权限。
  - **导出与导入 JSON**：导出当前配置（不含快照历史）为 `my-tab-<version>-<YYYY-MM-DD>.json`（`app: "my-tab"`、`schema: 1`）；导入限制 `10 MiB` 以内并自动去除 UTF-8 BOM，严格校验格式标识、版本号、分组/网站字段、唯一性、HTTP(S) 协议（禁含登录凭据）、图标与偏好设置，仅重建白名单字段写入存储。
  - **预览与双导入模式**：写入前展示操作后摘要与影响说明；「合并导入」按名称匹配分组、为新分组（`isDefault: false`）与新网站重新生成 UUID、跳过同组同网址重复项并保留本机偏好与默认分组；「覆盖导入」完整替换为文件内的分组、顺序、网站与偏好（文件内若含同组重复网址会予以提示），生效后切换至新默认分组。
  - **自动快照与恢复默认**：每次配置变更前自动在本地保留最近 3 份快照（含时间、变更原因与摘要），支持预览恢复；「恢复默认设置」预览清空网站并重置为默认分组与偏好，同时保留快照历史。数据仅存本机，卸载前请主动导出。
  - **并发与写入保护**：`store.js` 通过 `navigator.locks`（`my-tab-config`）串行化写入，并校验 `expected` 状态防止跨标签页陈旧预览覆盖新数据；偏好（`searchEngine`、`showClock`）迁入 `chrome.storage.local` 统一同步（移除原 `clockchange` 自定义事件），存储不可用时降级为 `localStorage`，保存失败时提示错误并回滚复选框状态。

#### 图标与快捷入口（`icons/` / `home.js`）
- 优化全部 8 个内置品牌 SVG（`baidu`、`bilibili`、`douyin`、`github`、`google`、`twitch`、`youtube`、`zhihu`）的轮廓、留白与路径：`google.svg` 统一为 `viewBox="0 0 32 32"`，`douyin.svg` 改为单色圆角音符，`baidu` / `twitch` / `youtube` / `zhihu` 改用 `evenodd` 填充轮廓。
- `home.js` 的 `brands` 映射新增 `twitch.tv` 与 `baidu.com`，快捷入口直接复用本地 SVG 图标。

#### 测试与构建（`tests/` / `build.mjs` / `benchmarks/pack.py` / `manifest.json` / `package.json`）
- 新增 `tests/data_management.py` 端到端 Playwright 测试脚本（隔离临时 Chrome 配置），覆盖导出、非法输入拦截、合并幂等、重置取消与确认、快照恢复、覆盖导入、并发冲突拦截与刷新持久化。
- `build.mjs` 与 `benchmarks/pack.py` 纳入 `data.js`、`store.js`、`data.css`；`pack.py` 生成的 `README.txt` 增加卸载前导出备份提醒。
- `manifest.json` 与 `package.json` 版本号由 `0.5.0` 升级至 `0.6.0`（按 `VERSIONING.md` 规则新增独立数据管理模块定级次版本）。

## v0.5.0 (2026-12-31)

#### 新增功能
- **设置面板（`settings.js` / `build.mjs` / `home.js` / `search.js`）**：
  - 在左下角新增固定齿轮按钮（`#settings`），点击时通过动态 `import('./settings.js')` 按需加载原生 `<dialog class="preferences">` 设置面板（防止重复打开，关闭时移除 DOM）。
  - **显示时钟开关**：使用 `localStorage`（键名 `hideClock`）持久化偏好，通过自定义 `clockchange` 事件即时生效并监听 `storage` 跨标签页同步；隐藏时使用 `visibility: hidden` 保持页面纵向布局稳定，并暂停分钟定时器。
  - **搜索引擎选择**：复用 `search.js` 导出的 `engines` 与 `choose()`，与搜索框下拉菜单共享 `searchEngine` 状态。
  - **版本展示与不一致提醒**：构建期将 `manifest.json` 版本号注入 `data-version`，面板底部展示 `My Tab · vX.Y.Z`；若与 `chrome.runtime.getManifest().version` 不一致，提示前往 `chrome://extensions/` 重新加载扩展。

#### 界面与样式（`style.css`）
- 新增 `#settings` 固定按钮、`.preferences` 设置弹窗、`.preference` 行排版与复选框/下拉框及 `.version` 样式。
- 调整 `#groups` 最大高度（`calc(100dvh - 154px)`）及 `≤ 780px` 窄屏下与 `#settings` 的避让布局，避免元素重叠。

#### 性能测试工具与文档（`benchmarks/` / `PERFORMANCE.md`）
- 单个发布包包含插件目录 `dist/` 和可选测试工具目录 `benchmarks/`，安装时只加载 `dist/`。
- 新增独立性能测试工具（`run.bat`、`run.py`、`measure.py`、`probe.js`、`report.py`、`report.html`、`pack.py`、`baseline.json`、`requirements.txt`、`benchmarks/README.md`），不进入正式插件构建产物。
- 支持 6 种测试模式（快速、完整、压力、版本对比、耐久、Chrome 原生对照）及 6 档模拟数据场景（空白 / 轻度 / 日常 / 重度 / 千站点 / 单组压力），提供 Windows 双击启动（按需创建本地 `.venv` 并安装 Playwright）、临时 Chrome 配置目录及 `127.0.0.1` 随机端口临时报告（支持保存离线 HTML 与导出/导入 JSON）。
- 固定 `v0.4.1`（`561b5ab`）汇总基准至 `benchmarks/baseline.json`；新增 [PERFORMANCE.md](PERFORMANCE.md) 记录测试口径、判读阈值与 `0.4.1` / `0.5.0` 首轮 30 轮对比结果。
- 新增 `benchmarks/pack.py` 打包校验脚本，生成并验证单一发布包 `my-tab-vX.Y.Z.zip`（含 `dist/`、`benchmarks/`、`PERFORMANCE.md` 与 `README.txt`）。

#### 构建与仓库配置（`build.mjs` / `package.json` / `.gitignore`）
- `manifest.json`、`package.json` 版本号由 `0.4.1` 升级至 `0.5.0`（按 `VERSIONING.md` 规则新增独立设置模块定级次版本）。
- `build.mjs` 将 `settings.js` 纳入 `dist/` 输出清单；`package.json` 新增 `benchmark` 脚本（`python -B benchmarks/run.py`）。
- `.gitignore` 忽略 `benchmarks/mytab-*/`、`benchmarks/__pycache__/`、`benchmarks/.venv/` 与 `my-tab-*.zip`。

## v0.4.1r (2026-12-31)

- **规则修订**：新增独立版本管理手册 [`VERSIONING.md`](./VERSIONING.md)，将原内联「版本规则」迁移至手册并改为链接引用。
- **修订编号机制**：明确规则修订使用 `vX.Y.Zr` / `r2` / `r3` 编号（首次省略数字 `1`），同步记录于 `VERSIONING.md`、`CHANGELOG.md`、Git 标签与 GitHub Release；插件升版时移除后缀并从基础版本号继续递增。
- **构建校验（`build.mjs`）**：支持识别 `vX.Y.Zr` / `r2` 规则修订条目并校验连续递增，同时确保 `manifest.json` 与 `package.json` 保持纯数字基础版本 `0.4.1`（兼容 Chrome Manifest V3 与 npm）。

## v0.4.1 (2026-12-31)

#### 改进与变更
- **取消固定「常用」分组限制（`home.js`）**：
  - 所有分组现均支持编辑、拖拽排序与删除，仅保留「至少留存 1 个分组」的底线保护（`groups.length === 1` 时隐藏删除按钮）。
  - 兜底逻辑由固定 `'home'` 改为当前排序首位分组（`groups[0].id`）；存储为空时回退至默认 4 组（`dev` / `study` / `play` / `shop`）。
  - 全新安装（无旧分组且无待归类网站）不再保留旧版「常用」分组。
- **支持自定义默认启动分组（`home.js` / `style.css`）**：
  - 新建与编辑分组弹窗新增「设为新标签页默认分组」复选框（`isDefault`），保存时自动取消原默认分组标记。
  - 打开新标签页或当前激活分组被删除时，优先打开 `isDefault` 分组；未指定时默认打开排序第一的分组。
- **删除迁移流程重做（`home.js` / `style.css`）**：
  - 移除原 `confirm()` 弹窗，改为在编辑 `<dialog>` 内切换删除确认视图（`deleteGroup()`）。
  - 删除含网站的分组时，必须从必选下拉框（`<select name="target">`）指定迁入目标分组，确认按钮动态显示「迁移 N 个网站并删除」并自动聚焦选择框；删除空分组时隐藏下拉框直接确认（红色 `.confirm-delete` 按钮）。取消操作不改动任何数据。
  - 提交前再次校验剩余分组与受影响网站数量，若期间发生跨标签页并发变更则中止并提示「分组已变更，请取消后重试。」；校验通过后一次性原子保存迁移后的快捷入口与剩余分组。
- **旧版数据平滑升级（`home.js`）**：
  - `init()` 新增一次性 `upgrade()` 迁移：未分类网站优先归入旧版 `'home'`（无则归入首个分组）；仅当旧版 `'home'` 名称与图标均未自定义、内无网站且非唯一分组时才移除；否则保留该分组并将其 `id` 由 `'home'` 迁移为 `'legacy-home'`，避免重复触发。
  - 初始化时同时合并 `localStorage` 中待同步的 `shortcuts` 与 `groups`：在扩展存储可用时同步写入 `chrome.storage.local` 并清理对应 `localStorage` 键。

#### 界面与样式（`style.css`）
- 新增 `.default-group` 复选框（`accent-color: #2563ce`）、`dialog select` 下拉选择框、`dialog [hidden]` 隐藏规则与 `.confirm-delete`（`#b32d32`）危险确认按钮样式。

#### 版本管理与构建（`CHANGELOG.md` / `build.mjs` / `manifest.json` / `package.json`）
- 在 `CHANGELOG.md` 顶部补充「版本规则」说明与定级表（主版本 / 次版本 / 修订号）。
- `build.mjs` 扩展校验逻辑：解析 `CHANGELOG.md` 顶部最新两个版本号，强制校验新版本须为上一版本的合法单步递增（`patch+1` / `minor+1.0` / `major+1.0.0`）。
- `manifest.json` 与 `package.json` 版本号由 `0.4.0` 升级至 `0.4.1`。

## v0.4.0 (2026-12-31)

#### 新增功能
- **快捷入口分组栏（`build.mjs` / `home.js`）**：
  - 在页面左侧新增固定竖排图标栏（`<aside id="groups">`），悬停、聚焦或拖入时通过浮层提示（`#group-tip`）显示分组名称（自动限制在视口内并避开边缘，点击、失焦、滚动、拖离、放下或右键时隐藏）；视口宽度 `≤ 780px` 时自动切换为底部居中横栏（提示浮层改为在图标上方显示）。
  - 内置 5 个默认分组：`常用`（`home` / 主页）、`开发`（`dev` / 代码）、`学习`（`study` / 书本）、`娱乐`（`play` / 游戏）、`购物`（`shop` / 购物袋）。
  - 打开新标签页默认选中 `home` 分组；切换分组时更新 `aria-pressed` 并自动滚动至可见区域，仅刷新快捷入口网格，保留搜索框输入内容与时钟位置。
  - 新增快捷入口时自动归入当前激活分组；已有或未指定有效分组的网站统一归入 `home` 分组显示。
- **分组新建、编辑、删除与图标选择（`home.js`）**：
  - 点击分组栏末尾的加号按钮（`#new-group`）打开原生 `<dialog>` 新建分组并在保存后自动切换至该组；右键任意分组按钮可编辑名称与图标或删除。
  - 分组名称限制最长 16 字符（去除首尾空白、禁止空值与重名）；内置 10 个可选 SVG 线框图标（主页、代码、书本、游戏、购物袋、收藏、文件夹、工作、音乐、视频），新建默认选中「文件夹」。
  - `home` 分组支持重命名与更换图标，但不可删除；删除其他分组前弹出确认框，确认后将该组内网站统一迁回 `home` 分组并同步保存分组与快捷入口数据；若当前激活分组被其他标签页移除，自动回退至 `home`。
- **拖拽排序与跨组移动（`home.js`）**：
  - 拖动分组按钮可调整分组顺序；将网站快捷入口拖到非当前分组图标上可跨组移动（目标分组高亮显示，`dragend` 时统一清理高亮与拖拽状态）。

#### 存储与同步（`home.js`）
- `save()` 扩展支持同时写入 `shortcuts` 与 `groups`，新增 `updateGroups()` 单独更新分组；优先使用 `chrome.storage.local` 并通过 `onChanged` 监听跨标签页同步。
- 扩展存储接口不可用时降级使用 `localStorage`（键名 `groups`）并监听 `storage` 事件。

#### 界面与样式（`style.css`）
- 新增 `#groups` 浮层图标栏、`#new-group` 分隔线、`#group-tip` 提示气泡、`dialog fieldset` 与 `.symbols`（5 列图标选择网格）、弹窗内错误提示样式。
- 新增分组选中/拖拽目标状态样式（`#2563ce` / `#eaf2ff` / `#96b8ee`）及 `max-width: 780px` 响应式底部横栏布局（`main` 增加底部留白 `100px`）。

#### 版本管理（`manifest.json` / `package.json`）
- `manifest.json` 与 `package.json` 版本号由 `0.3.0` 升级至 `0.4.0`。

## v0.3.0 (2026-12-31)

#### 新增功能
- **搜索引擎切换器（`Search.html` / `search.js`）**：
  - 将搜索框左侧静态 Google 标识替换为下拉切换按钮（`#engine`）与菜单（`#engines`，首次展开时懒构建 `menuitemradio` 选项）。
  - 支持 6 个搜索引擎及对应提交地址与查询参数：`Google`（`q`）、`Bilibili`（`keyword`）、`GitHub`（`q`）、`YouTube`（`search_query`）、`Twitch`（`term`）、`Baidu`（`wd`）。
  - 切换时同步更新表单 `action`、输入框 `name`/`placeholder`/`aria-label`、按钮 `title`/`aria-label`、图标与勾选状态，保留当前输入内容并聚焦输入框；搜索词原样提交，不解析前缀指令。
  - 键盘与无障碍支持：`ArrowDown` / `ArrowUp` 展开并循环移动焦点，`Escape` 关闭菜单并将焦点返回触发按钮；点击菜单外部或失焦时自动关闭。
- **状态持久化与同步**：使用 `localStorage`（键名 `searchEngine`）记住当前选择，未知或空值默认回退至 `Google`，并监听 `storage` 事件实现多标签页同步。
- **新增图标（`icons/`）**：补充 `baidu.svg` 与 `twitch.svg`（其余 4 个引擎复用已有品牌 SVG）。

#### 界面与样式（`style.css`）
- 调整 `main form` 间距与左侧内边距以容纳切换按钮（`gap: 8px`、`padding-left: 9px`）。
- 将搜索提交按钮选择器收敛为 `main form button[type="submit"]`，避免影响切换器按钮样式。
- 新增 `.picker`、`#engine`、`#engines`（`max-height: 48dvh` 可滚动下拉菜单）、`focus-visible` 描边（`#96b8ee`）与当前项对勾（`aria-checked="true"`）样式。

#### 版本管理与构建（`build.mjs` / `manifest.json` / `package.json`）
- `manifest.json` 与 `package.json` 版本号由 `0.2.2` 升级至 `0.3.0`。
- `build.mjs` 在 `home.js` 之前引入 `<script type="module" src="search.js"></script>`，并将 `search.js` 纳入 `dist/` 拷贝清单。

## v0.2.2 (2026-12-31)

### 汇总变更（自 v0.1.0 以来）

#### 新增功能
- **24 小时制本地时钟**：顶部居中显示 `HH:MM`（`tabular-nums` 等宽数字），按整分钟边界定时刷新；通过 `visibilitychange` 在标签页隐藏时暂停计时、恢复可见时立即刷新。
- **常用网站快捷入口**：
  - 在搜索框下方提供居中换行网格，支持点击「添加」新增、右键菜单编辑/删除（删除前弹出确认框），以及拖拽调整顺序（拖拽目标显示 `#96b8ee` 描边，结束时清理高亮）。
  - 渲染时仅保留 `http://` 与 `https://` 协议的条目，单行超出宽度自动省略号截断。
- **按需加载的编辑弹窗（`editor.js`）**：
  - 使用动态 `import('./editor.js')` 按需加载，通过 Vue 运行时（`createApp` + `h`）挂载到原生 `<dialog>`，关闭时自动卸载实例并移除 DOM 节点。
  - 防止重复打开弹窗与并发重复提交（`saving` 状态锁）；持久化成功后才关闭弹窗，失败时在弹窗内 `role="alert"` 区域提示错误。
  - URL 校验：拒绝空值、非 HTTP(S) 协议及含用户名/密码的地址；支持省略协议但带端口号的地址（如 `localhost:5173`，自动补全 `https://`）；未填写名称时默认使用域名（`url.hostname`）。
- **图标与 Favicon 体系（`icons/`）**：
  - 内置 6 个品牌 SVG 图标并按需加载：`bilibili.svg`、`douyin.svg`、`github.svg`、`google.svg`、`youtube.svg`、`zhihu.svg`（支持 `b23.tv`、`youtu.be` 别名及 `google.com` / `www.google.com` 精确匹配）。
  - 未命中本地图标或加载失败时，调用 Chrome 扩展 `/_favicon/` 接口（`size=32`）读取缓存图标。
  - 懒加载占位请求（`https://my-tab-placeholder.invalid/`）并与目标图标逐字节比对，识别 Chrome 返回的默认通用图标。
  - 当接口不可用、请求失败、非扩展环境或识别为通用占位图标时，回退显示网站名称首字符（按 Unicode 码点截取并转大写）。
  - 图片加载完成或失败后自动调用 `URL.revokeObjectURL` 释放临时 Blob URL。

#### 存储与权限
- `manifest.json` 新增 `storage` 与 `favicon` 权限。
- 优先使用 `chrome.storage.local` 持久化快捷入口，并监听 `chrome.storage.onChanged` 实现多标签页实时同步。
- 扩展存储 API 不可用时降级使用 `localStorage`（监听 `storage` 事件）；扩展接口恢复后自动按 `id` 去重合并待同步数据并清理 `localStorage`。
- 读写异常时在页面底部 `#error`（`role="alert"`）显示错误提示。

#### 界面与样式（`style.css`）
- 以 `<main>`（`width: min(584px, 90vw)`）重构页面布局，统一编排时钟、搜索框、快捷入口网格与错误提示区域；移除原 `body` 固定背景色 `#fafbfc` 与 `100dvh` 网格居中。
- 将原搜索框选择器收敛为 `main form`、`main input`、`main form button`，避免与弹窗表单样式冲突。
- 快捷入口图标容器调整为 `56×56` 圆形实线边框（`border: 1px solid #dce1e7`）；「添加」按钮采用透明背景与 `#bfc6d0` 实线圆形边框，搭配居中的 SVG 加号。
- 新增 `<dialog>` 及其遮罩、标题、表单输入框、底部操作按钮（右侧蓝色主保存按钮、左侧红色 `.delete` 删除按钮）与 `#error` 错误文案样式。

#### 版本管理与构建（`build.mjs` / `package.json` / `CHANGELOG.md`）
- 在 `package.json` 补齐 `"version": "0.2.2"`，与 `manifest.json` 保持一致。
- `build.mjs` 增加版本一致性校验：若 `manifest.json`、`package.json` 与 `CHANGELOG.md` 顶部首个 `## vX.Y.Z` 版本号不一致，则直接中断构建并输出差异。
- `build.mjs` 扩展构建产物拷贝范围，额外输出 `home.js`、`editor.js`、`dist/vue.js`（来自 `vue.runtime.esm-browser.prod.js`）以及 `icons/` 目录。

---

### 开发阶段参考记录（无独立提交/标签）

以下记录整理自 `v0.1.0` 到 `v0.2.2` 期间的迭代过程，便于追溯变更脉络：

- **v0.2.2（外观与图标阶段）**：调整快捷入口为圆形实线边框与居中 SVG 加号；引入内置品牌 SVG 图标、Chrome `/_favicon/` 缓存回退、默认占位图标字节识别与首字母兜底。
- **v0.2.1（稳定性修复阶段）**：补充保存失败提示与写入成功后再关闭弹窗的流程；增加 `localStorage` 降级与恢复合并逻辑；支持省略协议的带端口地址（如 `localhost:5173`）。
- **v0.2.0（核心功能阶段）**：加入 24 小时制时钟、快捷入口增删改与拖拽排序、按需加载 Vue 编辑弹窗，并声明 `storage` / `favicon` 权限。

## v0.1.0 (2026-12-31)

- 对应提交：`c0ed3a5`
- 使用 Chrome Manifest V3 通过 `chrome_url_overrides.newtab` 接管浏览器新标签页（`index.html`）。
- 实现居中 Google 搜索框（`Search.html` / `style.css`），内置 Google 彩色标识 SVG 与放大镜提交按钮。
- 通过 `build.mjs` 调用 Vue `3.5.17` 服务端渲染（`createSSRApp` + `renderToString`）在构建期生成静态 `dist/index.html` 并拷贝 `manifest.json`。
