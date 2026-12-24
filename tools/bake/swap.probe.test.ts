// Смена оружия выстрелом и ударом на настоящем мире, без браузера: что в руках, где фонарь и откуда вылетел снаряд, по кадрам. Одежда героя та же, что в игре: makeWearer.
import { Vector3 } from 'three';
import type { Sim } from '../../src/core/api.ts';
import type { Input } from '../../src/core/commands.ts';
import { arena, held, wear } from '../../src/sim/hero/probe.test.ts';
import { emptyInput } from '../../src/sim/examples/fight.ts';
import type { Hero } from '../../src/view/hero/body.ts';
import type { Model } from '../../src/view/render/model.ts';
import type { Bank } from '../../src/view/stage/bank.ts';
import { makeMuzzle } from '../../src/view/stage/muzzle.ts';
import { makeShots } from '../../src/view/stage/shots.ts';
import type { Copy, Kit } from '../../src/view/stage/types.ts';
import { makeWearer } from '../../src/view/stage/wear.ts';
import { fakeView } from './fake.ts';
import { FAR, NEAR } from './swap-pairs.ts';
import { readBaked, targetOf } from './store.ts';

export { FAR, NEAR };
export const HOW = ['покой', 'бег', 'перекат', 'после удара'] as const;
export type How = (typeof HOW)[number];
type Seen = { visible: boolean; scale?: number; position: { x: number; y: number; z: number } };
/** Кадр: сколько секунд прошло от выстрела или начала удара; new, old: новая и прежняя вещь видны, size: размер новой; hook, palm: фонарь от крюка и от левой ладони, м; shots: свои снаряды этого кадра и сколько каждый не дошёл до точки вылета, м. */
export type Shown = { t: number; new: boolean; old: boolean; size: number; hook: number; palm: number; /** Наклон фонаря от отвеса, градусы. */ tilt: number; lamp: number[]; root: number[]; shots: number[]; muzzle: number[] | null; held: Hero };

const models = new Map<string, Model>();
const get = (n: string): Model => { let m = models.get(n); if (!m) { m = readBaked(targetOf(`models/${n}.model.ts`)) ?? undefined; if (!m) throw new Error(`нет ${n}: node tools/bake/run.ts`); models.set(n, m); } return m; };
const far = (a: ArrayLike<number>, b: ArrayLike<number>): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

/** Сыграть смену: сначала прежняя вещь, потом нажать другую. Кадры идут от нажатия. */
export function swap(near: string, away: string, to: 'ranged' | 'melee', how: How, frames = 40): { list: Shown[]; s: Sim } {
  const s = arena(); wear(s, 'melee', near); wear(s, 'ranged', away);
  const view = fakeView(), copies: Copy[] = [];
  const copy = (name: string): Copy => { const crowd = view.addCrowd(get(name), 'prop', 8), c = { crowd, actor: crowd.add(), bones: crowd.bones, free() { view.removeCrowd(crowd); } } as Copy; copies.push(c); return c; };
  const bank = { get, copy, has: (n: string) => !!n, load: async () => {}, warm() {} } as unknown as Bank, kit = { view, place: 'forest', model: get, copy, height: () => 0, fx: { ribbon: () => null, push() {} } } as unknown as Kit;
  const wearer = makeWearer(kit, bank, () => false), muzzle = makeMuzzle(() => 0), shots = makeShots(kit, bank, muzzle.leads), eye = new Vector3(0, 14, 16), mobs = { before: () => 0, crowds: [] } as never;
  const go = (i: Partial<Input>): void => {
    s.w.hero.ammo = s.w.hero.ammoMax; s.step({ ...emptyInput(), aimX: 6, aimZ: 0.5, ...(how === 'бег' ? { moveZ: 1 } : {}), ...i });
    const me = s.hero.actor(); for (const e of s.events) { wearer.hear(e, s); muzzle.hear(e, me, s.hero.weapon('ranged')?.family); }
    const f = { time: s.w.time, clock: 0, dt: 1 / 60, real: 1 / 60, warm: 0, wind: 0, hero: me };
    wearer.frame(s, me.x, me.z, 0, f, eye, mobs);
    muzzle.frame(s.w, 1, s.w.time, wearer.muzzle); shots.frame(s.w, f, 1);
  };
  const use = to === 'ranged' ? 'melee' : 'ranged', button = (b: 'melee' | 'ranged' | 'dodge', aim = {}): Partial<Input> => ({ pressed: [b], held: held(b), ...aim });
  // прежняя вещь: ударить или выстрелить и дождаться стойки
  go({}); go(button(use)); for (let k = 0; k < (how === 'после удара' ? 2 : 90); k++) go({});
  if (how === 'после удара') for (let k = 0; k < 120 && (s.hero.actor().action || (use === 'ranged' && k < 8)); k++) go({});
  if (how === 'перекат') { go({ ...button('dodge'), moveZ: 1 }); for (let k = 0; k < 60 && s.hero.actor().drive; k++) go({ moveZ: 1 }); }
  const list: Shown[] = [], seen = new Set<number>(), names = { melee: get(`melee/${near}`), ranged: get(`ranged/${away}`) }; let from = -1;
  const visible = (m: Model): Seen | undefined => [...view.crowds].filter((c) => c.model === m).flatMap((c) => [...c.actors] as Seen[]).find((a) => a.visible);
  for (const x of s.w.shots) seen.add(x.id);
  for (let k = 0; k < 160 && list.length < frames; k++) {
    // нажатие коротко повторяется: перезарядка прежнего удара его не съест
    go(k % 12 < 2 && from < 0 ? button(to) : {}); const h = wearer.hero.hero, me = s.hero.actor(), born = s.w.shots.filter((x) => x.owner === me.id && !seen.has(x.id)); for (const x of born) seen.add(x.id);
    if (from < 0 && (to === 'melee' ? me.action?.id === near : s.events.some((e) => e.type === 'shot' && e.owner === me.id && e.def === away))) from = s.w.time;
    if (from < 0) continue;
    const now = visible(names[to]);
    list.push({ t: s.w.time - from, new: !!now, old: !!visible(names[use]), size: now?.scale ?? 0, hook: far(h.lantern.at, h.rack.at), palm: far(h.lantern.at, h.offhand.at), tilt: (Math.acos(Math.min(1, 1 - 2 * (h.lantern.turn[0] ** 2 + h.lantern.turn[2] ** 2))) * 180) / Math.PI, lamp: [...h.lantern.at], root: [...h.root], held: h, muzzle: wearer.muzzle && [...Array.from(wearer.muzzle)],
      shots: born.map((x) => { const l = muzzle.leads.get(x.id); return l && wearer.muzzle ? far([x.x + l.dx, 1.05 - (x.total ? 0.13 : 0) + l.dy, x.z + l.dz], wearer.muzzle) : 9; }) });
  }
  if (from < 0) throw new Error(`${near} и ${away}, ${how}: не началось`);
  return { list, s };
}
