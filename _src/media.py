"""Turns rendered pictures into the files the site uses.

    python _src/media.py RENDER_DIR

RENDER_DIR holds the frames made by _src/machine/render.py: system-wide/0000.webp, system-tall/0000.webp and so on.
Writes assets/media/*.avif and *.webp, the tiny previews in _src/tiny.json, the logo and the icons.
The share pictures with titles come from share.py.
"""
import base64, io, json, math, pathlib, sys
from PIL import Image, ImageDraw, ImageFilter

ROOT = pathlib.Path(__file__).resolve().parent.parent
MEDIA = ROOT / 'assets' / 'media'
SCENES = ('system', 'agent', 'gears', 'force', 'gauge', 'plate', 'result')


def geneva():
    """The indexing wheel of the machine, seen from above: one turn of the drive, one finished job."""
    dist, w, out = 12 * math.sqrt(2), 1.62, 12
    pts, edge = [], math.asin(w / out)

    def reach(d):
        s = dist * math.sin(d)
        return min(out, dist * math.cos(d) - math.sqrt(8.2 ** 2 - s * s)) if abs(s) < 8.2 and math.cos(d) > 0 else out
    for k in range(4):
        c = k * math.pi / 2
        add = lambda x, y: pts.append((x * math.cos(c) - y * math.sin(c), x * math.sin(c) + y * math.cos(c)))
        add(5.2, -w)
        for i in range(1, 8):
            a = -math.pi / 2 - i * math.pi / 8
            add(5.2 + w * math.cos(a), w * math.sin(a))
        add(5.2, w)
        add(out * math.cos(edge), w)
        for i in range(24):
            a = edge + .02 + (math.pi / 2 - 2 * edge - .04) * (i + .5) / 24
            add(reach(a - math.pi / 4) * math.cos(a), reach(a - math.pi / 4) * math.sin(a))
        e = math.pi / 2 - edge
        add(out * math.cos(e), out * math.sin(e))
    turn = math.radians(45)
    return [(x * math.cos(turn) - y * math.sin(turn), x * math.sin(turn) + y * math.cos(turn)) for x, y in pts]


def mark(size=32, tile=False, wheel='#17324b', dot='#ffad33'):
    c, r = size / 2, size / 2 * (.70 if tile else .985)
    path = 'M' + 'L'.join(f'{c + x / 12 * r:.2f} {c + y / 12 * r:.2f}' for x, y in geneva()) + 'z'
    back = f'<rect width="{size}" height="{size}" rx="{size * .22:.1f}" fill="#17324b"/>' if tile else ''
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}">{back}<path d="{path}" fill="{wheel}"/>'
            f'<circle cx="{c}" cy="{c}" r="{r * .19:.2f}" fill="{dot}"/></svg>')


def icon(size):
    s = size * 4
    im = Image.new('RGBA', (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle([0, 0, s - 1, s - 1], s * .22, fill='#17324b')
    r = s / 2 * .70
    d.polygon([(s / 2 + x / 12 * r, s / 2 + y / 12 * r) for x, y in geneva()], fill='#f3f6f8')
    q = r * .19
    d.ellipse([s / 2 - q, s / 2 - q, s / 2 + q, s / 2 + q], fill='#ffad33')
    return im.resize((size, size), Image.LANCZOS)


def main(src):
    MEDIA.mkdir(parents=True, exist_ok=True)
    tiny, sizes = {}, []
    for scene in SCENES:
        for kind in ('wide', 'tall'):
            file = next((p for p in (src / f'{scene}-{kind}' / '0000.webp', src / f'{"w" if kind == "wide" else "n"}-{scene}.png') if p.exists()), None)
            if not file:
                print('missing', scene, kind)
                continue
            im = Image.open(file).convert('RGB')
            for ext, opt in (('avif', dict(quality=58, speed=3)), ('webp', dict(quality=74, method=6))):
                to = MEDIA / f'{scene}-{kind}.{ext}'
                im.save(to, **opt)
                sizes.append(f'{to.name} {to.stat().st_size // 1024} KB')
            small, buf = im.filter(ImageFilter.GaussianBlur(im.width / 40)).resize((32, 18) if kind == 'wide' else (18, 32), Image.LANCZOS), io.BytesIO()
            small.save(buf, 'webp', quality=60, method=6)
            tiny[f'{scene}-{kind}'] = 'data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode()
    (ROOT / '_src' / 'tiny.json').write_text(json.dumps(tiny, indent=0), encoding='utf-8', newline='\n')
    (ROOT / 'assets' / 'mark.svg').write_text(mark(32, True, '#f3f6f8'), encoding='utf-8', newline='\n')
    (ROOT / '_src' / 'mark.svg').write_text(mark(32), encoding='utf-8', newline='\n')
    for s in (192, 512):
        icon(s).save(ROOT / 'assets' / f'icon-{s}.png', optimize=True)
    print(', '.join(sizes))
    print('tiny previews:', sum(map(len, tiny.values())), 'bytes')


if __name__ == '__main__':
    main(pathlib.Path(sys.argv[1]))
