// Светлячок в полёте и на земле: лежит на брюшке, крылья раскрыты, голова вперёд по +Z.
import { at, define } from '../../kit/index.ts';
import { bug } from './bug.ts';

export default define({ kind: 'prop', size: [0.42, 0.18, 0.34], slack: 0.3, tris: 2000, parts: () => bug(0.75).map((p) => ({ ...p, n: at(p.n!, [0, 0, 0], [-Math.PI / 2, 0, 0]) })) });
