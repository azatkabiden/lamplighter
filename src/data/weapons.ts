import { t } from '../core/text.ts';
import { TAU } from '../core/math.ts';
import type { ArmorKit, MeleeFamily, MeleeHit, RangedFamily } from './types.ts';
import { byId, deg } from './units.ts';

/** Hit by sector or circle (degrees = 360). */
const hit = (damage: number, time: number, reach: number, degrees: number): MeleeHit =>
  ({ damage, time, reach, arc: degrees === 360 ? TAU : deg(degrees), shape: degrees === 360 ? 'circle' : 'sector' });
const family = (id: string, name: string, about: string, hits: MeleeHit[], numbers: Record<string, number> = {}, walk = 0.4): MeleeFamily =>
  ({ id, name, hits, touch: 0.45, walk, about, numbers });

export const melee = byId<MeleeFamily>([
  family('sword', t('Sword'), t('You step lightly as you strike, the third hit is 30% wider.'), [hit(15, 0.38, 2.2, 110), hit(15, 0.38, 2.2, 110), hit(22, 0.54, 2.2, 143)], {}, 0.6),
  family('daggers', t('Daggers'), t('Barely slow your run. +25% to backs and stunned enemies.'), [hit(10, 0.22, 1.3, 80), hit(10, 0.22, 1.3, 80), hit(10, 0.22, 1.3, 80), hit(18, 0.34, 1.3, 80)],
    { bonus: 0.25, backArc: deg(120) }, 0.8),
  family('hammer', t('Hammer'), t('The third hit strikes all around and breaks shields.'), [hit(27, 0.75, 2.2, 120), hit(27, 0.75, 2.2, 120), hit(41, 1, 2.5, 360)]),
  family('spear', t('Spear'), t('Skewers everyone in a line.'), [hit(18, 0.42, 4, 30), hit(18, 0.42, 4, 30), hit(26, 0.56, 4, 30)]),
  // edge: width of the blade edge zone, m.
  family('scythe', t('Scythe'), t('The edge of the blade hits 20% harder.'), [hit(22, 0.65, 2.8, 225), hit(22, 0.65, 2.8, 225), hit(31, 0.9, 2.8, 225)], { bonus: 0.2, edge: 0.6 }),
  family('axe', t('Axe'), t('You stand still to strike, but take 30% less damage. Beyond 1.6 m, +15% to heavy enemies.'), [hit(20, 0.5, 2.2, 120), hit(20, 0.5, 2.2, 120), hit(36, 0.8, 2.2, 120)], { bonus: 0.15, from: 1.6, steady: 0.3 }, 0),
  // Damage in hits is full: now at once, smolder as smoldering over time seconds.
  family('censer', t('Chain Censer'), t('60% of damage at once, 40% as smolder over 3 s.'), [hit(13, 0.5, 3.2, 120), hit(13, 0.5, 3.2, 120), hit(28, 0.7, 3.2, 360)], { now: 0.6, smolder: 0.4, time: 3 }),
  family('gloves', t('Coal Gloves'), t('A long combo with a strong finish, you strike on the run.'),
    [hit(7, 0.2, 1.6, 80), hit(7, 0.2, 1.6, 80), hit(8, 0.2, 1.6, 80), hit(8, 0.2, 1.6, 80), hit(10, 0.2, 1.6, 80), hit(29, 0.5, 1.6, 80)], {}, 0.8),
]);

export const ranged = byId<RangedFamily>([
  // targets: how many in total a drawn arrow wounds.
  { id: 'bow', name: t('Bow'), mode: 'draw', damage: 20, drawnDamage: 42, time: 0.55, drawTime: 0.9, burst: 1, ammo: 12, ammoPerSwing: 0.5, speed: 24, range: 16, spread: 0, spreadMoving: 0, area: 0,
    about: t('A drawn shot pierces two.'), numbers: { targets: 2 } },
  // damage of one bolt, gap: pause between bolts. splash: how far third-bolt shards fly from the wounded, share: share of its damage.
  { id: 'crossbow', name: t('Crossbow'), mode: 'burst', damage: 14, drawnDamage: 0, time: 0.8, drawTime: 0, burst: 3, ammo: 8, ammoPerSwing: 0.34, speed: 28, range: 14, spread: deg(3), spreadMoving: deg(7), area: 0,
    about: t('Three bolts in a row, each pierces two. The third bursts into shards.'), numbers: { gap: 0.1, targets: 2, splash: 2.5, share: 0.6 } },
  // core: share of radius with full damage, beyond it to the edge edge.
  { id: 'sling', name: t('Bomb Sling'), mode: 'lob', damage: 48, drawnDamage: 0, time: 1.1, drawTime: 0, burst: 1, ammo: 5, ammoPerSwing: 0.3, speed: 0, range: 11, spread: 0, spreadMoving: 0, area: 2.2,
    about: t('A lobbed bomb. Full force at the center of the circle, 60% weaker at the edge.'), numbers: { flight: 0.65, core: 0.5, edge: 0.4 } },
  // damage per tick, time between ticks, ammo and ammoPerSwing in beam seconds.
  { id: 'wand', name: t('Spark Wand'), mode: 'beam', damage: 9, drawnDamage: 0, time: 0.2, drawTime: 0, burst: 1, ammo: 4, ammoPerSwing: 0.35, speed: 0, range: 7, spread: 0, spreadMoving: 0, area: 0,
    about: t('The beam catches two neighbors.'), numbers: { chain: 2, share: 0.5, radius: 4 } },
  // damage one way, the same back. seek: how many meters a disc leaves its way back to hit an already wounded one.
  { id: 'disc', name: t('Returning Discs'), mode: 'disc', damage: 11, drawnDamage: 0, time: 0.75, drawTime: 0, burst: 1, ammo: 3, ammoPerSwing: 0, speed: 15, range: 9, spread: 0, spreadMoving: 0, area: 0,
    about: t('Hit going out and coming back, bounce once to a neighbor. On the way back they seek out the wounded.'), numbers: { bounce: 1, radius: 5, seek: 3 } },
]);

export const armor = byId<ArmorKit>([
  { id: 'cloak', name: t("Lamplighter's Cloak"), health: 1, move: 0, about: t('Flash charges 15% faster.'), numbers: { flashGain: 0.15 } },
  { id: 'jacket', name: t("Courier's Jacket"), health: 0.85, move: 0.08, about: t('A third roll charge.'), numbers: { dodges: 1 } },
  { id: 'shell', name: t("Keeper's Shell"), health: 1.3, move: -0.08, about: t("Heavy hits don't knock you down."), numbers: { steady: 1 } },
  { id: 'chain', name: t("Bellringer's Mail"), health: 1.15, move: -0.03, about: t('When hit, knocks back enemies within 3 m, once every 8 s.'), numbers: { radius: 3, push: 2, cooldown: 8 } },
  { id: 'hunter', name: t("Hunter's Coat"), health: 0.9, move: 0.03, about: t('Ranged ammo +25%.'), numbers: { ammo: 0.25 } },
  { id: 'herbalist', name: t("Herbalist's Robe"), health: 0.95, move: 0, about: t('Potion recharges 5 s faster.'), numbers: { potion: 5 } },
  { id: 'miner', name: t("Miner's Overalls"), health: 1.1, move: 0, about: t('Area damage taken −20%, wider light around you.'), numbers: { areaTaken: 0.2, light: 0.3 } },
  { id: 'mantle', name: t('Mantle of Sparks'), health: 0.85, move: 0, about: t('Artifacts recharge 15% faster.'), numbers: { artifactRate: 0.15 } },
]);
