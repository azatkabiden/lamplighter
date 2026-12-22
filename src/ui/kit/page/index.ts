import { hudCss, makeHud } from '../../hud/index.ts';
import type { HudHost, Point } from '../../hud/index.ts';
import type { Sim } from '../../../core/api.ts';
import type { GameEvent } from '../../../core/events.ts';
import type { RunSpec } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { makeNotices, makeScreens, mount } from '../index.ts';
import type { Scheme } from '../index.ts';
import { showKit } from './gallery.ts';
import { states } from './states.ts';
import type { Stage, Tools } from './states.ts';

declare global { interface Window { __ready?: boolean; __ui?: unknown } }

const NAMES: Record<string, string> = { melee: 'ЛКМ', ranged: 'ПКМ', flash: 'Q', potion: 'R', use: 'E', art1: '1', art2: '2', art3: '3', bag: 'Tab', map: 'M', pause: 'Esc', dodge: 'Пробел' };
const LONG: Record<string, string> = { melee: 'Правый Shift', ranged: 'Цифр. Enter', flash: 'Backspace', potion: 'Пробел', use: 'Пробел', art1: 'Цифр. 1', art2: 'Мышь 4', art3: 'Правый Ctrl' };
/** Камера кадра F2-0 без тряски: та же, что в view/camera. */
const PITCH = Math.atan2(12.75, Math.hypot(2.6, 18.3)), FAR = Math.hypot(2.2, 13.3, 16.4), TAN = Math.tan((36.5 * Math.PI) / 360);

/**
 * Страница просмотра: ?state=boss&bg=dark|light|…&scale=1.4&big&scheme=red-green&calm&less&long.
 * fast: готова сразу, не дожидаясь конца появления. live: настоящий бой, __ui.cost() отдаёт цену кадра и число правок страницы.
 */
export function start(t: Tools): void {
  const q = new URLSearchParams(location.search), id = q.get('state') ?? 'fight-full';
  document.body.style.backgroundImage = `url(${q.get('bg') === 'light' ? '/shots/T02/look-1.jpg' : '/references/img/F2-0.jpg'})`;
  const ui = mount([hudCss]);
  ui.look({ scale: Number(q.get('scale') ?? 1), bigText: q.has('big'), scheme: (q.get('scheme') ?? 'plain') as Scheme, calm: q.has('calm'), less: q.has('less') });
  let sim: Sim | null = null, long = q.has('long');
  const log: string[] = [], sound = (n: string): void => { log.push(n); };
  const screens = makeScreens(ui.root, { sound }), notices = makeNotices(ui.root), stage = { quitFails: false } as Stage;
  const host: HudHost = {
    label: (a) => (long ? LONG[a] : '') || NAMES[a] || a, key: (code) => code.replace('Key', '').replace('E', 'У').replace('X', 'Ч'),
    project(x, y, z, out: Point) {
      const me = sim!.hero.actor(), dx = x - me.x, dy = y - 0.9, dz = z - me.z, sin = Math.sin(PITCH), cos = Math.cos(PITCH);
      const depth = FAR - dz * cos - dy * sin, up = dy * cos - dz * sin, k = innerHeight / 2 / TAN / Math.max(0.1, depth);
      out.x = innerWidth / 2 + dx * k; out.y = innerHeight * 0.61 - up * k; out.seen = depth > 0.1;
    },
    send: (c) => sim!.command(c), sound,
    settings: () => log.push('settings'), quit: () => (stage.quitFails ? Promise.reject(new Error('nospace')) : Promise.resolve()),
  };
  const kit = { host, screens, notices };
  const finish = (): void => { void ui.ready.then(() => requestAnimationFrame(() => setTimeout(() => { window.__ready = true; }, q.has('fast') ? 0 : 620))); };

  const bar = document.createElement('div'), pick = document.createElement('select');
  bar.id = 'pick';
  for (const [v, n] of [['kit', 'Набор деталей'], ['kit-paper', 'Набор: вещи'], ['live', 'Живой бой'], ...states.map((s) => [s.id, s.name])]) pick.add(new Option(n, v, false, v === id));
  pick.onchange = () => { q.set('state', pick.value); location.search = q.toString(); };
  bar.append(pick);
  if (!q.has('bare')) document.body.append(bar);

  if (id.startsWith('kit')) { showKit(ui, screens, notices, t, id); window.__ui = { log, screens }; finish(); return; }

  const hud = makeHud(ui.root, kit), state = states.find((s) => s.id === id), spec: RunSpec = { kind: 'campaign', level: '1-1', difficulty: 'dusk', power: 1, seed: 5, conditions: [], ...state?.spec };
  const profile = t.starter(t.newProfile());
  if (spec.kind === 'campaign') profile.beacons.dusk = data.levels[spec.level].number;
  state?.profile?.(profile, t);
  sim = t.createSim(spec, profile, { listeners: [(e: GameEvent) => hud.event(e)] });
  hud.world(sim);
  Object.assign(stage, { t, kit, hud, s: sim, p: profile, emit: (e: GameEvent) => hud.event(e) });
  state?.set(stage);

  const s = sim, input = t.emptyInput();
  let live = id === 'live', last = performance.now(), sum = 0, frames = 0, worst = 0;
  const frame = (now: number): void => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    if (live) { const me = s.hero.actor(); if (me.hp < me.maxHp * 0.3) me.hp = me.maxHp; s.step(t.fightInput(s, input)); }
    const from = performance.now();
    // В неподвижном состоянии находки и строка событий не должны уйти до снимка.
    hud.update(live ? dt : 0);
    const cost = performance.now() - from;
    sum += cost; frames++; worst = Math.max(worst, cost);
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  window.__ui = {
    log, screens, hud, sim, stage,
    /** Самый тесный случай без перезагрузки: крупные надписи, 140% и длинные клавиши. */
    large() { long = true; ui.look({ scale: 1.4, bigText: true }); hud.relabel(); hud.resize(); hud.update(0); },
    /** Живой мир без шагов: спокойный кадр. */
    still(on: boolean) { live = !on; }, reset() { sum = frames = worst = 0; }, cost: () => ({ mean: sum / frames, worst, frames }),
  };
  if (!live) hud.update(0.001);
  finish();
}
