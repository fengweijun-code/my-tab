"""CLI for packaged builds and source checkouts."""
import argparse
import json
from datetime import datetime
from pathlib import Path
import sys
from measure import HERE, CASES, measure
from report import serve, render

MODES = {
    'quick': ('快速测试', ['daily'], 5),
    'full': ('完整测试', list(CASES), 30),
    'stress': ('压力测试', ['large', 'single'], 30),
    'compare': ('版本对比（导出的 JSON）', list(CASES), 30),
    'endurance': ('断网、20 个标签页与 100 次分组切换', ['endurance'], 1),
    'native': ('Chrome 原生对照', ['daily'], 30)
}


def run():
    parser = argparse.ArgumentParser()
    parser.add_argument('mode', choices=MODES, nargs='?')
    parser.add_argument('--rounds', type=int, choices=range(1, 101), metavar='1-100')
    parser.add_argument('--reference', type=Path)
    parser.add_argument('--extension', type=Path, default=HERE.parent/'dist')
    args = parser.parse_args()
    if args.mode is None:
        print('My Tab  ·  选择测试项目')
        for i, (title, _, count) in enumerate(MODES.values(), 1):
            print(f'{i}. {title}    每场景 {count} 轮')
        choice = input('输入序号，回车默认快速测试 > ').strip() or '1'
        if choice not in map(str, range(1, len(MODES)+1)):
            raise ValueError('请输入 1 至 6。')
        args.mode = list(MODES)[int(choice)-1]
    if args.mode == 'compare' and not args.reference:
        args.reference = Path(input('请拖入旧版 JSON 文件并回车 > ').strip().strip('"'))
    extension = args.extension.resolve()
    if not (extension/'manifest.json').is_file():
        raise FileNotFoundError('缺少正式插件，请先在项目根目录运行 npm run build 或完整解压测试包。')
    _, cases, rounds = MODES[args.mode]
    rounds = args.rounds or rounds
    if args.mode == 'native':
        reference = measure(extension, ['native'], rounds)
    else:
        reference = json.loads((args.reference or HERE/'baseline.json').read_text(encoding='utf8'))
        if reference.get('protocol') != 1 or (args.reference and not set(reference['cases']).intersection(cases)):
            raise ValueError('报告格式或场景不匹配。')
    data = measure(extension, cases, rounds)
    data['date'] = datetime.now().astimezone().isoformat(timespec='seconds')
    serve(render(data, reference))


if __name__ == '__main__':
    try:
        run()
    except KeyboardInterrupt:
        print('已停止。')
        sys.exit(1)
    except Exception as exc:
        print('测试中断，请参考 README.md 排查。', exc)
        sys.exit(1)
