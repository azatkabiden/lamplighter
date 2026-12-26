import type { Sim } from '../../core/api.ts';
import type { GameEvent } from '../../core/events.ts';
import type { Profile, RunSpec } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { byId } from '../../data/units.ts';
import { sampleOf } from '../../data/worlds/sample/index.ts';
import { emptyInput } from '../../sim/examples/fight.ts';
import { makeItem, starter } from '../../sim/loot/index.ts';
import { content } from '../../sim/content.ts';
import { createSim, newProfile } from '../../sim/sim.ts';
import { hudCss, makeHud } from '../../ui/hud/index.ts';
import type { HudHost, Point } from '../../ui/hud/index.ts';
import { LOOK, makeNotices, makeScreens, mount } from '../../ui/kit/index.ts';
import type { Key } from '../../ui/talk/index.ts';
import { makeTalk, talkCss } from '../../ui/talk/index.ts';
import { DEFAULTS } from '../input/keys.ts';
import { HINTS } from './hints.ts';
import { makeStory } from './index.ts';
import type { Story, Who } from './index.ts';

const NAMES: Record<string, string> = { Mouse0: 'ЛКМ', Mouse2: 'ПКМ', Space: 'Пробел', Tab: 'Tab', Escape: 'Esc' };
const LONG = ['Правый Shift', 'Цифр. Enter', 'Backspace', 'Правый Ctrl'];
/** Камера кадра F2-0 без тряски, как на странице набора. */
const PITCH = Math.atan2(12.75, Math.hypot(2.6, 18.3)), FAR = Math.hypot(2.2, 13.3, 16.4), TAN = Math.tan((36.5 * Math.PI) / 360);

interface Stage { s: Sim; p: Profile; story: Story; notices: ReturnType<typeof makeNotices>; run(seconds: number): void; near(def: string, dx: number, dz: number): void }
interface State { id: string; name: string; spec?: Partial<RunSpec>; dusk?: number; unlocked?: string[]; /** Подсказки, которые уже усвоены: все, кроме этой. */ hint?: string; set(x: Stage): void }

const hint = (id: string, name: string, set: (x: Stage) => void, o: Partial<State> = {}): State => ({ id: `hint-${id}`, name: `Подсказка: ${name}`, hint: id, set, ...o });
const camp: Partial<State> = { spec: { kind: 'camp', level: 'camp' }, dusk: 1, unlocked: ['person:zahar', 'service:upgrade', 'camp:map'] };
const event = (x: Stage, e: GameEvent): void => { const { type, ...rest } = e; x.s.emit(type, rest as never); };
const line = (id: string, name: string, e: GameEvent, more?: (x: Stage) => void): State => ({ id, name, set(x) { event(x, e); more?.(x); x.run(0.8); } });
const chat = (who: Who, dusk: number, name: string): State => ({ id: `chat-${who}`, name, spec: { kind: 'camp', level: 'camp' }, dusk, set(x) { x.story.talk(who); } });
/** Босс на поле, полоса здоровья вверху. */
const boss = (x: Stage): void => { const me = x.s.hero.actor(), a = x.s.boss.start('stump', me.x + 3.4, me.z - 2.6); a.ai.homeX = a.x; a.ai.homeZ = a.z; };

