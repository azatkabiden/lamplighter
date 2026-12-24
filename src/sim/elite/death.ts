import type { Content, Sim } from '../../core/api.ts';
import { blow, status } from '../../core/make.ts';
import { cos, sin } from '../../core/math.ts';
import type { Actor, Perk } from '../../core/types.ts';
import { FOREVER } from '../../core/types.ts';
import { data } from '../../data/index.ts';

const { twin, icy } = Object.fromEntries(Object.values(data.elites).map((e) => [e.id, e.numbers])), breath = data.elites['last-breath'].numbers;
const chill = blow({ tag: 'elite.icy', kind: 'zone', element: 'cold', area: true, statuses: [status({ id: 'cold', stacks: icy.stacks })] });

/** Половина та же, что была: свойства, хозяин, бой. Здоровья у каждой четверть прежнего. */
function split(s: Sim, me: Actor, p: Perk): void {
  const hp = me.maxHp * twin.share, now = s.w.time;
  s.ai.interrupt(me);
  me.hpFloor = 0;
  me.hp = me.maxHp = hp;
  // щит считан от прежнего здоровья и делится вместе с ним
  me.shield *= twin.share;
  const at = s.nav.nearest(me.x - sin(me.face) * me.r * 2.5, me.z + cos(me.face) * me.r * 2.5, me.r);
  const b = s.ai.spawn(me.def, at.x, at.z, { rank: 'elite', power: me.power, team: me.team, face: me.face, group: me.ai.group, elite: me.perks.filter((it) => it.id.startsWith('elite.')).map((it) => it.id) });
  Object.assign(b, { hp, maxHp: hp, hpFloor: 0, r: me.r, master: me.master, reward: me.reward, charge: me.charge, target: me.target, lure: me.lure, lureUntil: me.lureUntil });
  Object.assign(b.ai, { state: me.ai.state, since: now, homeX: me.ai.homeX, homeZ: me.ai.homeZ });
  b.perks.find((it) => it.id === p.id)!.data = { split: 1, pair: me.id };
  p.data = { split: 1, pair: b.id };
  me.restUntil = b.restUntil = now + 0.8;
  s.emit('cue', { id: 'elite.twin', actor: me.id, x: me.x, z: me.z, value: b.id });
}

export const death: Content = {
  perks: {
    'elite.twin': {
      // Половину здоровья одним ударом не проскочить: раздвоится всегда.
      equip(_s, me) { me.hpFloor = me.maxHp * twin.at; },
      step(s, me, p) {
        if (p.data.split) return;
        me.hpFloor = me.maxHp * twin.at;
        if (me.hp <= me.hpFloor && me.layer === 'ground' && !me.drive) split(s, me, p);
      },
      died(s, me, p) {
        const other = p.data.pair ? s.actor(p.data.pair) : null;
        // Награда одна, с последней половины.
        if (other && !other.dead) me.reward = me.charge = 0;
      },
    },
    'elite.icy': {
      died(s, me) {
        const hitAt = s.w.time + icy.windup;
        s.addZone({ def: 'elite.icy', owner: me.id, team: me.team, x: me.x, z: me.z, shape: { r: icy.radius }, hitAt, until: hitAt + 0.4, blow: chill });
      },
    },
    'elite.last-breath': {
      lethal(s, me, p, hit) {
        if (p.data.until || hit.blow.kind === 'flash') return;
        p.data = { until: s.w.time + breath.time, killer: hit.source };
        me.hp = me.hpFloor = me.hpCap = 1;
        s.emit('cue', { id: 'elite.last-breath', actor: me.id, x: me.x, z: me.z, value: breath.time });
      },
      taken(s, _me, p, hit) { if (p.data.until && hit.blow.kind === 'flash') p.data.until = s.w.time; },
      step(s, me, p) {
        if (!p.data.until || p.data.until > s.w.time) return;
        me.hpFloor = 0;
        me.hpCap = FOREVER;
        s.combat.kill(me, p.data.killer, 'elite.last-breath');
      },
    },
  },
};
