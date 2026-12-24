import type { Sim } from '../../core/api.ts';
import type { Item, Profile, Rarity } from '../../core/types.ts';
import { achievementReward } from '../../data/formulas.ts';
import { data } from '../../data/index.ts';
import { ARTIFACT_GIFTS, TRIALS } from '../../data/rules.ts';
import type { AchievementDef } from '../../data/types.ts';
import { bar, count, el, icons, num, picture, SLOT_WORD, svg, WORDS } from '../kit/index.ts';
import type { Child, PictureKind } from '../kit/index.ts';
import { DROPS_FROM, GROUP_WORD, PEOPLE, WEIGHT_WORD, whereLevel, whereWorld } from './words.ts';

/** Строка книги. Неоткрытая говорит, где искать, а что там, молчит. */
export interface Entry { key: string; known: boolean; node(): HTMLButtonElement; detail(): Child[] }
export interface Group { title: string; entries: Entry[] }
export type PageId = 'foes' | 'items' | 'notes' | 'goals' | 'people';
export interface BookPage { id: PageId; label: string; /** Слово к счёту: «Встречено 3 из 34». */ found: string; look: 'grid' | 'rows' | 'lines'; groups: Group[] }

export const known = (page: BookPage): number => page.groups.reduce((n, g) => n + g.entries.filter((e) => e.known).length, 0);
export const total = (page: BookPage): number => page.groups.reduce((n, g) => n + g.entries.length, 0);

type Pic = [kind: PictureKind, id: string, fallback?: string];
const nest = (pic: Pic | null, size: 48 | 96, rarity: Rarity = 'common'): HTMLElement => el('span', `nest ${rarity}${size === 96 ? ' big' : ''}${pic ? '' : ' unknown'}`, pic ? picture(pic[0], pic[1], size, pic[2]) : svg(icons.unknown, 'picture'));
const press = (cls: string, label: string, ...kids: Child[]): HTMLButtonElement => { const b = el('button', cls, ...kids); b.type = 'button'; if (label) b.setAttribute('aria-label', label); return b; };
const row = (pic: Pic | null, name: string, note: string, tail: Child = null): HTMLButtonElement => press(`row entry${pic ? '' : ' closed'}`, '', nest(pic, 48), el('span', 'label', name, el('small', '', note)), tail);
const head = (pic: Pic | null, name: string, kind: string, rarity: Rarity = 'common'): HTMLElement => el('header', '', nest(pic, 96, rarity), el('div', '', el('h3', '', name), el('p', 'kind', kind)));
const say = (title: string, text: string): Child => !!text && el('div', 'say', el('b', '', title), el('p', '', text));

// ─── Враги
function foes(p: Profile): BookPage {
  const entry = (id: string, unknown: string, where: string, kind: string, text: () => Child[]): Entry => {
    const n = p.seenFoes[id], met = n !== undefined, name = (data.foes[id] ?? data.guards[id] ?? data.bosses[id]).name, pic: Pic | null = met ? ['foe', id] : null;
    return {
      key: id, known: met,
      node: () => row(pic, met ? name : unknown, met ? kind : where, met && n > 0 && el('b', 'times', num(n))),
      detail: () => (met
        ? [head(pic, name, `${kind} · ${where}`), ...text(), say('Рассыпано', n > 0 ? num(n) : 'Пока ни разу')]
        : [head(null, unknown, 'Ещё не встречен'), say('Где искать', where), el('p', 'about', 'Встретишь, и здесь появятся повадки и слабое место.')]),
    };
  };
  const plain = (world: string): Entry[] => Object.values(data.foes).filter((f) => f.world === world).map((f) => entry(f.id, 'Неизвестный Угасший', whereWorld(f.world), WEIGHT_WORD[f.weight], () => [say('Повадки', f.about), say('Слабость', f.weakness)]));
  const more = (id: string): Child[] => {
    const b = data.bosses[id], n = data.levels[b.level].number;
    return [p.beacons.night > n && say('На Ночи', b.night), p.beacons.dark > n && say('На Тьме', b.dark)];
  };
  return {
    id: 'foes', label: 'Враги', found: 'Встречено', look: 'rows',
    groups: [
      { title: whereWorld('all'), entries: plain('all') },
      ...Object.values(data.worlds).map((w) => ({ title: w.name, entries: plain(w.id) })),
      { title: 'Стражи', entries: Object.values(data.guards).map((g) => entry(g.id, 'Неизвестный страж', whereLevel(p, g.level), 'Страж', () => [say('Повадки', g.about)])) },
      { title: 'Хозяева маяков', entries: Object.values(data.bosses).map((b) => entry(b.id, 'Кто-то большой', whereLevel(p, b.level), 'Босс', () => [el('p', 'joke', b.intro), say('Как победить', b.about), ...more(b.id)])) },
    ],
  };
}

