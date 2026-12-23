// Где фонарь: в левой ладони или на крюке сбоку от пояса. Третьего нет: сам он не перемещается ни на кадр. Чтобы переложить его, рука приходит к крюку,
// кисть смыкается на дужке, и только тогда фонарь меняет хозяина: место у ладони и у крюка в этот миг одно.
import { clamp, vec } from '../anim/vec.ts';

/** Крюк на кронштейне от пояса: точка дужки и ось её ручки в покое, ведёт таз. Высота от длины фонаря: от дужки до дна 0,73 м, иначе в приседе он встаёт на землю и торчит наискось.
 * Вбок ровно настолько, чтобы висеть рядом с ногой. Место найдено перебором: рядом с ладонью покоя, рука перекладывает фонарь почти не двигаясь. */
export const HOOK = vec(0.63, 1.03, 0.2), HOOK_DIR = vec(-0.3090, 0, 0.9511);
/** Разгон руки к крюку и от него, долей пути в с²: туда 0,19 с, обратно 0,2 с. Пальцы смыкаются за CLOSE с. */
const PUSH = 112, BACK = 95, CLOSE = 0.05, STEP = 0.004;
/** Дальше этого от крюка ладонь его не достала, м. */
const NEAR = 0.004;
/** Путь ладони до крюка длиннее этого, м, рука проходит дольше, а не быстрее: на боковом бегу таз уносит крюк за спину. */
const PATH = 0.5;

export class Lamp {
  /** На крюке. */
  hung = false;
  /** Рука у крюка 0…1, её скорость, кисть сомкнута на дужке 0…1. */
  readonly n = new Float64Array(3);
  reset(hung: boolean): void { this.hung = hung; this.n[0] = this.n[1] = 0; this.n[2] = hung ? 0 : 1; }
  /** want: фонарь должен быть на крюке. stay: рукам не до фонаря: та, что уже у крюка, на нём и остаётся. off: насколько ладонь прошлого кадра не дошла до крюка, [м]. */
  step(want: boolean, stay: boolean, off: Float64Array, path: Float64Array, dt: number, /** рука спешит за вещью: путь вдвое быстрее */ quick = false): void {
    const n = this.n, subs = Math.max(1, Math.ceil(dt / STEP)), h = dt / subs;
    for (let k = 0; k < subs; k++) {
      const move = want !== this.hung, let_ = !move && this.hung && n[0] > 0.98 && n[2] > 0.35, goal = move || let_ || (stay && this.hung && n[0] > 0.8) ? 1 : 0, far = goal - n[0], push = (goal ? PUSH * (quick ? 4 : 1) : BACK * (quick ? 3 : 1)) / Math.max(1, path[0] / PATH);
      // разгон и торможение без рывка, даже если рука передумала на полпути
      const want_ = Math.sign(far) * Math.sqrt(2 * push * Math.abs(far)); n[1] += clamp(want_ - n[1], -push * h, push * h); n[0] += n[1] * h;
      if ((goal - n[0]) * far <= 0 || (Math.abs(goal - n[0]) < 2e-3 && Math.abs(n[1]) < 2)) { n[0] = goal; n[1] = 0; }
      n[2] = clamp(n[2] + ((this.hung ? move && n[0] === 1 : true) ? h : -h) / (quick ? CLOSE / 2 : CLOSE));
      if (move && n[0] === 1 && n[2] === 1 && off[0] < NEAR) this.hung = want;
    }
  }
}
