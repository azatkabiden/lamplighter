// Что снимать. Имена моделей берутся из того же списка вида, что и у игры: новая модель подхватится сама.
import { createHash } from 'node:crypto';
import { existsSync, globSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { data } from '../../src/data/index.ts';
import { content } from '../../src/view/stage/content.ts';
import type { ViewContent } from '../../src/view/stage/types.ts';

export const ROOT = resolve(import.meta.dirname, '../..');
/** weapon: клинком вверх вправо. pair: два крест-накрест. twin: два рядом. wear: одежда спереди. thing: вещь чуть сверху. creature: враг. portrait: голова и плечи. */
export type Pose = 'weapon' | 'pair' | 'twin' | 'wear' | 'thing' | 'creature' | 'portrait';
export type Part = { model: string; at?: readonly [number, number, number] };
export interface Job { kind: 'item' | 'artifact' | 'foe' | 'person' | 'decor'; id: string; pose: Pose; parts: Part[] }

/** Виды всех папок в один: позже в списке важнее, как в игре. */
export function looks(list: readonly ViewContent[] = content): Required<Pick<ViewContent, 'weapons' | 'armor' | 'drops' | 'mobs' | 'decor'>> {
  const out = { weapons: {}, armor: {}, drops: {}, mobs: {}, decor: {} };
  for (const c of list) for (const k of Object.keys(out) as (keyof typeof out)[]) Object.assign(out[k], c[k]);
  return out;
}
export const fileOf = (model: string): string => join(ROOT, 'public/models', model + '.bin');

/** Всё, что должно получить картинку. Чего нет в моделях, того нет и в списке: на экране остаётся рисунок. */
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
    // У легенды без своей модели на картинке редкая вещь того же семейства.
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

/** Отпечаток картинки: модели, ракурс и сама съёмка. Не изменился, значит переснимать нечего. */
export function printOf(job: Job, camera: string, read: (model: string) => Buffer = (m) => readFileSync(fileOf(m))): string {
  const hash = createHash('sha256').update(camera).update(JSON.stringify([job.pose, job.parts]));
  for (const p of job.parts) hash.update(read(p.model));
  return hash.digest('hex').slice(0, 16);
}
/** Всё, от чего зависит вид любой картинки. */
export const cameraPrint = (): string => readFileSync(join(import.meta.dirname, 'page.ts'), 'utf8');
