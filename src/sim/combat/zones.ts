import type { HitFrom, Sim } from '../../core/api.ts';
import { inside } from '../../core/make.ts';
import type { Actor, Shape, Zone } from '../../core/types.ts';
import { FOREVER } from '../../core/types.ts';
import { EPS } from './state.ts';

/** Радиус, за которым фигура точно никого не задевает. */
export const reach = (f: Shape): number => (f.kind === 'line' ? f.len + f.w / 2 : f.r);

/** Предупреждение остаётся на земле столько после удара. */
const FADE = 0.1;

/** Одинаковые поля врагов не складываются: кого накрывает поле постарше, того это не бьёт. Погасшее в этом шаге тоже в счёт. */
function covered(s: Sim, z: Zone): number[] {
  const older = s.w.zones.filter((o) => o.def === z.def && o.id < z.id && o.every > 0 && o.hitAt <= 0);
  return older.length ? s.near(z.x, z.z, reach(z.shape)).filter((a) => older.some((o) => inside(o.shape, o.x, o.z, o.face, a.x, a.z, a.r))).map((a) => a.id) : [];
}

function strike(s: Sim, z: Zone): void {
  // Волна бьёт цели по одной, а спад после пятой считается на всю волну.
  const from: HitFrom = { mul: z.mul, source: z.owner, team: z.team, x: z.x, z: z.z, via: z.id, swing: z.swing, hits: z.hits, index: z.hits ? (z.data.struck ?? 0) : 0, grown: z.grown, add: z.add };
  if (z.every > 0 && z.team !== 'hero' && z.blow!.kind === 'zone') from.hits = covered(s, z);
  const n = s.combat.strike(z.shape, z.x, z.z, z.face, z.blow!, from);
  if (z.hits && n) z.data.struck = (z.data.struck ?? 0) + n;
}

const touched: Actor[] = [];
/** Поведение само решает, кого лечить, кому вредить: сюда входят и свои. */
function tick(s: Sim, z: Zone): void {
  // Удар, который зона получила в этом же тике (смола загорелась), ждёт следующего: иначе выйдет лишний.
  const act = s.reg.zones[z.def]?.tick, { blow } = z;
  if (act) {
    s.near(z.x, z.z, reach(z.shape), touched);
    for (const a of touched) if (!z.dead && !a.dead && a.layer !== 'under' && inside(z.shape, z.x, z.z, z.face, a.x, a.z, a.r)) act(s, z, a);
  }
  if (blow && z.blow && !z.dead) strike(s, z);
}

function end(s: Sim, z: Zone): void {
  z.dead = true;
  s.reg.zones[z.def]?.end?.(s, z);
}

/** Своё время зоны: всё, что впереди, отодвигается на пропущенное. */
function delay(z: Zone, by: number): void {
  z.from += by;
  if (z.hitAt > 0) z.hitAt += by;
  if (z.nextTick > 0) z.nextTick += by;
  if (z.until < FOREVER) z.until += by;
}

function stepZone(s: Sim, z: Zone, dt: number): void {
  const now = s.w.time + EPS, act = s.reg.zones[z.def];
  if (z.follow) {
    const a = s.actor(z.follow);
    if (!a || a.dead) { end(s, z); return; }
    z.x = a.x;
    z.z = a.z;
  }
  dt *= z.tempo;
  z.x += z.vx * dt;
  z.z += z.vz * dt;
  z.shape.r += z.grow * dt;
  if (z.shape.kind === 'ring') z.shape.r0 += z.grow * dt;
  act?.step?.(s, z, dt);
  if (z.dead) return;
  if (z.hitAt > 0) {
    if (now >= z.hitAt) {
      z.hitAt = 0;
      z.nextTick = s.w.time + z.every;
      if (act?.hit) act.hit(s, z);
      else if (z.blow) strike(s, z);
      if (z.def === 'warn' && z.until >= FOREVER) z.until = s.w.time + FADE;
    }
  } else if (z.every > 0) {
    if (now >= z.nextTick) {
      // Шаг от прошлого тика, а не от «сейчас»: период не кратен шагу мира и не должен уплывать.
      z.nextTick = z.nextTick > 0 ? Math.max(z.nextTick + z.every, s.w.time) : s.w.time + z.every;
      tick(s, z);
    }
  } else if (z.blow && z.hits) strike(s, z);
  if (!z.dead && now >= z.until) end(s, z);
}

/** Жизнь зоны: едет, растёт, заполняется (hitAt), бьёт раз в every или волной, исчезает. Ветер и вдох двигает nav. */
export function stepZones(s: Sim, dt: number): void {
  const { zones, time } = s.w;
  // Новые зоны ждут следующего шага: иначе зона, рождающая зону, не кончится никогда.
  try {
    for (let i = 0, n = zones.length; i < n; i++) {
      const z = zones[i];
      if (z.dead) continue;
      if (z.tempo !== 1) delay(z, dt * (1 - z.tempo));
      if (z.from > time + EPS) continue;
      // Рождённая в крючке удара бьёт вторично, каким бы ударом ни било её поведение.
      s.w.chain = z.chain ?? 0;
      stepZone(s, z, dt);
    }
  } finally { s.w.chain = 0; }
}
