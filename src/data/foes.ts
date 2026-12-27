import { t } from '../core/text.ts';
import type { AttackDef, FoeDef, GuardDef } from './types.ts';
import { byId, circleWarn as circle, deg, lineWarn as line, sectorWarn as sector } from './units.ts';

const attack = (id: string, damage: number, windup: number, o: Partial<AttackDef> = {}): AttackDef =>
  ({ id, damage, windup, tail: 0.4, seat: 'melee', warn: null, atTarget: false, heavy: false, element: 'none', numbers: {}, ...o });
const foe = (id: string, name: string, world: FoeDef['world'], weight: FoeDef['weight'], hp: number, damage: number, speed: number, attacks: string[], about: string, weakness: string, numbers: Record<string, number> = {}): FoeDef =>
  ({ id, name, world, weight, hp, damage, speed, r: { small: 0.35, normal: 0.45, heavy: 0.75 }[weight], attacks: attacks.map((a) => `${id}.${a}`), about, weakness, numbers });

export const foes = byId<FoeDef>([
  foe('rustle', t('Rustle'), 'all', 'small', 30, 9, 4.2, ['bite', 'leap'], t('Bites up close, leaps from above at range.'), t('Hit the whole bunch at once.')),
  foe('spitter', t('Spitter'), 'all', 'normal', 70, 10, 3, ['spit', 'fan', 'shove'], t('Spits single shots and fans, shoves and hops back up close.'), t('Catch up, or bat the shot back.'), { near: 7, far: 10 }),
  // guard: share of damage blocked from the front, arc: shield width.
  foe('shieldbearer', t('Shieldbearer'), 'all', 'normal', 110, 9, 2.8, ['push', 'rush'], t('The shield stops 80% of damage from the front. Charges with a shield bash.'), t('Get behind, or break the shield: a heavy hit or a full combo head-on.'), { guard: 0.8, arc: deg(120), hold: 0.25 }),
  // every: once per 6 s; shield and heal are shares of the neighbor's health.
  foe('candlesnuff', t('Candlesnuff'), 'all', 'normal', 60, 2, 3.2, ['thread', 'gust'], t('Shields or heals neighbors, the thread shows. Blows away anyone who gets close.'), t('Hit it first. A flash cuts the threads.'), { every: 6, shield: 0.2, heal: 0.2, elite: 0.5, radius: 8, targets: 3, time: 6 }),

  foe('bushling', t('Bushling'), 'forest', 'normal', 80, 14, 4.5, ['lunge', 'spin'], t('Sits in a bush and jumps out. Spins its thorns up close.'), t('Watch for eyes and trembling leaves.'), { reach: 4 }),
  foe('antlerback', t('Antlerback'), 'forest', 'heavy', 210, 17, 2.6, ['charge', 'gore', 'stomp'], t('Charges in a straight line from afar, sweeps its antlers and stomps up close.'), t('Lure it into a wall: stunned for 2.5 s. When it rears up, step aside, between the rocks.'), { wallStun: 2.5 }),
  foe('sporeling', t('Sporeling'), 'forest', 'small', 26, 12, 3.4, ['cloud'], t('Swells up near you and on death, the cloud hurts everyone.'), t('Finish it among its friends and step back.'), { near: 1.6 }),

  foe('drowner', t('Drowner'), 'swamp', 'normal', 100, 12, 2.4, ['grab', 'wave'], t('Grabs you from 5 m, sends a wave up close.'), t('Roll to break free.'), { hold: 1 }),
  foe('tadpole', t('Tadpole'), 'swamp', 'small', 16, 6, 5, ['leap'], t('Attacks in swarms of six.'), t("Lure it onto land: it's half as fast there."), { swarm: 6, land: 0.5 }),
  foe('rotling', t('Rotling'), 'swamp', 'normal', 90, 8, 2.6, ['puddle', 'slap'], t('Throws a poison puddle, slaps rot all around up close.'), t("Don't stand in the puddle. Poison burns."), { near: 5, far: 9 }),

  foe('shard', t('Shard'), 'mines', 'normal', 80, 11, 3.6, ['lunge', 'fan'], t('Throws a fan of shards from afar. On death, splits into two small ones.'), t('Stand between the shards, save strength for the small ones.'), { shards: 2, shardHp: 20 }),
  foe('stonemason', t('Stonemason'), 'mines', 'heavy', 240, 18, 2.2, ['slam', 'throw', 'sweep'], t('Slams its sledge down and a crack runs along the line. Throws boulders from afar, swings in an arc up close.'), t('Leave the circle sideways; dodge the swing by going behind.')),
  foe('flitter', t('Flitter'), 'mines', 'small', 22, 9, 5.5, ['dive'], t('Dives out of the dark, squeaking.'), t('Stay in the light: it panics there.')),

  foe('snowling', t('Snowling'), 'pass', 'normal', 85, 10, 2.8, ['ball', 'wall'], t('Builds a wall and throws lumps of ice.'), t('Go around the wall.'), { near: 5, far: 9 }),
  foe('icepick', t('Icepick'), 'pass', 'normal', 75, 11, 4.8, ['lunge', 'second', 'leap'], t('Two lunges in a row, or a leap from above.'), t('Strike after the second lunge and while it tugs its pick out of the ice.')),
  foe('blizzard', t('Blizzard'), 'pass', 'normal', 70, 4, 3, ['field', 'icicles'], t("Drops icicles where you're headed, drifts in a field of cold up close."), t('Strike when the field fades, or from afar.'), { drift: 0.5 }),

  foe('shade', t('Shade'), 'city', 'normal', 115, 20, 4.6, ['strike', 'blink'], t('Copies your roll and strikes. Vanishes and attacks from behind.'), t('Freezes in window light. Smoke shows where it will appear.'), { delay: 0.3 }),
  foe('mannequin', t('Mannequin'), 'city', 'heavy', 270, 30, 5.2, ['slam', 'spin'], t("Walks while you're not looking, spins with arms outstretched up close."), t('Look at it.'), { view: deg(100) }),
  // dark: radius of its darkness, damage: damage bonus to others inside.
  foe('lampthief', t('Lampthief'), 'city', 'normal', 115, 16, 3.2, ['strike', 'toss', 'snuff'], t('Puts out windows, tosses a dark lantern from afar. In its darkness others hit harder.'), t('Hit it first and light the windows.'), { dark: 5, damage: 0.15 }),
]);

