// Движения из всех файлов src/view/hero: каждый файл с addMoves подключается сам, чтобы удары «в своём файле рядом» видели подгонка, отчёт хвата и страница просмотра.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from './store.ts';

const DIR = join(ROOT, 'src/view/hero');
/** Имена файлов с движениями, без самих moves.ts и holds.ts. */
export const moveFiles = (dir = DIR): string[] => readdirSync(dir).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts') && !['moves.ts', 'holds.ts'].includes(f) && /\baddMoves\(/.test(readFileSync(join(dir, f), 'utf8'))).sort();
export async function loadMoves(): Promise<void> { for (const f of moveFiles()) await import(pathToFileURL(join(DIR, f)).href); }
