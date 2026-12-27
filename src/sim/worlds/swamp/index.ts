import type { Content } from '../../../core/api.ts';
import { bell } from './bells.ts';
import { fireflies } from './fireflies.ts';
import { gas } from './gas.ts';
import { jam, strand } from '../common/rescue.ts';
import { raft, RAFT } from './raft.ts';

/**
 * Misty Marshes. nav handles shallow water, the rest sits on map spots, so it works in any piece, in the Abyss too.
 *   prop x,z swamp.gas r=0.6                 gas bubble: explodes from fire, spark and flash, circle 3 m
 *   platform x,z raft a w=4 d=4, path x,z a n=1   raft: at the first point, the last at the other shore. Speed computed itself: 60 s for the whole way
 *   prop x,z swamp.rescue solid r=1.2        Mint's boat; the rescue spot within 8 m of it
 *   prop x,z swamp.bell solid r=0.8          bell: each of three lowers water 1 m, a second hit raises
 *       ground that opens: grounds 'floor x,z w,d level=-1.9' (x,z corner) from one bell, −2.9 from two, −3.9 from three
 *   prop x,z swamp.fireflies r=1.2           swarm by the shore: leads along decor swamp.ford steps of its piece, each to the nearest; straight line without depth between them
 */
export const content: Content = {
  levels: { swamp: { start(s) { raft.moor(s); strand(s, 'swamp.rescue'); }, step: raft.ashore } },
  platforms: { [RAFT]: raft.behaviour },
  timers: { 'swamp.climb': raft.climb },
  props: { 'swamp.gas': gas, 'swamp.rescue': jam('swamp.boat'), 'swamp.bell': bell, 'swamp.fireflies': fireflies },
};
