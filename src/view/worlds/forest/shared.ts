// Items of all worlds from models/common: chest, lamps, lever, campfire, beacon, descent, note, stashes, loot. Every world gets them by itself; any entry can be changed.
import type { Frame, LampLook, Pose3, Thing, ThingLook, ViewContent } from '../../stage/types.ts';

/** Hook of the road post: point hook of model common/lamp-post. */
export const HOOK = [0.568, 2.166, 0.041] as const;
const since = (t: Thing, f: Frame, time: number): number => Math.min(1, Math.max(0, (f.time - t.since) / time));
/** Fire dance. */
export function flicker(out: Pose3, t: Thing, f: Frame): void {
  out.scale = 1 + 0.05 * Math.sin(f.clock * 11 + t.id) + 0.04 * Math.sin(f.clock * 17.3 + t.id * 2);
  out.yaw = f.clock * 1.4; out.roll = 0.05 * Math.sin(f.clock * 7.1 + t.id);
}
const sway = (out: Pose3, t: Thing, f: Frame): void => { out.roll = (0.05 + 0.09 * f.wind) * Math.sin(f.clock * 1.9 + t.id); out.pitch = 0.04 * Math.sin(f.clock * 1.3 + t.id * 3); };
const hover = (out: Pose3, t: Thing, f: Frame): void => { out.y = 0.12 + 0.07 * Math.sin(f.clock * 2.6 + t.id); out.yaw = f.clock * 1.2 + t.id; };
const lid = (out: Pose3, t: Thing, f: Frame): void => { const k = t.state === 'open' ? since(t, f, 0.45) : 0, u = 1 - k; out.pitch = -1.95 * (1 - u * u * (1 - 2.2 * k)); };
export const fire = (at: LampLook['at'], power = 16, range = 8.5): LampLook => ({ at, color: '#ff9d4d', power, range, flicker: 0.13 });
const lampFire: LampLook = { at: [HOOK[0], 1.62, HOOK[2]], color: '#ffa552', power: 13, range: 7.5, flicker: 0.08 };
const lantern = (post: string): ThingLook => ({ model: post, parts: [{ model: 'common/lamp-lit', at: HOOK, states: ['lit', 'open'], move: sway }, { model: 'common/lamp-dark', at: HOOK, states: ['idle'], move: sway }], lamp: { lit: lampFire, open: lampFire } });
const glint = (color: string, power: number): LampLook => ({ at: [0, 0.55, 0], color, power, range: 3.4 });

/** Beacon height: a tower of five and a half heroes, door a bit taller than the hero. */
const TOWER = 1.4;
/** Start and end of the path in the world: a gate with a stone circle under the hero and a tower in local dress. Models models/<world>/start and beacon, shape in models/common/ends.ts. */
export const ends = (w: string): { start: ThingLook; beacon: ThingLook } => ({
  start: { model: `${w}/start`, south: true, lamp: { at: [0, 2.3, -1.9], color: '#ffa552', power: 24, range: 9, flicker: 0.08 } },
  beacon: { ...props.beacon, model: undefined, parts: [{ model: 'common/beacon' }, { model: `${w}/beacon` }] },
});
const props: Readonly<Record<string, ThingLook>> = {
  chest: { model: 'common/chest', parts: [{ model: 'common/chest-lid', at: [0, 0.522, -0.32], move: lid }] },
  lantern: lantern('common/lamp-post'), deadlamp: lantern('common/lamp-old'),
  lever: { model: 'common/lever', parts: [{ model: 'common/lever-arm', at: [0, 0.5, 0], move(out, t, f) { out.pitch = -0.6 + (t.state === 'idle' ? 0 : 1.2 * since(t, f, 0.3)); } }] },
  rest: { model: 'common/rest', offset: [-0.35, 0, 0], parts: [{ model: 'common/fire', at: [0.85, 0.12, 0.35], move: flicker }], lamp: { ...fire([0.5, 1, 0.45], 24, 10) } },
  // lens and windows are lit by the world's warmth itself, so the dark beacon's lamp is silent
  beacon: { model: 'common/beacon', scale: TOWER, south: true, turn: -0.1, still: true, tall: 9.4, lamp: { at: [0, 4.98 * TOWER, 0], color: '#ffb35e', power: 130, range: 30, under: 0.42, cold: 0 } },
  descent: { model: 'common/descent', lamp: { at: [0, 0.5, -0.3], color: '#8a6cff', power: 6, range: 4.5 } },
  note: { model: 'common/note', move(out, t) { out.visible = t.state === 'idle'; } },
  mound: { model: 'common/mound', move(out, t, f) { if (t.state === 'open') { out.y = -0.16 * since(t, f, 0.3); return; } if (t.data.hum) out.scale = 1 + 0.03 * Math.sin(f.clock * 9); } },
};
const drops: Readonly<Record<string, ThingLook>> = {
  embers: { model: 'common/loot-ember', scale: 1.3, move: hover }, spark: { model: 'common/loot-spark', move: hover, lamp: glint('#ffe2a0', 3) },
  item: { model: 'common/loot-item', move: hover }, 'item.rare': { model: 'common/loot-item', move: hover, lamp: glint('#5aa8ff', 3) }, 'item.legendary': { model: 'common/loot-item', scale: 1.15, move: hover, lamp: glint('#ffb03a', 7) },
  artifact: { model: 'common/loot-relic', scale: 1.2, move: hover, lamp: glint('#b58aff', 6) }, lens: { model: 'common/loot-lens', move: hover, lamp: glint('#9fe8ff', 7) },
  note: { model: 'common/note' }, potion: { model: 'common/loot-potion', move: hover },
};
/** Entries of all worlds: taken by the shared scene look (stage/common.ts), a world overrides any with its own entry. */
export const shared: Pick<ViewContent, 'props' | 'drops'> = { props, drops };
