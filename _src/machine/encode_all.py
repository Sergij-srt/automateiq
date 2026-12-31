"""Encodes the finished films and puts them into assets/media.

    python -X utf8 _src/machine/encode_all.py OUT_DIR [system-wide agent-tall ...]
"""
import pathlib, shutil, subprocess, sys

HERE, OUT = pathlib.Path(__file__).resolve().parent, pathlib.Path(sys.argv[1]).resolve()
MEDIA = HERE.parent.parent / 'assets' / 'media'
RATE = {'wide': ('800k', '1600k'), 'tall': ('560k', '1050k')}          # AV1, H.264
BIG = {'system-wide': ('1100k', '2100k')}

for folder in sorted(OUT.glob('*-*')):
    name = folder.name
    if not folder.is_dir() or name.split('-')[-1] not in RATE or (sys.argv[2:] and name not in sys.argv[2:]):
        continue
    n = len(list(folder.glob('*.webp')))
    av1, h264 = BIG.get(name, RATE[name.split('-')[-1]])
    subprocess.run([sys.executable, '-X', 'utf8', str(HERE / 'render.py'), str(OUT), f'dir={name}&n={n}&av1={av1}&h264={h264}', '600'], check=True)
    for kind in ('av1', 'h264'):
        file = OUT / f'{name}.{kind}.mp4'
        shutil.copyfile(file, MEDIA / file.name)
        print(f'{file.name}: {file.stat().st_size / 1e6:.2f} MB', flush=True)
