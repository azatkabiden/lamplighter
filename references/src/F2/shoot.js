// Сервер + один headless Chrome. bun shoot.js [--final] запрос запрос …   запрос: "out=имя&shot=0" или "out=имя&m=hero_fight&cam=…"
import { mkdirSync, writeFileSync, existsSync } from 'fs';
import { join, dirname } from 'path';
const D = dirname(new URL(import.meta.url).pathname), ROOT = join(D, '../../..'), C = join(ROOT, '.cache/refs-F2'), OUT = join(C, 'out'); mkdirSync(OUT, { recursive: true });
const b = await Bun.build({ entrypoints: [join(D, '../F2.js')], minify: false }); if (!b.success) { console.log(b.logs.map(String).join('\n')); process.exit(1); } const js = await b.outputs[0].text();
const q = process.argv.slice(2), url = (s) => 'http://localhost:' + srv.port + '/?' + s; let done; const fin = new Promise((r) => (done = r)); let last = Date.now();
const srv = Bun.serve({ port: 0, maxRequestBodySize: 2e8, async fetch(r) {
  const u = new URL(r.url); last = Date.now();
  if (u.pathname === '/') return new Response('<!doctype html><meta charset=utf-8><style>*{margin:0}body{background:#000;overflow:hidden}canvas{display:block}</style><body><script type=module src="/s.js"></script>', { headers: { 'content-type': 'text/html' } });
  if (u.pathname === '/s.js') return new Response(js, { headers: { 'content-type': 'text/javascript' } });
  if (u.pathname.startsWith('/m/')) { const f = join(C, u.pathname); return existsSync(f) ? new Response(Bun.file(f)) : new Response('', { status: 404 }); }
  if (u.pathname === '/log') { console.log(await r.text()); return new Response(''); }
  if (u.pathname === '/save') { writeFileSync(join(OUT, u.searchParams.get('n') + '.png'), Buffer.from(await r.arrayBuffer())); return new Response(''); }
  if (u.pathname === '/next') { const n = q.shift(); if (!n) setTimeout(done, 100); return new Response(n ? url(n) : ''); } return new Response('', { status: 404 });
} });
const p = Bun.spawn(['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '--headless=new', '--user-data-dir=' + join(C, 'chrome'), '--use-angle=metal', '--hide-scrollbars', '--no-first-run', '--disable-extensions', '--force-device-scale-factor=1', '--window-size=1280,800', '--remote-debugging-port=0', url(q.shift())], { stdout: 'ignore', stderr: 'ignore' });
const w = setInterval(() => { if (Date.now() - last > 150000) { console.log('таймаут'); process.exitCode = 1; done(); } }, 2000); await fin; clearInterval(w); p.kill(); await p.exited; srv.stop(true); process.exit(process.exitCode || 0);