const shoot = (speed: number, range: number, o: Record<string, number> = {}): Partial<AttackDef> => ({ seat: 'ranged', numbers: { speed, range, ...o } });

/** Guardian strike: the base from foeAttacks goes with damage 12 or 22, see guardDamage. */
const own = (id: string, windup: number, o: Partial<AttackDef>): AttackDef => attack(id, 22, windup, { seat: 'free', tail: 0.6, heavy: true, ...o });

export const foeAttacks: AttackDef[] = [
  attack('rustle.bite', 9, 0.4, { tail: 0.3, warn: sector(1.9, 80), numbers: { leap: 1.5 } }),
  attack('rustle.leap', 9, 0.6, { tail: 0.45, warn: circle(1.2), atTarget: true, numbers: { from: 2.6, to: 4.3, rest: 6, dash: 0.3 } }),
  attack('spitter.spit', 10, 0.6, shoot(9, 14, { parry: 1 })),
  attack('spitter.fan', 7, 0.85, shoot(6, 11, { parry: 1, shots: 3, spread: deg(22), from: 3.5, to: 9.5, rest: 7 })),
  attack('spitter.shove', 5, 0.5, { warn: sector(2.2, 110), numbers: { to: 2.3, rest: 5, push: 2, back: 2.5 } }),
  attack('shieldbearer.push', 9, 0.7, { warn: sector(2, 90), numbers: { push: 2 } }),
  attack('shieldbearer.rush', 9, 0.8, { tail: 0.7, warn: line(4, 1.1), numbers: { from: 2.6, to: 4.3, rest: 6, dash: 0.35, push: 2 } }),
  attack('candlesnuff.thread', 0, 0.8, { seat: 'free' }),
  attack('candlesnuff.gust', 2, 0.6, { seat: 'free', warn: sector(3.2, 100), numbers: { near: 2.6, rest: 6, push: 3 } }),
  attack('bushling.lunge', 14, 0.5, { warn: line(4, 1), numbers: { dash: 0.2 } }),
  attack('bushling.spin', 14, 0.6, { tail: 0.35, warn: circle(2), numbers: { to: 1.9, rest: 4 } }),
  attack('antlerback.charge', 17, 1, { tail: 0.7, heavy: true, warn: line(9, 1.6), numbers: { dash: 0.7, from: 4.5 } }),
  attack('antlerback.gore', 16, 0.75, { tail: 0.5, warn: sector(3, 150), numbers: { to: 3, rest: 3, push: 2.5 } }),
  attack('antlerback.stomp', 15, 1.05, { tail: 0.6, warn: circle(2.4), numbers: { to: 5.4, rest: 5, stones: 3, spread: deg(32), skip: 3.2, len: 3.4, width: 0.8, delay: 0.18 } }),
  attack('sporeling.cloud', 12, 0.9, { warn: circle(2.5), numbers: { everyone: 1 } }),
  attack('drowner.grab', 12, 0.6, { warn: line(5, 0.9), numbers: { hold: 1 } }),
  attack('drowner.wave', 9, 0.7, { tail: 0.5, warn: sector(3.2, 120), numbers: { to: 3, rest: 5, push: 1.5 } }),
  attack('tadpole.leap', 6, 0.35, { tail: 0.3, warn: sector(1.6, 80), numbers: { leap: 1.5 } }),
  attack('rotling.puddle', 8, 0.7, { seat: 'ranged', warn: circle(2), atTarget: true, element: 'poison', numbers: { time: 6, puddle: 4, flight: 0.5 } }),
  attack('rotling.slap', 6, 0.65, { warn: circle(2.4), element: 'poison', numbers: { to: 2.4, rest: 5, push: 1 } }),
  attack('shard.lunge', 11, 0.5, { warn: line(2.5, 1), numbers: { dash: 0.15 } }),
  attack('shard.fan', 13, 0.6, { tail: 0.3, ...shoot(10, 7, { parry: 1, shots: 3, spread: deg(20), width: 0.5, from: 3.4, to: 6.5, rest: 7 }) }),
  attack('stonemason.slam', 18, 1.05, { tail: 0.7, heavy: true, warn: circle(3.3), numbers: { crack: 7, crackWidth: 1 } }),
  attack('stonemason.throw', 18, 1.5, { tail: 0.6, seat: 'ranged', warn: circle(1.8), atTarget: true, numbers: { from: 5.5, to: 10, rest: 5 } }),
  attack('stonemason.sweep', 20, 0.8, { tail: 0.8, warn: sector(3.1, 200), numbers: { to: 3, rest: 5, push: 2 } }),
  attack('flitter.dive', 9, 0.5, { tail: 0.3, warn: line(5, 0.8), numbers: { dash: 0.3 } }),
  attack('snowling.ball', 10, 0.6, { ...shoot(10, 13, { stacks: 1, parry: 1 }), element: 'cold' }),
  attack('snowling.wall', 0, 0.6, { seat: 'free', numbers: { length: 3, time: 8, every: 10 } }),
  attack('icepick.lunge', 11, 0.55, { tail: 0, warn: line(5, 1), numbers: { dash: 0.2 } }),
  attack('icepick.second', 11, 0.5, { warn: line(5, 1), numbers: { dash: 0.2, follow: 1 } }),
  attack('icepick.leap', 26, 0.8, { tail: 0.9, warn: circle(1.8), atTarget: true, numbers: { from: 3.6, to: 6.5, rest: 9, dash: 0.36 } }),
  attack('blizzard.field', 4, 0.7, { seat: 'free', element: 'cold', warn: circle(4), numbers: { every: 1, stacks: 1, time: 3.5, rest: 2.5 } }),
  // follow: the frame does not pick it, Blizzard calls it itself. gap: time to the next, lead: how many seconds ahead it aims, pause: will not uncover the field sooner, a window for a hit.
  attack('blizzard.icicles', 4, 0.75, { tail: 0.95, seat: 'ranged', element: 'cold', numbers: { r: 1.1, count: 3, gap: 0.45, lead: 0.45, from: 6.5, to: 10, rest: 10, pause: 5.5, follow: 1 } }),
  attack('shade.strike', 20, 0.45, { warn: sector(2, 100) }),
  // Appears back meters behind the hero or to the side, slide seconds glides there as a puddle.
  attack('shade.blink', 26, 0.85, { tail: 0.4, warn: line(4.2, 1.1), numbers: { from: 2.6, to: 6.5, rest: 8, back: 2.2, slide: 0.3 } }),
  attack('mannequin.slam', 30, 0.7, { tail: 0.6, heavy: true, warn: sector(2.4, 110) }),
  attack('mannequin.spin', 26, 0.85, { tail: 0.7, heavy: true, warn: circle(2.6), numbers: { to: 2.2, rest: 6, push: 2.5 } }),
  attack('lampthief.strike', 16, 0.5, { warn: sector(1.8, 90) }),
  attack('lampthief.toss', 18, 1, { tail: 0.3, seat: 'ranged', warn: circle(1.9), atTarget: true, numbers: { from: 4.5, to: 9, rest: 7 } }),
  attack('lampthief.snuff', 0, 1.5, { seat: 'free', numbers: { reach: 2 } }),
];

