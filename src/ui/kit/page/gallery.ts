import type { Item, Rarity, Slot } from '../../../core/types.ts';
import { data } from '../../../data/index.ts';
import { bar, button, choice, confirm, counter, el, emptyTile, icons, itemCard, itemTile, keycap, list, panel, slider, svg, tabs, tip, toggle, WORDS } from '../index.ts';
import type { makeNotices, Screens, Ui } from '../index.ts';
import type { Tools } from './states.ts';

/** Витрина деталей: на неё смотрят, прежде чем строить экран. */
export function showKit(ui: Ui, screens: Screens, notices: ReturnType<typeof makeNotices>, t: Tools, id: string): void {
  const p = t.newProfile(), noop = (): void => {};
  const make = (slot: Slot, family: string, power: number, rarity: Rarity, legend = '', o: Partial<Item> = {}): Item => Object.assign(t.makeItem(p, slot, family, power, rarity, legend), o);
  const charms: Item['charms'] = [{ options: ['coal', 'frost'], pick: 0, level: 2 }, { options: ['life-spark', 'execute'], pick: 0, level: 0 }, { options: ['lantern-steel', 'opener'], pick: -1, level: 0 }];
  const worn = make('melee', 'sword', 24, 'common'), best = make('melee', 'daggers', 37, 'legendary', 'whisper', { charms, upgrades: 3 }), weak = make('melee', 'censer', 18, 'rare', '', { charms: charms.slice(0, 1) });
  if (id === 'kit-paper') {
    const all = [...Object.keys(data.melee).map((f) => ['melee', f]), ...Object.keys(data.ranged).map((f) => ['ranged', f]), ...Object.keys(data.armor).map((f) => ['armor', f])] as [Slot, string][];
    const items = all.map(([slot, f], i) => make(slot, f, 12 + ((i * 9) % 30), i % 6 === 1 ? 'legendary' : i % 3 === 1 ? 'rare' : 'common', '', { fresh: i % 4 === 0, locked: i % 7 === 2 }));
    const grid = list<Item>({ key: (it) => it.uid, label: 'Сумка', empty: 'Сумка пуста.', grid: true, row: (it) => { const n = itemTile(it, { worn, on: it === items[0] }); tip(n, () => itemCard(it, { worn, on: it === items[0] })); return n; } });
    grid.set(items);
    const signs = el('div', 'list grid', ...[...Object.keys(data.artifacts), ...Object.keys(data.potions), 'lens', 'ember', 'beacon', 'rest', 'chest', 'note', 'level', 'star', 'person', 'key', 'tool', 'world', 'secret', 'skull', 'bag', 'clock', 'xp', 'warn', 'fire', 'cold', 'frozen', 'poison', 'slow', 'chill-immune', 'unknown'].map((i) => svg(icons[i], 'picture p48')));
    const root = panel({ title: 'Вещи и знаки', body: [grid.root, el('div', 'list grid', emptyTile('Пусто'), emptyTile('Закрыто', 'lock')), signs, el('div', 'show-cards', el('div', 'paper', itemCard(best, { worn })), el('div', 'paper', itemCard(weak, { worn })), el('div', 'paper', itemCard(worn, { on: true })))] });
    root.style.width = '118rem';
    screens.show({ id: 'kit', root });
  } else {
    const hp = bar('health', 'Здоровье'), lamp = bar('lamp', 'Опыт'), foe = bar('boss', 'Босс', [0.3, 0.65]), coins = counter('ember', WORDS.ember), none = list<string>({ key: String, row: (v) => el('p', '', v), empty: 'Здесь пока пусто.', label: 'Пустой список' });
    hp.set(0.62, '847 / 1 260'); lamp.set(0.3, 'Уровень 7'); foe.set(0.5); coins.set(12_400); none.set([]);
    const long = 'Очень длинная надпись, которая обязана перенестись';
    const left = el('div', 'stack', button({ label: 'Главное действие', kind: 'main', icon: 'lamp', key: 'Esc', onPress: noop }), button({ label: 'Обычная', onPress: () => void confirm(screens, { title: 'Удалить сохранение?', text: 'Пропадёт всё: 14 маяков и 31 час дороги. Вернуть нельзя.', yes: 'Удалить', hold: 1.5 }) }),
      button({ label: 'С последствием', note: 'Опыт и вещи останутся', icon: 'rest', onPress: noop }), button({ label: 'Недоступна', icon: 'tool', disabled: true, onPress: noop }), button({ label: 'Удалить: держать', hold: 1.5, onPress: () => notices.show({ id: 'gone', text: 'Удалено' }) }), button({ label: long, onPress: noop }));
    const right = el('div', 'stack', tabs({ label: 'Разделы', value: 'game', items: [{ id: 'picture', label: 'Картинка' }, { id: 'game', label: 'Игра' }, { id: 'bag', label: 'Сумка', badge: 12 }], onChange: noop }),
      slider({ label: 'Громкость', min: 0, max: 100, step: 5, value: 70, show: (v) => `${v}%`, onChange: noop }), toggle({ label: 'Доводка удара', note: 'Удар сам находит врага рядом', value: true, onChange: noop }), toggle({ label: 'Тряска', value: false, onChange: noop }),
      choice({ label: 'Качество', value: 'auto', items: [{ id: 'auto', label: 'Авто' }, { id: 'low', label: 'Низкое' }, { id: 'high', label: 'Высокое' }], onChange: noop }), hp.root, foe.root, lamp.root,
      el('div', 'show-row', coins.root, ...['E', 'Пробел', 'Правый Shift'].map((k) => keycap(k).root)), none.root);
    const root = panel({ title: 'Набор деталей', note: 'Всё, из чего строятся экраны', body: [el('div', 'show-two', left, right)], foot: [button({ label: 'Закрыть', onPress: () => screens.close() })] });
    screens.show({ id: 'kit', root });
  }
  const css = el('style', '', '.show-two{display:grid;grid-template-columns:32rem 48rem;gap:2.4rem}.show-two .stack{align-content:start}.show-row{display:flex;gap:1rem;align-items:center}.show-cards{display:grid;grid-template-columns:repeat(3,1fr);gap:1.2rem;align-items:start;margin-top:1rem}');
  ui.root.append(css);
}