// ─── Вещи
function items(p: Profile): BookPage {
  const seen = new Set(p.seenItems);
  const entry = (o: { key: string; has: boolean; pic: Pic; name: string; kind: string; unknown: string; hint: string; rarity?: Rarity; text(): Child[] }): Entry => ({
    key: o.key, known: o.has,
    node: () => { const pic = o.has ? picture(o.pic[0], o.pic[1], 48, o.pic[2]) : svg(icons.unknown, 'picture'); return press(`tile nest ${o.rarity ?? 'common'}${o.has ? '' : ' unknown'}`, o.has ? `${o.name}, ${o.kind.toLowerCase()}` : `${o.unknown}, не найдено`, pic); },
    detail: () => (o.has ? [head(o.pic, o.name, o.kind, o.rarity), ...o.text()] : [head(null, o.unknown, 'Ещё не найдено', o.rarity), say('Где искать', o.hint)]),
  });
  const slot = (id: Item['slot'], table: Record<string, { id: string; name: string; about: string }>): Group => {
    const legends = Object.values(data.legends).filter((l) => l.slot === id);
    // Легендарная приходит в книгу под своим именем, но и семейство её теперь знакомо.
    const familiar = (f: string): boolean => seen.has(f) || legends.some((l) => l.family === f && seen.has(l.id));
    return {
      title: SLOT_WORD[id],
      entries: Object.values(table).flatMap((f) => {
        const own = legends.filter((l) => l.family === f.id), have = own.filter((l) => seen.has(l.id)).length;
        return [
          entry({ key: f.id, has: familiar(f.id), pic: ['item', f.id], name: f.name, kind: SLOT_WORD[id], unknown: 'Неизвестная вещь', hint: 'В сундуках, у элитных и стражей, в лавке Галки.', text: () => [el('p', 'about', f.about), say('Легендарные', `${num(have)} из ${num(own.length)}`)] }),
          ...own.map((l) => entry({
            key: l.id, has: seen.has(l.id), rarity: 'legendary', pic: ['item', l.id, f.id], name: l.name, kind: `Легендарная · ${f.name}`,
            unknown: familiar(f.id) ? `Легендарная вещь: ${f.name}` : 'Легендарная вещь', hint: `${DROPS_FROM[l.difficulty]}. Чаще у элитных, стражей и боссов.`,
            text: () => [el('p', 'about legend', l.about), el('p', 'about', f.about), !!l.joke && el('p', 'joke', l.joke)],
          })),
        ];
      }),
    };
  };
  const gift = Object.fromEntries(Object.entries(ARTIFACT_GIFTS).map(([level, id]) => [id, level]));
  return {
    id: 'items', label: 'Вещи', found: 'Найдено', look: 'grid',
    groups: [
      slot('melee', data.melee), slot('ranged', data.ranged), slot('armor', data.armor),
      { title: 'Артефакты', entries: Object.values(data.artifacts).map((a) => entry({ key: a.id, has: p.artifacts.includes(a.id), pic: ['artifact', a.id], name: a.name, kind: 'Артефакт', unknown: 'Неизвестный артефакт', hint: gift[a.id] ? `${whereLevel(p, gift[a.id])}.` : 'У стражей, изредка в сундуках, потом и в лавке Галки.', text: () => [el('p', 'about', a.about), say('Перезарядка', `${num(a.cooldown)}\u00a0с`), !!a.joke && el('p', 'joke', a.joke)] })) },
      { title: 'Линзы', entries: Object.values(data.lenses).map((l) => entry({ key: `lens-${l.id}`, has: p.lenses.includes(l.id), pic: ['lens', l.id], name: l.name, kind: 'Линза фонаря', unknown: 'Неизвестная линза', hint: l.boss ? `Её стережёт хозяин маяка: ${whereLevel(p, data.bosses[l.boss].level)}.` : '', text: () => [el('p', 'about', l.about)] })) },
      { title: 'Зелья', entries: Object.values(data.potions).map((d) => entry({ key: `potion-${d.id}`, has: p.potions.includes(d.id), pic: ['potion', d.id], name: d.name, kind: 'Зелье', unknown: 'Неизвестное зелье', hint: 'Его умеют заваривать в Туманных топях.', text: () => [el('p', 'about', d.about), say('Перезарядка', `${num(d.numbers.cooldown)}\u00a0с`)] })) },
    ],
  };
}

