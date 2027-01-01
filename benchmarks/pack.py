"""Package only explicit release files. Run npm run build first."""
from pathlib import Path
import json
from zipfile import ZipFile, ZIP_DEFLATED

ROOT = Path(__file__).resolve().parents[1]
DIST = ROOT/'dist'
version = json.loads((ROOT/'manifest.json').read_text(encoding='utf8'))['version']
files = ['index.html','manifest.json','home.js', 'motion.js', 'notice.js', 'context-menu.js', 'context-menu.css','search.js','settings.js', 'settings.css','wallpaper.js','wallpaper-settings.js','editor.js', 'editor.css','data.js','store.js','data.css','vue.js']
files += [p.relative_to(ROOT).as_posix() for p in sorted((ROOT/'icons').glob('*.svg'))]
tools = ['README.md','run.bat','run.py','measure.py','probe.js','report.py','report.html',
         'baseline.json','requirements.txt','criteria.js','wallpaper.py','wallpaper.html','wall.js','wall_fixture.js','WALLPAPER.md']
if (DIST/'manifest.json').read_bytes() != (ROOT/'manifest.json').read_bytes():
    raise SystemExit('Run npm run build first')
if (DIST/'settings.js').read_bytes() != (ROOT/'settings.js').read_bytes():
    raise SystemExit('Release settings mismatch')
path = ROOT/f'my-tab-v{version}.zip'
with ZipFile(path, 'w', ZIP_DEFLATED) as out:
    for name in files:
        out.write(DIST/name, 'dist/'+name)
    for name in tools:
        out.write(ROOT/'benchmarks'/name, 'benchmarks/'+name)
    out.write(ROOT/'PERFORMANCE.md', 'PERFORMANCE.md')
    out.writestr('README.txt', (
        'My Tab v' + version + '\n\n'
        '安装：解压后在 Chrome 打开 chrome://extensions/，开启开发者模式，点击“加载已解压的扩展程序”，选择 dist 文件夹。\n'
        '备份：左下角设置 → 数据管理。卸载前请导出 JSON，备份含网址，请妥善保管。\n'
        '可选测速：双击 benchmarks/run.bat，环境准备与操作说明见 benchmarks/README.md。\n'
    ).encode('utf-8-sig'))
with ZipFile(path) as z:
    if z.testzip() is not None:
        raise SystemExit('ZIP verification failed')
print(path.name, path.stat().st_size)
