// Общее для замеров: сервер Vite со служебными адресами и Chromium без окна (SwiftShader).
import { createServer, type Plugin, type ViteDevServer } from 'vite';
import { chromium, type Browser, type Page } from 'playwright-core';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

export const root = join(import.meta.dirname, '../..');
export const cache = join(root, '.cache/T02');

// Эталон не меняем: кадр и список расстановки достаём подстановкой в его текст на лету.
const refHooks: Plugin = {
  name: 'f2-hooks',
  transform(code, id) {
    if (!id.includes('/references/src/F2/scene.js')) return;
    const swap = (from: string, to: string): void => {
      if (!code.includes(from)) throw new Error('в эталоне нет строки: ' + from);
      code = code.replace(from, () => to);
    };
    const dump = "const DUMP=new URLSearchParams(location.search).has('dump'),REC=[];";
    swap('export async function shot(Q) {', dump + 'export async function shot(Q) {');
    swap('return FR.intersectsSphere(SP);', 'return DUMP||FR.intersectsSphere(SP);');
    swap("const put = async (n, X, base = 'std', on = LIT) => {", "const put = async (n, X, base = 'std', on = LIT) => { if(DUMP){REC.push({kind:'put',n,m:X.elements,base,on});return;}");
    swap("const many = async (n, list, base = 'std', o = {}) => {", "const many = async (n, list, base = 'std', o = {}) => { if(DUMP){REC.push({kind:'many',names:[[n,999]],base,shadow:o.shadow!==false,list:list.map((q)=>[...q.m.elements,...(q.c?q.c.toArray():[1,1,1])])});return;}");
    swap('const lod = async (names, list, base, rad, o) => {', "const lod = async (names, list, base, rad, o) => { if(DUMP){REC.push({kind:'lod',names,base,rad,shadow:o?.shadow!==false,list:list.map((q)=>[...q.m.elements,...(q.c?q.c.toArray():[1,1,1])])});return;}");
    swap('  // ---------- кадр ----------', `
      if(DUMP){const raw=(m)=>({attrs:Object.fromEntries(Object.entries(m.geometry.attributes).map(([k,a])=>[k,Array.from(a.array)])),index:m.geometry.index?Array.from(m.geometry.index.array):null,points:!!m.isPoints});
        const own=[];scene.traverse((o)=>{if(o.isMesh&&o.name!=='небо')own.push(raw(o));});
        await fetch('/dump?n='+Q.get('shot'),{method:'POST',body:JSON.stringify({rec:REC,own,fx:fx.children.map(raw),cam:K,lamp:hl.toArray(),head:hh.toArray(),posts:lampW.map((v)=>v.toArray())})});return;}
      // ---------- кадр ----------`);
    swap('  comp.render();', `
      const sync=()=>{const g=renderer.getContext();g.bindFramebuffer(g.FRAMEBUFFER,null);g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array(4));};
      comp.render();sync();const n=+(Q.get('n')||0);if(n){await fetch('/mark');const t0=performance.now();for(let i=0;i<n;i++){comp.render();sync();}console.info('ВРЕМЯ '+((performance.now()-t0)/n).toFixed(1));await fetch('/mark');}`);
    return code;
  },
};

/** Процессорное время всех дочерних процессов, мс. От соседей по машине зависит слабо, в отличие от времени по часам. */
export function cpuTime(): number {
  const all = readdirSync('/proc').filter((d) => /^\d+$/.test(d)).flatMap((pid) => {
    try { const f = readFileSync(`/proc/${pid}/stat`, 'utf8').replace(/^.*\) /s, '').split(' '); return [{ pid: +pid, parent: +f[1], ms: (+f[11] + +f[12]) * 10 }]; } catch { return []; } // процесс успел закрыться
  });
  const own = new Set([process.pid]);
  for (let grown = true; grown;) { grown = false; for (const p of all) if (own.has(p.parent) && !own.has(p.pid)) { own.add(p.pid); grown = true; } }
  return all.reduce((s, p) => s + (own.has(p.pid) && p.pid !== process.pid ? p.ms : 0), 0);
}
/** Отметки процессорного времени, которые ставит страница эталона. */
export const marks: number[] = [];

