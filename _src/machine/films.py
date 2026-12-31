"""Renders the background films of the site, one frame after another.

    python -X utf8 _src/machine/films.py OUT_DIR [system-wide agent-tall ...]

Frames that already exist are kept, so a stopped job goes on where it ended.
Delete OUT_DIR/<scene>-<kind> to render that film again. Then run encode_all.py, which
makes the MP4 files, and _src/media.py, so the still pictures match the first frames.
"""
import pathlib, subprocess, sys, time

HERE, OUT = pathlib.Path(__file__).resolve().parent, pathlib.Path(sys.argv[1]).resolve()
FPS, TEMPO = 30, .5          # the machine in the films works at half its speed, so it stays calm behind the text
SECONDS = {'system': 24, 'agent': 24, 'gears': 12, 'force': 12, 'gauge': 12, 'plate': 12, 'result': 24}
SIZE = {'wide': (1600, 900, 72), 'tall': (720, 1280, 64)}
BIG = {'system-wide': (1920, 1080, 88)}

names = sys.argv[2:] or [f'{scene}-{kind}' for kind in SIZE for scene in SECONDS]
for name in names:
    scene, kind = name.split('-')
    w, h, passes = BIG.get(name, SIZE[kind])
    n, folder = SECONDS[scene] * FPS, OUT / name
    for attempt in range(3):
        have = {int(f.stem) for f in folder.glob('*.webp')} if folder.exists() else set()
        missing = [i for i in range(n) if i not in have]
        if not missing:
            break
        first, step = missing[0], 2 if len(missing) > 1 and missing[1] == missing[0] + 2 else 1
        print(f'{time.strftime("%H:%M:%S")} {name}: frames {first} to {n - 1} by {step}, {w}x{h}, {passes} passes', flush=True)
        subprocess.run([sys.executable, '-X', 'utf8', str(HERE / 'render.py'), str(OUT),
                        f'scene=shots&shot={scene}&clip=1&w={w}&h={h}&spp={passes}&fps={FPS}&tempo={TEMPO}&from={first}&step={step}&out={name}', '3000'])
print(time.strftime('%H:%M:%S'), 'finished', flush=True)
