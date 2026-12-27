import { t } from '../core/text.ts';
import type { ArtifactDef, CharmDef, LensDef, PotionDef } from './types.ts';
import { byId } from './units.ts';

type Steps = [number, number, number];
const charm = (slot: CharmDef['slot']) => (id: string, name: string, about: string, levels: Record<string, Steps>): CharmDef => ({ id, name, slot, levels, about });
const m = charm('melee'), r = charm('ranged'), a = charm('armor');
const flat = (v: number): Steps => [v, v, v];

/** In about, a name in brackets is replaced with the rank number from levels. */
export const charms = byId<CharmDef>([
  m('sharp', t('Sharpness'), t('Damage +{damage}.'), { damage: [0.05, 0.1, 0.15] }),
  m('tempo', t('Tempo'), t('Attack speed +{speed}.'), { speed: [0.05, 0.1, 0.15] }),
  m('precise', t('Precision'), t('Crit chance +{crit}.'), { crit: [0.1, 0.2, 0.3] }),
  m('finale', t('Finale'), t('Last hit of a combo +{damage}.'), { damage: [0.12, 0.24, 0.36] }),
  m('coal', t('Coal'), t('{chance} of hits ignite for 90% of hit damage.'), { chance: [0.15, 0.25, 0.35], fire: flat(0.9) }),
  m('frost', t('Frost'), t('{chance} of hits add a stack of cold.'), { chance: [0.15, 0.25, 0.35] }),
  m('venom', t('Venom'), t('{chance} of hits add a stack of poison.'), { chance: [0.1, 0.2, 0.3] }),
  m('sweep', t('Sweep'), t('Area +{area}, damage +{damage}.'), { area: [0.06, 0.12, 0.18], damage: [0.02, 0.04, 0.05] }),
  m('life-spark', t('Life Spark'), t('A swing that hits an enemy restores {heal} health.'), { heal: [0.003, 0.005, 0.007] }),
  m('execute', t('Execution'), t('+{damage} to enemies below 30% health.'), { damage: [0.15, 0.3, 0.45], below: flat(0.3) }),
  m('opener', t('Opening Strike'), t('+{damage} to enemies above 80% health.'), { damage: [0.2, 0.4, 0.6], above: flat(0.8) }),
  m('lantern-steel', t('Lantern Steel'), t('Flash charges {gain} faster, then +{damage} damage for 5 s after it.'), { gain: [0.1, 0.2, 0.3], damage: [0.15, 0.3, 0.45], time: flat(5) }),

  r('aim', t('Marksmanship'), t('Damage +{damage}.'), { damage: [0.06, 0.12, 0.18] }),
  r('stock', t('Stockpile'), t('Ammo +{ammo}, shots return {back} faster.'), { ammo: [0.15, 0.3, 0.45], back: [0.1, 0.2, 0.3] }),
  r('ricochet', t('Ricochet'), t('{chance} chance a shot bounces to a neighbor within 5 m for 50% damage.'), { chance: [0.15, 0.3, 0.45], radius: flat(5), share: flat(0.5) }),
  r('pierce', t('Pierce'), t('Pierces one more target for {share} damage.'), { share: [0.4, 0.6, 0.8], targets: flat(1) }),
  r('fuel', t('Fuel'), t('{chance} of shots ignite for 40% of shot damage.'), { chance: [0.4, 0.7, 1], fire: flat(0.4) }),
  r('ice-tip', t('Ice Tip'), t('{chance} of shots add cold.'), { chance: [0.2, 0.35, 0.5] }),
  r('farsight', t('Farsight'), t('Damage +{damage} beyond 6 m.'), { damage: [0.08, 0.15, 0.2], from: flat(6) }),
  r('quick-hands', t('Quick Hands'), t('Fire rate and draw speed +{speed}.'), { speed: [0.07, 0.14, 0.21] }),
  r('mark', t('Mark'), t('{chance} of hits apply Light.'), { chance: [0.25, 0.5, 1] }),

  a('tough', t('Toughness'), t('Health +{health}.'), { health: [0.06, 0.12, 0.18] }),
  a('temper', t('Temper'), t('Damage taken −{taken}.'), { taken: [0.04, 0.08, 0.12] }),
  a('light-step', t('Light Step'), t('Run speed +{move}.'), { move: [0.03, 0.06, 0.09] }),
  a('nimble', t('Nimbleness'), t('Roll recovers {rate} faster.'), { rate: [0.1, 0.2, 0.3] }),
  a('second-wind', t('Second Wind'), t('Out of combat, {regen} health per second; sparks heal {spark} more.'), { regen: [0.005, 0.01, 0.015], spark: [0.2, 0.4, 0.6] }),
  a('thorns', t('Thorns'), t('Returns {share} of melee damage.'), { share: [0.25, 0.5, 0.75] }),
  a('mastery', t('Mastery'), t('Artifact cooldowns −{rate}.'), { rate: [0.05, 0.1, 0.15] }),
  a('bounty', t('Bounty'), t('Embers +{embers}.'), { embers: [0.04, 0.08, 0.12] }),
  a('calm', t('Calm'), t('Statuses on you are {time} shorter.'), { time: [0.15, 0.3, 0.45] }),
]);

