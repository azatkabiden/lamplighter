import { t } from '../core/text.ts';
import type { AttackDef, BossDef } from './types.ts';
import { byId, circleWarn, deg, lineWarn, sectorWarn } from './units.ts';

const LIGHT = 14, HEAVY = 28;
const light = (id: string, windup: number, o: Partial<AttackDef> = {}): AttackDef =>
  ({ id, damage: LIGHT, windup, tail: 0.5, seat: 'free', warn: null, atTarget: false, heavy: false, element: 'none', numbers: {}, ...o });
const heavy = (id: string, windup: number, o: Partial<AttackDef> = {}): AttackDef => light(id, windup, { damage: HEAVY, heavy: true, tail: 0.6, ...o });

/** Strip widths and sizes not in WORLDS are chosen here. */
export const bossAttacks: AttackDef[] = [
  light('stump.roots', 0.8, { numbers: { lines: 3, len: 14, width: 1.6, spread: deg(30) } }),
  heavy('stump.fist', 0.9, { warn: circleWarn(4), atTarget: true }),
  light('stump.cones', 0.7, { numbers: { shots: 5, spread: deg(70), speed: 10, range: 16 } }),
  heavy('stump.roll', 1.1, { warn: lineWarn(26, 3), numbers: { dash: 1.1, stun: 4 } }),
  light('stump.ring', 1.2, { numbers: { gaps: 2, gap: deg(40), repeat: 3, radius: 13, width: 2 } }),

  light('toad.tongue', 0.7, { warn: lineWarn(10, 1.2), numbers: { pull: 3 } }),
  heavy('toad.jump', 1, { warn: circleWarn(5), atTarget: true, numbers: { wave: LIGHT, waveSpeed: 8, repeat: 3 } }),
  light('toad.spit', 0.8, { damage: 0, element: 'poison', numbers: { puddles: 3, radius: 1.5, puddle: 4, time: 6 } }),
  light('toad.inhale', 3, { damage: 0, numbers: { pull: 3, radius: 30 } }),

  heavy('drill.surface', 0.9, { warn: circleWarn(4), atTarget: true }),
  light('drill.claws', 0.7, { warn: sectorWarn(4, 120) }),
  light('drill.rocks', 1, { numbers: { count: 5, radius: 1.8 } }),
  heavy('drill.rush', 1, { warn: lineWarn(30, 2.5), numbers: { lines: 2, dash: 0.9 } }),

  heavy('owl.dive', 0.9, { warn: lineWarn(28, 2.5), numbers: { dash: 0.6 } }),
  light('owl.feathers', 0.7, { numbers: { shots: 7, spread: deg(90), speed: 12, range: 18, blast: 2, radius: 1.5 } }),
  light('owl.wing', 0.8, { warn: sectorWarn(5, 150) }),
  heavy('owl.cross', 0.8, { warn: lineWarn(28, 2.5), numbers: { dash: 0.6, repeat: 3, stun: 4 } }),

  light('snuffer.combo', 0.5, { tail: 0.15, warn: sectorWarn(3, 115), numbers: { hits: 3 } }),
  light('snuffer.bolt', 0.6, { tail: 0.4, numbers: { speed: 12, range: 20 } }),
  light('snuffer.snuff', 0.5, { damage: 0, numbers: { every: 12 } }),
  // Past bosses' attacks in the third phase.
  light('snuffer.roots', 0.8, { numbers: { lines: 3, len: 14, width: 1.6, spread: deg(30) } }),
  heavy('snuffer.jump', 1, { warn: circleWarn(5), atTarget: true }),
  heavy('snuffer.burrow', 0.9, { warn: circleWarn(4), atTarget: true }),
  heavy('snuffer.dive', 0.9, { warn: lineWarn(28, 2.5), numbers: { dash: 0.6 } }),
];

type Row = Omit<BossDef, 'hp' | 'light' | 'heavy' | 'attacks'> & { hp?: number };
const boss = (o: Row): BossDef => ({ hp: 3800, light: LIGHT, heavy: HEAVY, attacks: bossAttacks.filter((a) => a.id.startsWith(`${o.id}.`)).map((a) => a.id), ...o });

/** arena: arena across, m. */
export const bosses = byId<BossDef>([
  boss({ id: 'stump', name: t('Old Man Stump'), level: '1-3', world: 'forest', r: 1.6, arena: 26, lens: 'heat', phases: [0.65, 0.3],
    intro: t('An old stump the forest kept its grudge on.'), about: t('Lure him into a fallen trunk, and at the end hit the young sprout.'),
    night: t('Decoy stumps, the real one has a light in its hollow.'), dark: t('Trunks catch fire and leave flames behind.'), numbers: { trunks: 4, stun: 4, summon: 4, sprout: 2 } }),
  boss({ id: 'toad', name: t('Toad King'), level: '2-3', world: 'swamp', r: 1.7, arena: 28, lens: 'tide', phases: [0.65, 0.3],
    intro: t('Swallowed the swamp beacon and glows from within.'), about: t('Kill the tadpoles before he eats them. Lob a bomb into his open mouth, or flash it.'),
    night: t('His jump casts a second, decoy shadow.'), dark: t('The water rises, the island is a quarter smaller.'), numbers: { summon: 6, eatAfter: 6, eatHeal: 0.03, gasStun: 4, mouth: 0.06, mouthCooldown: 12, shrink: 0.25 } }),
  boss({ id: 'drill', name: t('Blind Drill'), level: '3-3', world: 'mines', hp: 3500, r: 1.7, arena: 30, lens: 'prism', phases: [0.65, 0.3],
    intro: t("A huge mole in a miner's helmet, drawn to noise."), about: t('Ring a bell and step away: the mole will crash into it and be stunned.'),
    night: t('False mounds.'), dark: t('Puts out the crystals around him, only the helmet shows.'), numbers: { bells: 4, bellUses: 2, stun: 4, summon: 3 } }),
  boss({ id: 'owl', name: t('Ice Owl'), level: '4-3', world: 'pass', r: 1.5, arena: 28, lens: 'rime', phases: [0.65, 0.3],
    intro: t('Kept the stars and froze along with them.'), about: t('Light the braziers. After the third dive she gets stuck.'),
    night: t('Ice mirrors show a false owl.'), dark: t('A brazier burns for only 10 s.'), numbers: { braziers: 3, brazierDark: 10, light: 5, hold: 1, stun: 4 } }),
  boss({ id: 'snuffer', name: t('The Snuffer'), level: '5-3', world: 'city', r: 0.6, arena: 30, lens: 'sunrise', phases: [0.7, 0.35],
    intro: t('Puts out beacons. Yet holds the lantern gently.'), about: t('Fight near lit lamps. At the end, offer him the lantern.'),
    night: t('Snuffs two lamps at once.'), dark: t("Ignat's Shadow strikes with a delay."), numbers: { lamps: 8, lampTime: 15, hold: 1, light: 5, snuffEvery: 12, darkGuard: 0.4, summon: 2, offer: 0.05 } }),
]);

/** The Snuffer of Abyss floor 50: the same fight, own name and intro. */
export const shadow = { name: t("Ignat's Shadow"), intro: t('The memory of one who walked alone.') };
