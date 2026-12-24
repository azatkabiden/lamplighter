// Лагерь: постройки шести этапов, огни, жители и коты. Места держит карта src/data/worlds/camp.ts, поведение src/sim/camp.
import * as THREE from 'three';
import { type Around, type Frame, type LampLook, type Pose3, type ScatterLook, type Thing, type ThingLook, type ViewContent } from '../stage/types.ts';
import type { Book } from '../fx/look.ts';
import { look as forest } from '../worlds/forest/index.ts';
import { fire, flicker } from '../worlds/forest/shared.ts';
import { resident, type Habit } from './people.ts';

const W = -Math.PI / 2, E = Math.PI / 2, N = Math.PI;
const lamp = (at: LampLook['at'], power: number, range: number, color = '#ffb562', o: Partial<LampLook> = {}): LampLook => ({ at, color, power, range, ...o });
/** Склеенная постройка. Предметам нужна высота, иначе сцена держит их копиями. */
const still = (model: string, tall: number, o: Partial<ThingLook> = {}): ThingLook => ({ model, still: true, tall, ...o });
const south = (model: string, tall: number, o: Partial<ThingLook> = {}): ThingLook => still(model, tall, { south: true, ...o });
/** Постройка, в которой ходят: перед героем не гаснет. dx, dz в клетках лагеря, поворот по месту. */
const solid = (model: string, light?: LampLook, turn: (t: Thing) => number = () => 0, dx = 0, dz = 0): ThingLook => ({
  uses: [model], lamp: light, south: true,
  make(kit, t) {
    const at = new THREE.Matrix4().makeRotationY(turn(t)).setPosition(t.x + dx, kit.height(t.x + dx, t.z + dz), t.z + dz), set = kit.view.addStatic([{ model: kit.model(model), at }]);
    return { update() {}, free: () => set.remove() };
  },
});
/** Меха: вдох, выдох. */
const breathe = (out: Pose3, _t: Thing, f: Frame): void => { const k = Math.sin(f.clock * 2.4); out.scale = 1 + 0.045 * k; out.pitch = 0.05 * k; };
/** Жар дышит вместе с мехами. */
const blaze = (out: Pose3, t: Thing, f: Frame): void => { flicker(out, t, f); out.scale *= 0.62 + 0.1 * Math.sin(f.clock * 2.4 - 0.7); };

// ───────────── Земля: лес вокруг, но под постройками, дорожками и у костра чисто
/** Где не растёт ничего: середина и полуразмеры, клетки карты. Середина карты стоит в нуле мира. */
const YARDS: readonly (readonly [number, number, number, number])[] = [
  [20, 16, 2.3, 2.1], [14.5, 21.8, 2.7, 2.6], [17.5, 22, 1, 0.8], [24.5, 11, 3.6, 1.7], [31, 8.6, 3.6, 3.2], [33, 11.4, 1.6, 1.1], [32.2, 18, 2.9, 3], [25, 24.5, 1, 0.9],
  [5.3, 7, 3, 3.6], [8.5, 9, 3, 1.8], [19.5, 4.4, 3.6, 3.3], [36, 3.7, 2.4, 2.6], [36.5, 7, 1.6, 0.9], [36, 25, 3.7, 2.7], [3.3, 22.4, 3.2, 3.1],
  // украшения с водой и землёй внутри
  [15, 26, 2, 1.5], [28, 14, 1.3, 1.3], [20, 26, 1.7, 1.7], [9, 26, 1.3, 1.3], [22, 22, 1.2, 0.6],
];
/** Тропы между порогами: трава на них примята с первого дня. */
const TRAILS: readonly (readonly [number, number, number, number])[] = [[18.2, 13, 17.4, 11.2], [17.4, 11.2, 19.3, 7.6], [17.4, 11.2, 11.5, 9.6], [8.2, 10, 7.9, 7], [22.6, 13.8, 30.6, 12.9], [23.6, 17, 29.8, 18.2], [17.2, 18.6, 15, 20.6], [15, 20.6, 9, 21.6], [9, 21.6, 6.2, 21.4]];
/** Доля свободной земли: 0 посреди двора, 1 снаружи; край мягкий. Зовётся сотни тысяч раз, поэтому строки разобраны по номерам: разбор в скобках оставлял полгигабайта мусора. */
const open = (a: Around, rim: number): number => {
  const X = a.x + 20, Z = a.z + 15;
  let k = 1;
  for (let i = 0; i < YARDS.length && k > 0; i++) { const y = YARDS[i], x = y[0], z = y[1], w = y[2], d = y[3], q = Math.hypot(Math.max(0, Math.abs(X - x) - w + 0.5), Math.max(0, Math.abs(Z - z) - d + 0.5)) - 0.5; k = Math.min(k, Math.max(0, q / rim)); }
  if (k <= 0) return 0;
  for (let i = 0; i < TRAILS.length; i++) { const t = TRAILS[i], x = t[0], z = t[1], dx = t[2] - x, dz = t[3] - z, u = Math.min(1, Math.max(0, ((X - x) * dx + (Z - z) * dz) / (dx * dx + dz * dz))); k = Math.min(k, Math.max(0.2, (Math.hypot(X - x - dx * u, Z - z - dz * u) - 0.3) / 0.7)); }
  // площадь: трава только редко, между будущими плитами
  return Math.min(k, Math.max(0.16, Math.hypot(X - 20, Z - 16) - 3.7));
};
/** Поляна: внутри карты и не у стен. */
const glade = (a: Around): number => (a.outside > 0 || a.water < 0.4 || a.deck ? 0 : Math.min(1, Math.max(0, (a.wall - 0.5) / 2)));
/** Лесная россыпь без сухостоя: у дома живые деревья. */
const base = forest.places!.forest!;
const tamed = (s: ScatterLook): ScatterLook => {
  const rim = s.grass ? 0.5 : (s.height ?? 1) > 1 ? 1.2 : 0.7;
  return { ...s, thick: (a) => { const t = s.thick(a); return t > 0 ? t * Math.min(1, open(a, rim)) : 0; } };
};

