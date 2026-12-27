// Items as the hand sees them. Item axes: Y along the grip to the working end, X strike side (hammer face, blade, where the arrow flies). Zero at the leading hand's grip point.
// grips: at point on the axis, r thickness (radius), seat depth in the finger bend, turn how far the hand may rotate around the grip (180: round, any side), flip may be taken from either side.
// tail: where the grip ends behind the fist (null: the 5–15 cm rule does not apply). solid: capsules and balls [a, b, r] for intersection checks.
export const TYPE = { one: 'one hand', two: 'two hands', bow: 'longbow', pair: 'paired', bail: 'bail', none: 'empty' };
const seg = (y0, y1, r) => [[0, y0, 0], [0, y1, 0], r];
export const ITEMS = {
  hammer: { name: 'Hammer', type: 'one', kg: 5, grips: [{ at: [0, 0, 0], r: 0.043, turn: 25 }], tail: -0.225, solid: [seg(-0.225, 0.46, 0.045), [[-0.2, 0.62, 0], [0.2, 0.62, 0], 0.185]], head: 0.62 },
  sword: { name: 'Sword', type: 'one', kg: 1.6, grips: [{ at: [0, 0, 0], r: 0.036, turn: 15 }], tail: -0.215, solid: [seg(-0.215, 0.16, 0.04), [[-0.13, 0.19, 0], [0.13, 0.19, 0], 0.025], seg(0.2, 1.0, 0.03)] },
  maul: { name: 'Two-handed hammer', type: 'two', kg: 9, grips: [{ at: [0, 0, 0], r: 0.045, turn: 35 }, { at: [0, -0.5, 0], r: 0.045, turn: 60 }], tail: -0.72, solid: [seg(-0.72, 0.38, 0.047), [[-0.24, 0.56, 0], [0.24, 0.56, 0], 0.215]], head: 0.56 },
  spear: { name: 'Spear', type: 'two', kg: 2.5, grips: [{ at: [0, 0, 0], r: 0.036, turn: 180 }, { at: [0, 0.52, 0], r: 0.036, turn: 180 }], tail: -0.235, solid: [seg(-0.235, 1.1, 0.038), seg(1.1, 1.42, 0.04)] },
  bow: { name: 'Bow', type: 'bow', kg: 1, draw: 0.5, brace: 0.17, grips: [{ at: [0, 0, 0], r: 0.034, turn: 20 }, { at: [-0.5, 0.0875, 0], r: 0.015, seat: 0.062, turn: 30 }], tail: null,
    solid: [seg(-0.14, 0.15, 0.036), ...[-1, 1].flatMap((s) => [[[0.02, s * 0.15, 0], [0.01, s * 0.42, 0], 0.034], [[0.01, s * 0.42, 0], [-0.19, s * 0.72, 0], 0.028], [[-0.19, s * 0.7, 0], [-0.5, 0.0875 + s * 0.135, 0], 0.007]]), [[-0.37, 0.15, 0], [0.3, 0.15, 0], 0.012]] },
  dagger: { name: 'Dagger', type: 'pair', kg: 0.5, grips: [{ at: [0, 0, 0], r: 0.033, turn: 20 }], tail: -0.2, solid: [seg(-0.2, 0.15, 0.036), seg(0.17, 0.52, 0.03)] },
  lantern: { name: 'Lantern', type: 'bail', kg: 2, grips: [{ at: [0, 0, 0], r: 0.027, turn: 180, flip: true }], tail: null, solid: [[[0, -0.33, 0], [0, -0.42, 0], 0.17], [[0, -0.42, 0], [0, -0.74, 0], 0.225]] }, // solid from plumb: y down
  free: { name: '', type: 'none', kg: 0, grips: [{ at: [0, 0, 0], r: 0.03, turn: 40 }], tail: null, solid: [] },
};
