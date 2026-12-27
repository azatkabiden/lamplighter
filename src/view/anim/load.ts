// Load a model from public/models. The game server sends .bin already decompressed, the dev server doesn't: check the first bytes.
import { releaseModel, unpackModel, type Model } from '../render/model.ts';

const loaded = new Map<string, Promise<Model>>();
/** Model by name: 'hero/head', 'mobs/common/rustle'. A file isn't read twice. root: where the models folder is. */
export function loadModel(name: string, root = './models/'): Promise<Model> {
  let p = loaded.get(root + name);
  if (!p) loaded.set(root + name, (p = read(`${root}${name}.bin`).catch((e: unknown) => { loaded.delete(root + name); throw e; })));
  return p;
}
/** The hero in inventory outlives the place: forget their items but don't take their memory. */
const WORN = /^(hero|armor|melee|ranged|legend)\//;
/** Forget all but the named: past places' models don't pile up. Call once the previous place is closed: its models' memory is freed at once. */
export function keepModels(names: Iterable<string>, root = './models/'): void {
  const keep = new Set([...names].map((n) => root + n));
  for (const [key, model] of loaded) {
    if (keep.has(key)) continue;
    loaded.delete(key);
    if (!WORN.test(key.slice(root.length))) void model.then(releaseModel, () => {});
  }
}
async function read(url: string): Promise<Model> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`model ${url}: response ${r.status}`);
  const data = await r.arrayBuffer(), head = new Uint8Array(data, 0, 2);
  if (head[0] !== 0x1f || head[1] !== 0x8b) return unpackModel(data);
  return unpackModel(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}