/** Обжитая поляна: низкая ровная травка и клевер, где лес оставил голую землю. */
const lawn: readonly ScatterLook[] = [
  { model: 'forest/grass-0', per: 560, grass: true, thick: (a) => glade(a) * (1 - 0.6 * a.patch), size: [0.5, 0.95], until: [13, 22, 60], height: 0.35, lean: 0.1, tint: 0.14 },
  { model: ['forest/clover', 'forest/flower-0'], per: 75, thick: (a) => glade(a) * (1 - a.patch), size: [0.8, 1.25], until: [16, 48], height: 0.4 },
];

// ───────────── Свет: чем больше зажжено маяков, тем теплее вечер
const EVENING = [0.12, 0.34, 0.52, 0.68, 0.84, 1];
/** Доля золотого заката. Сцена ставит свет мира на первом кадре, лагерь поправляет его после неё; в меню без маяков остаётся холод. */
const evening = (share: number): ThingLook => ({
  make(kit) { let frames = 0; return { update(_t, _at, f) { if (f.warm === 1 && frames++ === 1) kit.view.setWarm(share); }, free() {} }; },
});

// ───────────── Распорядок. Сдвиги от метки карты.
const STRIKE = 0.36;
const zahar: Habit = {
  home: { at: [0, 0], turn: 0 }, pace: 1.05, scale: 1.1, greet: 3,
  tasks: [{ act: 'work', at: { at: [3.05, -0.66], turn: 0 }, time: 24 }, { act: 'idle', at: { at: [3.05, -0.66], turn: 0 }, time: 5.2 }, { act: 'work', at: { at: [3.05, -0.66], turn: 0 }, time: 18 }, { act: 'idle', time: 10.4 }],
  extra(kit, t, act, u, was, f) {
    if (act === 'work' && was < STRIKE && u >= STRIKE) kit.fx.play('camp.strike', t.x + 3, t.z);
    // дым из трубы
    if (f.dt > 0 && Math.floor(f.clock * 1.6) !== Math.floor((f.clock - f.dt) * 1.6)) kit.fx.play('camp.smoke', t.x - 0.75, t.z - 3.25);
  },
};
/** Пока в лагере только костёр (место с меткой till): Захар греет в нём заготовку, Галка сидит на бревне. */
const EARLY: Readonly<Record<string, Habit>> = {
  zahar: { home: { at: [0, 0], turn: -0.75 }, pace: 1.05, scale: 1.1, greet: 2.4, tasks: [{ act: 'heat', time: 27 }, { act: 'idle', time: 5.2 }] },
  galka: { home: { at: [0, 0], turn: -1.2, y: 0.5 }, pace: 0.8, scale: 1.1, greet: 2.6, tasks: [{ act: 'idle', time: 17.6 }, { act: 'work', time: 5.4 }] },
};
const PEOPLE: Readonly<Record<string, Habit>> = {
  zahar,
  // прыгает по прилавку: ростом с ведро, а глаза на уровне покупателя
  galka: { home: { at: [0.75, 0.65], turn: W, y: 0.87 }, pace: 0.8, scale: 1.1, greet: 3.2, tasks: [{ act: 'work', time: 10.8 }, { act: 'idle', time: 8.8 }] },
  myata: { home: { at: [0, 0], turn: 0.3 }, pace: 1.35, greet: 3, tasks: [{ act: 'work', at: { at: [-0.75, 2.75], turn: W }, time: 15 }, { act: 'work', at: { at: [0.6, -1.7], turn: W }, time: 10 }, { act: 'idle', time: 4.6 }] },
  iskra: { home: { at: [0, 0.6], turn: 0 }, pace: 1.1, greet: 3, tasks: [{ act: 'work', time: 21 }, { act: 'idle', at: { at: [1.9, 0.5], turn: -0.5 }, time: 12 }] },
  tihon: { home: { at: [0, 0], turn: 0 }, pace: 0.9, greet: 3, tasks: [{ act: 'work', at: { at: [-0.2, 1.3], turn: -0.5 }, time: 19.2 }, { act: 'idle', time: 10.8 }] },
  ignat: { home: { at: [0, 0], turn: 0.4 }, pace: 1, greet: 3, tasks: [{ act: 'work', at: { at: [-0.5, 0.8], turn: -0.7 }, time: 21 }, { act: 'idle', time: 12.8 }] },
};
const CATS: Readonly<Record<string, Habit>> = {
  // греется у костра
  ugolyok: { home: { at: [-0.75, 0.35], turn: -0.5 }, pace: 0.7, greet: 3, tasks: [{ act: 'sleep', time: 34 }, { act: 'stretch', time: 3.4 }, { act: 'look', at: { at: [0.9, 1.6], turn: 0.4 }, time: 6.8 }, { act: 'wash', at: { at: [0.9, 1.6], turn: 0.4 }, time: 9 }] },
  // чистюля
  penka: { home: { at: [0, 0], turn: 0.3 }, pace: 0.8, greet: 3, tasks: [{ act: 'wash', time: 15 }, { act: 'idle', time: 9 }, { act: 'look', at: { at: [0.7, 1.4], turn: 0.6 }, time: 6.8 }, { act: 'stretch', at: { at: [0.7, 1.4], turn: 0.6 }, time: 3.4 }] },
  // большой и ленивый
  sugrob: { home: { at: [0, 0], turn: 0.5 }, pace: 0.55, scale: 1.2, greet: 3, tasks: [{ act: 'sleep', time: 46 }, { act: 'idle', time: 12 }, { act: 'stretch', time: 3.4 }] },
  // непоседа
  svechka: { home: { at: [0, 0], turn: 0.5 }, pace: 0.95, scale: 0.95, greet: 3, tasks: [{ act: 'look', time: 6.8 }, { act: 'look', at: { at: [2.2, -0.9], turn: 1.2 }, time: 6.8 }, { act: 'idle', at: { at: [1.6, 1.3], turn: 1.4 }, time: 9 }, { act: 'wash', time: 9 }] },
};
/** Своё место появилось: живёт там, до этого у костра. */
const housed = (who: string, habit: Habit): ThingLook => {
  const late = resident(who, habit), early = EARLY[who] && resident(who, EARLY[who]);
  return { uses: late.uses, make: (kit, t) => (early && t.tags.includes('till=0') ? early : late).make!(kit, t) };
};
const cats = Object.fromEntries(Object.entries(CATS).map(([k, h]) => [k, resident(k, h, true)]));
/** Вид 'cat' один на всех, имя кота в метках места. */
const cat: ThingLook = { uses: Object.keys(CATS).map((k) => `people/${k}`), make: (kit, t) => cats[t.tags.find((n) => cats[n]) ?? 'ugolyok'].make!(kit, t) };

