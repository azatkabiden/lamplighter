// Grip as a system: the pose says where the item is and where it looks; the hand takes the grip point; inverse kinematics solves the arm; checkGrip measures everything.
import { ITEMS, TYPE } from './items.js';
import { ARM, LIMIT, solveArm } from './ik.js';
import { HAND, curl } from './hand.js';
import { DEG, add, angle, cross, dot, len, lerp, mad, mul, norm, perp, segDist, sub } from './vec.js';
export { ITEMS, TYPE, ARM, LIMIT, HAND, curl, solveArm };
// item axes in the world: Y along the grip, X strike side
export function itemFrame(at, dir, face) { const Y = norm(dir), X = perp(face || (Math.abs(Y[2]) < 0.9 ? [0, 0, 1] : [0, -1, 0]), Y), Z = cross(X, Y); return { at, X, Y, Z, p: (q) => add(at, add(add(mul(X, q[0]), mul(Y, q[1])), mul(Z, q[2]))) }; }
// pose.R / pose.L: { item, at, dir, face } or { with: 'R'|'L' } for a second point of the same item. rig: { shoulder: {R,L}, body, phase, prev }
export function solvePose(pose, rig) {
  const out = { phase: rig.phase || pose.phase || 'rest', hands: {}, items: [] };
  for (const s of ['R', 'L']) { const h = pose[s]; if (!h || h.with) continue; const it = ITEMS[h.item]; let dir = h.dir; if (it.type === 'bail') dir = norm([dir[0], 0, dir[2]]); out.items.push({ key: h.item, item: it, lead: s, frame: itemFrame(h.at, dir, h.face) }); }
  for (const s of ['R', 'L']) {
    const h = pose[s]; if (!h) continue; const I = out.items.find((i) => i.lead === (h.with || s)), g = I.item.grips[h.with ? 1 : 0], F = I.frame, O = { side: s, shoulder: rig.shoulder[s], at: F.p(g.at), axis: F.Y, face: g.turn >= 180 ? null : F.X, r: g.r, seat: g.seat, turn: g.turn, phase: out.phase, body: rig.body, pole: h.pole, prev: rig.prev?.hands[s] };
    let r = solveArm(O); if (g.flip) { const q = solveArm({ ...O, axis: mul(F.Y, -1) }); if (q.cost < r.cost) r = q; }
    r.item = I; r.grip = g; r.hand = curl(g.r, g.seat); out.hands[s] = r;
  }
  return out;
}
// Measures a solved pose. env: body(x,y,z) distance to body and clothes, cloth cloak mesh points, mesh[side] hand vertices in its axes, scale model units per meter.
export function checkGrip(sol, env = {}) {
  const k = env.scale || 1, mm = (v) => +(v * 1000 / k).toFixed(1), d1 = (v) => +v.toFixed(1), err = [], hands = {};
  const bad = (c, t) => { if (c) err.push(t); };
  for (const [s, h] of Object.entries(sol.hands)) {
    const a = h.angles, I = h.item, it = I.item, H = h.hand, name = s === 'R' ? 'right' : 'left', cr = LIMIT.cross[sol.phase], none = it.type === 'none', E = 0.05;
    const R = { item: it.name, corner: d1(a.cross), fold: d1(a.flex), deviation: d1(a.dev), turn: d1(a.twist), elbow: d1(a.elbow), shoulder: mm(len(sub(h.elbow, h.shoulder))), forearm: mm(len(sub(h.wrist, h.elbow))) };
    bad(!none && (a.cross < cr[0] - E || a.cross > cr[1] + E), `${name}: forearm to hilt ${R.corner}°`); bad(Math.abs(a.flex) > LIMIT.flex + E, `${name}: wrist bend ${R.fold}°`); bad(a.dev > LIMIT.radial + E || a.dev < -LIMIT.ulnar - E, `${name}: hand deviation ${R.deviation}°`); bad(Math.abs(a.twist) > LIMIT.twist + E, `${name}: forearm turn ${R.turn}°`); bad(a.elbow < LIMIT.elbow[0] - E || a.elbow > LIMIT.elbow[1] + E, `${name}: elbow ${R.elbow}°`);
    bad(a.stretch > 1e-4, `${name}: the arm falls short by ${mm(a.stretch)} mm`); bad(Math.abs(len(sub(h.elbow, h.shoulder)) - ARM.upper) > 1e-3 || Math.abs(len(sub(h.wrist, h.elbow)) - ARM.fore) > 1e-3, `${name}: bone length changed`);
    if (!none) {
      const g = H.fingers.map((f) => Math.max(...f.gap)), all = [...g, H.thumb.gap[0], ...(H.palm.gap || [])]; let gap = Math.max(...all), dent = Math.max(0, -Math.min(...all));
      const V = env.mesh?.[s]; if (V) { // same on the ready mesh: for each finger the nearest vertex to the grip and the deepest
        const near = (P, rad) => { let m = 9; for (const v of V) { let on = false; for (let i = 0; i < P.length - 1 && !on; i++) on = segDist(v, P[i], P[i + 1])[0] < rad * 1.25; if (on) m = Math.min(m, Math.hypot(v[0], v[2]) - H.r); } return m; };
        const q = [...H.fingers.map((f) => near(f.P, f.rad)), near(H.thumb.P.slice(1, 4), H.thumb.rad[1])]; if (H.palm.gap) { let m = 9; for (const v of V) if (v[2] < 0 && Math.abs(v[0]) < H.r && Math.abs(v[1]) < 0.1) m = Math.min(m, Math.hypot(v[0], v[2]) - H.r); q.push(m); } gap = Math.max(0, ...q); dent = 0; for (const v of V) dent = Math.max(dent, H.r - Math.hypot(v[0], v[2])); R.byGrid = true; }
      R.gap = mm(gap); R.entrance = mm(dent); R.fingerBend = H.fingers.map((f) => f.bend.map((b) => Math.round(b)).join('/')).at(2); R.wrapAround = Math.round(H.fingers[2].end + 90);
      bad(gap / k > LIMIT.gap, `${name}: gap ${R.gap} mm`); bad(dent / k > LIMIT.dent, `${name}: sink ${R.entrance} mm`);
      if (it.tail !== null && h.grip === it.grips[0] && !(it.type === 'two' && it.grips[1].at[1] < 0) || it.type === 'two' && h.grip === it.grips[1] && it.grips[1].at[1] < 0) { const v = h.grip.at[1] - it.tail - HAND.half; R.tail = +(v * 100 / k).toFixed(1); bad(v / k < LIMIT.tail[0] || v / k > LIMIT.tail[1], `${name}: behind the fist ${R.tail} cm`); }
      R.thumbToWorking = it.type === 'bail' || dot(h.Y, I.frame.Y) > 0.99; bad(!R.thumbToWorking, `${name}: thumb does not point to the working end`);
    }
    // arm against body
    if (env.body) { let m = 9; for (const t of [0.4, 0.7, 1]) m = Math.min(m, env.body(...lerp(h.elbow, h.wrist, t)) - ARM.rCuff * 0.9); for (const y of [-0.08, 0, 0.08]) m = Math.min(m, env.body(...mad(h.at, h.Y, y)) - ARM.rHand * 0.75); R.armFromBody = mm(m); bad(m < -0.002, `${name}: the arm goes into the body by ${mm(-m)} mm`); }
    hands[s] = R;
  }
  const items = {};
  for (const I of sol.items) { // item against body, clothes and arms
    if (!I.item.solid.length) continue; const F = I.frame, bail = I.item.type === 'bail', W = (q) => (bail ? add(F.at, [q[0], q[1], q[2]]) : F.p(q)); let body = 9, arm = 9, cloth = 9;
    for (const [a, b, r] of I.item.solid) { const A = W(a), B = W(b); for (let i = 0; i <= 24; i++) { const p = lerp(A, B, i / 24); if (env.body) body = Math.min(body, env.body(...p) - r);
      for (const h of Object.values(sol.hands)) { arm = Math.min(arm, segDist(p, h.elbow, lerp(h.elbow, h.wrist, 0.94))[0] - r - (ARM.rFore), segDist(p, h.shoulder, h.elbow)[0] - r - ARM.rUpper); if (h.item !== I || bail) arm = Math.min(arm, segDist(p, mad(h.at, h.Y, -0.09), mad(h.at, h.Y, 0.09))[0] - r - ARM.rHand * (bail && h.item === I ? 0.95 : 1)); } }
      if (env.cloth) for (const c of env.cloth) cloth = Math.min(cloth, segDist(c, A, B)[0] - r); }
    const o = { toBody: mm(body), toArm: mm(arm), ...(env.cloth ? { toCloak: mm(cloth) } : {}) }; if (bail) { o.handleTilt = +(Math.abs(90 - angle(F.Y, [0, 1, 0]))).toFixed(1); bad(o.handleTilt > 3, `${I.item.name}: handle tilted by ${o.handleTilt}°, the body does not hang under the fingers`); }
    const key = I.key + (items[I.key] ? '2' : ''); items[key] = o; const n = I.item.name; bad(body < 0, `${n}: goes into the body by ${mm(-body)} mm`); bad(arm < 0, `${n}: touches the arm, ${mm(-arm)} mm`); bad(cloth < 0, `${n}: goes into the cloak by ${mm(-cloth)} mm`);
  }
  for (const I of sol.items) if (I.item.type === 'two') { const g = I.item.grips, d = Math.abs(g[0].at[1] - g[1].at[1]) - HAND.width; items[I.key].betweenPalms = +(d * 100 / k).toFixed(1); bad(d < HAND.width - 1e-6, `between the palms ${mm(d)} mm`); }
  return { ok: !err.length, errors: err, hands, items };
}
