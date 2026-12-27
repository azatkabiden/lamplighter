import type { PropBehaviour, Sim } from '../../core/api.ts';
import { hypot } from '../../core/math.ts';
import type { Prop, Spot } from '../../core/types.ts';
import { FOREVER } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { incomeOf, incomePerRun } from '../../data/formulas.ts';
import { ABYSS } from '../../data/rules.ts';
import { tag } from '../../data/worlds/format.ts';
import { BUILD, SECRET } from '../../data/worlds/norms.ts';
import { bar, blockOf, DOOR } from '../../data/worlds/survey.ts';

/** Objects, zones, platforms and doors at map spots, and behavior of common level objects. */

/** First tag without "=": object, zone or platform kind. */
const nameOf = (p: Spot): string => p.tags.find((t) => !t.includes('=')) ?? '';
export const roomOf = (p: Spot): number => tag(p.tags, 'room', 0);

/** Camp stage: Light ÷ 3. */
export const stage = (s: Sim): number => Math.floor(Math.min(15, s.w.profile.beacons.dusk) / 3);

const niche = (s: Sim, room: number): boolean => s.map.spots.some((p) => p.kind === 'door' && roomOf(p) === room);

function put(s: Sim, p: Spot, def: string, o: Partial<Prop> = {}): Prop {
  return s.level.prop(def, p.x, p.z, { spot: p.id, face: p.face, light: tag(p.tags, 'light', 0), ...o, data: { room: roomOf(p), ...o.data } });
}

/** Whether the level resident is rescued: then a chest at their spot. */
function rescued(s: Sim): boolean {
  const def = data.levels[s.w.run.level];
  return s.w.run.kind !== 'campaign' || !def?.rescue || s.w.profile.beacons.dusk > def.number;
}

const PLACE: Record<string, (s: Sim, p: Spot) => void> = {
  rest: (s, p) => { put(s, p, 'rest', { light: BUILD.restLight }); },
  chest: (s, p) => { put(s, p, 'chest', { solid: true }); },
  rescue: (s, p) => { put(s, p, rescued(s) ? 'chest' : 'rescue', { solid: true }); },
  lamp: (s, p) => { put(s, p, 'lantern', { r: 0.25, state: p.tags.includes('lit') ? 'lit' : 'idle' }); },
  beacon: (s, p) => { put(s, p, 'beacon', { r: 2.3, solid: true }); },
  descent: (s, p) => { put(s, p, 'descent', { r: 1.2 }); },
  note(s, p) {
    const ref = `${s.w.run.level}.${p.id.split('-')[1]}`;
    if (!s.w.profile.notes.includes(ref)) s.level.prop('note', p.x, p.z, { spot: p.id, r: 0.3 });
  },
  secret(s, p) {
    const kind = nameOf(p), dig = kind === 'tracks' || kind === 'sound';
    // Without a niche the lever and lantern hide the stash itself: it appears when they trigger.
    if ((kind === 'lever' || kind === 'lamp') && !niche(s, roomOf(p))) return;
    put(s, p, dig ? 'mound' : 'stash', { data: { hum: kind === 'sound' ? 1 : 0 } });
  },
  door(s, p) {
    const kind = nameOf(p), w = tag(p.tags, 'w', 4);
    if (kind === 'bush') { put(s, p, 'thicket', { r: w / 2 }); return; }
    const wall = s.level.wall({ def: `secret.${kind}`, ...bar(p, DOOR) });
    s.w.mod.level.rooms[roomOf(p)].doors.push(wall.id);
    if (kind === 'crack') put(s, p, 'crack', { r: w / 2, hp: SECRET.crack });
  },
  lever: (s, p) => { put(s, p, 'lever', { r: 0.4 }); },
  deadlamp: (s, p) => { put(s, p, 'deadlamp', { r: 0.4 }); },
  track: (s, p) => { put(s, p, 'track', { r: 0.4 }); },
  prop: (s, p) => { put(s, p, nameOf(p), { r: tag(p.tags, 'r', 0.5), hp: tag(p.tags, 'hp', 0), solid: p.tags.includes('solid') }); },
  zone: (s, p) => { s.addZone({ def: nameOf(p), x: p.x, z: p.z, face: p.face, shape: { r: tag(p.tags, 'r', 2) }, cover: p.tags.includes('cover'), light: p.tags.includes('light') }); },
  platform(s, p) {
    const [def, path] = p.tags.filter((t) => !t.includes('=')), room = roomOf(p);
    const list = s.map.spots.filter((q) => q.kind === 'path' && roomOf(q) === room && q.tags.includes(path)).sort((a, b) => tag(a.tags, 'n', 0) - tag(b.tags, 'n', 0));
    s.level.platform({ def, face: p.face, hw: tag(p.tags, 'w', 4) / 2, hd: tag(p.tags, 'd', 4) / 2, speed: tag(p.tags, 'speed', 2), path: [{ x: p.x, z: p.z }, ...list.map(({ x, z }) => ({ x, z }))] });
  },
  block: (s, p) => { s.level.wall({ def: nameOf(p), ...blockOf(p) }); },
};