const fx: Book = {
  effects: {
    'camp.strike': { puffs: [{ shape: 'mote', ink: 'ember', n: 9, size: [0.09, 0.03], life: [0.25, 0.6], speed: [1.6, 3.6], lift: 0.7, fall: 8, y: [0.8, 0.85], key: true }], lamp: { ink: 'fire', power: 7, range: 3.5, life: 0.18, y: 1 } },
    'camp.smoke': { puffs: [{ shape: 'puff', ink: 'smoke', n: 1, size: [0.45, 1.5], life: [2.6, 3.6], speed: [0.1, 0.3], lift: 1, fall: -0.28, y: [4.9, 5.1] }] },
  },
  props: {
    'camp.fire': { every: [{ rate: 5, puff: { shape: 'mote', ink: 'ember', n: 1, size: [0.08, 0.03], life: [0.9, 2], speed: [0.2, 0.6], lift: 1, fall: -0.7, from: 0.25, y: [0.6, 1] } }, { rate: 1.3, puff: { shape: 'puff', ink: 'smoke', n: 1, size: [0.2, 0.75], life: [1.6, 2.6], speed: [0.1, 0.25], lift: 1, fall: -0.4, y: [1.4, 1.7] } }] },
    'camp.abyss': { every: [{ rate: 7, puff: { shape: 'mote', ink: 'shade', n: 1, size: [0.14, 0.04], life: [1.2, 2.4], speed: [0.1, 0.3], lift: 1, fall: -0.5, from: 1.1, y: [0.1, 0.4] } }] },
  },
};

