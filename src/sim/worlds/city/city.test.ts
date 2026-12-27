import assert from 'node:assert/strict';
import { test } from 'node:test';
import { blow } from '../../../core/make.ts';
import { data } from '../../../data/index.ts';
import { foe, of, run, until, type Probe } from '../../ai/probe.test.ts';
import { emptyInput } from '../../examples/fight.ts';
import { campaign, clear, field, gate, ground, push, put, same } from '../common/place.test.ts';
import { aimOf, LONG, REST, WARN } from './hand.ts';
import { IGNAT } from './ignat.ts';
import { GATE, OMEN } from './portals.ts';
import { TRAM } from './tram.ts';
import { ECHO } from './windows.ts';

const N = data.worlds.city.numbers, C = data.worlds.mines.numbers;
/** Hit n times in a row without moving. */
function combo(p: Probe, n: number): void {
  const i = emptyInput(); i.aimX = p.me.x + 3; i.aimZ = p.me.z;
  i.held.melee = true; i.pressed = ['melee'];
  for (let k = 0; k < n;) { p.s.step(i); i.pressed = []; for (const e of p.s.events) if (e.type === 'touch' && e.actor === p.me.id) k++; }
}
const echo = (p: Probe) => p.s.w.zones.find((z) => z.def === ECHO && !z.dead);
const hurts = (p: Probe): number => of(p, 'hit').filter((e) => e.tag === ECHO && e.target === p.me.id).length;
const heal = (p: Probe): void => { p.me.hp = p.me.maxHp; };

test('living shadow: after 1.5 s repeats the last combo hit at the same spot, hurts the hero, no foes', () => {
  const p = field('city'), { s, me } = p, a = foe(p, 'shieldbearer', me.x + 1.2, me.z, 'boss');
  a.speed = 0; a.hp = a.maxHp = 1e6;
  combo(p, 3);
  const at = s.w.time, x = me.x, z = me.z;
  assert.ok(until(p, () => !!echo(p), 2));
  const e = echo(p)!, hp = a.hp;
  assert.ok(Math.abs(e.x - x) < 0.3 && Math.abs(e.z - z) < 0.3 && Math.abs(e.hitAt - at - N.shadowDelay) < 0.05, `${e.hitAt - at}`);
  assert.ok(e.hitAt - s.w.time > 0.4, 'visible in advance');
  s.place(me, a.x + 0.4, a.z + 0.4);
  same(p, 0.2);
  assert.ok(until(p, () => hurts(p) === 1, 2));
  assert.equal(a.hp, hp);
  // Stepped away: not hit.
  heal(p);
  combo(p, 3);
  s.place(me, me.x - 8, me.z);
  run(p, 3);
  assert.equal(hurts(p), 1);
});
test('living shadow: at most once per 2 s, and an abandoned combo counts too', () => {
  const p = field('city');
  combo(p, 1);
  assert.ok(until(p, () => !!echo(p), 1.5), 'one-hit combo');
  run(p, 2);
  p.log.length = 0;
  combo(p, 12);
  run(p, 2);
  const t = p.log.filter((l) => l.e.type === 'cue' && l.e.id === ECHO).map((l) => l.t);
  assert.ok(t.length >= 2);
  for (let i = 1; i < t.length; i++) assert.ok(t[i] - t[i - 1] >= N.shadowEvery - 0.35, `${t[i] - t[i - 1]}`);
});

