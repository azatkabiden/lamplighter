import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import type { Content } from '../../core/api.ts';
import { blow } from '../../core/make.ts';
import { hypot } from '../../core/math.ts';
import type { Actor } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import type { FoeDef } from '../../data/types.ts';
import { emptyInput } from '../examples/fight.ts';
import { loadSim } from '../sim.ts';
import { LOST, trapped } from './lost.ts';
import { mindOf } from './mind.ts';
import type { Mind } from './mind.ts';
import { EYE, watched } from './view.ts';
import { CHEST, DISTANCE, FOV, PITCH, foe, of, probe, run, standIns, strike, until, visible, wall, winding, zones } from './probe.test.ts';
import type { Probe } from './probe.test.ts';

const near = (a: number, b: number, e = 0.03): boolean => Math.abs(a - b) <= e;
const mind = (p: Probe, a: Actor): Mind => p.s.w.mod.ai.minds[a.id];
const cue = (p: Probe, id: string): number => of(p, 'cue').filter((e) => e.id === id).length;
/** Арена без камней. */
const field = (...a: Parameters<typeof probe>): Probe => { const p = probe(...a); p.s.map.walls.length = 0; p.s.w.navVersion++; return p; };
/** Загон из низких стен. */
const pen = (p: Probe, x: number, z: number, r: number): void => { for (const [a, b, c, d] of [[-r, -r, r, -r], [r, -r, r, r], [r, r, -r, r], [-r, r, -r, -r]]) wall(p, x + a, z + b, x + c, z + d, true); };

// ───────────── Что видит игрок

test('глаз камеры в sim тот же, что в src/view/camera', () => {
  const text = readFileSync(new URL('../../view/camera/index.ts', import.meta.url), 'utf8');
  for (const line of ['PITCH = Math.atan2(14.2 - 1.45, Math.hypot(2.6, 18.3));', 'FOV = 36.5;', 'CHEST = 0.9;', 'DISTANCE = Math.hypot(2.7 - 0.5, 14.2 - CHEST, 16 + 0.4);']) assert.ok(text.includes(`export const ${line}`), `камера изменилась: ${line} Поправить probe.test.ts и view.ts`);
  assert.ok(near((PITCH * 180) / Math.PI, 34.6, 0.05) && FOV === 36.5);
  assert.ok(near(EYE.up, CHEST + DISTANCE * Math.sin(PITCH), 0.01) && near(EYE.back, DISTANCE * Math.cos(PITCH), 0.01), JSON.stringify(EYE));
});

test('на виду: место сбоку от стены видно, хотя от героя закрыто; прямо за стеной от камеры не видно', () => {
  const p = field();
  wall(p, 4, -6, 4, 6);
  assert.ok(p.s.nav.ray(0, 0, 7, 0, false) < 1 && watched(p.s, 7, 0), 'стена между героем и местом игроку не мешает');
  wall(p, -8, -4, -2, -4);
  assert.ok(!watched(p.s, -5, -5) && !visible(p.s, -5, -5), 'впритык за стеной');
  assert.ok(watched(p.s, -5, -9), 'дальше луч к камере уже выше стены');
  // Всё, что игрок видит по настоящей перспективе, каркас тоже считает видимым.
  for (let x = -30; x <= 30; x++) for (let z = -30; z <= 20; z++) if (visible(p.s, x, z)) assert.ok(watched(p.s, x, z), `(${x}; ${z})`);
});

test('собирается за кадром, хотя в кадре место ближе', () => {
  const p = probe();
  pen(p, 6, 0, 3);
  const a = foe(p, 'shoroh', 6, 0);
  assert.ok(until(p, () => cue(p, 'foe.gather') > 0, 25));
  assert.ok(!visible(p.s, a.x, a.z), `(${a.x}; ${a.z})`);
});

test('30 с не бил и на виду: сначала уходит из кадра, рассыпается уже невидимым', () => {
  const p = probe(), a = foe(p, 'shoroh', 5, 0);
  a.restUntil = 1e9;
  let seen = true;
  assert.ok(until(p, () => { mind(p, a).missed = 1; if (a.ai.state === 'scatter') return true; seen = visible(p.s, a.x, a.z); return false; }, 45));
  assert.ok(p.s.w.time > LOST.watched && !seen, `${p.s.w.time}`);
});

