import type { Hit } from '../../../core/types.ts';

/** Flash, fire and burning hit: braziers and windows catch from them. */
export const kindles = ({ blow: b }: Hit): boolean => b.kind === 'flash' || b.element === 'fire' || b.statuses.some((it) => it.id === 'fire');
