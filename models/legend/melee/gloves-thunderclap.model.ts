// Thunderclap: cymbal gloves. A copper disc with lightning on the fist, blue arresters above and below it.
import { at, box, node, prism, sub, TAU, torus, U } from '../../kit/index.ts';
import { shell } from '../../melee/fist.ts';
import { weapon } from '../../melee/parts.ts';
import { gold, lit, mass, shape } from './deck.ts';

const X = 0.1, SPARK = '#8fd0ff', base = shell(false).parts(0).flat().filter((p) => p.name !== 'knuckles');
const bolt = shape([[-0.012, 0.084], [0.042, 0.084], [0.02, 0.02], [0.05, 0.02], [-0.024, -0.09], [-0.006, -0.02], [-0.048, -0.02]]);
export default weapon([0.26, 0.28, 0.27], 0.02, () => [
  base.map((p) => (p.name === 'border' ? { ...p, ...gold, h: 0.0105 } : { ...p, col: '#4a5478' })),
  { name: 'plate', n: sub(0.004, node((x, y, z) => { const r = Math.hypot(y, z), dome = X + 0.03 - r * r * 1.5; return Math.max(Math.abs(x - dome) - 0.012, r - 0.12) * 0.86; }, [X, 0, 0], 0.2), at(prism(0.2, 0.001, 0.001, 6, 0), [0, 0, 0])), mat: 'metal', col: '#d99a3e', h: 0.007, tris: 900, wear: 0.016 },
  { name: 'rim', n: at(torus(0.118, 0.012, 0.012, 0.005), [X - 0.017, 0, 0], [0, 0, TAU / 4]), ...gold, h: 0.0095, tris: 460 },
  mass('hub', at(prism(0.05, 0.075, 0.09, 10, 0.012), [X - 0.045, 0, 0], [0, 0, -TAU / 4]), '#4a5478', 160),
  { ...lit(node((x, y, z) => { const r2 = y * y + z * z; return Math.max(Math.abs(x - (X + 0.034 - r2 * 1.5)) - 0.012, bolt(z, y)) * 0.86; }, [X, 0, 0], 0.16), SPARK, 300, 0.43), asym: true },
  ...[1, -1].map((s) => mass('sparkGap', U(0.006, at(box(0.03, 0.03, 0.02, 0.008), [0.0, s * 0.112, 0]), at(prism(0.026, 0.022, 0.012, 8, 0.006), [0.0, s > 0 ? 0.112 : -0.138, 0])), '#c98a3a', 140, { mat: 'metal' })),
  lit(U(0, ...[1, -1].map((s) => at(torus(0.026, 0.01), [0, s * 0.128, 0]))), SPARK, 260, 0.43),
], { hit: [0.12, 0, 0] });
