import type { Sim } from '../../../core/api.ts';
import type { Command } from '../../../core/commands.ts';
import type { GameEvent } from '../../../core/events.ts';
import type { Item, RunSpec } from '../../../core/types.ts';
import { makeNotices, makeScreens, mount } from '../../kit/index.ts';
import type { Scheme } from '../../kit/index.ts';
import type { Tools } from '../../kit/page/states.ts';
import { itemsCss, makeItems } from '../index.ts';
import { states } from './states.ts';

/** Разметка страницы. Слой ui берёт из sim только типы, поэтому мир приносит она. Файлов не .ts в src не держат. */
export const html = `<!doctype html><html lang="ru"><meta charset="utf-8"><link rel="icon" href="data:,"><title>Интерфейс: вещи</title>
<style>html,body{margin:0;height:100%;overflow:hidden;background:#0c101c center/cover no-repeat}#pick{position:fixed;left:8px;top:8px;z-index:99;font:14px system-ui;opacity:.3}</style>
<script type="module">
import { data } from '/src/data/index.ts';
import { byId } from '/src/data/units.ts';
import { sampleOf } from '/src/data/worlds/sample/index.ts';
import { emptyInput, fightInput } from '/src/sim/examples/fight.ts';
import { makeItem, starter } from '/src/sim/loot/index.ts';
import { createSim, newProfile } from '/src/sim/sim.ts';
import { start } from '/src/ui/items/page/index.ts';
Object.assign(data.pieces, byId(['forest','swamp','mines','pass','city'].flatMap(sampleOf)));
start({ createSim, newProfile, starter, makeItem, emptyInput, fightInput });
</script></html>`;

/** Что команда могла изменить: по этому тест сверяет, что вещи и угольки не потеряны и не удвоены. */
export interface Look { embers: number; items: Pick<Item, 'uid' | 'power' | 'rarity' | 'upgrades' | 'invested' | 'starter'>[]; worn: string[]; waits: string[]; free: boolean; shop: { items: (number | null)[]; artifact: number | null; refresh: number } | null; relics: number }
export interface Sent { c: Command; before: Look; after: Look }
function look(s: Sim): Look {
  const p = s.w.profile, loot = p.parts.loot, shop = loot?.shop;
  return structuredClone({
    embers: p.embers, items: [...p.bag, ...p.chest, ...p.wagon].map(({ uid, power, rarity, upgrades, invested, starter }) => ({ uid, power, rarity, upgrades, invested, starter })), worn: Object.values(p.worn), waits: loot?.scrap?.uids ?? [], free: loot?.freeUpgrade ?? true,
    shop: shop ? { items: shop.items.map((i) => i && i.price), artifact: shop.artifact && shop.artifact.price, refresh: shop.refresh } : null, relics: p.artifacts.length,
  });
}

/** ?state=bag&scale=1.4&big&scheme=red-green&calm&bare. __ui: журнал звуков, мир, экраны, большой размер. */
export function start(t: Tools): void {
  const q = new URLSearchParams(location.search), id = q.get('state') ?? 'bag', state = states.find((s) => s.id === id) ?? states[0];
  document.body.style.backgroundImage = 'url(/references/img/F2-0.jpg)';
  const ui = mount([itemsCss]), log: string[] = [], sound = (n: string): void => { log.push(n); };
  ui.look({ scale: Number(q.get('scale') ?? 1), bigText: q.has('big'), scheme: (q.get('scheme') ?? 'plain') as Scheme, calm: q.has('calm') });
  let sim: Sim | null = null;
  const sent: Sent[] = [], screens = makeScreens(ui.root, { sound }), notices = makeNotices(ui.root), KEYS: Record<string, string> = { KeyE: 'У', KeyX: 'Ч', KeyF: 'А', KeyC: 'С', KeyR: 'К', KeyG: 'П', KeyZ: 'Я' };
  const items = makeItems({ screens, notices, host: { key: (c) => KEYS[c] ?? c.replace(/Digit|Key/, ''), send: (c) => { const before = look(sim!); sim!.command(c); sent.push({ c, before, after: look(sim!) }); }, sound } });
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
    // Tab как в игре: сначала спрашивают экран, потом открывают инвентарь.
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
    (window as unknown as Record<string, unknown>).__ui = { log, sent, screens, notices, sim, items, t, large() { ui.look({ scale: 1.4, bigText: true }); } };
    requestAnimationFrame(() => setTimeout(() => { window.__ready = true; }, q.has('fast') ? 0 : 250));
  });
}
