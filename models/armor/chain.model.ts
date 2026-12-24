import { suit } from './kit.ts';
import { ringer } from './sets.ts';

export default suit({ parts: () => ringer(false) });
