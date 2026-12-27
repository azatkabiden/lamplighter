// Vectors and distance functions for the grip. No dependencies: the module can be taken into the game as is.
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s], mad = (a, b, s) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = (a) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x)), DEG = 180 / Math.PI, mirX = (a) => [-a[0], a[1], a[2]];
export const perp = (a, n) => norm(mad(a, n, -dot(a, n))); // part of a across n
export const angle = (a, b) => Math.acos(clamp(dot(norm(a), norm(b)), -1, 1)) * DEG;
export const segDist = (p, a, b) => { const d = sub(b, a), t = clamp(dot(sub(p, a), d) / (dot(d, d) || 1e-9), 0, 1); return [len(sub(p, mad(a, d, t))), t]; };
