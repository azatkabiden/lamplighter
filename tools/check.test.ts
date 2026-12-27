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
  ['core imports data', 'src/core/a.ts', "import { x } from '../data/x.ts';", /core may not use data/],
  ['data imports sim', 'src/data/a.ts', "export * from '../sim/x.ts';", /data may not use sim/],
  ['sim imports view', 'src/sim/a.ts', "import type { x } from '../view/x.ts';", /sim may not use view/],
  ['sim imports three', 'src/sim/a.ts', "import * as T from 'three';", /may not use package three/],
  ['sim imports node', 'src/sim/a.ts', "import { readFileSync } from 'node:fs';", /may not use package node:fs/],
  ['dynamic import', 'src/sim/a.ts', "const f = () => import('../ui/x.ts');", /sim may not use ui/],
  ['multiline import', 'src/sim/a.ts', "import {\n  a,\n  b,\n} from '../app/x.ts';", /sim may not use app/],
  ['view takes sim code', 'src/view/a.ts', "import { createSim } from '../sim/sim.ts';", /only types/],
  ['app imports foreign from tools', 'src/app/a.ts', "import { x } from '../../tools/bot/run.ts';", /app may not use/],
  ['view imports ui', 'src/view/a.ts', "import { x } from '../ui/x.ts';", /view may not use ui/],
  ['audio imports sim', 'src/audio/a.ts', "import type { x } from '../sim/x.ts';", /audio may not use sim/],
  ['ui imports three', 'src/ui/a.ts', "import * as T from 'three';", /may not use package three/],
  ['src imports tools', 'src/app/a.ts', "import { x } from '../../tools/x.ts';", /app may not use tools/],
  ['module reaches into module', 'src/sim/melee/a.ts', "import { x } from '../combat/index.ts';", /only through s/],
  ['new layer', 'src/other/a.ts', 'export {};', /unknown layer/],
  ['without extension', 'src/sim/a.ts', "import { x } from './b';", /without an extension/],
  ['Math.random', 'src/sim/a.ts', 'const a = Math.random();', /Math\.random/],
  ['Math.sin', 'src/sim/a.ts', 'const a = `${Math.sin(1)}`;', /Math\.sin/],
  ['hidden Math', 'src/sim/a.ts', 'const { sin } = Math;', /Math/],
  ['Math in data', 'src/data/a.ts', 'export const a = Math.pow(2, 3);', /Math\.pow/],
  ['power', 'src/sim/a.ts', 'const a = 2 ** 0.5;', /\*\*/],
  ['Date', 'src/sim/a.ts', 'const a = Date.now();', /Date/],
  ['performance', 'src/sim/a.ts', 'const a = performance.now();', /performance/],
  ['document', 'src/sim/a.ts', "document.title = '';", /document/],
  ['timer', 'src/core/a.ts', 'setTimeout(() => {}, 1);', /setTimeout/],
  ['await', 'src/sim/a.ts', 'export async function f() {}', /async/],
  ['system locale', 'src/sim/a.ts', "const a = 'a'.localeCompare('b');", /localeCompare/],
  ['enum', 'src/ui/a.ts', 'export enum A { B }', /Node won't run/],
  ['namespace', 'tools/a.ts', 'export namespace A { export const b = 1; }', /Node won't run/],
  ['field in constructor', 'src/view/a.ts', 'export class A { constructor(private b: number) {} }', /Node won't run/],
  ['long file', 'src/app/a.ts', '\n'.repeat(801), /limit 800/],
  ['.only', 'src/sim/a.test.ts', "test.only('x', () => {});", /only/],
  ['ternary with Date', 'src/sim/a.ts', 'const a = x ? Date : null;', /Date/],
  ['ternary on a new line', 'src/sim/a.ts', 'const a = x ?\n  Date : null;', /a\.ts:2 .*Date/],
  ['spread', 'src/sim/a.ts', 'const a = { ...self };', /self/],
  ['import(', 'src/sim/a.ts', "const a = import('./b.ts');", /import\(/],
  ['import( with a variable', 'src/sim/a.ts', 'const a = import\n(b);', /import\(/],
  ['import( with a template', 'src/view/a.ts', 'const a = import(`../ui/x.ts`);', /plain string/],
  ['import( with a variable outside sim', 'src/audio/a.ts', 'const a = import( b);', /plain string/],
  ['import.meta', 'src/sim/a.ts', 'const a = import.meta.url;', /import\.meta/],
  ['constructor', 'src/sim/a.ts', "const a = f.constructor('return 1');", /constructor/],
  ['constructor in brackets', 'src/sim/a.ts', "const a = f['constructor'];", /constructor/],
  ['constructor from destructuring', 'src/sim/a.ts', 'const { constructor: F } = f;', /constructor/],
  ...['Temporal', 'WeakRef', 'location', 'screen', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'Worker'].map((n): [string, string, string, RegExp] => [n, 'src/sim/a.ts', `const a = ${n};`, new RegExp(n)]),
  ['.stack', 'src/sim/a.ts', 'const a = new Error().stack;', /stack/],
  ['top-level let', 'src/sim/a.ts', 'const f = () => { let a = 1; return a; };\nexport let b = 0;', /a\.ts:2 let at the top level/],
  ['top-level var', 'src/core/a.ts', 'var b = 0;', /var at the top level/],
  ['test import', 'src/sim/a.ts', "import { x } from './b.test.ts';", /from a test/],
  ['test import in tools', 'tools/a.ts', "import { x } from './b.test.ts';", /from a test/],
  ['division on a new line', 'src/sim/a.ts', 'const a = b\n  / Date.now() / 2;', /Date/],
  ['division after i++', 'src/sim/a.ts', 'const a = i++ / Date.now() / 2;', /Date/],
  ['division after x!', 'src/sim/a.ts', 'const a = x! / Date.now() / 2;', /Date/],
  ['quote in a regex', 'src/sim/a.ts', "if (a) /'/.test(b);\nconst c = Date.now(); // '", /Date/],
  ['import type, {', 'src/view/a.ts', "import type, { x } from '../sim/x.ts';", /only types/],
  ['import type from', 'src/view/a.ts', "import type from '../sim/x.ts';", /only types/],
];
for (const [name, file, text, want] of BAD) test(`violation: ${name}`, () => assert.match(checkFile(root, put(file, text)).join('\n'), want));

test('correct code passes', () => {
  put('src/sim/ok.ts', `import type { X } from '../core/types.ts';
import { data } from '../data/index.ts';
// Math.sin, Date and document are fine in a comment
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

test('code stripping does not shift lines', () => {
  const code = "a('//'); // x\n/* 1\n2 */ b(`${c('}')} //`);\nd = 4 / 2; e = 1 / 3;";
  const out = strip(code, false);
  assert.equal(out.split('\n').length, 4);
  assert.match(out, /d = 4 \/ 2; e = 1 \/ 3;/);
});

test('sizes: listing models and builds', () => {
  // Sparse files: have size, no disk space.
  truncateSync(join(root, put('public/models/melee/a.bin', '')), 4 * 1024 * 1024);
  truncateSync(join(root, put('dist/a.bin', '')), 61 * 1024 * 1024);
  assert.match(checkSizes(root).join('\n'), /melee: 4\.0 MB, limit 3[\s\S]*dist: 61\.0 MB, limit 60/);
  rmSync(join(root, 'public'), { recursive: true });
  rmSync(join(root, 'dist'), { recursive: true });
});

test("command: types, tests, others' errors do not block the ticket", () => {
  rmSync(join(root, 'src'), { recursive: true, force: true });
  rmSync(join(root, 'tools'), { recursive: true, force: true });
  put('tsconfig.json', JSON.stringify({ extends: '../../../tsconfig.json', include: ['src'] }));
  const run = (...args: string[]) => { const r = spawnSync(process.execPath, [join(import.meta.dirname, 'check.ts'), '--root', root, ...args], { encoding: 'utf8' }); return { code: r.status, text: r.stdout + r.stderr }; };
  put('src/sim/hero/a.ts', 'export const a: number = 1;');
  assert.equal(run().code, 0, run().text);
  put('src/sim/hero/a.ts', "export const a: number = 'x';");
  assert.match(run().text, /✗ types\n.*TS2322/);
  assert.equal(run('--ticket', 'T10').code, 1);
  assert.equal(run('--ticket', 'T12').code, 0);
  put('src/sim/hero/a.ts', 'export const a = 1;');
  put('src/sim/hero/a.test.ts', "import { test } from 'node:test';\ntest('fails', () => { throw new Error('on purpose'); });");
  const r = run('--ticket', 'T10');
  assert.equal(r.code, 1);
  assert.match(r.text, /✗ tests[\s\S]*on purpose/);
  assert.notEqual(run('--ticket', 'T999').code, 0);
  assert.equal(run('--ticket', 'T21').code, 0, 'no shell folder yet');
  rmSync(join(root, 'src/sim/hero/a.test.ts'));
  const strays = ['b.js', 'b.d.ts', 'b.json', 'out/b.mjs'];
  for (const f of strays) put(`src/sim/hero/${f}`, '');
  put('src/sim/hero/out/c.ts', 'export const a = Date;');
  const text = run('--ticket', 'T10').text;
  for (const f of strays) assert.ok(text.includes(`src/sim/hero/${f}: only .ts in src`), text);
  assert.match(text, /out\/c\.ts:1 sim has no Date/);
});
