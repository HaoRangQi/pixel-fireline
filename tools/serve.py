#!/usr/bin/env python3
"""Serve the current FIRELINE build without reusing a cached game page."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import argparse

ROOT = Path(__file__).resolve().parent.parent


class GameHandler(SimpleHTTPRequestHandler):
    def do_GET(self):
        # The game is one rebuilt HTML file; every navigation must read that file.
        del self.headers['If-Modified-Since']
        del self.headers['If-None-Match']
        super().do_GET()

    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, max-age=0')
        super().end_headers()


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--port', type=int, default=8194)
    args = parser.parse_args()
    server = ThreadingHTTPServer(('127.0.0.1', args.port), partial(GameHandler, directory=str(ROOT)))
    print(f'FIRELINE: http://127.0.0.1:{args.port}/', flush=True)
    server.serve_forever()