test('window: E for 1 s or flash, 20 s; in its light no shadow, foes hit 15% weaker', () => {
  let w!: ReturnType<typeof put>;
  const p = field('city', (q) => { w = put(q, 'city.window', 0, 0, { r: 0.5 }); }), { s, me } = p, a = foe(p, 'shieldbearer', 0, 9, 'boss');
  a.speed = 0;
  const bite = blow({ tag: 'test', scale: 'raw', base: 20 }), hit = (): number => { me.safeUntil = 0; heal(p); return s.combat.hit(me, bite, { source: a.id, team: 'foe', x: a.x, z: a.z }); };
  s.place(me, 1.4, 0);
  run(p, 0.1);
  const full = hit();
  push(p, 0.5);
  same(p, 0.2);
  assert.equal(w.state, 'idle');
  push(p, N.hold + 0.1);
  assert.equal(w.state, 'lit');
  const from = s.w.time;
  assert.ok(Math.abs(hit() / full - (1 - N.windowWeaken)) < 0.01, `${hit() / full}`);
  combo(p, 3);
  run(p, 2.5);
  assert.equal(of(p, 'cue').filter((e) => e.id === ECHO).length, 0);
  // The shadow already stood, and the hero ran into light.
  s.place(me, 12, 0);
  combo(p, 3);
  assert.ok(until(p, () => !!echo(p), 2));
  s.place(me, 1.4, 0);
  run(p, 0.1);
  assert.equal(echo(p), undefined);
  same(p, 1);
  assert.ok(until(p, () => w.state === 'idle', 20) && Math.abs(s.w.time - from - N.windowTime) < 0.3, `${s.w.time - from}`);
  run(p, 0.05);
  assert.ok(Math.abs(hit() - full) < 0.01);
  s.reg.props['city.window'].hit!(s, w, { blow: blow({ tag: 'x', kind: 'flash' }), source: me.id } as never);
  assert.equal(w.state, 'lit');
});

const tramOf = (p: Probe) => p.s.w.platforms.find((q) => q.def === TRAM)!;
test('tram: stands when dark, with light rides 40 s with combat; save on the way', () => {
  let l!: ReturnType<typeof put>, r!: typeof l;
  const p = field('city', (q) => { q.s.level.platform({ def: 'tram', hw: 3, hd: 1.4, path: [{ x: -14, z: 0 }, { x: 14, z: 0 }] }); l = put(q, 'city.tram-light', -14, 3, { r: 0.5 }); r = put(q, 'city.tram-light', 14, 3, { r: 0.5 }); }, [ground('rail', 0, 0, 16, 0.85)]), { s, me } = p;
  const { kind, level } = s.w.run;
  campaign(p, '5-1');
  s.place(me, -14, 0);
  run(p, 3);
  assert.equal(tramOf(p).moving, false);
  s.place(me, -14, 1.9);
  push(p, 0.8);
  assert.deepEqual([l.state, r.state], ['lit', 'lit']);
  s.place(me, -14, 0);
  assert.ok(until(p, () => tramOf(p).moving, 2));
  const from = s.w.time;
  assert.ok(until(p, () => of(p, 'cue').some((e) => e.id === 'city.climb'), 8));
  Object.assign(s.w.run, { kind, level });
  same(p, 3);
  campaign(p, '5-1');
  assert.ok(until(p, () => { clear(p); return !!tramOf(p).data.done; }, 50) && Math.abs(s.w.time - from - 40) < 1, `${s.w.time - from}`);
  assert.ok(me.x > 10);
});

test('clock hand: the quarter shows in advance, knocks everyone in it once, the next is safe', () => {
  let h!: ReturnType<typeof put>;
  const p = field('city', (q) => { h = put(q, 'city.hand', 0, 0, { r: 0.6, face: Math.PI / 2 }); }), { s, me } = p;
  assert.ok(Math.abs(aimOf(h)) < 1e-9);
  s.place(me, 4, 4);
  const inside = foe(p, 'rustle', 2, 5, 'boss'), out = foe(p, 'rustle', -4, 4, 'boss');
  for (const a of [inside, out]) { a.speed = 0; a.hp = a.maxHp = 1000; }
  assert.ok(until(p, () => h.state === 'hot', REST + 1));
  const z = s.w.zones.find((q) => q.def === 'warn')!, t = s.w.time;
  assert.ok(z.shape.kind === 'sector' && z.shape.r > LONG && Math.abs(z.face - Math.PI / 4) < 1e-9);
  assert.ok(until(p, () => h.state === 'run', 3) && s.w.time - t >= WARN - 0.05);
  same(p, 0.3);
  let low = me.maxHp;
  for (let n = 0; n < 90; n++) { s.step(emptyInput()); low = Math.min(low, me.hp); }
  assert.ok(Math.abs(1 - low / me.maxHp - C.cartHero) < 0.02, `${1 - low / me.maxHp}`);
  assert.ok(Math.abs(1 - inside.hp / 1000 - C.cartFoe) < 0.01, `${inside.hp}`);
  assert.equal(out.hp, 1000);
  assert.ok(Math.abs(aimOf(h) - Math.PI / 2) < 1e-6 && h.state === 'idle');
  s.place(me, 40, 0);
  run(p, REST * 3);
  assert.equal(h.state, 'idle', 'stands without the hero');
});

