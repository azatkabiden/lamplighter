// What to show: each effect in its own small scene of real combat.
import { blow } from '../src/core/make.ts';
import type { Actor, StatusId } from '../src/core/types.ts';
import { makeItem } from '../src/sim/loot/index.ts';
import type { Play, Scene } from './fx-stage.ts';

const plain = (o: object = {}): ReturnType<typeof blow> => blow({ tag: 'try', scale: 'raw', base: 27, critBonus: -1, ...o });
const strike = (p: Play, a: Actor, o: object = {}): void => { p.s.combat.hit(a, plain(o), { source: p.me.id, team: 'hero', x: p.me.x, z: p.me.z }); };
const melee = (family: string, shots: number[]): Scene => ({ shots, weapon: ['melee', family], x: 0.7, make(p) { p.foe(1.6, 0.1); p.foe(1.3, 1.2); p.input.aimX = 5; p.input.held.melee = true; } });
const ranged = (family: string, shots: number[], hold = 9): Scene => ({
  shots, weapon: ['ranged', family], x: 2.4, size: [620, 360],
  make(p) { p.foe(4.6, 0.1); p.foe(5.4, 1.3); p.foe(5.2, -1.4); p.input.aimX = 4.6; p.input.aimZ = 0.1; p.input.held.ranged = true; p.input.pressed.push('ranged'); p.at(hold, () => { p.input.held.ranged = false; }); },
});
const statuses: StatusId[] = ['fire', 'cold', 'frozen', 'poison', 'slow', 'stun', 'light', 'smolder'];
const lens = (id: string): Scene => ({
  shots: [0.05, 0.1, 0.17, 0.26, 0.38, 0.55, 0.85, 1.4], size: [940, 620],
  make(p) { for (let i = 0; i < 9; i++) p.foe(Math.cos(i * 2.4) * (1.8 + (i % 4)), Math.sin(i * 2.4) * (1.6 + (i % 3) * 0.9)); p.s.w.profile.lens = id; p.s.w.profile.lenses = [id]; p.s.w.hero.flash = 100; p.input.pressed.push('flash'); },
});
const artifact = (id: string, shots: number[], more: Partial<Scene> = {}, extra?: (p: Play) => void): Scene => ({
  shots, size: [620, 430], x: 1.4,
  make(p) { p.foe(3, 0.4); p.foe(3.6, -1); p.foe(2.4, 1.6); p.foe(4.6, 0.6); p.s.w.profile.artifacts = [id]; p.s.w.profile.artifactSlots = [id, '', '']; p.input.aimX = 3; p.input.aimZ = 0.2; p.input.pressed.push('art1'); extra?.(p); }, ...more,
});
const warn = (p: Play, shape: object, x: number, z: number, face: number, time: number, o: object = {}): void => { p.s.addZone({ def: 'warn', owner: 0, team: 'foe', x, z, face, shape, hitAt: p.s.w.time + time, until: p.s.w.time + time + 0.5, blow: plain({ base: 1 }), ...o }); };
const kill = (p: Play, a: Actor): void => p.s.combat.kill(a, p.me.id, 'try');

