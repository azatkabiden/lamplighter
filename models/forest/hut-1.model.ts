// Хижина грибной низины: зеркальная, сизо-лиловый гонт, бирюзовая дверь.
import { twin } from '../common/twin.ts';
import { hut } from './houses.ts';
export default twin(hut, { гонт: ['#6a6490', '#7a7098', '#585a84', '#847aa0'], навес: ['#7a7098', '#6a6490'], дверь: ['#3f7f80', '#4a8c8a'], щипец: ['#a07a5c', '#8c6a52'] }, true);
