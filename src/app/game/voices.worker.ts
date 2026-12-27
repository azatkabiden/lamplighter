import { addContent } from '../../audio/content.ts';
import { catalog, spanOf } from '../../audio/sfx/catalog.ts';

export interface Wish { id: string; index: number }
/** room: space for samples, goes back and forth; size: how many samples of it are used. */
export interface Order extends Wish { room: Float32Array<ArrayBuffer> }
export interface Voice extends Order { size: number }

addContent();
addEventListener('message', ({ data: { id, index, room } }: MessageEvent<Order>) => {
  const s = catalog.get(id)!, size = s.patch.render(index, s.peak, room, spanOf(id, s)).length;
  (postMessage as (m: Voice, move: Transferable[]) => void)({ id, index, room, size }, [room.buffer]);
});
