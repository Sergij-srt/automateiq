"""Makes the pictures people see when a page is shared: assets/og-*.jpg, 1200 x 630.

    python _src/share.py

Run it after media.py. It opens a small page in the local Chrome and saves what it shows.
"""
import html, io, pathlib, subprocess, tempfile
from PIL import Image

ROOT = pathlib.Path(__file__).resolve().parent.parent
CHROME = r'C:\Program Files\Google\Chrome\Application\chrome.exe'
# page: picture, lines of the title, size and place of the text, where the light behind it is centred
PAGES = {
    'home': ('system', ('We automate the work', 'your team still does', 'by hand'), 'left:56px;top:46px', '16% 10%'),
    'beds24-whatsapp-ai-agent': ('agent', ('A WhatsApp AI agent that checks', 'Beds24 before it answers'), 'font-size:44px;left:56px;top:40px', '24% 6%'),
    'housecall-pro-ai-voice-agent': ('result', ('An AI voice agent', 'that books jobs in', 'Housecall Pro'), 'left:742px;top:52px', '84% 16%'),
    'voice-agent-demo': ('result', ('Talk to Emma,', 'a demo voice agent'), 'left:742px;top:52px', '84% 16%'),
    'gohighlevel-lead-follow-up': ('force', ('GoHighLevel follow-up', 'that stops when', 'the lead replies'), 'left:56px;bottom:52px', '16% 88%'),
    'n8n-workflow-diagnosis': ('gauge', ('Find out why your', 'n8n workflow is failing'), 'left:556px;top:52px', '70% 12%'),
}
STYLE = '''*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;overflow:hidden;font-family:Barlow,sans-serif;color:#10263b;background:#e9e6e4}
img.b{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:50% 62%}
.v{position:absolute;inset:0;background:radial-gradient(760px 420px at var(--at),rgba(247,246,246,.86),rgba(247,246,246,.55) 45%,rgba(247,246,246,0) 75%)}
.t{position:absolute;font-size:49px}.l{display:flex;align-items:center;gap:13px;font:600 27px/1 Barlow}.l svg{width:40px;height:40px}
h1{margin-top:20px;font:600 1em/1.1 Barlow;letter-spacing:-.02em;white-space:nowrap}'''


def main():
    mark = (ROOT / '_src' / 'mark.svg').read_text(encoding='utf-8')
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        tmp = pathlib.Path(tmp)
        for page, (scene, lines, place, light) in PAGES.items():
            picture = (ROOT / 'assets' / 'media' / f'{scene}-wide.webp').as_uri()
            (tmp / 'page.html').write_text(
                f'<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Barlow:wght@600&display=block"><style>{STYLE}</style>'
                f'<img class="b" src="{picture}"><div class="v" style="--at:{light}"></div><div class="t" style="{place}"><div class="l">{mark}AutomateIQ</div><h1>{"<br>".join(map(html.escape, lines))}</h1></div>', encoding='utf-8')
            shot = tmp / f'{page}.png'
            subprocess.run([CHROME, '--headless=new', '--disable-gpu', '--no-first-run', '--hide-scrollbars', f'--user-data-dir={tmp / "profile"}', '--virtual-time-budget=6000',
                            '--window-size=1200,630', f'--screenshot={shot}', (tmp / 'page.html').as_uri()], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, timeout=60)
            to = ROOT / 'assets' / f'og-{page}.jpg'
            Image.open(io.BytesIO(shot.read_bytes())).convert('RGB').crop((0, 0, 1200, 630)).save(to, quality=86, optimize=True, progressive=True)
            print(to.name, to.stat().st_size // 1024, 'KB')


if __name__ == '__main__':
    main()
