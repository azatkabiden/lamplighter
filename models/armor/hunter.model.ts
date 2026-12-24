import { suit } from './kit.ts';
import { hunter } from './sets.ts';

export default suit({ parts: () => hunter(false) });