const artifact = (id: string, name: string, cooldown: number, about: string, numbers: Record<string, number>, joke = ''): ArtifactDef => ({ id, name, cooldown, about, joke, numbers });
/** damage and damage per second are for Power 0. reach: how far it can be thrown, 0 under oneself. */
export const artifacts = byId<ArtifactDef>([
  artifact('top', t('Decoy Top'), 21, t('Spins for 5 s and distracts enemies within 7 m, except bosses.'), { reach: 6, radius: 7, time: 5 }, t('Watching beats fighting.')),
  artifact('bell', t('Ice Bell'), 22, t('3 stacks of cold to everyone within 5 m.'), { radius: 5, stacks: 3 }, t('Ring with care.')),
  artifact('fireflies', t('Fireflies'), 25, t('4 helpers for 8 s.'), { count: 4, damage: 4, time: 8, radius: 7 }, t('They work for light and a thank-you.')),
  artifact('hook', t('Hook'), 10, t('Pulls small ones to you, pulls you to big ones.'), { reach: 9, time: 0.3 }, t("Whoever's heavier is right.")),
  artifact('thunder-jar', t('Jar of Thunder'), 16, t('Lightning jumps across 4 enemies.'), { reach: 9, damage: 60, targets: 4, falloff: 0.2, radius: 6 }, t('Do not shake the jar. Oh, go on, shake it.')),
  artifact('tar', t('Tar Keg'), 18, t('A 4 m puddle for 8 s slows and burns if lit.'), { reach: 8, radius: 4, time: 8, slow: 0.3, burn: 5, damage: 7 }, t('Washes out by next spring.')),
  artifact('owl-feather', t('Owl Feather'), 20, t('+30% run speed for 4 s, rolls are free.'), { time: 4, move: 0.3 }, t('The owl lost it. The owl is looking.')),
  artifact('mirror', t('Pocket Mirror'), 15, t('For 1.5 s reflects projectiles and half of melee damage.'), { time: 1.5, melee: 0.5 }, t('What goes around comes right back.')),
  artifact('seed', t('Little Seed'), 24, t('A 5 m hedge grows 2 m in front of you for 6 s.'), { distance: 2, length: 5, thickness: 0.8, time: 6 }, t('Grows faster than camp gossip.')),
  artifact('hourglass', t('Hourglass'), 35, t('Enemies and projectiles at half speed for 3 s, guardians and bosses 20% slower.'), { time: 3, slow: 0.5, boss: 0.2 }, t("The sand's in no hurry. Neither are the enemies.")),
  artifact('warm-stone', t('Warm Stone'), 30, t('A 4 m circle under you heals 3% per second for 6 s.'), { reach: 0, radius: 4, time: 6, heal: 0.03 }, t('The cat approves. Inspection passed.')),
  artifact('drum', t('Drum'), 28, t('Attack speed +25% for 8 s.'), { time: 8, speed: 0.25 }, t('The neighbors object. Those are the enemies.')),
  artifact('burrow', t('Molehill'), 14, t('Two holes for 12 s: go in one, come out the other.'), { time: 12, reach: 10 }, t("The mole doesn't mind, just wipe your paws.")),
  artifact('glow-jar', t('Glow Jar'), 20, t('Throw: enemies in a 5 m circle are under Light for 6 s.'), { radius: 5, time: 6, reach: 10 }, t('The tenants request holes in the lid.')),
]);

/** Flash circle and charge price: FLASH in rules. */
export const lenses = byId<LensDef>([
  { id: 'plain', name: t('Plain Lens'), boss: '', damage: 60, push: 2, about: t('Pushes enemies back.'), numbers: {} },
  { id: 'heat', name: t('Heat'), boss: 'stump', damage: 45, push: 0, about: t('Ignites for 4 s.'), numbers: { time: 4 } },
  { id: 'tide', name: t('Tide'), boss: 'toad', damage: 35, push: 5, about: t('Knocks back 5 m and slows for 4 s.'), numbers: { time: 4, slow: 0.3 } },
  { id: 'prism', name: t('Prism'), boss: 'drill', damage: 45, push: 0, about: t('5 beams that bounce off walls once.'), numbers: { rays: 5, bounce: 1, perTarget: 2, reach: 12, width: 0.6 } },
  { id: 'rime', name: t('Rime'), boss: 'owl', damage: 25, push: 0, about: t('4 stacks of cold at once.'), numbers: { stacks: 4 } },
  { id: 'sunrise', name: t('Sunrise'), boss: 'snuffer', damage: 30, push: 0, about: t('A circle of light heals 3% per second for 5 s.'), numbers: { time: 5, heal: 0.03 } },
]);

/** All have a 25 s cooldown. */
export const potions = byId<PotionDef>([
  { id: 'resin', name: t('Resin'), heal: 0.6, time: 1, about: t('Heals 60% in a second.'), numbers: { cooldown: 25 } },
  { id: 'mint-ice', name: t('Mint Ice'), heal: 0.4, time: 1, about: t('Heals 40%, clears statuses and blocks them for 6 s.'), numbers: { cooldown: 25, immune: 6 } },
  { id: 'boiler', name: t('Boiling Water'), heal: 0.35, time: 1, about: t('Heals 35%, run speed +20% for 5 s.'), numbers: { cooldown: 25, move: 0.2, speedTime: 5 } },
  { id: 'long-tea', name: t('Long Tea'), heal: 0.8, time: 8, about: t('Heals 80% over 8 s, a hit interrupts it.'), numbers: { cooldown: 25, breaks: 1 } },
]);
