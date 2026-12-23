import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { hashText } from '../../src/core/rng.ts';

/** От чего зависит ход игры. Картинка и звук его не меняют. */
const PARTS = ['src/core', 'src/data', 'src/sim', 'src/app/save'];
/** Отпечаток исходников игры: запись, сделанная на другом коде, может пойти иначе. */
export function codeMark(root = resolve(import.meta.dirname, '../..')): string {
  const files = PARTS.flatMap((dir) => readdirSync(join(root, dir), { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts')).map((f) => join(dir, f))).sort();
  return hashText(files.map((f) => `${f}\n${readFileSync(join(root, f), 'utf8')}`).join('\n')).toString(36);
}
