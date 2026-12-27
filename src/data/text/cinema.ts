// Words of intro and credits. A picture caption is shown for its whole time.
import { t } from '../../core/text.ts';
import { bosses } from '../bosses.ts';
import { worlds } from '../levels.ts';

const names = (list: Readonly<Record<string, { name: string }>>): string[] => Object.values(list).map((x) => x.name);

/** Captions of the four intro pictures, in order. */
export const intro: readonly string[] = [
  t('The beacons used to hold the warmth. One lamplighter lit them all.'),
  t('People stopped coming out to the light. He went anyway. Alone.'),
  t('Then the last beacon went out.'),
  t('But the lantern is still warm.'),
];

/** Credits block: heading and lines under it. */
export interface Credit { head: string; lines: readonly string[] }
export const credits: { title: string; list: readonly Credit[]; end: string } = {
  title: t('Lamplighter'),
  list: [
    { head: t('Around the fire'), lines: [t('Zahar, blacksmith'), t('Galka, trader'), t('Mint, herbalist'), t('Spark, gem cutter'), t('Tikhon, guide')] },
    { head: t('Keeping warm'), lines: [t('Cinder'), t('Foam'), t('Snowdrift'), t('Candle')] },
    { head: t('The beacons burn again'), lines: names(worlds) },
    { head: t('No longer snuffing'), lines: names(bosses) },
    { head: t('The empty seat was saved for'), lines: [t('Ignat, the keeper')] },
    { head: t('The fire was lit by'), lines: [t('the one who picked up the lantern')] },
  ],
  end: t('Light holds when people gather by the fire.'),
};
/** Ignat's words by the fire: while approaching and once seated. */
export const seat: readonly [ask: string, thanks: string] = [t('Is this seat taken?'), t('…Thank you.')];
/** Skip hint. */
export const skip = t('Hold any key to skip');
