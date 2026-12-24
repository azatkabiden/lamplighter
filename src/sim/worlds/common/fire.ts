import type { Hit } from '../../../core/types.ts';

/** Вспышка, огонь и горящий удар: от них занимаются жаровни и окна. */
export const kindles = ({ blow: b }: Hit): boolean => b.kind === 'flash' || b.element === 'fire' || b.statuses.some((it) => it.id === 'fire');
