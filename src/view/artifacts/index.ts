// Артефакты: вещь в левой руке на время жеста, она же лежит находкой и летит к цели. На земле: волчок, разбитый бочонок, камень, банка, куст, норы.
import type { Pose3, ThingLook, ViewContent, Frame, Thing, Kit, Foe, Own } from '../stage/types.ts';

export const IDS = ['top', 'bell', 'fireflies', 'hook', 'thunder-jar', 'tar', 'owl-feather', 'mirror', 'seed', 'hourglass', 'warm-stone', 'drum', 'burrow', 'glow-jar'] as const;
const name = (id: string): string => `artifacts/${id}`;
/** Где у вещи низ, м от ладони: на земле и в воздухе её ставят на него. */
const FOOT: Readonly<Record<string, number>> = { top: 0.44, 'glow-jar': 0.43, tar: 0.47 };
/** Полёт как у эффектов (toss в fx/zones.ts): 0,35 с, та же дуга. */
const FLIGHT = 0.35, HIGH = 5.2;

const hover = (out: Pose3, t: Thing, f: Frame): void => { out.y = 0.55 + 0.07 * Math.sin(f.clock * 2.6 + t.id); out.yaw = f.clock * 1.2 + t.id; out.roll = 0.25; };
/** Летит от руки к месту, кувыркаясь. South: оси вещи совпадают с осями мира. */
const fly = (out: Pose3, t: Thing, f: Frame, foot: number): void => {
  const k = Math.min(1, Math.max(0, 1 - (t.since - f.time) / FLIGHT));
  out.x = (t.data.x0 - t.x) * (1 - k); out.z = (t.data.z0 - t.z) * (1 - k); out.y = foot + 0.7 * (1 - k) + HIGH * k * (1 - k); out.pitch = (1 - k) * -5; out.roll = (1 - k) * 2;
};
/** Растёт из земли с лёгким перелётом, а к концу уходит обратно. */
const grow = (t: Thing, f: Frame, up: number, down: number): number => {
  const k = Math.min(1, (f.time - t.since) / up), end = t.until > f.time ? Math.min(1, (t.until - f.time) / down) : 0; return Math.max(0.02, (1 - (1 - k) ** 3 + 0.35 * k * (1 - k)) * end);
};
const tar: ThingLook = { south: true, model: name('tar'), scale: 1.25, move: (o, t, f) => { fly(o, t, f, FOOT.tar); o.visible = t.state === 'soon'; } };

/** Волчок крутится, к концу его качает всё сильнее. Прилетает из руки. */
function top(kit: Kit, a: Foe): Own<Foe> {
  const c = kit.copy(name('top'), 'prop'), SIZE = 1.35; let spin = 0;
  c.actor.scale = SIZE;
  return {
    update(it, at, f) {
      const left = (it.data.until ?? 0) - f.time, k = Math.min(1, Math.max(0, (f.time - (it.data.from ?? 0)) / 0.18)), tilt = 0.07 + 0.4 * Math.max(0, 1 - left / 1.6) ** 2, w = f.clock * 7;
      spin += f.dt * (left > 1.6 ? 26 : 9 + 10 * Math.max(0, left));
      const x = Math.cos(w) * tilt, z = Math.sin(w) * tilt, h = Math.hypot(1, x, z), s = Math.sin(spin / 2), q = Math.cos(spin / 2), n = Math.hypot(1 + 1 / h, x / h, z / h);
      // наклон оси к (x, 1, z), потом вращение вокруг неё
      const tx = z / h / n, tz = -x / h / n, tw = (1 + 1 / h) / n;
      c.actor.turn.set(tx * q - tz * s, tw * s, tz * q + tx * s, tw * q);
      c.actor.position.set(at.x + (x / h) * FOOT.top * SIZE, at.y + (FOOT.top * SIZE) / h + 0.9 * (1 - k) * (0.4 + k), at.z + (z / h) * FOOT.top * SIZE);
      c.actor.flash = at.flash ?? 0; c.actor.visible = true;
    },
    death: 0, free: c.free,
  };
}

export const look: ViewContent = {
  held: Object.fromEntries(IDS.map((id) => [id, name(id)])),
  drops: Object.fromEntries(IDS.map((id) => [`artifact.${id}`, { model: name(id), scale: 1.15, move: hover, lamp: { at: [0, 0.6, 0], color: '#ffc04d', power: 7, range: 4 } } satisfies ThingLook])),
  mobs: { 'artifact.top': { model: name('top'), make: top, tall: 0.9 } },
  // ниже метра: выше него камера делает стену прозрачной
  walls: { 'artifact.seed': { model: name('bush'), fit: 'width', size: 1.5, scale: 0.53, move: (o, t, f) => { const g = grow(t, f, 0.28, 0.35); o.scale = g; o.yaw = 0.05 * Math.sin(f.clock * 2 + t.id); } } },
  // лужа красит всё ниже колена, поэтому обломки высокие
  props: {
    'artifact.tar': { south: true, model: name('tar-broken'), scale: 1.75, offset: [0, 0.16, 0], move: (o, t, f) => { o.visible = f.time - t.since > FLIGHT; } },
    'artifact.burrow': { south: true, model: name('hole'), fit: 'radius', size: 0.6, move: (o, t, f) => { o.scale = grow(t, f, 0.25, 0.3); } },
  },
  zones: {
    'artifact.tar': tar, 'artifact.tar.fire': { ...tar, move: (o) => { o.visible = false; } },
    // круг под самим героем: камень рядом, ближе к камере, а не в ногах (сдвиг в осях зоны: X на север, Z на восток)
    'artifact.warm-stone': { south: true, offset: [-0.6, 0, 0.8], model: name('warm-stone-ground'), move: (o, t, f) => { o.scale = grow(t, f, 0.2, 0.3); } },
    'artifact.glow-jar': { south: true, model: name('glow-jar'), scale: 1.25, move: (o, t, f) => { fly(o, t, f, FOOT['glow-jar']); if (t.state === 'on') { o.y = 0.17; o.pitch = 0; o.roll = 1.45; o.scale = Math.min(1, Math.max(0.02, (t.until - f.time) / 0.3)); } } },
  },
};
