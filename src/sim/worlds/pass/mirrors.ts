import type { PropBehaviour, Sim } from '../../../core/api.ts';
import { atan2, hypot } from '../../../core/math.ts';
import type { Prop } from '../../../core/types.ts';
import { gates, openGate, roomOf } from '../common/gate.ts';
import { tag } from '../../../data/worlds/format.ts';

export const DOOR = 'pass.ice-door', BEAM = 'pass.beam', MELT = 3;
const MIRROR = 'pass.mirror', SCOPE = 'pass.telescope';
/** Луч бьёт на REACH м. Стену самой двери при взгляде на неё не считаем: DEEP м. */
const REACH = 18, DEEP = 1.2, GLOW = 4;

const far = (a: Prop, b: Prop): number => hypot(a.x - b.x, a.z - b.z);
const toward = (a: Prop, b: Prop): number => atan2(b.z - a.z, b.x - a.x);
const list = (s: Sim, def: string, room: number): Prop[] => s.w.props.filter((p) => p.def === def && !p.dead && roomOf(p) === room);
const sees = (s: Sim, a: Prop, b: Prop): boolean => { const d = far(a, b); return d < REACH && s.nav.ray(a.x, a.z, b.x, b.z, false) * d >= d - (b.def === DOOR ? DEEP : 0.05); };
/** Куда зеркало может смотреть: другие зеркала и дверь куска, которые оно видит, по кругу. */
const aims = (s: Sim, p: Prop): Prop[] => [...list(s, MIRROR, roomOf(p)), ...list(s, DOOR, roomOf(p))].filter((q) => q !== p && sees(s, p, q)).sort((a, b) => toward(p, a) - toward(p, b) || a.id - b.id);

/** Дверь стоит на месте своей стены: у стены нет состояний, лёд показывает предмет. Зеркала сначала смотрят не туда. */
export function setMirrors(s: Sim): void {
  for (const q of gates(s, DOOR)) s.level.prop(DOOR, q.x, q.z, { face: q.face, r: 0.5, data: { room: tag(q.tags, 'room', 0) } });
  for (const p of s.w.props.filter((it) => it.def === MIRROR)) p.data.to = 0;
  for (const p of s.w.props.filter((it) => it.def === SCOPE)) shine(s, roomOf(p));
}
/** Проложить луч заново: телескоп → ближайшее видимое зеркало → куда смотрит каждое. */
function shine(s: Sim, room: number): void {
  for (const z of s.w.zones) if (z.def === BEAM && z.data.room === room) z.dead = true;
  const scope = list(s, SCOPE, room)[0], all = list(s, MIRROR, room), passed: Prop[] = [], door = list(s, DOOR, room)[0];
  let from = scope, to = scope && all.filter((q) => sees(s, scope, q)).sort((a, b) => far(scope, a) - far(scope, b))[0];
  while (from && to) {
    s.addZone({ def: BEAM, team: 'none', x: from.x, z: from.z, face: toward(from, to), shape: { kind: 'line', len: far(from, to), w: 0.5 }, light: true, until: s.w.time + 2, data: { room } });
    if (to.def !== MIRROR || passed.includes(to)) break;
    passed.push(to);
    from = to;
    to = s.prop(to.data.to)!;
  }
  if (scope) { scope.face = passed[0] ? toward(scope, passed[0]) : scope.face; }
  for (const p of all) {
    const state = passed.includes(p) ? 'lit' : 'idle';
    p.light = state === 'lit' ? GLOW : 0;
    if (p.state !== state) s.level.setProp(p, state);
  }
  if (door) door.data.warm = to === door && door.state !== 'open' ? 1 : 0;
}
function turn(s: Sim, p: Prop): void {
  const now = s.w.time, can = aims(s, p);
  if (!can.length || now < (p.data.next ?? 0) || list(s, DOOR, roomOf(p)).every((q) => q.state === 'open')) return;
  p.data.next = now + 0.35;
  const to = can[(can.findIndex((q) => q.id === p.data.to) + 1) % can.length];
  p.data.to = to.id;
  p.face = toward(p, to);
  s.emit('cue', { id: 'pass.mirror', actor: 0, x: p.x, z: p.z, value: p.face });
  shine(s, roomOf(p));
}
/** 4-3: зеркало поворачивают рукой или ударом на следующую цель. */
export const mirror: PropBehaviour = {
  usable: (s, p) => list(s, DOOR, roomOf(p)).some((q) => q.state !== 'open'), use: turn,
  hit(s, p, hit) { if (hit.source === s.w.hero.id && hit.blow.kind !== 'flash') turn(s, p); },
};
/** Лёд тает, пока на нём луч, и не нарастает снова. */
export const iceDoor: PropBehaviour = {
  step(s, p, dt) {
    // Луч живёт, пока есть кому его держать: сам себя не переживёт.
    if (s.w.tick % 30 === 0) for (const z of s.w.zones) if (z.def === BEAM && z.data.room === roomOf(p) && !z.dead) z.until = s.w.time + 2;
    if (!p.data.warm || p.state === 'open') return;
    p.data.melt = (p.data.melt ?? 0) + dt;
    if (p.state === 'idle' && p.data.melt >= MELT / 2) { s.level.setProp(p, 'half'); s.emit('cue', { id: 'pass.melt', actor: 0, x: p.x, z: p.z, value: 2 }); }
    if (p.data.melt < MELT) return;
    p.data.warm = 0;
    s.level.setProp(p, 'open');
    openGate(s, DOOR, roomOf(p));
    s.emit('cue', { id: 'pass.thaw', actor: 0, x: p.x, z: p.z, value: 2 });
  },
};
