// Лист снимков. node tools/bake/shot.ts out=shots/T03/имя.jpg who=hero act=hammer.0 t=0,0.1,0.2 cam=front,left warm=0,1 size=480x420 cols=4
// Списки через запятую перемножаются. t=all:8 это восемь кадров на всё движение. ref=файл,файл кладёт рядом готовые картинки.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { open, ROOT, serve } from '../browser.ts';
import type { Viewer } from './viewer.ts';

const p = new Map(process.argv.slice(2).map((a) => (a.includes('=') ? [a.slice(0, a.indexOf('=')), a.slice(a.indexOf('=') + 1)] : [a, '1']) as [string, string])), list = (k: string, d: string): string[] => (p.get(k) ?? d).split(',');
const [w, h] = (p.get('size') ?? '640x480').split('x').map(Number), cells: Record<string, string | number>[] = [];
for (const who of list('who', 'hero')) for (const act of list('act', 'idle')) for (const cam of list('cam', 'game')) for (const warm of list('warm', '0')) for (const turn of list('turn', '0')) for (const zoom of list('zoom', '1')) for (const t of list('t', '0.5')) cells.push({ who, act, cam, warm: +warm, turn: +turn, zoom: +zoom, t: t.startsWith('all') ? t : +t });
const refs = p.has('ref') ? list('ref', '').map((f) => `data:image/${f.endsWith('png') ? 'png' : 'jpeg'};base64,${readFileSync(resolve(ROOT, f)).toString('base64')}`) : [];
const server = await serve(), { browser, page, problems } = await open(w, h);
try {
  await page.goto(`${server.url}/dev/models.html?still&w=${w}&h=${h}${p.has('bare') ? '&bare' : ''}&q=${p.get('q') ?? 'high'}`);
  // ошибка на странице видна сразу, а не после долгого ожидания
  for (let i = 0; !(await page.evaluate(() => !!(window as unknown as { __viewer?: Viewer }).__viewer)); i++) { if (problems.length || i > 200) throw new Error('страница не открылась: ' + problems.join('; ')); await page.waitForTimeout(200); }
  const png = await page.evaluate(async ({ cells, refs, w, h, cols, type }) => {
    const v = (window as unknown as { __viewer: Viewer }).__viewer, src = document.querySelector('canvas')!, out = document.createElement('canvas'), g = out.getContext('2d')!;
    const all: typeof cells = [];
    for (const c of cells) {
      if (typeof c.t === 'number') { all.push(c); continue; }
      if (c.who !== v.shot.who) await v.use(String(c.who));
      const n = Number(String(c.t).slice(4)) || 8, end = v.total(String(c.act));
      for (let i = 0; i < n; i++) all.push({ ...c, t: (end * (i + 0.5)) / n });
    }
    const total = all.length + refs.length, C = Math.min(cols, total);
    out.width = C * w; out.height = Math.ceil(total / C) * h;
    g.font = '15px sans-serif';
    let i = 0;
    for (const r of refs) { const im = new Image(); im.src = r; await im.decode(); const k = Math.max(w / im.width, h / im.height), sw = w / k, sh = h / k; g.drawImage(im, (im.width - sw) / 2, (im.height - sh) / 2, sw, sh, (i % C) * w, Math.floor(i / C) * h, w, h); i++; }
    let who = '';
    for (const c of all) {
      if (c.who !== who) await v.use((who = String(c.who)));
      v.frame(c);
      const x = (i % C) * w, y = Math.floor(i / C) * h;
      g.drawImage(src, x, y, w, h);
      g.fillStyle = '#000a'; g.fillRect(x, y, 210, 22); g.fillStyle = '#fff'; g.fillText(`${c.act} ${Number(c.t).toFixed(2)} ${c.cam}`, x + 6, y + 16);
      i++;
    }
    return out.toDataURL(type, 0.88);
  }, { cells, refs, w, h, cols: +(p.get('cols') ?? 4), type: (p.get('out') ?? '').endsWith('png') ? 'image/png' : 'image/jpeg' });
  const file = resolve(ROOT, p.get('out') ?? '.cache/bake/shot.jpg');
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, Buffer.from(png.split(',')[1], 'base64'));
  console.log(file);
} finally {
  if (problems.length) { console.log(problems.slice(0, 6).join('\n').slice(0, 4000)); process.exitCode = 1; }
  await browser.close();
  await server.close();
}
