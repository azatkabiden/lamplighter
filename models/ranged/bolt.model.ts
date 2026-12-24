// Болт в полёте: короткий, толстый, с рыжим оперением.
import { at, define } from '../kit/index.ts';
import { arrow } from './parts.ts';

export default define({ kind: 'prop', size: [0.11, 0.1, 0.57], tris: 600, parts: () => [arrow(0.42, undefined, (n) => at(n, [0, 0, -0.27], [0, 0, 0], 1.3))] });
