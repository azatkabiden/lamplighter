import { t } from '../../core/text.ts';
import type { Sim } from '../../core/api.ts';
import type { Item, Profile, Rarity } from '../../core/types.ts';
import { achievementReward } from '../../data/formulas.ts';
import { data } from '../../data/index.ts';
import { ARTIFACT_GIFTS, TRIALS } from '../../data/rules.ts';
import type { AchievementDef } from '../../data/types.ts';
import { bar, count, el, icons, num, picture, SLOT_WORD, svg, WORDS } from '../kit/index.ts';
import type { Child, PictureKind } from '../kit/index.ts';
import { DROPS_FROM, GROUP_WORD, PEOPLE, WEIGHT_WORD, whereLevel, whereWorld } from './words.ts';

/** Book line. An unopened one says where to look and keeps quiet about what's there. */
export interface Entry { key: string; known: boolean; node(): HTMLButtonElement; detail(): Child[] }
export interface Group { title: string; entries: Entry[] }
export type PageId = 'foes' | 'items' | 'notes' | 'goals' | 'people';
export interface BookPage { id: PageId; label: string; /** Word for the count: "Met 3 of 34" (in Russian). */ found: string; look: 'grid' | 'rows' | 'lines'; groups: Group[] }

export const known = (page: BookPage): number => page.groups.reduce((n, g) => n + g.entries.filter((e) => e.known).length, 0);
export const total = (page: BookPage): number => page.groups.reduce((n, g) => n + g.entries.length, 0);

type Pic = [kind: PictureKind, id: string, fallback?: string];
const nest = (pic: Pic | null, size: 48 | 96, rarity: Rarity = 'common'): HTMLElement => el('span', `nest ${rarity}${size === 96 ? ' big' : ''}${pic ? '' : ' unknown'}`, pic ? picture(pic[0], pic[1], size, pic[2]) : svg(icons.unknown, 'picture'));
const press = (cls: string, label: string, ...kids: Child[]): HTMLButtonElement => { const b = el('button', cls, ...kids); b.type = 'button'; if (label) b.setAttribute('aria-label', label); return b; };
const row = (pic: Pic | null, name: string, note: string, tail: Child = null): HTMLButtonElement => press(`row entry${pic ? '' : ' closed'}`, '', nest(pic, 48), el('span', 'label', name, el('small', '', note)), tail);
const head = (pic: Pic | null, name: string, kind: string, rarity: Rarity = 'common'): HTMLElement => el('header', '', nest(pic, 96, rarity), el('div', '', el('h3', '', name), el('p', 'kind', kind)));
const say = (title: string, text: string): Child => !!text && el('div', 'say', el('b', '', title), el('p', '', text));

// ─── Foes
function foes(p: Profile): BookPage {
  const entry = (id: string, unknown: string, where: string, kind: string, text: () => Child[]): Entry => {
    const n = p.seenFoes[id], met = n !== undefined, name = (data.foes[id] ?? data.guards[id] ?? data.bosses[id]).name, pic: Pic | null = met ? ['foe', id] : null;
    return {
      key: id, known: met,
      node: () => row(pic, met ? name : unknown, met ? kind : where, met && n > 0 && el('b', 'times', num(n))),
      detail: () => (met
        ? [head(pic, name, `${kind} · ${where}`), ...text(), say(t('Scattered'), n > 0 ? num(n) : t('Not once yet'))]
        : [head(null, unknown, t('Not met yet')), say(t('Where to look'), where), el('p', 'about', t('Meet it, and its habits and weak spot will appear here.'))]),
    };
  };
  const plain = (world: string): Entry[] => Object.values(data.foes).filter((f) => f.world === world).map((f) => entry(f.id, t('Unknown Faded'), whereWorld(f.world), WEIGHT_WORD[f.weight], () => [say(t('Habits'), f.about), say(t('Weakness'), f.weakness)]));
  const more = (id: string): Child[] => {
    const b = data.bosses[id], n = data.levels[b.level].number;
    return [p.beacons.night > n && say(t('On Night'), b.night), p.beacons.dark > n && say(t('On Darkness'), b.dark)];
  };
  return {
    id: 'foes', label: t('Enemies'), found: t('Met'), look: 'rows',
    groups: [
      { title: whereWorld('all'), entries: plain('all') },
      ...Object.values(data.worlds).map((w) => ({ title: w.name, entries: plain(w.id) })),
      { title: t('Guardians'), entries: Object.values(data.guards).map((g) => entry(g.id, t('Unknown guardian'), whereLevel(p, g.level), t('Guardian'), () => [say(t('Habits'), g.about)])) },
      { title: t('Beacon masters'), entries: Object.values(data.bosses).map((b) => entry(b.id, t('Someone big'), whereLevel(p, b.level), t('Boss'), () => [el('p', 'joke', b.intro), say(t('How to win'), b.about), ...more(b.id)])) },
    ],
  };
}

