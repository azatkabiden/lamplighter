import { t } from '../../core/text.ts';
import type { Difficulty, Profile, World5 } from '../../core/types.ts';
import { data } from '../../data/index.ts';
import { dayOf, num } from '../kit/index.ts';
import { forms } from '../../core/text.ts';
import type { Forms } from '../kit/index.ts';

export const GIFT: Forms = forms('gift', 'gifts');

/** Name of the level the hero reached, else only the world: the book doesn't reveal the road ahead. */
export function whereLevel(p: Profile, id: string): string {
  const level = data.levels[id];
  return !level ? t('Who knows where') : level.number <= p.beacons.dusk ? level.name : data.worlds[level.world].name;
}
export const whereWorld = (w: World5 | 'all'): string => (w === 'all' ? t('On every road') : data.worlds[w].name);

export const WEIGHT_WORD = { small: t('Small'), normal: t('Normal'), heavy: t('Heavy') } as const;
export const DROPS_FROM: Record<Difficulty, string> = { dusk: t('Found from Dusk on'), night: t('Found from Night on'), dark: t('Found only on Darkness') };
export const GROUP_WORD: Record<string, string> = { path: t('Journey'), fight: t('Combat'), items: t('Items'), explore: t('Exploration'), abyss: t('The Abyss and trials') };
export const TRIAL_WORD = [t('Easy'), t('Medium'), t('Hard')] as const;

/** Residents in the order they come to the fire. level: where they await help. */
export const PEOPLE: { id: string; name: string; trade: string; about: string; love: string; level: string }[] = [
  { id: 'zahar', name: t('Zahar'), trade: t('Blacksmith'), about: t('Huge, and whispers: afraid to wake the cat. Upgrades items, salvages spares and does transfers.'), love: t('Metal and Cinder the cat'), level: '1-1' },
  { id: 'galka', name: t('Galka'), trade: t('Magpie trader'), about: t('Tall as a bucket. Everything she sells is “almost new”. Fresh stock after every finished run.'), love: t('Discounts and shiny things'), level: '1-2' },
  { id: 'mint', name: t('Mint'), trade: t('Herbalist'), about: t('Quick, forgets to finish her sentences. Brews four potions, you can carry one.'), love: t('Tea and toads'), level: '2-1' },
  { id: 'spark', name: t('Spark'), trade: t('Gem cutter'), about: t('Precise, counts out loud. Recuts the charms on your items.'), love: t('Numbers and music'), level: '3-1' },
  { id: 'tikhon', name: t('Tikhon'), trade: t('Guide'), about: t('Remembers how avalanches used to be. Finds three trials every day.'), love: t('Mountains and tea from a thermos'), level: '4-1' },
  { id: 'ignat', name: t('Ignat'), trade: t('Keeper of the Abyss'), about: t("Dry and gentle. Minds the fire by the descent while you're below."), love: t('Quiet and an empty seat by the fire'), level: '5-3' },
];

/** in 3 h 20 min, in 5 min, in less than a minute (in Russian). */
export function soon(seconds: number): string {
  const m = Math.ceil(seconds / 60), h = Math.floor(m / 60);
  return seconds < 60 ? t('in less than a minute') : h ? t`in ${num(h)}\u00a0h${m % 60 ? t` ${m % 60}\u00a0min` : ''}` : t`in ${m}\u00a0min`;
}
/** 2027-03-08 → March 8 (in Russian). */
export function dayName(date: string): string {
  const [, m, d] = date.split('-').map(Number);
  return dayOf(m, d);
}
