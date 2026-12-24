import { suit } from './kit.ts';
import { lamplighter } from './sets.ts';

export default suit({ size: [1.34, 1.28, 1.12], parts: () => lamplighter(true) });