test('уйти из кадра не вышло: срок даётся один раз, потом рассыпается на виду', () => {
  const p = field(), a = foe(p, 'shoroh', 5, 0);
  a.restUntil = 1e9; a.speed = 0;
  const starts = new Set<number>();
  assert.ok(until(p, () => { if (a.ai.state === 'scatter') return true; const m = mind(p, a); m.missed = 1; if (m.hideAt) starts.add(m.hideAt); return false; }, 60), 'рассыпался');
  assert.equal(starts.size, 1);
  assert.ok(near(p.s.w.time - [...starts][0], LOST.hide, 0.05), `${p.s.w.time - [...starts][0]}`);
});

test('ушёл из кадра, а герой пришёл следом: гонится дальше, а не рассыпается перед ним по старому сроку', () => {
  const p = field(), a = foe(p, 'shoroh', 5, 0);
  a.restUntil = 1e9;
  assert.ok(until(p, () => { const m = mind(p, a); m.missed = 1; return !!m.hideAt && hypot(m.way!.x - a.x, m.way!.z - a.z) < 1; }, 45));
  p.s.place(p.me, a.x + 5, a.z);
  // Застрявшим не считается: видит героя и бил не так давно.
  run(p, LOST.hide + 1, () => { const m = mind(p, a); m.missed = 1; m.struckAt = p.s.w.time - LOST.scatter - 1; });
  assert.equal(cue(p, 'foe.scatter'), 0);
  assert.equal(mind(p, a).hideAt, 0);
});

test('спрятаться негде: кто гонится свободно, перед героем не рассыпается, а застрявший рассыпается', () => {
  const p = field(), a = foe(p, 'shoroh', 0, -8);
  a.restUntil = 1e9;
  // Герой всё время на 8 м ближе к камере: до края кадра дальше, чем враг ищет укрытие.
  const long = (stuck: number): void => { p.s.place(a, 0, -8); p.s.place(p.me, 0, 0); a.move.stuck = stuck; const m = mind(p, a); if (m) { m.missed = 1; m.struckAt = p.s.w.time - LOST.watched - 1; } };
  run(p, 15, () => long(0));
  assert.equal(cue(p, 'foe.scatter'), 0);
  assert.equal(mind(p, a).hideAt, 0);
  assert.ok(until(p, () => { if (a.ai.state === 'chase') long(LOST.jam + 1); return cue(p, 'foe.scatter') > 0; }, 2));
});

test('мелькнувшее между ними дерево не забор: увидел героя, и счёт заново', () => {
  const p = field(), a = foe(p, 'shoroh', 5, 0), m = mind(p, a) ?? mindOf(p.s, a);
  p.s.w.time = 100;
  m.struckAt = 100 - LOST.fence - 1;
  m.blindAt = 100 - LOST.blind / 2;
  assert.ok(!trapped(p.s, a, m, p.me));
  m.blindAt = 100 - LOST.blind - 0.1;
  assert.ok(trapped(p.s, a, m, p.me));
});

test('другого места, кроме как на виду, нет: ждёт угольками весь срок и только потом собирается', () => {
  const p = field();
  // Снаружи загона не дойти, внутри всё видно.
  pen(p, 0, 0, 9);
  const a = foe(p, 'shoroh', 6, 0);
  run(p, 0.1);
  a.ai.state = 'scatter'; a.ai.since = p.s.w.time;
  mind(p, a).way = { x: 7, z: 0, until: 0, next: 0, home: false };
  const from = p.s.w.time;
  assert.ok(until(p, () => cue(p, 'foe.gather') > 0, 10));
  assert.ok(near(p.s.w.time - from, LOST.gone + LOST.wait, 0.05), `${p.s.w.time - from}`);
});

test('идёт домой на глазах: не рассыпается, пока может идти', () => {
  for (const hidden of [false, true]) {
    const p = probe(), a = foe(p, 'schitnik', hidden ? 24 : 8, 0, 'home');
    a.ai.homeX = a.x; a.ai.homeZ = -6; a.speed = 0.3;
    // Герой невидим: иначе враг вернётся в бой.
    let at = 0;
    run(p, 20, () => { p.me.hidden = true; if (!at && a.ai.state === 'scatter') at = p.s.w.time; });
    if (hidden) assert.ok(near(at, LOST.scatter, 0.2), `за кадром: ${at}`); else assert.equal(at, 0);
  }
});

test('мечется за забором: рассыпается не раньше 13 с без удара', () => {
  const p = probe();
  wall(p, 3, -9, 3, 9, true);
  const a = foe(p, 'shoroh', 5, 0);
  a.speed = 0.4;
  let left = 0;
  run(p, 20, () => { if (!left && (mind(p, a)?.hideAt || a.ai.state === 'scatter')) left = p.s.w.time; });
  assert.ok(left >= LOST.fence - 0.05 && left < LOST.fence + 1.5, `${left}`);
});

