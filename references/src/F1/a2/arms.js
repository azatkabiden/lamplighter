// Простое оружие для листа поз, в стиле молота: те же сталь, золото, дерево и обмотка. Оси вещи как в grip/items.js.
import { TAU, V, catmull, chamfer, disc, lathe, mix, tube } from './core.js';
import { C, hammer, wrap } from './props.js';
import { ITEMS } from '../../grip/items.js';
const DK = '#5d6276';
const pommel = (m, y, r) => m.add(lathe([[0.001, 0], [r * 0.7, 0.006], [r * 1.35, 0.026], [r * 1.35, 0.042], [r * 0.8, 0.058]], 8), C.gold, { b: 'metal', p: [0, y, 0] });
const ring = (m, y, r) => m.add(lathe([[r * 0.8, 0], [r * 1.16, 0.003], [r * 1.16, 0.013], [r * 0.8, 0.016]], 10), C.gold, { b: 'metal', p: [0, y, 0] });
// клинок: огранённое тело от y0 до y1, ширина по X (лезвие смотрит вдоль X), острие длиной tip
const blade = (m, y0, y1, w, th, tip, col = C.steel) => {
  const n = V.norm([th, 0, w]), a = V.norm([tip, w, 0]), P = []; for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.push([sx * n[0], 0, sz * n[2], n[0] * w]); for (const sx of [-1, 1]) P.push([sx * a[0], a[1], 0, a[1] * y1]); P.push([0, -1, 0, -y0], [0, 0, 1, th * 0.62], [0, 0, -1, th * 0.62]);
  m.add(chamfer(P, 0.004), (p, nn) => (Math.abs(nn[2]) > 0.98 ? DK : col), { b: 'metal', e: 1.3, v: 0.04 });
};
export const MAKE = {
  hammer: (m) => hammer(m),
  maul: (m) => hammer(m, { L: 0.56, tail: -0.72, hs: 0.95, r: 0.045, zones: [0, -0.5] }),
  sword(m) {
    wrap(m, 0.036, -0.15, 0.16); pommel(m, -0.215, 0.036); ring(m, -0.158, 0.036);
    m.add(chamfer([[0, 1, 0, 0.032], [0, -1, 0, 0.02], [1, 0.35, 0, 0.16], [-1, 0.35, 0, 0.16], [0, 0, 1, 0.034], [0, 0, -1, 0.034]].map((q) => { const l = Math.hypot(q[0], q[1], q[2]); return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; }), 0.01), C.gold, { b: 'metal', p: [0, 0.182, 0] });
    for (const s of [-1, 1]) m.add(disc(6, 0.022, 0.012, 0.004), '#ff8f35', { b: 'plain', p: [0, 0.188, s * 0.03], r: [s * Math.PI / 2, 0, 0] });
    blade(m, 0.2, 1.04, 0.08, 0.02, 0.19);
  },
  dagger(m) { wrap(m, 0.033, -0.142, 0.15, { n: 8 }); pommel(m, -0.2, 0.033); m.add(chamfer([[0, 1, 0, 0.022], [0, -1, 0, 0.016], [1, 0, 0, 0.1], [-1, 0, 0, 0.1], [0, 0, 1, 0.03], [0, 0, -1, 0.03]], 0.01), C.gold, { b: 'metal', p: [0, 0.168, 0] }); blade(m, 0.185, 0.56, 0.064, 0.018, 0.16); },
  spear(m) {
    const pts = []; for (let i = 0; i <= 8; i++) pts.push([0, mix(-0.215, 1.08, i / 8), 0]); m.add(tube(pts, 0.031, 8, { rough: 0.04, sd: 5 }), C.wood[0], { b: 'wood' });
    for (const y of [0, 0.52]) { wrap(m, 0.036, y - 0.145, y + 0.165); ring(m, y - 0.152, 0.036); ring(m, y + 0.158, 0.036); }
    pommel(m, -0.235, 0.034); m.add(lathe([[0.03, 1.0], [0.044, 1.01], [0.04, 1.08], [0.05, 1.1], [0.034, 1.13], [0.001, 1.14]], 8), C.gold, { b: 'metal' }); blade(m, 1.1, 1.44, 0.075, 0.022, 0.24);
  },
  bow(m) {
    const D = ITEMS.bow.draw, ny = 0.0875, r = 0.034; wrap(m, r, -0.14, 0.15);
    for (const s of [-1, 1]) {
      const P = [[0, s * 0.13, 0], [0.03, s * 0.24, 0], [0.0, s * 0.42, 0], [-0.12, s * 0.58, 0], [-0.2, s * 0.68, 0], [-0.17, s * 0.76, 0]], pts = Array.from({ length: 14 }, (_, i) => catmull(P, i / 13));
      m.add(tube(pts, (t) => mix(0.034, 0.016, t), 6, { h: 0.72 }), (p, n, t) => (Math.abs(p[1]) > 0.7 ? C.gold : C.wood[2]), { b: 'wood' });
      m.add(lathe([[0.028, 0], [0.043, 0.004], [0.043, 0.022], [0.028, 0.026]], 8), C.gold, { b: 'metal', p: [0.003, s > 0 ? 0.146 : -0.166, 0] });
      const tip = [-0.19, s * 0.7, 0], e = [-D, ny + s * 0.135, 0]; m.add(tube([tip, V.lerp(tip, e, 0.5), e], 0.0065, 5), '#efe2c4', { b: 'plain', v: 0 });
    }
    m.at([-D, 0, 0], () => wrap(m, 0.015, ny - 0.14, ny + 0.14, { n: 4, c1: '#efe2c4', c2: '#e2cfa4', b: 'plain' })); // обмотка тетивы под пальцами
    const y = 0.15; m.add(tube([[-D, y, 0], [0.24, y, 0]], 0.0095, 6), '#b98a5a', { b: 'wood' }); m.add(lathe([[0.001, 0], [0.012, 0], [0.026, 0.03], [0.001, 0.14]], 6), C.steel, { b: 'metal', p: [0.22, y, 0], r: [0, 0, -Math.PI / 2] }); // стрела над кулаком
    const nm = (q) => { const l = Math.hypot(q[0], q[1], q[2]); return q.map((v) => v / l); };
    for (let i = 0; i < 3; i++) m.at([-D + 0.2, y, 0], [(i * TAU) / 3 + 0.5, 0, 0], () => m.add(chamfer([[1, 0.6, 0, 0.055], [-1, 0.3, 0, 0.05], [0, 1, 0, 0.045], [0, -1, 0, 0], [0, 0, 1, 0.004], [0, 0, -1, 0.004]].map(nm), 0.001), '#d9583c', { b: 'plain' }));
  },
};
