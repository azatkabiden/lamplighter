// Mushroom Hollow hut: mirrored, gray-violet shingles, teal door.
import { twin } from '../common/twin.ts';
import { hut } from './houses.ts';
export default twin(hut, { shingles: ['#6a6490', '#7a7098', '#585a84', '#847aa0'], awning: ['#7a7098', '#6a6490'], door: ['#3f7f80', '#4a8c8a'], pincer: ['#a07a5c', '#8c6a52'] }, true);