export const states: State[] = [
  hint('walk', 'ходьба', (x) => x.run(2)),
  hint('melee', 'удар', (x) => { x.near('shoroh', 2.6, -1.4); x.run(1.1); }),
  hint('dodge', 'перекат', (x) => { x.near('shoroh', 2.4, -1); const a = x.s.w.actors.at(-1)!; x.run(0.1); event(x, { type: 'windup', actor: a.id, def: 'shoroh', id: 'shoroh.bite', time: 1, x: a.x, z: a.z }); x.run(0.3); }),
  hint('ranged', 'выстрел', (x) => { x.near('plevun', -6.5, -3.5); x.run(0.7); }),
  hint('flash', 'вспышка', (x) => { x.s.w.hero.flash = 100; x.near('shoroh', 2.6, -1); x.near('shoroh', -2.4, -1.4); x.run(0.7); }),
  hint('potion', 'зелье', (x) => { const me = x.s.hero.actor(); me.hp = me.maxHp * 0.34; x.run(0.8); }),
  hint('artifact', 'артефакт', (x) => { x.p.artifacts = ['top', 'bell']; x.p.level = 5; x.p.artifactSlots = ['top', 'bell', '']; x.near('shoroh', 4, -2); x.run(1.8); }),
  hint('use', 'предмет в стороне', (x) => { const me = x.s.hero.actor(); x.s.level.prop('chest', me.x + 4, me.z - 1.6); x.run(0.8); }),
  hint('hold', 'удержание', (x) => { const me = x.s.hero.actor(); x.s.level.prop('mound', me.x + 1.1, me.z - 0.5); x.run(1.2); }),
  hint('wear', 'надеть', (x) => { const it = makeItem(x.p, 'melee', 'hammer', 3, 'rare'); it.fresh = true; x.p.bag.push(it); event(x, { type: 'pickup', kind: 'item', amount: 1, ref: '', item: it }); x.run(1.2); }),
  hint('charm', 'чары', (x) => { x.p.level = 2; x.run(2.4); }),
  hint('slot', 'место артефакта', (x) => { x.p.artifacts = ['top']; x.run(1.4); }),
  hint('map', 'карта', (x) => { x.s.w.mod.level.seen = [0, 1, 2, 3]; x.s.w.tick = 95 * 60; x.run(2.4); }),
  hint('forge', 'кузница', (x) => x.run(1.4), camp),
  hint('road', 'доска карты', (x) => x.run(4.6), camp),
  hint('done', 'сделано', (x) => { x.near('shoroh', 2.6, -1.4); x.run(1.3); const a = x.s.w.actors.at(-1)!; event(x, { type: 'hit', source: x.s.w.hero.id, target: a.id, targetDef: a.def, tag: '', kind: 'melee', element: 'none', amount: 5, absorbed: 0, crit: false, heavy: false, secondary: false, last: false, x: a.x, z: a.z, dirX: 0, dirZ: 0 }); x.run(0.1); }, { hint: 'melee' }),
  hint('crowd', 'удар, враги со всех сторон', (x) => { for (const [dx, dz] of [[2, 1.2], [-1.8, 1.4], [0.3, -2.2], [-2.4, -0.8], [2.8, -1.5]]) x.near('shoroh', dx, dz); x.run(1.1); }, { hint: 'melee' }),
  hint('corner', 'выстрел, враг под картой', (x) => { x.near('plevun', 7.5, -5.5); x.run(0.7); }, { hint: 'ranged' }),
  hint('below', 'удар, враг ниже героя', (x) => { x.near('shoroh', 0.2, 1.7); x.run(1.1); }, { hint: 'melee' }),
  hint('beneath', 'перекат, враг у ног', (x) => { x.near('shoroh', 0.2, 1.8); const a = x.s.w.actors.at(-1)!; x.run(0.1); event(x, { type: 'windup', actor: a.id, def: 'shoroh', id: 'shoroh.bite', time: 1, x: a.x, z: a.z }); x.run(0.3); }, { hint: 'dodge' }),
  hint('chilled', 'зелье, над полосой состояния', (x) => { const me = x.s.hero.actor(); me.hp = me.maxHp * 0.3; for (const id of ['fire', 'cold', 'poison'] as const) me.statuses.push({ id, stacks: 1, until: 99, power: 0.1, source: 0, nextTick: 1e9, scripted: false }); x.run(0.8); }, { hint: 'potion' }),
  line('say-rescue', 'Реплика: спасение Захара', { type: 'say', who: 'zahar', id: 'rescue' }),
  line('say-long', 'Реплика: самая длинная', { type: 'say', who: 'myata', id: 'rescue' }, (x) => { data.text['say.rescue.myata'] = `${'Вода поднялась, и я подумала. '.repeat(4)}`.slice(0, 109) + '…'; void x; }),
  hint('boss', 'перекат под полосой босса', (x) => { boss(x); x.run(4); const { id } = x.s.w.mod.boss, a = x.s.actor(id)!; x.run(0.1); event(x, { type: 'windup', actor: id, def: 'stump', id: 'shoroh.bite', time: 1, x: a.x, z: a.z }); x.run(0.3); }, { hint: 'dodge' }),
  hint('far', 'кузнец за краем экрана', (x) => { const me = x.s.hero.actor(); me.x = me.px = -20; me.z = me.pz = 14; x.run(1.4); }, { ...camp, hint: 'forge' }),
  { id: 'say-boss', name: 'Слово босса под его полосой', set(x) { boss(x); x.run(0.8); } },
  line('say-chest', 'Реплика у сундука: E занята', { type: 'say', who: 'galka', id: 'rescue' }, (x) => { const me = x.s.hero.actor(); x.s.level.prop('chest', me.x + 1.1, me.z); }),
  line('say-notice', 'Реплика рядом с сообщением', { type: 'say', who: 'zahar', id: 'rescue' }, (x) => x.notices.show({ id: 'save', kind: 'error', title: 'Запись не удалась', text: 'Игра идёт дальше, повтор каждые 10 с. Освободи место на диске.', time: 0 })),
  line('note', 'Записка', { type: 'pickup', kind: 'note', amount: 0, ref: '5-3.1', item: null }),
  { id: 'camp-news', name: 'Лагерь: что открылось', ...camp, set(x) { x.run(0.8); } },
  { id: 'unlock-wait', name: '«Открылось» сверху, реплика ждёт', set(x) { event(x, { type: 'unlock', id: 'person:zahar' }); event(x, { type: 'say', who: 'zahar', id: 'rescue' }); x.run(1); } },
  chat('zahar', 1, 'Разговор: новости'), chat('galka', 6, 'Разговор: Галка'), chat('ignat', 15, 'Разговор: Игнат'),
];

