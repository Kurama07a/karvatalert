#!/usr/bin/env python3
"""Run the KarvatAlert digital twin on the laptop and the nurse app on a phone, linked live.

    python3 serve.py          # port 8000
    python3 serve.py 8080     # another port

1. Open http://localhost:8000 on the laptop (Chrome or Edge).
2. Put the phone on the same Wi-Fi or hotspot as the laptop.
3. Click "Connect phone" in the twin and scan the QR code, or type the address printed below.
4. Tap Start on the phone.

No internet and no extra packages are needed (Python 3 standard library only). Anyone on the same
Wi-Fi can open the pages, so use it on a hotspot or network you trust; it holds no patient data.
"""
import json
import pathlib
import queue
import socket
import sys
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

ROOT = pathlib.Path(__file__).resolve().parent
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
MAX_BODY = 256 * 1024
TWIN_PAGES = ("KarvatAlert-digital-twin-offline.html", "index.html")   # the offline copy works without internet
ICON = (b'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96"><rect width="96" height="96" rx="20" fill="#1769c9"/>'
        b'<path d="M48 18 74 33v30L48 78 22 63V33z" fill="none" stroke="#fff" stroke-width="7" stroke-linejoin="round"/></svg>')
MANIFEST = json.dumps({
    "name": "KarvatAlert nurse app", "short_name": "KarvatAlert", "start_url": "/phone", "display": "standalone",
    "background_color": "#f3f5f8", "theme_color": "#1769c9", "icons": [{"src": "/icon.svg", "sizes": "any", "type": "image/svg+xml"}],
}).encode()


def lan_ips():
    """This laptop's addresses on the local network, most likely first."""
    ips = []
    try:
        s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
        s.connect(("10.255.255.255", 1))   # sends nothing; just picks the interface with the default route
        ips.append(s.getsockname()[0])
        s.close()
    except OSError:
        pass
    try:
        for info in socket.getaddrinfo(socket.gethostname(), None, socket.AF_INET):
            ip = info[4][0]
            if ip not in ips and not ip.startswith("127."):
                ips.append(ip)
    except OSError:
        pass
    return ips or ["127.0.0.1"]


class Hub:
    """Relays messages between the twin page(s) and the phone page(s)."""

    def __init__(self):
        self.lock = threading.Lock()
        self.clients = {"twin": set(), "phone": set()}
        self.state = None   # latest twin snapshot, sent to a phone as soon as it connects

    def send(self, role, event, data):
        with self.lock:
            targets = list(self.clients[role])
        for q in targets:
            try:
                q.put_nowait((event, data))
            except queue.Full:   # a stalled client: drop rather than pile up
                pass

    def counts(self):
        with self.lock:
            n_phone, n_twin = len(self.clients["phone"]), len(self.clients["twin"])
        self.send("twin", "phones", json.dumps({"n": n_phone}))
        self.send("phone", "twin", json.dumps({"n": n_twin}))
        return n_phone, n_twin

    def join(self, role, q):
        with self.lock:
            self.clients[role].add(q)
        n_phone, n_twin = self.counts()
        print(f"  {role} connected  (phones: {n_phone}, twin pages: {n_twin})", flush=True)

    def leave(self, role, q):
        with self.lock:
            self.clients[role].discard(q)
        n_phone, n_twin = self.counts()
        print(f"  {role} left       (phones: {n_phone}, twin pages: {n_twin})", flush=True)


HUB = Hub()


class Handler(BaseHTTPRequestHandler):
    server_version = "KarvatAlert/1"

    def log_message(self, fmt, *args):   # keep the terminal readable
        pass

    def reply(self, body: bytes, ctype: str, code=200):
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        path = self.path.split("?", 1)[0]
        if path in ("/", "/index.html"):
            for name in TWIN_PAGES:
                if (ROOT / name).exists():
                    return self.reply((ROOT / name).read_bytes(), "text/html; charset=utf-8")
            return self.send_error(404, "Run python3 build.py first")
        if path in ("/phone", "/phone.html"):
            if not (ROOT / "phone.html").exists():
                return self.send_error(404, "Run python3 build.py first")
            return self.reply((ROOT / "phone.html").read_bytes(), "text/html; charset=utf-8")
        if path == "/info":
            ips = lan_ips()
            return self.reply(json.dumps({"phoneUrl": f"http://{ips[0]}:{PORT}/phone", "ips": ips}).encode(), "application/json")
        if path == "/manifest.webmanifest":
            return self.reply(MANIFEST, "application/manifest+json")
        if path == "/icon.svg":
            return self.reply(ICON, "image/svg+xml")
        if path == "/events":
            return self.events("phone" if "role=phone" in self.path else "twin")
        self.send_error(404)

    def do_POST(self):
        path = self.path.split("?", 1)[0]
        n = int(self.headers.get("Content-Length") or 0)
        if n <= 0 or n > MAX_BODY:
            return self.send_error(413 if n else 400)
        try:
            text = json.dumps(json.loads(self.rfile.read(n)), separators=(",", ":"))   # validates; no raw newlines
        except ValueError:
            return self.send_error(400)
        if path == "/state":
            HUB.state = text
            HUB.send("phone", "state", text)
        elif path in ("/push", "/tab"):
            HUB.send("phone", path[1:], text)
        elif path in ("/act", "/braden"):
            HUB.send("twin", path[1:], text)
        else:
            return self.send_error(404)
        self.send_response(204)
        self.send_header("Cache-Control", "no-store")
        self.end_headers()

    def events(self, role):
        """Server-Sent Events stream: one per open page. A ping every 2 s also detects pages that left."""
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream")
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        q = queue.Queue(maxsize=100)
        if role == "phone" and HUB.state:
            q.put(("state", HUB.state))
        HUB.join(role, q)
        try:
            self.wfile.write(b"retry: 1500\n\n")
            self.wfile.flush()
            while True:
                try:
                    event, data = q.get(timeout=2)
                    msg = f"event: {event}\ndata: {data}\n\n"
                except queue.Empty:
                    msg = ": ping\n\n"
                self.wfile.write(msg.encode("utf-8"))
                self.wfile.flush()
        except OSError:   # the page closed or the network dropped
            pass
        finally:
            HUB.leave(role, q)


def main():
    server = ThreadingHTTPServer(("0.0.0.0", PORT), Handler)
    server.daemon_threads = True
    ips = lan_ips()
    print("KarvatAlert is running. Keep this window open.\n")
    print(f"  Twin on this laptop:  http://localhost:{PORT}")
    print(f"  Nurse app on phone:   http://{ips[0]}:{PORT}/phone   (or click 'Connect phone' in the twin for a QR code)")
    for ip in ips[1:]:
        print(f"                  or:   http://{ip}:{PORT}/phone")
    print("\nThe phone must be on the same Wi-Fi or hotspot as this laptop. Press Ctrl+C to stop.\n", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopped.")


if __name__ == "__main__":
    main()