// порча=glsl.ts|что|чем: проверка обязана заметить испорченный рендер
const spoil = process.argv.find((a) => a.startsWith('порча='))?.slice(6).split('|');
const spoiler: Plugin = {
  name: 'perf-spoil',
  enforce: 'pre',
  transform(code, id) {
    if (!spoil || !id.includes('/src/view/render/' + spoil[0])) return;
    if (!code.includes(spoil[1])) throw new Error('портить нечего: ' + spoil[1]);
    return code.replace(spoil[1], () => spoil[2]);
  },
};

const service: Plugin & { done?: () => void } = {
  name: 'perf-service',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const u = new URL(req.url ?? '/', 'http://x');
      const body = (done: (b: Buffer) => void): void => {
        const parts: Buffer[] = [];
        req.on('data', (c: Buffer) => parts.push(c)).on('end', () => { done(Buffer.concat(parts)); res.end(''); });
      };
      if (u.pathname === '/ref') {
        res.setHeader('content-type', 'text/html');
        res.end('<!doctype html><meta charset=utf-8><link rel=icon href="data:,"><style>*{margin:0}body{background:#000}canvas{display:block}</style><body><script type=module src="/references/src/F2.js"></script>');
      } else if (u.pathname.startsWith('/m/')) {
        const f = join(cache, u.pathname);
        if (existsSync(f)) res.end(readFileSync(f)); else { res.statusCode = 404; res.end(); }
      } else if (u.pathname === '/log') body((b) => console.log(b.toString()));
      else if (u.pathname === '/dump') body((b) => writeFileSync(join(cache, `dump-${u.searchParams.get('n')}.json`), b));
      else if (u.pathname === '/save') body((b) => { const f = join(root, 'shots/T02', u.searchParams.get('n') + '.png'); mkdirSync(dirname(f), { recursive: true }); writeFileSync(f, b); });
      else if (u.pathname === '/mark') { marks.push(cpuTime()); res.end(''); }
      else if (u.pathname === '/next') body(() => service.done?.());
      else next();
    });
  },
};
export const onNext = (f: () => void): void => { service.done = f; };

/** Без сцены страница пробы ждала бы её молча до предела времени. */
export function needProbe(): void {
  if ([0, 1].every((i) => existsSync(join(cache, `probe-${i}.json`)))) return;
  console.error('Нет сцены пробы .cache/T02/probe-*.json. Соберите её, это около минуты: node tools/perf/prepare.ts');
  process.exit(1);
}

export async function serve(): Promise<{ url: string; server: ViteDevServer }> {
  mkdirSync(cache, { recursive: true });
  const server = await createServer({ root, configFile: false, cacheDir: '.cache/T02/vite', logLevel: 'warn', plugins: [refHooks, spoiler, service], server: { host: '127.0.0.1', port: 0, hmr: false, watch: null } });
  await server.listen();
  const a = server.httpServer!.address();
  return { url: `http://127.0.0.1:${typeof a === 'object' && a ? a.port : 0}`, server };
}

export async function launch(width: number, height: number): Promise<{ browser: Browser; page: Page; problems: string[] }> {
  const dir = join(homedir(), '.cache/ms-playwright');
  const v = (existsSync(dir) ? readdirSync(dir) : []).filter((d) => d.startsWith('chromium_headless_shell-')).sort().at(-1) ?? '';
  const bin = ['chrome-headless-shell-linux64/chrome-headless-shell', 'chrome-linux/headless_shell'].map((p) => join(dir, v, p)).concat('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome').find(existsSync);
  const browser = await chromium.launch({ executablePath: bin, args: [...(process.platform === 'darwin' ? ['--use-angle=metal'] : ['--use-angle=swiftshader', '--enable-unsafe-swiftshader']), '--ignore-gpu-blocklist', '--hide-scrollbars'] });
  const page = await browser.newPage({ viewport: { width, height } });
  page.setDefaultNavigationTimeout(200000); // занятая машина грузит страницу долго
  const problems: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push(`${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => problems.push('исключение: ' + (e.stack ?? e.message)));
  return { browser, page, problems };
}