export function furnish(s: Sim): void {
  const now = s.w.run.kind === 'camp' ? stage(s) : FOREVER;
  for (const p of s.map.spots) if (tag(p.tags, 'stage', 0) <= now) PLACE[p.kind]?.(s, p);
}

/** Share of run income in one chest or secret. */
function embers(s: Sim, p: Prop): void {
  const n = s.map.spots.filter((it) => it.kind === 'chest' || it.kind === 'secret' || it.kind === 'rescue').length;
  const part = s.w.run.kind === 'abyss' ? ABYSS.share : 1;
  s.loot.drop('embers', p.x, p.z, { amount: Math.max(1, Math.floor((incomePerRun(s.w.run.power) * incomeOf(s.w.run).chests * part) / Math.max(1, n))) });
}

function found(s: Sim, p: Prop): void {
  s.level.setProp(p, 'open');
  s.w.run.opened.push(p.spot);
  s.w.run.secrets++;
  embers(s, p);
  s.emit('secret', { spot: p.spot });
}
function unlock(s: Sim, p: Prop, state: string): void {
  if (p.state !== 'idle') return;
  s.level.setProp(p, state);
  for (const id of s.w.mod.level.rooms[p.data.room].doors) s.level.dropWall(id);
  if (niche(s, p.data.room)) return;
  const hidden = s.map.spots.find((q) => q.kind === 'secret' && roomOf(q) === p.data.room);
  if (!hidden) return;
  put(s, hidden, 'stash');
  s.emit('cue', { id: 'secret.reveal', actor: 0, x: hidden.x, z: hidden.z, value: 0 });
}
/** The hammer lies in the first 1-1 chest, whichever you open. */
export const owesHammer = (s: Sim): boolean => s.w.run.kind === 'campaign' && s.w.run.level === '1-1' && !s.w.profile.parts.loot?.hammer;
const idle = (_s: Sim, p: Prop): boolean => p.state === 'idle';

export const props: Record<string, PropBehaviour> = {
  rest: { usable: (_s, p) => p.uses === 0, use(s, p) { p.uses = 1; s.hero.rest(p); s.level.setProp(p, 'used'); } },
  chest: {
    usable: idle,
    use(s, p) {
      s.level.setProp(p, 'open');
      s.w.run.opened.push(p.spot);
      embers(s, p);
      if (owesHammer(s) || s.map.spots.find((it) => it.id === p.spot)?.tags.includes('item')) s.loot.drop('item', p.x, p.z, { item: s.loot.rollItem(s.w.run.power, 'plain') });
    },
  },
  note: {
    usable: idle,
    use(s, p) { s.level.setProp(p, 'open'); s.loot.drop('note', p.x, p.z, { ref: `${s.w.run.level}.${p.spot.split('-')[1]}` }); },
  },
  stash: { usable: idle, use: found },
  mound: {
    usable: idle, hold: SECRET.dig, use: found,
    step(s, p) {
      if (!p.data.hum || p.state !== 'idle' || s.w.time < (p.data.next ?? 0)) return;
      const me = s.hero.actor();
      if (hypot(me.x - p.x, me.z - p.z) > SECRET.hear) return;
      p.data.next = s.w.time + SECRET.every;
      s.emit('cue', { id: 'secret.hum', actor: 0, x: p.x, z: p.z, value: 0 });
    },
  },
  crack: { hit(s, p, hit) { p.hp -= hit.blow.heavy ? SECRET.crack : 1; if (p.hp <= 0) unlock(s, p, 'open'); } },
  lever: { usable: idle, use: (s, p) => unlock(s, p, 'open') },
  deadlamp: {
    usable: idle, hold: SECRET.lamp,
    use: (s, p) => lightUp(s, p),
    hit(s, p, hit) { if (hit.blow.kind === 'flash') lightUp(s, p); },
  },
  thicket: { step(s, p) { const me = s.hero.actor(); if (p.state === 'idle' && hypot(me.x - p.x, me.z - p.z) < SECRET.bush) s.level.setProp(p, 'open'); } },
};
function lightUp(s: Sim, p: Prop): void {
  if (p.state !== 'idle') return;
  p.light = BUILD.lampLight;
  unlock(s, p, 'lit');
}
