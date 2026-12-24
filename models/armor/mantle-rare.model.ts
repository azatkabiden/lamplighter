import { suit } from './kit.ts';
import { sparks } from './sets.ts';

export default suit({ size: [1.34, 1.3, 1.08], parts: () => sparks(true) });
