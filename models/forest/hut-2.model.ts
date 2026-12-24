// Хижина старого бора: рыжий гонт, тёмная зелёная дверь.
import { twin } from '../common/twin.ts';
import { hut } from './houses.ts';
export default twin(hut, { гонт: ['#a0583a', '#8c4a34', '#b06a44', '#7c4434'], навес: ['#8c4a34', '#a0583a'], дверь: ['#4a6a48', '#54764f'] });
