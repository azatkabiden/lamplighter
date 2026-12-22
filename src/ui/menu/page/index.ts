import type { Profile, RunSpec } from '../../../core/types.ts';
import type { makeItem, starter } from '../../../sim/loot/index.ts';
import type { createSim, newProfile } from '../../../sim/sim.ts';
import { hudCss } from '../../hud/index.ts';
import { makeNotices, makeScreens, mount } from '../../kit/index.ts';
import type { Ui } from '../../kit/index.ts';
import { makeOptions, menuCss } from '../index.ts';
import type { Entered, Gear, KeysPort, MenuHost, SavesPort, Store } from '../host.ts';
import { states } from './states.ts';
import type { Stage } from './states.ts';

export interface Tools {
  createSim: typeof createSim; newProfile: typeof newProfile; starter: typeof starter; makeItem: typeof makeItem;
  store: Store; keys: KeysPort;
  /** Настоящие места вместо нарисованных. */
  saves?: SavesPort; enter?: MenuHost['enter'];
  /** Настоящие приёмники настроек. */
  gear?: Partial<Gear>;
}

/**
 * Страница просмотра: ?state=title-first&scale=1.4&big&calm. state=none: пустой экран, стол пустой, всё в __menu.
 * Разметку и настоящие модули даёт browser.test.ts: OPEN=1 node --test src/ui/menu/browser.test.ts
 */
export function start(t: Tools): void {
  // Материалы рисуются долго: корень один на все состояния.
  const ui = mount([hudCss, menuCss]);
  let gone = open(t, ui, new URLSearchParams(location.search).get('state') ?? 'title-first');
  // Следующее состояние без перезагрузки: страница грузится дольше, чем показывает.
  (window as { __show?: unknown }).__show = async (id: string): Promise<void> => { gone(); gone = open(t, ui, id); await (window as unknown as { __shown: Promise<void> }).__shown; };
}
function open(t: Tools, ui: Ui, id: string): () => void {
  const q = new URLSearchParams(location.search), state = states.find((s) => s.id === id);
  const log: unknown[][] = [], sound = (n: string): void => { log.push(['sound', n]); };
  const screens = makeScreens(ui.root, { sound }), notices = makeNotices(ui.root);
  const back = (stage: number | null): void => { document.body.style.backgroundImage = `url(/references/img/F2-${stage === null ? 0 : 1}.jpg)`; };
  back(null);
  const did = (name: keyof Gear) => (...a: unknown[]): unknown => { log.push([name, ...a]); if (name === 'look') ui.look(a[0] as object); const real = t.gear?.[name] as ((...b: unknown[]) => unknown) | undefined; return real?.(...a) ?? (name === 'fullscreen' ? Promise.resolve(a[0]) : undefined); };
  const names = ['quality', 'fps', 'fullscreen', 'look', 'volume', 'background', 'controls', 'shake', 'lessFlashes', 'numbers', 'hints', 'outline', 'pace'] as const;
  const options = makeOptions(t.store, Object.fromEntries(names.map((n) => [n, did(n)])) as unknown as Gear, t.keys);
  options.start();
  if (q.has('scale') || q.has('big') || q.has('calm')) ui.look({ scale: Number(q.get('scale') ?? 1), bigText: q.has('big'), calm: q.has('calm') });
  const list = [...(state?.slots ?? [{ slot: 1, state: 'empty' }, { slot: 2, state: 'empty' }, { slot: 3, state: 'empty' }] as const)];
  const host: MenuHost = {
    saves: t.saves ?? { list: async () => [...list], remove: async (slot) => { list[slot - 1] = { slot, state: 'empty' }; return { state: 'ok' }; } },
    enter: t.enter ?? (async (slot, how): Promise<Entered> => { log.push(['enter', slot, how]); return state?.enter ?? 'ok'; }),
    send: (c) => log.push(['send', c]), quit: async () => { log.push(['quit']); },
    backdrop(stage) { log.push(['backdrop', stage]); back(stage); return () => log.push(['unhang']); },
  };
  const kit = { host, screens, notices, options };
  const stage: Stage = {
    kit,
    world(spec, change) {
      const full: RunSpec = { kind: 'campaign', level: '1-1', difficulty: 'dusk', power: 1, seed: 5, conditions: [], ...spec }, p: Profile = t.starter(t.newProfile());
      change?.(p);
      for (const uid of Object.values(p.worn)) { const it = p.bag.find((x) => x.uid === uid); if (it) it.power = 1 + p.beacons.dusk * 3 + p.beacons.night * 2; }
      const s = t.createSim(full, p, {});
      s.command = (c) => { log.push(['send', c]); };
      return s;
    },
    explore(s, rooms) { const last = Math.min(rooms, s.map.pieces.length) - 1, at = s.map.pieces[last], free = s.nav.nearest(at.x, at.z, 0.4); s.w.mod.level.seen = Array.from({ length: last + 1 }, (_, i) => i); s.place(s.hero.actor(), free.x, free.z); },
    wagon(s, n) { for (let i = 0; i < n; i++) s.w.profile.wagon.push(t.makeItem(s.w.profile, 'melee', 'sword', 5, 'common', '')); },
  };
  (window as { __menu?: unknown }).__menu = { log, kit, ui, stage, options, large() { ui.look({ scale: 1.4, bigText: true }); dispatchEvent(new Event('resize')); } };
  (window as unknown as { __shown: Promise<void> }).__shown = (async () => { await ui.ready; await state?.run(stage); await new Promise((r) => setTimeout(r, q.has('fast') ? 30 : 400)); (window as { __ready?: boolean }).__ready = true; })();
  return () => { while (screens.open) screens.close(); screens.dispose(); notices.dispose(); ui.root.replaceChildren(); };
}
