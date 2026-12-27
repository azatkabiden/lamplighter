import { readFileSync } from 'node:fs';
import { saves } from './scene.ts';

/** Put progress from a file where the save=file plan takes it. */
export function readSave(file = ''): void { if (file && !saves.has(file)) saves.set(file, readFileSync(file, 'utf8')); }
