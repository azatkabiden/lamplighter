import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { hashText } from '../../src/core/rng.ts';

/** What the course of the game depends on. Picture and sound don't change it. */
const PARTS = ['src/core', 'src/data', 'src/sim', 'src/app/save'];
/** Game source fingerprint: a record made on other code may go differently. */
export function codeMark(root = resolve(import.meta.dirname, '../..')): string {
  const files = PARTS.flatMap((dir) => readdirSync(join(root, dir), { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts')).map((f) => join(dir, f))).sort();
  return hashText(files.map((f) => `${f}\n${readFileSync(join(root, f), 'utf8')}`).join('\n')).toString(36);
}