// ─── Items
function items(p: Profile): BookPage {
  const seen = new Set(p.seenItems);
  const entry = (o: { key: string; has: boolean; pic: Pic; name: string; kind: string; unknown: string; hint: string; rarity?: Rarity; text(): Child[] }): Entry => ({
    key: o.key, known: o.has,
    node: () => { const pic = o.has ? picture(o.pic[0], o.pic[1], 48, o.pic[2]) : svg(icons.unknown, 'picture'); return press(`tile nest ${o.rarity ?? 'common'}${o.has ? '' : ' unknown'}`, o.has ? `${o.name}, ${o.kind.toLowerCase()}` : t`${o.unknown}, not found`, pic); },
    detail: () => (o.has ? [head(o.pic, o.name, o.kind, o.rarity), ...o.text()] : [head(null, o.unknown, t('Not found yet'), o.rarity), say(t('Where to look'), o.hint)]),
  });
  const slot = (id: Item['slot'], table: Record<string, { id: string; name: string; about: string }>): Group => {
    const legends = Object.values(data.legends).filter((l) => l.slot === id);
    // A legendary enters the book under its own name, but its family is now known too.
    const familiar = (f: string): boolean => seen.has(f) || legends.some((l) => l.family === f && seen.has(l.id));
    return {
      title: SLOT_WORD[id],
      entries: Object.values(table).flatMap((f) => {
        const own = legends.filter((l) => l.family === f.id), have = own.filter((l) => seen.has(l.id)).length;
        return [
          entry({ key: f.id, has: familiar(f.id), pic: ['item', f.id], name: f.name, kind: SLOT_WORD[id], unknown: t('Unknown item'), hint: t("In chests, on elites and guardians, in Galka's shop."), text: () => [el('p', 'about', f.about), say(t('Legendary'), t`${num(have)} of ${num(own.length)}`)] }),
          ...own.map((l) => entry({
            key: l.id, has: seen.has(l.id), rarity: 'legendary', pic: ['item', l.id, f.id], name: l.name, kind: t`Legendary · ${f.name}`,
            unknown: familiar(f.id) ? t`Legendary item: ${f.name}` : t('Legendary item'), hint: t`${DROPS_FROM[l.difficulty]}. More often on elites, guardians and bosses.`,
            text: () => [el('p', 'about legend', l.about), el('p', 'about', f.about), !!l.joke && el('p', 'joke', l.joke)],
          })),
        ];
      }),
    };
  };
  const gift = Object.fromEntries(Object.entries(ARTIFACT_GIFTS).map(([level, id]) => [id, level]));
  return {
    id: 'items', label: t('Items'), found: t('Found', 'count'), look: 'grid',
    groups: [
      slot('melee', data.melee), slot('ranged', data.ranged), slot('armor', data.armor),
      { title: t('Artifacts'), entries: Object.values(data.artifacts).map((a) => entry({ key: a.id, has: p.artifacts.includes(a.id), pic: ['artifact', a.id], name: a.name, kind: t('Artifact'), unknown: t('Unknown artifact'), hint: gift[a.id] ? `${whereLevel(p, gift[a.id])}.` : t("On guardians, now and then in chests, later in Galka's shop, too."), text: () => [el('p', 'about', a.about), say(t('Cooldown'), t`${num(a.cooldown)}\u00a0s`), !!a.joke && el('p', 'joke', a.joke)] })) },
      { title: t('Lenses'), entries: Object.values(data.lenses).map((l) => entry({ key: `lens-${l.id}`, has: p.lenses.includes(l.id), pic: ['lens', l.id], name: l.name, kind: t('Lantern lens'), unknown: t('Unknown lens'), hint: l.boss ? t`Guarded by a beacon master: ${whereLevel(p, data.bosses[l.boss].level)}.` : '', text: () => [el('p', 'about', l.about)] })) },
      { title: t('Potions'), entries: Object.values(data.potions).map((d) => entry({ key: `potion-${d.id}`, has: p.potions.includes(d.id), pic: ['potion', d.id], name: d.name, kind: t('Potion'), unknown: t('Unknown potion'), hint: t('They know how to brew it in the Misty Marshes.'), text: () => [el('p', 'about', d.about), say(t('Cooldown'), t`${num(d.numbers.cooldown)}\u00a0s`)] })) },
    ],
  };
}

