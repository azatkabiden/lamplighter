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

const NAMES: Record<string, string> = { Mouse0: 'LMB', Mouse2: 'RMB', Space: 'Space', Tab: 'Tab', Escape: 'Esc' };
const LONG = ['Right Shift', 'Num Enter', 'Backspace', 'Right Ctrl'];
/** F2-0 frame camera without shake, as on the kit page. */
const PITCH = Math.atan2(12.75, Math.hypot(2.6, 18.3)), FAR = Math.hypot(2.2, 13.3, 16.4), TAN = Math.tan((36.5 * Math.PI) / 360);

interface Stage { s: Sim; p: Profile; story: Story; notices: ReturnType<typeof makeNotices>; run(seconds: number): void; near(def: string, dx: number, dz: number): void }
interface State { id: string; name: string; spec?: Partial<RunSpec>; dusk?: number; unlocked?: string[]; /** Hints already learned: all but this one. */ hint?: string; set(x: Stage): void }

const hint = (id: string, name: string, set: (x: Stage) => void, o: Partial<State> = {}): State => ({ id: `hint-${id}`, name: `Hint: ${name}`, hint: id, set, ...o });
const camp: Partial<State> = { spec: { kind: 'camp', level: 'camp' }, dusk: 1, unlocked: ['person:zahar', 'service:upgrade', 'camp:map'] };
const event = (x: Stage, e: GameEvent): void => { const { type, ...rest } = e; x.s.emit(type, rest as never); };
const line = (id: string, name: string, e: GameEvent, more?: (x: Stage) => void): State => ({ id, name, set(x) { event(x, e); more?.(x); x.run(0.8); } });
const chat = (who: Who, dusk: number, name: string): State => ({ id: `chat-${who}`, name, spec: { kind: 'camp', level: 'camp' }, dusk, set(x) { x.story.talk(who); } });
/** Boss on the field, health bar on top. */
const boss = (x: Stage): void => { const me = x.s.hero.actor(), a = x.s.boss.start('stump', me.x + 3.4, me.z - 2.6); a.ai.homeX = a.x; a.ai.homeZ = a.z; };

export const states: State[] = [
  hint('walk', 'walking', (x) => x.run(2)),
  hint('melee', 'hit', (x) => { x.near('rustle', 2.6, -1.4); x.run(1.1); }),
  hint('dodge', 'roll', (x) => { x.near('rustle', 2.4, -1); const a = x.s.w.actors.at(-1)!; x.run(0.1); event(x, { type: 'windup', actor: a.id, def: 'rustle', id: 'rustle.bite', time: 1, x: a.x, z: a.z }); x.run(0.3); }),
  hint('ranged', 'shot', (x) => { x.near('spitter', -6.5, -3.5); x.run(0.7); }),
  hint('flash', 'flash', (x) => { x.s.w.hero.flash = 100; x.near('rustle', 2.6, -1); x.near('rustle', -2.4, -1.4); x.run(0.7); }),
  hint('potion', 'potion', (x) => { const me = x.s.hero.actor(); me.hp = me.maxHp * 0.34; x.run(0.8); }),
  hint('artifact', 'artifact', (x) => { x.p.artifacts = ['top', 'bell']; x.p.level = 5; x.p.artifactSlots = ['top', 'bell', '']; x.near('rustle', 4, -2); x.run(1.8); }),
  hint('use', 'item off to the side', (x) => { const me = x.s.hero.actor(); x.s.level.prop('chest', me.x + 4, me.z - 1.6); x.run(0.8); }),
  hint('hold', 'hold', (x) => { const me = x.s.hero.actor(); x.s.level.prop('mound', me.x + 1.1, me.z - 0.5); x.run(1.2); }),
  hint('wear', 'equip', (x) => { const it = makeItem(x.p, 'melee', 'hammer', 3, 'rare'); it.fresh = true; x.p.bag.push(it); event(x, { type: 'pickup', kind: 'item', amount: 1, ref: '', item: it }); x.run(1.2); }),
  hint('charm', 'charms', (x) => { x.p.level = 2; x.run(2.4); }),
  hint('slot', 'artifact slot', (x) => { x.p.artifacts = ['top']; x.run(1.4); }),
  hint('map', 'map', (x) => { x.s.w.mod.level.seen = [0, 1, 2, 3]; x.s.w.tick = 95 * 60; x.run(2.4); }),
  hint('forge', 'forge', (x) => x.run(1.4), camp),
  hint('road', 'map board', (x) => x.run(4.6), camp),
  hint('done', 'done', (x) => { x.near('rustle', 2.6, -1.4); x.run(1.3); const a = x.s.w.actors.at(-1)!; event(x, { type: 'hit', source: x.s.w.hero.id, target: a.id, targetDef: a.def, tag: '', kind: 'melee', element: 'none', amount: 5, absorbed: 0, crit: false, heavy: false, secondary: false, last: false, x: a.x, z: a.z, dirX: 0, dirZ: 0 }); x.run(0.1); }, { hint: 'melee' }),
  hint('crowd', 'hit, foes on all sides', (x) => { for (const [dx, dz] of [[2, 1.2], [-1.8, 1.4], [0.3, -2.2], [-2.4, -0.8], [2.8, -1.5]]) x.near('rustle', dx, dz); x.run(1.1); }, { hint: 'melee' }),
  hint('corner', 'shot, foe under the map', (x) => { x.near('spitter', 7.5, -5.5); x.run(0.7); }, { hint: 'ranged' }),
  hint('below', 'hit, foe below the hero', (x) => { x.near('rustle', 0.2, 1.7); x.run(1.1); }, { hint: 'melee' }),
  hint('beneath', 'roll, foe underfoot', (x) => { x.near('rustle', 0.2, 1.8); const a = x.s.w.actors.at(-1)!; x.run(0.1); event(x, { type: 'windup', actor: a.id, def: 'rustle', id: 'rustle.bite', time: 1, x: a.x, z: a.z }); x.run(0.3); }, { hint: 'dodge' }),
  hint('chilled', 'potion, above the status bar', (x) => { const me = x.s.hero.actor(); me.hp = me.maxHp * 0.3; for (const id of ['fire', 'cold', 'poison'] as const) me.statuses.push({ id, stacks: 1, until: 99, power: 0.1, source: 0, nextTick: 1e9, scripted: false }); x.run(0.8); }, { hint: 'potion' }),
  line('say-rescue', 'Line: rescuing Zahar', { type: 'say', who: 'zahar', id: 'rescue' }),
  line('say-long', 'Line: the longest one', { type: 'say', who: 'mint', id: 'rescue' }, (x) => { data.text['say.rescue.mint'] = `${'The water rose, and I thought. '.repeat(4)}`.slice(0, 109) + '…'; void x; }),
  hint('boss', 'roll under the boss bar', (x) => { boss(x); x.run(4); const { id } = x.s.w.mod.boss, a = x.s.actor(id)!; x.run(0.1); event(x, { type: 'windup', actor: id, def: 'stump', id: 'rustle.bite', time: 1, x: a.x, z: a.z }); x.run(0.3); }, { hint: 'dodge' }),
  hint('far', 'blacksmith off screen', (x) => { const me = x.s.hero.actor(); me.x = me.px = -20; me.z = me.pz = 14; x.run(1.4); }, { ...camp, hint: 'forge' }),
  { id: 'say-boss', name: "Boss's words under its bar", set(x) { boss(x); x.run(0.8); } },
  line('say-chest', 'Line at the chest: E is taken', { type: 'say', who: 'galka', id: 'rescue' }, (x) => { const me = x.s.hero.actor(); x.s.level.prop('chest', me.x + 1.1, me.z); }),
  line('say-notice', 'Line next to a message', { type: 'say', who: 'zahar', id: 'rescue' }, (x) => x.notices.show({ id: 'save', kind: 'error', title: 'Saving failed', text: 'The game goes on, retrying every 10 s. Free up disk space.', time: 0 })),
  line('note', 'Note', { type: 'pickup', kind: 'note', amount: 0, ref: '5-3.1', item: null }),
  { id: 'camp-news', name: 'Camp: what got unlocked', ...camp, set(x) { x.run(0.8); } },
  { id: 'unlock-wait', name: '“Unlocked” on top, the line waits', set(x) { event(x, { type: 'unlock', id: 'person:zahar' }); event(x, { type: 'say', who: 'zahar', id: 'rescue' }); x.run(1); } },
  chat('zahar', 1, 'Talk: news'), chat('galka', 6, 'Talk: Galka'), chat('ignat', 15, 'Talk: Ignat'),
];

