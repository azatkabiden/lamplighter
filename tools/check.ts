// node tools/check.ts [--ticket T26] [--root папка]
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { dirname, join, posix, relative, resolve } from 'node:path';
import { extra, tickets } from './tickets.ts';

const HOME = resolve(import.meta.dirname, '..');
const SKIP = new Set(['node_modules', '.git', '.cache', 'dist', 'shots', 'out', 'references', 'public']);
const MAX_LINES = 800;
const MB = 1024 * 1024;

function walk(dir: string, each: (file: string, size: number) => void, skip = SKIP): void {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    // Рядом работают другие: файл мог исчезнуть между чтением папки и размера.
    if (e.isDirectory()) { if (!skip.has(e.name)) walk(p, each, e.name === 'src' ? new Set() : skip); } else if (e.isFile()) { const st = statSync(p, { throwIfNoEntry: false }); if (st) each(p, st.size); }
  }
}

/** `/` начинает регулярку, а не деление. Сомнение решаем в пользу деления: тогда код остаётся на виду. */
function opensRegex(out: string): boolean {
  let end = out.length;
  while (end && /\s/.test(out[end - 1])) end--;
  const before = out.slice(Math.max(0, end - 12), end);
  if (/(\+\+|--|[\w$)\]]!)$/.test(before)) return false;
  return /(^|[(,=:[!&|?{;+\-*%<~^]|=>|(^|[^.\w$])(return|typeof|case|in|of|do|else|void|delete|throw))$/.test(before);
}

/** Код без комментариев; strings = false убирает и содержимое строк. Переводы строк остаются на месте. */
export function strip(code: string, strings: boolean): string {
  let out = '', i = 0;
  const blank = (t: string): string => t.replace(/[^\n]/g, ' ');
  const braces: number[] = [];
  const template = (): void => {
    const from = i;
    while (i < code.length && code[i] !== '`' && !(code[i] === '$' && code[i + 1] === '{')) i += code[i] === '\\' ? 2 : 1;
    const text = code.slice(from, i);
    out += strings ? text : blank(text);
    if (code[i] === '$') { out += '${'; i += 2; braces.push(0); } else { out += '`'; i++; }
  };
  while (i < code.length) {
    const c = code[i], two = code.slice(i, i + 2);
    if (two === '//' || two === '/*') {
      const end = two === '//' ? code.indexOf('\n', i) : code.indexOf('*/', i) + 2;
      const to = end < 2 ? code.length : end;
      out += blank(code.slice(i, to));
      i = to;
    } else if (c === "'" || c === '"') {
      let j = i + 1;
      while (j < code.length && code[j] !== c && code[j] !== '\n') j += code[j] === '\\' ? 2 : 1;
      out += strings ? code.slice(i, j + 1) : c + blank(code.slice(i + 1, j)) + c;
      i = j + 1;
    } else if (c === '`') { out += c; i++; template(); } else if (c === '}' && braces.at(-1) === 0) { braces.pop(); out += c; i++; template(); } else if (c === '/' && opensRegex(out)) {
      let j = i + 1, set = false;
      while (j < code.length && code[j] !== '\n' && (set || code[j] !== '/')) { if (code[j] === '[') set = true; else if (code[j] === ']') set = false; j += code[j] === '\\' ? 2 : 1; }
      out += '/' + blank(code.slice(i + 1, j)) + '/';
      i = j + 1;
    } else {
      if (braces.length && c === '{') braces[braces.length - 1]++;
      if (braces.length && c === '}') braces[braces.length - 1]--;
      out += c;
      i++;
    }
  }
  return out;
}

// ───────────── Слои

const LAYERS: Record<string, { from: string[]; typesFrom?: string[]; packages: string[] }> = {
  core: { from: ['core'], packages: [] },
  data: { from: ['core', 'data'], packages: [] },
  sim: { from: ['core', 'data', 'sim'], packages: [] },
  view: { from: ['core', 'data', 'view'], typesFrom: ['sim'], packages: ['three'] },
  audio: { from: ['core', 'data', 'audio'], packages: [] },
  ui: { from: ['core', 'data', 'ui'], typesFrom: ['sim'], packages: [] },
  app: { from: ['core', 'data', 'sim', 'view', 'audio', 'ui', 'app'], packages: ['three'] },
};
const layerOf = (file: string): string => /^src\/([^/]+)\//.exec(file)?.[1] ?? '';
const simPart = (file: string): string => /^src\/sim\/([^/]+)\//.exec(file)?.[1] ?? '';

function checkImports(file: string, code: string, bad: (line: number, text: string) => void): void {
  const layer = layerOf(file), rule = LAYERS[layer], isTest = file.endsWith('.test.ts');
  if (file.startsWith('src/') && !rule) { bad(1, `незнакомый слой: ${file}`); return; }
  // Путь из переменной или шаблона обошёл бы границы слоёв.
  if (rule && layer !== 'app' && !isTest) for (const m of code.matchAll(/\bimport\s*\((?!\s*['"])/g)) bad(code.slice(0, m.index).split('\n').length, 'import( только с обычной строкой');
  for (const m of code.matchAll(/\b(import|export)\b(\s+type\b(?!\s*,|\s+from\s*['"]))?[^'";()]*?\bfrom\s*(['"])([^'"\n]+)\3|\bimport\s*\(?\s*(['"])([^'"\n]+)\5/g)) {
    const path = m[4] ?? m[6], typeOnly = !!m[2], line = code.slice(0, m.index).split('\n').length;
    if (!isTest && /\.test\.ts(\?|$)/.test(path)) bad(line, `обычный файл не берёт код из теста: ${path}`);
    if (!rule) continue;
    if (!path.startsWith('.')) {
      const name = path.startsWith('node:') ? 'node:' : path.split('/')[0];
      if (!rule.packages.includes(name) && !isTest) bad(line, `слою ${layer} нельзя пакет ${path}`);
      continue;
    }
    if (!/\.\w+(\?\w+)?$/.test(path)) bad(line, `импорт без расширения: ${path}`);
    const to = posix.join(posix.dirname(file), path), target = layerOf(to) || to;
    // Бот в игре: режим --bot и страница повтора.
    if (layer === 'app' && to === 'tools/bot/index.ts') continue;
    if (!rule.from.includes(target) && !(typeOnly && rule.typesFrom?.includes(target))) {
      bad(line, rule.typesFrom?.includes(target) ? `слой ${layer} берёт из ${target} только типы: ${path}` : `слою ${layer} нельзя ${target}: ${path}`);
    }
    const part = simPart(file);
    if (layer === 'sim' && target === 'sim' && part && part !== 'examples' && !isTest && simPart(to) !== part) bad(line, `модуль sim/${part} говорит с другими только через s: ${path}`);
  }
}

// ───────────── Запреты

const GLOBALS = 'Date|Temporal|performance|window|document|navigator|location|screen|localStorage|sessionStorage|crypto|fetch|XMLHttpRequest|WebSocket|EventSource|Worker|SharedWorker|WeakRef|FinalizationRegistry|setTimeout|setInterval|setImmediate|queueMicrotask|requestAnimationFrame|process|console|globalThis|self|Intl|WebAssembly|eval|Function';
const BANS: [RegExp, string][] = [
  // Можно свойство (x.window) и ключ ({ window: 1 }), но не развёртка (...self) и не ветка (x ? Date : null).
  [new RegExp(`(?<!(?<!\\.\\.)\\.\\s*|[\\w$])(?<!(?:[{,;(]|\\breadonly)\\s*(?=\\w+\\s*\\??:))(?:${GLOBALS})\\b`, 'g'), 'в sim нет'],
  [/\b(async|await|Promise)\b/g, 'в sim нет'],
  [/\bimport\s*(\(|\.\s*meta\b)/g, 'в sim нет'],
  [/\.\s*(constructor|stack)\b|(?<!\.\s*)\bconstructor\b(?!\s*\()/g, 'в sim нет'],
  [/\.\s*(toLocale\w*|localeCompare)\b/g, 'зависит от языка системы:'],
  [/\*\*/g, 'степень считает core/math pow, а не'],
];
function checkBans(file: string, code: string, quoted: string, bad: (line: number, text: string) => void): void {
  const lineAt = (i: number): number => code.slice(0, i).split('\n').length;
  const math = file.startsWith('src/core/') ? /\bMath\b(?!\.(sqrt|abs|min|max|floor|imul)\b)(\.\w+)?/g : /\bMath\b(?!\.(sqrt|abs|min|max|floor)\b)(\.\w+)?/g;
  for (const m of code.matchAll(math)) bad(lineAt(m.index), `только своя математика из core, а не ${m[0]}`);
  for (const [re, why] of BANS) for (const m of code.matchAll(re)) bad(lineAt(m.index), `${why} ${m[0].replace(/\s+/g, '')}`);
  for (const m of quoted.matchAll(/\[\s*(['"`])(constructor|stack)\1\s*\]/g)) bad(lineAt(m.index), `в sim нет ${m[0]}`);
  // Состояние модуля не попадёт в сохранение.
  let depth = 0;
  for (const m of code.matchAll(/[{([]|[})\]]|(?<![.\w$])(?:let|var)\b(?=\s*[\w${[])/g)) {
    if ('{(['.includes(m[0])) depth++; else if ('})]'.includes(m[0])) depth--; else if (!depth) bad(lineAt(m.index), `${m[0]} на верхнем уровне: состояние живёт в s.w`);
  }
}

/** В src только .ts: остальное прошло бы мимо проверок. */
const stray = (file: string): boolean => /^src\/(.*\/)?[^/.][^/]*$/.test(file) && (!file.endsWith('.ts') || file.endsWith('.d.ts'));

export function checkFile(root: string, file: string): string[] {
  const out: string[] = [];
  const bad = (line: number, text: string): void => void out.push(`${file}:${line} ${text}`);
  const source = readFileSync(join(root, file), 'utf8');
  const lines = source.split('\n').length;
  if (lines > MAX_LINES && !file.startsWith('src/data/')) bad(lines, `${lines} строк, предел ${MAX_LINES}`);
  try { stripTypeScriptTypes(source); } catch (e) { bad(1, `Node не запустит (enum, namespace, поля в конструкторе): ${(e as Error).message.trim().split('\n')[0]}`); }
  const code = strip(source, false);
  const quoted = strip(source, true);
  checkImports(file, quoted, bad);
  if (/^src\/(core|data|sim)\//.test(file) && !file.endsWith('.test.ts')) checkBans(file, code, quoted, bad);
  if (file.endsWith('.test.ts') && /\b(test|it|describe)\.only\b/.test(code)) bad(1, 'забыт .only');
  return out;
}

// ───────────── Размеры

const BUDGET: [string, number][] = [['public/models/hero', 5], ['public/models/armor', 5], ['public/models/melee', 3], ['public/models/ranged', 3], ['public/models/mobs', 16], ['public/models/boss', 5], ...['forest', 'swamp', 'mines', 'pass', 'city'].map((w): [string, number] => [`public/models/${w}`, 6]), ['public/models', 55], ['dist', 60], ['.', 20480]];
/** Вся папка меряется только в полном прогоне: временное соседей тикету не мешает. */
export function checkSizes(root: string, whole = true): string[] {
  const out: string[] = [];
  for (const [dir, limit] of BUDGET) {
    if (!existsSync(join(root, dir)) || (dir === '.' && !whole)) continue;
    let sum = 0;
    walk(join(root, dir), (_f, size) => { sum += size; }, new Set());
    if (sum > limit * MB) out.push(`${dir}: ${(sum / MB).toFixed(1)} МБ, предел ${limit}`);
  }
  return out;
}

// ───────────── Запуск

function run(cmd: string, args: string[], cwd: string): Promise<{ code: number; text: string }> {
  return new Promise((done) => {
    // Иначе node --test внутри теста решит, что он вложенный, и промолчит.
    const { NODE_TEST_CONTEXT: _, ...env } = process.env;
    const p = spawn(cmd, args, { cwd, env });
    let text = '';
    p.stdout.on('data', (d: Buffer) => { text += d; });
    p.stderr.on('data', (d: Buffer) => { text += d; });
    p.on('error', (e) => done({ code: 1, text: String(e) }));
    p.on('close', (code) => done({ code: code ?? 1, text }));
  });
}

export async function check(root: string, ticket = ''): Promise<Record<string, string[]>> {
  if (ticket && !tickets[ticket]) throw new Error(`Нет тикета ${ticket} в tools/tickets.ts`);
  const own = ticket ? tickets[ticket] : [''];
  const mine = (f: string): boolean => own.some((d) => d === '' || f === d || f.startsWith(`${d}/`));
  const files: string[] = [], strays: string[] = [];
  walk(root, (f) => { const r = relative(root, f).replaceAll('\\', '/'); if (!mine(r)) return; if (stray(r)) strays.push(`${r}: в src только .ts`); else if (r.endsWith('.ts') && !r.endsWith('.d.ts')) files.push(r); });
  files.sort();
  const result: Record<string, string[]> = { код: [...strays.sort(), ...files.flatMap((f) => checkFile(root, f))], размеры: checkSizes(root, !ticket), типы: [], тесты: [] };

  const info = join(root, `.cache/check/${ticket || 'all'}.tsbuildinfo`);
  mkdirSync(dirname(info), { recursive: true });
  const types = run(process.execPath, [join(HOME, 'node_modules/typescript/lib/tsc.js'), '-p', root, '--pretty', 'false', '--tsBuildInfoFile', info], root).then((r) => {
    const errors = r.text.split('\n').filter((l) => /error TS\d+/.test(l));
    // Ошибка без файла (настройки) касается всех.
    result.типы = errors.filter((l) => !/^[^(]+\(\d+,\d+\)/.test(l) || mine(l.split('(')[0]));
    if (r.code && !errors.length) result.типы.push(r.text.trim() || `tsc: код ${r.code}`);
  });
  const tests = files.filter((f) => f.endsWith('.test.ts'));
  const unit = tests.length
    ? run(process.execPath, ['--test', '--test-concurrency=4', '--test-reporter=spec', ...tests], root).then((r) => { if (r.code) result.тесты.push(r.text.slice(r.text.indexOf('failing tests:')).trim()); })
    : Promise.resolve();
  const other = Object.entries(extra).filter(([t]) => (ticket ? t === ticket : true)).flatMap(([, list]) => list).filter(([, f]) => existsSync(join(root, f)))
    .map(([cmd, ...args]) => run(cmd, args, root).then((r) => { if (r.code) result.тесты.push(`${args.join(' ')}:\n${r.text.trim().split('\n').slice(-25).join('\n')}`); }));
  await Promise.all([types, unit, ...other]);
  console.log(`Файлов ${files.length}, с тестами ${tests.length}${ticket && !tests.length ? ' (своих тестов нет)' : ''}`);
  return result;
}

/** Полный прогон занимает всю машину, поэтому он один: следующий ждёт. Замок убитого прогона не держит. */
async function alone(root: string): Promise<void> {
  const file = join(root, '.cache/check/full.lock'), alive = (pid: number): boolean => { try { process.kill(pid, 0); return true; } catch { return false; } };
  mkdirSync(dirname(file), { recursive: true });
  for (let said = false; ; ) {
    try { writeFileSync(file, String(process.pid), { flag: 'wx' }); break; } catch { /* занято */ }
    let pid = 0; try { pid = Number(readFileSync(file, 'utf8')); } catch { continue; }
    if (pid && !alive(pid)) { rmSync(file, { force: true }); continue; }
    if (!said) { said = true; console.log(`Идёт другой полный прогон (${pid}), жду`); }
    await new Promise((ok) => setTimeout(ok, 2000));
  }
  process.on('exit', () => rmSync(file, { force: true }));
}

if (import.meta.main) {
  const arg = (name: string): string => { const i = process.argv.indexOf(name); return i < 0 ? '' : (process.argv[i + 1] ?? ''); };
  if (process.argv.includes('--ticket') && !arg('--ticket')) throw new Error('--ticket без номера');
  if (!arg('--ticket')) await alone(resolve(arg('--root') || HOME));
  const result = await check(resolve(arg('--root') || HOME), arg('--ticket'));
  let failed = false;
  for (const [name, list] of Object.entries(result)) {
    console.log(`${list.length ? '✗' : '✓'} ${name}`);
    for (const line of list) console.log(`  ${line}`);
    failed ||= list.length > 0;
  }
  process.exitCode = failed ? 1 : 0;
}
