// Прямой кусок стены леса: пять рядов с перевязкой, правый верх обвалился, у подножия осыпь.
import { at, define, fell, M, masonry, rng, stone, type Part } from '../kit/index.ts';

const ROWS = [0.4, 0.36, 0.34, 0.33, 0.31], TO = [1.9, 1.9, 1.55, 1.05, 0.55];
function parts(): Part[][] {
  const R = rng(5), rubble: Part[] = [];
  for (const [x, z, w, turn] of [[1.55, 0.62, 0.2, 0.5], [2.02, 0.5, 0.16, 1.3], [1.05, 0.52, 0.13, 2.1]]) rubble.push(stone(w, w * 0.6, w * 0.8, M.euler([x, w * 0.5, z], [0.06, turn, -0.05]), R));
  for (let i = 0; i < 7; i++) { const r = R.r(0.04, 0.08); rubble.push({ name: 'щебень', n: at(fell(r, r * 0.75, r * 0.9, 10, 0.012, i + 1), [R.r(0.6, 2.1), r * 0.4, R.r(0.42, 0.8)]), mat: 'stone', col: '#97929c', h: 0.0145, tris: 60 }); }
  return [masonry({ x0: -1.9, x1: 1.9, y0: -0.12, rows: ROWS, depth: 0.5, seed: 11, to: (r) => TO[r] }), rubble];
}
export default define({ kind: 'prop', size: [4.05, 1.86, 1.2], slack: 0.2, options: { ground: 0, ao: 1.2 }, parts });
