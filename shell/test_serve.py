#!/usr/bin/env python3
"""Tests of serve.py and play.sh: python3 shell/test_serve.py (about 20 s).
The window test needs a browser: FONAR_CHROME=/path/to/chrome, skipped without it."""
import gzip
import http.client
import json
import os
import random
import re
import resource
import shutil
import signal
import socket
import subprocess
import sys
import tempfile
import threading
import time
import unittest
from concurrent.futures import ThreadPoolExecutor
from unittest import mock

HERE = os.path.dirname(os.path.abspath(__file__))
sys.dont_write_bytecode = True
sys.path.insert(0, HERE)
import serve  # noqa: E402

TMP = os.path.join(os.path.dirname(HERE), '.cache', 'shell-test')
X = {'X-Host': '1'}


class Game:
    """A running serve.py with a saves folder of its own."""

    def __init__(self, saves, dist=None, args=(), **kw):
        self.p = subprocess.Popen([sys.executable, os.path.join(HERE, 'serve.py'), '--dist', dist or saves, *args],
                                  env={**os.environ, 'FONAR_SAVES': saves}, stdout=subprocess.PIPE, text=True, **kw)
        self.url = self.p.stdout.readline().strip()
        self.port = int(re.search(r':(\d+)/', self.url).group(1))

    def ask(self, method, path, body=None, headers=X):
        c = http.client.HTTPConnection('127.0.0.1', self.port, timeout=10)
        try:
            c.request(method, path, body, headers)
            r = c.getresponse()
            return r.status, r.read(), r.headers
        finally:
            c.close()

    def raw(self, data):
        with socket.create_connection(('127.0.0.1', self.port), 10) as s:
            s.sendall(data)
            s.shutdown(socket.SHUT_WR)
            return b''.join(iter(lambda: s.recv(65536), b''))

    def stop(self, sig=signal.SIGTERM):
        self.p.send_signal(sig)
        self.p.wait(10)
        self.p.stdout.close()


def version(n):
    """Content that shows both its number and a cut."""
    return json.dumps({'n': n, 'body': f'light é {n};' * 1500, 'end': n}, ensure_ascii=False).encode()


def number(data):
    v = json.loads(data)
    assert v['n'] == v['end'] and v['body'] == f"light é {v['n']};" * 1500
    return v['n']


class Base(unittest.TestCase):
    def setUp(self):
        os.makedirs(TMP, exist_ok=True)
        self.dir = tempfile.mkdtemp(dir=TMP)
        self.addCleanup(shutil.rmtree, self.dir, True)

    def game(self, *a, **kw):
        g = Game(*a, **kw)
        self.addCleanup(lambda: g.p.poll() is None and g.stop(signal.SIGKILL))
        return g


