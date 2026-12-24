// Из мира игры в движения: по состоянию и событиям sim решает, что герой сейчас играет. Мир только читает и ничего от него не просит, поэтому управление картинку не ждёт.
import type { Sim } from '../../core/api.ts';
import type { GameEvent } from '../../core/events.ts';
import { HERO } from '../../data/rules.ts';
import type { Act, Hero, HeroInput } from './body.ts';
import { ARTIFACT, GESTURES } from './gestures.ts';
import { movesOf } from './moves.ts';

/** Угол sim в поворот модели. */
export const faceOf = (angle: number): number => Math.PI / 2 - angle;
/** Времена без пары в данных: игра их не ждёт, картинка знает их одна. */
export const TIMES = { death: { touch: 0.7, total: 1.4 }, rise: { touch: 0.35, total: 0.8 }, rest: { touch: 0.7, total: 1e6 }, shoot: { touch: 0.05, total: 0.42 } } as const;
/** Выстрел у каждого вида свой: отдача, потом рука берёт или взводит следующее. Короче темпа из данных, поэтому повтор его не рвёт. ready: когда снаряд снова в руке. */
export const SHOTS: Readonly<Record<string, { touch: number; total: number; ready?: number }>> = { bow: { touch: 0.05, total: 0.5 }, crossbow: { touch: 0.04, total: 0.58 }, sling: { touch: 0.06, total: 0.95, ready: 0.5 }, wand: { touch: 0.05, total: 0.3 }, disc: { touch: 0.05, total: 0.55, ready: 0.3 } };
/** Луч держат сколько хотят: рука поднялась и стоит. */
const HOLD = { touch: 0.12, total: 1e6 } as const;
/** За кадр дальше этого, м, герой не добежит и не докатится: это перенос. */
const JUMP = 2.5;
type Slot = 'melee' | 'ranged';

