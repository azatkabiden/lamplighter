// Arrow in flight: nose along +Z, middle at zero.
import { at, define } from '../kit/index.ts';
import { arrow, BOW } from './parts.ts';

export default define({ kind: 'prop', size: [0.09, 0.08, 0.81], tris: 600, parts: () => [arrow(BOW.long, undefined, (n) => at(n, [0, 0, -BOW.long / 2]))] });