class Api(Base):
    def setUp(self):
        super().setUp()
        self.saves = os.path.join(self.dir, 'saves')
        self.g = self.game(self.saves, self.dir)

    def test_contract(self):
        ask = self.g.ask
        self.assertEqual(ask('GET', '/api/save/slot1')[0], 404)
        self.assertEqual(ask('GET', '/api/save/slot1/backups')[1], b'[]')
        for n in range(1, 7):
            self.assertEqual(ask('PUT', '/api/save/slot1', version(n))[0], 204)
        self.assertEqual([number(ask('GET', f'/api/save/slot1?backup={b}')[1]) for b in range(4)], [6, 5, 4, 3])
        copies = json.loads(ask('GET', '/api/save/slot1/backups')[1])
        self.assertEqual([c['n'] for c in copies], [1, 2, 3])
        self.assertLess(abs(copies[0]['time'] / 1000 - time.time()), 10)
        self.assertEqual(copies[0]['size'], len(version(5)))
        self.assertEqual(sorted(os.listdir(self.saves)), ['slot1.1.json', 'slot1.2.json', 'slot1.3.json', 'slot1.json'])
        self.assertEqual([ask('DELETE', '/api/save/slot1')[0] for _ in range(2)], [204, 204])
        self.assertEqual(os.listdir(self.saves), [])
        info = json.loads(ask('GET', '/api/info')[1])
        self.assertEqual((info['kind'], info['version'], info['savesDir'], info['recovered'], info['bot']),
                         ('serve', 1, self.saves, False, None))
        self.assertEqual(ask('GET', '/api/info')[2]['Cache-Control'], 'no-store')

    def test_errors(self):
        for key in ('A', 'a.b', '..%2fx', 'a' * 33, '%D1%8F', 'slot1%0a'):
            status, body, _ = self.g.ask('PUT', '/api/save/' + key, b'x')
            self.assertEqual((status, body), (400, b'{"error": "badkey"}'), key)
        self.assertEqual(self.g.ask('PUT', '/api/save/big', b'a' * serve.LIMIT)[0], 204)
        self.assertEqual(self.g.ask('PUT', '/api/save/big', b'a' * (serve.LIMIT + 1))[:2], (413, b'{"error": "toobig"}'))
        self.assertEqual(self.g.ask('GET', '/api/save/big?backup=4')[0], 400)
        self.assertEqual(self.g.ask('GET', '/api/none')[0], 404)

    def test_strangers(self):
        port, ask = self.g.port, self.g.ask
        for host in ('evil.example', f'evil.example:{port}', '127.0.0.1', f'127.0.0.1:{port + 1}'):
            self.assertEqual(ask('GET', '/api/info', headers={'Host': host})[0], 403, host)
            self.assertEqual(ask('GET', '/', headers={'Host': host})[0], 403, host)
        self.assertEqual(ask('GET', '/api/info', headers={'Host': f'localhost:{port}'})[0], 200)
        for method, path in (('PUT', '/api/save/a'), ('DELETE', '/api/save/a'), ('POST', '/api/quit')):
            self.assertEqual(ask(method, path, b'', {})[0], 403)
            for origin in ('http://evil.example', 'null', f'http://127.0.0.1:{port + 1}'):
                self.assertEqual(ask(method, path, b'', {**X, 'Origin': origin})[0], 403)
        self.assertEqual(ask('PUT', '/api/save/a', b'1', {**X, 'Origin': f'http://127.0.0.1:{port}'})[0], 204)

    def test_half_request_is_not_saved(self):
        self.g.ask('PUT', '/api/save/slot1', version(1))
        head = f'PUT /api/save/slot1 HTTP/1.1\r\nHost: 127.0.0.1:{self.g.port}\r\nX-Host: 1\r\n'.encode()
        self.g.raw(head + b'Content-Length: 1000\r\n\r\n{"n":2')
        self.assertIn(b' 500 ', self.g.raw(head + b'Transfer-Encoding: chunked\r\n\r\n3\r\nabc\r\n0\r\n\r\n'))
        self.assertEqual(number(self.g.ask('GET', '/api/save/slot1')[1]), 1)

    def test_no_length_is_not_saved(self):
        self.g.ask('PUT', '/api/save/slot1', version(1))
        answer = self.g.raw(f'PUT /api/save/slot1 HTTP/1.1\r\nHost: 127.0.0.1:{self.g.port}\r\nX-Host: 1\r\n\r\n'.encode())
        self.assertIn(b' 500 ', answer)
        self.assertEqual(number(self.g.ask('GET', '/api/save/slot1')[1]), 1)

    def test_bad_address(self):
        answer = self.g.raw(f'GET http://[ HTTP/1.1\r\nHost: 127.0.0.1:{self.g.port}\r\n\r\n'.encode())
        self.assertIn(b' 404 ', answer)

    def test_parallel(self):
        def work(i):
            key = f'slot{i % 3 + 1}'
            assert self.g.ask('PUT', '/api/save/' + key, version(i))[0] == 204
            for b in range(4):
                status, data, _ = self.g.ask('GET', f'/api/save/{key}?backup={b}')
                assert status == 404 and b or number(data) >= 0
        with ThreadPoolExecutor(24) as pool:
            list(pool.map(work, range(300)))
        self.assertEqual(len(os.listdir(self.saves)), 12)

    @unittest.skipUnless(os.path.exists('/dev/full'), 'no /dev/full on Mac')
    def test_full_disk(self):
        self.g.ask('PUT', '/api/save/slot1', version(1))
        self.g.ask('PUT', '/api/save/slot1', version(2))
        # A real ENOSPC from the kernel: the temporary file points to /dev/full.
        os.symlink('/dev/full', os.path.join(self.saves, 'slot1.tmp'))
        self.assertEqual(self.g.ask('PUT', '/api/save/slot1', version(3))[:2], (507, b'{"error": "nospace"}'))
        self.assertEqual(sorted(os.listdir(self.saves)), ['slot1.1.json', 'slot1.json'])
        self.assertEqual([number(self.g.ask('GET', f'/api/save/slot1?backup={b}')[1]) for b in (0, 1)], [2, 1])
        self.assertEqual(self.g.ask('PUT', '/api/save/slot1', version(3))[0], 204)
        self.assertEqual(number(self.g.ask('GET', '/api/save/slot1')[1]), 3)

    def test_broken_files(self):
        for n in (1, 2):
            self.g.ask('PUT', '/api/save/slot1', version(n))
        with open(os.path.join(self.saves, 'slot1.json'), 'wb') as f:
            f.write(b'\xff\x00' + version(2)[:500])
        # The server gives the bytes as they are, the page decides; the copy is whole.
        self.assertEqual(self.g.ask('GET', '/api/save/slot1')[0], 200)
        self.assertEqual(number(self.g.ask('GET', '/api/save/slot1?backup=1')[1]), 1)
        os.remove(os.path.join(self.saves, 'slot1.json'))
        self.assertEqual(self.g.ask('GET', '/api/save/slot1')[0], 404)
        self.assertEqual(self.g.ask('PUT', '/api/save/slot1', version(3))[0], 204)
        self.assertEqual(number(self.g.ask('GET', '/api/save/slot1?backup=1')[1]), 1)

    def test_files(self):
        with open(os.path.join(self.dir, 'index.html'), 'w') as f:
            f.write('<head></head>é')
        os.mkdir(os.path.join(self.dir, 'models'))
        packed = gzip.compress(b'model' * 1000)
        for name, data in (('models/a.bin', packed), ('models/b.bin', b'plain'), ('é.js', b'1'), ('a.wasm', b'')):
            with open(os.path.join(self.dir, name), 'wb') as f:
                f.write(data)
        os.symlink('/etc/passwd', os.path.join(self.dir, 'link.json'))
        status, body, headers = self.g.ask('GET', '/')
        self.assertEqual((status, body.decode(), headers['Content-Type']), (200, '<head></head>é', 'text/html; charset=utf-8'))
        status, body, headers = self.g.ask('GET', '/models/a.bin')
        self.assertEqual((gzip.decompress(body)[:5], headers['Content-Encoding']), (b'model', 'gzip'))
        self.assertIsNone(self.g.ask('GET', '/models/b.bin')[2]['Content-Encoding'])
        self.assertEqual(self.g.ask('GET', '/%C3%A9.js')[2]['Content-Type'], 'text/javascript; charset=utf-8')
        self.assertEqual(self.g.ask('GET', '/a.wasm')[2]['Content-Type'], 'application/wasm')
        for path in ('/link.json', '/../serve.py', '/%2e%2e/%2e%2e/serve.py', '//etc/passwd', '/models', '/%00', '/none'):
            self.assertEqual(self.g.ask('GET', path)[0], 404, path)
        self.assertEqual(self.g.ask('HEAD', '/')[:2], (200, b''))

    def test_quit(self):
        self.assertEqual(self.g.ask('POST', '/api/quit')[0], 204)
        self.assertEqual(self.g.p.wait(5), 0)


