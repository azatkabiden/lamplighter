import { suit } from './kit.ts';
import { sparks } from './sets.ts';

export default suit({ size: [1.34, 1.29, 1.08], parts: () => sparks(false) });
