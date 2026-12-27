// F2 chest without the lid: planks, gold corners, lock, a pile of coins. Lid is separate: chest-lid, hinges at [0, 0.522, −0.32].
import { at, box, cut, define, ell, fell, isect, M, node, rng, sub, type Part } from '../kit/index.ts';
import { BRASS, Bunch, coin, GOLD, iron, linear, rivet, wood } from './lib.ts';

const HX = 0.5, HZ = 0.33, H = 0.5, TONES = ['#8a5a36', '#7b4d30', '#966640'], Q = Math.PI / 2;
function parts(): Part[] {
  const p: Part[] = [], R = rng(5);
  for (let i = 0; i < 3; i++) { const y = 0.05 + ((i + 0.5) * (H - 0.05)) / 3, h = (H - 0.05) / 6 - 0.004; for (const s of [-1, 1]) p.push(wood(box(h, HX - 0.012, 0.026, 0.014), M.euler([0, y, s * (HZ - 0.026)], [0, 0, Q]), { col: TONES[(i + (s > 0 ? 1 : 0)) % 3], tris: 90 }), wood(box(h, HZ - 0.03, 0.026, 0.014), M.euler([s * (HX - 0.026), y, 0], [0, Q, Q]), { col: TONES[(i + 2) % 3], tris: 80 })); }
  p.push(wood(box(HX - 0.045, 0.2, HZ - 0.045, 0.01), M.euler([0, 0.25, 0]), { name: 'crate', col: '#3a2418', tris: 24 }));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { p.push(iron(sub(0.008, box(0.05, H / 2 + 0.012, 0.05, 0.02), at(box(0.05, 1, 0.05, 0.01), [-sx * 0.014, 0, -sz * 0.014])), M.euler([sx * (HX - 0.03), H / 2, sz * (HZ - 0.03)]), { name: 'corner', col: GOLD, tris: 140, wear: 0.018 }), iron(fell(0.062, 0.05, 0.062, 12, 0.014, 3), M.euler([sx * (HX - 0.03), 0.028, sz * (HZ - 0.03)]), { name: 'small leg', col: BRASS, tris: 60 })); for (const y of [0.13, 0.42]) p.push(rivet(M.euler([sx * (HX - 0.045), y, sz * (HZ + 0.018)], [Q, 0, 0]), 0.016, BRASS)); }
  for (const s of [-1, 1]) {
    p.push(iron(box(0.036, H / 2 - 0.01, 0.012, 0.007), M.euler([s * 0.21, H / 2 + 0.01, HZ + 0.008]), { name: 'stripe', tris: 60 }));
    for (const y of [0.1, 0.25, 0.4]) p.push(rivet(M.euler([s * 0.21, y, HZ + 0.02], [Q, 0, 0])));
    p.push(iron(node((x, y, z) => Math.hypot(Math.hypot(y, z) - 0.07, x) - 0.0135, [0, 0, 0], 0.09), M.euler([s * (HX + 0.022), 0.3, 0], [0, 0, s * 0.15]), { name: 'grip', tris: 110 }), iron(box(0.016, 0.03, 0.05, 0.008), M.euler([s * (HX + 0.008), 0.365, 0]), { name: 'grip', tris: 40 }));
  }
  p.push(iron(sub(0.005, cut(0.01, box(0.085, 0.085, 0.017, 0.014), [[0.7071, -0.7071, 0, 0.085], [-0.7071, -0.7071, 0, 0.085]]), at(ell(0.018, 0.018, 0.05), [0, 0.016, 0]), at(box(0.008, 0.03, 0.05, 0.004), [0, -0.014, 0])), M.euler([0, 0.4, HZ + 0.013]), { name: 'padlock', col: GOLD, tris: 170, h: 0.0085 }));
  p.push({ name: 'gold', n: isect(0.01, at(ell(0.62, 0.2, 0.42), [0, 0.355, 0]), at(box(0.455, 0.3, 0.285, 0.01), [0, 0.37, 0])), mat: 'metal', col: '#b07a1e', h: 0.022, tris: 110, wear: 0.02 });
  const gold = new Bunch();
  for (let i = 0; i < 74; i++) { const a = R.r(0, 6.283), r = Math.sqrt((i + 0.5) / 74) * 0.98, x = Math.max(-0.4, Math.min(0.4, Math.cos(a) * r * 0.5)), z = Math.max(-0.232, Math.min(0.232, Math.sin(a) * r * 0.31)), y = 0.36 + 0.2 * Math.sqrt(Math.max(0, 1 - (x / 0.62) ** 2 - (z / 0.42) ** 2)); gold.add(coin(M.euler([x, y + 0.006, z], [R.r(-0.35, 0.35) + z * 1.2, R.r(0, 6), R.r(-0.35, 0.35) - x * 0.6])), linear(R.pick(['#f0b43c', '#e0a030', '#ffcf62']))); }
  p.push(gold.part({ name: 'coins', mat: 'metal', group: 'solid', sway: undefined, shine: 0.1 }));
  for (const [x, y, z, r, c, k] of [[0.17, 0.59, 0.1, 0.05, '#2fc0a8', 3], [-0.2, 0.575, 0.13, 0.042, '#e0413a', 7]] as const) p.push({ name: 'gem', n: at(fell(r, r * 0.8, r, 11, 0.004, k, 0.4), [x, y, z], [0.4, 0, 0.3]), mat: 'gem', col: c, h: 0.0105, tris: 60, wear: 0.012, loose: true });
  return p;
}
export default define({ kind: 'prop', size: [1.1, 0.65, 0.72], slack: 0.06, tris: 6500, options: { ground: 0 }, points: { hinge: [0, 0.522, -0.32] }, parts });
