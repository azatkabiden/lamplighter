import type { Content } from '../../core/api.ts';
import type { World5 } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { sampleOf } from '../../data/worlds/sample/index.ts';
import { content } from '../../sim/content.ts';
import { transport } from '../../sim/examples/transport.ts';

/** While a world has no pieces of its own, test ones stand in. Finished worlds are left alone. */
export function fillWorlds(): void {
  for (const world of Object.keys(data.worlds) as World5[]) {
    if (!Object.values(data.pieces).some((p) => p.world === world)) for (const p of sampleOf(world)) data.pieces[p.id] = p;
  }
}
/** Sketch of transport until real ones exist: they will appear in their folder, and the sketch goes away by itself. */
export function drafts(): Content[] {
  const has = (kind: keyof Content, id: string): boolean => content.some((c) => c[kind] && id in c[kind]);
  return has('platforms', 'raft') || has('platforms', 'lift') ? [] : [transport];
}
