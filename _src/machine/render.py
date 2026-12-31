"""Renders a picture or a clip of the machine with the local Chrome.

    python _src/machine/render.py out_dir "shot=hero&w=960&h=540&spp=32&t=0"
"""
import http.server, pathlib, re, subprocess, sys, threading, time, urllib.parse

HERE = pathlib.Path(__file__).resolve().parent
OUT = pathlib.Path(sys.argv[1]).resolve(); OUT.mkdir(parents=True, exist_ok=True)
CHROME = r'C:\Program Files\Google\Chrome\Application\chrome.exe'
PAGE = {'dir': 'encode.html', 'check': 'check.html'}
done = threading.Event()


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}

    def __init__(self, *a, **k):
        super().__init__(*a, directory=str(HERE), **k)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()

    def translate_path(self, path):
        return str(OUT / path[5:].split('?')[0]) if re.fullmatch(r'/out/([\w-]+/)?[\w.-]+(\?.*)?', path) else super().translate_path(path)

    def do_POST(self):
        body = self.rfile.read(int(self.headers.get('Content-Length', 0)))
        url = urllib.parse.urlparse(self.path)
        if url.path == '/log':
            print(body.decode('utf-8', 'replace'), flush=True)
        elif url.path == '/save':
            name = urllib.parse.parse_qs(url.query)['name'][0]
            if re.fullmatch(r'([\w-]+/)?[\w.-]+\.(png|mp4|json|webp)', name):
                (OUT / name).parent.mkdir(exist_ok=True)
                (OUT / name).write_bytes(body)
                if '/' not in name:
                    print(f'saved {name}, {len(body) // 1024} KB', flush=True)
        elif url.path == '/done':
            done.set()
        self.send_response(204)
        self.end_headers()

    def log_message(self, *a):
        pass


server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
url = f'http://localhost:{server.server_port}/{PAGE.get(sys.argv[2].split('=')[0], 'index.html')}?{sys.argv[2]}'
started = time.time()
chrome = subprocess.Popen([CHROME, '--headless=new', '--no-first-run', '--no-default-browser-check', '--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu', '--disable-gpu-watchdog',
                           '--disable-extensions', '--disable-background-networking', '--disable-sync', '--mute-audio', '--window-size=400,300', f'--user-data-dir={OUT / ("profile-" + PAGE.get(sys.argv[2].split("=")[0], "index")[:-5] if sys.argv[2].split("=")[0] in PAGE else "profile")}', url],
                          stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
try:
    limit = float(sys.argv[3]) if len(sys.argv) > 3 else 110
    if not done.wait(limit):
        print('stopped: time limit', flush=True)
finally:
    chrome.terminate()
    try:
        chrome.wait(15)
    except subprocess.TimeoutExpired:
        chrome.kill()
    server.shutdown()
print(f'{time.time() - started:.0f} s', flush=True)
