// Вид по умолчанию: заготовки и общие вещи. Любая папка содержимого перекрывает его своей записью.
import type { MobLook, Pose3, Thing, ThingLook, ViewContent, PlaceLook, Frame } from './types.ts';
import { edges } from './types.ts';
import { shared } from '../worlds/forest/shared.ts';
import { shorohKind } from '../anim/shoroh.ts';

const open = (t: Thing, f: Frame, time: number): number => (t.state === 'open' ? Math.min(1, (f.time - t.since) / time) : 0);
const flicker = (out: Pose3, t: Thing, f: Frame): void => { const k = Math.sin(f.clock * 11 + t.id) * 0.5 + Math.sin(f.clock * 17.3 + t.id * 2) * 0.5; out.scale = 1 + 0.07 * k; out.yaw = f.clock * 1.4; };
const hover = (out: Pose3, t: Thing, f: Frame): void => { out.y = 0.1 + 0.07 * Math.sin(f.clock * 2.6 + t.id); out.yaw = f.clock * 1.2 + t.id; };
const still = (model: string, tall?: number): ThingLook => ({ model, still: true, tall });
const boards: ThingLook = { model: '@boards', fit: 'width', size: 1 };
const fires = (at: number): ThingLook['lamp'] => ({ at: [0, at, 0], color: '#ff9d4d', power: 16, range: 8, flicker: 0.14 });

const shoroh: MobLook = { model: 'mobs/common/shoroh', kind: shorohKind, tall: 1.1 };
/** Лес из готовых моделей T03 и заготовок. Остальные миры берут его же, пока у них нет своего. */
const woods: PlaceLook = {
  ground: { bumps: 0.06, road: 2.1 },
  walls: {
    high: [{ model: '@rock-a', long: 2.1, deep: 1.5, high: 1.4 }, { model: '@rock-b', long: 1.9, deep: 1.4, high: 1.9 }, { model: '@rock-c', long: 2.2, deep: 1.4, high: 1.4 }],
    low: [{ model: '@log', long: 2, deep: 0.5, high: 0.5 }],
    post: [{ model: '@post', long: 1.8, deep: 1.8, high: 2 }],
  },
  bridge: { model: '@bridge', long: 2, deep: 3, high: 0.1 },
  rail: { model: '@rail', long: 2, deep: 1.7, high: 0.2 },
  scatter: [
    { model: 'forest/pine', per: 13, apart: 1.75, until: [17, 26, 80], height: 5, shadow: true, size: [0.75, 1.3], sink: 0.05, blocks: { r: 1.05, high: 4.6, cone: true }, thick: (a) => (a.water < 0.4 ? 0 : a.outside > 0.4 ? (a.outside < 22 ? 0.95 : 0.4) : a.wall < 0.1 && a.road > 1.8 ? 0.8 : 0) },
    { model: ['forest/grass-0', 'forest/grass-1', 'forest/grass-2'], per: 900, grass: true, height: 0.6, size: [0.8, 1.3], lean: 0.12, sink: 0.02, thick: edges },
    { model: ['forest/fern-0', 'forest/fern-1'], per: 26, height: 0.9, lean: 0.1, thick: (a) => edges(a) * (a.wall < 2.5 ? 1 : 0.1) },
    { model: ['forest/flower-0', 'forest/flower-1', 'forest/flower-2', 'forest/flower-3', 'forest/clover'], per: 34, height: 0.6, lean: 0.12, thick: (a) => edges(a) * (a.patch > 0.55 ? 1 : 0.12) },
    { model: ['forest/shroom-0', 'forest/shroom-1', 'forest/shroom-2', 'forest/shroom-3'], per: 12, height: 0.7, lean: 0.08, thick: (a) => edges(a) * (a.wall < 1.6 ? 1 : 0.06) },
    { model: ['forest/reed-0', 'forest/reed-1'], per: 60, height: 1.6, lean: 0.06, thick: (a) => (a.water > -0.7 && a.water < 0.35 && a.busy > 2.5 ? 0.9 * a.patch : 0) },
  ],
};

