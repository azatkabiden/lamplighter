// The Constellation star without a chain: circles the hero after a combo.
import { define } from '../../kit/index.ts';
import { stars } from './stars.ts';

export default define({ kind: 'prop', size: [0.37, 0.37, 0.37], slack: 0.3, tris: 3000, parts: () => stars([0, 0, 0], (n) => n) });
