"""One temporary loopback report. The open event stream acts as the page lease."""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import json
import secrets
import time
import webbrowser


def with_rules(template):
    return template.replace('/*CRITERIA*/', Path(__file__).with_name('criteria.js').read_text(encoding='utf8'))


def render(result, reference):
    template = Path(__file__).with_name('report.html').read_text(encoding='utf8')
    payload = json.dumps([result, reference], allow_nan=False).replace('<', r'\u003c')
    return with_rules(template).replace('/*PAYLOAD*/', payload).encode('utf8')


def serve(body, launch=webbrowser.open):
    path = '/' + secrets.token_urlsafe(24)
    deadline = time.monotonic() + 120

    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def do_GET(self):
            nonlocal deadline
            if self.headers.get('Host') != host or self.path not in (path, path + '/live'):
                return self.send_error(404)
            live = self.path.endswith('/live')
            self.send_response(200)
            self.send_header('Cache-Control', 'no-store')
            self.send_header('Referrer-Policy', 'no-referrer')
            self.send_header('X-Frame-Options', 'DENY')
            self.send_header('Content-Type', ('text/event-stream' if live else 'text/html')+'; charset=utf-8')
            self.end_headers()
            if not live:
                deadline = time.monotonic() + 10
                self.wfile.write(body)
                return
            try:
                while not stopped:
                    self.wfile.write(b': alive\n\n')
                    self.wfile.flush()
                    deadline = time.monotonic() + 10
                    time.sleep(1)
            except OSError:
                pass

    stopped = False
    with ThreadingHTTPServer(('127.0.0.1', 0), Handler) as server:
        host = '127.0.0.1:' + str(server.server_port)
        url = 'http://' + host + path
        print('临时报告', url, flush=True)
        server.timeout = .5
        try:
            launch(url)
            while time.monotonic() < deadline:
                server.handle_request()
        finally:
            stopped = True
    print('临时报告已关闭。')