/** ?state=hint-walk&bg=light|snow&scale=1.4&big&calm. Настоящие мир, экран боя и story: состояние получено игрой, потом время стоит. */
export function start(): void {
  Object.assign(data.pieces, byId((['forest', 'swamp', 'mines', 'pass', 'city'] as const).flatMap((w) => sampleOf(w))));
  const q = new URLSearchParams(location.search), state = states.find((x) => x.id === q.get('state')) ?? states[0];
  if (q.get('bg') === 'light') document.body.style.backgroundImage = 'url(/references/img/F2-1.jpg)';
  // Снег: самый светлый мир, хуже для тёмной подложки не бывает.
  if (q.get('bg') === 'snow') document.body.style.background = 'linear-gradient(#f6f9ff,#d3e0f0)';
  const ui = mount([hudCss, talkCss]), log: string[] = [], sound = (n: string): void => { log.push(n); };
  ui.look({ scale: Number(q.get('scale') ?? 1), bigText: q.has('big'), calm: q.has('calm') });
  const screens = makeScreens(ui.root, { sound }), notices = makeNotices(ui.root);
  let sim: Sim, long = false;
  const label = (k: Key): string => { const c = DEFAULTS[k]; return long ? LONG[Object.keys(DEFAULTS).indexOf(k) % LONG.length] : NAMES[c] ?? { KeyW: 'W', KeyA: 'A', KeyS: 'S', KeyD: 'D' }[c] ?? c.replace(/^(Key|Digit)/, ''); };
  const project = (x: number, y: number, z: number, out: Point): void => {
    const me = sim.hero.actor(), dx = x - me.x, dy = y - 0.9, dz = z - me.z, sin = Math.sin(PITCH), cos = Math.cos(PITCH);
    const depth = FAR - dz * cos - dy * sin, up = dy * cos - dz * sin, k = innerHeight / 2 / TAN / Math.max(0.1, depth);
    out.x = innerWidth / 2 + dx * k; out.y = innerHeight * 0.61 - up * k; out.seen = depth > 0.1;
  };
  const host: HudHost = { label, key: (c) => NAMES[c] ?? c, project, send: (c) => sim.command(c), sound, settings() {}, quit: () => Promise.resolve() };
  const hud = makeHud(ui.root, { host, screens, notices }), talk = makeTalk(ui.root, { host: { ...host, code: (k) => DEFAULTS[k] }, screens }), story = makeStory(talk, { label, random: () => 0, deed: (w) => log.push(`deed:${w}`) });

  const p = starter(newProfile()), spec: RunSpec = { kind: 'trial', level: 'test', difficulty: 'dusk', power: 1, seed: 1, conditions: [], ...state.spec };
  p.beacons.dusk = state.dusk ?? 0;
  p.unlocked = state.unlocked ?? data.unlocks.filter((u) => u.difficulty === 'dusk' && data.levels[u.level].number < p.beacons.dusk).flatMap((u) => u.gives);
  p.parts.story = { done: HINTS.map((h) => h.id).filter((id) => id !== state.hint), shown: {}, said: [], owed: [], read: [], last: {}, sad: false };
  // Пока настоящего босса нет, хватит заглушки: нужны только полоса и слово.
  const stub = content.some((c) => c.bosses && 'stump' in c.bosses) ? [] : [{ bosses: { stump: { phases: data.bosses.stump.phases, think() {} } } }];
  sim = createSim(spec, p, { extra: stub, listeners: [(e) => { hud.event(e); story.event(e); }] });
  // Открытия дописывает сам мир.
  if (state.hint) p.parts.story.said = p.unlocked.map((id) => `open.${id}`);
  const s = sim, me = s.hero.actor();
  if (spec.kind !== 'camp') s.w.props.length = 0;
  hud.world(s);
  story.world(s);
  const run = (seconds: number): void => {
    for (let t = 0; t < seconds; t += 1 / 60) {
      s.step(emptyInput());
      for (const a of s.w.actors) if (a.team === 'foe') { a.restUntil = 1e9; a.move.mode = 'stay'; a.vx = a.vz = 0; a.x = a.px = a.ai.homeX; a.z = a.pz = a.ai.homeZ; }
      hud.update(1 / 60);
      story.update(1 / 60, screens.top?.id);
    }
  };
  const near = (def: string, dx: number, dz: number): void => { s.ai.spawn(def, me.x + dx, me.z + dz); const a = s.w.actors.at(-1)!; a.x = a.ai.homeX = me.x + dx; a.z = a.ai.homeZ = me.z + dz; };
  state.set({ s, p, story, notices, run, near });
  // Врагов рисует не этот слой: метка на месте, чтобы было видно, к кому относится подсказка.
  const at: Point = { x: 0, y: 0, seen: true }, marks = document.createElement('div');
  const dots = (): void => {
    marks.replaceChildren(...[...s.w.actors, ...s.w.props].map((o) => {
      const hero = o === me, foe = 'team' in o && !hero, d = document.createElement('i');
      project(o.x, 0.7, o.z, at);
      Object.assign(d.style, { position: 'fixed', left: `${at.x}px`, top: `${at.y}px`, width: '3.4rem', height: '4.6rem', transform: 'translate(-50%,-50%)', borderRadius: '45% 45% 30% 30%', border: '.3rem solid #130c11', background: hero ? '#c33a22' : foe ? '#5b3c8c' : '#8a5a2c' });
      return d;
    }));
  };
  document.body.prepend(marks);
  /** Герой и враги рядом, как их видно: проверка сверяет с ними плашки. */
  const bodies = (): { name: string; left: number; right: number; top: number; bottom: number }[] => s.w.actors.filter((a) => !a.dead && Math.hypot(a.x - me.x, a.z - me.z) < 5).map((a) => {
    project(a.x - 0.4, 0, a.z, at);
    const left = at.x, bottom = at.y;
    project(a.x + 0.4, 1.7, a.z, at);
    return { name: a === me ? 'герой' : 'враг', left, right: at.x, top: at.y, bottom };
  });
  const frame = (): void => { hud.update(0); story.update(0, screens.top?.id); dots(); };
  ui.root.addEventListener(LOOK, frame);
  Object.assign(window, { __ui: { log, screens, story, talk, set: ui.look, s, run, hud, notices, bodies, near, keys(on: boolean) { long = on; hud.relabel(); }, look(scale: number, bigText: boolean) { ui.look({ scale, bigText }); }, frame } });
  frame();
  void ui.ready.then(() => requestAnimationFrame(() => { frame(); window.__ready = true; }));
}
