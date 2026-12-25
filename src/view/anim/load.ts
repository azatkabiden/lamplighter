// Загрузка модели из public/models. Сервер игры отдаёт .bin уже распакованным, сервер разработки нет: смотрим на первые байты.
import { releaseModel, unpackModel, type Model } from '../render/model.ts';
import { thinModel } from '../render/thin.ts';

const loaded = new Map<string, Promise<Model>>();
/** Модель по имени: 'hero/head', 'mobs/common/shoroh'. Второй раз файл не читается. root: где лежит папка models. */
export function loadModel(name: string, root = './models/'): Promise<Model> {
  let p = loaded.get(root + name);
  if (!p) loaded.set(root + name, (p = read(`${root}${name}.bin`).then((m) => thinModel(name, m)).catch((e: unknown) => { loaded.delete(root + name); throw e; })));
  return p;
}
/** Герой в инвентаре живёт дольше места: его вещи забываем, но память у них не отнимаем. */
const WORN = /^(hero|armor|melee|ranged|legend)\//;
/** Забыть всё, кроме названного: модели прошлых мест не копятся. Звать, когда прежнее место уже закрыто: память его моделей отдаётся сразу. */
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
  if (!r.ok) throw new Error(`модель ${url}: ответ ${r.status}`);
  const data = await r.arrayBuffer(), head = new Uint8Array(data, 0, 2);
  if (head[0] !== 0x1f || head[1] !== 0x8b) return unpackModel(data);
  return unpackModel(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}
