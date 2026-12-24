import { readFileSync } from 'node:fs';
import { saves } from './scene.ts';

/** Положить прогресс из файла туда, где его возьмёт план save=файл. */
export function readSave(file = ''): void { if (file && !saves.has(file)) saves.set(file, readFileSync(file, 'utf8')); }
