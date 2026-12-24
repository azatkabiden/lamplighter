import { suit } from './kit.ts';
import { messenger } from './sets.ts';

export default suit({ parts: () => messenger(false) });