export const common: ViewContent = {
  mobs: { shoroh, 'shoroh.*': shoroh },
  props: {
    chest: { model: '@chest', parts: [{ model: '@chest-lid', at: [0, 0.52, -0.3], move(out, t, f) { out.pitch = -1.9 * open(t, f, 0.35); } }] },
    lantern: { model: '@lantern', still: true, parts: [{ model: '@lantern-fire', states: ['lit'], move: flicker }], lamp: { lit: { at: [0.45, 1.75, 0], color: '#ffa552', power: 13, range: 7.5, flicker: 0.1 } } },
    deadlamp: { model: '@lantern', parts: [{ model: '@lantern-fire', states: ['open', 'lit'] }], lamp: { open: { at: [0.45, 1.75, 0], color: '#ffa552', power: 13, range: 7.5, flicker: 0.1 } } },
    rest: { model: '@rest', parts: [{ model: '@fire', move: flicker }], lamp: { at: [0, 0.9, 0.1], color: '#ff9d4d', power: 20, range: 10, flicker: 0.12 } },
    beacon: { model: '@beacon', still: true, tall: 5.5, parts: [{ model: '@beacon-fire', states: ['lit', 'open', 'done'], move: flicker }], lamp: { lit: { at: [0, 4.6, 0], color: '#ffb35e', power: 70, range: 26, under: 0.42 } } },
    note: { model: '@note' },
    lever: { model: '@lever', parts: [{ model: '@lever-arm', at: [0, 0.28, 0], move(out, t, f) { out.roll = 0.6 - 1.2 * (t.state === 'idle' ? 0 : Math.min(1, (f.time - t.since) / 0.3)); } }] },
    mound: { model: '@mound', move(out, t, f) { if (t.data.hum && t.state === 'idle') out.scale = 1 + 0.03 * Math.sin(f.clock * 9); if (t.state === 'open') out.scale = 0.6; } },
    stash: { model: '@stash' }, track: { model: '@track', still: true }, crack: { model: '@note', move(out) { out.visible = false; } },
    thicket: { model: '@bush', fit: 'radius', size: 0.8, move(out, t, f) { out.scale *= t.state === 'open' ? 0.4 : 1; out.roll = 0.02 * Math.sin(f.clock * 2 + t.id); } },
    rescue: { model: '@cart' }, descent: { model: '@ring', still: true, lamp: { at: [0, 0.5, 0], color: '#8a6cff', power: 7, range: 5 } },
    trunk: { model: '@trunk', still: true },
    // 'cold': меню до первого маяка
    'camp.fire': { model: '@hearth', parts: [{ model: '@fire', states: ['idle'], move: flicker }], lamp: { idle: { at: [0, 1, 0], color: '#ff9d4d', power: 34, range: 13, flicker: 0.12 } } },
    'camp.chest': { model: '@chest', parts: [{ model: '@chest-lid', at: [0, 0.52, -0.3] }] }, 'camp.board': still('@board'), 'camp.anvil': still('@anvil'), 'camp.dummy': { model: '@dummy' }, 'camp.trials': still('@signpost'), 'camp.book': still('@stump'), 'camp.decor': still('@bench'), 'camp.talk.*': {}, 'camp.abyss': { model: '@ring', still: true, lamp: { at: [0, 0.5, 0], color: '#8a6cff', power: 9, range: 6 } },
    ...shared.props,
    'artifact.*': { model: '@mound' }, gas: { model: '@note', move(out) { out.visible = false; } },
  },
  walls: {
    gate: boards, 'secret.*': boards, 'secret.crack': { model: '@crack', fit: 'width', size: 1 }, 'artifact.seed': { model: '@bush', fit: 'width', size: 1.1 }, ward: boards,
    'camp.tent': still('@tent', 1.9), 'camp.shelter': still('@awning', 2), 'camp.forge': still('@forge', 3.9), 'camp.wagon': still('@wagon', 2.8), 'camp.greenhouse': still('@glasshouse', 3), 'camp.workshop': still('@house', 3.2), 'camp.tower': still('@tower', 6), 'camp.hill': still('@hill', 1.7),
  },
  platforms: { '*': { model: '@raft', fit: 'radius', size: 0.5 } },
  // у остальных зон только рисунок на земле
  zones: { bush: { model: '@bush', fit: 'radius', size: 0.8, move(out, t, f) { out.roll = 0.025 * Math.sin(f.clock * 1.7 + t.id); } } },
  decor: { logs: still('@logs'), bench: still('@bench'), stump: still('@stump'), signpost: still('@signpost'), tent: still('@tent'), cart: still('@cart'), 'decor.*': { model: '@bench', still: true }, 'decor.pond': {}, lights: {}, paths: {}, square: {}, crystals: {}, bridge: {} },
  people: { '*': { model: '@person', move(out, t, f) { out.scale = 1 + 0.012 * Math.sin(f.clock * 2.1 + t.id); } }, cat: { model: '@cat', move(out, t, f) { out.yaw = 0.35 * Math.sin(f.clock * 0.7 + t.id); } } },
  drops: { embers: { model: '@ember', move: hover }, spark: { model: '@spark', move: hover }, note: { model: '@note' }, item: { model: '@pack', move: hover }, 'item.rare': { model: '@pack-rare', move: hover }, 'item.legendary': { model: '@pack-gold', move: hover, lamp: { at: [0, 0.6, 0], color: '#ffc04d', power: 10, range: 5 } }, 'artifact.*': { model: '@pack-gold', move: hover }, lens: { model: '@spark', move: hover, lamp: fires(0.5) }, ...shared.drops },
  places: { forest: woods, swamp: woods, mines: woods, pass: woods, city: woods, camp: woods, abyss: woods },
  weapons: { hammer: { model: 'melee/hammer', trail: { from: [0, 0.45, 0], to: [0, 0.95, 0], ink: 'light' } } },
  armor: { '*': { model: 'hero/body' } },
  held: { potion: 'hero/flask' },
};