class Inside(Base):
    def test_load_waits_for_save(self):
        """Copy 1 is missing midway through a shift: a read must not take that for a loss."""
        s = serve.Saves(self.dir)
        for n in (1, 2, 3):
            s.save('slot1', version(n))
        middle, go = threading.Event(), threading.Event()

        def link(*a):
            middle.set()
            go.wait(5)
            return os_link(*a)
        os_link = os.link
        with mock.patch.object(os, 'link', link), ThreadPoolExecutor(3) as pool:
            saving = pool.submit(s.save, 'slot1', version(4))
            self.assertTrue(middle.wait(5))
            copy, listed = pool.submit(s.load, 'slot1', 1), pool.submit(s.backups, 'slot1')
            time.sleep(.2)
            go.set()
            saving.result(5)
            self.assertEqual(number(copy.result(5)), 3)
            self.assertEqual([c['n'] for c in listed.result(5)], [1, 2, 3])

    def window(self, code):
        """serve.py --window, with a script of our own for a browser."""
        with open(os.path.join(self.dir, 'index.html'), 'w') as f:
            f.write('yes')
        g = self.game(self.dir, None, ('--window', '--', sys.executable, '-c', code, '{url}', os.path.join(self.dir, 'out')))
        end = time.time() + 10
        while not os.path.exists(os.path.join(self.dir, 'out')):
            self.assertLess(time.time(), end)
            time.sleep(.02)
        return g

    def out(self):
        with open(os.path.join(self.dir, 'out')) as f:
            return f.read()

    def test_browser_closes_before_server(self):
        code = ('import signal,sys,time,urllib.request\n'
                'def bye(*a):\n'
                '  time.sleep(.5)\n'
                '  try: r=str(urllib.request.urlopen(sys.argv[1].split("?")[0]).status)\n'
                '  except OSError as e: r=repr(e)\n'
                '  open(sys.argv[2],"w").write(r)\n'
                '  sys.exit()\n'
                'signal.signal(signal.SIGINT,bye)\n'
                'open(sys.argv[2],"w").write("waiting")\n'
                'while True: time.sleep(.1)\n')
        for sig in (signal.SIGHUP, signal.SIGTERM, signal.SIGINT):
            with self.subTest(sig=sig.name):
                g = self.window(code)
                g.stop(sig)
                self.assertEqual((g.p.returncode, self.out()), (0, '200'))
                os.remove(os.path.join(self.dir, 'out'))

    def test_hung_browser_is_killed(self):
        code = ('import os,signal,sys,time\n'
                'for s in (signal.SIGTERM,signal.SIGINT): signal.signal(s,signal.SIG_IGN)\n'
                'open(sys.argv[2]+".tmp","w").write(str(os.getpid()))\n'
                'os.rename(sys.argv[2]+".tmp",sys.argv[2])\n'
                'time.sleep(60)\n')
        g = self.window(code)
        pid = int(self.out())
        try:
            g.stop()
            with self.assertRaises(ProcessLookupError):
                os.kill(pid, 0)
        finally:
            try:
                os.kill(pid, signal.SIGKILL)
            except ProcessLookupError:
                pass

    def test_absolute_address_needs_token(self):
        g = self.window('import sys,time; open(sys.argv[2],"w"); time.sleep(60)')
        for target in ('/api/info', f'http://127.0.0.1:{g.port}/api/info'):
            self.assertIn(b' 403 ', g.raw(f'GET {target} HTTP/1.1\r\nHost: 127.0.0.1:{g.port}\r\n\r\n'.encode()), target)
        g.stop()


