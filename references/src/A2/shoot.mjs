// Локальный сервер для съёмки: отдаёт страницу, принимает кадры, закрывает Chrome.
import { mkdirSync } from 'fs';
const [T, query, limit = '240'] = process.argv.slice(2); mkdirSync(T, { recursive: true });
let end; const done = new Promise((r) => (end = r));
const srv = Bun.serve({ port: 0, hostname: '127.0.0.1', maxRequestBodySize: 1 << 28, async fetch(q) {
  const p = new URL(q.url).pathname;
  if (p === '/a.js') return new Response(Bun.file(T + '/A2.js'));
  if (p.startsWith('/shot/')) { await Bun.write(`${T}/${p.slice(6).replace(/\W/g, '')}.png`, await q.arrayBuffer()); return new Response('ok'); }
  if (p === '/log') { console.log(await q.text()); return new Response('ok'); }
  if (p === '/done') { setTimeout(() => end(0), 50); return new Response('ok'); }
  if (p === '/') return new Response('<!doctype html><meta charset=utf-8><link rel=icon href="data:,"><style>*{margin:0}body{background:#000;overflow:hidden}canvas{display:block}</style><body><script src="a.js"></script>', { headers: { 'content-type': 'text/html' } });
  return new Response('', { status: 404 });
} });
const ch = Bun.spawn(['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '--headless=new', `--user-data-dir=${T}/chrome`, '--use-angle=metal', '--no-first-run', '--disable-extensions', '--disable-background-networking', '--disable-gpu-watchdog', '--window-size=1280,800', `http://127.0.0.1:${srv.port}/?${query}`], { stdout: 'ignore', stderr: 'ignore' });
const t = setTimeout(() => { console.log('время вышло'); end(1); }, +limit * 1000);
const code = await done; clearTimeout(t); ch.kill(); await ch.exited; srv.stop(true); process.exit(code);
