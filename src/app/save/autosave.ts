import type { Sim } from '../../core/api.ts';
import type { GameEvent } from '../../core/events.ts';
import { HostError, toHostError } from '../host.ts';
import type { Host, HostCode } from '../host.ts';
import { seal } from './format.ts';
import type { Head } from './format.ts';
import type { Send } from './send.ts';
import { SAVE_VERSION } from '../../sim/sim.ts';
import { left } from './handover.ts';
import { capture, cardOf, checkNumbers } from './world.ts';

const EVERY = 30_000, RETRY = 10_000;
/** События чаще раза в секунду идут одной записью. */
const GAP = 1000;
/** Оболочка молчит дольше: считаем сбоем. Опоздавшая запись не страшна, её номер меньше. */
const SILENT = 10_000;
/** На выходе оболочка Mac ждёт 3 с, потом закрывается сама. */
const QUIT = 2500;
/** Больше знаков host не пустит с keepalive. */
const LAST_CHARS = 20_000;

/** Для сообщения «нет места» и «сбой записи». savedAt: часы последней удачной записи, 0 — ещё не было. */
export interface SaveState { failed: HostCode | null; savedAt: number }

export interface Writer {
  readonly state: SaveState;
  onState(on: (s: SaveState) => void): void;
  /** Слушатель мира: передать в createSim({ listeners }). При открытии места уже подключён. */
  hear(e: GameEvent): void;
  /** Интерфейс изменил мир командой: слот артефакта, замок, чара, линза. app зовёт после каждой s.command, событий у многих команд нет. */
  touch(): void;
  /** Чей мир писать. Новое место, вылазка или лагерь пишутся сразу. */
  use(s: Sim): void;
  /** Каждый кадр после шагов, и на паузе тоже. now — время кадра, мс. */
  frame(now: number): void;
  /** «Сохранить и выйти», before-quit на Mac: дописать всё, не дольше 2,5 с. false — не вышло, спросить игрока. */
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
  if (e.type === 'drop' || e.type === 'pickup') return e.kind === 'embers' || e.kind === 'spark' ? 0 : 1;
  if (e.type === 'embers') return e.why === 'drop' ? 0 : 1;
  return 0;
}

export function makeWriter(host: Host, key: string, from: Head | null, free: () => void, put: Send = (k, text) => host.save(k, text)): Writer {
  let sim: Sim | null = null, seq = from?.seq ?? 0;
  /** 0 — ждёт общей записи, 1 — скоро, 2 — сейчас. */
  let want: 0 | 1 | 2 = 0, dirty = false, lastTick = -1;
  let now = 0, wroteAt = -Infinity, failedAt = -Infinity;
  let job: Generator<void, void> | null = null, flying: Promise<boolean> | null = null;
  const state: SaveState = { failed: null, savedAt: from?.time ?? 0 }, watchers: ((s: SaveState) => void)[] = [];

  function snap(short = false): { head: Head; body: string } {
    const s = sim!;
    const got = { head: { seq: ++seq, time: Date.now(), packed: short, world: SAVE_VERSION, card: cardOf(s.w) }, body: capture(s, short) };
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
  /** Снять мир, проверить, посчитать сумму, отдать оболочке: каждое в свой кадр. */
  function* work(): Generator<void, void> {
    const it = snap();
    yield;
    // По живому миру: NaN сам не проходит, за кадр не исчезнет.
    checkNumbers(sim!.w, '');
    yield;
    const text = seal(it.head, it.body);
    yield;
    void send(text);
  }
  function whole(short = false): string {
    const it = snap(short);
    checkNumbers(sim!.w, '');
    return seal(it.head, it.body);
  }
  function send(text: string): Promise<boolean> {
    let timer: ReturnType<typeof setTimeout>;
    const silent = new Promise<never>((_, no) => { timer = setTimeout(() => no(new HostError('io')), SILENT); });
    const run: Promise<boolean> = Promise.race([put(key, text), silent])
      .then(() => null, (e: unknown) => toHostError(e).code)
      .then((failed) => {
        clearTimeout(timer);
        // На выходе новую запись отправили, не дождавшись этой: о состоянии судим по новой.
        if (flying !== run) return !failed;
        flying = null;
        return done(failed);
      });
    return (flying = run);
  }

  /** Вкладку прячут перед закрытием, а Safari без keepalive последнюю запись может и не отдать. Разбор не завершаем: игрок может вернуться. */
  const page = globalThis.document as Document | undefined;
  function hidden(): void {
    if (page!.visibilityState !== 'hidden' || !sim || (!dirty && sim.w.tick === lastTick)) return;
    job = null;
    try { void send(whole()); } catch (e) { console.error(e); done('io'); }
  }
  page?.addEventListener('visibilitychange', hidden);

  const writer: Writer = {
    state,
    onState(on) { watchers.push(on); },
    hear(e) {
      const u = urgency(e);
      if (u > want) want = u;
      if (u) dirty = true;
    },
    touch() { if (want < 1) want = 1; dirty = true; },
    use(s) {
      s.w.profile.createdAt ||= Date.now();
      if (s !== sim) job = null;
      sim = s; want = 2; dirty = true;
    },
    frame(t) {
      now = t;
      if (!sim || flying) return;
      // В мире NaN: прошлая запись цела, говорим о сбое и пробуем позже.
      try {
        if (!job) {
          if (state.failed && now - failedAt < RETRY) return;
          const age = now - wroteAt, changed = dirty || sim.w.tick !== lastTick;
          if (want === 2 || (want === 1 && age >= GAP) || (changed && (age >= EVERY || state.failed))) job = work();
        }
        if (job?.next().done) job = null;
      } catch (e) { job = null; console.error(e); done('io'); }
    },
    async flush() {
      job = null;
      if (!sim) return true;
      let timer: ReturnType<typeof setTimeout> | undefined;
      try {
        sim.command({ type: 'scrapCommit' });
        // Прошлую запись не ждём: она могла застрять, а порядок решает номер.
        return await Promise.race([send(whole()), new Promise<boolean>((no) => { timer = setTimeout(() => no(false), QUIT); })]);
      } catch (e) { console.error(e); return done('io'); } finally { clearTimeout(timer); }
    },
    last() {
      if (!sim) return;
      try {
        sim.command({ type: 'scrapCommit' });
        const text = whole(true);
        if (text.length >= LAST_CHARS) console.info(`Последняя запись велика: ${text.length} знаков`);
        left(key, seq);
        void host.save(key, text, true).catch(() => {});
      } catch (e) { console.error(e); }
    },
    async close() {
      page?.removeEventListener('visibilitychange', hidden);
      sim = null; job = null;
      while (flying) await flying;
      free();
    },
  };
  return writer;
}
