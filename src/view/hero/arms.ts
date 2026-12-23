// Обе руки и вещи в них. Движение даёт углы суставов, здесь они чуть поправляются, пока всё сразу не станет годным: вещь мимо тела и земли,
// кулак мимо головы, вторая ладонь на рукояти, ручка фонаря по горизонту. Каждая поправка это наименьшее движение суставов. Всё в осях груди.
import { matrix, quat, copy, cross, dot, len, lerp, mad, norm, perp, put, smooth, sub, vec, type Vec } from '../anim/vec.ts';
import { fromMatrix, multiply } from '../anim/skeleton.ts';
import { arm, clampJoints, ON, pose, pull, shift, type Arm } from './arm.ts';
import { ARM } from './rig.ts';
import { dent, dentBall, dentOf, Room, type Guard } from './avoid.ts';
import { C, type State } from './track.ts';

/** Номера капсул тела (CAPSULES в body.ts) битами. Последняя капсула это фонарь. */
export const BIT = { hard: 0b00111001111111, trunk: 0b1111, head: 0b1000, left: 0b110000000, right: 0b11000000000000, lamp: 1 << 14 } as const;
const ARM_R = 12, ARM_L = 7, LAMP = 14, GAP = 0.012, FIST = 0.105, /** До земли: раскрытые пальцы длиннее кулака. */ OPEN_FIST = 0.125, ROUNDS = 60, UPPER_R = 0.105, FORE_R = 0.095;
/** Корпус фонаря под ладонью: отрезок и радиус. */
export const LAMP_BODY = [0.36, 0.7, 0.17] as const;

