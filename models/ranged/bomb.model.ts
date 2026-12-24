// Бомба пращи в полёте: чугун, латунный поясок, горящий фитиль.
import { define } from '../kit/index.ts';
import { bomb } from './parts.ts';

export default define({ kind: 'prop', size: [0.24, 0.34, 0.25], tris: 800, parts: () => [bomb(0.115)] });
