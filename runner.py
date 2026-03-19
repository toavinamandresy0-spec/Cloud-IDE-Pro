#!/usr/bin/env python3
"""
Cloud IDE Pro v5 — Runner universel
Microservice HTTP léger pour exécuter du code isolément.

Usage : LANG_NAME=python PORT=4001 EXEC=python3 EXT=.py python3 runner.py
"""
import http.server, json, subprocess, tempfile, os, sys, time

LANG    = os.environ.get('LANG_NAME', 'python')
PORT    = int(os.environ.get('PORT', 4001))
EXEC    = os.environ.get('EXEC', 'python3').split()
EXT     = os.environ.get('EXT', '.py')
TIMEOUT = int(os.environ.get('TIMEOUT', 10))

SAFE_ENV = {
    'PATH'   : '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin',
    'HOME'   : '/tmp',
    'LANG'   : 'C.UTF-8',
    'TMPDIR' : '/tmp',
}

class Handler(http.server.BaseHTTPRequestHandler):
    def log_message(self, *a): pass

    def cors(self):
        self.send_header('Access-Control-Allow-Origin',  '*')
        self.send_header('Access-Control-Allow-Methods', 'POST,GET,OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')

    def do_OPTIONS(self):
        self.send_response(204); self.cors(); self.end_headers()

    def send_json(self, status, data):
        body = json.dumps(data, ensure_ascii=False).encode()
        self.send_response(status)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', len(body))
        self.cors()
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if self.path == '/health':
            self.send_json(200, {'ok': True, 'lang': LANG, 'ts': int(time.time())})
        else:
            self.send_json(404, {'error': 'Not found'})

    def do_POST(self):
        if self.path != '/run':
            self.send_json(404, {'error': 'Not found'}); return

        n = int(self.headers.get('Content-Length', 0))
        try:
            body = json.loads(self.rfile.read(n))
        except Exception:
            self.send_json(400, {'error': 'JSON invalide'}); return

        code  = body.get('code', '').strip()
        stdin = body.get('stdin', '')
        if not code:
            self.send_json(400, {'error': 'Code vide'}); return

        t0 = time.time()
        fname = None
        try:
            with tempfile.NamedTemporaryFile(mode='w', suffix=EXT, dir='/tmp', delete=False) as f:
                f.write(code)
                fname = f.name

            try:
                proc = subprocess.run(
                    EXEC + [fname],
                    input=stdin, capture_output=True, text=True,
                    timeout=TIMEOUT, cwd='/tmp', env=SAFE_ENV
                )
                self.send_json(200, {
                    'output'  : proc.stdout.splitlines(),
                    'errors'  : proc.stderr.splitlines() if proc.stderr else [],
                    'exit'    : proc.returncode,
                    'duration': f'{(time.time()-t0)*1000:.0f}ms',
                    'language': LANG,
                })
            except subprocess.TimeoutExpired:
                self.send_json(200, {
                    'output': [], 'errors': [f'⏱ Timeout ({TIMEOUT}s dépassé)'],
                    'exit': -1, 'duration': f'{TIMEOUT}s', 'language': LANG,
                })
            finally:
                # FIX: nettoyage garanti du fichier temporaire dans tous les cas
                if fname and os.path.exists(fname):
                    try:
                        os.unlink(fname)
                    except OSError:
                        pass

        except Exception as e:
            self.send_json(500, {'error': str(e)})

if __name__ == '__main__':
    srv = http.server.HTTPServer(('0.0.0.0', PORT), Handler)
    print(f'✅ Runner {LANG.upper()} démarré sur :{PORT}', flush=True)
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print(f'Runner {LANG} arrêté.')
