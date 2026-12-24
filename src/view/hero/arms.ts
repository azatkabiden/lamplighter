// Обе руки и вещи в них. Движение даёт углы суставов, здесь они чуть поправляются, пока всё сразу не станет годным: вещь мимо тела и земли,
// кулак мимо головы, вторая ладонь на рукояти, ручка фонаря по горизонту. Каждая поправка это наименьшее движение суставов. Всё в осях груди.
import { clamp, matrix, mix, quat, copy, cross, dot, len, lerp, mad, norm, perp, put, smooth, sub, vec, type Vec } from '../anim/vec.ts';
import { fromMatrix, multiply } from '../anim/skeleton.ts';
import { arm, clampJoints, ON, pose, pull, shift, type Arm } from './arm.ts';
import { ARM } from './rig.ts';
import { dent, dentBall, dentOf, Room, type Guard } from './avoid.ts';
import { SHAPES } from './hands.ts';
import { HOOK, HOOK_DIR, Lamp } from './lamp.ts';
import { HAT } from './hat.ts';
import { plan } from './plan.ts';
import type { Over } from './gestures.ts';
import { C, type State } from './track.ts';

/** Номера капсул тела (CAPSULES в body.ts) битами. Дальше фонарь и шляпа. */
export const BIT = { hard: 0b00111001111111, trunk: 0b1111, head: 0b1000, /** Голени и стопы. */ shins: 0b110001100000, left: 0b110000000, right: 0b11000000000000, lamp: 1 << 14, hat: 0b1111 << 15 } as const;
const ARM_R = 12, ARM_L = 7, LAMP = 14, GAP = 0.012, FIST = 0.105, /** До земли: раскрытые пальцы длиннее кулака. */ OPEN_FIST = 0.125, ROUNDS = 24, UPPER_R = 0.105, FORE_R = 0.095;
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
  /** Рука движения без поправки. */
  back(a: Arm): void { for (let k = 0; k < 4; k++) { a.turn[k] = this.#q[k]; a.joints[k] = this.#j[k]; } pose(a); }
  get from(): ArrayLike<number> { return this.#q; }
  keep(a: Arm): void {
    const b = this.#q, q = this.q; b[0] = -b[0]; b[1] = -b[1]; b[2] = -b[2]; multiply(q, 0, a.turn, 0, b, 0);
    if (q[3] < 0) for (let k = 0; k < 4; k++) q[k] = -q[k];
    for (let k = 0; k < 4; k++) this.j[k] = a.joints[k] - this.#j[k];
  }
}
export class Arms {
  readonly right: Arm = arm(-1); readonly left: Arm = arm(1);
  readonly room = new Room(15 + HAT);
  /** На голове шляпа: вещи обходят и её. */
  hat = false;
  /** Поворот оружия: место его это right.palm. */
  readonly turn = quat();
  /** Фонарь: точка дужки и поворот. */
  readonly lampAt = vec(); readonly lampTurn = quat();
  /** Левая рука занята своим: у этого вида оружия фонарь всегда на крюке. */
  own = false;
  /** Движение общее, и левая рука в нём держит фонарь, а он на крюке: место занято, рука ждёт у груди. */
  foreign = false;
  /** Кувырок или падение своё у семейства: левая рука ведёт своё оружие по его ключам. */
  led = false;
  /** Вещь сменил удар или выстрел: рука идёт за фонарём прямо, не через грудь. */
  rush = false;
  /** Падает от удара. */
  thrown = false;
  /** В ладони фонарь или на крюке. */
  readonly lamp = new Lamp();
  /** Левая рука занята жестом: висящий фонарь от неё не шарахается, мимо него идёт она сама. */
  shy = false;
  /** Крюк в осях груди: точка, ось ручки и куда смотрит низ таза. */
  readonly hookAt = vec(); readonly hookDir = vec(); readonly hipsDown = vec();
  /** На сколько висящий фонарь отклонён телом и землёй, рад. */
  lean = 0;
  /** Насколько ладонь не дошла до крюка, м. */
  readonly off = new Float64Array(1);

  /** Прошлые поправки рук: поворот плечевой кости и четыре угла. Поиск начинается с них, и они сами затухают: вещь обходит тело с той же стороны, а не прыгает и не застревает. */
  readonly #fix = { R: new Fix(), L: new Fix() };
  reset(): void { this.#was = false; this.lean = 0; this.off[0] = 9; this.tie[0] = this.bound[0] = this.#tuck[0] = this.#go[0] = 0; this.#tuck[1] = 1; this.#fix.R.clear(); this.#fix.L.clear(); }
  /** Оружие сменили выстрелом или ударом: фонарь летит на крюк сам, а рука сразу занята своим. */
  toss(): void { copy(this.#tossAt, this.lampAt); for (let k = 0; k < 4; k++) this.#tossTurn[k] = this.lampTurn[k]; this.lamp.toss(); this.#tuck[0] = 0; this.shy = true; this.lean = 0; }
  /** Обратно: рука идёт за фонарём прямо оттуда, где была. Прежней рукояти уже нет. */
  fetch(): void { if (!this.#was) return; same(this.#left, this.#last); this.#go[0] = 1; this.tie[0] = 0; }
  readonly #left: Arm = arm(1); readonly #go = new Float64Array(1); #fetching = false;
  readonly #tossAt = vec(); readonly #tossTurn = quat();
  /** Фонарь шагает первым: по нему сгибаются пальцы и ставятся руки. */
  step(want: boolean, stay: boolean, second: number, at: number, dt: number, quick = 1): void {
    // за фонарём, отклонённым далеко, рука не спешит: даёт ему повиснуть; но он может и опираться о ногу, поэтому ждёт недолго
    const l = this.lamp, w = this.#wait, leans = !want && l.hung && l.n[0] === 0 && Math.abs(this.lean) > 0.45; w[0] = leans ? w[0] + dt : 0;
    l.step(want || (leans && w[0] < WAIT), stay, this.off, this.#path, dt, quick);
    // за рукоятью, которая ещё за плечом, рука не тянется: ждёт, пока правая вынесет её вперёд
    if (second > 0 && this.tie[0] === 0) { const { right: r, left: a } = this; mad(T, r.palm, r.y, at); sub(N, T, a.shoulder); if (T[2] < 0.22 || len(N) > 0.68) second = 0; }
    // а посреди кувырка её не ищет: ждёт у груди, пока тело не встанет
    if (stay && this.tie[0] === 0) second = 0;
    this.#fetching = l.hung && !want && !stay;
    // с рукояти рука уходит не рывком, даже если движение оборвано
    this.tie[0] += clamp(second - this.tie[0], (stay ? -2 : -1) * LET * dt, LET * dt); this.bound[0] += clamp(this.tie[0] - this.bound[0], (stay ? -2 : -1) * LET * dt, LET * dt);
  }
  /** Насколько обе руки заняты рукоятью: идёт за движением не быстрее LET. */
  readonly tie = new Float64Array(1);
  /** То же для таза: рукоять из руки могут забрать сразу, а таз повернётся плавно. */
  readonly bound = new Float64Array(1);
  /** Насколько левая рука на рукояти: только пока фонарь висит, а рука не у крюка. */
  both(): number { return this.lamp.hung ? Math.min(this.tie[0], 1 - this.lamp.n[0]) : 0; }

  /** sway: насколько шаг качает ладони, правую и левую. offhand: вещь в левой руке. */
  solve(s: State, weapon: Guard | null, lamp: Guard | null, offhand: Guard | null, second: number, thinR: number, thinL: number, over: Over, swayR: Vec, swayL: Vec, dt: number): void {
    const { right: r, left: l, room, turn } = this, both = this.both(), hung = this.lamp.hung, go = this.lamp.n[0], fling = s[C.fling], roll = s[C.spin];
    put(UP, room.up[0], room.up[1], room.up[2]);
    r.thin[0] = thinR; l.thin[0] = mix(thinL, SHAPES.bail.thin, hung ? go : 1) * (1 - both);
    read(r, s, C.right); read(l, s, C.left);
    move(r, swayR); move(l, swayL);
    if (hung && this.tie[0] > 0.01) this.#toGrip(second, smooth(0, 1, this.tie[0])); else this.#gripWarm = false;
    // пустая рука держится у груди, подальше от висящего фонаря; своё оружие прижимается к ней только в кувырке и лёжа
    const low = this.own && !this.foreign && (this.led || (fling < 0.05 && s[C.free] < 0.05)) ? 0 : 1, q = this.#tuck; q[0] = low ? Math.min(1, q[0] + (fling > 0 || s[C.free] > 0 ? 16 : 7) * dt) : Math.max(0, q[0] - 6 * dt); if (!this.own) q[0] = !hung ? 1 : this.rush && !(fling > 0 || s[C.free] > 0) ? 0 : Math.min(1, q[0] + 7 * dt); // свою вещь только что убрали: рука идёт к груди, а не оказывается у неё
    const tuck = hung ? smooth(0, 1, q[0]) * (1 - both) : 0; q[1] = clamp(q[1] + (both > 0.02 || this.own ? -14 : 6) * dt);
    if (tuck > 0) { same(TUCK, CHEST); blend(TUCK, TUCKED, smooth(0, 1, q[1])); blend(l, TUCK, tuck); }
    this.shy = over.arm[0] > 0.05 || (this.rush && hung) || (this.own && this.led && offhand !== null && (fling > 0 || s[C.free] > 0.05 || s[C.hit] > 0.02)); // удар и падение второй вещи тоже идут мимо фонаря
    // жест сильнее стойки, но слабее крюка: фонарь отдаётся первым
    if (over.arm[0] > 0) { GESTURE.thin[0] = l.thin[0]; read(GESTURE, over.state, C.left); blend(l, GESTURE, Math.min(1, over.arm[0])); }
    // к крюку рука идёт одним путём, без чужих движений поверх; помешал перекат: плавно возвращается к его движению
    const from = this.#go; from[0] = !hung ? 0 : this.#fetching ? from[0] : Math.max(0, from[0] - dt / LEAVE);
    if (from[0] > 0) { copy(this.#left.shoulder, l.shoulder); blend(l, this.#left, smooth(0, 1, from[0])); }
    if (go > 0) this.#toHook(go); else { this.#warm = false; this.#path[0] = 0; }
    const fix = this.#fix, keep = Math.exp(-10 * dt); fix.R.start(r); fix.L.start(l);
    // вторая ладонь тянется к рукояти, чем ближе движение к двуручному, тем сильнее; у крюка фонарь держит отвес, а рука его слушается
    const tied = smooth(0.8, 1, both), lit = hung ? 0 : 1 - go, held = (1 - fling) * lit, inHand = lamp !== null && lit > 0.02;
    // на бегу голень мелькает быстро: от неё качнётся фонарь, а рука не дёргается
    const around = (BIT.hard | BIT.right) & ~(fling > 0 || s[C.free] > 0 ? 0 : BIT.shins);
    copy(FROM, l.palm); copy(WAS, l.y);
    fix.R.add(r, keep); fix.L.add(l, keep * (1 - go));
    const level = dot(l.y, UP) * (1 - held), hanging = (hung ? BIT.lamp : 0) | (this.hat ? BIT.hat : 0);
    if (hung) lampBody(room, this.hookAt, this.lampTurn);
    // сбит с ног: тело кружится вокруг руки с фонарём, и поиск забредает за спину. Рука далеко ушла: ищем ещё раз от самого движения и берём ближнее
    let was = 0;
    for (let pass = 0; pass < 2; pass++) {
      for (let k = 0; k < ROUNDS; k++) {
        let bad = tied > 0 && this.#join(second, tied, true);
        this.#capsules(); weaponTurn(turn, r, roll);
        if (weapon) for (let e = 0; e < 2 && dentOf(DENT, weapon, r.palm, turn, room, BIT.hard | BIT.left | hanging, BIT.right, GAP, both > 0.5 ? second : -10, BIT.left); e++) { this.#push(r, ON.hand, 1); weaponTurn(turn, r, roll); this.#capsules(); bad = true; }
        if (offhand) { weaponTurn(LQ, l, 0); if (dentOf(DENT, offhand, l.palm, LQ, room, BIT.hard | BIT.right | hanging, BIT.left, GAP)) { this.#push(l, ON.hand, 1); this.#capsules(); bad = true; } }
        if (this.#fist(r) || this.#fist(l)) bad = true;
        if (this.shy && hung && go < 1 && this.#pastLamp(l, lamp, 2 * GAP - go * 0.09)) bad = true;
        if (inHand) {
          this.hang(LQ, l.y, this.#ease(dt), fling); lampBody(room, l.palm, LQ); // по отвесу: качание потом само уступит телу, а снятый наклонённым выпрямляется постепенно и руку не толкает
          if (dentOf(DENT, lamp, l.palm, LQ, room, around, BIT.left, GAP)) { this.#push(l, ON.hand, lit, l.palm); bad = true; }
          if (weapon) { this.#capsules(); lampBody(room, l.palm, LQ); if (dentOf(DENT, weapon, r.palm, turn, room, BIT.lamp, 0, GAP)) { this.#push(r, ON.hand, lit); bad = true; } }
        }
        if (held > 0) { const e = level - dot(l.y, UP); if (Math.abs(e) * held > 2e-3) { pull(PA, l, ON.hand, l.y, UP, 1, true); shift(e * held, l, PA); bad = true; } }
        if (!bad) break;
      }
      if (!this.thrown) break;
      const far = Math.max(turnOf(fix.R.from, r.turn), inHand ? turnOf(fix.L.from, l.turn) : 0);
      if (pass) { if (far > was * NEAR) { same(r, FAR_R); same(l, FAR_L); pose(r); pose(l); } } else if (far > FAR) { was = far; same(FAR_R, r); same(FAR_L, l); fix.R.back(r); fix.L.back(l); } else break;
    }
    // последнее слово за хватом: ладонь ровно на рукояти или ровно на крюке
    if (both > 0.98) for (let k = 0; k < 10 && this.#join(second, tied, false); k++);
    fix.R.keep(r); fix.L.keep(l);
    // жест быстр, а тело и фонарь на его пути: последний рывок сглаживается прошлым кадром, у самого крюка нет
    if (this.shy) { const k = Math.exp(-SOFT * dt) * Math.min(1, over.arm[0]) * (1 - go) * (1 - both); if (k > 0.01) { copy(this.#last.shoulder, l.shoulder); blend(l, this.#last, k); for (let e = 0; e < 3 && held > 0; e++) { const d = level - dot(l.y, UP); pull(PA, l, ON.hand, l.y, UP, 1, true); shift(d * held, l, PA); } } } // корпус за кадр повернулся: ручка фонаря снова по отвесу
    // только что сменил оружие: у новой вещи свои препятствия, рука к ним подходит, а не перескакивает; вторая рука ложится на древко тоже плавно
    if (this.swap > 0 && this.#was) { const k = Math.exp(-SLOW * dt) * this.swap * (1 - smooth(0, 0.3, both) * (1 - this.swap)); copy(this.#lastR.shoulder, r.shoulder); blend(r, this.#lastR, k); if (hung) { copy(this.#last.shoulder, l.shoulder); blend(l, this.#last, k * (1 - go)); } }
    same(this.#last, l); same(this.#lastR, r); this.#was = true;
    if (go === 1) { reach(l, this.hookAt, this.hookDir, 12); sub(N, l.palm, this.hookAt); this.off[0] = len(N); } else this.off[0] = 9;
    this.#capsules(); weaponTurn(turn, r, roll);
  }
  /** Рука, которая держит дужку на крюке, и доля пути к ней. */
  #toHook(go: number): void {
    const l = this.left, h = this.#hooked;
    h.thin[0] = l.thin[0];
    // решение прошлого кадра уже почти верно; первый раз начинаем с готовой руки
    if (!this.#warm) { this.#warm = true; same(h, HOOKED); }
    pose(h); reach(h, this.hookAt, this.hookDir, 12);
    sub(N, l.palm, h.palm); this.#path[0] = len(N);
    blend(l, h, go);
  }
  /** Рука на второй точке рукояти: от неё путь к крюку идёт напрямую, а не через покой. */
  #toGrip(second: number, share: number): void {
    const l = this.left, r = this.right, h = this.#gripped;
    h.thin[0] = 0;
    if (!this.#gripWarm) { this.#gripWarm = true; same(h, l); }
    copy(h.shoulder, l.shoulder); pose(h); mad(T, r.palm, r.y, second); copy(R, T); reach(h, R, r.y, 12);
    blend(l, h, share);
  }
  /** Сколько рука ждёт наклонённый фонарь, с. */
  readonly #wait = new Float64Array(1);
  /** Насколько рука прижата к груди. */
  readonly #tuck = new Float64Array(2);
  /** От свободной ладони до крюка, м. */
  readonly #path = new Float64Array(1);
  /** Сколько осталось от смены оружия, 1…0. */
  swap = 0;
  readonly #lastR: Arm = arm(-1); #was = false;
  /** Левая рука прошлого кадра. */
  readonly #last: Arm = arm(1);
  readonly #hooked: Arm = arm(1); #warm = false; readonly #gripped: Arm = arm(1); #gripWarm = false;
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
    const on = DENT.on, other = on === ARM_L || on === ARM_L + 1 || (on === LAMP && !this.lamp.hung) ? this.left : on === ARM_R || on === ARM_R + 1 ? this.right : null;
    if (!other) { shift(DENT.deep[0] * share, a, PA); return; }
    const where = on === LAMP ? ON.hand : on === ARM_L || on === ARM_R ? ON.upper : ON.fore;
    pull(PB, other, where, on === LAMP ? other.palm : DENT.to, DENT.n, -1);
    if (other === a) { for (let k = 0; k < 7; k++) PA[k] += PB[k]; shift(DENT.deep[0] * share, a, PA); } else shift(DENT.deep[0] * share, a, PA, other, PB);
  }
  /** Рука жеста мимо своего же висящего фонаря: он занял место первым. gap: от крюка запас растёт понемногу, иначе рука отскочила бы. */
  #pastLamp(a: Arm, lamp: Guard | null, gap: number): boolean {
    let bad = false;
    if (lamp && dentOf(DENT, lamp, this.hookAt, this.lampTurn, this.room, BIT.left, 0, gap) && DENT.on >= 0) { pull(PA, a, DENT.on === ARM_L ? ON.upper : ON.fore, DENT.to, DENT.n, -1); shift(DENT.deep[0], a, PA); this.#capsules(); bad = true; }
    if (dentBall(DENT, a.palm, FIST - 2 * GAP + gap, this.room, BIT.lamp)) { this.#push(a, ON.hand, 1); this.#capsules(); bad = true; }
    return bad;
  }
  /** Кулак и предплечье мимо головы и груди. */
  #fist(a: Arm): boolean {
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
  /** Поворот висящего фонаря: ручка d, качание swing вокруг неё, fling насколько корпус отнесён кувырком: в руке вбок, на крюке вдоль таза. */
  hang(out: Vec, d: Vec, swing: number, fling: number): void {
    const h = this.lamp.hung, D = this.hipsDown;
    put(DOWN, -UP[0] * (1 - fling) + (h ? D[0] : 1) * fling, -UP[1] * (1 - fling) + (h ? D[1] : 0) * fling, -UP[2] * (1 - fling) + (h ? D[2] : 0) * fling); copy(F, d); perp(DOWN, DOWN, F); cross(E, F, DOWN); // ручка лежит в ладони, корпус висит поперёк неё
    const c = Math.cos(swing), s = Math.sin(swing);
    put(DOWN, DOWN[0] * c + E[0] * s, DOWN[1] * c + E[1] * s, DOWN[2] * c + E[2] * s); cross(E, DOWN, F);
    M[0] = F[0]; M[1] = -DOWN[0]; M[2] = E[0]; M[3] = F[1]; M[4] = -DOWN[1]; M[5] = E[1]; M[6] = F[2]; M[7] = -DOWN[2]; M[8] = E[2];
    fromMatrix(out, 0, M);
  }
  /** Отклонение возвращается к отвесу. */
  #ease(dt: number): number { return this.lean > 0 ? Math.max(0, this.lean - BACK * dt) : Math.min(0, this.lean + BACK * dt); }
  /** За что фонарь подвешен: ладонь или крюк. Место и ось ручки. */
  attach(): void { const h = this.lamp.hung; copy(this.lampAt, h ? this.hookAt : this.left.palm); copy(this.axis, h ? this.hookDir : this.left.y); const f = smooth(0, 1, this.lamp.fly[0]); if (f > 0) { lerp(this.lampAt, this.lampAt, this.#tossAt, f); this.lampAt[0] += 4 * ARC * f * (1 - f); } }
  readonly axis = vec();
  /** Повернуть фонарь: висит по отвесу, качается и отклоняется от тела и земли ровно настолько, чтобы в них не войти. */
  setLamp(lamp: Guard | null, fling: number, swing: number, dt: number): void {
    const { lampAt, lampTurn, room, axis } = this, hung = this.lamp.hung;
    if (lamp) {
      const mask = BIT.hard | BIT.right | (hung && !this.shy && (fling > 0 || this.lamp.n[0] < 0.3) ? BIT.left : 0), own = hung && this.lamp.n[0] < 0.3 ? 0 : BIT.left; this.#capsules();
      const into = (a: number): number => { this.hang(LQ, axis, a, fling); return dentOf(DENT, lamp, lampAt, LQ, room, mask, own, GAP) ? DENT.deep[0] : 0; };
      let a = this.#ease(dt), deep = into(swing + a);
      if (hung || this.lamp.n[0] > 0 || fling === 0) {
        // ищем ближайший свободный угол в обе стороны; прямо висит свободно, значит возвращается, даже если отклонился далеко
        if (deep > 0 && into(swing) > 0) {
          let up = a, down = a, du = deep, dd = deep, best = deep;
          for (let k = 0; k < 24 && best > 0; k++) {
            let at = 0;
            if (k % 2) at = up += clamp(du * 1.6, 0.06, 0.3); else at = down -= clamp(dd * 1.6, 0.06, 0.3);
            if (at > 1.9 || at < -1.9) continue;
            const d = into(swing + at); if (k % 2) du = d; else dd = d;
            if (d < best) { best = d; a = at; }
          }
        }
      } else if (deep > 0) { let lo = 0, hi = 1; for (let k = 0; k < 5; k++) { const m = (lo + hi) / 2; if (into(a + swing * m) > 0) hi = m; else lo = m; } swing *= lo; } // в руке уступает только качание, остальное отводит рука
      this.lean = a;
    } else this.lean = 0;
    this.hang(lampTurn, axis, swing + this.lean, fling);
    const f = smooth(0, 1, this.lamp.fly[0]); if (f > 0) { const p = lampTurn, q = this.#tossTurn, sg = p[0] * q[0] + p[1] * q[1] + p[2] * q[2] + p[3] * q[3] < 0 ? -1 : 1; let n = 0; for (let c = 0; c < 4; c++) { p[c] += (q[c] * sg - p[c]) * f; n += p[c] * p[c]; } n = Math.sqrt(n); for (let c = 0; c < 4; c++) p[c] /= n; }
    lampBody(room, lampAt, lampTurn);
  }
}
/** Рука на крюке, когда герой стоит прямо. */
export const HOOKED = arm(1); HOOKED.thin[0] = SHAPES.bail.thin; plan(HOOKED, HOOK, HOOK_DIR, vec(0, 1.475, -0.04), null);
function same(o: Arm, a: Arm): void { copy(o.shoulder, a.shoulder); for (let k = 0; k < 4; k++) { o.turn[k] = a.turn[k]; o.joints[k] = a.joints[k]; } }
/** Угол между двумя поворотами, рад. */
const turnOf = (p: ArrayLike<number>, q: ArrayLike<number>): number => 2 * Math.acos(Math.min(1, Math.abs(p[0] * q[0] + p[1] * q[1] + p[2] * q[2] + p[3] * q[3])));
/** Увести руку o к руке a на долю k по углам. */
function blend(o: Arm, a: Arm, k: number): void {
  const p = o.turn, q = a.turn, sg = p[0] * q[0] + p[1] * q[1] + p[2] * q[2] + p[3] * q[3] < 0 ? -1 : 1; let n = 0;
  lerp(o.shoulder, o.shoulder, a.shoulder, k);
  for (let c = 0; c < 4; c++) { p[c] += (q[c] * sg - p[c]) * k; n += p[c] * p[c]; o.joints[c] += (a.joints[c] - o.joints[c]) * k; }
  n = Math.sqrt(n); for (let c = 0; c < 4; c++) p[c] /= n;
  clampJoints(o); pose(o);
}
/** Свободная левая рука, пока фонарь на крюке: с рукояти уходит к груди, оттуда вбок, мимо конца шарфа и края накидки. У видов, у которых он висит всегда, остаётся у груди: сбоку она толкала бы его. */
const CHEST = arm(1), TUCKED = arm(1), TUCK = arm(1), GESTURE = arm(1); plan(CHEST, vec(-0.05, 0.88, 0.4), vec(-0.3, 0.95, 0.1), vec(0, 1.475, -0.04), null); plan(TUCKED, vec(0.34, 0.78, 0.36), vec(-0.6, 0.6, 0.5), vec(0, 1.475, -0.04), null);
/** Поставить ладонь в точку at осью вдоль dir. */
function reach(o: Arm, at: Vec, dir: Vec, n: number): void {
  for (let k = 0; k < n; k++) {
    let bad = false;
    sub(N, at, o.palm); const d = len(N); if (d > 2e-4) { norm(N); pull(PA, o, ON.hand, o.palm, N, 1); shift(d, o, PA); bad = true; }
    cross(N, o.y, dir); const s = len(N); if (s > 1e-3) { perp(N, dir, o.y); pull(PA, o, ON.hand, o.y, N, 1, true); shift(Math.min(0.5, s), o, PA); bad = true; }
    if (!bad) return;
  }
  // место важнее наклона
  for (let k = 0; k < 4; k++) { sub(N, at, o.palm); const d = len(N); if (d < 2e-4) return; norm(N); pull(PA, o, ON.hand, o.palm, N, 1); shift(d, o, PA); }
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
/** Как быстро отклонённый фонарь возвращается к отвесу, рад/с. */
const BACK = 7, /** и ладонь отпускает рукоять, долей в секунду. */ LET = 8, /** и сколько рука ждёт наклонённый фонарь, с. */ WAIT = 0.25;
/** Фонарь летит к крюку дугой наружу, мимо локтя, м. */
const ARC = 0.12;
/** За сколько рука бросает путь к крюку, с. */
const LEAVE = 0.18;
/** Как быстро сглаженная рука догоняет жест, 1/с. */
const SOFT = 36, SLOW = 18;
/** Дальше этого поправка руки подозрительна, рад. */
const FAR = 0.8, NEAR = 0.7;
const FAR_R = arm(-1), FAR_L = arm(1);
const DENT = dent(), PA = new Float64Array(7), PB = new Float64Array(7), UP = vec(0, 1, 0), FROM = vec(), WAS = vec(), DOWN = vec(), E = vec(), F = vec(), G = vec(), N = vec(), R = vec(), T = vec(), A = vec(), B = vec(), AX = vec(), LQ = quat(), RQ = quat(), M = matrix();
