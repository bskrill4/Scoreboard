# Local dev server for machines without Ruby: `python server.py [port]` (default 5173).
# Same as server.rb: serves this folder and tells the browser to re-check every
# file on each load, so edits never hide behind the browser cache.
import functools
import http.server
import json
import os
import sys

# The pick and best-bet ledgers' backup (js/ledger.js): GET /ledger reads it, POST
# /ledger replaces it (the page merges before writing). Kept out of git (.gitignore).
LEDGER = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'data', 'ledger.json')
LEDGER_MAX = 4 * 1024 * 1024


class NoCacheHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, '.js': 'text/javascript'}

    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def log_message(self, *args):
        pass

    def do_GET(self):
        if self.path.split('?')[0] != '/ledger':
            return super().do_GET()
        try:
            with open(LEDGER, 'rb') as f:
                body = f.read()
        except FileNotFoundError:
            body = b'{}'
        self.send_response(200)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_POST(self):
        if self.path.split('?')[0] != '/ledger':
            return self.send_error(404)
        n = int(self.headers.get('Content-Length') or 0)
        if n <= 0 or n > LEDGER_MAX:
            return self.send_error(413)
        try:
            data = json.loads(self.rfile.read(n))
            if not isinstance(data, dict):
                raise ValueError
        except ValueError:
            return self.send_error(400)
        os.makedirs(os.path.dirname(LEDGER), exist_ok=True)
        tmp = LEDGER + '.tmp'
        with open(tmp, 'w', encoding='utf-8') as f:
            json.dump(data, f)
        os.replace(tmp, LEDGER)
        self.send_response(204)
        self.end_headers()


port = int(sys.argv[1]) if len(sys.argv) > 1 else 5173
handler = functools.partial(NoCacheHandler, directory=os.path.dirname(os.path.abspath(__file__)))
# Localhost only: binding every interface would serve this folder (and .git) to the whole network.
with http.server.ThreadingHTTPServer(('127.0.0.1', port), handler) as server:
    print(f'Scoreboard on http://localhost:{port}', flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
