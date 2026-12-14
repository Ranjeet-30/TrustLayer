"""Serve reviewed application files on loopback only."""
import sys
import webbrowser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from integrity import WEB, verify

class WebFiles(SimpleHTTPRequestHandler):
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map,
                      ".mjs": "text/javascript", ".wasm": "application/wasm"}

    def send_head(self):
        if self.headers.get("Host") not in self.server.hosts:
            return self.send_error(403)
        path = Path(self.translate_path(self.path)).resolve()
        if path == WEB:
            path = WEB / "index.html"
            self.path = "/index.html"
        if not path.is_relative_to(WEB) or path.relative_to(WEB).as_posix() not in self.server.assets:
            return self.send_error(404)
        return super().send_head()

    def list_directory(self, path):
        return self.send_error(403)

    def end_headers(self):
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Content-Security-Policy",
            "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; "
            "style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; "
            "worker-src 'self' blob:; media-src 'self' blob:; connect-src 'self' https: blob:; "
            "object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'")
        super().end_headers()

def create_server(port=8000):
    assets = verify()
    server = ThreadingHTTPServer(("127.0.0.1", port), partial(WebFiles, directory=str(WEB)))
    server.assets = assets
    server.hosts = {f"{host}:{server.server_port}" for host in ("localhost", "127.0.0.1")}
    return server

if __name__ == "__main__":
    with create_server() as server:
        url = "http://127.0.0.1:8000/"
        print(f"TrustLayer | {len(server.assets)} assets verified | {url} | Ctrl+C to stop", flush=True)
        if "--no-browser" not in sys.argv:
            webbrowser.open(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