test('герой на острове: дойти неоткуда, идёт домой, а не появляется кругами', () => {
  const p = probe();
  pen(p, 0, 0, 3);
  const a = foe(p, 'shoroh', 7, 0);
  assert.ok(until(p, () => a.ai.state === 'home', 25));
  assert.equal(cue(p, 'foe.scatter'), 0);
});

test('тяжёлый не пролезает в щель: с третьего раза появляется там, откуда достанет, и бьёт', () => {
  const p = field({ extra: [standIns()] });
  // Комната героя с проходом шириной 1,4 м справа: герой пройдёт, Каменщик шириной 1,5 м нет. Снаружи мест больше, но внутри есть.
  for (const [x, z, x2, z2] of [[-12, -5, 5, -5], [-12, 5, 5, 5], [-12, -5, -12, 5], [5, -5, 5, -1.1], [5, 1.1, 5, 5]]) wall(p, x, z, x2, z2);
  const a = foe(p, 'kamenschik', 9, 3);
  run(p, 90);
  assert.ok(of(p, 'windup').some((e) => e.actor === a.id), 'ударил');
  assert.ok(cue(p, 'foe.scatter') <= 3, `рассыпаний ${cue(p, 'foe.scatter')}`);
});

test('поддержка рядом с героем не считается отставшей', () => {
  const p = field();
  foe(p, 'svechkoduv', 5, 0);
  let n = 0;
  // Герой то и дело отходит: поддержка догоняет, сама она не бьёт никогда.
  run(p, 60, () => { if (n++ % 360 === 0) p.s.place(p.me, n % 720 < 360 ? -9 : 9, 0); });
  assert.equal(cue(p, 'foe.scatter'), 0);
});

// ───────────── Очередь

test('голодный ускоряется, но бегущего героя не догоняет; быстрый своей скорости не теряет', () => {
  for (const def of ['shoroh', 'schitnik', 'letuchka']) {
    const p = probe({ extra: [standIns()] }), a = foe(p, def, -4, 0), i = emptyInput();
    p.s.place(p.me, -9, 0); p.s.place(a, -17.5, 0);
    run(p, 0.1);
    mind(p, a).struckAt = p.s.w.time - 10;
    let top = 0;
    const gap = p.me.x - a.x;
    i.moveX = 1;
    for (let n = 0; n < 240; n++) { p.me.hp = p.me.maxHp; mind(p, a).turn = p.s.w.time + 1; mind(p, a).seat = 'melee'; p.s.step(i); if (n > 20 && n < 60) top = Math.max(top, hypot(a.vx, a.vz)); }
    const speed = data.foes[def].speed, want = Math.max(speed, Math.min(speed * 1.3, 4.9));
    assert.ok(near(top, want, 0.05), `${def}: ${top} вместо ${want}`);
    if (def !== 'letuchka') assert.ok(p.me.x - a.x > gap, `${def} отстал`);
  }
});

test('сбитый не бьёт полсекунды', () => {
  const p = probe(), a = winding(p, 'shoroh');
  a.hp = a.maxHp = 1e6;
  strike(p, a);
  const at = p.s.w.time;
  assert.ok(!a.action && until(p, () => !!a.action, 5));
  assert.ok(p.s.w.time - at >= 0.5 - 1 / 60, `${p.s.w.time - at}`);
});

test('не дошёл четыре раза подряд: в конец очереди, до того место прежнее', () => {
  const p = probe();
  wall(p, 2.6, -14, 2.6, 14, true);
  const a = foe(p, 'shoroh', 4, 0);
  run(p, 0.2);
  const m = mind(p, a);
  m.since = m.struckAt = 0.01;
  for (let n = 1; n <= 4; n++) {
    m.turn = p.s.w.time - 0.001; m.seat = 'melee'; m.want = 0.01;
    p.s.step(emptyInput());
    assert.equal(m.missed, n);
    assert.ok(n < 4 ? m.since === 0.01 : near(m.since, p.s.w.time, 0.05), `${n}: ${m.since}`);
  }
});

test('связка держит своё место: второй удар идёт сразу, хотя в очереди ждут, и бьют не больше трёх', () => {
  const p = probe({ extra: [standIns()] }), all = [0, 1, 2, 3, 4, 5, 6].map((k) => foe(p, 'ledorub', 4 * Math.cos(k), 4 * Math.sin(k)));
  let top = 0;
  run(p, 25, () => { top = Math.max(top, all.filter((a) => a.action).length); });
  for (const a of all) {
    const mine = p.log.filter((l) => l.e.type === 'windup' && l.e.actor === a.id).map((l) => ({ t: l.t, id: (l.e as { id: string }).id }));
    mine.forEach((it, i) => { if (it.id === 'ledorub.lunge' && i < mine.length - 1) assert.ok(mine[i + 1].id === 'ledorub.second' && mine[i + 1].t - it.t < 0.6, `${a.id}: после ${it.t}`); });
    assert.ok(mine.length > 2);
  }
  assert.equal(top, 3);
});

