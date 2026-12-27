// Broken keg in the middle of a tar puddle.
import { at, define, ell, plank, torus, U, type Part } from '../kit/index.ts';
import { iron } from './kit.ts';
const stave = (a: number, l: number, lean: number, r = 0.2): Part => { const x = Math.cos(a), z = Math.sin(a); return plank([x * r, 0.02, z * r], [x * (r + l * Math.sin(lean)), 0.02 + l * Math.cos(lean), z * (r + l * Math.sin(lean))], 0.06, 0.018, { name: 'stave', z: [x, 0, z], mat: 'wood', col: '#8a5a34', tris: 70, loose: true }); };
export default define({ kind: 'prop', size: [0.89, 0.55, 0.8], tris: 2000, options: { ground: 0 }, parts: () => [[
  stave(0.2, 0.42, 0.25), stave(0.95, 0.3, 0.4), stave(1.7, 0.42, 0.15), stave(2.5, 0.36, 0.7), stave(3.3, 0.4, 1.2), stave(4.3, 0.42, 0.3), stave(5.2, 0.34, 1.35),
  { name: 'hoop', n: at(torus(0.24, 0.021), [0, 0.13, 0], [0.12, 0, 0.08]), ...iron, h: 0.0105, tris: 480, loose: true },
  { name: 'tar', n: U(0.05, at(ell(0.24, 0.12, 0.24), [0, 0, 0]), at(ell(0.16, 0.045, 0.13), [-0.28, 0, 0.18]), at(ell(0.15, 0.045, 0.16), [0.12, 0, -0.33])), mat: 'gem', col: '#2c2030', h: 0.025, tris: 260 },
]] });
