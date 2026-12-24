/** Выход ждёт звук не дольше, мс. Затухание, чтобы не щёлкнуло. */
export const PATIENCE = 600, FADE = 100;

const pause = (ms: number): Promise<void> => new Promise((ok) => { setTimeout(ok, ms); });

/**
 * Звуковой выход: когда играть, когда молчать, как закрыть. Не закрытый перед выходом, он остаётся висеть в системе.
 *   const out = makeOutput(); out.open(); out.set({ away: true }); await out.close(() => затихнуть);
 */
export function makeOutput(create = (): AudioContext => new AudioContext()) {
  /** away: другое окно, background: ему это не мешает; hidden: окно свёрнуто; rest: на паузе нечего слушать. */
  const why = { away: false, background: false, hidden: false, rest: false };
  let ctx: AudioContext | null = null, closing: Promise<void> | null = null, looked = 0, clock = -1;
  const quiet = (): boolean => why.hidden || why.rest || (why.away && !why.background);
  const settle = (): void => { if (!ctx || closing) return; void (quiet() ? ctx.suspend() : ctx.resume()).catch(() => {}); };
  /** WebKit глушит звук сам: свернули окно, сменили наушники, позвонили. Возвращаем при первой возможности. */
  const revive = (): void => { if (ctx && !quiet() && ctx.state !== 'running') settle(); };
  /** Устройство сменилось: звук пересаживается на новое. */
  const again = (): void => { if (ctx && !closing && !quiet()) void ctx.suspend().then(settle, settle); };
  return {
    get ctx(): AudioContext | null { return ctx; },
    get quiet(): boolean { return quiet(); },
    revive, again,
    /** Новый контекст, если его ещё нет. На выходе не открывает. */
    open(): AudioContext | null {
      if (ctx || closing) { revive(); return null; }
      ctx = create();
      ctx.addEventListener('statechange', revive);
      return ctx;
    },
    set(o: Partial<typeof why>): void { Object.assign(why, o); settle(); },
    /** Каждый кадр. Часы звука встали, а WebKit говорит «играю»: так бывает после смены наушников. */
    watch(): void {
      if (!ctx || ++looked % 120) return;
      if (ctx.state === 'running' && ctx.currentTime === clock) again();
      clock = ctx.currentTime;
    },
    /** Затихнуть и отпустить систему. Не бросает и зависшего звука не ждёт. */
    close(fade: (c: AudioContext) => void = () => {}): Promise<void> {
      const c = ctx;
      if (closing) return closing;
      if (!c) return Promise.resolve();
      const end = async (): Promise<void> => {
        if (c.state === 'running') { try { fade(c); } catch { /* закрыть важнее */ } await pause(FADE); }
        // Не остановился, всё равно закрываем.
        await c.suspend().catch(() => {});
        await c.close().catch(() => {});
      };
      return (closing = Promise.race([end().catch(() => {}), pause(PATIENCE)]));
    },
    /** Выйти не вышло: звук снова можно открыть. */
    reset(): void { if (closing) { ctx = closing = null; } },
  };
}
