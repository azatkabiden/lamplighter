/** Exit waits for sound no longer than this, ms. Fade so it does not click. */
export const PATIENCE = 600, FADE = 100;

const pause = (ms: number): Promise<void> => new Promise((ok) => { setTimeout(ok, ms); });

/**
 * Sound output: when to play, when to be silent, how to close. Not closed before exit, it stays hanging in the system.
 *   const out = makeOutput(); out.open(); out.set({ away: true }); await out.close(() => fadeOut);
 */
export function makeOutput(create = (): AudioContext => new AudioContext()) {
  /** away: another window, background: it does not mind; hidden: window minimized; rest: nothing to hear on pause. */
  const why = { away: false, background: false, hidden: false, rest: false };
  let ctx: AudioContext | null = null, closing: Promise<void> | null = null, looked = 0, clock = -1;
  const quiet = (): boolean => why.hidden || why.rest || (why.away && !why.background);
  const settle = (): void => { if (!ctx || closing) return; void (quiet() ? ctx.suspend() : ctx.resume()).catch(() => {}); };
  /** WebKit mutes sound by itself: window minimized, headphones changed, a call. Restore at the first chance. */
  const revive = (): void => { if (ctx && !quiet() && ctx.state !== 'running') settle(); };
  /** Device changed: sound moves to the new one. */
  const again = (): void => { if (ctx && !closing && !quiet()) void ctx.suspend().then(settle, settle); };
  return {
    get ctx(): AudioContext | null { return ctx; },
    get quiet(): boolean { return quiet(); },
    revive, again,
    /** New context if there is none yet. Does not open during exit. */
    open(): AudioContext | null {
      if (ctx || closing) { revive(); return null; }
      ctx = create();
      ctx.addEventListener('statechange', revive);
      return ctx;
    },
    set(o: Partial<typeof why>): void { Object.assign(why, o); settle(); },
    /** Every frame. The audio clock stopped while WebKit says "playing": happens after changing headphones. */
    watch(): void {
      if (!ctx || ++looked % 120) return;
      if (ctx.state === 'running' && ctx.currentTime === clock) again();
      clock = ctx.currentTime;
    },
    /** Fade and release the system. Does not throw and does not wait for hung audio. */
    close(fade: (c: AudioContext) => void = () => {}): Promise<void> {
      const c = ctx;
      if (closing) return closing;
      if (!c) return Promise.resolve();
      const end = async (): Promise<void> => {
        if (c.state === 'running') { try { fade(c); } catch { /* closing matters more */ } await pause(FADE); }
        // Did not stop, close anyway.
        await c.suspend().catch(() => {});
        await c.close().catch(() => {});
      };
      return (closing = Promise.race([end().catch(() => {}), pause(PATIENCE)]));
    },
    /** Exit failed: sound can be opened again. */
    reset(): void { if (closing) { ctx = closing = null; } },
  };
}
