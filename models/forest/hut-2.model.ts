// Old pinewood hut: rusty shingles, dark green door.
import { twin } from '../common/twin.ts';
import { hut } from './houses.ts';
export default twin(hut, { shingles: ['#a0583a', '#8c4a34', '#b06a44', '#7c4434'], awning: ['#8c4a34', '#a0583a'], door: ['#4a6a48', '#54764f'] });
