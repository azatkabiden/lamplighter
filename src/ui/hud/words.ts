import { t } from '../../core/text.ts';
import type { Sim } from '../../core/api.ts';
import type { Difficulty, Profile } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { DIFFICULTY } from '../../data/rules.ts';
import { count, icons, picture, svg, WORDS } from '../kit/index.ts';

const VERBS: Record<string, string> = {
  chest: t('Open'), rest: t('Rest'), note: t('Read'), stash: t('Take'), mound: t('Dig'), lever: t('Pull'), deadlamp: t('Light', 'action'), rescue: t('Help'), offer: t('Offer the lantern'), descent: t('Descend'), beacon: t('Light the beacon'),
  watchfire: t('Light', 'action'), 'forest.firepit': t('Kindle'), 'forest.lift': t('Lift'), 'forest.cocoon': t('Cut open'), 'swamp.rescue': t('Help'), 'swamp.bell': t('Strike'), 'mines.rescue': t('Help'), 'mines.signal': t('Send'), 'mines.switch': t('Throw'),
  'mines.singer.0': t('Touch'), 'mines.singer.1': t('Touch'), 'mines.singer.2': t('Touch'), 'mines.singer.3': t('Touch'),
  'pass.brazier': t('Kindle'), 'pass.rescue': t('Help'), 'pass.mirror': t('Turn'), 'city.window': t('Light', 'action'), 'city.tram-light': t('Turn on the light'),
  'owl.brazier': t('Kindle'), 'city.lamp': t('Light', 'action'), 'snuffer.offer': t('Offer the lantern'),
};
/** Word by the action key. A level's own object names it with data.text['use.<object>']. */
export const verb = (def: string): string => data.text[`use.${def}`] ?? VERBS[def] ?? t('Interact');

export const difficultyName = (d: Difficulty): string => DIFFICULTY[d].name;
export function placeName(run: Sim['w']['run']): string {
  if (run.kind === 'camp') return t('Camp');
  if (run.kind === 'abyss') return t`The Abyss, floor ${run.level.replace(/\D/g, '')}`;
  const name = data.levels[run.level]?.name ?? t('Unknown place');
  return run.kind === 'trial' ? t`Trial: ${name}` : name;
}

const PEOPLE: Record<string, [name: string, what: string]> = {
  zahar: [t('Zahar'), t('The blacksmith waits by the fire')], galka: [t('Galka'), t('The trader has come to camp')], mint: [t('Mint'), t('The herbalist has made tea')], spark: [t('Spark'), t('The gem cutter has set out her glass')], tikhon: [t('Tikhon'), t('The guide is warming up by the fire')], ignat: [t('Ignat'), t('The keeper took a seat by the fire')],
};
const SERVICES: Record<string, [string, string]> = {
  'service:upgrade': [t('Item upgrades'), t("At Zahar's")], 'service:scrap': [t('Item salvage'), t("In your bag and at Zahar's")], 'service:transfer': [t('Transfer'), t("At Zahar's")], 'service:shop': [t('Shop'), t("At Galka's")], 'service:potions': [t('New potions'), t("At Mint's")],
  'shop:artifacts': [t('Artifacts in the shop'), t("At Galka's")], 'service:recut': [t('Charm recutting'), t("At Spark's")], 'service:trials': [t('Daily trials'), t("At Tikhon's")], 'service:abyss': [t('The Abyss'), t('The descent by Ignat')],
  'camp:map': [t('World map'), t('On the camp board')], 'camp:dummy': [t('Training dummy'), t('In the clearing')], 'slot:2': [t('Second artifact slot'), t('In the inventory')], 'slot:3': [t('Third artifact slot'), t('In the inventory')],
};
export interface Line { icon: HTMLElement; title: string; text: string }
/** Who sat by the fire is told by the credits. */
export const LATE: readonly string[] = ['person:ignat', 'service:abyss'];
/** Until the credits the map, "Unlocked" and results keep quiet about it. */
export const secret = (p: Profile, key: string): boolean => LATE.includes(key) && (p.parts.credits === 'due' || !p.unlocked.includes(key));
const sign = (id: string): HTMLElement => svg(icons[id], 'picture p48');
/** Glyphs of what unlocked. Not in the list: little hammer. */
const SIGNS: Record<string, string> = { 'service:scrap': 'ember', 'service:transfer': 'level', 'service:shop': 'bag', 'service:potions': 'resin', 'shop:artifacts': 'artifact', 'service:recut': 'lens', 'service:trials': 'clock', 'service:abyss': 'skull', 'camp:map': 'world', 'camp:dummy': 'sword', 'slot:2': 'artifact', 'slot:3': 'artifact' };

/** "Unlocked" line by key from campaign.news: 'person:zahar', 'lens:heat', 'achievement:dodger'. null: not shown to the player. */
export function newsLine(key: string): Line | null {
  const [kind, id] = key.split(':'), known = SERVICES[key];
  if (known) return { icon: sign(SIGNS[key] ?? 'tool'), title: known[0], text: known[1] };
  switch (kind) {
    case 'reward': return { icon: sign('ember'), title: t('Daily reward'), text: t`${count(Number(id), WORDS.ember)} and a rare item` };
    case 'key': return { icon: sign('key'), title: t("Key to Tikhon's chest"), text: t('All three daily trials done. The chest is by the board') };
    case 'person': return PEOPLE[id] ? { icon: picture('person', id, 48), title: PEOPLE[id][0], text: PEOPLE[id][1] } : null;
    case 'lens': return data.lenses[id] ? { icon: picture('lens', id, 48), title: t`“${data.lenses[id].name}” lens`, text: data.lenses[id].about } : null;
    case 'artifact': return data.artifacts[id] ? { icon: picture('artifact', id, 48), title: data.artifacts[id].name, text: data.artifacts[id].about } : null;
    case 'world': return id in data.worlds ? { icon: sign('world'), title: data.worlds[id as keyof typeof data.worlds].name, text: t('A new road on the map') } : null;
    case 'difficulty': return id in DIFFICULTY ? { icon: sign('skull'), title: t`“${difficultyName(id as Difficulty)}” difficulty`, text: t('Tougher enemies, better finds') } : null;
    case 'decor': return data.decor[id] ? { icon: sign('star'), title: data.decor[id].name, text: t('Camp decoration') } : null;
    case 'achievement': return data.achievements[id] ? { icon: sign('star'), title: t`“${data.achievements[id].name}”`, text: data.achievements[id].about } : null;
    default: return null;
  }
}
/** More important goes higher: reward and people, camp matters, items, roads. Achievements and decorations last. */
const ORDER = ['reward', 'key', 'person', 'service', 'camp', 'shop', 'slot', 'lens', 'artifact', 'world', 'difficulty', 'achievement'];
/** All "What's new" lines by importance. Decorations share one. */
export function newsLines(keys: readonly string[]): Line[] {
  const rank = (key: string): number => { const i = ORDER.indexOf(key.split(':')[0]); return i < 0 ? ORDER.length : i; };
  const decor = keys.filter((k) => k.startsWith('decor:') && newsLine(k)), rest = decor.length > 1 ? keys.filter((k) => !decor.includes(k)) : keys;
  const lines = [...rest].sort((a, b) => rank(a) - rank(b)).map(newsLine).filter((l) => !!l);
  if (decor.length > 1) lines.push({ icon: sign('star'), title: t('Camp decorations'), text: decor.map((k) => data.decor[k.slice(6)].name).join(', ') });
  return lines;
}