test('два удара разной длины: бьёт обоими, коротким подходя на его длину', () => {
  const row: FoeDef = { ...data.foes.schitnik, id: 'both', attacks: ['both.long', 'both.short'], numbers: {} };
  const hit = (len: number) => ({ windup: 0.4, tail: 0.3, seat: 'melee' as const, warn: { kind: 'line' as const, len, w: 1 }, blow: blow({ tag: 'both', base: 5 }) });
  data.foes.both = row;
  try {
    const p = probe({ extra: [{ mobs: { both: {} }, attacks: { 'both.long': hit(5), 'both.short': hit(1.8) } }] });
    foe(p, 'both', 6, 0);
    const from: Record<string, number[]> = { 'both.long': [], 'both.short': [] };
    run(p, 60, () => { for (const e of p.s.events) if (e.type === 'windup') from[e.id].push(hypot(e.x - p.me.x, e.z - p.me.z)); });
    assert.ok(from['both.long'].length > 5 && from['both.short'].length > 5, JSON.stringify([from['both.long'].length, from['both.short'].length]));
    assert.ok(from['both.short'].every((d) => d <= 1.8 + p.me.r));
    assert.equal(of(p, 'hit').length, from['both.long'].length + from['both.short'].length, 'каждый удар по стоящему попал');
  } finally { delete data.foes.both; }
});

test('кто-то не может пробиться: сытые отходят от героя', () => {
  for (const missed of [0, 2]) {
    const p = probe(), a = foe(p, 'schitnik', 4, 0), b = foe(p, 'schitnik', 8, 0);
    let far = 0;
    run(p, 3, () => {
      Object.assign(mind(p, a), { struckAt: p.s.w.time - 1, missed: 0 });
      // Второй стоит на месте и ждёт: видно только, как поступит первый.
      Object.assign(mind(p, b), { struckAt: p.s.w.time - 5, missed, seat: 'melee' });
      a.restUntil = b.restUntil = p.s.w.time + 1;
      p.s.place(b, 8, 0);
      far = Math.max(far, hypot(a.x, a.z));
    });
    assert.ok(missed ? far > 6.5 : far < 5.8, `${missed}: ${far}`);
  }
});

test('кто-то не может пробиться: недавно бивший права на удар не получает', () => {
  for (const jammed of [false, true]) {
    const p = field();
    run(p, 10);
    const a = foe(p, 'schitnik', 4, 0), b = foe(p, 'schitnik', 8, 0);
    let turn = false;
    a.restUntil = p.s.w.time + 0.1;
    // Пока отдыхает, в очередь не встаёт: к первому запросу расстановка уже готова.
    run(p, 1, () => {
      mind(p, a).struckAt = p.s.w.time - 3;
      mind(p, b).struckAt = p.s.w.time - (jammed ? 7 : 1);
      b.restUntil = p.s.w.time + 1;
      turn ||= mind(p, a).turn > 0 || !!a.action;
    });
    assert.equal(turn, !jammed);
  }
});

test('право на удар есть, но стоит за краем кадра: входит и бьёт, а не загораживает место', () => {
  const p = probe({ extra: [standIns()] }), a = foe(p, 'rogach', 0, 6.7);
  run(p, 0.1);
  Object.assign(mind(p, a), { turn: p.s.w.time + 3, seat: 'melee', want: 0.01 });
  assert.ok(until(p, () => !!a.action, 4), `(${a.x}; ${a.z})`);
});

// ───────────── Удар и эхо

test('удар в точку у героя: стена между врагом и зоной не помеха', () => {
  const lob: Content = { attacks: { lob: { windup: 0.5, tail: 0.3, seat: 'melee', warn: { r: 2 }, atTarget: true, blow: blow({ tag: 'lob', base: 5 }) } } };
  const p = probe({ extra: [lob] }), a = foe(p, 'schitnik', 6, 0);
  assert.ok(p.s.ai.attack(a, 'lob'));
  run(p, 0.2);
  wall(p, 3, -4, 3, 4);
  run(p, 0.6);
  assert.ok(of(p, 'hit').some((e) => e.target === p.me.id));
});

