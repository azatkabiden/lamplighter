import type { Content, Sim } from '../../../core/api.ts';
import { blow, shape, status } from '../../../core/make.ts';
import { atan2, cos, hypot, sin, TAU, turn } from '../../../core/math.ts';
import type { Actor, TempWall } from '../../../core/types.ts';
import { DT } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';

const row = data.attacks['snowling.ball'], wall = data.attacks['snowling.wall'], great = data.attacks['avalancher.ball'];
const ball = blow({ tag: row.id, kind: 'ranged', element: row.element, base: row.damage, push: 0.4, statuses: [status({ id: 'cold', stacks: row.numbers.stacks })] });
const crush = blow({ tag: great.id, element: 'cold', base: great.damage, heavy: great.heavy, push: 2.5, statuses: [status({ id: 'cold' })] });
/** A wall rises this far from the owner. Closer than near to the hero it doesn't build: that would trap them, not hide the owner. */
const AHEAD = 1.5, NEAR = 3.6, HALF = wall.numbers.length / 2;

const mine = (s: Sim, me: Actor): TempWall | undefined => s.w.walls.find((w) => w.owner === me.id && !w.dead);
function melt(s: Sim, w: TempWall): void {
  s.level.dropWall(w.id);
  s.emit('cue', { id: 'snowling.melt', actor: 0, x: (w.x + w.x2) / 2, z: (w.z + w.z2) / 2, value: atan2(w.z2 - w.z, w.x2 - w.x) - TAU / 4 });
}

/** Snowling and Old Avalancher: a low wall stops walking and blades, but balls and arrows fly over. The Avalancher rolls a big ball that breaks walls too. */
export const snowling: Content = {
  mobs: {
    snowling: {
      think(s, me) {
        const t = s.ai.target(me), now = s.w.time;
        if (me.action || !t || me.ai.state !== 'chase' || now < (me.data.wallAt ?? 0) || !s.nav.sees(me, t)) return;
        const d = hypot(t.x - me.x, t.z - me.z);
        if (d >= NEAR && d <= data.foes.snowling.numbers.far + 1 && s.ai.attack(me, wall.id)) me.data.wallAt = now + wall.numbers.every;
      },
    },
    avalancher: { spawn(_s, me) { me.data.turn = 2.6; } },
  },
  attacks: {
    'snowling.ball': {
      windup: row.windup, tail: row.tail, seat: row.seat, warn: { kind: 'line', len: row.numbers.range, w: 0.6 },
      // Aim adjusts during the first 60% of windup, then direction is fixed.
      windupStep(s, me, act, dt) {
        const t = s.ai.target(me);
        if (!t || act.t > act.windup * 0.6) return;
        const d = turn(act.face, atan2(t.z - me.z, t.x - me.x)), max = 3 * dt * me.tempo;
        me.face = act.face += Math.max(-max, Math.min(max, d));
      },
      touch(s, me, act) {
        const { speed, range } = row.numbers;
        s.ranged.fire({ def: row.id, owner: me.id, team: me.team, x: me.x, z: me.z, face: act.face, speed, maxDist: Math.min(range, s.w.env.shootRange), parry: true, swing: act.swing, blow: ball, mul: act.power });
      },
    },
    'snowling.wall': {
      windup: wall.windup, tail: wall.tail, seat: 'free',
      touch(s, me, act) {
        const c = cos(act.face), n = sin(act.face), t = s.ai.target(me), ahead = AHEAD + me.r, x = me.x + c * ahead, z = me.z + n * ahead;
        // Came point-blank or a wall ahead: nowhere to build.
        if ((t && hypot(t.x - x, t.z - z) < t.r + 1) || s.nav.ray(me.x, me.z, x, z, true) < 1) return;
        const old = mine(s, me);
        if (old) melt(s, old);
        const side = (k: number): number => Math.max(0.2, HALF * s.nav.ray(x, z, x - n * HALF * k, z + c * HALF * k, true) - 0.4), a = side(-1), b = side(1);
        s.level.wall({ def: wall.id, owner: me.id, x: x + n * a, z: z - c * a, x2: x - n * b, z2: z + c * b, low: true, until: s.w.time + wall.numbers.time });
        s.emit('cue', { id: 'snowling.wall', actor: 0, x, z, value: act.face });
      },
    },
    'avalancher.ball': {
      windup: great.windup, tail: great.tail, seat: 'free', warn: great.warn!,
      start(s, me, act) { const { len } = great.warn!; s.zone(act.zone)!.shape.len = len! * s.nav.ray(me.x, me.z, me.x + cos(act.face) * len!, me.z + sin(act.face) * len!, false); },
      touch(s, me, act) {
        const { speed } = great.numbers, r = great.warn!.w! / 2, c = cos(act.face), n = sin(act.face), len = s.zone(act.zone)?.shape.len ?? great.warn!.len!, time = Math.max(0.1, (len - 2 * r) / speed - DT);
        s.addZone({ def: great.id, owner: me.id, team: me.team, x: me.x + c * r, z: me.z + n * r, face: act.face, shape: shape({ r }), vx: c * speed, vz: n * speed, hits: [], blow: crush, mul: act.power, until: s.w.time + time });
        s.emit('cue', { id: 'avalancher.roll', actor: 0, x: me.x, z: me.z, value: time });
      },
    },
  },
  shots: { 'snowling.ball': {} },
  zones: {
    'avalancher.ball': {
      step(s, z) {
        for (const w of s.w.walls) {
          if (w.def !== wall.id || w.dead) continue;
          const dx = w.x2 - w.x, dz = w.z2 - w.z, k = Math.max(0, Math.min(1, ((z.x - w.x) * dx + (z.z - w.z) * dz) / (dx * dx + dz * dz || 1)));
          if (hypot(w.x + dx * k - z.x, w.z + dz * k - z.z) < z.shape.r) melt(s, w);
        }
      },
      end(s, z) { s.emit('cue', { id: 'avalancher.burst', actor: 0, x: z.x, z: z.z, value: z.face }); },
    },
  },
};
