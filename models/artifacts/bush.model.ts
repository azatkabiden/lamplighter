// Куст-стена из Семечка: ярче лесной живой изгороди, чтобы читался своим.
import { hedge } from '../forest/trees.ts';
const h = hedge(7, '#62ad3f');
export default { ...h, size: [3.04, 1.85, 1.7] } as typeof h;
