// Motions from all files in src/view/hero: every file with addMoves hooks up itself, so hits "in own file nearby" are seen by fitting, grip report and preview page.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ROOT } from './store.ts';

const DIR = join(ROOT, 'src/view/hero');
/** Names of motion files, without moves.ts and holds.ts themselves. */
export const moveFiles = (dir = DIR): string[] => readdirSync(dir).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts') && !['moves.ts', 'holds.ts'].includes(f) && /\baddMoves\(/.test(readFileSync(join(dir, f), 'utf8'))).sort();
export async function loadMoves(): Promise<void> { for (const f of moveFiles()) await import(pathToFileURL(join(DIR, f)).href); }
