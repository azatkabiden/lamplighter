import { suit } from './kit.ts';
import { miner } from './sets.ts';

export default suit({ size: [1.34, 1.33, 0.9], parts: () => miner(false) });