/** Common simple guardian melee hit. */
export const guardAttacks: AttackDef[] = [
  attack('guard.swing', 12, 0.6, { seat: 'free', warn: sector(3, 100) }),
  own('bruin.roar', 1, { damage: 0, heavy: false, numbers: { summon: 3 } }),
  own('mother.ring', 1, { heavy: false, numbers: { spores: 6, radius: 2, distance: 5 } }),
  own('lurker.hands', 0.9, { numbers: { hands: 4, len: 7, width: 1.4 } }),
  own('bellringer.bell', 1.5, { damage: 10, heavy: false, numbers: { waves: 3, gap: 1.7, speed: 6, radius: 10 } }),
  own('overseer.whistle', 1.2, { numbers: { width: 2, speed: 14 } }),
  own('choir.beat', 0.9, { warn: circle(2.5), numbers: { gap: 0.5, hits: 3 } }),
  own('conductor.run', 0.8, { warn: line(20, 2), numbers: { runs: 3, dash: 0.5 } }),
  own('avalancher.ball', 1.1, { warn: line(20, 3), numbers: { speed: 9 } }),
  own('sweeper.sweep', 0.9, { warn: sector(6, 160), numbers: { dark: 4 } }),
  own('twins.pincer', 0.9, { warn: circle(3), atTarget: true }),
];