// ─── Notes. Two per level, key '1-1.2', text in data.text['note.1-1.2'].
const PER_LEVEL = 2;
function notes(p: Profile): BookPage {
  const pic: Pic = ['item', 'note', 'note'];
  return {
    id: 'notes', label: t('Notes', 'papers'), found: t('Found', 'count'), look: 'rows',
    groups: Object.values(data.worlds).map((w) => ({
      title: w.name,
      entries: Object.values(data.levels).filter((l) => l.world === w.id).flatMap((l) => Array.from({ length: PER_LEVEL }, (_, i): Entry => {
        const key = `${l.id}.${i + 1}`, has = p.notes.includes(key), where = whereLevel(p, l.id);
        return {
          key, known: has,
          node: () => row(has ? pic : null, has ? t`Note ${i + 1}` : t('Not found'), where),
          detail: () => (has ? [el('p', 'letter', data.text[`note.${key}`] ?? t("The ink has run, it's illegible.")), el('p', 'kind', l.name)] : [head(null, t("Someone else's letter"), t('Not found yet')), say(t('Where to look'), t`${where}. The paper shows white by walls and under benches.`)]),
        };
      })),
    })),
  };
}

// ─── Achievements
function goals(p: Profile, power: number): BookPage {
  const entry = (a: AchievementDef): Entry => {
    const got = p.achievements.includes(a.id), at = got ? a.goal : Math.min(a.goal, p.counters[a.counter] ?? 0), score = t`${num(at)} of ${num(a.goal)}`;
    const star = a.star && el('span', 'star', svg(icons.level, 'glyph'));
    const progress = (): HTMLElement => { const b = bar('lamp', t`Progress: ${a.name}`); b.set(at / a.goal, score); return b.root; };
    return {
      key: a.id, known: got,
      node: () => press(`row goal${got ? ' got' : ''}`, `${a.name}. ${a.about} ${got ? t('Earned') : score}${a.star ? t(', starred') : ''}`, svg(icons[got ? 'star' : 'lock'], 'glyph'), el('span', 'label', a.name, el('small', '', a.about)), star, got ? el('b', 'done', svg(icons.check, 'glyph'), t('Earned')) : progress()),
      detail: () => [
        el('header', '', el('span', `nest big${got ? ' legendary' : ''}`, svg(icons[got ? 'star' : 'lock'], 'picture p96')), el('div', '', el('h3', '', a.name), el('p', 'kind', GROUP_WORD[a.group] ?? ''))),
        el('p', 'about legend', a.about), got ? el('p', 'done', svg(icons.check, 'glyph'), t('Earned')) : progress(),
        !got && say(t('Reward'), count(achievementReward(power), WORDS.ember)),
        a.star && el('p', 'with-star', svg(icons.level, 'glyph'), el('span', '', got ? t`Starred: it earned you a camp decoration, or ${count(TRIALS.decorInstead, WORDS.ember)} if you already had them all.` : t`Plus any camp decoration as a gift. If they're all up already, ${count(TRIALS.decorInstead, WORDS.ember)}.`)),
      ],
    };
  };
  return { id: 'goals', label: t('Achievements'), found: t('Earned'), look: 'lines', groups: Object.entries(GROUP_WORD).map(([id, title]) => ({ title, entries: Object.values(data.achievements).filter((a) => a.group === id).map(entry) })) };
}

// ─── Residents
function people(p: Profile): BookPage {
  return {
    id: 'people', label: t('Folks'), found: t('By the fire'), look: 'rows',
    groups: [{
      title: t('By the fire'), entries: PEOPLE.map((m): Entry => {
        const here = p.unlocked.includes(`person:${m.id}`), pic: Pic | null = here ? ['person', m.id] : null, where = whereLevel(p, m.level);
        return {
          key: m.id, known: here, node: () => row(pic, here ? m.name : t('Empty seat'), here ? m.trade : where),
          detail: () => (here ? [head(pic, m.name, m.trade), el('p', 'about', m.about), say(t('Loves'), m.love)] : [head(null, t('Empty seat'), t("Hasn't come to the fire yet")), say(t('Where to look'), where), el('p', 'about', t('Light the beacon there, and the fire will get cozier.'))]),
        };
      }),
    }],
  };
}

export const pages = (s: Sim): Record<PageId, () => BookPage> => {
  const p = s.w.profile;
  return { foes: () => foes(p), items: () => items(p), notes: () => notes(p), goals: () => goals(p, s.hero.power()), people: () => people(p) };
};
