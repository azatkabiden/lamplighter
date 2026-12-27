import type { Sim } from '../../../core/api.ts';
import type { Command } from '../../../core/commands.ts';
import type { GameEvent } from '../../../core/events.ts';
import type { Item, RunSpec } from '../../../core/types.ts';
import { hudCss } from '../../hud/index.ts';
import { makeNotices, makeScreens, mount, relabel } from '../../kit/index.ts';
import type { Scheme } from '../../kit/index.ts';
import type { Tools } from '../../kit/page/states.ts';
import { metaCss } from '../../meta/index.ts';
import { itemsCss, makeItems } from '../index.ts';
import { agree } from './agree.ts';
import { states } from './states.ts';

/** What a command could change: the test checks by it that items and embers aren't lost or doubled. */
export interface Look { embers: number; items: Pick<Item, 'uid' | 'power' | 'rarity' | 'upgrades' | 'invested' | 'starter'>[]; worn: string[]; waits: string[]; free: boolean; shop: { items: (number | null)[]; artifact: number | null; refresh: number } | null; relics: number }
export interface Sent { c: Command; before: Look; after: Look }
function look(s: Sim): Look {
  const p = s.w.profile, loot = p.parts.loot, shop = loot?.shop;
  return structuredClone({
    embers: p.embers, items: [...p.bag, ...p.chest, ...p.wagon].map(({ uid, power, rarity, upgrades, invested, starter }) => ({ uid, power, rarity, upgrades, invested, starter })), worn: Object.values(p.worn), waits: loot?.scrap?.uids ?? [], free: loot?.freeUpgrade ?? true,
    shop: shop ? { items: shop.items.map((i) => i && i.price), artifact: shop.artifact && shop.artifact.price, refresh: shop.refresh } : null, relics: p.artifacts.length,
  });
}

/** ?state=bag&scale=1.4&big&scheme=red-green&calm&bare. __ui: sound log, world, screens, large size. */
export function start(t: Tools): void {
  const q = new URLSearchParams(location.search), id = q.get('state') ?? 'bag', state = states.find((s) => s.id === id) ?? states[0];
  document.body.style.backgroundImage = 'url(/references/img/F2-0.jpg)';
  const ui = mount([hudCss, metaCss, itemsCss]), log: string[] = [], sound = (n: string): void => { log.push(n); };
  ui.look({ scale: Number(q.get('scale') ?? 1), bigText: q.has('big'), scheme: (q.get('scheme') ?? 'plain') as Scheme, calm: q.has('calm') });
  let sim: Sim | null = null;
  const out = { /** Game is silent to commands. */ deaf: false, /** What was done with the live hero: ?hero. */ hero: [] as string[] };
  const sent: Sent[] = [], screens = makeScreens(ui.root, { sound }), notices = makeNotices(ui.root), KEYS: Record<string, string> = { KeyE: 'E', KeyX: 'X', KeyF: 'F', KeyC: 'C', KeyR: 'R', KeyG: 'G', KeyZ: 'Z' };
  const items = makeItems({ screens, notices, host: { key: (c) => KEYS[c] ?? { Escape: 'Esc' }[c] ?? c.replace(/Digit|Key/, ''), send: (c) => { const before = look(sim!); if (!out.deaf) sim!.command(c); sent.push({ c, before, after: look(sim!) }); }, sound, ...(q.has('hero') ? { hero: (place: HTMLElement) => { out.hero.push('mounted'); place.append(document.createElement('canvas')); return { refresh() { out.hero.push('changed'); }, dispose() { out.hero.push('gone'); } }; } } : {}) } });
  const profile = t.starter(t.newProfile()), spec: RunSpec = { kind: 'campaign', level: '1-1', difficulty: 'dusk', power: 1, seed: 5, conditions: [], ...state.spec };
  state.profile?.(profile, t);
  sim = t.createSim(spec, profile, { listeners: [(e: GameEvent) => items.event(e)] });
  items.world(sim);
  sim.step(t.emptyInput());
  if (!q.has('bare')) {
    const pick = document.createElement('select');
    pick.id = 'pick';
    for (const s of states) pick.add(new Option(s.name, s.id, false, s.id === state.id));
    pick.onchange = () => { q.set('state', pick.value); location.search = q.toString(); };
    document.body.append(pick);
    // Tab as in game: ask the screen first, then open inventory.
    addEventListener('keydown', (e) => { 
      if (e.code !== 'Tab') return;
      const was = screens.open;
      if (!was) items.open('bag'); else if (!screens.menu('bag')) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    }, true);
  }
  void ui.ready.then(() => {
    state.set({ t, s: sim!, p: profile, items });
    const all = {
      log, sent, screens, notices, sim, items, t, out, KEYS, relabel, look: ui.look, agree: () => agree(t),
      /** New place, as when stepping onto the trail. */
      move(copy = false) { sim = t.createSim({ ...spec, kind: 'campaign', level: '1-1' }, copy ? structuredClone(profile) : profile, { listeners: [(e: GameEvent) => items.event(e)] }); items.world(sim); all.sim = sim; },
    };
    (window as unknown as Record<string, unknown>).__ui = all;
    requestAnimationFrame(() => setTimeout(() => { window.__ready = true; }, q.has('fast') ? 0 : 250));
  });
}
