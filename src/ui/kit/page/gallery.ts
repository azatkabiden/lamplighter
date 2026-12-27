import type { Item, Rarity, Slot } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { bar, button, choice, confirm, counter, el, emptyTile, icons, itemCard, itemTile, keycap, list, panel, slider, svg, tabs, tip, toggle, WORDS } from '../index.ts';
import type { makeNotices, Screens, Ui } from '../index.ts';
import type { Tools } from './states.ts';

/** Parts showcase: look at it before building a screen. */
export function showKit(ui: Ui, screens: Screens, notices: ReturnType<typeof makeNotices>, t: Tools, id: string): void {
  const p = t.newProfile(), noop = (): void => {};
  const make = (slot: Slot, family: string, power: number, rarity: Rarity, legend = '', o: Partial<Item> = {}): Item => Object.assign(t.makeItem(p, slot, family, power, rarity, legend), o);
  const charms: Item['charms'] = [{ options: ['coal', 'frost'], pick: 0, level: 2 }, { options: ['life-spark', 'execute'], pick: 0, level: 0 }, { options: ['lantern-steel', 'opener'], pick: -1, level: 0 }];
  const worn = make('melee', 'sword', 24, 'common'), best = make('melee', 'daggers', 37, 'legendary', 'whisper', { charms, upgrades: 3 }), weak = make('melee', 'censer', 18, 'rare', '', { charms: charms.slice(0, 1) });
  if (id === 'kit-paper') {
    const all = [...Object.keys(data.melee).map((f) => ['melee', f]), ...Object.keys(data.ranged).map((f) => ['ranged', f]), ...Object.keys(data.armor).map((f) => ['armor', f])] as [Slot, string][];
    const items = all.map(([slot, f], i) => make(slot, f, 12 + ((i * 9) % 30), i % 6 === 1 ? 'legendary' : i % 3 === 1 ? 'rare' : 'common', '', { fresh: i % 4 === 0, locked: i % 7 === 2 }));
    const grid = list<Item>({ key: (it) => it.uid, label: 'Bag', empty: 'The bag is empty.', grid: true, row: (it) => { const n = itemTile(it, { worn, on: it === items[0] }); tip(n, () => itemCard(it, { worn, on: it === items[0] })); return n; } });
    grid.set(items);
    const signs = el('div', 'list grid', ...[...Object.keys(data.artifacts), ...Object.keys(data.potions), 'lens', 'ember', 'beacon', 'rest', 'chest', 'note', 'level', 'star', 'person', 'key', 'tool', 'world', 'secret', 'skull', 'bag', 'clock', 'xp', 'warn', 'fire', 'cold', 'frozen', 'poison', 'slow', 'chill-immune', 'unknown'].map((i) => svg(icons[i], 'picture p48')));
    const root = panel({ title: 'Items and icons', body: [grid.root, el('div', 'list grid', emptyTile('Empty'), emptyTile('Closed', 'lock')), signs, el('div', 'show-cards', el('div', 'paper', itemCard(best, { worn })), el('div', 'paper', itemCard(weak, { worn })), el('div', 'paper', itemCard(worn, { on: true })))] });
    root.style.width = '118rem';
    screens.show({ id: 'kit', root });
  } else {
    const hp = bar('health', 'Health'), lamp = bar('lamp', 'XP'), foe = bar('boss', 'Boss', [0.3, 0.65]), coins = counter('ember', WORDS.ember), none = list<string>({ key: String, row: (v) => el('p', '', v), empty: 'Nothing here yet.', label: 'Empty list' });
    hp.set(0.62, '847 / 1 260'); lamp.set(0.3, 'Level 7'); foe.set(0.5); coins.set(12_400); none.set([]);
    const long = 'A very long caption that is bound to wrap';
    const left = el('div', 'stack', button({ label: 'Primary action', kind: 'main', icon: 'lamp', key: 'Esc', onPress: noop }), button({ label: 'Common', onPress: () => void confirm(screens, { title: 'Delete save?', text: 'Everything goes: 14 beacons and 31 hours of road. No undo.', yes: 'Delete', hold: 1.5 }) }),
      button({ label: 'With a consequence', note: 'XP and items will remain', icon: 'rest', onPress: noop }), button({ label: 'Unavailable', icon: 'tool', disabled: true, onPress: noop }), button({ label: 'Delete: hold', hold: 1.5, onPress: () => notices.show({ id: 'gone', text: 'Deleted' }) }), button({ label: long, onPress: noop }));
    const right = el('div', 'stack', tabs({ label: 'Sections', value: 'game', items: [{ id: 'picture', label: 'Graphics' }, { id: 'game', label: 'Game' }, { id: 'bag', label: 'Bag', badge: 12 }], onChange: noop }),
      slider({ label: 'Volume', min: 0, max: 100, step: 5, value: 70, show: (v) => `${v}%`, onChange: noop }), toggle({ label: 'Aim assist', note: 'Strikes find a nearby enemy on their own', value: true, onChange: noop }), toggle({ label: 'Shake', value: false, onChange: noop }),
      choice({ label: 'Quality', value: 'auto', items: [{ id: 'auto', label: 'Auto' }, { id: 'low', label: 'Low' }, { id: 'high', label: 'High' }], onChange: noop }), hp.root, foe.root, lamp.root,
      el('div', 'show-row', coins.root, ...['E', 'Space', 'Right Shift'].map((k) => keycap(k).root)), none.root);
    const root = panel({ title: 'Component kit', note: 'Everything screens are built from', body: [el('div', 'show-two', left, right)], foot: [button({ label: 'Close', onPress: () => screens.close() })] });
    screens.show({ id: 'kit', root });
  }
  const css = el('style', '', '.show-two{display:grid;grid-template-columns:32rem 48rem;gap:2.4rem}.show-two .stack{align-content:start}.show-row{display:flex;gap:1rem;align-items:center}.show-cards{display:grid;grid-template-columns:repeat(3,1fr);gap:1.2rem;align-items:start;margin-top:1rem}');
  ui.root.append(css);
}