export const SCENES: Record<string, Scene> = {
  sword: melee('sword', [0.12, 0.17, 0.2, 0.25, 0.55, 0.62, 1.0, 1.04, 1.08, 1.12, 1.18, 1.26]),
  daggers: melee('daggers', [0.1, 0.13, 0.18, 0.33, 0.38, 0.6, 0.78, 0.83]),
  hammer: melee('hammer', [0.3, 0.35, 0.4, 0.5, 1.92, 1.96, 2.0, 2.06, 2.15, 2.3, 2.6, 3.2]),
  spear: { ...melee('spear', [0.17, 0.2, 0.25, 0.32, 1.06, 1.1, 1.16, 1.24]), x: 1.8, size: [560, 330] },
  scythe: melee('scythe', [0.26, 0.3, 0.34, 0.42, 0.9, 0.95, 1.0, 1.1]),
  axe: melee('axe', [0.2, 0.24, 0.3, 0.38, 1.33, 1.37, 1.42, 1.55]),
  censer: melee('censer', [0.2, 0.25, 0.32, 0.45, 1.27, 1.33, 1.42, 1.6]),
  gloves: melee('gloves', [0.09, 0.13, 0.3, 0.5, 1.2, 1.24, 1.28, 1.36]),
  bow: ranged('bow', [0.05, 0.1, 0.16, 0.22, 0.28, 0.35, 0.7, 0.75], 0.02),
  drawn: ranged('bow', [0.95, 1.0, 1.05, 1.1, 1.15, 1.2, 1.25, 1.35], 0.94),
  crossbow: ranged('crossbow', [0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.36, 0.45]),
  sling: ranged('sling', [0.1, 0.3, 0.5, 0.68, 0.72, 0.76, 0.84, 0.95, 1.1, 1.3, 1.7, 2.4]),
  wand: ranged('wand', [0.1, 0.2, 0.35, 0.6]),
  disc: ranged('disc', [0.1, 0.2, 0.3, 0.4, 0.55, 0.7, 0.85, 1]),
  matter: { shots: [0.03, 0.08, 0.15, 0.25, 0.4, 0.55], size: [940, 330], x: 0, z: 0.4, quietHero: true, make(p) { ['bushling', 'sporeling', 'shard', 'snowling', 'shade', 'lampthief'].forEach((def, i) => { const x = -4.5 + i * 1.8; p.foe(x, 0.6); p.emit('hit', { target: p.s.w.actors.at(-1)!.id, targetDef: def, tag: 'x', kind: 'melee', element: 'none', amount: 27 + i, crit: false, heavy: false, secondary: false, x, z: 0.6, dirX: 0.8, dirZ: 0.6 }); }); } },
  crit: { shots: [0.03, 0.06, 0.1, 0.16, 0.25, 0.4, 0.6, 0.9], x: 0.8, make(p) { const a = p.foe(1.5, 0.3), b = p.foe(1.4, 1.5); p.emit('hit', { target: a.id, targetDef: 'rustle', tag: 'x', kind: 'melee', element: 'none', amount: 184, crit: true, heavy: false, x: a.x, z: a.z, dirX: 1, dirZ: 0.2 }); p.emit('hit', { target: b.id, targetDef: 'rustle', tag: 'x', kind: 'melee', element: 'none', amount: 41, crit: false, heavy: true, x: b.x, z: b.z, dirX: 0.7, dirZ: 0.7 }); } },
  hurt: { shots: [0.03, 0.08, 0.15, 0.28, 0.63, 0.68, 0.75, 0.9], x: 0.4, make(p) { const a = p.foe(1.3, 0.2); const hit = (heavy: boolean): void => { p.s.combat.hit(p.me, plain({ base: 34, heavy, scale: 'foe', statuses: [] }), { source: a.id, team: 'foe', x: a.x, z: a.z }); }; p.at(0, () => hit(false)); p.at(0.6, () => { p.me.safeUntil = 0; hit(true); }); } },
  guard: { shots: [0.03, 0.07, 0.12, 0.2, 0.33, 0.38, 0.45, 0.6, 0.93, 0.97, 1.05, 1.2], size: [620, 330], quietHero: true, make(p) { const a = p.foe(-2.4, 0.3), b = p.foe(0, 0.3), c = p.foe(2.4, 0.3); p.at(0, () => { p.emit('blocked', { target: a.id, why: 'shield', x: a.x, z: a.z }); p.emit('blocked', { target: b.id, why: 'mirror', x: b.x, z: b.z }); p.emit('blocked', { target: c.id, why: 'invulnerable', x: c.x, z: c.z }); }); p.at(0.3, () => { p.s.combat.shield(b, 80, 5); p.emit('shield', { target: b.id, amount: b.shield, broken: false }); p.emit('shotEnd', { def: 'spit', why: 'parried', x: -2.2, z: 0.6 }); }); p.at(0.9, () => { b.shield = 0; p.emit('shield', { target: b.id, amount: 80, broken: true }); p.emit('cue', { id: 'shieldbearer.open', actor: c.id, x: c.x, z: c.z, value: 3 }); }); } },
  states: { shots: [0.5, 0.8, 1.2, 1.7], size: [940, 400], quietHero: true, z: 0.2, make(p) { statuses.forEach((id, i) => { const a = p.foe(-4.2 + (i % 4) * 2.8, i < 4 ? -0.9 : 1.6); a.statuses.push({ id, stacks: 1, until: 99, power: 0, source: 0, nextTick: 99, scripted: false }); p.emit('status', { target: a.id, status: id, stacks: 1, on: true }); }); } },
  kills: { shots: [0.03, 0.08, 0.16, 0.3, 0.5, 0.8, 1.2, 1.7], size: [940, 330], quietHero: true, make(p) { const list = [p.foe(-4, 0.4, { weight: 'small', r: 0.35 }), p.foe(-1.6, 0.4), p.foe(1.2, 0.4, { weight: 'heavy', r: 0.7 }), p.foe(4, 0.4, { rank: 'elite', r: 0.52 })]; p.at(0, () => list.forEach((a) => kill(p, a))); } },
  boss: { shots: [0.05, 0.2, 0.4, 0.7, 1.1, 1.7], size: [1240, 760], quietHero: true, make(p) { const a = p.foe(0, 0, { weight: 'heavy', r: 1.3 }); p.at(0, () => p.emit('kill', { target: a.id, def: 'x', rank: 'boss', weight: 'heavy', x: 0, z: 0, elite: [] })); } },
  numbers: { shots: [0.05, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1.2], size: [940, 420], make(p) { for (let i = 0; i < 6; i++) p.foe(2 + (i % 3) * 0.9, (i % 2) * 1.4 - 0.6); const one = p.foe(-2, 0.4); let n = 0; p.each = (t) => { if (t > n * 0.1 && n < 6) { n++; strike(p, one, { base: 9 }); } if (Math.abs(t - 0.4) < 0.009) p.s.combat.strike({ kind: 'circle', r: 4, r0: 0, arc: 0, len: 0, w: 0, gaps: [] }, 3, 0, 0, plain({ area: true, base: 60 }), { source: p.me.id, team: 'hero', x: 0, z: 0 }); if (Math.abs(t - 0.6) < 0.009) { p.emit('heal', { target: p.me.id, amount: 120, why: 'potion' }); p.emit('noticed', { actor: one.id }); } }; } },
  zones: { shots: [0.05, 0.3, 0.6, 0.9, 1.02, 1.07], size: [1240, 700], make(p) { warn(p, { kind: 'circle', r: 1.6 }, -4.4, -1.7, 0, 1); warn(p, { kind: 'sector', r: 3, arc: 1.7 }, -1.6, 1.9, 0.5, 1); warn(p, { kind: 'line', len: 6, w: 1.1 }, 0.6, -2.6, 0.15, 1); warn(p, { kind: 'ring', r: 2.7, r0: 1.5, gaps: [0, 0.7, 3.14, 0.7] }, 4.6, 1.6, 0.4, 1); warn(p, { kind: 'circle', r: 0.8 }, -4.6, 2.4, 0, 1); } },
  tempo: { shots: [0.2, 0.5, 0.8, 1.1, 1.4, 1.52], size: [620, 400], make(p) { warn(p, { kind: 'circle', r: 1.8 }, -2.2, 0.4, 0, 1, { tempo: 0.66 }); warn(p, { kind: 'circle', r: 1.8 }, 2.4, 0.4, 0, 1.5); } },
  turning: { shots: [0.1, 0.4, 0.7, 1, 1.3, 1.6], size: [940, 620], quietHero: true, make(p) { const z = p.s.addZone({ def: 'sweep', owner: 0, team: 'foe', x: 0, z: 0, shape: { kind: 'line', len: 5, w: 0.9 }, until: 9, blow: plain({ base: 1 }), every: 9 }); p.s.addZone({ def: 'wave', owner: 0, team: 'foe', x: 0, z: 0, shape: { kind: 'ring', r: 0.9, r0: 0.3, gaps: [1.2, 0.8, 3.6, 0.6] }, grow: 2.2, until: 9, hits: [], blow: plain({ base: 1 }) }); p.each = () => { z.face += 0.03; }; } },
  pools: { shots: [0.4, 1, 1.6, 2.2], size: [1240, 720], quietHero: true, make(p) { const z = (def: string, x: number, zz: number, team: 'foe' | 'hero', o: object = {}): void => { p.s.addZone({ def, owner: 0, team, x, z: zz, shape: { r: 1.5 }, until: 99, every: 99, ...o }); }; z('fire', -5.4, -1.7, 'foe'); z('poison', -1.8, -1.7, 'foe'); z('cold', 1.8, -1.7, 'foe'); z('dark', 5.4, -1.7, 'foe'); z('fire', -5.4, 2, 'hero'); z('light', -1.8, 2, 'hero'); z('artifact.tar', 1.8, 2, 'hero'); z('gale', 5.4, 2, 'foe', { windX: 3 }); } },
  safe: { shots: [0.3, 0.7], size: [940, 520], make(p) { warn(p, { kind: 'circle', r: 1.9 }, -2.6, 0.2, 0, 1); p.s.addZone({ def: 'artifact.warm-stone', owner: p.me.id, team: 'hero', x: 2.4, z: 0.2, shape: { r: 1.9 }, until: 99, every: 99 }); } },
  spit: { shots: [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8], size: [620, 330], x: 1.6, make(p) { const a = p.foe(4.6, 0); p.at(0, () => { p.s.ranged.fire({ def: 'spit', owner: a.id, team: 'foe', x: 4.3, z: 0, face: Math.PI, speed: 8, maxDist: 12, blow: plain({ base: 20, scale: 'foe' }) }); }); } },
  dodge: { shots: [0.03, 0.08, 0.14, 0.22, 0.3, 0.4], size: [620, 330], x: 1.5, make(p) { p.input.moveX = 1; p.input.pressed.push('dodge'); p.at(0.12, () => p.emit('dodgedThrough', { actor: p.me.id })); p.at(0.3, () => { p.input.moveX = 0; }); } },
  'flash-plain': lens('plain'), 'flash-heat': lens('heat'), 'flash-tide': lens('tide'), 'flash-prism': lens('prism'), 'flash-rime': lens('rime'), 'flash-sunrise': lens('sunrise'),
  potions: { shots: [0.15, 0.4, 1.65, 1.9, 3.15, 3.4, 4.65, 4.9], size: [470, 390], make(p) { ['resin', 'mint-ice', 'boiler', 'long-tea'].forEach((id, i) => p.at(i * 1.5, () => p.emit('potion', { id }))); } },
  down: { shots: [0.1, 0.4, 0.9, 1.4, 2.1, 2.25, 2.5, 3], make(p) { p.at(0, () => p.emit('heroDown', { triesLeft: 2 })); p.at(2, () => p.emit('revive', { x: 0, z: 0 })); } },
  loot: { shots: [0.1, 0.3, 0.5, 0.75, 1, 1.5, 2.2, 3], size: [940, 520], quietHero: true, z: -0.8, make(p) { const w = p.s.w, item = (r: 'common' | 'rare' | 'legendary') => makeItem(w.profile, 'melee', 'sword', 1, r); p.at(0, () => { p.s.loot.drop('item', -4.4, 1, { item: item('common') }); p.s.loot.drop('item', -2.6, 1, { item: item('rare') }); p.s.loot.drop('item', 0, 1, { item: item('legendary') }); p.s.loot.drop('embers', 1.8, 1, { amount: 40 }); p.s.loot.drop('artifact', 3.2, 1, { ref: 'bell' }); p.s.loot.drop('note', 4.8, 1, { ref: 'n' }); }); } },
  promised: { shots: [0.05, 0.2, 0.4, 0.7, 1.1, 1.8], size: [940, 760], z: -1.6, make(p) { p.emit('kill', { target: 0, def: 'x', rank: 'guard', weight: 'heavy', x: 1.6, z: 0, elite: [] }); p.at(0, () => { p.s.loot.drop('item', 1.6, 0.4, { item: makeItem(p.s.w.profile, 'melee', 'sword', 1, 'legendary') }); }); } },
  // Trails behind real blades: two at once, the second is shorter and lives longer
  ribbons: { shots: [0.1, 0.2, 0.3, 0.45], size: [620, 390], make(p) {
    const a = p.fx.ribbon('steel', 0.16), b = p.fx.ribbon('fire', 0.3);
    p.each = (t) => {
      const u = Math.min(t, 0.3) * 9 - 1.6, c = Math.cos(u), d = Math.sin(u);
      if (t > 0.32) { if (a) a.on = false; if (b) b.on = false; return; }
      if (a) p.fx.push(a, c * 0.7, 1.1, d * 0.7, c * 2, 1.3 - t, d * 2);
      if (b) p.fx.push(b, -3 + c * 0.4, 0.9, d * 0.4, -3 + c, 1.2, d);
    };
  } },
  pickup: { shots: [0.05, 0.5, 0.8, 0.9, 0.96, 1.02, 1.1, 1.25], size: [620, 390], x: 0.8, make(p) { p.at(0.6, () => { p.input.moveX = 1; }); p.at(1, () => { p.input.moveX = 0; }); p.at(0, () => { p.s.loot.drop('embers', 1.3, -0.6, { amount: 60 }); }); } },
  beacon: { shots: [0.1, 0.5, 0.85, 1.0, 1.1, 1.3, 1.7, 2.3, 3.2, 4.5, 6, 9], size: [1920, 1080], x: 0, z: -2.5, make(p) { const b = p.s.level.prop('beacon', -4.2, -7.6, { r: 1 }); p.at(0, () => { p.emit('beacon', { level: '1-1', first: true }); b.state = 'lit'; }); p.each = (t) => { if (t > 0.9) p.s.w.env.warm = Math.min(1, p.s.w.env.warm + 1 / 240); }; } },
  rest: { shots: [0.05, 0.2, 0.5, 0.9, 1.5, 2.5], make(p) { const b = p.s.level.prop('rest', 1.6, 0, { r: 0.4 }); p.at(0, () => { b.state = 'used'; p.emit('rest', { prop: b.id }); }); } },
  chest: { shots: [0.05, 0.15, 0.3, 0.5, 0.9, 1.4], x: 0.6, make(p) { p.at(0, () => p.emit('prop', { def: 'chest', state: 'open', x: 1.6, z: 0 })); } },
  secret: { shots: [0.05, 0.2, 0.5, 0.9, 1.4, 2], make(p) { p.at(0, () => p.emit('secret', { spot: '' })); } },
  level: { shots: [0.05, 0.2, 0.4, 0.7, 1, 1.5], size: [470, 560], z: -1.2, make(p) { p.at(0, () => p.emit('levelUp', { level: 5 })); } },
  // elites
  'elite-fire': { shots: [0.6, 1.2, 1.8, 2.6], size: [940, 480], make(p) { for (let i = 0; i < 5; i++) p.at(i * 0.4, () => { p.s.addZone({ def: 'elite.fire', owner: 0, team: 'foe', x: -3.4 + i * 1.5, z: 0.8 - i * 0.3, face: -0.2, shape: { kind: 'line', len: 1.55, w: 1 }, until: p.s.w.time + 4, every: 1, blow: plain({ base: 1, element: 'fire' }) }); }); } },
  'elite-icy': { shots: [0.1, 0.5, 0.9, 1.02, 1.08, 1.2, 1.5, 2], size: [620, 430], quietHero: true, make(p) { p.s.addZone({ def: 'elite.icy', owner: 0, team: 'foe', x: 0, z: 0, shape: { r: 3 }, hitAt: 1, until: 1.4, blow: plain({ base: 1 }) }); } },
  'elite-blink': { shots: [0.2, 0.6, 0.95, 1.02, 1.08, 1.15, 1.3, 1.5], size: [620, 330], quietHero: true, make(p) { const a = p.foe(-2.2, 0.3); p.s.addZone({ def: 'elite.blink', owner: a.id, team: 'foe', x: 2.2, z: 0.3, shape: { r: 0.8 }, hitAt: 1, until: 1.1 }); p.at(0.99, () => { p.emit('cue', { id: 'elite.blink', actor: a.id, x: a.x, z: a.z, value: 0 }); p.s.place(a, 2.2, 0.3); p.emit('cue', { id: 'elite.blink', actor: a.id, x: a.x, z: a.z, value: 1 }); }); } },
  'elite-magnet': { shots: [0.05, 0.35, 0.65, 1.1], size: [940, 620], make(p) { const a = p.foe(-2, 0, { rank: 'elite' }); a.ai.state = 'chase'; a.ai.target = p.me.id; p.s.addZone({ def: 'elite.magnet', owner: a.id, team: 'foe', x: -2, z: 0, shape: { r: 4.5 }, follow: a.id, pull: 1, from: p.s.w.time + 0.7, until: 9 }); } },
  'elite-perks': { shots: [0.1, 0.3, 0.5, 0.8, 1.2, 1.6], size: [940, 400], quietHero: true, make(p) { const list = ['elite.mirror', 'elite.last-breath', 'elite.leader'].map((id, i) => { const a = p.foe(-3.6 + i * 2.4, 0.5, { rank: 'elite', r: 0.55 }); a.perks.push({ id, level: 1, from: '', data: { until: 99 } }); return a; }), b = p.foe(3.6, 0.5, { rank: 'elite', r: 0.55 }), c = p.foe(5, -0.4, { rank: 'elite', r: 0.5 }); void list; p.emit('cue', { id: 'elite.twin', actor: b.id, x: b.x, z: b.z, value: c.id }); p.emit('cue', { id: 'elite.last-breath', actor: list[1].id, x: list[1].x, z: list[1].z, value: 3 }); } },
  common: { shots: [0.05, 0.12, 0.2, 0.35, 0.55, 0.62, 0.72, 0.9], size: [940, 400], quietHero: true, make(p) { const a = p.foe(-4, 0.4), b = p.foe(-1.6, 0.4), c = p.foe(1, 1, {}), d = p.foe(4, -0.2); p.emit('cue', { id: 'foe.scatter', actor: a.id, x: a.x, z: a.z }); p.emit('cue', { id: 'foe.gather', actor: b.id, x: b.x, z: b.z }); p.s.w.zones.push({ ...p.s.addZone({ def: 'thread', owner: c.id, team: 'foe', x: c.x, z: c.z, shape: { kind: 'line', len: 3.2, w: 0.2 }, face: -0.38, until: 99 }), id: 990, data: { to: d.id, heal: 0 }, dead: false }); p.at(0.5, () => { p.s.w.zones.length = 0; p.emit('cue', { id: 'candlesnuff.cut', actor: c.id, x: d.x, z: d.z }); p.emit('cue', { id: 'potion.broken', actor: p.me.id, x: -4, z: 0.4 }); }); } },
  bombs: { shots: [0.1, 0.25, 0.4, 0.55, 0.62, 0.7, 0.85, 1.1], size: [620, 400], x: 1.4, make(p) { p.foe(3, 0); p.at(0, () => { p.s.ranged.fire({ def: 'ricochet', owner: p.me.id, team: 'hero', x: 0.4, z: -1, face: 0, speed: 9, maxDist: 6, blow: plain() }); p.s.ranged.fire({ def: 'ricochet-bomb', owner: p.me.id, team: 'hero', x: 0.4, z: 0.4, face: 0, speed: 0, total: 0.6, tx: 3, tz: 0.4, data: { area: 1.6 }, blow: plain() }); }); } },
  // foes: windup is visible before the hit
  thrower: { shots: [0.1, 0.4, 0.7, 0.95, 1.15, 1.3, 1.45, 1.6], size: [620, 400], x: -0.6, z: -0.4, make(p) { const a = p.foe(-3, -0.2, { rank: 'elite', r: 0.52 }, 'rustle'); a.ai.state = 'chase'; p.s.ai.attack(a, 'elite.throw'); } },
  windups: { shots: [0.08, 0.2, 0.35, 0.42, 0.5, 0.62], size: [1240, 420], quietHero: true, make(p) { ([['rustle', 'bite'], ['shieldbearer', 'push'], ['spitter', 'spit'], ['candlesnuff', 'thread']] as const).forEach(([def, id], i) => { const a = p.foe(-4.5 + i * 3, -1.4, {}, def); p.s.ai.attack(a, `${def}.${id}`, { x: a.x, z: 1.4 }); }); } },
  layers: { shots: [0.05, 0.2, 0.45, 0.65, 0.8, 1, 1.25, 1.5], size: [620, 330], quietHero: true, make(p) { const a = p.foe(-2, 0.2), b = p.foe(2, 0.2, { weight: 'heavy', r: 0.8 }); p.at(0, () => { p.emit('layer', { actor: a.id, layer: 'under' }); a.layer = 'under'; p.emit('layer', { actor: b.id, layer: 'air' }); }); p.at(0.6, () => { a.layer = 'ground'; p.emit('layer', { actor: a.id, layer: 'ground' }); p.emit('layer', { actor: b.id, layer: 'ground' }); }); } },
  phase: { shots: [0.05, 0.15, 0.3, 0.45, 0.6, 0.9], size: [940, 560], quietHero: true, make(p) { const a = p.foe(0, 0, { weight: 'heavy', r: 1.3 }); p.at(0, () => p.emit('phase', { actor: a.id, phase: 1 })); } },
  smith: { shots: [0.05, 0.15, 0.3, 0.5, 1.05, 1.3, 1.55, 1.8], make(p) { p.at(0, () => p.fx.play('loot.upgrade', 1.3, 0)); p.at(1, () => p.fx.play('loot.transfer', 1.3, 0)); } },
  // artifacts
  'art-top': artifact('top', [0.1, 0.5, 1, 2, 4.95, 5.05, 5.15, 5.4]), 'art-bell': artifact('bell', [0.03, 0.1, 0.2, 0.35, 0.55, 0.9], { size: [940, 620], x: 0 }), 'art-fireflies': artifact('fireflies', [0.1, 0.4, 0.8, 1.4, 2, 3]),
  'art-hook': artifact('hook', [0.03, 0.08, 0.14, 0.2, 0.26, 0.35]), 'art-thunder': artifact('thunder-jar', [0.03, 0.06, 0.1, 0.16, 0.24, 0.35]),
  'art-tar': artifact('tar', [0.1, 0.25, 0.37, 0.45, 0.7, 1.6, 2.05, 2.15, 2.3, 2.8, 3.5, 4.5], { size: [940, 620], x: 2 }, (p) => p.at(2, () => { const z = p.s.w.zones.find((q) => q.def === 'artifact.tar'); if (z) { z.dead = true; p.s.addZone({ def: 'artifact.tar.fire', owner: p.me.id, team: 'hero', x: z.x, z: z.z, shape: { r: 4 }, until: p.s.w.time + 9, every: 1 }); p.emit('cue', { id: 'artifact.tar.fire', x: z.x, z: z.z, value: z.id }); } })),
  'art-owl': artifact('owl-feather', [0.05, 0.2, 0.5, 1], {}, (p) => { p.input.moveX = 0.4; }), 'art-mirror': artifact('mirror', [0.05, 0.2, 0.6, 1.2, 1.55, 1.7]), 'art-seed': artifact('seed', [0.03, 0.1, 0.25, 0.5, 0.9, 1.5]),
  'art-hourglass': artifact('hourglass', [0.05, 0.2, 0.4, 0.8, 1.6, 3.1], { size: [940, 620] }), 'art-stone': artifact('warm-stone', [0.05, 0.2, 0.5, 1.5], { size: [940, 620], x: 0 }), 'art-drum': artifact('drum', [0.05, 0.2, 0.4, 1]),
  'art-burrow': artifact('burrow', [0.05, 0.15, 0.4, 1]), 'art-glow': artifact('glow-jar', [0.1, 0.25, 0.37, 0.5, 1, 2.4], { size: [940, 620], x: 2 }),
};

