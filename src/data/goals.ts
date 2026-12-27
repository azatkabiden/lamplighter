import { t } from '../core/text.ts';
import type { AchievementDef, DecorDef } from './types.ts';
import { byId } from './units.ts';

type Row = [id: string, name: string, about: string, counter: string, goal: number, star?: boolean];
const group = (name: string, list: Row[]): AchievementDef[] => list.map(([id, title, about, counter, goal, star = false]) => ({ id, name: title, group: name, about, goal, counter, star }));

/** counter: counter name in profile.counters, the achievement is earned at value goal. */
export const achievements = byId<AchievementDef>([
  ...group('path', [
    ['first-beacon', t('First Fire'), t('Light your first beacon.'), 'beacons', 1],
    ['world-forest', t('The Forest Woke Up'), t('Light every beacon in the forest.'), 'beacons.forest', 3],
    ['world-swamp', t('The Marshes Warmed Up'), t('Light every beacon in the marshes.'), 'beacons.swamp', 3],
    ['world-mines', t('Light Underground'), t('Light every beacon in the mines.'), 'beacons.mines', 3],
    ['world-pass', t('The Trail Is Clear'), t('Light every beacon on the pass.'), 'beacons.pass', 3],
    ['world-city', t('Windows Aglow'), t('Light every beacon in the city.'), 'beacons.city', 3],
    ['all-night', t('All of Night'), t('Clear every level on Night.'), 'beacons.night', 15, true],
    ['all-dark', t('All of Darkness'), t('Clear every level on Darkness.'), 'beacons.dark', 15, true],
  ]),
  ...group('fight', [
    ['thousand', t('A Thousand'), t('Scatter 1000 Faded.'), 'kills', 1000],
    ['big-flash', t('Bright'), t('Hit 10 enemies with one flash.'), 'flash.best', 10],
    ['clean-combo', t('Not a Scratch'), t('30 hits in a row without taking damage.'), 'streak.best', 30],
    ['clean-guard', t('Clean Work'), t('Beat a guardian without taking damage.'), 'guard.clean', 1],
    ['dry-boss', t('Off Prescription'), t('Beat a boss without a potion.'), 'boss.dry', 1],
    ['clean-boss', t('Not a Spark Lost'), t('Beat a boss without taking damage.'), 'boss.clean', 1, true],
    ['dodger', t('Missed Me'), t('50 rolls through an attack.'), 'dodges', 50],
    ['others-hands', t("Someone Else's Hands"), t('100 enemies by gas, minecarts, spores and their own shots.'), 'kills.hazard', 100],
    ['quick-elite', t('Five Seconds'), t('Beat an elite in 5 s.'), 'elite.quick', 1],
    ['no-ranged', t('Up Close Only'), t('Clear a level without ranged attacks.'), 'runs.melee', 1],
  ]),
  ...group('items', [
    ['first-legend', t('The One'), t('Find a legendary item.'), 'legends', 1],
    ['melee-legends', t('Full Forge'), t('A legendary from each of the 8 melee families.'), 'legends.melee', 8],
    ['ranged-legends', t('Long-Range Shelf'), t('A legendary from each of the 5 ranged families.'), 'legends.ranged', 5],
    ['all-kits', t('Wardrobe'), t('Collect every armor set.'), 'kits', 8, true],
    ['all-artifacts', t('Full Pockets'), t('Find every artifact.'), 'artifacts', 14],
    ['all-lenses', t('Every Facet'), t('Collect every lens.'), 'lenses', 6],
    ['max-upgrade', t('To the Limit'), t('Upgrade an item 12 times.'), 'upgrade.best', 12],
    ['full-charms', t('Unlocked'), t('Unlock every charm on one item.'), 'charms.full', 1],
  ]),
  ...group('explore', [
    ['secrets-10', t('Curiosity'), t('Find 10 secrets.'), 'secrets', 10],
    ['secrets-50', t('Nothing Stays Hidden'), t('Find 50 secrets.'), 'secrets', 50, true],
    ['all-notes', t("Other People's Mail"), t('Collect every note.'), 'notes', 30],
    ['all-foes', t('I Know That Face'), t('Meet every enemy.'), 'foes', 19],
    ['all-cats', t("Everyone's Happy"), t('Pet every cat.'), 'cats', 4, true],
    ['all-pieces', t('Every Corner'), t('See every map piece of every world.'), 'pieces', 105, true],
  ]),
  ...group('abyss', [
    ['floor-10', t('Tenth Floor'), t('Reach floor 10 of the Abyss.'), 'abyss.best', 10],
    ['floor-20', t('Twentieth Floor'), t('Reach floor 20 of the Abyss.'), 'abyss.best', 20],
    ['floor-30', t('Thirtieth Floor'), t('Reach floor 30 of the Abyss.'), 'abyss.best', 30, true],
    ['floor-50', t('Rock Bottom'), t('Reach floor 50 of the Abyss.'), 'abyss.best', 50, true],
    ['risk-4', t('Just a Bit More'), t('Take the risk 4 times in a row.'), 'abyss.risk', 4],
    ['trials-7', t('A Week'), t('Complete 7 trials.'), 'trials', 7],
    ['trials-30', t('A Month'), t('Complete 30 trials.'), 'trials', 30, true],
    ['trials-day', t('All in a Day'), t('Complete three trials in one day.'), 'trials.day', 3],
  ]),
]);

/** price 0: given after 1-1. */
export const decor = byId<DecorDef>([
  { id: 'flags', name: t('Bunting'), price: 0, about: t('Hangs between the tent and the pine.') },
  { id: 'bench', name: t('Bench'), price: 0, about: t('A seat by the fire.') },
  { id: 'flowerbed', name: t('Flower Bed'), price: 500, about: t('Blooms at night, too.') },
  { id: 'birdhouse', name: t('Birdhouse'), price: 800, about: t("Someone's already moved in.") },
  { id: 'scarecrow', name: t('Scarecrow'), price: 1000, about: t("Galka isn't scared of it.") },
  { id: 'snowman', name: t('Snowman'), price: 1200, about: t("Doesn't melt.") },
  { id: 'swing', name: t('Swing'), price: 1500, about: t('Creaks a little.') },
  { id: 'kite', name: t('Kite'), price: 2000, about: t('Flies over the camp.') },
  { id: 'garland', name: t('Big Garland'), price: 8000, about: t('Lights over the whole clearing.') },
  { id: 'pond', name: t('Lily Pond'), price: 12000, about: t('Comes with one frog.') },
  { id: 'fountain', name: t('Fountain'), price: 18000, about: t('The water glows.') },
  { id: 'statue', name: t('Hero Statue'), price: 25000, about: t('Almost looks like you.') },
]);
