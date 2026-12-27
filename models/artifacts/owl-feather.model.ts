// Owl Feather: speckled, quill wrapped in leather.
import { at, node, smax, tube, U } from '../kit/index.ts';
import { faced, band, gold, held, wound, handle, THIN } from './kit.ts';
/** Vane: a sheet in the XY plane, slightly curved. */
const vane = (y0: number, y1: number, w: number, o = 0): ReturnType<typeof node> => node((x, y, z) => { const t = Math.min(1, Math.max(0, (y - y0) / (y1 - y0))), r = w * Math.sin(Math.PI * Math.min(1, t * 0.82 + 0.16)) ** 0.7, c = 0.1 * t * t; return smax(smax(Math.abs(x - c) - r, Math.max(y0 - y, y - y1), 0.01), Math.abs(z - 0.35 * (x - c) ** 2 * 4) - 0.011 - o, 0.004) * 0.75; }, [0.04, (y0 + y1) / 2, 0], (y1 - y0) / 2 + 0.12);
export default held([0.11, 0.86, 0.22], () => faced([
  handle(-0.15, 0.13, { mat: 'horn', col: '#e8dcc0' }, THIN), wound(-0.11, 0.11), band(0.125, 0.044, gold, 0.013),
  { name: 'vane', n: vane(0.15, 0.68, 0.1), mat: 'plain', col: '#d9c6a4', h: 0.0105, tris: 420 },
  { name: 'ripples', n: U(0, [0.25, 0.36, 0.47, 0.57].map((y) => { const v = vane(0.15, 0.68, 0.1, 0.004); return node((x, q, z) => smax(v.f(x, q, z), Math.abs(q - y - Math.abs(x - 0.03) * 0.5) - 0.017, 0.003), v.c, v.r); })), mat: 'plain', col: '#7d5a3e', h: 0.0095, tris: 480 },
  { name: 'shaft', n: tube([[0, 0.12, 0], [0.012, 0.3, 0.002], [0.04, 0.5, 0.004], [0.085, 0.66, 0.006]], [0.022, 0.018, 0.015, 0.012]), mat: 'horn', col: '#efe4cc', h: 0.0095, tris: 200 },
]));
