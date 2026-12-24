import type { Sim } from '../../core/api.ts';
import type { Input } from '../../core/commands.ts';
import { blankActor, blankShot, blankZone, buttons } from '../../core/make.ts';
import { hashText } from '../../core/rng.ts';
import type { Drop, Profile, Run, World } from '../../core/types.ts';
import { scrapEnded } from '../../sim/loot/index.ts';
import { SAVE_VERSION, loadSim, newProfile } from '../../sim/sim.ts';
import type { SimOptions } from '../../sim/sim.ts';
import type { Card } from './format.ts';

export interface Body { v: number; map: number; w: World }

// ───────────── Снять мир

const maps = new WeakMap<object, number>();
/** Карта за вылазку не меняется, а считать её отпечаток дорого. */
function mapHash(s: Sim): number {
  let h = maps.get(s.map);
  if (h === undefined) { h = hashText(JSON.stringify(s.map)); maps.set(s.map, h); }
  return h;
}

/** NaN в JSON станет null: лучше оставить прошлую целую запись. */
export function checkNumbers(v: unknown, path: string): void {
  if (typeof v === 'number') { if (!Number.isFinite(v)) throw new Error(`В мире ${v} в поле ${path}`); } else if (v && typeof v === 'object') for (const k in v) checkNumbers((v as Record<string, unknown>)[k], k);
}
const ACTOR = blankActor(), SHOT = blankShot(), ZONE = blankZone();
/** Без полей, равных пустому образцу: loadSim вернёт их сам. Сменил значение образца в core/make: нужен шаг переноса. */
function lean<T extends object>(it: T, blank: T): Partial<T> {
  const out: Partial<T> = {};
  for (const k in it) if (it[k] !== blank[k]) out[k] = it[k];
  return out;
}

/** То же, что s.save(), но дешевле: зовётся посреди боя. Проверка чисел отдельно, checkNumbers. short: до 4 знаков после запятой, чтобы последняя запись влезла в keepalive. */
export function capture(s: Sim, short = false): string {
  const w = {
    ...s.w,
    actors: s.w.actors.map((a) => { const o = { ...lean(a, ACTOR), mods: lean(a.mods, ACTOR.mods) }; if (short) { o.px = a.x; o.pz = a.z; o.pface = a.face; } return o; }),
    shots: s.w.shots.map((o) => lean(o, SHOT)),
    zones: s.w.zones.map((o) => lean(o, ZONE)),
  };
  // Вниз, а не до ближайшего: здоровья от округления не прибавится.
  const round = short ? (_k: string, v: unknown): unknown => (typeof v === 'number' && !Number.isInteger(v) ? Math.floor(v * 1e4) / 1e4 || v : v) : undefined;
  // По полям, а не целиком: одно неудобное поле переводит JSON.stringify в V8 на путь впятеро медленнее для всего объекта.
  const parts = Object.entries(w).map(([k, v]) => `"${k}":${JSON.stringify(v, round)}`);
  return `{"v":${SAVE_VERSION},"map":${mapHash(s)},"w":{${parts.join()}}}`;
}

export const cardOf = (w: World): Card => ({
  kind: w.run.kind, level: w.run.level, difficulty: w.run.difficulty,
  heroLevel: w.profile.level, seconds: w.profile.playSeconds + w.time, createdAt: w.profile.createdAt, beacons: { ...w.profile.beacons },
});

// ───────────── Перенос со старых версий мира

/** steps[n] переводит мир версии n в n + 1. Новая SAVE_VERSION: добавить сюда шаг и образец в tools/fixtures/save. */
export const steps: Record<number, (w: World) => void> = {};

export function migrate(body: Body): Body {
  while (body.v < SAVE_VERSION && steps[body.v]) { steps[body.v](body.w); body.v++; }
  return body;
}

// ───────────── Продолжить

/** Почему вылазку нельзя продолжить: генератор строит другую карту; мир другой версии; мир не запускается (содержимое убрали). */
export type EndReason = 'generator' | 'version' | 'content';
/** over: уже наступивший конец остаётся как был. Иначе lost (попытки кончились), win («забрать» в Бездне, маяк уже горел) или left, добровольный возврат. Последствия ведут campaign и abyss. */
export interface Ended {
  why: EndReason; run: Run; over: 'win' | 'lost' | 'left';
  /** Что осталось лежать на земле: отдаёт игроку campaign. */
  drops: Drop[];
  /** Сколько длилась вылазка. */
  seconds: number;
}
export type Loaded =
  /** Дальше играем. run.over уже стоит: показать итоги. */
  | { sim: Sim; profile: Profile; ended: null }
  /** Вылазки больше нет, прогресс цел. ended = null: герой был в лагере, говорить не о чем. */
  | { sim: null; profile: Profile; ended: Ended | null };

const idle = (): Input => ({ moveX: 0, moveZ: 0, aimX: 0, aimZ: 0, held: buttons(false), pressed: [], commands: [], assist: false });

/** Мир не правим: героя на привал и новый бой с боссом ставят сами модули в своём resume. */
export function resume(body: Body, o: SimOptions = {}): Loaded {
  if (body.v > SAVE_VERSION) throw new Error('future');
  const w = migrate(body).w as World | undefined;
  // Без прогресса мир не поднять: молча начать новый значило бы потерять старый. Возьмут прежнюю копию.
  if (!w || typeof w.profile !== 'object' || !w.profile || !w.run) throw new Error('broken');
  w.profile = { ...newProfile(), ...w.profile };
  try {
    if (body.v !== SAVE_VERSION) throw new Error('version');
    const text = JSON.stringify(body);
    // Проба без слушателей: мир, который падает на первом шаге, падал бы при каждом запуске.
    // Полей новой версии, которых в файле нет, хватились бы только в виде NaN.
    const probe = loadSim(text, { ...o, listeners: [], resume: true });
    probe.step(idle());
    checkNumbers(probe.w, '');
    const sim = loadSim(text, { ...o, resume: true });
    return { sim, profile: sim.w.profile, ended: null };
  } catch (e) {
    const code = (e as Error).message, why: EndReason = code === 'map' ? 'generator' : code === 'version' ? 'version' : 'content';
    if (why === 'content') console.info(`Вылазка не продолжилась: ${String(e)}`);
    const ended = w.run.kind === 'camp' ? null : endOf(w, why);
    // Мира нет, а разбор ещё ждал: его угольки принадлежат той вылазке, а не лагерю.
    if (ended) scrapEnded(w.profile, ended.run);
    return { sim: null, profile: aged(w), ended };
  }
}

function endOf({ run, drops, time }: World, why: EndReason): Ended {
  // Герой лежит без попыток, а runOver придёт только через 2 с. Маяк уже горит: победа.
  const dead = run.kind !== 'camp' && !run.done && run.tries <= 0;
  const over = run.over || (dead ? 'lost' : run.kind === 'abyss' || run.done ? 'win' : 'left');
  return { why, over, drops, seconds: time, run: { ...run, over, done: run.done || over === 'win' } };
}

/** Время вылазки уходит в общее. */
function aged(w: World): Profile {
  w.profile.playSeconds += w.time;
  return w.profile;
}

/** Прогресс для следующего места: вылазка → лагерь → вылазка. */
export function leave(s: Sim): Profile {
  s.command({ type: 'scrapCommit' });
  return aged(JSON.parse(JSON.stringify(s.w)) as World);
}
