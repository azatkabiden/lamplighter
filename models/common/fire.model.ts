// Campfire flame as a separate model: the view makes it dance.
import { define } from '../kit/index.ts';
import { flames } from './lib.ts';

export default define({ kind: 'prop', size: [0.5, 0.75, 0.5], slack: 0.16, tris: 500, parts: () => flames([0, 0, 0], 0.26, 0.72, 5) });
