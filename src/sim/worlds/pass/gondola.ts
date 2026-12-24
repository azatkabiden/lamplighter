import { ferry } from '../common/ferry.ts';

export const GONDOLA = 'pass.gondola';
/** 4-1: вагончик над пропастью. Времени в таблице нет: 45 с, на повторе вдвое короче, как плот. */
export const gondola = ferry({
  map: 'gondola', id: GONDOLA, time: 45, repeat: 0.5, omen: 'pass.scrape', climb: 'pass.climb',
  waves: [['ledorub'], ['snezhnik', 'ledorub'], ['vyuga', 'ledorub'], ['ledorub', 'ledorub', 'snezhnik']],
});
