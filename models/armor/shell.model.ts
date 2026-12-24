import { suit } from './kit.ts';
import { keeper } from './sets.ts';

export default suit({ size: [1.34, 1.2, 0.81], parts: () => keeper(false) });
