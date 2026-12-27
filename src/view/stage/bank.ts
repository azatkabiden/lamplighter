// Level models and their copies. A boneless copy hides after leaving and waits for the next, a boned one returns its bone row: 128 for all.
import { loadModel } from '../anim/load.ts';
import type { View } from '../render/index.ts';
import type { Crowd } from '../render/crowd.ts';
import type { Model } from '../render/model.ts';
import { warn } from './book.ts';
import { isStub, stub } from './stub.ts';
import type { Copy } from './types.ts';

/** How many model copies fit in one call. Not enough: another crowd is made beside. */
const ROOM = { mob: 24, prop: 48 };
/** This many files are read at once: all at once would hold both compressed and unpacked for a whole level. */
const AT_ONCE = 12;
type Kind = 'mob' | 'prop';
export type Bank = ReturnType<typeof makeBank>;

export function makeBank(view: View, root = './models/') {
  const models = new Map<string, Model>(), crowds = new Map<string, { crowd: Crowd; free: Copy[]; boned: boolean }[]>(), asked = new Set<string>();
  let late = 0;
  const get = (name: string, fallback = '@thing'): Model => {
    const m = models.get(name);
    if (m) return m;
    if (isStub(name)) return stub(name);
    // not in the level list: placeholder for now, loads by next time
    if (!asked.has(name)) { asked.add(name); warn(`model ${name} is not in the level's list`); void load([name]).then(() => { if (models.has(name)) late++; }); }
    return stub(fallback);
  };
  async function load(names: Iterable<string>): Promise<void> {
    const line = [...new Set(names)].filter((n) => n && !isStub(n) && !models.has(n));
    await Promise.all(Array.from({ length: AT_ONCE }, async () => {
      for (let n = line.pop(); n; n = line.pop()) try { models.set(n, await loadModel(n, root)); } catch (e) { asked.add(n); warn(`model ${n} failed to load: ${e instanceof Error ? e.message : String(e)}`); }
    }));
  }
  function copy(name: string, kind: Kind, fallback?: string): Copy {
    const model = get(name, fallback), boned = kind === 'mob' && !!model.bones, key = `${models.has(name) || isStub(name) ? name : `${name}?`}|${boned}`;
    let list = crowds.get(key);
    if (!list) crowds.set(key, (list = []));
    for (const c of list) {
      const old = c.free.pop();
      if (old) { const a = old.actor; a.visible = true; a.scale = 1; a.flash = 0; a.opacity = 1; a.tint.setRGB(1, 1, 1); a.turn.set(0, 0, 0, 1); return old; }
      if (c.crowd.actors.length < c.crowd.capacity) return make(c);
    }
    const c = { crowd: view.addCrowd(model, boned ? 'mob' : 'prop', ROOM[boned ? 'mob' : 'prop']), free: [], boned };
    list.push(c);
    return make(c);
  }
  function make(c: { crowd: Crowd; free: Copy[]; boned: boolean }): Copy {
    const actor = c.crowd.add();
    const it: Copy = { crowd: c.crowd, actor, bones: c.crowd.bones, free() { if (c.boned) { c.crowd.remove(actor); return; } if (!actor.visible && c.free.includes(it)) return; actor.visible = false; c.free.push(it); } };
    return it;
  }
  return {
    /** Grows when a model outside the level list arrives: time to replace placeholders. */
    get late(): number { return late; },
    get, load, copy, has: (n: string): boolean => models.has(n) || isStub(n),
    /** Create a crowd ahead, under the loading screen. */
    warm(name: string, kind: Kind): void { copy(name, kind).free(); },
    stats: () => ({ models: models.size, crowds: [...crowds.values()].reduce((n, l) => n + l.length, 0) }),
    dispose(): void { for (const l of crowds.values()) for (const c of l) view.removeCrowd(c.crowd); crowds.clear(); models.clear(); },
  };
}