Object.assign(SCENES, { 'zones-snow': { ...SCENES.zones, snow: true }, 'pools-snow': { ...SCENES.pools, snow: true }, 'hammer-snow': { ...SCENES.hammer, snow: true } });

/** Everything at once: forty foes, twelve zones, five thousand particles. */
export const CROWD: Scene = {
  shots: [2.0], size: [1920, 1080], weapon: ['melee', 'scythe'],
  make(p) {
    for (let i = 0; i < 40; i++) { const r = 2.2 + (i % 6) * 1.05, a = i * 2.39996, q = p.foe(Math.cos(a) * r * 1.35, Math.sin(a) * r, i % 9 === 0 ? { weight: 'heavy', r: 0.7 } : i % 11 === 0 ? { rank: 'elite', r: 0.52 } : {}); q.hp = q.maxHp = 1e5; q.face = a + Math.PI; if (i % 3 === 0) q.statuses.push({ id: statuses[(i / 3) % 8], stacks: 1, until: 99, power: 0, source: 0, nextTick: 99, scripted: false }); }
    p.input.held.melee = true; p.input.aimX = 4;
    let n = 0;
    p.each = (t) => {
      if (t * 3.2 < n) return;
      const k = n++ % 8, a = n * 2.1, x = Math.cos(a) * 4.4, z = Math.sin(a) * 2.9;
      if (k === 0) warn(p, { kind: 'circle', r: 1.7 }, x, z, 0, 1); else if (k === 1) warn(p, { kind: 'sector', r: 3, arc: 1.4 }, x, z, a + 3.14, 1.1); else if (k === 2) warn(p, { kind: 'line', len: 6, w: 1 }, x, z, a + 2.8, 1); else if (k === 3) warn(p, { kind: 'ring', r: 2.4, r0: 1.4 }, x, z, 0, 1.2);
      else if (k === 4) p.s.addZone({ def: 'fire', owner: 0, team: 'foe', x, z, shape: { r: 1.3 }, until: p.s.w.time + 4, every: 9 }); else if (k === 5) p.s.addZone({ def: 'poison', owner: 0, team: 'foe', x, z, shape: { r: 1.4 }, until: p.s.w.time + 4, every: 9 });
      else if (k === 6) { p.emit('shotEnd', { def: 'sling', why: 'landed', x, z }); p.emit('flash', { x: 0, z: 0, r: 5, lens: 'plain' }); } else p.emit('kill', { target: 0, def: 'x', rank: 'plain', weight: 'heavy', x, z, elite: [] });
    };
  },
};
