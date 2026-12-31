# My Tab

轻量、本地优先的 Chrome 新标签页扩展（Manifest V3）。聚焦日常打开新标签页的核心体验：时钟、多搜索引擎、分组快捷入口、自定义图标与完整的本地备份恢复。所有数据均保存在本机，无后端服务、无遥测，仅申请 `storage` 和 `favicon` 两项权限。

> 当前仓库名暂定为 `my-tab`，后续可能调整。版本历史见 [CHANGELOG.md](./CHANGELOG.md) 或 [GitHub Releases](https://github.com/fengweijun-code/my-tab/releases)。

## 功能亮点

- **24 小时制本地时钟**：居中显示 `HH:MM`（`tabular-nums` 等宽数字），按整分钟边界刷新，标签页隐藏时暂停计时；可在设置中隐藏（保留布局占位）。
- **多搜索引擎切换**：点击搜索框左侧图标切换 **Google / Bilibili / GitHub / YouTube / Twitch / Baidu**。切换时保留已输入内容并原样提交（不解析指令），支持 `ArrowDown` / `ArrowUp` / `Escape` 键盘操作与多标签页同步。
- **快捷入口与分组管理**：
  - 桌面端为左侧竖排图标栏，窄屏（`≤ 780px`）自动转为底部横栏；悬停、聚焦或拖入时显示分组名称浮层。
  - 默认提供 **开发 / 学习 / 娱乐 / 购物** 四个分组；所有分组均可新建、编辑（10 个内置 SVG 线框图标）、拖拽排序与删除（至少保留 1 个）。
  - 支持将任意分组设为新标签页默认启动分组（未指定时打开首个分组）；删除含网站的分组时需指定迁移目标。
  - 网站入口支持添加、右键编辑/删除、组内拖拽排序及拖至分组图标跨组移动；渲染仅保留 `http://` 与 `https://` 地址。
- **图标体系与自定义图标**：
  - 内置 8 个品牌 SVG（百度、哔哩哔哩、抖音、GitHub、Google、Twitch、YouTube、知乎），未命中时调用 Chrome `/_favicon/` 缓存并自动过滤默认占位图标，最后回退为网站名称首字符。
  - 添加或编辑网站时支持选择、拖入或 `Ctrl + V` 粘贴 **PNG / JPEG / WebP / SVG**（单张 `≤ 5 MiB`），在本机通过 `<canvas>` 压缩为静态 WebP（`192 / 128 / 96` px，`≤ 32 KiB` Data URL）。
  - 提供 `88×88` 实时预览、圆形 / 圆角矩形 / 无边框三种样式、`50%–250%` 缩放、拖拽与方向键微调（`±45%`），可随时重置或恢复默认图标。
- **按需加载设置面板**：左下角齿轮按钮打开，提供时钟显示、搜索引擎切换、数据管理入口及当前构建版本展示；若浏览器加载版本与页面不一致，会提示前往 `chrome://extensions/` 重新加载。
- **数据备份与恢复（零新增权限）**：
  - 支持导出 JSON（`app: "my-tab"`、`schema: 1`，不含快照历史）与导入 JSON（`≤ 10 MiB`、自动去 BOM），写入前严格校验字段、协议与自定义图标解码/尺寸（`≤ 192×192` px）。
  - 导入与恢复均先展示预览：支持**合并导入**（按分组名合并、跳过同组同网址重复项、保留本机偏好与默认分组）与**覆盖导入**（完整替换分组、顺序、网站与偏好）。
  - 每次配置变更前自动在本地保留最近 **3 份快照**，支持预览恢复与恢复默认设置（保留快照历史）；写入通过 `navigator.locks` 串行化并拦截跨标签页陈旧预览覆盖。

## 安装与构建

### 环境要求

- [Node.js](https://nodejs.org/)（建议 18+ / 20+ / 22+）
- [Google Chrome](https://www.google.com/chrome/)（支持 Manifest V3）

### 从源码构建并加载

```bash
git clone https://github.com/fengweijun-code/my-tab.git
cd my-tab
npm install
npm run build
```

1. 在 Chrome 地址栏打开 `chrome://extensions/`。
2. 开启右上角「开发者模式」。
3. 点击「加载已解压的扩展程序」，选择项目目录下的 `dist/` 文件夹。

> **更新版本**：拉取最新代码后重新执行 `npm run build`，并在 `chrome://extensions/` 点击 My Tab 的刷新按钮。若设置面板提示版本不一致，按提示重载即可。

## 权限与数据说明

- **声明权限**：仅 `storage`（本地保存分组、快捷入口、偏好与自动快照）与 `favicon`（读取浏览器缓存的网站图标）。
- **无联网上报**：扩展本身不含任何统计、广告或云同步后端。
- **本地存储与备份**：数据保存在 `chrome.storage.local`（扩展存储不可用时降级至 `localStorage`）。**卸载扩展会清空本地数据，卸载前请先在「设置 → 数据管理」导出 JSON 备份**（导出文件含网址与自定义图标，请妥善保管）。

## 开发、打包与测试

- **构建并校验版本**：
  ```bash
  npm run build
  ```
  `build.mjs` 会校验 `manifest.json`、`package.json` 与 `CHANGELOG.md` 最新版本号一致性及递增规则，并将扩展产物输出至 `dist/`。
- **生成发布压缩包**（需 Python 3，先执行 `npm run build`）：
  ```bash
  python -B benchmarks/pack.py
  ```
  生成单一校验压缩包 `my-tab-vX.Y.Z.zip`（含 `dist/`、`benchmarks/`、`PERFORMANCE.md` 与 `README.txt`）；加载扩展时仅需选择 `dist/`。
- **性能基准测试**（可选，需 Python 与 Playwright，详见 [PERFORMANCE.md](./PERFORMANCE.md) 与 [benchmarks/README.md](./benchmarks/README.md)）：
  ```bash
  npm run benchmark
  ```
  Windows 用户也可直接双击 `benchmarks/run.bat`，支持 6 种测试模式（快速 / 完整 / 压力 / 版本对比 / 耐久 / Chrome 原生对照）与临时报告导出。
- **数据管理端到端测试**（可选，需 Python + Playwright + Chrome，使用隔离临时配置）：
  ```bash
  python -B tests/data_management.py
  ```

## 实现特点

- **构建期 SSR**：构建时通过 Vue `3.5.17` 服务端渲染（`createSSRApp` + `renderToString`）生成静态 `dist/index.html`。
- **运行时轻量与按需加载**：主页面仅加载原生 ES Module；编辑弹窗按需动态加载 Vue 运行时（`dist/vue.js`），`settings.js`、`data.js`、`store.js`、`editor.css`、`data.css` 与内置品牌 SVG 均按需加载。

## 目录结构

```text
my-tab/
├── manifest.json          # Chrome Manifest V3 配置（版本号基准）
├── package.json           # 脚本与构建依赖（Vue 3.5.17）
├── build.mjs              # 版本校验与构建脚本（输出至 dist/）
├── Search.html            # 搜索框模板（构建期 SSR）
├── style.css              # 主页面基础样式
├── home.js                # 时钟、分组、快捷入口与图标加载
├── search.js              # 搜索引擎切换器与状态同步
├── settings.js            # 按需加载的设置面板
├── editor.js / editor.css # 按需加载的网站与自定义图标编辑弹窗
├── data.js / data.css     # 按需加载的数据管理（导入/导出/快照/重置）
├── store.js               # 配置校验、锁控写入、偏好同步与自动快照
├── icons/                 # 8 个内置品牌 SVG 图标
├── tests/                 # 数据管理端到端 Playwright 测试
├── benchmarks/            # 独立性能测试工具、基准数据与打包脚本
├── CHANGELOG.md           # 更新日志
├── VERSIONING.md          # 版本定级与发布检查手册
└── PERFORMANCE.md         # 性能测量口径与基准对比说明
```

## 相关文档

- [更新日志（CHANGELOG.md）](./CHANGELOG.md)
- [版本管理手册（VERSIONING.md）](./VERSIONING.md)
- [性能测试说明（PERFORMANCE.md）](./PERFORMANCE.md)
- [Windows 性能测试指南（benchmarks/README.md）](./benchmarks/README.md)

## 许可证

当前仓库尚未添加 LICENSE 文件。