/** Поправка руки: насколько она отошла от движения. */
class Fix {
  readonly q = quat(); readonly j = new Float64Array(4); readonly #q = quat(); readonly #j = new Float64Array(4);
  clear(): void { this.q[0] = this.q[1] = this.q[2] = 0; this.q[3] = 1; this.j.fill(0); }
  /** Запомнить руку движения. */
  start(a: Arm): void { for (let k = 0; k < 4; k++) { this.#q[k] = a.turn[k]; this.#j[k] = a.joints[k]; } }
  add(a: Arm, keep: number): void {
    const q = this.q, j = this.j; q[0] *= keep; q[1] *= keep; q[2] *= keep; q[3] = 1 + (q[3] - 1) * keep;
    multiply(a.turn, 0, q, 0, a.turn, 0); let l = 0; for (let k = 0; k < 4; k++) l += a.turn[k] * a.turn[k]; l = Math.sqrt(l); for (let k = 0; k < 4; k++) { a.turn[k] /= l; a.joints[k] += j[k] * keep; }
    clampJoints(a); pose(a);
  }
  keep(a: Arm): void {
    const b = this.#q, q = this.q; b[0] = -b[0]; b[1] = -b[1]; b[2] = -b[2]; multiply(q, 0, a.turn, 0, b, 0);
    if (q[3] < 0) for (let k = 0; k < 4; k++) q[k] = -q[k];
    for (let k = 0; k < 4; k++) this.j[k] = a.joints[k] - this.#j[k];
  }
}
export class Arms {
  readonly right: Arm = arm(-1); readonly left: Arm = arm(1);
  readonly room = new Room(15);
  /** Поворот оружия: место его это right.palm. */
  readonly turn = quat();
  /** Фонарь: точка дужки и поворот. */
  readonly lampAt = vec(); readonly lampTurn = quat();
  /** На сколько фонарь за спиной отклонён телом, рад. */
  lean = 0;

  /** Прошлые поправки рук: поворот плечевой кости и четыре угла. Поиск начинается с них, и они сами затухают: вещь обходит тело с той же стороны, а не прыгает и не застревает. */
  readonly #fix = { R: new Fix(), L: new Fix() };
  reset(): void { this.lean = 0; this.#fix.R.clear(); this.#fix.L.clear(); }

  /** sway: насколько шаг качает ладони, правую и левую. */
  solve(s: State, weapon: Guard | null, lamp: Guard | null, second: number, thinR: number, thinL: number, swayR: Vec, swayL: Vec, dt: number): void {
    const { right: r, left: l, room, turn } = this, both = s[C.second], hook = s[C.hook], fling = s[C.fling], roll = s[C.spin];
    put(UP, room.up[0], room.up[1], room.up[2]);
    r.thin[0] = thinR; l.thin[0] = thinL * (1 - both);
    read(r, s, C.right); read(l, s, C.left);
    move(r, swayR); move(l, swayL);
    const fix = this.#fix, keep = Math.exp(-10 * dt); fix.R.start(r); fix.L.start(l);
    // вторая ладонь тянется к рукояти, чем ближе движение к двуручному, тем сильнее
    const tied = smooth(0.5, 1, both), lit = 1 - smooth(0, 0.1, hook), held = (1 - fling) * lit, inHand = lamp !== null && both < 0.3 && hook < 0.1;
    copy(FROM, l.palm); copy(WAS, l.y);
    fix.R.add(r, keep); fix.L.add(l, keep);
    const level = dot(l.y, UP) * (1 - held), behind = hook > 0.95 ? BIT.lamp : 0;
    for (let k = 0; k < ROUNDS; k++) {
      let bad = tied > 0 && this.#join(second, tied, true);
      this.#capsules(); weaponTurn(turn, r, roll);
      if (weapon) for (let e = 0; e < 2 && dentOf(DENT, weapon, r.palm, turn, room, BIT.hard | BIT.left | behind, BIT.right, GAP, both > 0.5 ? second : -10, BIT.left); e++) { this.#push(r, ON.hand, 1); weaponTurn(turn, r, roll); this.#capsules(); bad = true; }
      if (this.#off(r) || this.#off(l)) bad = true;
      if (inHand) {
        this.hang(LQ, l.y, 0, fling); lampBody(room, l.palm, LQ); // по отвесу: качание потом само уступит телу
        if (dentOf(DENT, lamp, l.palm, LQ, room, BIT.hard | BIT.right, BIT.left, GAP)) { this.#push(l, ON.hand, lit, l.palm); bad = true; }
        if (weapon) { this.#capsules(); lampBody(room, l.palm, LQ); if (dentOf(DENT, weapon, r.palm, turn, room, BIT.lamp, 0, GAP)) { this.#push(r, ON.hand, lit); bad = true; } }
      }
      if (held > 0 && both < 0.99) { const e = level - dot(l.y, UP); if (Math.abs(e) * held > 2e-3) { pull(PA, l, ON.hand, l.y, UP, 1, true); shift(e * held, l, PA); bad = true; } }
      if (!bad) break;
    }
    // последнее слово за хватом: ладонь ровно на рукояти
    if (both > 0.98) for (let k = 0; k < 10 && this.#join(second, tied, false); k++);
    fix.R.keep(r); fix.L.keep(l);
    this.#capsules(); weaponTurn(turn, r, roll);
  }
  /** Подвести левую ладонь ко второй точке рукояти. together: уступает и оружие. */
  #join(second: number, tied: number, together: boolean): boolean {
    const { right: r, left: l } = this, give = smooth(0.85, 1, tied), b = together && give > 0 ? r : null; let bad = false; // уходящая ладонь оружие за собой не тянет
    for (let e = 0; e < 3; e++) {
      mad(T, r.palm, r.y, second); lerp(G, FROM, T, tied);
      sub(N, G, l.palm); const d = len(N);
      if (d > 5e-4) {
        norm(N);
        pull(PA, l, ON.hand, l.palm, N, 1); if (b) pull(PB, r, ON.hand, T, N, -give);
        shift(d, l, PA, b, b && PB); bad = true;
      }
      // ось кулака вдоль рукояти
      lerp(G, WAS, r.y, tied); norm(G); cross(N, l.y, G); const s = len(N);
      if (s > 2e-3 || dot(l.y, G) < 0) {
        perp(N, G, l.y); pull(PA, l, ON.hand, l.y, N, 1, true); if (b) { perp(T, l.y, r.y); pull(PB, r, ON.hand, r.y, T, give, true); }
        shift(Math.min(0.5, dot(l.y, G) < 0 ? 0.5 : s), l, PA, b, b && PB); bad = true;
      }
    }
    return bad;
  }
  /** Отвести вещь a и то, что она задела, друг от друга. at: точка едет вместе с этой точкой (фонарь висит под ладонью). */
  #push(a: Arm, part: number, share: number, at: Vec = DENT.at): void {
    pull(PA, a, part, at, DENT.n, 1);
    const on = DENT.on, other = on === ARM_L || on === ARM_L + 1 || on === LAMP ? this.left : on === ARM_R || on === ARM_R + 1 ? this.right : null;
    if (!other) { shift(DENT.deep[0] * share, a, PA); return; }
    const where = on === LAMP ? ON.hand : on === ARM_L || on === ARM_R ? ON.upper : ON.fore;
    pull(PB, other, where, on === LAMP ? other.palm : DENT.to, DENT.n, -1);
    if (other === a) { for (let k = 0; k < 7; k++) PA[k] += PB[k]; shift(DENT.deep[0] * share, a, PA); } else shift(DENT.deep[0] * share, a, PA, other, PB);
  }
  /** Кулак и предплечье мимо головы и груди. */
  #off(a: Arm): boolean {
    let bad = false;
    if (dentBall(DENT, a.palm, FIST, this.room, BIT.trunk)) { this.#push(a, ON.hand, 1); bad = true; }
    if (dentBall(DENT, a.palm, OPEN_FIST, this.room, 0)) { this.#push(a, ON.hand, 1); bad = true; }
    if (dentBall(DENT, a.wrist, 0.07, this.room, BIT.head)) { this.#push(a, ON.fore, 1); bad = true; }
    if (dentBall(DENT, a.elbow, 0.07, this.room, BIT.head)) { this.#push(a, ON.upper, 1); bad = true; }
    return bad;
  }
  #capsules(): void {
    const { right: r, left: l, room } = this;
    room.set(ARM_R, r.shoulder, r.elbow, UPPER_R); room.set(ARM_R + 1, r.elbow, r.wrist, FORE_R); room.set(ARM_L, l.shoulder, l.elbow, UPPER_R); room.set(ARM_L + 1, l.elbow, l.wrist, FORE_R);
  }
  /** Поворот висящего фонаря: ручка d, качание swing вокруг неё, fling насколько корпус отнесён вбок. */
  hang(out: Vec, d: Vec, swing: number, fling: number): void {
    put(DOWN, -UP[0] * (1 - fling) + fling, -UP[1] * (1 - fling), -UP[2] * (1 - fling)); copy(F, d); perp(DOWN, DOWN, F); cross(E, F, DOWN); // ручка лежит в ладони, корпус висит поперёк неё
    const c = Math.cos(swing), s = Math.sin(swing);
    put(DOWN, DOWN[0] * c + E[0] * s, DOWN[1] * c + E[1] * s, DOWN[2] * c + E[2] * s); cross(E, DOWN, F);
    M[0] = F[0]; M[1] = -DOWN[0]; M[2] = E[0]; M[3] = F[1]; M[4] = -DOWN[1]; M[5] = E[1]; M[6] = F[2]; M[7] = -DOWN[2]; M[8] = E[2];
    fromMatrix(out, 0, M);
  }
  #stuck(lamp: Guard): boolean { return dentOf(DENT, lamp, this.lampAt, this.lampTurn, this.room, BIT.hard | BIT.right, BIT.left, 0) && DENT.deep[0] > 0.004; }
  /** Поставить фонарь: в руке, на крюке или между ними. */
  setLamp(lamp: Guard | null, hook: number, both: number, fling: number, rack: Vec, swing: number): void {
    const { lampAt, lampTurn, room, left: l } = this;
    hook = smooth(0.02, 1, hook); // рука выпускает дужку плавно
    copy(lampAt, l.palm); copy(AX, l.y);
    if (hook > 0) {
      // сначала наружу, потом назад: мимо локтя и левого бока, а не сквозь них
      const out = 0.62 * Math.sin(Math.PI * hook) ** 0.6, back = hook * hook * (3 - 2 * hook), late = back * back;
      put(lampAt, l.palm[0] + (rack[0] - l.palm[0]) * back + out, l.palm[1] + (rack[1] - l.palm[1]) * back, l.palm[2] + (rack[2] - l.palm[2]) * (0.3 * back + 0.7 * late));
      put(R, -1, 0, 0); mad(R, R, UP, -dot(R, UP)); norm(R); lerp(AX, AX, R, both > 0.5 && hook > 0.98 ? 1 : hook); norm(AX);
    }
    const mask = BIT.hard | BIT.left | BIT.right, sw = swing * (1 - hook * 0.7);
    if (!lamp || hook <= 0) {
      this.lean = 0; this.hang(lampTurn, AX, sw, fling);
      // качание не вносит корпус в тело: остаётся наибольшая доля, при которой он свободен
      if (lamp && this.#stuck(lamp)) { let lo = 0, hi = 1; for (let k = 0; k < 6; k++) { const m = (lo + hi) / 2; this.hang(lampTurn, AX, sw * m, fling); if (this.#stuck(lamp)) hi = m; else lo = m; } this.hang(lampTurn, AX, sw * lo, fling); }
    } else {
      // за спиной фонарь лежит на теле: отклоняется ровно настолько, чтобы не войти в него
      cross(E, AX, UP); const out = E[2] > 0 ? 1 : -1;
      if (hook > 0.5) {
        this.hang(lampTurn, AX, sw + this.lean * out, fling);
        if (!dentOf(DENT, lamp, lampAt, lampTurn, room, mask, 0, 0)) {
          for (let k = 0; k < 6 && this.lean > 0; k++) { const less = Math.max(0, this.lean - 0.03); this.hang(LQ, AX, sw + less * out, fling); if (dentOf(DENT, lamp, lampAt, LQ, room, mask, 0, 0)) break; this.lean = less; }
        } else for (let k = 0; k < 40 && this.lean < 1.9; k++) { this.lean += 0.04; this.hang(LQ, AX, sw + this.lean * out, fling); if (!dentOf(DENT, lamp, lampAt, LQ, room, mask, 0, 0)) break; }
      } else this.lean = 0;
      this.hang(lampTurn, AX, sw + this.lean * out, fling);
      if (hook < 0.99) for (let e = 0; e < 24 && dentOf(DENT, lamp, lampAt, lampTurn, room, mask, 0, 0.004); e++) { mad(lampAt, lampAt, DENT.n, DENT.deep[0]); lampAt[0] += DENT.deep[0] * 0.5; } // из локтевого сгиба выход только наружу
    }
    lampBody(room, lampAt, lampTurn);
  }
}
/** Углы руки из состояния: плечо, поворот, четыре угла. */
function read(o: Arm, s: State, i: number): void {
  put(o.shoulder, s[i], s[i + 1], s[i + 2]); for (let k = 0; k < 4; k++) { o.turn[k] = s[i + 3 + k]; o.joints[k] = s[i + 7 + k]; }
  clampJoints(o); pose(o);
}
/** Насколько ладонь уходит от плеча при качании, м. */
const STRETCH = 1.08 * (ARM.upper + ARM.fore);
/** Сдвинуть ладонь на v. */
function move(o: Arm, v: Vec): void {
  G[0] = o.palm[0] + v[0]; G[1] = o.palm[1] + v[1]; G[2] = o.palm[2] + v[2];
  // дальше вытянутой руки не тянется: там поиск мечется
  sub(N, G, o.shoulder); const far = len(N); sub(E, o.palm, o.shoulder); const top = Math.max(len(E), STRETCH); if (far > top) mad(G, o.shoulder, N, top / far);
  for (let k = 0; k < 4; k++) { sub(N, G, o.palm); const d = len(N); if (d < 1e-4) return; norm(N); pull(PA, o, ON.hand, o.palm, N, 1); shift(d, o, PA); }
}
/** Оружие в кулаке: ось Y вдоль рукояти, повёрнуто вокруг неё на roll. */
function weaponTurn(out: Vec, a: Arm, roll: number): void {
  const X = a.x, Y = a.y; cross(E, X, Y);
  M[0] = X[0]; M[1] = Y[0]; M[2] = E[0]; M[3] = X[1]; M[4] = Y[1]; M[5] = E[1]; M[6] = X[2]; M[7] = Y[2]; M[8] = E[2];
  fromMatrix(out, 0, M); RQ[1] = Math.sin(roll / 2); RQ[3] = Math.cos(roll / 2); multiply(out, 0, out, 0, RQ, 0);
}
function lampBody(room: Room, at: Vec, q: Vec): void {
  const x = q[0], y = q[1], z = q[2], w = q[3]; put(E, 2 * (x * y - w * z), 1 - 2 * (x * x + z * z), 2 * (y * z + w * x));
  mad(A, at, E, -LAMP_BODY[0]); mad(B, at, E, -LAMP_BODY[1]); room.set(LAMP, A, B, LAMP_BODY[2]);
}
const DENT = dent(), PA = new Float64Array(7), PB = new Float64Array(7), UP = vec(0, 1, 0), FROM = vec(), WAS = vec(), DOWN = vec(), E = vec(), F = vec(), G = vec(), N = vec(), R = vec(), T = vec(), A = vec(), B = vec(), AX = vec(), LQ = quat(), RQ = quat(), M = matrix();
