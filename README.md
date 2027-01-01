# My Tab

English | [简体中文](./README.zh-CN.md)

A minimalist, local-first Chrome new tab extension built on Manifest V3. It brings together a quiet clock, multi-engine search, grouped shortcuts, custom icons, adaptive local wallpapers, and full JSON backup/restore—with no backend, no telemetry, and only two permissions (`storage` and `favicon`).

Built with **Vue 3.5.17** build-time SSR, lightweight native ES Modules, and lazy-loaded panels so the main page stays crisp and minimal.

> The repository name `my-tab` is tentative and may change later. For release notes, see [CHANGELOG.md](./CHANGELOG.md) or [GitHub Releases](https://github.com/fengweijun-code/my-tab/releases).

## Features at a Glance

| Feature | What it does |
| :--- | :--- |
| **24-hour clock** | Centered `HH:MM` (`tabular-nums`), minute-aligned, paused in hidden tabs; toggleable in Settings while keeping layout space |
| **Multi-engine search** | Switch between Google, Bilibili, GitHub, YouTube, Twitch, and Baidu; keeps your query intact, submits verbatim, and supports arrow keys / `Escape` |
| **Grouped shortcuts** | Left vertical icon rail (bottom bar at `≤ 780px`), 4 defaults (Dev / Study / Play / Shop), custom start group, drag to reorder or move across groups, safe delete migration |
| **Custom icons** | 8 built-in brand SVGs + Chrome `/_favicon/` fallback + initials; pick, drop, or paste PNG/JPEG/WebP/SVG (`≤ 5 MiB`), compressed locally to static WebP with framing and zoom |
| **Local wallpaper** | Adaptive JPEG variants stored locally in IndexedDB, mounted early from `<head>`, updated on `resize` and across tabs, with readable shadowed text and frosted buttons |
| **Backup & restore** | Export/import JSON (`schema: 1`) with preview, merge/replace modes, strict validation, reset to defaults, and 3 automatic local snapshots—zero extra permissions |

## Installation

**Requirements**: [Node.js](https://nodejs.org/) (18+ recommended) and [Google Chrome](https://www.google.com/chrome/) (Manifest V3).

```bash
git clone https://github.com/fengweijun-code/my-tab.git
cd my-tab
npm install
npm run build
```

1. Open `chrome://extensions/` in Chrome.
2. Enable **Developer mode** in the top-right corner.
3. Click **Load unpacked** and select the `dist/` folder.

<details>
<summary>Updating and optional single-ZIP packaging</summary>

- **Update an existing install**: Pull the latest changes, rerun `npm run build`, then click the reload button on **My Tab** in `chrome://extensions/`. If the Settings panel detects a version mismatch between the page and the loaded extension, it prompts you to reload.
- **Create a distributable ZIP** *(requires Python 3 after `npm run build`)*:

  ```bash
  python -B benchmarks/pack.py
  ```

  This outputs a single verified archive, `my-tab-vX.Y.Z.zip`, containing `dist/`, `benchmarks/`, `PERFORMANCE.md`, and `README.txt`. When loading the extension in Chrome, select `dist/` only—the benchmark files never affect runtime performance.

</details>

## Quick Start

Everything lives on the new tab page and opens on demand—no extra popup or account setup required.

| Action | How |
| :--- | :--- |
| **Switch search engine** | Click the logo inside the left side of the search bar (or pick it in Settings) |
| **Pastel background** | Switch between the pastel glass background and your saved wallpaper under Settings → Wallpaper. |
| **Context menu** | Right-click the background, clock, a shortcut or a group. Press Esc to leave minimal mode in the current tab. Shift + right-click opens the browser menu. |
| **Add / edit a shortcut** | Click **+** in the grid to add; right-click any shortcut to edit, customize its icon, or delete |
| **Reorder or move shortcuts** | Drag a shortcut onto another tile to reorder, or onto a group icon to move it |
| **Manage groups** | Click **+** on the group rail to create; right-click a group to rename, change its icon, set it as default, or delete with shortcut migration; drag to reorder |
| **Set a wallpaper** | Click the bottom-left gear icon → **背景壁纸** (Background Wallpaper), pick a JPG/PNG/WebP image, preview, and apply |
| **Back up or restore data** | Click the bottom-left gear icon → **数据管理** (Data Management) to export JSON, preview merge/replace imports, restore snapshots, or reset |

> The extension UI is currently in Simplified Chinese.

## Privacy & Local Data

- **Minimal permissions**: Declares only `storage` (local groups, shortcuts, preferences, and snapshots) and `favicon` (Chrome's cached site icons). No `<all_urls>`, no history/bookmarks access, and no analytics or remote servers.
- **Local-only storage**:
  - Groups, shortcuts, preferences, and up to 3 automatic snapshots live in `chrome.storage.local` (falling back to `localStorage` if unavailable).
  - Wallpapers are stored separately in local IndexedDB (`my-tab-wallpaper`) with a size index in `localStorage`. **Wallpapers are not included in JSON backups or resets.**
  - **Before uninstalling the extension**, export a JSON backup from **Settings → Data Management**—uninstalling clears all local extension data. Exported JSON files contain your saved URLs and custom icons, so store them safely.
- **Concurrency & validation**: Writes are serialized with `navigator.locks` (`my-tab-config`) and checked against stale previews from other tabs. Imports (`≤ 10 MiB`, UTF-8 BOM stripped) rebuild only allowlisted fields, block non-HTTP(S) URLs and embedded credentials, and decode/size-check custom icons (`≤ 192×192` px).

<details>
<summary>More details (icons, wallpaper, architecture, and repository layout)</summary>

- **Icons & framing (`editor.js` / `home.js`)**:
  - Built-in brand SVGs: `baidu`, `bilibili`, `douyin`, `github`, `google`, `twitch`, `youtube`, `zhihu` (including `b23.tv`, `youtu.be`, and `google.com`/`www.google.com` matching).
  - Falls back to Chrome `/_favicon/` (`size=32`), filters Chrome's generic globe icon by byte comparison against `https://my-tab-placeholder.invalid/`, and falls back to the uppercase first Unicode character on failure.
  - Custom icons accept PNG/JPEG/WebP/SVG (`≤ 5 MiB`, `≤ 32 MP`), resize locally via `<canvas>` (`192 / 128 / 96` px) to static WebP (`≤ 32 KiB` Data URL), and offer circle/rounded/plain frames, `50%–250%` zoom, and pointer/arrow-key positioning (`±45%`). Custom icons travel with shortcuts in snapshots and JSON backups; merge imports keep the local icon for duplicate `(group, url)` entries.
- **Adaptive wallpapers (`wallpaper.js` / `wallpaper-settings.js`)**:
  - Accepts JPG/PNG/WebP (`≤ 25 MB`, max edge `8192px` / `16 MP`), pre-encodes JPEG variants (`quality: 0.88`, `#fafbfc` fill) for `1920 / 2560 / 3840` px plus the current physical viewport, and stores them atomically in IndexedDB.
  - Loaded early via `<script type="module" async src="wallpaper.js"></script>` in `<head>` with `fetchPriority = 'high'` and `decoding = 'sync'`; replaces existing wallpapers only after decoding completes.
- **Build-time SSR & lazy loading**: `build.mjs` validates version alignment and step increments across `manifest.json`, `package.json`, and `CHANGELOG.md`, renders `Search.html` at build time with Vue `3.5.17` SSR (`createSSRApp` + `renderToString`), and copies runtime assets to `dist/`. The editor Vue runtime (`dist/vue.js`), `settings.js`, `wallpaper-settings.js`, `data.js`, `store.js`, `editor.css`, and `data.css` all load on demand.
- **Repository layout**:

```text
my-tab/
├── manifest.json             # Chrome Manifest V3 config (version source of truth)
├── package.json              # Scripts and build dependency (Vue 3.5.17)
├── build.mjs                 # Version validation and build script (outputs dist/)
├── Search.html               # Search bar template (build-time SSR)
├── style.css                 # Base page styles
├── home.js                   # Clock, groups, shortcuts, and icon loader
├── search.js                 # Search engine switcher and sync
├── settings.js               # Lazy-loaded settings panel
├── wallpaper.js              # Early wallpaper loader and IndexedDB storage
├── wallpaper-settings.js     # Lazy-loaded wallpaper picker and encoder
├── editor.js / editor.css    # Lazy-loaded shortcut & custom icon editor
├── data.js / data.css        # Lazy-loaded backup, restore, snapshot & reset UI
├── store.js                  # Validation, Web Lock writes, prefs sync & snapshots
├── icons/                    # 8 built-in brand SVG icons
├── tests/                    # End-to-end Playwright test for data management
├── benchmarks/               # Standalone benchmark suite, baseline, and pack.py
├── CHANGELOG.md              # Release history (Chinese)
├── VERSIONING.md             # Version bump & release checklist (Chinese)
└── PERFORMANCE.md            # Performance acceptance criteria & notes (Chinese)
```

</details>

## Testing & Benchmarks

<details>
<summary>Optional benchmark suite and E2E test commands</summary>

- **Performance benchmark suite** *(requires Python 3 + Playwright + Chrome; docs in [PERFORMANCE.md](./PERFORMANCE.md), [benchmarks/README.md](./benchmarks/README.md), and [benchmarks/WALLPAPER.md](./benchmarks/WALLPAPER.md))*:

  ```bash
  npm run benchmark
  ```

  On Windows, you can also double-click `benchmarks/run.bat`. Includes 7 modes (quick, full, stress, version compare, endurance, Chrome native baseline, and wallpaper experiment) with an ephemeral local report on `127.0.0.1` that supports saving HTML and exporting/importing JSON.

- **Data management E2E test** *(uses an isolated temporary Chrome profile)*:

  ```bash
  python -B tests/data_management.py
  ```

  Covers export, invalid input rejection, merge idempotency, reset cancel/confirm, snapshot restore, replace mode, stale-preview conflict blocking, and reload persistence.

</details>

## Documentation

- [Changelog (`CHANGELOG.md`)](./CHANGELOG.md) *(Chinese)*
- [Versioning guide (`VERSIONING.md`)](./VERSIONING.md) *(Chinese)*
- [Performance criteria (`PERFORMANCE.md`)](./PERFORMANCE.md) *(Chinese)*
- [Windows benchmark guide (`benchmarks/README.md`)](./benchmarks/README.md) *(Chinese)*
- [Wallpaper experiment notes (`benchmarks/WALLPAPER.md`)](./benchmarks/WALLPAPER.md) *(Chinese)*

## Design credits

My Tab uses [Lens from ruiqichenbiec/design-systems on GitHub](https://github.com/ruiqichenbiec/design-systems) as a design reference for its glass surfaces and interaction animations. My Tab implements these effects locally without loading the Lens runtime.

Lens © 2026 DayDreamInAReverie · [MIT License](https://github.com/ruiqichenbiec/design-systems/blob/main/LICENSE)

## License

[MIT](./LICENSE)