export const look: ViewContent = {
  fx: [fx],
  sounds: Object.fromEntries(Object.keys(CATS).map((k) => [`cue.camp.cat.${k}`, 'purr'])),
  places: { camp: { ...base, scatter: [...(base.scatter ?? []).filter((s) => !String(s.model).includes('dead')), ...lawn].map(tamed) } },
  props: {
    'camp.fire': { model: 'camp/hearth', south: true, parts: [{ model: 'common/fire', at: [0, 0.12, 0], states: ['idle'], move: flicker }], lamp: { idle: { ...fire([0, 1.7, 0.1], 58, 15), under: 0.12 } } },
    'camp.chest': { model: 'common/chest', south: true, parts: [{ model: 'common/chest-lid', at: [0, 0.522, -0.32] }] },
    'camp.board': south('camp/board', 2.4, { lamp: lamp([-1.0, 1.9, 0.6], 9, 5.5) }),
    'camp.anvil': south('camp/anvil', 0.95),
    'camp.dummy': { model: 'camp/dummy', south: true, move(out, t, f) { const s = f.time - t.cueAt; out.roll = 0.012 * Math.sin(f.clock * 1.3) + (s < 1.4 ? 0.22 * Math.exp(-3.2 * s) * Math.sin(s * 15) : 0); } },
    'camp.trials': south('camp/trials', 2.7, { lamp: lamp([0, 2.1, 0.8], 12, 6, '#ff9a50', { flicker: 0.12 }) }),
    'camp.book': south('camp/book', 1.25, { lamp: lamp([0.3, 1.5, 0.3], 4, 3.2, '#ffc070', { flicker: 0.1 }) }),
    'camp.decor': south('camp/paints', 1.1),
    'camp.abyss': south('camp/abyss', 4, { lamp: lamp([0, 1.2, 0.3], 26, 9, '#8f5cff', { flicker: 0.1 }) }),
    'camp.talk.*': {},
    'camp.cat.*': {},
  },
  walls: {
    'camp.tent': still('camp/tent', 2.4, { lamp: lamp([0, 1.3, 1.1], 9, 5.5) }),
    'camp.shelter': still('camp/shelter', 2.6),
    'camp.forge': still('camp/forge', 5, { parts: [{ model: 'common/fire', at: [-1.75, 0.5, 1.05], move: blaze }, { model: 'camp/bellows', at: [-0.55, 0.05, 1.5], move: breathe }], lamp: { ...fire([-1.75, 1.1, 2.1], 30, 9.5), under: 0.4 } }),
    // с прилавком гаснет вместе, поэтому копией
    'camp.wagon': { model: 'forest/wagon', turn: N, parts: [{ model: 'camp/shop', at: [0, 0, 0.9] }], lamp: lamp([0, 2, 2.4], 20, 8, '#ffb45c') },
    'camp.greenhouse': still('camp/greenhouse', 3.6, { parts: [{ model: 'camp/greens' }], lamp: lamp([0, 2, 0.6], 20, 8, '#c8f08a') }),
    'camp.workshop': still('camp/workshop', 5.2, { lamp: lamp([0.4, 2, 3.3], 20, 8.5, '#ffb964') }),
    'camp.tower': still('camp/tower', 8, { lamp: lamp([0, 4.4, 3], 14, 10, '#ffbe6e') }),
    'camp.cabin': south('camp/cabin', 3.4, { turn: 0.26, lamp: lamp([0.3, 1.3, 1.7], 12, 8, '#ffb05a') }),
    'camp.hill': still('camp/hill', 2.6, { lamp: lamp([-0.6, 1.9, 2.2], 7, 6, '#ffc98a') }),
  },
  decor: {
    ...Object.fromEntries(EVENING.map((k, i) => [`evening.${i}`, evening(k)])),
    // брёвна развёрнуты к огню
    logs: solid('camp/logs', undefined, (t) => (t.x < 0 ? 0.5 : -0.5)),
    lights: south('camp/lights', 3, { lamp: lamp([0, 2.6, 0.4], 14, 8, '#ffbe6a') }),
    bridge: solid('camp/bridge', lamp([0.3, 2, -0.2], 12, 7), undefined, -2.4, -1.15),
    crystals: south('camp/crystals', 1.8, { lamp: lamp([1.6, 1.8, 1], 18, 9, '#8fd8ff') }),
    paths: { model: 'camp/paths', south: true, parts: [{ model: 'camp/paths-east', at: [10, 0, 4] }, { model: 'camp/paths-west', at: [-9, 0, -2] }] },
    lot: south('camp/lot', 1),
    square: solid('camp/square', lamp([4.2, 2.9, -3], 18, 9, '#ffc070')),
  },
  people: { ...Object.fromEntries(Object.entries(PEOPLE).map(([k, h]) => [k, housed(k, h)])), cat },
};
