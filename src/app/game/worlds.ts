import type { Content } from '../../core/api.ts';
import type { World5 } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { sampleOf } from '../../data/worlds/sample/index.ts';
import { content } from '../../sim/content.ts';
import { snuffer } from '../../sim/examples/snuffer.ts';
import { toad } from '../../sim/examples/toad.ts';
import { transport } from '../../sim/examples/transport.ts';

/** Пока у мира нет своих кусков, вместо них пробные. Готовые миры не трогает. */
export function fillWorlds(): void {
  for (const world of Object.keys(data.worlds) as World5[]) {
    if (!Object.values(data.pieces).some((p) => p.world === world)) for (const p of sampleOf(world)) data.pieces[p.id] = p;
  }
}
/** Наброски боссов и перевозок, пока нет настоящих: появятся в своих папках, и наброски уйдут сами. */
export function drafts(): Content[] {
  const has = (kind: keyof Content, id: string): boolean => content.some((c) => c[kind] && id in c[kind]);
  return [...(has('bosses', 'toad') ? [] : [toad]), ...(has('bosses', 'snuffer') ? [] : [snuffer]), ...(has('platforms', 'raft') || has('platforms', 'lift') ? [] : [transport])];
}
