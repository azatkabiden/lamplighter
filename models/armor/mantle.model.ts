import { suit } from './kit.ts';
import { sparks } from './sets.ts';

export default suit({ size: [1.34, 1.29, 0.97], parts: () => sparks(false) });
