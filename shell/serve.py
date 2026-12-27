#!/usr/bin/env python3
"""Serves dist/ and keeps saves. Contract: docs/CONTRACTS.md, section "Host".

serve.py [--port N] [--dist FOLDER]         server, the first line of output is the address
serve.py --window [-- command ... {url}]    for the player: opens a window and exits with it
"""
import argparse
import errno
import fcntl
import hmac
import json
import os
import re
import secrets
import select
import shutil
import signal
import subprocess
import sys
import threading
import time
import webbrowser
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, unquote, urlsplit

LIMIT = 8 * 1024 * 1024
KEY = re.compile(r'[a-z0-9-]{1,32}')
COPIES = 3
FIRST_WINDOW = 60   # how long we wait for the first page
LAST_WINDOW = 4     # how long we wait for a return after closing: enough for a page reload
TYPES = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8', '.json': 'application/json', '.png': 'image/png',
    '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.wasm': 'application/wasm',
}
# An open connection is the sign of a living window: it goes away when the browser crashes too.
ALIVE = b"new EventSource('/api/alive');"


def default_saves():
    if os.environ.get('FONAR_SAVES'):
        return os.path.abspath(os.environ['FONAR_SAVES'])
    if sys.platform == 'darwin':
        # Version 1.0 kept saves under the Russian name. Whoever has them goes on playing there. Same rule in Shell.swift.
        home = os.path.expanduser('~/Library/Application Support/')
        old, new = home + 'Фонарщик', home + 'Lamplighter'
        return old if os.path.exists(old) and not os.path.exists(new) else new
    base = os.environ.get('XDG_DATA_HOME', '')
    return os.path.join(base if os.path.isabs(base) else os.path.expanduser('~/.local/share'), 'lamplighter')


class HostError(Exception):
    STATUS = {'badkey': 400, 'forbidden': 403, 'notfound': 404, 'toobig': 413, 'io': 500, 'nospace': 507}

    def __init__(self, code):
        super().__init__(code)
        self.code = code
        self.status = self.STATUS[code]


def sync(fd):
    # On Mac an ordinary fsync does not bring the data to the disk.
    if hasattr(fcntl, 'F_FULLFSYNC'):
        try:
            fcntl.fcntl(fd, fcntl.F_FULLFSYNC)
            return
        except OSError:
            pass
    os.fsync(fd)


def disk_error(e):
    return HostError('nospace' if e.errno in (errno.ENOSPC, errno.EDQUOT) else 'io')