/** ?state=hint-walk&bg=light|snow&scale=1.4&big&calm. Real world, combat screen and story: the state is reached by the game, then time stands. */
export function start(): void {
  Object.assign(data.pieces, byId((['forest', 'swamp', 'mines', 'pass', 'city'] as const).flatMap((w) => sampleOf(w))));
  const q = new URLSearchParams(location.search), state = states.find((x) => x.id === q.get('state')) ?? states[0];
  if (q.get('bg') === 'light') document.body.style.backgroundImage = 'url(/references/img/F2-1.jpg)';
  // Snow: the brightest world, the worst case for a dark backing.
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
  // Until there is a real boss a stub is enough: only the bar and a word are needed.
  const stub = content.some((c) => c.bosses && 'stump' in c.bosses) ? [] : [{ bosses: { stump: { phases: data.bosses.stump.phases, think() {} } } }];
  sim = createSim(spec, p, { extra: stub, listeners: [(e) => { hud.event(e); story.event(e); }] });
  // The world adds unlocks itself.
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
  // This layer does not draw foes: a marker is in place to show whom the hint refers to.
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
  /** Hero and foes nearby as they look: the check compares plates against them. */
  const bodies = (): { name: string; left: number; right: number; top: number; bottom: number }[] => s.w.actors.filter((a) => !a.dead && Math.hypot(a.x - me.x, a.z - me.z) < 5).map((a) => {
    project(a.x - 0.4, 0, a.z, at);
    const left = at.x, bottom = at.y;
    project(a.x + 0.4, 1.7, a.z, at);
    return { name: a === me ? 'hero' : 'enemy', left, right: at.x, top: at.y, bottom };
  });
  const frame = (): void => { hud.update(0); story.update(0, screens.top?.id); dots(); };
  ui.root.addEventListener(LOOK, frame);
  Object.assign(window, { __ui: { log, screens, story, talk, set: ui.look, s, run, hud, notices, bodies, near, keys(on: boolean) { long = on; hud.relabel(); }, look(scale: number, bigText: boolean) { ui.look({ scale, bigText }); }, frame } });
  frame();
  void ui.ready.then(() => requestAnimationFrame(() => { frame(); window.__ready = true; }));
}
