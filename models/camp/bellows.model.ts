// Forge bellows: they breathe. Base at zero, nozzle toward −X.
import { at, box, cone, define, node, smax, type Part } from '../kit/index.ts';
import { batten, board, WOOD } from '../common/lib.ts';
import { X } from './kit.ts';
export default define({ kind: 'prop', size: [1.3, 0.62, 0.6], slack: 0.3, tris: 900, options: { ground: 0 }, parts: (): Part[] => [
  { name: 'leather', n: node((x, y, z) => { const t = (x + 0.4) / 0.85, w = 0.09 + 0.17 * Math.max(0, Math.min(1, t)), rib = 0.02 * Math.sin(y * 62); return smax(smax(Math.abs(z) - w - rib, Math.abs(y - 0.3) - 0.2, 0.02), Math.abs(x) - 0.42, 0.02); }, [0, 0.3, 0], 0.62), mat: 'leather', col: '#8b4a2c', h: 0.026, tris: 420, wear: 0.02 },
  board(0.45, 0.03, 0.27, X([0.02, 0.07, 0]), { name: 'board', col: WOOD.light }), board(0.45, 0.03, 0.27, X([0.02, 0.53, 0]), { name: 'board', col: WOOD.light }), batten([0.4, 0.55, 0], [0.8, 0.62, 0], 0.024, 0.024, { col: WOOD.mid }),
  { name: 'spout', n: at(cone([-0.4, 0.3, 0], [-0.66, 0.3, 0], 0.07, 0.03), [0, 0, 0]), mat: 'metal', col: '#4a4650', h: 0.018, tris: 70 }, { name: 'bottom', n: at(box(0.3, 0.04, 0.2, 0.01), [0, 0.02, 0]), mat: 'wood', col: WOOD.old, h: 0.03, tris: 40 },
] });