export class Drive {
  readonly input: HeroInput = { x: 0, z: 0, face: 0, vx: 0, vz: 0, act: null, over: null, dash: undefined };
  /** Что достать рукой: 'potion' или id артефакта. Модель ставит HeroView.item. */
  item = '';
  /** Чем герой дрался последним: эту вещь держать в руке. */
  slot: Slot = 'melee';
  readonly #hero: Hero;
  readonly #act: Act = { id: '', t: 0, touch: 1, total: 1 }; readonly #over: Act = { id: '', t: 0, touch: 1, total: 1 };
  /** Жест, выстрел, вставание и отдых идут по своим часам: в мире это одно событие. */
  #gesture = ''; #since = 0; #shot = 9; #rise = 9; #rest = -1; #thrown = 0; #roll = 0; #fresh = true; #known = new Set<string>(); #family = '';
  constructor(hero: Hero) { this.#hero = hero; }

  #start(id: string, item = ''): void { this.#gesture = id; this.#since = 0; this.item = item; this.#rest = -1; }
  /** Каждое событие мира, по порядку. */
  hear(e: GameEvent, s: Sim): void {
    const me = s.w.hero.id;
    switch (e.type) {
      case 'hit': {
        // яд и огонь капают каждые полсекунды: от них герой не дёргается
        if (e.target !== me || e.kind === 'status' || e.amount + e.absorbed <= 0) break;
        const max = s.hero.actor().maxHp; this.#hero.hurt(e.dirX, e.dirZ, (e.heavy ? 0.5 : 0) + (4 * e.amount) / Math.max(1, max));
        if (e.heavy) this.#thrown = Math.atan2(e.dirX, e.dirZ);
        this.#rest = -1; break;
      }
      case 'potion': this.#start('potion', 'potion'); break;
      case 'artifact': this.#start(ARTIFACT[e.id] ?? 'boost', e.id); break;
      case 'flash': this.#start('flash'); break;
      case 'dodge': if (e.actor === me) this.#roll = Math.atan2(e.dirX, e.dirZ); break;
      case 'shot': if (e.owner === me && s.hero.weapon('ranged')?.family === e.def) { this.#shot = 0; this.slot = 'ranged'; } break;
      case 'swing': if (e.actor === me) this.slot = 'melee'; break;
      // открыл сам и сразу: сундук, рычаг, записка. После удержания рука уже всё сделала
      case 'prop': if (e.prop === s.w.hero.useProp && !s.w.hero.useTime && s.w.hero.useLeft < 0) this.#start('take'); break;
      case 'rest': this.#rest = 0; this.#gesture = ''; break;
      case 'revive': this.#rise = 0; this.#gesture = ''; this.#fresh = true; break;
    }
  }
  #set(id: string, t: number, time: { touch: number; total: number }): Act { const a = this.#act; a.id = id; a.t = t; a.touch = time.touch; a.total = time.total; return a; }

  /** Какая вещь сейчас в руке. Знать надо до step: новую вещь надевают в том же кадре. */
  pick(s: Sim): Slot { const a = s.hero.actor().action; if (a) this.slot = a.id === s.hero.weapon('ranged')?.family ? 'ranged' : 'melee'; return this.slot === 'ranged' && s.hero.weapon('ranged') ? 'ranged' : 'melee'; }
  /** Вход героя на этот кадр. x, z: сглаженное место, если его считает камера; dt: сколько прошло игрового времени. */
  step(s: Sim, dt: number, x = s.hero.actor().x, z = s.hero.actor().z): HeroInput {
    const i = this.input, h = s.w.hero, me = s.hero.actor(), now = s.w.time, a = me.action, walks = Math.hypot(me.vx, me.vz) > 0.3;
    this.#since += dt; this.#shot += dt; this.#rise += dt;
    if (this.#fresh || Math.abs(x - i.x) + Math.abs(z - i.z) > JUMP) { this.#fresh = false; this.#hero.teleport(); }
    i.x = x; i.z = z; i.vx = me.vx; i.vz = me.vz; i.face = faceOf(me.face); i.dash = undefined;
    const ranged = s.hero.weapon('ranged')?.family; if (a && this.#family !== a.id) { this.#family = a.id; this.#known = new Set(movesOf(a.id)); } this.pick(s);
    const shot = SHOTS[ranged ?? ''] ?? TIMES.shoot; this.#hero.loaded = this.slot !== 'ranged' || shot.ready === undefined || (this.#shot > shot.ready && h.ammo >= 1 - 1e-6);
    const down = h.downUntil - now, hit = a ? `${a.id}.${a.step}` : '';
    if (h.reviveAt) { i.act = this.#set('death', now - (h.reviveAt - HERO.reviveDelay), TIMES.death); this.#gesture = ''; this.#rest = -1; }
    else if (down > 0) { i.act = this.#set('down', HERO.downTime - down, { touch: HERO.downTime / 2, total: HERO.downTime }); i.dash = this.#thrown; }
    else if (me.data.roll && me.drive) { i.act = this.#set('dodge', me.drive.t, { touch: me.drive.time / 2, total: me.drive.time }); i.dash = this.#roll; i.vx = (me.drive.x - me.drive.x0) / me.drive.time; i.vz = (me.drive.z - me.drive.z0) / me.drive.time; }
    else if (a && this.#known.has(hit)) i.act = this.#set(hit, a.t, a.phase === 'hold' ? HOLD : { touch: a.windup, total: a.total });
    else if (this.#shot < shot.total) i.act = this.#set('shoot', this.#shot, shot);
    // встал и отдыхает, только пока игрок сам не тронулся
    else if (this.#rise < TIMES.rise.total && !walks) i.act = this.#set('rise', this.#rise, TIMES.rise);
    else if (this.#rest >= 0 && !walks) { this.#rest += dt; i.act = this.#set('rest', this.#rest, TIMES.rest); }
    else i.act = null;
    if (walks || i.act?.id === 'dodge') this.#rest = -1; if (walks) this.#rise = 9;
    // ───── жест
    const g = GESTURES[this.#gesture], o = this.#over;
    if (h.held.use && h.useTime > 0 && h.useLeft > 0 && h.useLeft < h.useTime) {
      const id = s.prop(h.useProp)?.def === 'mound' ? 'dig' : 'light';
      o.id = id; o.t = h.useTime - h.useLeft; o.touch = GESTURES[id].touch; o.total = GESTURES[id].total; i.over = o; this.item = '';
    } else if (g && this.#since < g.total) { o.id = this.#gesture; o.t = this.#since; o.touch = g.touch; o.total = g.total; i.over = o; } else { i.over = null; this.#gesture = ''; }
    return i;
  }
}