test('герой наполовину за углом: удар попадает; спрятался целиком: нет', () => {
  for (const [edge, struck] of [[0.05, true], [0.8, false]] as const) {
    const p = probe(), a = foe(p, 'schitnik', 1.8, 0);
    a.face = Math.PI;
    assert.ok(p.s.ai.attack(a, 'schitnik.push'));
    run(p, 0.2);
    // Стена радиусом 0,1 кончается у самой середины героя или чуть дальше.
    p.s.map.walls.push({ x: 0.9, z: -4, x2: 0.9, z2: edge - 0.1, r: 0.1, low: false });
    p.s.w.navVersion++;
    assert.ok(p.s.nav.ray(a.x, a.z, 0, 0, true) < 1, 'середина закрыта');
    assert.ok(until(p, () => a.action?.phase === 'tail'));
    assert.equal(of(p, 'hit').some((e) => e.target === p.me.id), struck, `${edge}`);
  }
});

test('продолжение вылазки гасит и эхо, которое уже идёт', () => {
  let stopped = 0;
  const slow: Content = { attacks: { slow: { windup: 2, tail: 0.3, seat: 'melee', warn: { r: 3 }, blow: blow({ tag: 'slow', base: 5 }), cancel() { stopped++; } } } };
  const p = probe({ extra: [slow] }), a = foe(p, 'schitnik', 1.8, 0);
  assert.ok(p.s.ai.attack(a, 'slow'));
  p.s.ai.repeat(a, a.action!, 0.1);
  run(p, 0.4);
  assert.equal(p.s.w.mod.ai.echoes[0].go, 1);
  assert.equal(zones(p, a).length, 2);
  const s = loadSim(p.s.save(), { resume: true, extra: [slow] });
  assert.equal(stopped, 2, 'сорваны оба замаха');
  assert.ok(!s.w.mod.ai.echoes.length && !s.w.zones.some((z) => z.owner === a.id && z.hitAt > 0 && !z.dead));
});

test('стрелок, зажатый героем в угол, уходит вбок, а не стоит столбом', () => {
  for (const half of [0.5, 0.7, 0.9]) {
    const p = field(), end = 4;
    for (const side of [1, -1]) wall(p, end, 0, end - 12 * Math.cos(half), side * 12 * Math.sin(half));
    const a = foe(p, 'svechkoduv', 2.2, 0.1);
    a.hp = a.maxHp = 1e9;
    let still = 0, most = 0, x = a.x, z = a.z;
    run(p, 10, () => { still = !a.action && hypot(a.x - x, a.z - z) < 0.002 ? still + 1 : 0; most = Math.max(most, still); x = a.x; z = a.z; });
    assert.ok(most < 60, `угол ${half}: стоял ${most / 60} с`);
  }
});

test('проход занял стоящий сосед, а вбок стены: враг обходит его наискось, а не стоит столбом', () => {
  const p = field(), end = 3.4;
  for (const side of [1, -1]) wall(p, end, 0, end - 6 * Math.cos(1.1), side * 6 * Math.sin(1.1));
  const a = foe(p, 'shoroh', 2.6, 0), plug = foe(p, 'schitnik', 1.5, 0);
  for (const it of [a, plug, p.me]) it.hp = it.maxHp = 1e9;
  plug.speed = 0;
  let x = a.x, z = a.z, since = 0, longest = 0;
  run(p, 10, () => {
    plug.action = null;
    if (a.action || hypot(a.x - x, a.z - z) > 0.05) { x = a.x; z = a.z; since = 0; } else longest = Math.max(longest, ++since / 60);
  });
  assert.ok(longest < 2.5, `стоял ${longest.toFixed(1)} с`);
});

test('трое бьют, а четвёртый с правом на удар уже рядом: ждёт места на ходу, а не столбом', () => {
  const p = probe(), busy = [foe(p, 'shoroh', -1.2, 0.8), foe(p, 'shoroh', -1.2, -0.8), foe(p, 'shoroh', -1.6, 0)];
  assert.ok(until(p, () => busy.every((a) => { if (a.action) a.action.t = 0; return a.action; })));
  const me = foe(p, 'schitnik', 1.8, 0);
  let x = me.x, z = me.z, since = 0, longest = 0;
  run(p, 9, () => {
    for (const a of busy) if (a.action) a.action.t = 0;
    if (hypot(me.x - x, me.z - z) > 0.05) { x = me.x; z = me.z; since = 0; } else longest = Math.max(longest, ++since / 60);
  });
  assert.equal(me.action, null);
  assert.ok(longest < 1, `стоял ${longest.toFixed(1)} с`);
});
