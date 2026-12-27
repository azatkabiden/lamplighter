// Constellation: a dark blue star with twelve rays. Fires burn at the tips, golden threads between them.
import { flail } from './deck.ts';
import { stars } from './stars.ts';

export default flail([0.37, 1.31, 0.37], { wood: '#2f3556', leather: '#3f4c8a' }, { mat: 'metal', col: '#aab4cf', wear: 0.014 }, (on) => stars([0, 0.15, 0], on));
