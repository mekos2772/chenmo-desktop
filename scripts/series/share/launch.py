"""Serve the bundled game on the loopback interface. No external packages."""
import argparse
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import re
import webbrowser


class GameFiles(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map,
                      '.js': 'text/javascript', '.css': 'text/css',
                      '.wav': 'audio/wav', '.mp3': 'audio/mpeg',
                      '.ttf': 'font/ttf', '.svg': 'image/svg+xml'}

    def list_directory(self, path):
        self.send_error(404)

    def send_head(self):
        self.remaining = None
        path = Path(self.translate_path(self.path))
        if self.path == '/favicon.ico':
            self.send_response(204)
            self.end_headers()
            return None
        if path.suffix.lower() not in ('.wav', '.mp3') or not path.is_file():
            return super().send_head()
        size = path.stat().st_size
        part = re.fullmatch(r'bytes=(\d*)-(\d*)', self.headers.get('Range', ''))
        start, stop = 0, size - 1
        if part and any(part.groups()):
            left, right = part.groups()
            if left:
                start = int(left)
                if right:
                    stop = min(int(right), stop)
            else:
                start = max(0, size - int(right))
            if start > stop:
                self.send_response(416)
                self.send_header('Content-Range', f'bytes */{size}')
                self.end_headers()
                return None
            self.send_response(206)
            self.send_header('Content-Range', f'bytes {start}-{stop}/{size}')
        else:
            self.send_response(200)
        self.remaining = stop - start + 1
        self.send_header('Accept-Ranges', 'bytes')
        self.send_header('Content-Type', self.guess_type(str(path)))
        self.send_header('Content-Length', str(self.remaining))
        self.end_headers()
        stream = path.open('rb')
        stream.seek(start)
        return stream

    def copyfile(self, source, outputfile):
        try:
            if self.remaining is None:
                return super().copyfile(source, outputfile)
            while self.remaining:
                chunk = source.read(min(self.remaining, 65536))
                if not chunk:
                    break
                outputfile.write(chunk)
                self.remaining -= len(chunk)
        except (BrokenPipeError, ConnectionResetError):
            pass  # A seek may cancel the preceding response.

    def log_message(self, fmt, *args):
        if args and len(args) > 1 and str(args[1]).startswith(('4', '5')):
            super().log_message(fmt, *args)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        self.send_header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
        super().end_headers()


def main():
    parser = argparse.ArgumentParser(description='windows.old · 陈默的桌面')
    parser.add_argument('--no-open', action='store_true')
    parser.add_argument('--port', type=int, default=5173)
    args = parser.parse_args()
    root = Path(__file__).resolve().parent / 'game'
    if not (root / 'index.html').is_file():
        raise SystemExit('请先解压整个游戏包，再运行启动程序。')
    try:
        server = ThreadingHTTPServer(('127.0.0.1', args.port), partial(GameFiles, directory=str(root)))
    except OSError as exc:
        raise SystemExit(f'无法启动本机端口 {args.port}。若已启动过游戏，可回到原窗口。\n{exc}')
    url = f'http://127.0.0.1:{server.server_port}/'
    with server:
        print(f'windows.old · 陈默的桌面\n{url}\n请保留此窗口。退出游戏后按 Ctrl+C 停止。', flush=True)
        if not args.no_open:
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == '__main__':
    main()
