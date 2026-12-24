// Спуск целиком: 50 этажей ботом под сторожем tools/bot, с выходами из игры по дороге. Три потока, у каждого свои этажи.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { makeBot } from '../bot/bot.ts';
import { makeGame } from '../bot/game.ts';
import { makeGuard } from '../bot/guard.ts';
import { makeRoad } from '../bot/road.ts';
import { equipped, readPlan } from '../bot/scene.ts';
import { makeInput, STAY } from '../bot/words.ts';
import type { Op, Turn } from '../bot/words.ts';
import type { Sim } from '../../src/core/api.ts';
import type { GameEvent } from '../../src/core/events.ts';
import { hypot } from '../../src/core/math.ts';
import { data } from '../../src/data/index.ts';
import { startsFor } from '../../src/sim/abyss/rules.ts';

interface Job { from: number; to: number; seed: number }
interface Out { floors: number[]; found: string; deaths: number; seconds: number; rests: number; save: number; crowd: number; }
/** Этаж: 3–4 минуты по GAME, вдвое дольше уже застрял. Выход из игры раз в столько секунд. */
const LONG = 10 * 60, RELOAD = 47;

function dive({ from, to, seed }: Job): Out {
  const plan = readPlan(['scene=camp', 'diff=night', 'bot=medium', `seed=${seed}`, 'min=600', 'twin=20']), g = makeGame(plan, { before: (what, s) => guard.watch.before(what, s), after: (deed) => guard.watch.after(deed) });
  let guard = makeGuard(plan), blind = '';
  const out: Out = { floors: [], found: '', deaths: 0, seconds: 0, rests: 0, save: 0, crowd: 0 };
  // Сильный герой: проверяем этажи, а не баланс.
  const hero = (s: Sim): void => {
    const p = s.w.profile, strong = equipped(200, 14, 'dark', seed);
    Object.assign(p, { beacons: { dusk: 15, night: 15, dark: 14 }, level: 40, bag: strong.bag, worn: strong.worn, chest: [], wagon: [], counters: { 'abyss.best': from }, nextUid: Math.max(p.nextUid ?? 0, strong.nextUid ?? 0) + 100 });
    p.parts.abyss = { records: {}, starts: startsFor(from), next: null };
  };
  hero(g.s);
  g.travel({ kind: 'camp', level: 'camp', difficulty: 'dusk', power: 120, seed, conditions: [] });
  const bot = makeBot('medium', seed, { diff: 'night', until: 15 });
  let events: GameEvent[] = [], world: Sim | null = null, road: ReturnType<typeof makeRoad>, since = 0, start = 0, busy = 0, best = from;

  /** Дойти до спуска и нажать E: сам бот им не пользуется. */
  function leave(s: Sim): Turn | null {
    const d = s.w.props.find((p) => p.def === 'descent'), me = s.hero.actor();
    if (!d || s.hero.inCombat() || s.w.time < busy || s.w.mod.level.rooms.some((r) => r.state === 'fight')) return null;
    if (events.some((e) => e.type === 'denied' && e.what === 'descent')) { busy = s.w.time + 20; return null; }
    if (s.w.hero.useProp === d.id) return { ops: [], input: makeInput(STAY, d.x, d.z, ['use'], s.w.hero.held.use ? [] : ['use']) };
    if (s.w.tick % 10 === 0 || !path.length) { road.sync(); path = road.flood(me) ? road.path(road.cell(d.x, d.z, 2.2), me) : []; }
    while (path.length > 1 && hypot(path[0].x - me.x, path[0].z - me.z) < 0.4) path.shift();
    if (!path.length && hypot(d.x - me.x, d.z - me.z) > 3) return null;
    const to = path[0] ?? d;
    return { ops: [], input: makeInput(road.steer(me.x, me.z, to.x - me.x, to.z - me.z, 0.5), d.x, d.z) };
  }
  let path: { x: number; z: number }[] = [];

  for (let n = 0; !out.found && best <= to && n < 3 * 3600 * 60; n++) {
    const { s } = g, { run } = s.w;
    if (s !== world) { world = s; road = makeRoad(s, null); road.known.fill(1); path = []; busy = 0; }
    let turn = bot.turn(s, events);
    const ops: Op[] = [];
    if (run.kind === 'camp') turn = { ops: n % 30 ? [] : [{ op: 'command', c: { type: 'abyssStart', floor: startsFor(best).at(-1)! } }], input: makeInput(STAY, 0, 0) };
    else if (run.over) ops.push(...(n % 60 ? [] : [{ op: 'command', c: { type: 'goHome' } } as Op]));
    else if (s.w.mod.abyss.rest) { if (n % 30 === 0) ops.push({ op: 'command', c: { type: 'abyssChoice', risk: true } }); }
    else {
      since = bot.goal && !bot.goal.startsWith('look') ? n : since;
      if (n - since > 60 || n - start > 240 * 60) turn = leave(s) ?? turn;
      if (n % (RELOAD * 60) === 0) ops.push({ op: 'reload' });
      if (n - start > LONG * 60) { out.found = `${run.level}: ${LONG} с на этаже, цель «${bot.goal}», комнаты ${s.w.mod.level.rooms.map((r) => r.state).join()}, живы ${s.w.actors.filter((a) => a.team === 'foe' && !a.dead).map((a) => `${a.def} ${a.ai.state} (${a.x.toFixed(1)}, ${a.z.toFixed(1)})`).join('; ')}, герой (${s.hero.actor().x.toFixed(1)}, ${s.hero.actor().z.toFixed(1)})`; break; }
    }
    turn = { ...turn, ops: [...turn.ops.filter((o) => run.kind === 'camp' || o.op !== 'command' || o.c.type !== 'goHome'), ...ops] };
    guard.before(s, turn, n);
    try { g.play(turn); } catch (e) { out.found = guard.early?.what ?? (e as Error).stack!; break; }
    events = [...g.events];
    let f = guard.after(g.s, events, n);
    // Ложные тревоги сторожа: замах Тишины у врага, погибшего в том же шаге (прибавок у него уже нет), заряд за стража, снесённого при Сквозняке одним ударом, горящий след уже погибшего элитного (сколько у него было здоровья, уже не спросить), и десять секунд ходьбы по мелкой воде.
    const me = s.hero.actor();
    // Скорость босса задаёт его автор и проверяют прогоны tools/bot: здесь важны этажи.
    const early = (f?.kind === 'speed' && Object.keys(data.bosses).some((id) => f!.what.startsWith(`${id} идёт`))) || (f?.kind === 'damage' && f.what.startsWith('elite.fire-trail') && events.some((e) => e.type === 'hit' && e.tag === 'elite.fire-trail' && !s.actor(e.source))) || (f?.kind === 'cooldown' && f.what.startsWith('заряд') && events.some((e) => e.type === 'kill' && e.rank === 'guard')) || (f?.kind === 'speed' && ((f.what.includes('замах') && run.conditions.includes('silence')) || (f.what.includes('hero за') && s.nav.ground(me.x, me.z) === 'shallow')));
    // Новый сторож не видел начала боёв этого этажа: о них до следующего не судит.
    if (early || (f?.kind === 'room' && blind === g.s.w.run.level)) { blind = g.s.w.run.level; f = null; guard = makeGuard(plan); }
    if (f) out.found = `${f.kind}: ${f.what} (${run.level}, ${run.conditions.join()}, ход ${n})`;
    for (const e of events) {
      if (e.type === 'runOver' && e.result !== 'win') out.deaths++;
      if (e.type === 'cue' && e.id === 'abyss.rest') out.rests++;
      if (e.type !== 'travel') continue;
      if (run.kind === 'abyss') { const floor = Number(run.level.slice(6)); if (!run.over && !out.floors.includes(floor)) out.floors.push(floor); best = Math.max(best, floor + (run.over ? 0 : 1)); }
      start = since = n;
      out.save = Math.max(out.save, g.s.save().length);
    }
    out.crowd = Math.max(out.crowd, g.s.w.actors.length + g.s.w.zones.length + g.s.w.shots.length);
    out.seconds = n / 60;
  }
  return out;
}

if (!isMainThread && (workerData as { dive?: Job } | null)?.dive) parentPort!.postMessage(dive((workerData as { dive: Job }).dive));
else {
  test('50 этажей ботом: никто не застрял, миры не растут, загрузка посреди этажа ничего не меняет', { timeout: 600_000 }, async (t) => {
    const jobs: Job[] = [{ from: 1, to: 20, seed: 1 }, { from: 21, to: 40, seed: 2 }, { from: 41, to: 50, seed: 3 }];
    const all = await Promise.all(jobs.map((job) => new Promise<Out>((done, fail) => { new Worker(new URL(import.meta.url), { workerData: { dive: job } }).on('message', done).on('error', fail); })));
    all.forEach((o) => t.diagnostic(JSON.stringify(o)));
    assert.deepEqual(all.map((o) => o.found), ['', '', '']);
    assert.deepEqual([...new Set(all.flatMap((o) => o.floors))].sort((a, b) => a - b), Array.from({ length: 50 }, (_, i) => i + 1));
    for (const o of all) assert.ok(o.save < 1_500_000 && o.crowd < 400, `запись ${o.save} знаков, в мире ${o.crowd}`);
  });
}
