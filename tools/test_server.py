"""Serves the project on port 8095 for testing.

Nothing is cached and the service worker is left out, so pages always show the latest files.
The separate port keeps test records away from the ones saved on the app's own address.
"""
import functools
import http.server
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


class Handler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path.endswith('/sw.js'):  # the checks read it as sw.js?text
            self.send_error(404); return
        super().do_GET()
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store'); super().end_headers()
    def log_message(self, *a): pass

http.server.ThreadingHTTPServer(('127.0.0.1', 8095), functools.partial(Handler, directory=ROOT)).serve_forever()
