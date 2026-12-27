import { t } from '../core/text.ts';
import type { Legend } from './types.ts';
import { byId } from './units.ts';

type Row = [id: string, name: string, family: string, from: Legend['difficulty'], about: string, numbers: Record<string, number>, joke?: string];
const rows = (slot: Legend['slot'], list: Row[]): Legend[] =>
  list.map(([id, name, family, difficulty, about, numbers, joke = '']) => ({ id, name, slot, family, difficulty, about, joke, numbers }));

/** share damage fractions are of hit damage unless stated otherwise. radius, reach in meters, time, window, cooldown in seconds. */
export const legends = byId<Legend>([
  ...rows('melee', [
    // damage: fire damage per second for Power 0, like tar.
    ['forge', t('Furnace'), 'hammer', 'dusk', t('The third hit leaves burning ground for 4 s.'), { radius: 2.5, time: 4, damage: 8 }, t('Do not pocket. Tested.')],
    ['deep-breath', t('Heavy Sigh'), 'hammer', 'night', t('Hold the windup: wider circle, up to +40% damage.'), { hold: 1.5, radius: 5, damage: 0.4 }, t('Breathe in. More. Now hit.')],
    ['dawn', t('Daybreaker'), 'sword', 'dusk', t('The third hit sends a 7 m wave of light at those it missed.'), { reach: 7, width: 2, speed: 14, share: 0.5 }, t('Roosters are jealous.')],
    ['debt', t('The Debt'), 'sword', 'dark', t('Roll through an attack: one hit in the next 2 s deals double.'), { mul: 2, window: 2 }, t('Repay with interest.')],
    ['whisper', t('Whisper and Shout'), 'daggers', 'dusk', t('Every 6th hit strikes everyone recently wounded again.'), { every: 6, share: 0.6, window: 3, radius: 6 }, t('One whispers, the other yells.')],
    // damage: poison is computed as from a hit with that base.
    ['wasp', t('Wasp Sting'), 'daggers', 'night', t('Rolling through an enemy applies 2 poison.'), { stacks: 2, damage: 10 }, t("The wasp objects. The sting's in favor.")],
    ['needle', t('Beacon Needle'), 'spear', 'dusk', t('The last hit throws the spear 9 m, and it comes back on its own.'), { reach: 9, speed: 18 }, t('Thread not included.')],
    ['hitch', t('Hitching Post'), 'spear', 'dark', t('The third hit pins an enemy down, neighbors take part of its damage.'), { pin: 1.5, share: 0.3, radius: 3 }, t("The horses didn't complain. The horses left.")],
    ['harvest', t('Harvest'), 'scythe', 'dusk', t('The third hit pulls in enemies within 5 m.'), { radius: 5, stop: 1.5, time: 0.3 }, t('The crop walks right into your hands.')],
    ['moon-sickle', t('Moon Sickle'), 'scythe', 'night', t('Each kill in a swing speeds up the next by 8%, up to 40%.'), { speed: 0.08, max: 0.4 }, t("The moon doesn't come with brakes.")],
    ['woodcutter', t('Woodcutter'), 'axe', 'dusk', t('Consecutive hits on one target +6%, up to 18%.'), { damage: 0.06, max: 0.18 }, t('Dedicated to stubborn trees.')],
    ['two-smokes', t('Two Smokes'), 'axe', 'dark', t('The third hit echoes after 0.4 s.'), { delay: 0.4, share: 0.3 }, t('The second smoke is always late.')],
    ['easter-smoke', t('Easter Smoke'), 'censer', 'dusk', t('Smoke lingers for 3 s, enemies in it hit 15% weaker.'), { time: 3, radius: 2.5, weaken: 0.15 }, t('Smells festive, softens enemies.')],
    ['constellation', t('Constellation'), 'censer', 'night', t('After a combo the censer circles you for 3 s.'), { time: 3, every: 0.5, share: 0.23, radius: 3.2 }, t('Horoscope: pain for everyone nearby.')],
    ['ember-fists', t('Ember Fists'), 'gloves', 'dusk', t('A full combo lights your fists: hits burn for 5 s.'), { time: 5 }, t('Remember to put out before dinner.')],
    ['thunderclap', t('Thunderclap'), 'gloves', 'dark', t('The last hit is a clap that stuns within 3 m, once every 7 s.'), { radius: 3, stun: 1, cooldown: 7 }, t('Applause that brings the house down.')],
  ]),
  ...rows('ranged', [
    ['fan', t('The Fan'), 'bow', 'dusk', t('Aim within 8 m: 5 arrows. Farther: one precise shot, +25%.'), { arrows: 5, share: 0.45, from: 8, damage: 0.25, spread: 0.7 }, t('Refreshes anyone who comes near.')],
    ['thread', t('The Thread'), 'bow', 'night', t('Arrows link two enemies for 5 s: 30% of damage to one hits the other, too.'), { share: 0.3, time: 5, radius: 8 }, t('Friends forever. Not by choice.')],
    ['clockmaker', t('Clockmaker'), 'crossbow', 'dusk', t('Every third burst in a row is free.'), { every: 3, window: 2 }, t("The third one's on the house.")],
    ['nail-puller', t('Nail Puller'), 'crossbow', 'dark', t('Bolts stick, a melee hit blows them up.'), { share: 0.55, max: 6, time: 10 }, t('Hammered in, pulled right out. Loudly.')],
    ['pumpkin', t('Pumpkineer'), 'sling', 'dusk', t('The bomb splits into 4 small ones.'), { count: 4, share: 0.3, radius: 1.5, distance: 2 }, t('One pumpkin, five holidays.')],
    ['firefly', t('Firefly'), 'sling', 'night', t('The bomb first glows for 2 s and draws in small enemies.'), { time: 2, radius: 5, light: 4 }, t('Little ones fly to the light. Bad idea.')],
    ['wick', t('The Wick'), 'wand', 'dusk', t('The beam sets the ground beneath it on fire for 2 s.'), { time: 2, width: 1, damage: 8 }, t('Do not leave unattended.')],
    // damage: share of beam damage per second.
    ['north-wire', t('North Wire'), 'wand', 'dark', t('1.5 s on one target: lightning hits 5 enemies.'), { hold: 1.5, targets: 5, damage: 1, radius: 7 }, t('Do not touch with wet paws.')],
    ['moon-pair', t('Moon and Crescent'), 'disc', 'dusk', t('The disc circles your aim for 1 s before returning.'), { time: 1, every: 0.5, share: 0.5, radius: 1.5 }, t('They part for a second. They miss each other.')],
    ['galka-boomerang', t("Galka's Boomerang"), 'disc', 'night', t('A caught disc throws at +10% next time, up to 30%.'), { damage: 0.1, max: 0.3 }, t('It came back. Galka is astonished.')],
  ]),
  ...rows('armor', [
    ['first-fire', t('First Fire'), 'cloak', 'dusk', t('For 5 s after a flash, hits apply Light and heal 0.5%.'), { time: 5, heal: 0.005 }, t('Warms, shines and never asks for firewood.')],
    ['ignat-cloak', t("Ignat's Cloak"), 'cloak', 'dark', t('You can bank your flash: two charges.'), { charges: 1 }, t('Smells of silence and just a bit of cat.')],
    ['draft', t('Draft'), 'jacket', 'dusk', t('A roll leaves a double, enemies hit it for 1 s.'), { time: 1, radius: 7 }, t('The double agrees to everything. Mistake.')],
    ['blank-letter', t('Letter Without an Address'), 'jacket', 'night', t('3 s without damage: +10% speed and damage, a hit ends it.'), { wait: 3, move: 0.1, damage: 0.1 }, t('No address, but a running start.')],
    ['stone-word', t('Word of Stone'), 'shell', 'dusk', t('Stand for 1 s: −20% damage taken until you move.'), { wait: 1, taken: 0.2 }, t('Told to “stay”, and you stay.')],
    ['beacon-door', t('Beacon Door'), 'shell', 'dark', t('Once every 30 s a lethal hit leaves you 1 health and 2 s of invulnerability.'), { cooldown: 30, safe: 2 }, t('Closes on the first try.')],
    ['evening-bell', t('Evening Bell'), 'chain', 'dusk', t('The knockback also slows, once every 5 s.'), { cooldown: 5, slow: 0.3, time: 3 }, t('Calls you to supper and bonks you on the head.')],
    ['third-blow', t('Third Blow'), 'chain', 'night', t('Every third hit you take returns 200% to the enemy.'), { every: 3, share: 2 }, t('Twice politely, then in earnest.')],
    ['wolf-shadow', t('Wolf Shadow'), 'hunter', 'dusk', t('First shot after a roll +40%.'), { damage: 0.4 }, t('A tumble, and the hunt is on.')],
    ['good-hunt', t('Good Hunt'), 'hunter', 'dark', t('A kill with a shot returns 2 ammo.'), { ammo: 2 }, t('Good people get their arrows back.')],
    ['mint-wind', t('Mint Wind'), 'herbalist', 'dusk', t('Potions heal and clear statuses in a wave that slows enemies.'), { radius: 5, slow: 0.3, time: 3 }, t('Fresh breath for the whole neighborhood.')],
    ['tea-for-two', t('Tea for Two'), 'herbalist', 'night', t('Potions work at full health: a 30% shield for 8 s.'), { shield: 0.3, time: 8 }, t('The second cup is always for someone.')],
    ['last-lamp', t('Last Lamp'), 'miner', 'dusk', t('Below 30% health you glow: enemies in the light hit 20% weaker.'), { below: 0.3, radius: 4, weaken: 0.2 }, t('The worse it gets, the cozier.')],
    ['bedrock', t('Bedrock'), 'miner', 'dark', t('Each elite in a run gives +4% health, up to 20%.'), { health: 0.04, max: 0.2 }, t('Builds up slowly, the way rocks do.')],
    ['short-circuit', t('Short Circuit'), 'mantle', 'dusk', t('Using an artifact sends a spark through 4 enemies.'), { targets: 4, damage: 25, radius: 7 }, t("It sparks. That's not a fault.")],
    ['fox-stars', t('Fox Stars'), 'mantle', 'night', t('The third artifact within 10 s recharges at once, once every 20 s.'), { count: 3, window: 10, cooldown: 20 }, t('The tail counts as three stars.')],
  ]),
]);
