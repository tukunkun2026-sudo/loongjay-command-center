#!/usr/bin/env python3
"""Optional local static server for preview. Binds 127.0.0.1 only. No credentials."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent
HOST = "127.0.0.1"
PORT = 8765


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def log_message(self, fmt, *args):
        pass


if __name__ == "__main__":
    print(f"Open http://{HOST}:{PORT}/从这里打开.html")
    ThreadingHTTPServer((HOST, PORT), Handler).serve_forever()
