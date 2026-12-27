import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { after, test } from 'node:test';
import { pool } from './pool.ts';

const base = join(import.meta.dirname, '../.cache/check-test');
mkdirSync(base, { recursive: true });
const root = mkdtempSync(join(base, 'pool-'));
after(() => rmSync(root, { recursive: true, force: true }));
const put = (file: string, text: string): string => { writeFileSync(join(root, file), text); return file; };
const dead = (pid: number): boolean => { try { process.kill(pid, 0); return false; } catch { return true; } };

test('a hung file is killed with its children after the second try, the rest get through', async () => {
  const kid = join(root, 'kids');
  const hang = put('hang.test.ts', `import { spawn } from 'node:child_process';\nimport { appendFileSync } from 'node:fs';\nimport { test } from 'node:test';\nconst p = spawn('sleep', ['60']);\nappendFileSync(${JSON.stringify(kid)}, p.pid + '\\n');\ntest('ok', () => {});`);
  const good = put('good.test.ts', "import { test } from 'node:test';\ntest('ok', () => {});"), bad = put('bad.test.ts', "import { test } from 'node:test';\ntest('fails', () => { throw new Error('on purpose'); });");
  const said: string[] = [], out = await pool(root, [hang, good, bad], { limit: 2, slots: 3, say: (t) => said.push(t) });
  assert.deepEqual(out.map((x) => x.file).sort(), [bad, hang]);
  assert.match(out.find((x) => x.file === bad)!.text, /on purpose/);
  assert.match(out.find((x) => x.file === hang)!.text, /did not finish in \d+ s twice/);
  assert.ok(said.some((t) => t.includes('once more')));
  const kids = readFileSync(kid, 'utf8').trim().split('\n').map(Number);
  await new Promise((ok) => setTimeout(ok, 300));
  assert.ok(kids.length === 2 && kids.every(dead), kids.join());
  assert.ok(existsSync(join(root, '.cache/check/times.json')));
});
