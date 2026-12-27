import type { World } from '../../core/types.ts';

/** Ids of world version 1 were Russian words in Latin letters. */
const NOW: Readonly<Record<string, string>> = {
  shoroh: 'rustle', plevun: 'spitter', schitnik: 'shieldbearer', svechkoduv: 'candlesnuff', kustar: 'bushling', rogach: 'antlerback', sporovik: 'sporeling', utopets: 'drowner', golovastik: 'tadpole',
  gnilushka: 'rotling', oskolok: 'shard', kamenschik: 'stonemason', letuchka: 'flitter', snezhnik: 'snowling', ledorub: 'icepick', vyuga: 'blizzard', ten: 'shade', maneken: 'mannequin', fonarnik: 'lampthief',
  kosolap: 'bruin', matka: 'mother', omutnik: 'lurker', zvonar: 'bellringer', prikazchik: 'overseer', hor: 'choir', konduktor: 'conductor', lavinschik: 'avalancher', dvornik: 'sweeper', bliznetsy: 'twins',
  ugolyok: 'cinder', penka: 'foam', sugrob: 'snowdrift', svechka: 'candle', myata: 'mint', iskra: 'spark', tihon: 'tikhon',
};
/** An id is words with dots, dashes or colons between them: 'cue.hor.beat', 'boss.toad'. */
const renamed = (id: string): string => id === 'oskolok.oskolok' ? 'shard.sliver' : id.split(/([.:/-])/).map((word) => (Object.hasOwn(NOW, word) ? NOW[word] : word)).join('');

/** Version 1 to 2: every id in the world gets its English name, both in values and in keys. */
export function rename(w: World): void {
  const walk = (at: Record<string, unknown>): void => {
    for (const [key, v] of Object.entries(at)) {
      const k = Array.isArray(at) ? key : renamed(key);
      if (k !== key) { delete at[key]; at[k] = v; }
      if (typeof v === 'string') at[k] = renamed(v);
      else if (v && typeof v === 'object') walk(v as Record<string, unknown>);
    }
  };
  walk(w as unknown as Record<string, unknown>);
}