class Crash(Base):
    def test_200_kills(self):
        """kill -9 at a random moment of writing: what was confirmed is never lost, what is visible is always whole."""
        def run(i):
            rnd = random.Random(i)
            saves = os.path.join(self.dir, str(i))
            g = Game(saves)
            done = [0]

            def write():
                try:
                    for n in range(1, 100000):
                        if g.ask('PUT', '/api/save/slot1', version(n))[0] == 204:
                            done[0] = n
                except (OSError, http.client.HTTPException):
                    pass
            t = threading.Thread(target=write)
            t.start()
            while done[0] < 4:
                time.sleep(.001)
            time.sleep(rnd.random() * .05)
            g.stop(signal.SIGKILL)
            t.join()
            left = 'slot1.tmp' in os.listdir(saves)
            # After a cut a new run goes on reading and writing.
            s = serve.Saves(saves)
            now = number(s.load('slot1', 0))
            assert done[0] <= now <= done[0] + 1, (done[0], now)
            old = [number(s.load('slot1', c['n'])) for c in s.backups('slot1')]
            assert len(old) >= 2 and old == sorted(old, reverse=True) and old[0] <= now, (now, old)
            s.save('slot1', version(now + 1))
            assert number(s.load('slot1', 0)) == now + 1 and number(s.load('slot1', 1)) == now
            return left
        with ThreadPoolExecutor(6) as pool:
            torn = sum(pool.map(run, range(200)))
        print(f'\n200 cuts, {torn} of them with a temporary file unfinished or not yet in place', file=sys.stderr)
        self.assertGreater(torn, 20)

    def test_stop_at_every_step(self):
        """A cut right before every change of the folder."""
        code = ('import os,sys,serve\n'
                'left=[int(sys.argv[2])]\n'
                'def cut(f):\n'
                '  def g(*a,**k):\n'
                '    left[0]-=1\n'
                '    if left[0]<0: os._exit(9)\n'
                '    return f(*a,**k)\n'
                '  return g\n'
                's=serve.Saves(sys.argv[1])\n'
                'for n in ("replace","link","fsync"): setattr(os,n,cut(getattr(os,n)))\n'
                's.save("slot1",sys.stdin.buffer.read())\n')
        for before in range(0, 6):
            for step in range(8):
                folder = os.path.join(self.dir, f'{before}-{step}')
                s = serve.Saves(folder)
                for n in range(1, before + 1):
                    s.save('slot1', version(n))
                r = subprocess.run([sys.executable, '-c', code, folder, str(step)], input=version(before + 1),
                                   env={**os.environ, 'PYTHONPATH': HERE, 'PYTHONDONTWRITEBYTECODE': '1'})
                self.assertIn(r.returncode, (0, 9))
                if before:
                    self.assertIn(number(s.load('slot1', 0)), (before, before + 1))
                for _ in range(2):
                    s.save('slot1', version(before + 2))
                self.assertEqual(number(s.load('slot1', 0)), before + 2)
                self.assertGreaterEqual(len(s.backups('slot1')), min(before, 3))

    def test_kernel_cuts_write(self):
        """The kernel cuts a write in the middle (file size limit): the previous content is whole."""
        def limit():
            signal.signal(signal.SIGXFSZ, signal.SIG_IGN)
            resource.setrlimit(resource.RLIMIT_FSIZE, (40000, 40000))
        g = self.game(self.dir, preexec_fn=limit)
        self.assertEqual(g.ask('PUT', '/api/save/slot1', version(1))[0], 204)
        self.assertEqual(g.ask('PUT', '/api/save/slot1', version(1) * 3)[:2], (500, b'{"error": "io"}'))
        self.assertEqual(number(g.ask('GET', '/api/save/slot1')[1]), 1)
        self.assertEqual(os.listdir(self.dir), ['slot1.json'])


