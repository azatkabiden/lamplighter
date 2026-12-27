import { t } from '../../core/text.ts';
import type { ScreenId } from './common.ts';

/** Resident line under the name. T86 writes the full list of lines, assembly can give its own. */
export const TALK: Partial<Record<ScreenId, string>> = {
  forge: t('Zahar: “Fix the hammer, and the hands will remember.”'),
  shop: t('Galka: “This sword has seen three heroes. Well, ‘seen’.”'),
  herbs: t("Mint: “Drink. Bitter? Then it's the right one.”"),
  gems: t('Spark: “Seven facets. An eighth would be excessive.”'),
};
