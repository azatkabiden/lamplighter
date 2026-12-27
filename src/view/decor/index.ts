// Camp decorations: bought with shards, their spots are held by the map src/data/worlds/camp.ts.
import type { LampLook, ThingLook, ViewContent } from '../stage/types.ts';

const lamp = (at: LampLook['at'], power: number, range: number, color = '#ffbe6a'): LampLook => ({ at, color, power, range });
const still = (name: string, o: Partial<ThingLook> = {}): ThingLook => ({ model: `decor/${name}`, still: true, south: true, ...o });

export const look: ViewContent = {
  decor: {
    'decor.flags': still('flags'),
    'decor.swing': { model: 'decor/swing', south: true, parts: [{ model: 'decor/swing-seat', at: [0, 2.35, 0], move(out, _t, f) { out.pitch = (0.16 + 0.1 * f.wind) * Math.sin(f.clock * 1.7); } }], lamp: lamp([0, 2, 0.4], 6, 5) },
    'decor.bench': still('bench', { turn: -0.35 }),
    'decor.pond': still('pond'),
    'decor.flowerbed': still('flowerbed'),
    // the kite flies on a string around a peg
    'decor.kite': { model: 'decor/kite', south: true, move(out, _t, f) { out.roll = 0.09 * Math.sin(f.clock * 0.9) + 0.03 * Math.sin(f.clock * 2.7); out.pitch = 0.06 * Math.sin(f.clock * 1.1 + 1); out.yaw = 0.12 * Math.sin(f.clock * 0.6); } },
    'decor.birdhouse': still('birdhouse'),
    'decor.snowman': still('snowman', { turn: -0.3, lamp: lamp([-0.9, 1.2, 0.3], 7, 4.5) }),
    'decor.scarecrow': still('scarecrow', { turn: -0.3, lamp: lamp([0, 1.7, 0.8], 4, 3) }),
    'decor.fountain': still('fountain'),
    'decor.garland': still('garland', { lamp: lamp([0, 2.7, 0.3], 16, 8) }),
    'decor.statue': still('statue', { turn: 0.25, lamp: lamp([-0.6, 2.9, 0.5], 16, 8, '#ffb45c') }),
  },
};
