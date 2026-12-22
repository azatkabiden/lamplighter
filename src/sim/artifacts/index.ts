import type { Module } from '../../core/api.ts';
import { blow, shape, status } from '../../core/make.ts';
import { data } from '../../data/index.ts';

const { radius, stacks } = data.artifacts.bell.numbers;
const chill = blow({ tag: 'artifact.bell', kind: 'artifact', element: 'cold', scale: 'hero', base: 0, area: true, hitsAir: true, statuses: [status({ id: 'cold', stacks })] });

/** Заглушка T43: применение, перезарядка, Ледяной колокол. */
export const artifacts: Module<'artifacts'> = {
  name: 'artifacts',
  api: (s) => ({
    use(slot) {
      const id = s.w.profile.artifactSlots[slot], me = s.hero.actor(), key = `artifact:${id}`;
      if (!id || !s.ready(key)) { s.emit('denied', { what: 'artifact' }); return false; }
      const aim = { x: s.w.hero.aimX, z: s.w.hero.aimZ };
      const ctx = { id, slot, ...aim, cooldown: data.artifacts[id].cooldown * (1 - Math.min(0.4, me.mods.artifactRate)) };
      s.reg.artifacts[id].use(s, me, aim);
      s.cooldown(key, ctx.cooldown);
      s.fire(me, 'artifact', ctx);
      s.emit('artifact', { id, slot, x: me.x, z: me.z });
      return true;
    },
    own(id) { const p = s.w.profile; if (!p.artifacts.includes(id)) p.artifacts.push(id); },
  }),
  commands: {
    artifactSlot(s, c) {
      const p = s.w.profile;
      if (s.hero.inCombat() || !p.artifacts.includes(c.id)) return s.emit('denied', { what: 'artifactSlot' });
      p.artifactSlots[c.slot] = c.id;
      s.cooldown(`artifact:${c.id}`, data.artifacts[c.id].cooldown);
    },
  },
  content: {
    artifacts: { bell: { use(s, me) { s.combat.strike(shape({ r: radius }), me.x, me.z, 0, chill, { source: me.id, team: me.team, x: me.x, z: me.z }); } } },
  },
};
