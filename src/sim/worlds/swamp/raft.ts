import { data } from '../../../data/index.ts';
import { ferry } from '../common/ferry.ts';

export const RAFT = 'swamp.raft';
const N = data.levels['2-1'].numbers;
/** 2-1: плот через омут, утопцы и головастики лезут через борт. */
export const raft = ferry({
  map: 'raft', id: RAFT, time: N.time, repeat: N.repeat, omen: 'swamp.splash', climb: 'swamp.climb',
  waves: [['golovastik', 'golovastik'], ['utopets'], ['golovastik', 'utopets'], ['golovastik', 'golovastik', 'golovastik'], ['utopets', 'utopets']],
});
