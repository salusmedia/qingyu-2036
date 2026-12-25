#!/usr/bin/env python3
"""Minimal production static file server for 《晴屿 2036》."""

from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent

PUBLIC_FILES = {
    "/": ("index.html", "text/html; charset=utf-8", "no-cache"),
    "/index.html": ("index.html", "text/html; charset=utf-8", "no-cache"),
    "/styles.css": ("styles.css", "text/css; charset=utf-8", "public, max-age=300"),
    "/data.js": ("data.js", "application/javascript; charset=utf-8", "public, max-age=300"),
    "/app.js": ("app.js", "application/javascript; charset=utf-8", "public, max-age=300"),
}


class StaticAppHandler(BaseHTTPRequestHandler):
    server_version = "QingyuStatic/1.0"

    def _send_bytes(self, status: int, content_type: str, body: bytes, cache_control: str = "no-store", send_body: bool = True) -> None:
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", cache_control)
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.end_headers()
        if send_body and body:
            self.wfile.write(body)

    def _handle(self, send_body: bool) -> None:
        path = urlsplit(self.path).path

        if path == "/health":
            payload = json.dumps({"status": "ok", "app": "qingyu-2036"}).encode("utf-8")
            self._send_bytes(200, "application/json; charset=utf-8", payload, "no-store", send_body=send_body)
            return

        if path == "/favicon.ico":
            self.send_response(204)
            self.send_header("Cache-Control", "public, max-age=86400")
            self.end_headers()
            return

        entry = PUBLIC_FILES.get(path)
        if not entry:
            self._send_bytes(404, "text/plain; charset=utf-8", b"Not Found\n", "no-store", send_body=send_body)
            return

        filename, content_type, cache_control = entry
        file_path = ROOT / filename
        if not file_path.is_file():
            self._send_bytes(404, "text/plain; charset=utf-8", b"Not Found\n", "no-store", send_body=send_body)
            return

        data = file_path.read_bytes()
        self._send_bytes(200, content_type, data, cache_control, send_body=send_body)

    def do_GET(self) -> None:  # noqa: N802
        self._handle(send_body=True)

    def do_HEAD(self) -> None:  # noqa: N802
        self._handle(send_body=False)

    def log_message(self, format: str, *args) -> None:  # noqa: A002
        print(f"{self.address_string()} - [{self.log_date_time_string()}] {format % args}", flush=True)


def main() -> None:
    port = int(os.environ.get("PORT", "8080"))
    server = ThreadingHTTPServer(("0.0.0.0", port), StaticAppHandler)
    print(f"Serving Qingyu 2036 on http://0.0.0.0:{port}", flush=True)
    server.serve_forever()


if __name__ == "__main__":
    main()
