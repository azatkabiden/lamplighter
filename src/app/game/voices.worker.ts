import { addContent } from '../../audio/content.ts';
import { catalog } from '../../audio/sfx/catalog.ts';

export interface Wish { id: string; index: number }
export interface Voice extends Wish { data: Float32Array<ArrayBuffer> }

addContent();
addEventListener('message', ({ data: { id, index } }: MessageEvent<Wish>) => {
  const s = catalog.get(id)!, data = Float32Array.from(s.patch.render(index, s.peak));
  (postMessage as (m: Voice, move: Transferable[]) => void)({ id, index, data }, [data.buffer]);
});