test('frames: one is lit, its foes come out, then the next; after the fourth the gate is open', () => {
  const kinds = ['pass', 'forest', 'mines', 'swamp'], list: Record<string, ReturnType<typeof put>> = {};
  const p = field('city', (q) => { kinds.forEach((k, i) => { list[k] = put(q, `city.portal.${k}`, i * 12, 0, { r: 1.2, face: Math.PI / 2 }); }); gate(q, GATE, 10, 14); }), { s, me } = p, shut = (): boolean => s.w.walls.some((w) => w.def === GATE && !w.dead);
  const { kind, level } = s.w.run;
  campaign(p, '5-3');
  for (const k of ['forest', 'swamp', 'mines', 'pass']) {
    assert.deepEqual(Object.values(list).filter((q) => q.state === 'lit'), [list[k]]);
    assert.ok(shut());
    s.place(me, list[k].x, 4);
    p.log.length = 0;
    run(p, OMEN * 0.5);
    assert.equal(s.w.actors.length, 1, 'rumble first');
    if (k === 'swamp') { Object.assign(s.w.run, { kind, level }); same(p, 0.3); campaign(p, '5-3'); run(p, 1); } else run(p, OMEN);
    const crew = s.w.actors.filter((a) => a !== me && !a.dead);
    assert.ok(crew.length >= 4);
    assert.ok(crew.every((a) => data.worlds[k as 'pass'].foes.includes(a.def)), crew.map((a) => a.def).join());
    assert.equal(list[k].state, 'lit', 'lit while the fight goes');
    clear(p);
    run(p, 0.3);
    clear(p);
    run(p, 0.3);
    assert.equal(list[k].state, 'done');
  }
  assert.ok(!shut());
});

test('Ignat: speaks when approached and when the frames go out, then leaves; absent in the Abyss and after the finale', () => {
  const said = (p: Probe): string[] => of(p, 'say').map((e) => `${e.id}.${e.who}`), at = (p: Probe) => p.s.w.props.find((q) => q.def === IGNAT && !q.dead);
  const p = field('city', (q) => { campaign(q, '5-3'); put(q, IGNAT, 20, 0); put(q, 'city.portal.forest', 20, 4, { r: 1.2 }); }), { s, me } = p, frame = s.w.props.find((q) => q.def === 'city.portal.forest')!;
  s.place(me, 0, 0);
  run(p, 0.5);
  assert.deepEqual(said(p), [], 'silent from afar');
  s.place(me, 10, 0);
  run(p, 1);
  assert.deepEqual(said(p), ['tower.snuffer']);
  s.level.setProp(frame, 'done');
  run(p, 1);
  assert.deepEqual(said(p), ['tower.snuffer', 'climb.snuffer']);
  assert.ok(at(p));
  run(p, 4);
  assert.ok(!at(p) && of(p, 'cue').some((e) => e.id === 'city.ignat.gone'));
  const deep = field('city', (q) => { put(q, IGNAT, 4, 0); });
  run(deep, 0.2);
  assert.ok(!at(deep) && !said(deep).length, 'not the campaign');
  const later = field('city', (q) => { campaign(q, '5-3'); q.s.w.profile.unlocked.push('person:ignat'); put(q, IGNAT, 4, 0); });
  run(later, 0.2);
  assert.ok(!at(later) && !said(later).length, 'already at the campfire');
});
