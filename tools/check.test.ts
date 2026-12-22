import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, truncateSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { checkFile, checkSizes, strip } from './check.ts';

const base = join(import.meta.dirname, '../.cache/check-test');
mkdirSync(base, { recursive: true });
const root = mkdtempSync(join(base, 'p-'));
after(() => rmSync(root, { recursive: true, force: true }));
const put = (file: string, text: string): string => { mkdirSync(dirname(join(root, file)), { recursive: true }); writeFileSync(join(root, file), text); return file; };

const BAD: [string, string, string, RegExp][] = [
  ['core тянет data', 'src/core/a.ts', "import { x } from '../data/x.ts';", /core нельзя data/],
  ['data тянет sim', 'src/data/a.ts', "export * from '../sim/x.ts';", /data нельзя sim/],
  ['sim тянет view', 'src/sim/a.ts', "import type { x } from '../view/x.ts';", /sim нельзя view/],
  ['sim тянет three', 'src/sim/a.ts', "import * as T from 'three';", /нельзя пакет three/],
  ['sim тянет node', 'src/sim/a.ts', "import { readFileSync } from 'node:fs';", /нельзя пакет node:fs/],
  ['динамический импорт', 'src/sim/a.ts', "const f = () => import('../ui/x.ts');", /sim нельзя ui/],
  ['импорт в несколько строк', 'src/sim/a.ts', "import {\n  a,\n  b,\n} from '../app/x.ts';", /sim нельзя app/],
  ['view берёт код sim', 'src/view/a.ts', "import { createSim } from '../sim/sim.ts';", /только типы/],
  ['app тянет чужое из tools', 'src/app/a.ts', "import { x } from '../../tools/bot/run.ts';", /app нельзя/],
  ['view тянет ui', 'src/view/a.ts', "import { x } from '../ui/x.ts';", /view нельзя ui/],
  ['audio тянет sim', 'src/audio/a.ts', "import type { x } from '../sim/x.ts';", /audio нельзя sim/],
  ['ui тянет three', 'src/ui/a.ts', "import * as T from 'three';", /нельзя пакет three/],
  ['src тянет tools', 'src/app/a.ts', "import { x } from '../../tools/x.ts';", /app нельзя tools/],
  ['модуль лезет в модуль', 'src/sim/melee/a.ts', "import { x } from '../combat/index.ts';", /только через s/],
  ['новый слой', 'src/other/a.ts', 'export {};', /незнакомый слой/],
  ['без расширения', 'src/sim/a.ts', "import { x } from './b';", /без расширения/],
  ['Math.random', 'src/sim/a.ts', 'const a = Math.random();', /Math\.random/],
  ['Math.sin', 'src/sim/a.ts', 'const a = `${Math.sin(1)}`;', /Math\.sin/],
  ['спрятанный Math', 'src/sim/a.ts', 'const { sin } = Math;', /Math/],
  ['Math в data', 'src/data/a.ts', 'export const a = Math.pow(2, 3);', /Math\.pow/],
  ['степень', 'src/sim/a.ts', 'const a = 2 ** 0.5;', /\*\*/],
  ['Date', 'src/sim/a.ts', 'const a = Date.now();', /Date/],
  ['performance', 'src/sim/a.ts', 'const a = performance.now();', /performance/],
  ['document', 'src/sim/a.ts', "document.title = '';", /document/],
  ['таймер', 'src/core/a.ts', 'setTimeout(() => {}, 1);', /setTimeout/],
  ['await', 'src/sim/a.ts', 'export async function f() {}', /async/],
  ['язык системы', 'src/sim/a.ts', "const a = 'a'.localeCompare('b');", /localeCompare/],
  ['enum', 'src/ui/a.ts', 'export enum A { B }', /Node не запустит/],
  ['namespace', 'tools/a.ts', 'export namespace A { export const b = 1; }', /Node не запустит/],
  ['поле в конструкторе', 'src/view/a.ts', 'export class A { constructor(private b: number) {} }', /Node не запустит/],
  ['длинный файл', 'src/app/a.ts', '\n'.repeat(801), /предел 800/],
  ['.only', 'src/sim/a.test.ts', "test.only('x', () => {});", /only/],
  ['ветка с Date', 'src/sim/a.ts', 'const a = x ? Date : null;', /Date/],
  ['ветка с новой строки', 'src/sim/a.ts', 'const a = x ?\n  Date : null;', /a\.ts:2 .*Date/],
  ['развёртка', 'src/sim/a.ts', 'const a = { ...self };', /self/],
  ['import(', 'src/sim/a.ts', "const a = import('./b.ts');", /import\(/],
  ['import( с переменной', 'src/sim/a.ts', 'const a = import\n(b);', /import\(/],
  ['import( с шаблоном', 'src/view/a.ts', 'const a = import(`../ui/x.ts`);', /обычной строкой/],
  ['import( с переменной вне sim', 'src/audio/a.ts', 'const a = import( b);', /обычной строкой/],
  ['import.meta', 'src/sim/a.ts', 'const a = import.meta.url;', /import\.meta/],
  ['constructor', 'src/sim/a.ts', "const a = f.constructor('return 1');", /constructor/],
  ['constructor в скобках', 'src/sim/a.ts', "const a = f['constructor'];", /constructor/],
  ['constructor из разбора', 'src/sim/a.ts', 'const { constructor: F } = f;', /constructor/],
  ...['Temporal', 'WeakRef', 'location', 'screen', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'Worker'].map((n): [string, string, string, RegExp] => [n, 'src/sim/a.ts', `const a = ${n};`, new RegExp(n)]),
  ['.stack', 'src/sim/a.ts', 'const a = new Error().stack;', /stack/],
  ['let наверху', 'src/sim/a.ts', 'const f = () => { let a = 1; return a; };\nexport let b = 0;', /a\.ts:2 let на верхнем/],
  ['var наверху', 'src/core/a.ts', 'var b = 0;', /var на верхнем/],
  ['импорт теста', 'src/sim/a.ts', "import { x } from './b.test.ts';", /из теста/],
  ['импорт теста в tools', 'tools/a.ts', "import { x } from './b.test.ts';", /из теста/],
  ['деление с новой строки', 'src/sim/a.ts', 'const a = b\n  / Date.now() / 2;', /Date/],
  ['деление после i++', 'src/sim/a.ts', 'const a = i++ / Date.now() / 2;', /Date/],
  ['деление после x!', 'src/sim/a.ts', 'const a = x! / Date.now() / 2;', /Date/],
  ['кавычка в регулярке', 'src/sim/a.ts', "if (a) /'/.test(b);\nconst c = Date.now(); // '", /Date/],
  ['import type, {', 'src/view/a.ts', "import type, { x } from '../sim/x.ts';", /только типы/],
  ['import type from', 'src/view/a.ts', "import type from '../sim/x.ts';", /только типы/],
];
for (const [name, file, text, want] of BAD) test(`нарушение: ${name}`, () => assert.match(checkFile(root, put(file, text)).join('\n'), want));

test('правильный код проходит', () => {
  put('src/sim/ok.ts', `import type { X } from '../core/types.ts';
import { data } from '../data/index.ts';
// Math.sin, Date и document в комментарии можно
/* await ** */
export const a = 'Math.random() Date', r = /Date\\/[/]/, t = { window: 10, ok: Math.floor(1.5) }, q = t.window / 2, w = [1].map((x) => /'Date/);
export interface W { readonly screen: number; location?: string }
export class K { a: number; constructor() { let b = 1; this.a = b; } }
for (let i = 0; i < 1; i++);
export const b = \`Date \${Math.sqrt(t.window)}\`;
export type Y = X;`);
  assert.deepEqual(checkFile(root, 'src/sim/ok.ts'), []);
  assert.deepEqual(checkFile(root, put('src/view/ok.ts', "import type { S } from '../sim/sim.ts';\nimport * as T from 'three';\nexport const a = Math.sin(1);")), []);
});

test('чистка кода не сдвигает строки', () => {
  const code = "a('//'); // x\n/* 1\n2 */ b(`${c('}')} //`);\nd = 4 / 2; e = 1 / 3;";
  const out = strip(code, false);
  assert.equal(out.split('\n').length, 4);
  assert.match(out, /d = 4 \/ 2; e = 1 \/ 3;/);
});

test('размеры: перебор моделей и сборки', () => {
  // Дырявые файлы: размер есть, места на диске нет.
  truncateSync(join(root, put('public/models/weapons/a.bin', '')), 4 * 1024 * 1024);
  truncateSync(join(root, put('dist/a.bin', '')), 41 * 1024 * 1024);
  assert.match(checkSizes(root).join('\n'), /weapons: 4\.0 МБ, предел 3[\s\S]*dist: 41\.0 МБ, предел 40/);
  rmSync(join(root, 'public'), { recursive: true });
  rmSync(join(root, 'dist'), { recursive: true });
});

test('команда: типы, тесты, чужие ошибки тикету не мешают', () => {
  rmSync(join(root, 'src'), { recursive: true, force: true });
  rmSync(join(root, 'tools'), { recursive: true, force: true });
  put('tsconfig.json', JSON.stringify({ extends: '../../../tsconfig.json', include: ['src'] }));
  const run = (...args: string[]) => { const r = spawnSync(process.execPath, [join(import.meta.dirname, 'check.ts'), '--root', root, ...args], { encoding: 'utf8' }); return { code: r.status, text: r.stdout + r.stderr }; };
  put('src/sim/hero/a.ts', 'export const a: number = 1;');
  assert.equal(run().code, 0, run().text);
  put('src/sim/hero/a.ts', "export const a: number = 'x';");
  assert.match(run().text, /✗ типы\n.*TS2322/);
  assert.equal(run('--ticket', 'T10').code, 1);
  assert.equal(run('--ticket', 'T12').code, 0);
  put('src/sim/hero/a.ts', 'export const a = 1;');
  put('src/sim/hero/a.test.ts', "import { test } from 'node:test';\ntest('падает', () => { throw new Error('нарочно'); });");
  const r = run('--ticket', 'T10');
  assert.equal(r.code, 1);
  assert.match(r.text, /✗ тесты[\s\S]*нарочно/);
  assert.notEqual(run('--ticket', 'T999').code, 0);
  assert.equal(run('--ticket', 'T21').code, 0, 'папки shell ещё нет');
  rmSync(join(root, 'src/sim/hero/a.test.ts'));
  const strays = ['b.js', 'b.d.ts', 'b.json', 'out/b.mjs'];
  for (const f of strays) put(`src/sim/hero/${f}`, '');
  put('src/sim/hero/out/c.ts', 'export const a = Date;');
  const text = run('--ticket', 'T10').text;
  for (const f of strays) assert.ok(text.includes(`src/sim/hero/${f}: в src только .ts`), text);
  assert.match(text, /out\/c\.ts:1 в sim нет Date/);
});
