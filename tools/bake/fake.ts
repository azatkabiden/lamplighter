// Вид без рендера: только толпы, чтобы проверять героя и врагов без браузера.
import { Quaternion, Vector3 } from 'three';
import type { View } from '../../src/view/render/index.ts';
import type { Crowd } from '../../src/view/render/crowd.ts';
import type { Model } from '../../src/view/render/model.ts';

export type FakeCrowd = Crowd & { readonly model: Model; readonly actors: Set<unknown> };
/** crowds и layers: что сейчас на сцене. */
export type FakeView = View & { readonly crowds: Set<FakeCrowd>; readonly layers: Set<unknown> };
export function fakeView(): FakeView {
  const crowds = new Set<FakeCrowd>(), layers = new Set<unknown>();
  const addCrowd = (model: Model): Crowd => {
    const actors = new Set<unknown>(), rows = new Float32Array(16 * 64 * 4), crowd = {
      model, actors, ranks: [], bones: { set(row: number, i: number, m: Float32Array) { rows.set(m, (row * 64 + i) * 16); } },
      add() { const a = { row: actors.size, position: new Vector3(), turn: new Quaternion(), visible: true, flash: 0 }; actors.add(a); return a; },
      remove(a: unknown) { if (!actors.delete(a)) throw new Error('такого в толпе нет'); },
    } as unknown as FakeCrowd;
    crowds.add(crowd);
    return crowd;
  };
  return { crowds, layers, addLayer(o: unknown) { layers.add(o); return () => void layers.delete(o); }, addCrowd, removeCrowd(c: Crowd) { if (!crowds.delete(c as FakeCrowd)) throw new Error('толпа уже убрана'); } } as unknown as FakeView;
}
