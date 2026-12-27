// Paints: light and dark tone of a stroke. Inside the stroke they mix by the brush drawing, the stroke darkens with age.

/** Linear color, above 1 gives a halo. add: glow share (0 paint, 1 pure light), a: density. */
type Pot = { hot: readonly [number, number, number]; cool: readonly [number, number, number]; add: number; a?: number };
const pot = (hot: Pot['hot'], cool: Pot['cool'], add = 0, a = 1): Pot => ({ hot, cool, add, a });

export const INKS = {
  // light and fire
  fire: pot([3.1, 1.15, 0.18], [1.15, 0.17, 0.02], 0.45),
  ember: pot([3.3, 1.15, 0.16], [1.5, 0.24, 0.02], 0.2),
  gold: pot([2.6, 1.4, 0.3], [1.1, 0.38, 0.04], 0.45),
  warm: pot([2.1, 1.35, 0.6], [0.95, 0.45, 0.12], 0.85, 0.75),
  light: pot([2.9, 2.35, 1.35], [1.3, 0.78, 0.25], 0.6),
  heal: pot([2.4, 2.9, 1.0], [0.6, 1.15, 0.2], 0.45),
  shock: pot([1.3, 1.65, 2.8], [0.22, 0.4, 1.5], 0.45),
  sand: pot([1.3, 0.84, 0.32], [0.75, 0.4, 0.12], 0.25),
  steel: pot([1.15, 1.2, 1.2], [0.45, 0.62, 0.95], 0.3, 0.92),
  hurt: pot([3, 0.62, 0.3], [1.3, 0.06, 0.05], 0.25),
  // The Extinguished
  teal: pot([0.6, 2.4, 2.2], [0.03, 0.5, 0.58], 0.45),
  ward: pot([0.45, 1.35, 1.3], [0.04, 0.4, 0.5], 0.4, 0.5),
  shade: pot([0.34, 0.17, 0.56], [0.07, 0.03, 0.15]),
  // elements
  ice: pot([0.95, 1.45, 1.8], [0.14, 0.42, 0.85], 0.2, 0.92),
  mist: pot([0.75, 1, 1.25], [0.3, 0.5, 0.82], 0.25, 0.42),
  poison: pot([1.05, 1.75, 0.2], [0.14, 0.4, 0.03], 0.2),
  slime: pot([0.5, 0.95, 0.35], [0.1, 0.3, 0.12]),
  /** Crystals of the mines. */
  gem: pot([1.5, 0.95, 2.8], [0.42, 0.12, 1.15], 0.4),
  // paint without light: darker at night, lighter by day
  wood: pot([0.62, 0.36, 0.18], [0.17, 0.08, 0.04]),
  stone: pot([0.55, 0.52, 0.62], [0.16, 0.14, 0.22]),
  metal: pot([0.95, 0.85, 0.68], [0.25, 0.2, 0.18]),
  rag: pot([0.4, 0.42, 0.55], [0.12, 0.1, 0.2]),
  hood: pot([0.85, 0.16, 0.08], [0.25, 0.03, 0.03]),
  leaf: pot([0.5, 0.72, 0.13], [0.09, 0.25, 0.05]),
  petal: pot([1.2, 0.42, 0.62], [0.55, 0.09, 0.26]),
  dust: pot([0.5, 0.42, 0.34], [0.22, 0.17, 0.16], 0, 0.5),
  smoke: pot([0.24, 0.21, 0.3], [0.07, 0.055, 0.1], 0, 0.42),
  tar: pot([0.3, 0.22, 0.28], [0.02, 0.014, 0.025], 0, 0.9),
  soot: pot([0.07, 0.05, 0.06], [0.02, 0.014, 0.02], 0, 0.7),
  /** Shadow on the ground under a flying thing. */
  shadow: pot([0.012, 0.008, 0.018], [0.008, 0.005, 0.012], 0, 0.9),
  // numbers
  number: pot([1.02, 0.94, 0.78], [0.05, 0.03, 0.06]),
  tick: pot([0.85, 0.62, 0.45], [0.05, 0.03, 0.06]),
  crit: pot([1.9, 1.05, 0.18], [0.2, 0.03, 0.01]),
  wound: pot([1.6, 0.2, 0.12], [0.14, 0.005, 0.01]),
  guard: pot([0.5, 0.72, 0.95], [0.03, 0.05, 0.1]),
  cure: pot([0.75, 1.2, 0.3], [0.02, 0.09, 0.02]),
  alert: pot([2.1, 1.5, 0.4], [0.25, 0.05, 0.01]),
  // zone outlines, changed by the color scheme
  danger: pot([2.3, 0.16, 0.1], [0.75, 0.02, 0.03]),
  safe: pot([2.2, 1.6, 0.7], [0.9, 0.45, 0.1], 0.5),
} satisfies Record<string, Pot>;
export type Ink = keyof typeof INKS;
export const INK_NAMES = Object.keys(INKS) as Ink[];
export const INK: Record<Ink, number> = Object.fromEntries(INK_NAMES.map((n, i) => [n, i])) as Record<Ink, number>;

/** Schemes: normal; red and green look alike; blue and yellow look alike. The outline pattern of dangerous and safe differs too. */
export type Scheme = 'plain' | 'red-green' | 'blue-yellow';
const SCHEMES: Record<Scheme, Record<'danger' | 'safe', Pot>> = {
  plain: { danger: INKS.danger, safe: INKS.safe },
  'red-green': { danger: pot([2.5, 1.15, 0.02], [0.8, 0.22, 0]), safe: pot([0.35, 1.1, 2.6], [0.06, 0.28, 0.95], 0.5) },
  'blue-yellow': { danger: pot([2.4, 0.08, 0.6], [0.75, 0.01, 0.16]), safe: pot([0.7, 2.1, 1.7], [0.12, 0.7, 0.55], 0.5) },
};

/** Paints into uniforms: hot.w glow, cool.w density. */
export function fillInks(hot: Float32Array, cool: Float32Array, scheme: Scheme): void {
  INK_NAMES.forEach((n, i) => {
    const p: Pot = n === 'danger' || n === 'safe' ? SCHEMES[scheme][n] : INKS[n];
    hot.set([...p.hot, p.add], i * 4);
    cool.set([...p.cool, p.a ?? 1], i * 4);
  });
}
/** Lamp color of the same paint: the brightest channel equals 1. */
export function lampColor(ink: Ink): [number, number, number] {
  const { hot, cool } = INKS[ink], c = [0, 1, 2].map((i) => hot[i] * 0.4 + cool[i]), top = Math.max(...c);
  return [c[0] / top, c[1] / top, c[2] / top];
}