const guard = (id: string, name: string, base: string, level: string, r: number, attacks: string[], about: string, numbers: Record<string, number> = {}): GuardDef =>
  ({ id, name, base, level, hp: 1400, r, attacks, about, numbers });

/** Ordinary attack 12, heavy 22. bodies: how many bodies share health. */
export const guards = byId<GuardDef>([
  guard('bruin', t('Old Bruin'), 'antlerback', '1-1', 1.1, ['antlerback.charge', 'guard.swing', 'bruin.roar'], t('His roar calls three Rustles.'), { wallStun: 2.5 }),
  guard('mother', t('Spore Mother'), 'sporeling', '1-2', 1.05, ['sporeling.cloud', 'guard.swing', 'mother.ring'], t('Releases clouds and a ring of spores with gaps.'), { scale: 3 }),
  guard('lurker', t('Pool Lurker'), 'drowner', '2-1', 1, ['drowner.grab', 'guard.swing', 'lurker.hands'], t('Four hands in a circle.')),
  guard('bellringer', t('Bellringer'), 'shieldbearer', '2-2', 1, ['shieldbearer.push', 'guard.swing', 'bellringer.bell'], t('The bell strikes in three rings.'), { guard: 0.8, arc: deg(120) }),
  guard('overseer', t('Overseer'), 'stonemason', '3-1', 1.1, ['stonemason.slam', 'guard.swing', 'overseer.whistle'], t('Whistles for a minecart.')),
  guard('choir', t('The Choir'), 'shard', '3-2', 0.7, ['shard.lunge', 'guard.swing', 'choir.beat'], t('Three strike in turn, on the beat. Shared health.'), { bodies: 3 }),
  guard('conductor', t('Conductor'), 'icepick', '4-1', 0.9, ['icepick.lunge', 'icepick.second', 'conductor.run'], t('Runs across the arena three times.')),
  guard('avalancher', t('Old Avalancher'), 'snowling', '4-2', 1, ['snowling.ball', 'snowling.wall', 'avalancher.ball'], t('Rolls a snowball across the whole arena.')),
  guard('sweeper', t('Street Sweeper'), 'lampthief', '5-1', 1, ['lampthief.strike', 'lampthief.snuff', 'sweeper.sweep'], t('Sweeps darkness in a wide arc.')),
  guard('twins', t('The Twins'), 'mannequin', '5-2', 0.8, ['mannequin.slam', 'guard.swing', 'twins.pincer'], t('One stands while you look, the other walks. Shared health.'), { bodies: 2, view: deg(100) }),
]);

/** Attack damage in a guardian's hands: an own attack hits as written, one taken from a foe: heavy 22, light 12, no damage 0. */
export const guardDamage = (a: { damage: number; heavy: boolean; id: string }, guardId: string): number =>
  (a.damage === 0 || a.id.startsWith(`${guardId}.`) ? a.damage : a.heavy ? 22 : 12);
