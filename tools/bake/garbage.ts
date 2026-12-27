// How much memory a frame allocates: node --expose-gc tools/bake/garbage.ts [hero|mob]. Separate process so others' work doesn't count.
import { getHeapStatistics } from 'node:v8';
import { createHero } from '../../src/view/hero/index.ts';
import { Mob } from '../../src/view/anim/clips.ts';
import { heroTiming } from './timing.ts';
import { MOBS } from './mobs.ts';
import { readBaked, targetOf } from './store.ts';
import { fakeView } from './fake.ts';

const get = (n: string) => readBaked(targetOf(`models/${n}.model.ts`))!;
/** Bytes per frame: heap growth over N frames without GC inside; the lesser of repeats since background compilation only adds. */
function perFrame(frame: (i: number) => void, warm: number, N: number): number {
  for (let i = 0; i < warm; i++) frame(i);
  let best = Infinity;
  for (let k = 0; k < 8; k++) { globalThis.gc!(); const a = getHeapStatistics().used_heap_size; for (let i = 0; i < N; i++) frame(i); const d = getHeapStatistics().used_heap_size - a; if (d < best) best = d; }
  return Math.max(0, best / N);
}
export const ACTS = ['hammer.0', 'hammer.1', 'hammer.2', 'flash', 'dodge', 'hurt', 'potion', 'throw', 'place', 'boost', 'take', 'down', 'shoot'] as const;
function hero(): number {
  const h = createHero(fakeView(), { head: get('hero/head'), body: get('hero/body'), lantern: get('hero/lantern'), hook: get('hero/hook'), weapon: get('melee/hammer'), item: get('hero/flask') });
  const acts = ACTS.map((id) => ({ id, t: 0, ...heroTiming(id) })), input = { x: 0, z: 0, face: 0, vx: 0, vz: 5.2, act: null as (typeof acts)[number] | null };
  let t = 0, k = 0;
  return perFrame(() => {
    t += 1 / 60; const a = acts[k]; if (t > a.total + 0.2) { t = 0; k = (k + 1) % acts.length; }
    a.t = t; input.act = t <= a.total ? a : null; input.z += 5.2 / 60; input.face += 0.01; h.update(input, 1 / 60);
  }, 4000, 400);
}
function mob(): number {
  const m = get('mobs/common/rustle'), show = MOBS['mobs/common/rustle'], mob = new Mob(show.kind(m.bones!)), row = fakeView().addCrowd(m, 'mob', 4), act = { id: 'rustle.bite', t: 0, ...show.times['rustle.bite'] };
  let z = 0, t = 0;
  return perFrame(() => { t += 1 / 60; z += 0.05; if (t > 2) { t = 0; mob.flinch(1, 0, 0); } act.t = t; mob.update(0, z, 0.3, t < act.total ? act : null, 1 / 60); mob.write(row.bones, 0); }, 8000, 2000);
}
const what = process.argv[2];
if (what !== 'mob') console.log('hero', hero().toFixed(0), 'bytes per frame');
if (what !== 'hero') console.log('enemy', mob().toFixed(0), 'bytes per frame');
