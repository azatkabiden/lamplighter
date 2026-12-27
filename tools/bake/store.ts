// Where models are and whether fresh. Source fingerprint is written in the .bin file itself.
import { createHash } from 'node:crypto';
import { existsSync, globSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import { packModel, unpackModel, type Model } from '../../src/view/render/model.ts';

export const ROOT = resolve(import.meta.dirname, '../..');
/** What the build appends to the file: source fingerprint and problems it found. */
export type Baked = Model & { made: { from: string; issues: string[] } };

export const sources = (filter = ''): string[] => globSync('models/**/*.model.ts', { cwd: ROOT }).map((f) => f.replaceAll('\\', '/')).filter((f) => f.includes(filter)).sort();
/** models/hero/head.model.ts → hero/head */
export const nameOf = (file: string): string => file.replace(/^models\//, '').replace(/\.model\.ts$/, '');
export const targetOf = (file: string): string => join(ROOT, 'public/models', nameOf(file) + '.bin');

const text = new Map<string, string>();
/** Fingerprint of the file with everything it imports and the last bake step. */
export function fingerprint(file: string): string {
  const seen = new Set<string>(), hash = createHash('sha256');
  const visit = (f: string): void => {
    if (seen.has(f)) return;
    seen.add(f);
    let t = text.get(f);
    if (t === undefined) text.set(f, (t = readFileSync(f, 'utf8')));
    for (const [, from] of t.matchAll(/^\s*(?:import|export)\s[^;]*?from\s*'(\.[^']+)'/gm)) visit(resolve(dirname(f), from));
  };
  visit(resolve(ROOT, file));
  visit(join(import.meta.dirname, 'thin.ts'));
  for (const f of [...seen].sort()) hash.update(relative(ROOT, f)).update('\0').update(text.get(f)!).update('\0');
  return hash.digest('hex').slice(0, 16);
}
export function readBaked(path: string): Baked | null {
  if (!existsSync(path)) return null;
  const b = gunzipSync(readFileSync(path));
  return unpackModel(new Uint8Array(b).buffer) as Baked;
}
export const encode = (m: Baked): Buffer => { const z = gzipSync(packModel(m), { level: 9 }); z[9] = 255; return z; }; // byte 9 is the OS that compressed
export function save(path: string, m: Baked): number {
  const data = encode(m), tmp = `${path}.${process.pid}.tmp`;
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(tmp, data);
  renameSync(tmp, path); // others may be baking alongside: file is replaced whole
  return data.length;
}
