// Проверка рендера на пробе: пределы кадра, каждый выключатель, теплота, смена сцены, «Авто», потеря контекста.
// node tools/perf/verify.ts [part=ночь|день|свет|жизнь] [proba=путь к собранному файлу]. Без part все части идут подряд, до двух минут.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { buildProbe } from './probe.ts';
import type { QUALITY, Quality, SIMPLIFY } from '../../src/view/render/quality.ts';
import { launch, root, serve } from './browser.ts';

type Page = { probe: ReturnType<typeof buildProbe>; open: (shot: number) => Promise<void>; QUALITY: typeof QUALITY; SIMPLIFY: typeof SIMPLIFY; OFF: Record<string, Partial<Quality>> };
type Result = { bad: string[]; shots: Record<string, string> };
const packed = process.argv.find((a) => a.startsWith('proba='))?.slice(6);
const only = process.argv.find((a) => a.startsWith('part='))?.slice(5) ?? '';
const w = 480, h = 270, query = `still=1&w=${w}&h=${h}`;
const { url, server } = await serve(), { browser, page, problems } = await launch(w, h);
page.on('console', (m) => { if (m.type() === 'log') console.log(m.text()); });
try {
  await page.goto(packed ? `${pathToFileURL(resolve(packed))}?${query}` : `${url}/dev/render.html?${query}`);
  await page.waitForFunction(() => (window as unknown as { __probe?: Page }).__probe, null, { timeout: 60000 });
  const r = await page.evaluate(async (only): Promise<Result> => {
    const P = (window as unknown as { __probe: Page }).__probe, bad: string[] = [], shots: Record<string, string> = {};
    const canvas = document.querySelector('canvas')!, flat = new OffscreenCanvas(canvas.width, canvas.height).getContext('2d', { willReadFrequently: true })!;
    const must = (ok: boolean, text: string): void => { if (ok) console.log('✓ ' + text); else { console.log('✗ ' + text); bad.push(text); } };
    const grab = (name = ''): Uint8ClampedArray => {
      P.probe.frame(1);
      flat.drawImage(canvas, 0, 0);
      if (name) shots[name] = canvas.toDataURL('image/png');
      return flat.getImageData(0, 0, canvas.width, canvas.height).data;
    };
    const differ = (a: Uint8ClampedArray, b: Uint8ClampedArray): number => { let s = 0; for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]); return s / a.length; };
    const mean = (a: Uint8ClampedArray): number => { let s = 0; for (let i = 0; i < a.length; i += 4) s += a[i] + a[i + 1] + a[i + 2]; return s / a.length; };

    const wants = (part: string): boolean => !only || only === part;
    for (const shot of [0, 1]) {
      if (!wants(['ночь', 'день'][shot])) continue;
      await P.open(shot);
      P.probe.setCrowd(40);
      grab();
      const s = P.probe.view.stats();
      must(s.calls <= 250, `кадр ${shot}, толпа 40: вызовов ${s.calls} из 250`);
      must(s.triangles <= 1.2e6, `кадр ${shot}, толпа 40: треугольников ${Math.round(s.triangles / 1000)} тыс. из 1200, в тенях ещё ${Math.round(s.shadowTriangles / 1000)}`);
      P.probe.setCrowd(0);
      const full = grab(), high = P.QUALITY.high;
      const all: [string, Quality][] = [['Среднее', P.QUALITY.medium], ['Низкое', P.QUALITY.low], ...P.SIMPLIFY.map((x): [string, Quality] => [x.name, { ...high, ...x.set(high) }]), ...Object.entries(P.OFF).map(([k, v]): [string, Quality] => [k, { ...high, ...v }])];
      for (const [name, q] of all) {
        P.probe.view.setQuality(q);
        const d = differ(full, grab());
        must(d > 0 && d < 12, `кадр ${shot}, ${name}: отличие от Высокого ${d.toFixed(2)} из 255`);
      }
      P.probe.view.setQuality(high);
      must(differ(full, grab()) < 0.05, `кадр ${shot}: возврат к Высокому даёт тот же кадр`);
    }

    if (wants('свет') || wants('жизнь')) await P.open(1);
    if (wants('свет')) {
    const light: number[] = [];
    for (let i = 0; i <= 4; i++) { P.probe.warm(i / 4); for (let k = 0; k < 4; k++) P.probe.frame(1); light.push(mean(grab(`warm-${i / 4}`))); }
    must(light.every((x, i) => !i || x > light[i - 1]), 'от холода к теплу кадр светлеет ровно: ' + light.map((x) => x.toFixed(0)).join(' '));

    const v = P.probe.view, solid = grab(), calls = v.stats().calls;
    v.setFade([{ id: 0, opacity: 0.25 }, { id: 1, opacity: 0.25 }, { id: 1003, opacity: 0.25 }, { id: 2009, opacity: 0.6 }]);
    const thin = differ(solid, grab('fade')), more = v.stats().calls - calls;
    must(thin > 0.5 && thin < 15 && more <= 12, `прозрачные преграды: отличие ${thin.toFixed(2)}, вызовов больше на ${more}`);
    v.setFade([]);
    must(differ(solid, grab()) < 0.05, 'преграды вернулись без следа');
    }
    if (!wants('жизнь')) return { bad, shots };

    const { view, camera, home, focus } = P.probe, full = [canvas.width, canvas.height] as const, rebuilds = view.sunRebuilds, at = focus.clone();
    // первый проход заливает то, чего ещё не было в кадре, второй не должен добавить ничего
    const walk = (): { textures: number; geometries: number } => { for (let i = 0; i < 6; i++) { camera.position.x = home.x + i; focus.x = at.x + i; P.probe.frame(1); } return { ...view.renderer.info.memory }; };
    view.resize(160, 90);
    const before = walk(), after = walk();
    must(after.textures === before.textures && after.geometries === before.geometries, `проход 5 м туда и обратно: текстур ${after.textures}, сеток ${after.geometries}, тень солнца построена заново ${view.sunRebuilds - rebuilds} раза`);
    camera.position.copy(home);
    focus.copy(at);
    view.resize(...full);
    for (let i = 0; i < 6; i++) P.probe.frame(1);

    const seen = grab(), gl = view.renderer.getContext(), ext = gl.getExtension('WEBGL_lose_context')!;
    const once = (name: string): Promise<void> => new Promise((ok) => { canvas.addEventListener(name, () => setTimeout(ok, 50), { once: true }); });
    for (let i = 0; i < 2; i++) {
      const lost = once('webglcontextlost');
      ext.loseContext();
      await lost;
      P.probe.frame(1);
      const back = once('webglcontextrestored');
      ext.restoreContext();
      await back;
      const d = differ(seen, grab(i ? 'restored' : ''));
      must(d < 0.05, `потеря контекста ${i + 1}: отличие после возврата ${d.toFixed(3)}`);
    }
    view.resize(160, 90);
    const auto = await view.auto(() => P.probe.frame(1));
    must(view.quality === P.QUALITY[auto.level] && Object.keys(auto.ms).length > 0, `«Авто» выбрало и включило ${auto.level}: ${Object.entries(auto.ms).map(([k, t]) => `${k} ${t.toFixed(0)} мс`).join(', ')}`);
    await P.open(0);
    must(gl.getError() === 0, 'после возврата и смены сцены ошибок WebGL нет');
    return { bad, shots };
  }, only);
  const dir = join(root, 'shots/T02/verify');
  mkdirSync(dir, { recursive: true });
  for (const [name, png] of Object.entries(r.shots)) writeFileSync(join(dir, name + '.png'), Buffer.from(png.split(',')[1], 'base64'));
  // Three сам сообщает о потере контекста, а чтение пикселей нужно самой проверке
  const real = problems.filter((t) => !/GPU stall due to ReadPixels|Context Lost|Context Restored|context lost/i.test(t));
  if (real.length) console.log(real.slice(0, 6).join('\n').slice(0, 5000));
  if (r.bad.length || real.length) process.exitCode = 1; else console.log('предупреждений в консоли нет');
} finally {
  await browser.close();
  await server.close();
}
