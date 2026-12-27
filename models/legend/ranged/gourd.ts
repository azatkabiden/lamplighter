// A pumpkin with a carved grin. On a hanging sling the bottom is on top, so the face is upside down: in the hand and in flight it looks right.
import { node, tube, U, type Part } from '../../kit/index.ts';
import { lit, mass, shape } from '../melee/deck.ts';
import { carve } from './deck.ts';

export function gourd(R: number): Part[] {
  const body = node((x, y, z) => { const r = Math.hypot(x, z), rib = Math.sqrt(Math.sin(Math.atan2(z, x) * 4) ** 2 + 0.03), dip = 0.08 * R * Math.exp(-((r / (R * 0.32)) ** 2)); return (Math.hypot(x, (Math.abs(y) + dip) * 1.2, z) - R * (0.9 + 0.12 * (1 + (rib - 1) * Math.min(1, r / (R * 0.55))))) * 0.72; }, [0, 0, 0], R * 1.05);
  const k = R / 0.1, eye = (s: number) => shape(([[0.016, -0.012], [0.058, -0.02], [0.03, -0.05]] as const).map(([x, y]) => [x * s * k, y * k] as const)), left = eye(-1), right = eye(1);
  const mouth = shape(([[-0.066, 0.004], [-0.034, 0.026], [-0.014, 0.012], [0.014, 0.012], [0.034, 0.026], [0.066, 0.004], [0.046, 0.046], [0, 0.06], [-0.046, 0.046]] as const).map(([x, y]) => [x * k, y * k] as const));
  const face = (x: number, y: number): number => Math.min(left(x, y), right(x, y), mouth(x, y));
  return [
    mass('pumpkin', body, '#f07c1e', 860, { mat: 'plain', h: 0.0095, wear: 0.012, shine: 0.12 }),
    { ...lit(U(0, carve(body, face, 1), carve(body, face, -1)), '#ffe066', 800, 0.5), h: 0.0049 },
    { name: 'ponytail', n: tube([[0, -R * 0.62, 0], [R * 0.04, -R * 0.95, 0], [R * 0.2, -R * 1.15, 0]], [0.021 * k, 0.015 * k, 0.013 * k], 0.004), mat: 'wood', col: '#5f7a35', h: 0.0085, tris: 110 },
  ];
}