PAGE = '''<!doctype html><html><head><meta charset="utf-8"></head><body><script type="module">
const put = (k, t) => fetch('/api/save/' + k, { method: 'PUT', body: t, headers: { 'X-Host': '1' } });
const r = { info: (await (await fetch('/api/info')).json()).kind, query: location.search };
r.bin = await (await fetch('/a.bin')).text();
r.save = (await put('slot1', 'é')).status;
r.load = await (await fetch('/api/save/slot1')).text();
r.sound = new AudioContext().state;
r.gl = !!document.createElement('canvas').getContext('webgl2');
r.loads = Number(sessionStorage.n = Number(sessionStorage.n || 0) + 1);
await put('result' + r.loads, JSON.stringify(r));
addEventListener('pagehide', () => fetch('/api/save/last', { method: 'PUT', body: 'in time', keepalive: true, headers: { 'X-Host': '1' } }));
if (r.loads === 1) location.reload();
if (/quit/.test(document.title)) fetch('/api/quit', { method: 'POST', headers: { 'X-Host': '1' } });
</script></body></html>'''


@unittest.skipUnless(os.environ.get('FONAR_CHROME'), 'no FONAR_CHROME')
class Window(Base):
    def setUp(self):
        super().setUp()
        self.root = os.path.join(self.dir, 'game with a space é')
        self.saves = os.path.join(self.dir, 'saves')
        shutil.copytree(HERE, os.path.join(self.root, 'shell'))
        os.mkdir(os.path.join(self.root, 'dist'))
        self.page(PAGE)
        with open(os.path.join(self.root, 'dist/a.bin'), 'wb') as f:
            f.write(gzip.compress(b'model'))

    def page(self, text):
        with open(os.path.join(self.root, 'dist/index.html'), 'w') as f:
            f.write(text)

    def play(self, **env):
        p = subprocess.Popen(['bash', os.path.join(self.root, 'shell/linux/play.sh')],
                             env={**os.environ, 'FONAR_SAVES': self.saves,
                                  'FONAR_CHROME_FLAGS': '--headless=new --no-sandbox --enable-unsafe-swiftshader', **env},
                             stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, errors='replace')
        self.addCleanup(lambda: (p.poll() is None and p.terminate(), p.communicate(timeout=10)))
        return p

    def wait(self, name):
        end = time.time() + 40
        while time.time() < end:
            try:
                with open(os.path.join(self.saves, name + '.json')) as f:
                    return f.read()
            except FileNotFoundError:
                time.sleep(.05)
        self.fail('the page never reached ' + name)

    def browsers(self):
        # The start of the line matters: serve.py itself has the profile path in its arguments too.
        mine = '^' + re.escape(os.environ['FONAR_CHROME']) + ' .*' + self.dir + '/.*chrome-profile'
        out = subprocess.run(['pgrep', '-f', mine], capture_output=True, text=True).stdout.split()
        return [int(x) for x in out]

    def test_window(self):
        p = self.play()
        r = json.loads(self.wait('result2'))  # second load: reloading the page did not kill the server
        self.assertEqual(r, {'info': 'serve', 'query': '', 'bin': 'model', 'save': 204, 'load': 'é',
                             'sound': 'running', 'gl': True, 'loads': 2})
        time.sleep(serve.LAST_WINDOW + 1.5)
        self.assertIsNone(p.poll())
        second = self.play()
        self.assertEqual(second.wait(10), 1)
        self.assertIn('already open', second.stderr.read())
        # No answer without the token, nor to a stranger with the token in another port's cookie.
        port = int(re.search(r':(\d+)/', p.stdout.readline()).group(1))
        c = http.client.HTTPConnection('127.0.0.1', port)
        c.request('GET', '/api/info', headers=X)
        self.assertEqual(c.getresponse().status, 403)
        c.close()
        os.kill(min(self.browsers()), signal.SIGINT)  # Chrome closes the window as if by its close button
        t = time.time()
        self.assertEqual(p.wait(15), 0)
        print(f'\nthe server exited {time.time() - t:.1f} s after the window', file=sys.stderr)
        self.assertEqual(self.browsers(), [])
        self.assertEqual(self.wait('last.1'), 'in time')  # the first write comes from the reload, the second from closing

    def test_terminal_closed(self):
        """The terminal was closed: the last write of the page makes it."""
        p = self.play()
        self.wait('result2')
        time.sleep(.5)
        p.send_signal(signal.SIGHUP)
        self.assertEqual(p.wait(15), 0)
        self.assertTrue(os.path.exists(os.path.join(self.saves, 'last.1.json')), 'the last write never arrived')

    def test_quit_closes_browser(self):
        self.page(PAGE.replace('</head>', '<title>quit</title></head>').replace('if (r.loads === 1) location.reload();', ''))
        p = self.play()
        self.assertEqual(p.wait(40), 0)
        self.wait('result1')
        self.assertEqual(self.browsers(), [])

    def test_fallback(self):
        chrome = os.environ['FONAR_CHROME']
        browser = f'{chrome} --headless=new --no-sandbox --user-data-dir={self.dir}/other-chrome-profile %s'
        p = self.play(FONAR_CHROME='/bin/false', BROWSER=browser)
        self.wait('result2')
        for pid in self.browsers()[:1]:
            os.kill(pid, signal.SIGTERM)
        self.assertEqual(p.wait(15), 0)


if __name__ == '__main__':
    unittest.main()
