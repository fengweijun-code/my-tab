# My Tab

[English](./README.md) | 简体中文

一个轻量、本地优先的 Chrome 新标签页扩展（Manifest V3）。聚焦打开新标签页的核心体验：时钟、多搜索引擎、分组快捷入口、自定义图标、自适应本地壁纸与完整的 JSON 备份恢复。无后端服务、无遥测，仅申请 `storage` 和 `favicon` 两项权限。

构建期使用 **Vue 3.5.17** 服务端渲染静态页面壳，运行时以原生 ES Module 与按需加载模块为主，保持主页面轻快简洁。

> 当前仓库名暂定为 `my-tab`，后续可能调整。版本历史见 [CHANGELOG.md](./CHANGELOG.md) 或 [GitHub Releases](https://github.com/fengweijun-code/my-tab/releases)。

## 功能一览

| 功能 | 说明 |
| :--- | :--- |
| **24 小时制时钟** | 居中显示 `HH:MM`（`tabular-nums` 等宽数字），按整分钟刷新、隐藏标签页暂停；可在设置中隐藏（保留布局占位） |
| **多搜索引擎切换** | 支持 Google、Bilibili、GitHub、YouTube、Twitch、Baidu；保留输入内容并原样提交，支持方向键 / `Escape` 操作 |
| **分组快捷入口** | 左侧竖排图标栏（`≤ 780px` 切换底部横栏），默认 4 组（开发 / 学习 / 娱乐 / 购物），可设默认启动分组，支持拖拽排序、跨组移动与删除迁移 |
| **自定义图标** | 内置 8 个品牌 SVG + Chrome `/_favicon/` 回退 + 首字母兜底；支持选择、拖入或粘贴 PNG/JPEG/WebP/SVG（`≤ 5 MiB`），本机压缩为静态 WebP 并微调边框与缩放 |
| **本地背景壁纸** | 按视口生成多档 JPEG 存入本地 IndexedDB，`<head>` 阶段尽早挂载，支持 `resize` 与多标签页同步，自动搭配白字阴影与毛玻璃按钮 |
| **备份与恢复** | 导出/导入 JSON（`schema: 1`），操作前预览并支持合并 / 覆盖导入、严格校验、恢复默认及最近 3 份本地自动快照——零新增权限 |

## 安装

**环境要求**：[Node.js](https://nodejs.org/)（建议 18+）与 [Google Chrome](https://www.google.com/chrome/)（支持 Manifest V3）。

```bash
git clone https://github.com/fengweijun-code/my-tab.git
cd my-tab
npm install
npm run build
```

1. 在 Chrome 地址栏打开 `chrome://extensions/`。
2. 开启右上角「开发者模式」。
3. 点击「加载已解压的扩展程序」，选择项目目录下的 `dist/` 文件夹。

<details>
<summary>更新扩展与生成单一发布包（可选）</summary>

- **更新已有安装**：拉取新代码后重新执行 `npm run build`，并在 `chrome://extensions/` 点击 **My Tab** 的刷新按钮。若设置面板检测到浏览器加载版本与当前页面不一致，会直接提示重载。
- **打包发布 ZIP** *（需 Python 3，先执行 `npm run build`）*：

  ```bash
  python -B benchmarks/pack.py
  ```

  生成单一校验压缩包 `my-tab-vX.Y.Z.zip`，内含 `dist/`、`benchmarks/`、`PERFORMANCE.md` 与 `README.txt`。在 Chrome 加载扩展时只需选择 `dist/`，测试工具不会增加任何运行负担。

</details>

## 快速使用

所有功能都在新标签页上按需打开，无需注册账号或额外弹出窗口。

| 操作 | 方式 |
| :--- | :--- |
| **切换搜索引擎** | 点击搜索框左侧图标（或在设置面板中选择） |
| **浅色流光** | 设置 → 背景壁纸，切换浅色流光或保留的个人壁纸 |
| **右键菜单** | 右键空白处、时钟、网站或分组打开对应菜单。极简模式仅当前页有效，按 Esc 退出。Shift + 右键保留原生菜单 |
| **添加 / 编辑网站** | 点击网格中的「添加」新增；右键任意网站入口可编辑、更换图标或删除 |
| **排序 / 跨组移动** | 拖动网站到其他入口上排序，或拖到分组栏图标上跨组移动 |
| **管理分组** | 点击分组栏末尾的 `+` 新建；右键任意分组可重命名、换图标、设为默认分组或迁移删除；拖动分组可排序 |
| **设置背景壁纸** | 点击左下角齿轮 → **背景壁纸**，选择 JPG/PNG/WebP 图片，预览后点击应用 |
| **备份或恢复数据** | 点击左下角齿轮 → **数据管理**，可导出 JSON、预览合并/覆盖导入、恢复快照或恢复默认 |

## 隐私与本地数据

- **最小权限**：仅声明 `storage`（本地保存分组、快捷入口、偏好与快照）与 `favicon`（读取 Chrome 缓存的网站图标），无 `<all_urls>`、无历史记录/书签权限，无联网统计或云端后端。
- **纯本地存储**：
  - 分组、快捷入口、偏好与最近 3 份自动快照保存在 `chrome.storage.local`（扩展存储不可用时降级为 `localStorage`）。
  - 壁纸单独保存在本地 IndexedDB（`my-tab-wallpaper`），`localStorage` 仅存尺寸索引。**壁纸不随 JSON 导出或恢复。**
  - **卸载扩展前**请先在「设置 → 数据管理」导出 JSON 备份，卸载会清空本地数据。导出的 JSON 含网址与自定义图标，请妥善保管。
- **并发与校验保护**：写入通过 `navigator.locks`（`my-tab-config`）串行化并拦截跨标签页陈旧预览覆盖。导入（`≤ 10 MiB`、自动去 BOM）仅重建白名单字段，拦截非 HTTP(S) 协议与含登录凭据的网址，并对自定义图标执行实际解码与尺寸校验（`≤ 192×192` px）。

<details>
<summary>更多细节（图标处理、壁纸机制、构建架构与目录结构）</summary>

- **图标与裁剪（`editor.js` / `home.js`）**：
  - 内置 8 个品牌 SVG：`baidu`、`bilibili`、`douyin`、`github`、`google`、`twitch`、`youtube`、`zhihu`（含 `b23.tv`、`youtu.be` 及 `google.com` / `www.google.com` 匹配）。
  - 未命中时读取 Chrome `/_favicon/`（`size=32`），通过与 `https://my-tab-placeholder.invalid/` 逐字节比对过滤默认占位图标，最终回退为网站名称首字符大写。
  - 自定义图标支持 PNG/JPEG/WebP/SVG（`≤ 5 MiB`、`≤ 3200 万` 像素），本地 `<canvas>` 按 `192 / 128 / 96` px 压缩为静态 WebP（`≤ 32 KiB` Data URL），支持圆形 / 圆角矩形 / 无边框、`50%–250%` 缩放及拖拽/方向键微调（`±45%`）。自定义图标随网站进入快照与 JSON 备份；合并导入时同组同网址保留本机图标。
- **自适应本地壁纸（`wallpaper.js` / `wallpaper-settings.js`）**：
  - 支持 JPG/PNG/WebP（`≤ 25 MB`，最大边 `8192px` / `1600 万` 像素），本机预编码多档 JPEG（质量 `0.88`、`#fafbfc` 填充）覆盖 `1920 / 2560 / 3840` px 及当前视口物理像素，原子写入 IndexedDB。
  - 在 `<head>` 中以 `<script type="module" async src="wallpaper.js"></script>` 尽早启动，设置 `fetchPriority = 'high'` / `decoding = 'sync'`；替换现有壁纸时先完成解码再切换，避免闪烁。
- **构建期 SSR 与按需加载**：`build.mjs` 自动校验 `manifest.json`、`package.json` 与 `CHANGELOG.md` 最新版本号一致性及递增规则，构建期通过 Vue `3.5.17` SSR（`createSSRApp` + `renderToString`）生成静态 `dist/index.html`。编辑弹窗 Vue 运行时（`dist/vue.js`）、`settings.js`、`wallpaper-settings.js`、`data.js`、`store.js`、`editor.css`、`data.css` 均按需加载。
- **目录结构**：

```text
my-tab/
├── manifest.json             # Chrome Manifest V3 配置（版本号基准）
├── package.json              # 脚本与构建依赖（Vue 3.5.17）
├── build.mjs                 # 版本校验与构建脚本（输出至 dist/）
├── Search.html               # 搜索框模板（构建期 SSR）
├── style.css                 # 主页面基础样式
├── home.js                   # 时钟、分组、快捷入口与图标加载
├── search.js                 # 搜索引擎切换器与状态同步
├── settings.js               # 按需加载的设置面板
├── wallpaper.js              # 壁纸早期挂载与 IndexedDB 存储
├── wallpaper-settings.js     # 按需加载的壁纸选择与多档编码弹窗
├── editor.js / editor.css    # 按需加载的网站与自定义图标编辑弹窗
├── data.js / data.css        # 按需加载的数据管理（导入/导出/快照/重置）
├── store.js                  # 配置校验、锁控写入、偏好同步与自动快照
├── icons/                    # 8 个内置品牌 SVG 图标
├── tests/                    # 数据管理端到端 Playwright 测试
├── benchmarks/               # 独立性能测试工具、基准数据与打包脚本
├── CHANGELOG.md              # 更新日志
├── VERSIONING.md             # 版本定级与发布检查手册
└── PERFORMANCE.md            # 性能验收标准与基准对比说明
```

</details>

## 测试与性能基准

<details>
<summary>可选的性能测试工具与端到端测试命令</summary>

- **性能基准测试** *（需 Python 3 + Playwright + Chrome，详见 [PERFORMANCE.md](./PERFORMANCE.md)、[benchmarks/README.md](./benchmarks/README.md) 与 [benchmarks/WALLPAPER.md](./benchmarks/WALLPAPER.md)）*：

  ```bash
  npm run benchmark
  ```

  Windows 用户也可直接双击 `benchmarks/run.bat`。包含 7 种模式（快速 / 完整 / 压力 / 版本对比 / 耐久 / Chrome 原生对照 / 壁纸专项），生成 `127.0.0.1` 临时报告，支持保存 HTML 与导出/导入 JSON。

- **数据管理端到端测试** *（使用隔离的临时 Chrome 配置）*：

  ```bash
  python -B tests/data_management.py
  ```

  覆盖导出、非法输入拦截、合并幂等、重置取消与确认、快照恢复、覆盖导入、并发冲突拦截与刷新持久化。

</details>

## 相关文档

- [更新日志（`CHANGELOG.md`）](./CHANGELOG.md)
- [版本管理手册（`VERSIONING.md`）](./VERSIONING.md)
- [性能验收标准（`PERFORMANCE.md`）](./PERFORMANCE.md)
- [Windows 性能测试指南（`benchmarks/README.md`）](./benchmarks/README.md)
- [壁纸专项实验（`benchmarks/WALLPAPER.md`）](./benchmarks/WALLPAPER.md)

## 设计致谢

My Tab 使用 [ruiqichenbiec/design-systems 中的 Lens（透镜）素材库](https://github.com/ruiqichenbiec/design-systems) 作为玻璃材质与交互动效的设计参考。相关效果由 My Tab 在本地实现，无需加载 Lens 运行库。

Lens © 2026 DayDreamInAReverie · [MIT 许可证](https://github.com/ruiqichenbiec/design-systems/blob/main/LICENSE)

## 开源协议

[MIT](./LICENSE)
