// Quality levels, switches and "Auto" choice. Pure data, no Three.

export type Quality = {
  /** share of screen resolution the world is drawn at */
  scale: number;
  /** on top of FXAA: without it thin edges and grass shimmer on camera movement */
  msaa: 0 | 2;
  fxaa: boolean;
  /** coarse occlusion fetches at half resolution, 0: vertices only */
  ao: 0 | 6 | 8;
  dof: boolean;
  bloom: boolean;
  sunSize: number;
  sunTaps: 1 | 4;
  lanternSize: 0 | 256 | 512;
  lamps: 0 | 4 | 8;
  /** what share of grass is drawn */
  grass: number;
  /** distance to which paint relief and highlights show: 0 or beyond the frame edge, or they'd pop in on the move */
  detail: number;
  /** how many levels coarser than normal models. Level doesn't depend on distance */
  step: 0 | 1;
};
export type Level = 'low' | 'medium' | 'high';

export const QUALITY: Record<Level, Quality> = {
  high: { scale: 1, msaa: 2, fxaa: true, ao: 8, dof: true, bloom: true, sunSize: 3072, sunTaps: 4, lanternSize: 512, lamps: 8, grass: 1, detail: 90, step: 0 },
  medium: { scale: 0.85, msaa: 0, fxaa: true, ao: 6, dof: true, bloom: true, sunSize: 2048, sunTaps: 4, lanternSize: 256, lamps: 8, grass: 1, detail: 90, step: 0 },
  low: { scale: 0.7, msaa: 0, fxaa: true, ao: 0, dof: false, bloom: true, sunSize: 1536, sunTaps: 1, lanternSize: 256, lamps: 4, grass: 0.6, detail: 0, step: 1 },
};

/** Simplifications in ARCHITECTURE order: taken one by one until the frame fits. Don't touch composition and meshes of what's visible. */
export const SIMPLIFY: { name: string; set: (q: Quality) => Partial<Quality> }[] = [
  { name: 'shading at vertices only', set: () => ({ ao: 0 }) },
  { name: 'no distance blur', set: () => ({ dof: false }) },
  { name: 'lantern shadow halved', set: () => ({ lanternSize: 256 }) },
  { name: '4 point lamps', set: () => ({ lamps: 4 }) },
  { name: 'sun shadow halved', set: (q) => ({ sunSize: q.sunSize / 2 }) },
  { name: 'frame resolution 85%', set: (q) => ({ scale: q.scale * 0.85 }) },
];

/** GPU frame time in ms that leaves headroom for 120 fps and 60 fps. */
export const TARGET = { smooth: 6.5, playable: 13 };

/** "Auto" measurement runs in the menu, but a crowd fight costs 1.45 times more there. With this correction the smooth limit means 8.3 ms for a whole combat frame, playable 16.6. */
export const FIGHT = (1.45 * TARGET.smooth) / 8.3;

/** "Auto": measure from best quality to worst, take the first smooth one, else the best tolerable. */
export async function chooseLevel(measure: (l: Level) => Promise<number>): Promise<{ level: Level; ms: Partial<Record<Level, number>> }> {
  const order: Level[] = ['high', 'medium', 'low'];
  const ms: Partial<Record<Level, number>> = {};
  for (const level of order) {
    const t = await measure(level);
    ms[level] = t;
    if (t <= TARGET.smooth) return { level, ms };
  }
  return { level: order.find((l) => ms[l]! <= TARGET.playable) ?? 'low', ms };
}
