"""Serve the PrSTU CSE SYNC drone show locally using Python's standard library."""

from __future__ import annotations

import functools
import http.server
import socket
import sys
import threading
import webbrowser
from pathlib import Path


ROOT = Path(__file__).resolve().parent
HOST = "127.0.0.1"
DEFAULT_PORT = 8000
PORT_SEARCH_LIMIT = 12


class ShowHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, fmt: str, *args: object) -> None:
        # Keep the terminal useful while retaining a concise request log.
        print(f"[{self.log_date_time_string()}] {self.address_string()} {fmt % args}")


def build_server() -> tuple[http.server.ThreadingHTTPServer, int]:
    handler = functools.partial(ShowHandler, directory=str(ROOT))
    last_error: OSError | None = None
    for port in range(DEFAULT_PORT, DEFAULT_PORT + PORT_SEARCH_LIMIT):
        try:
            server = http.server.ThreadingHTTPServer((HOST, port), handler)
            server.daemon_threads = True
            return server, port
        except OSError as error:
            last_error = error
            if error.errno not in (getattr(socket, "EADDRINUSE", 98), 10048):
                raise
    raise OSError(
        f"Could not bind {HOST} ports {DEFAULT_PORT}–{DEFAULT_PORT + PORT_SEARCH_LIMIT - 1}. "
        "Close another local server or choose a free port."
    ) from last_error


def main() -> int:
    if sys.version_info < (3, 8):
        print("Python 3.8 or newer is required (Python 3.10+ is recommended).", file=sys.stderr)
        return 2

    try:
        server, port = build_server()
    except OSError as error:
        print(f"Local server could not start: {error}", file=sys.stderr)
        return 1

    address = f"http://{HOST}:{port}"
    if port != DEFAULT_PORT:
        print(f"Port {DEFAULT_PORT} is busy; using the next available port, {port}.")
    print(f"PrSTU CSE SYNC drone show: {address}")
    print("Serving from:", ROOT)
    print("Press CTRL+C to stop the local server.")
    threading.Timer(0.8, lambda: webbrowser.open(address, new=2)).start()

    try:
        server.serve_forever(poll_interval=0.25)
    except KeyboardInterrupt:
        print("\nStopping the local show server…")
    finally:
        server.server_close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
