import { suit } from './kit.ts';
import { herbalist } from './sets.ts';

export default suit({ size: [1.34, 1.2, 0.99], parts: () => herbalist(false) });
