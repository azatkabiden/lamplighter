// Кристальные фонари вдоль дорожки: медная чаша на каменном столбике, в ней светящиеся камни. Место [14, 9].
import { define, rng, stone, type Part } from '../kit/index.ts';
import { BRASS, GOLD, lathe, SLATE } from '../common/lib.ts';
import { shard, X } from './kit.ts';
const AT: readonly (readonly [number, number, string, string])[] = [[-0.3, 3.6, '#5fd6e8', '#9fe8ff'], [1.2, -0.6, '#c07bff', '#e0b0ff'], [4.4, 0.6, '#5fd6e8', '#b0f0ff'], [6.6, 3.1, '#ff8fd0', '#ffc0e8']];
export default define({ kind: 'house', size: [7.6, 1.8, 5], slack: 0.9, tris: 7000, options: { ground: 0 }, parts(): Part[] {
  const R = rng(5), p: Part[] = [];
  for (const [x, z, a, b] of AT) {
    p.push(stone(0.27, 0.11, 0.27, X([x, 0.09, z]), R, { colors: SLATE, tris: 130, loose: true })); for (let i = 0; i < 3; i++) p.push(stone(0.17 - i * 0.012, 0.13, 0.17 - i * 0.012, X([x, 0.32 + i * 0.26, z], [0, i * 0.5, 0]), R, { colors: SLATE, tris: 110, loose: true }));
    p.push({ name: 'чаша', mesh: lathe([[0.07, 0.94, 0.7, 0.4], [0.2, 1.05, 1, 0.5], [0.23, 1.13, 1, 0.8], [0.2, 1.13, 0.8, 0.6], [0.05, 1.04, 0.5]], 12, X([x, 0, z])), mat: 'metal', col: GOLD, loose: true });
    p.push(shard(X([x, 1.22, z], [0, 0, 0.06]), 0.115, 0.66, a, { shine: 0.4 })); for (let i = 0; i < 4; i++) { const t = i * 1.57 + 0.5; p.push(shard(X([x + Math.cos(t) * 0.1, 1.15, z + Math.sin(t) * 0.1], [Math.sin(t) * 0.5, 0, -Math.cos(t) * 0.5]), 0.06, 0.36, b, { shine: 0.32 })); }
    p.push({ name: 'кольцо', mesh: lathe([[0.135, 1.24, 0.8, 0.6], [0.15, 1.27, 1, 0.8], [0.135, 1.3, 1, 0.6]], 12, X([x, 0, z])), mat: 'metal', col: BRASS, loose: true });
  }
  return p;
} });
