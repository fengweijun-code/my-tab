# My Tab 更新日志

版本规范：以 `manifest.json` 的 `version` 为单一基准。每次发版时同步更新 `package.json`，并在本文件顶部新增对应 `## vX.Y.Z` 章节。执行 `npm run build` 会自动校验 `manifest.json`、`package.json` 与本文件最新版本号一致，并生成 `dist/`。

> **说明**：`v0.2.0` 与 `v0.2.1` 为开发阶段整理记录，无独立提交或标签；本仓库首个正式提交为 `v0.1.0`（`c0ed3a5`）。`v0.2.2` 发布说明涵盖自 `v0.1.0` 以来的全部累计变更。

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