// ─── Записки. На уровне две, ключ '1-1.2', текст в data.text['note.1-1.2'].
const PER_LEVEL = 2;
function notes(p: Profile): BookPage {
  const pic: Pic = ['item', 'note', 'note'];
  return {
    id: 'notes', label: 'Записки', found: 'Найдено', look: 'rows',
    groups: Object.values(data.worlds).map((w) => ({
      title: w.name,
      entries: Object.values(data.levels).filter((l) => l.world === w.id).flatMap((l) => Array.from({ length: PER_LEVEL }, (_, i): Entry => {
        const key = `${l.id}.${i + 1}`, has = p.notes.includes(key), where = whereLevel(p, l.id);
        return {
          key, known: has,
          node: () => row(has ? pic : null, has ? `Записка ${i + 1}` : 'Не найдена', where),
          detail: () => (has ? [el('p', 'letter', data.text[`note.${key}`] ?? 'Чернила расплылись, не разобрать.'), el('p', 'kind', l.name)] : [head(null, 'Чужое письмо', 'Ещё не найдено'), say('Где искать', `${where}. Бумага белеет у стен и под лавками.`)]),
        };
      })),
    })),
  };
}

// ─── Достижения
function goals(p: Profile, power: number): BookPage {
  const entry = (a: AchievementDef): Entry => {
    const got = p.achievements.includes(a.id), at = got ? a.goal : Math.min(a.goal, p.counters[a.counter] ?? 0), score = `${num(at)} из ${num(a.goal)}`;
    const star = a.star && el('span', 'star', svg(icons.level, 'glyph'));
    const progress = (): HTMLElement => { const b = bar('lamp', `Сделано: ${a.name}`); b.set(at / a.goal, score); return b.root; };
    return {
      key: a.id, known: got,
      node: () => press(`row goal${got ? ' got' : ''}`, `${a.name}. ${a.about} ${got ? 'Получено' : score}${a.star ? ', со звездой' : ''}`, svg(icons[got ? 'star' : 'lock'], 'glyph'), el('span', 'label', a.name, el('small', '', a.about)), star, got ? el('b', 'done', svg(icons.check, 'glyph'), 'Получено') : progress()),
      detail: () => [
        el('header', '', el('span', `nest big${got ? ' legendary' : ''}`, svg(icons[got ? 'star' : 'lock'], 'picture p96')), el('div', '', el('h3', '', a.name), el('p', 'kind', GROUP_WORD[a.group] ?? ''))),
        el('p', 'about legend', a.about), got ? el('p', 'done', svg(icons.check, 'glyph'), 'Получено') : progress(),
        !got && say('Награда', count(achievementReward(power), WORDS.ember)),
        a.star && el('p', 'with-star', svg(icons.level, 'glyph'), el('span', '', got ? `Со звездой: принесло в подарок украшение лагеря, а если стояли уже все, то ${count(TRIALS.decorInstead, WORDS.ember)}.` : `И любое украшение лагеря в подарок. Если все уже стоят, то ${count(TRIALS.decorInstead, WORDS.ember)}.`)),
      ],
    };
  };
  return { id: 'goals', label: 'Достижения', found: 'Получено', look: 'lines', groups: Object.entries(GROUP_WORD).map(([id, title]) => ({ title, entries: Object.values(data.achievements).filter((a) => a.group === id).map(entry) })) };
}

// ─── Жители
function people(p: Profile): BookPage {
  return {
    id: 'people', label: 'Жители', found: 'У костра', look: 'rows',
    groups: [{
      title: 'У костра', entries: PEOPLE.map((m): Entry => {
        const here = p.unlocked.includes(`person:${m.id}`), pic: Pic | null = here ? ['person', m.id] : null, where = whereLevel(p, m.level);
        return {
          key: m.id, known: here, node: () => row(pic, here ? m.name : 'Свободное место', here ? m.trade : where),
          detail: () => (here ? [head(pic, m.name, m.trade), el('p', 'about', m.about), say('Любит', m.love)] : [head(null, 'Свободное место', 'К костру ещё не пришли'), say('Где искать', where), el('p', 'about', 'Зажги там маяк, и у огня станет теснее.')]),
        };
      }),
    }],
  };
}

export const pages = (s: Sim): Record<PageId, () => BookPage> => {
  const p = s.w.profile;
  return { foes: () => foes(p), items: () => items(p), notes: () => notes(p), goals: () => goals(p, s.hero.power()), people: () => people(p) };
};
