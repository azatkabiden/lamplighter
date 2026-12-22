import type { Sim } from '../../core/api.ts';
import type { GameEvent } from '../../core/events.ts';
import { LEVEL } from '../../data/rules.ts';
import { classCell, el, num } from '../kit/index.ts';
import { makeBar } from './bar.ts';
import { makeBoss } from './boss.ts';
import { makeDown } from './down.ts';
import type { Kit } from './host.ts';
import { makeMap } from './map.ts';
import { makeMarks } from './marks.ts';
import { makeNews } from './news.ts';
import { openPause } from './pause.ts';
import { openResults } from './results.ts';

export type { HudHost, Kit, Point } from './host.ts';
export { drawRooms } from './map.ts';
export { hudCss } from './style.ts';

/** Мир стоит дольше: пауза, шторки перезарядок тоже встают. */
const STILL = 0.12;
/** В режиме «меньше интерфейса» неизменное гаснет через столько секунд. */
const QUIET = 4;

/**
 * Экран боя. Порядок кадра: камера → hud.update(dt) → рисование.
 *   listeners: [(e) => hud.event(e)] при создании мира, hud.world(s) после него и на каждом новом месте.
 */
export function makeHud(root: HTMLElement, kit: Kit) {
  const { host } = kit, bar = makeBar(host), boss = makeBoss(), map = makeMap(), marks = makeMarks(host), down = makeDown(), news = makeNews((n) => host.sound?.(n));
  const pulse = el('i', 'pulse'), hud = el('div', 'hud', marks.root, pulse, news.loot, el('div', 'top', boss.root, news.herald), map.root, bar.root, down.root);
  root.prepend(hud);
  let s: Sim | null = null, tick = -1, still = 0, shown: unknown = null, seenHp = -1, seenAmmo = -1, idle = 0, walk = -1, walkText = '';
  const frozen = classCell(hud, 'still'), low = classCell(pulse, 'on'), quiet = classCell(hud, 'quiet'), camp = classCell(hud, 'camp'), closed = classCell(hud, 'closed');
  const resize = (): void => { marks.resize(innerWidth, innerHeight, parseFloat(getComputedStyle(document.documentElement).fontSize)); map.resize(); bar.resize(); };
  addEventListener('resize', resize);

  /** Прогулка после маяка: сколько осталось до итогов. */
  function note(w: Sim['w']): string {
    if (!w.run.done || w.run.over || w.run.kind !== 'campaign') return '';
    const left = Math.min(LEVEL.beaconWalk, Math.ceil((w.mod.campaign?.walkUntil ?? 0) - w.time));
    if (left !== walk) { walk = left; walkText = left > 0 ? `Маяк горит. Домой через ${num(left)}\u00a0с` : ''; }
    return walkText;
  }

  return {
    root: hud,
    world(next: Sim): void { s = next; tick = -1; shown = null; news.clear(); kit.screens.close('results'); kit.screens.close('pause'); resize(); },
    event(e: GameEvent): void {
      if (!s) return;
      if (e.type === 'windup') marks.windup(s, e);
      else if (e.type === 'denied') { if (e.what !== 'artifact') bar.deny(e.what); else s.w.profile.artifactSlots.forEach((_, i) => { if (s!.w.hero.buffered[(['art1', 'art2', 'art3'] as const)[i]] === s!.w.time || s!.w.hero.held[(['art1', 'art2', 'art3'] as const)[i]]) bar.denySlot(i); }); }
      news.event(s, e);
    },
    /** Каждый кадр, dt настоящий, с. */
    update(dt: number): void {
      if (!s) return;
      const { w } = s, me = s.actor(w.hero.id);
      if (w.tick === tick) still += dt; else { still = 0; tick = w.tick; }
      frozen(still > STILL);
      camp(w.run.kind === 'camp');
      closed(w.run.over !== '');
      bar.update(s);
      boss.update(s);
      map.update(s, note(w));
      marks.update(s);
      down.update(s);
      const hp = me?.hp ?? 0;
      low(!!me && hp > 0 && hp / me.maxHp < 0.25);
      if (still <= STILL) {
        news.update(dt);
        idle = hp !== seenHp || w.hero.ammo !== seenAmmo || w.hero.combatUntil > w.time ? 0 : idle + dt;
        seenHp = hp; seenAmmo = w.hero.ammo;
        quiet(idle > QUIET);
      }
      const sum = w.mod.campaign?.summary;
      if (shown === null && (sum || w.run.over)) { shown = sum ?? w.run.over; openResults(s, kit); }
    },
    relabel(): void { bar.relabel(); marks.relabel(); },
    /** Окно, масштаб или размер шрифта сменились. */
    resize,
    pause(): void { if (s && !kit.screens.open) openPause(s, kit); },
    dispose(): void { removeEventListener('resize', resize); hud.remove(); },
  };
}
export type Hud = ReturnType<typeof makeHud>;
