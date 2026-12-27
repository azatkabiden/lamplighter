import { ferry } from '../common/ferry.ts';

export const GONDOLA = 'pass.gondola';
/** 4-1: gondola over a chasm. No time in the table: 45 s, twice shorter on replay, like the raft. */
export const gondola = ferry({
  map: 'gondola', id: GONDOLA, time: 45, repeat: 0.5, omen: 'pass.scrape', climb: 'pass.climb',
  waves: [['icepick'], ['snowling', 'icepick'], ['blizzard', 'icepick'], ['icepick', 'icepick', 'snowling']],
});
