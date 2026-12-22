// Кисть на рукояти. Оси кисти: X от запястья к костяшкам, Y вдоль рукояти к рабочей части (сторона большого пальца), Z из ладони.
// Рукоять идёт по оси Y через ноль, ладонь лежит на ней со стороны −Z. Форма считается от толщины рукояти r.
import { DEG } from './vec.js';
export const HAND = {
  width: 0.24, half: 0.126,                       // ширина ладони и полуширина кулака вдоль рукояти
  fingers: ['мизинец', 'безымянный', 'средний', 'указательный'], y: [-0.094, -0.0315, 0.031, 0.0935], rad: [0.0305, 0.033, 0.0335, 0.033],
  bone: [0.1, 0.071, 0.052], scale: [0.87, 0.97, 1, 0.95], knuckle: 0.045,
  thumb: 0.033, palm: 0.032, wrist: 0.145, bend: [100, 115, 90],                             // пределы сгиба суставов пальца
};
// seat: насколько вещь лежит дальше от запястья, в сгибе пальцев (дужка, тетива); 0 означает силовой хват ладонью
export function curl(r, seat = 0, H = HAND) {
  const fingers = H.fingers.map((name, i) => {
    const rf = H.rad[i], R = r + rf - 0.0012, s = H.scale[i]; let p = [H.knuckle - seat, -(r + H.palm + 0.004)], dir = 0; const P = [[p[0], H.y[i], p[1]]], bend = [], gap = [];
    for (let k = 0; k < 3; k++) { // каждая фаланга ложится на рукоять по касательной
      const l = H.bone[k] * s, d = Math.hypot(p[0], p[1]), t = Math.sqrt(Math.max(0, d * d - R * R)), a = Math.atan2(-p[1], -p[0]) - Math.asin(Math.min(1, R / d));
      let b = a - dir; while (b < -Math.PI) b += 2 * Math.PI; while (b > Math.PI) b -= 2 * Math.PI; b = Math.min(b, H.bend[k] / DEG); dir += b; bend.push(b * DEG);
      const q = [p[0] + Math.cos(dir) * l, p[1] + Math.sin(dir) * l], u = Math.max(0, Math.min(1, -(p[0] * (q[0] - p[0]) + p[1] * (q[1] - p[1])) / (l * l)));
      gap.push(Math.hypot(p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u) - r - rf); p = q; P.push([p[0], H.y[i], p[1]]); void t;
    }
    return { name, P, rad: rf, bend, gap, end: Math.atan2(p[1], p[0]) * DEG };
  });
  // большой палец идёт навстречу и ложится поверх указательного
  const q = H.thumb, pol = (a, rr, y) => [Math.cos(a / DEG) * rr, y, Math.sin(a / DEG) * rr], ix = fingers[3], over = r + ix.rad * 2 + q * 0.62, e = Math.min(ix.end, 126);
  const T = [[-0.07 - seat * 0.6, 0.05, -(r + 0.026)], pol(198, r + q, 0.08), pol(174, r + q, 0.1), pol(Math.max(150, e + 24), r + q, 0.114), pol(e - 12, over, 0.099)];
  const gapT = (() => { let m = 9; for (let k = 1; k < 3; k++) for (let i = 0; i <= 20; i++) { const t = i / 20; m = Math.min(m, Math.hypot(T[k][0] + (T[k + 1][0] - T[k][0]) * t, T[k][2] + (T[k + 1][2] - T[k][2]) * t) - r - q); } return m; })();
  return { r, seat, fingers, thumb: { name: 'большой', P: T, rad: [0.042, q, q, q, 0.028], gap: [gapT] }, palm: { c: [-0.03 - seat, 0, -(r + 0.0305)], h: [0.07, 0.118, 0.032], gap: seat ? null : [0] }, wrist: [-H.wrist - seat, 0, -(r + 0.027)] };
}
