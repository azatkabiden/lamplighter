// View without renderer: only crowds, to test hero and foes without a browser.
import { Quaternion, Vector3 } from 'three';
import type { View } from '../../src/view/render/index.ts';
import type { Crowd } from '../../src/view/render/crowd.ts';
import type { Model } from '../../src/view/render/model.ts';

export type FakeCrowd = Crowd & { readonly model: Model; readonly actors: Set<unknown> };
/** crowds and layers: what's on stage now. */
export type FakeView = View & { readonly crowds: Set<FakeCrowd>; readonly layers: Set<unknown> };
export function fakeView(): FakeView {
  const crowds = new Set<FakeCrowd>(), layers = new Set<unknown>();
  const addCrowd = (model: Model): Crowd => {
    const actors = new Set<unknown>(), rows = new Float32Array(16 * 64 * 4), crowd = {
      model, actors, ranks: [], bones: { set(row: number, i: number, m: Float32Array) { rows.set(m, (row * 64 + i) * 16); } },
      add() { const a = { row: actors.size, position: new Vector3(), turn: new Quaternion(), visible: true, flash: 0 }; actors.add(a); return a; },
      remove(a: unknown) { if (!actors.delete(a)) throw new Error('no such thing in the crowd'); },
    } as unknown as FakeCrowd;
    crowds.add(crowd);
    return crowd;
  };
  return { crowds, layers, addLayer(o: unknown) { layers.add(o); return () => void layers.delete(o); }, addCrowd, removeCrowd(c: Crowd) { if (!crowds.delete(c as FakeCrowd)) throw new Error('the crowd is already removed'); } } as unknown as FakeView;
}
