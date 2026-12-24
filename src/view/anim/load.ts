// Загрузка модели из public/models. Сервер игры отдаёт .bin уже распакованным, сервер разработки нет: смотрим на первые байты.
import { unpackModel, type Model } from '../render/model.ts';

const loaded = new Map<string, Promise<Model>>();
/** Модель по имени: 'hero/head', 'mobs/common/shoroh'. Второй раз файл не читается. root: где лежит папка models. */
export function loadModel(name: string, root = './models/'): Promise<Model> {
  let p = loaded.get(root + name);
  if (!p) loaded.set(root + name, (p = read(`${root}${name}.bin`).catch((e: unknown) => { loaded.delete(root + name); throw e; })));
  return p;
}
/** Забыть всё, кроме названного: модели прошлых мест не копятся. Кто ещё держит свою модель, тот с ней и остаётся. */
export function keepModels(names: Iterable<string>, root = './models/'): void {
  const keep = new Set([...names].map((n) => root + n));
  for (const key of loaded.keys()) if (!keep.has(key)) loaded.delete(key);
}
async function read(url: string): Promise<Model> {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`модель ${url}: ответ ${r.status}`);
  const data = await r.arrayBuffer(), head = new Uint8Array(data, 0, 2);
  if (head[0] !== 0x1f || head[1] !== 0x8b) return unpackModel(data);
  return unpackModel(await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
}
