// Старый дуб в Бездне: обугленный ствол, пепельная крона, под ней фонари-души.
import base from '../forest/oak.model.ts';
import { fallen, lanterns } from './fallen.ts';
export default fallen(base, 0.1, lanterns([[2.35, 3.3, 1.2], [-2.3, 3.2, 0.9], [0.5, 3, 2.7], [-0.9, 3.15, 2.3], [2.2, 3.1, -1], [-2.4, 3.3, -0.9]], 0.8));
