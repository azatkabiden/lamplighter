import type { Content, Sim } from '../../core/api.ts';
import type { PerkBehaviour } from '../../core/hooks.ts';
import { blow, shape } from '../../core/make.ts';
import type { Actor, Mods, Perk } from '../../core/types.ts';
import { data } from '../../data/index.ts';

type Numbers = Record<string, number>;
const numbers = (id: string): Numbers => data.armor[id].numbers;
/** Set trait: speed from the table and its own bonus. */
const kit = (id: string, add: (m: Mods, n: Numbers) => void = () => {}, more: PerkBehaviour = {}): PerkBehaviour => ({
  mods(_s, _me, _perk, m) { m.move += data.armor[id].move; add(m, numbers(id)); },
  ...more,
});

const wave = blow({ tag: 'kit.chain', kind: 'echo', scale: 'raw', secondary: true, area: true });
/** Bellringer's Mail. Cooldown is spent only if there was someone to knock back. */
function ring(s: Sim, me: Actor, perk: Perk): void {
  const key = `${perk.from}:ring`, n = numbers('chain');
  if (!s.ready(key)) return;
  // Before knockback: foe thorns hit back and would call this again.
  s.cooldown(key, n.cooldown);
  const count = s.combat.strike(shape({ r: n.radius }), me.x, me.z, 0, { ...wave, push: n.push }, { source: me.id, team: me.team, x: me.x, z: me.z, swing: s.newId() });
  if (!count) s.cooldown(key, 0);
  else s.emit('cue', { id: 'kit.chain', actor: me.id, x: me.x, z: me.z, value: n.radius });
}

/** Armor sets. */
export const kits: Content = {
  perks: {
    'kit.cloak': kit('cloak', (m, n) => { m.flashGain += n.flashGain; }),
    'kit.jacket': kit('jacket', (m, n) => { m.dodgeFlat += n.dodges; }),
    'kit.shell': kit('shell', (m, n) => { m.steady += n.steady; }),
    'kit.chain': kit('chain', undefined, {
      taken(s, me, perk, hit) { if (hit.blow.kind !== 'status' && hit.amount + hit.absorbed > 0) ring(s, me, perk); },
    }),
    'kit.hunter': kit('hunter', (m, n) => { m.ammo += n.ammo; }),
    'kit.herbalist': kit('herbalist', (m, n) => { m.potionFlat += n.potion; }),
    'kit.miner': kit('miner', (m, n) => { m.light += n.light; }, {
      taking(_s, _me, _perk, hit) { if (hit.blow.area || hit.blow.kind === 'zone') hit.mul *= 1 - numbers('miner').areaTaken; },
    }),
    'kit.mantle': kit('mantle', (m, n) => { m.artifactRate += n.artifactRate; }),
  },
};
