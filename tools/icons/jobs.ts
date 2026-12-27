// What to shoot. Model names come from the same look list as the game's: a new model is picked up by itself.
import { createHash } from 'node:crypto';
import { existsSync, globSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { data } from '../../src/data/index.ts';
import { content } from '../../src/view/stage/content.ts';
import type { ViewContent } from '../../src/view/stage/types.ts';

export const ROOT = resolve(import.meta.dirname, '../..');
/** weapon: blade up right. pair: two crosswise. twin: two side by side. wear: clothing from front. thing: item slightly from above. creature: foe. portrait: head and shoulders. */
export type Pose = 'weapon' | 'pair' | 'twin' | 'wear' | 'thing' | 'creature' | 'portrait';
export type Part = { model: string; at?: readonly [number, number, number] };
export interface Job { kind: 'item' | 'artifact' | 'foe' | 'person' | 'decor'; id: string; pose: Pose; parts: Part[] }

/** Looks of all folders into one: later in list wins, as in game. */
export function looks(list: readonly ViewContent[] = content): Required<Pick<ViewContent, 'weapons' | 'armor' | 'drops' | 'mobs' | 'decor'>> {
  const out = { weapons: {}, armor: {}, drops: {}, mobs: {}, decor: {} };
  for (const c of list) for (const k of Object.keys(out) as (keyof typeof out)[]) Object.assign(out[k], c[k]);
  return out;
}
export const fileOf = (model: string): string => join(ROOT, 'public/models', model + '.bin');

/** Everything that should get a picture. What's not in models isn't in the list: the drawing stays on screen. */
export function jobs(look = looks(), has: (model: string) => boolean = (m) => existsSync(fileOf(m))): Job[] {
  const out: Job[] = [];
  const add = (kind: Job['kind'], id: string, pose: Pose, parts: Part[]): void => {
    if (parts.length && parts.every((p) => has(p.model))) out.push({ kind, id, pose, parts });
  };
  const weapon = (id: string, key: string, family: string): void => {
    const w = look.weapons[key];
    if (!w) return;
    const main = w.model ?? w.offhand!, other = w.model && w.offhand;
    add('item', id, other ? (family === 'gloves' ? 'twin' : 'pair') : family === 'gloves' ? 'thing' : 'weapon', [{ model: main }, ...(other ? [{ model: other }] : [])]);
  };
  const armor = (id: string, key: string): void => { const a = look.armor[key]; if (a) add('item', id, 'wear', [{ model: a.model }, ...(a.head ? [{ model: a.head }] : [])]); };
  for (const family of [...Object.keys(data.melee), ...Object.keys(data.ranged)]) for (const id of [family, `${family}.rare`]) weapon(id, id, family);
  for (const family of Object.keys(data.armor)) for (const id of [family, `${family}.rare`]) armor(id, id);
  for (const l of Object.values(data.legends)) {
    // A legendary without own model shows the rare item of the same family.
    const own = l.slot === 'armor' ? look.armor[l.id] : look.weapons[l.id], model = own?.model ?? (own && 'offhand' in own ? own.offhand : null);
    const key = model && has(model) ? l.id : `${l.family}.rare`;
    if (l.slot === 'armor') armor(l.id, key); else weapon(l.id, key, l.family);
  }
  for (const id of Object.keys(data.artifacts)) { const d = look.drops[`artifact.${id}`]; if (d?.model) add('artifact', id, 'thing', [{ model: [d.model].flat()[0] }]); }
  for (const id of [...Object.keys(data.foes), ...Object.keys(data.guards), ...Object.keys(data.bosses)]) { const m = look.mobs[id]; if (m) add('foe', id, 'creature', [{ model: m.model }]); }
  for (const f of globSync('models/people/*.model.ts', { cwd: ROOT }).sort()) { const id = f.replace(/^.*[/\\]|\.model\.ts$/g, ''); add('person', id, 'portrait', [{ model: `people/${id}` }]); }
  for (const id of Object.keys(data.decor)) {
    const d = look.decor[`decor.${id}`];
    if (d?.model) add('decor', id, 'thing', [{ model: [d.model].flat()[0] }, ...(d.parts ?? []).map((p) => ({ model: [p.model].flat()[0], at: p.at }))]);
  }
  return out;
}

/** Picture fingerprint: models, angle and the shoot itself. Unchanged means nothing to reshoot. */
export function printOf(job: Job, camera: string, read: (model: string) => Buffer = (m) => readFileSync(fileOf(m))): string {
  const hash = createHash('sha256').update(camera).update(JSON.stringify([job.pose, job.parts]));
  for (const p of job.parts) hash.update(read(p.model));
  return hash.digest('hex').slice(0, 16);
}
/** Everything any picture's look depends on. */
export const cameraPrint = (): string => readFileSync(join(import.meta.dirname, 'page.ts'), 'utf8');
