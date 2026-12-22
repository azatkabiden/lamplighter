import type { Sim } from '../../core/api.ts';
import type { GameEvent } from '../../core/events.ts';
import { HostError, toHostError } from '../host.ts';
import type { Host, HostCode } from '../host.ts';
import { seal } from './format.ts';
import type { Head } from './format.ts';
import { capture, cardOf, checkNumbers } from './world.ts';

const EVERY = 30_000, RETRY = 10_000;
/** События чаще раза в секунду идут одной записью. */
const GAP = 1000;
/** Оболочка молчит дольше: считаем сбоем. Опоздавшая запись не страшна, её номер меньше. */
const SILENT = 10_000;
/** Больше знаков host не пустит с keepalive. */
const LAST_CHARS = 20_000;

/** Для сообщения «нет места» и «сбой записи». savedAt: часы последней удачной записи, 0 — ещё не было. */
export interface SaveState { failed: HostCode | null; savedAt: number }

export interface Writer {
  readonly state: SaveState;
  onState(on: (s: SaveState) => void): void;
  /** Слушатель мира: передать в createSim({ listeners }). При открытии места уже подключён. */
  hear(e: GameEvent): void;
  /** Чей мир писать. Новое место, вылазка или лагерь пишутся сразу. */
  use(s: Sim): void;
  /** Каждый кадр после шагов, и на паузе тоже. now — время кадра, мс. */
  frame(now: number): void;
  /** «Сохранить и выйти», before-quit на Mac: дописать всё. false — не вышло, спросить игрока. */
  flush(): Promise<boolean>;
  /** Страница закрывается, ждать нельзя. */
  last(): void;
  /** Место больше не пишется и свободно для других окон. */
  close(): Promise<void>;
}

/** Мгновенно: попытка и маяк не должны потеряться даже за секунду. */
const AT_ONCE = new Set<GameEvent['type']>(['heroDown', 'beacon', 'runOver', 'bossStart', 'bossEnd']);
const SOON = new Set<GameEvent['type']>(['rest', 'revive', 'levelUp', 'unlock', 'achievement', 'equipped', 'secret', 'phase']);
function urgency(e: GameEvent): 0 | 1 | 2 {
  if (AT_ONCE.has(e.type)) return 2;
  if (SOON.has(e.type)) return 1;
  // Вещь лежит в мире с выпадения, покупка и разбор меняют угольки. Сами угольки с врагов ждут общей записи.
  if (e.type === 'drop') return e.kind === 'embers' || e.kind === 'spark' ? 0 : 1;
  if (e.type === 'pickup') return e.kind === 'embers' || e.kind === 'spark' ? 0 : 1;
  if (e.type === 'embers') return e.why === 'drop' ? 0 : 1;
  return 0;
}

export function makeWriter(host: Host, key: string, from: Head | null, free: () => void): Writer {
  let sim: Sim | null = null, seq = from?.seq ?? 0;
  /** 0 — ждёт общей записи, 1 — скоро, 2 — сейчас. */
  let want: 0 | 1 | 2 = 0, dirty = false, lastTick = -1;
  let now = 0, wroteAt = -Infinity, failedAt = -Infinity;
  /** Снятое ждёт следующего кадра, готовый текст ещё одного. */
  let ready: { head: Head; body: string } | null = null, sealed: string | null = null, flying: Promise<boolean> | null = null;
  const state: SaveState = { failed: null, savedAt: from?.time ?? 0 }, watchers: ((s: SaveState) => void)[] = [];

  function snap(short = false): { head: Head; body: string } {
    const s = sim!;
    const got = { head: { seq: ++seq, time: Date.now(), packed: short, card: cardOf(s.w) }, body: capture(s, short) };
    want = 0; dirty = false; lastTick = s.w.tick; wroteAt = now;
    return got;
  }
  function done(failed: HostCode | null): boolean {
    const changed = failed !== state.failed;
    state.failed = failed;
    if (failed) { failedAt = now; dirty = true; } else state.savedAt = Date.now();
    if (changed) for (const w of watchers) w(state);
    return !failed;
  }
  /** Числа проверяются по живому миру: NaN сам не проходит, за кадр не исчезнет. */
  function finish(it: { head: Head; body: string }): string {
    checkNumbers(sim!.w, '');
    return seal(it.head, it.body);
  }
  function send(text: string): Promise<boolean> {
    let timer: ReturnType<typeof setTimeout>;
    const silent = new Promise<never>((_, no) => { timer = setTimeout(() => no(new HostError('io')), SILENT); });
    const run: Promise<boolean> = Promise.race([host.save(key, text), silent])
      .then(() => done(null), (e: unknown) => done(toHostError(e).code))
      .finally(() => { clearTimeout(timer); if (flying === run) flying = null; });
    return (flying = run);
  }

  const writer: Writer = {
    state,
    onState(on) { watchers.push(on); },
    hear(e) {
      const u = urgency(e);
      if (u > want) want = u;
      if (u) dirty = true;
    },
    use(s) {
      s.w.profile.createdAt ||= Date.now();
      if (s !== sim) ready = sealed = null;
      sim = s; want = 2; dirty = true;
    },
    frame(t) {
      now = t;
      if (!sim || flying) return;
      // В мире NaN: прошлая запись цела, говорим о сбое и пробуем позже.
      try {
        // Снять мир, посчитать сумму, отдать оболочке: каждое в свой кадр.
        if (sealed) { const text = sealed; sealed = null; void send(text); return; }
        if (ready) { const it = ready; ready = null; sealed = finish(it); return; }
        if (state.failed && now - failedAt < RETRY) return;
        const age = now - wroteAt, changed = dirty || sim.w.tick !== lastTick;
        if (want === 2 || (want === 1 && age >= GAP) || (changed && (age >= EVERY || state.failed))) ready = snap();
      } catch (e) { console.error(e); done('io'); }
    },
    async flush() {
      while (flying) await flying;
      ready = sealed = null;
      if (!sim) return true;
      try {
        sim.command({ type: 'scrapCommit' });
        return await send(finish(snap()));
      } catch (e) { console.error(e); return done('io'); }
    },
    last() {
      if (!sim) return;
      try {
        sim.command({ type: 'scrapCommit' });
        const text = finish(snap(true));
        if (text.length >= LAST_CHARS) console.info(`Последняя запись велика: ${text.length} знаков`);
        void host.save(key, text, true).catch(() => {});
      } catch (e) { console.error(e); }
    },
    async close() {
      sim = null; ready = sealed = null;
      while (flying) await flying;
      free();
    },
  };
  return writer;
}