class Saves:
    def __init__(self, folder):
        self.dir = folder
        self.lock = threading.Lock()

    def path(self, key, n=0):
        if not KEY.fullmatch(key):
            raise HostError('badkey')
        return os.path.join(self.dir, f'{key}.{n}.json' if n else f'{key}.json')

    def load(self, key, n):
        try:
            # While copies shift the file is missing for an instant.
            with self.lock, open(self.path(key, n), 'rb') as f:
                return f.read()
        except FileNotFoundError:
            raise HostError('notfound')
        except OSError as e:
            raise disk_error(e)

    def save(self, key, data):
        cur = self.path(key)
        if len(data) > LIMIT:
            raise HostError('toobig')
        tmp = os.path.join(self.dir, key + '.tmp')
        with self.lock:
            try:
                os.makedirs(self.dir, exist_ok=True)
                self.write(tmp, data)
                self.shift(key)
                os.replace(tmp, cur)
                self.sync_dir()
            except OSError as e:
                try:
                    os.unlink(tmp)
                except OSError:
                    pass
                raise disk_error(e)

    def write(self, path, data):
        with open(path, 'wb') as f:
            f.write(data)
            f.flush()
            sync(f.fileno())
        with open(path, 'rb') as f:
            if f.read() != data:
                raise OSError(errno.EIO, 'what was read is not what was written')

    def shift(self, key):
        """The current file becomes copy 1 but stays in place until replaced."""
        cur, first = self.path(key), self.path(key, 1)
        if not os.path.exists(cur):
            return
        # The last write was cut between the shift and the replacement: the copy is already made.
        if os.path.exists(first) and os.path.samefile(cur, first):
            return
        # Shift only up to the first gap, so that old copies survive a cut.
        free = next((n for n in range(1, COPIES) if not os.path.exists(self.path(key, n))), COPIES)
        for n in range(free, 1, -1):
            os.replace(self.path(key, n - 1), self.path(key, n))
        try:
            os.link(cur, first)
        except OSError as e:
            if e.errno in (errno.ENOSPC, errno.EDQUOT):
                raise
            # A disk without hard links.
            part = os.path.join(self.dir, key + '.copy.tmp')
            shutil.copy2(cur, part)
            os.replace(part, first)

    def sync_dir(self):
        fd = os.open(self.dir, os.O_RDONLY)
        try:
            os.fsync(fd)
        except OSError:
            pass  # not every file system can; the file itself is already on the disk
        finally:
            os.close(fd)

    def remove(self, key):
        with self.lock:
            # Copies go before the current file: a cut will not leave a removed game "restorable from a copy".
            for n in range(COPIES, -1, -1):
                try:
                    os.unlink(self.path(key, n))
                except FileNotFoundError:
                    pass
                except OSError as e:
                    raise disk_error(e)

    def backups(self, key):
        out = []
        with self.lock:
            for n in range(1, COPIES + 1):
                try:
                    s = os.stat(self.path(key, n))
                    out.append({'n': n, 'time': s.st_mtime_ns // 1_000_000, 'size': s.st_size})
                except OSError:
                    pass
        return out


class Server(ThreadingHTTPServer):
    daemon_threads = True
    request_queue_size = 128  # 5 by default: under load the kernel drops the extra connections

    def __init__(self, port, dist, saves, window):
        super().__init__(('127.0.0.1', port), Handler)
        self.port = self.server_address[1]
        self.dist = os.path.realpath(dist)
        self.saves = saves
        self.window = window
        self.token = secrets.token_urlsafe(24) if window else ''
        self.cookie = f'fonar{self.port}'  # cookies are shared by all ports of 127.0.0.1
        self.origins = {f'http://{h}:{self.port}' for h in ('127.0.0.1', 'localhost')}
        self.pages = 0
        self.seen = False
        self.closing = False
        self.gone = time.monotonic()
        self.pages_lock = threading.Lock()

    @property
    def url(self):
        base = f'http://127.0.0.1:{self.port}/'
        return base + ('?t=' + self.token if self.window else '')

    def page(self, delta):
        with self.pages_lock:
            self.pages += delta
            self.seen = True
            self.gone = time.monotonic()

    def stop(self):
        threading.Thread(target=self.shutdown, daemon=True).start()

    def service_actions(self):
        if not self.window:
            return
        with self.pages_lock:
            wait = LAST_WINDOW if self.seen else FIRST_WINDOW
            if self.pages == 0 and time.monotonic() - self.gone > wait:
                self.stop()

    def handle_error(self, request, client_address):
        if not isinstance(sys.exc_info()[1], (ConnectionError, TimeoutError)):
            super().handle_error(request, client_address)


class Handler(BaseHTTPRequestHandler):
    protocol_version = 'HTTP/1.1'
    timeout = 60

    def log_message(self, *args):
        pass

    def reply(self, status, body=b'', kind='application/json', extra=()):
        self.send_response(status)
        if status != 204:
            self.send_header('Content-Type', kind)
            self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        for name, value in extra:
            self.send_header(name, value)
        if self.close_connection:
            self.send_header('Connection', 'close')
        self.end_headers()
        if self.command != 'HEAD':
            self.wfile.write(body)

    def handle_any(self):
        # The body is read before any refusal, or its rest would become the "next request".
        try:
            body = self.body()
            try:
                url = urlsplit(self.path)
            except ValueError:
                raise HostError('notfound')
            self.guard(url.path)
            if url.path.startswith('/api/'):
                self.api(url.path[5:], parse_qs(url.query), body)
            elif self.command in ('GET', 'HEAD'):
                self.file(url)
            else:
                raise HostError('notfound')
        except HostError as e:
            self.reply(e.status, json.dumps({'error': e.code}).encode())

    do_GET = do_HEAD = do_PUT = do_POST = do_DELETE = handle_any

    def body(self):
        # A PUT without a length must not pass for an empty text: it would wipe the save.
        if self.headers.get('Transfer-Encoding') or self.command == 'PUT' and 'Content-Length' not in self.headers:
            self.close_connection = True
            raise HostError('io')
        try:
            size = int(self.headers.get('Content-Length') or 0)
        except ValueError:
            size = -1
        if size < 0:
            self.close_connection = True
            raise HostError('io')
        if size > LIMIT:
            self.close_connection = True
            left = min(size, 8 * LIMIT)  # read to the end, so that the page sees an answer and not a cut
            while left > 0:
                got = len(self.rfile.read(min(left, 1 << 16)))
                if not got:
                    break
                left -= got
            raise HostError('toobig')
        data = self.rfile.read(size)
        if len(data) != size:
            raise ConnectionAbortedError  # the page vanished midway: we do not write a half
        return data

    def guard(self, path):
        origins = self.server.origins
        if 'http://' + self.headers.get('Host', '') not in origins:
            raise HostError('forbidden')
        if self.headers.get('Origin') not in (None, *origins):
            raise HostError('forbidden')
        if self.command not in ('GET', 'HEAD') and self.headers.get('X-Host') != '1':
            raise HostError('forbidden')
        if self.server.token and path.startswith('/api/'):
            pairs = (c.strip().partition('=') for c in self.headers.get('Cookie', '').split(';'))
            sent = next((v for k, _, v in pairs if k == self.server.cookie), '')
            if not hmac.compare_digest(sent.encode(), self.server.token.encode()):
                raise HostError('forbidden')

    def api(self, path, query, body):
        server, saves, method = self.server, self.server.saves, self.command
        parts = path.split('/')
        if parts[0] == 'save' and len(parts) == 2:
            key = unquote(parts[1])
            if method == 'GET':
                n = query.get('backup', ['0'])[0]
                if n not in ('0', '1', '2', '3'):
                    raise HostError('badkey')
                return self.reply(200, saves.load(key, int(n)), 'text/plain; charset=utf-8')
            if method == 'PUT':
                saves.save(key, body)
                return self.reply(204)
            if method == 'DELETE':
                saves.remove(key)
                return self.reply(204)
        elif parts[0] == 'save' and len(parts) == 3 and parts[2] == 'backups' and method == 'GET':
            return self.reply(200, json.dumps(saves.backups(unquote(parts[1]))).encode())
        elif path == 'info' and method == 'GET':
            info = {'kind': 'serve', 'version': 1, 'os': 'macos' if sys.platform == 'darwin' else 'linux',
                    'savesDir': saves.dir, 'recovered': False, 'bot': None}
            return self.reply(200, json.dumps(info, ensure_ascii=False).encode())
        elif path == 'quit' and method == 'POST':
            self.close_connection = True
            self.reply(204)
            return server.stop()
        elif path == 'alive.js' and method == 'GET' and server.window:
            return self.reply(200, ALIVE, TYPES['.js'])
        elif path == 'alive' and method == 'GET' and server.window:
            return self.alive()
        raise HostError('notfound')

    def alive(self):
        self.close_connection = True
        self.server.page(1)
        try:
            self.send_response(200)
            self.send_header('Content-Type', 'text/event-stream')
            self.send_header('Cache-Control', 'no-store')
            self.end_headers()
            self.wfile.write(b'retry: 500\n\n')
            # The page sends nothing here: ready to read means the connection is closed.
            while not select.select([self.connection], [], [], 15)[0]:
                self.wfile.write(b':\n\n')
        finally:
            self.server.page(-1)

    def file(self, url):
        server = self.server
        given = parse_qs(url.query).get('t', [''])[0]
        if server.token and url.path == '/' and given:
            if not hmac.compare_digest(given.encode(), server.token.encode()):
                raise HostError('forbidden')
            return self.reply(302, extra=[
                ('Location', '/'),
                ('Set-Cookie', f'{server.cookie}={server.token}; Path=/; HttpOnly; SameSite=Strict')])
        name = unquote(url.path).lstrip('/') or 'index.html'
        if '\0' in name:
            raise HostError('notfound')
        full = os.path.realpath(os.path.join(server.dist, name))
        if not full.startswith(server.dist + os.sep):
            raise HostError('notfound')
        try:
            with open(full, 'rb') as f:
                data = f.read()
        except OSError:
            raise HostError('notfound')
        if server.window and full == os.path.join(server.dist, 'index.html'):
            data = data.replace(b'</head>', b'<script src="/api/alive.js"></script></head>', 1)
        ext = os.path.splitext(full)[1].lower()
        packed = ext == '.bin' and data[:2] == b'\x1f\x8b'
        self.reply(200, data, TYPES.get(ext, 'application/octet-stream'),
                   [('Content-Encoding', 'gzip')] if packed else ())


def open_window(server, command):
    """Opens the window. If the command fails: the default browser."""
    child = None
    if command:
        try:
            child = subprocess.Popen([a.replace('{url}', server.url) for a in command],
                                     stdin=subprocess.DEVNULL, start_new_session=True)
        except OSError as e:
            print('The window did not open:', e, file=sys.stderr)

    def fallback():
        if child and (child.wait() == 0 or server.seen or server.closing):
            return
        if not webbrowser.open(server.url):
            print('Open in a browser:', server.url, file=sys.stderr, flush=True)
    threading.Thread(target=fallback, daemon=True).start()
    return child


def close_window(child):
    if not child or child.poll() is not None:
        return
    # SIGINT and only to the main process: that way Chrome closes its windows and sends pagehide to the page.
    # On SIGTERM it dies silently, and a signal to the whole group kills its network before the last write.
    child.send_signal(signal.SIGINT)
    try:
        child.wait(5)
        rest = signal.SIGTERM
    except subprocess.TimeoutExpired:
        rest = signal.SIGKILL
    try:
        os.killpg(child.pid, rest)
    except OSError:
        pass
    child.wait()


def take(lock):
    """Waits longer than LAST_WINDOW: the previous run may have only just closed its window."""
    for _ in range((LAST_WINDOW + 2) * 5):
        try:
            fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
            return True
        except BlockingIOError:
            time.sleep(.2)
    return False


def main():
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    sys.stderr.reconfigure(encoding='utf-8', errors='replace')
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    p = argparse.ArgumentParser(description='Lamplighter: game files and saves')
    p.add_argument('--port', type=int, default=0)
    p.add_argument('--dist', default=os.path.join(root, 'dist'))
    p.add_argument('--window', action='store_true')
    p.add_argument('command', nargs='*')
    args = p.parse_args()

    if args.window and not os.path.isfile(os.path.join(args.dist, 'index.html')):
        sys.exit(f'No built game: {args.dist}/index.html')
    saves = Saves(default_saves())
    if args.window:
        # Two windows on one folder would overwrite each other's progress.
        try:
            os.makedirs(saves.dir, exist_ok=True)
            guard = open(os.path.join(saves.dir, '.lock'), 'w')
            if not take(guard):
                sys.exit('Lamplighter is already open.')
        except OSError as e:
            print('The saves folder is not available:', e, file=sys.stderr)
    try:
        server = Server(args.port, args.dist, saves, args.window)
    except (OSError, OverflowError) as e:
        sys.exit(f'Port {args.port} is taken or not available: {e}')

    child = None

    def leave():
        # The window first: its last write must find the server alive.
        server.closing = True
        close_window(child)
        server.shutdown()

    for s in (signal.SIGTERM, signal.SIGINT, signal.SIGHUP):
        signal.signal(s, lambda *_: threading.Thread(target=leave, daemon=True).start())
    print(server.url, flush=True)
    if args.window:
        child = open_window(server, args.command)
    server.serve_forever(poll_interval=0.2)
    server.server_close()
    close_window(child)
    saves.lock.acquire()  # a write in progress gets to finish


if __name__ == '__main__':
    main()
