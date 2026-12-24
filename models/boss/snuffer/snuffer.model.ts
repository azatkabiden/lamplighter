import { person } from '../../people/human.ts';
import { b, parts } from './body.ts';

export default person(b, { size: [1.7, 2.5, 1.2], slack: 1.2, tris: 21000, reach: 2.4, points: { tip: [0.6, 1.9, 0.3] }, parts: parts });
