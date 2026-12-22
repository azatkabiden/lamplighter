import type { Content, Sim } from '../../core/api.ts';
import type { PerkBehaviour } from '../../core/hooks.ts';
import { blow } from '../../core/make.ts';
import type { Actor } from '../../core/types.ts';
import { N } from './numbers.ts';
import { cue, mine } from './state.ts';
import type { Use } from './state.ts';

/** На самом герое: Перо совы, Зеркальце, Барабан, и на времени: Песочные часы. */

function buff(s: Sim, me: Actor, id: string, time: number): void {
  const name = `artifact.${id}`;
  if (!me.perks.some((p) => p.id === name)) s.addPerk(me, name);
  const perk = me.perks.find((p) => p.id === name)!;
  perk.data.from = s.w.time;
  perk.data.until = s.w.time + time;
}
/** Черта на время: снимает себя сама. */
const timed = (id: string, b: PerkBehaviour): PerkBehaviour => ({
  ...b,
  step(s, me, perk) { if (s.w.time >= perk.data.until) { s.dropPerk(me, perk.id); cue(s, `${id}.end`, me.id, me); } },
});

const back = blow({ tag: 'artifact.mirror', kind: 'thorns', scale: 'raw', base: 1, secondary: true, hitsAir: true });

const feather: Use = (s, me) => {
  buff(s, me, 'owl-feather', N.feather.time);
  // Перекаты не тратятся, но для первого нужен хоть один.
  s.w.hero.dodge.charges = Math.max(1, s.w.hero.dodge.charges);
};
const mirror: Use = (s, me) => buff(s, me, 'mirror', N.mirror.time);
const drum: Use = (s, me) => buff(s, me, 'drum', N.drum.time);
const hourglass: Use = (s) => {
  s.w.mod.artifacts.sand = s.w.time + N.sand.time;
  s.w.env.foeTempo = 1 - N.sand.slow;
  s.w.env.bossTempo = 1 - N.sand.boss;
};
/** До combat: в шаг, когда часы кончились, враги уже идут полным ходом. */
export function stepSand(s: Sim): void {
  const st = s.w.mod.artifacts;
  if (!st.sand || s.w.time < st.sand) return;
  st.sand = 0;
  s.w.env.foeTempo = s.w.env.bossTempo = 1;
  cue(s, 'hourglass.end', 0, s.hero.actor());
}

export const onSelf: Content = {
  artifacts: { 'owl-feather': { use: feather }, mirror: { use: mirror }, drum: { use: drum }, hourglass: { use: hourglass } },
  perks: {
    'artifact.owl-feather': timed('owl-feather', {
      mods(_s, _me, _perk, m) { m.move += N.feather.move; },
      dodgeStart(s) { s.w.hero.dodge.charges++; },
    }),
    'artifact.drum': timed('drum', { mods(_s, _me, _perk, m) { m.attackSpeed += N.drum.speed; } }),
    'artifact.mirror': timed('mirror', {
      shotMeet(s, me, _perk, shot) { if (shot.team !== me.team) s.ranged.reflect(shot, me); },
      // Половина уходит обратно, половину герой получает.
      taking(_s, _me, _perk, hit) { if (hit.blow.kind === 'melee') hit.mul *= 1 - N.mirror.melee; },
      taken(s, me, _perk, hit, source) {
        const amount = ((hit.amount + hit.absorbed) * N.mirror.melee) / (1 - N.mirror.melee);
        if (hit.blow.kind !== 'melee' || amount <= 0 || !source || source.team === me.team) return;
        s.combat.hit(source, back, { ...mine(me), mul: amount });
        s.emit('blocked', { source: source.id, target: me.id, why: 'mirror', x: me.x, z: me.z });
      },
    }),
  },
};
