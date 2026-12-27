import { data } from '../../../data/index.ts';
import { ferry } from '../common/ferry.ts';

export const RAFT = 'swamp.raft';
const N = data.levels['2-1'].numbers;
/** 2-1: raft across the pool, drowners and tadpoles climb over the side. */
export const raft = ferry({
  map: 'raft', id: RAFT, time: N.time, repeat: N.repeat, omen: 'swamp.splash', climb: 'swamp.climb',
  waves: [['tadpole', 'tadpole'], ['drowner'], ['tadpole', 'drowner'], ['tadpole', 'tadpole', 'tadpole'], ['drowner', 'drowner']],
});
