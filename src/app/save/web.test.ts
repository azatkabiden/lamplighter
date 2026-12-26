// Сохранения игры на сайте: настоящий IndexedDB в настоящем браузере.
import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import type { Page } from 'playwright-core';
import { open, serve } from '../../../tools/browser.ts';

let page: Page, stop = async (): Promise<void> => {};
before(async () => {
  const server = await serve(), o = await open(400, 300);
  page = o.page; stop = async () => { await o.browser.close(); await server.close(); };
  await page.route('**/blank', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' }));
  await page.goto(`${server.url}/blank`);
});
after(() => stop());

test('сайт: текущее сохранение и три копии переживают перезагрузку страницы', async () => {
  const read = () => page.evaluate(async () => { const { webHost } = await import('/src/app/host.ts' as string), h = webHost(); return { list: await Promise.all([0, 1, 2, 3].map((n) => h.load('slot1', n))), backups: (await h.backups('slot1')).map((b: { n: number }) => b.n) }; });
  await page.evaluate(async () => { const { webHost } = await import('/src/app/host.ts' as string), h = webHost(); await Promise.all([1, 2, 3, 4, 5].map((i) => h.save('slot1', `огонь ${i}`))); });
  await page.reload();
  assert.deepEqual(await read(), { list: ['огонь 5', 'огонь 4', 'огонь 3', 'огонь 2'], backups: [1, 2, 3] });
  await page.evaluate(async () => { const { webHost } = await import('/src/app/host.ts' as string); await webHost().remove('slot1'); });
  assert.deepEqual(await read(), { list: [null, null, null, null], backups: [] });
});

test('сайт: чужой ключ и лишний размер отвергаются тем же кодом, что у оболочек', async () => {
  const codes = await page.evaluate(async () => {
    const { webHost } = await import('/src/app/host.ts' as string), h = webHost(), code = (p: Promise<unknown>) => p.then(() => '', (e: { code: string }) => e.code);
    return [await code(h.save('../x', '')), await code(h.load('A')), await code(h.save('slot2', 'a'.repeat(8 * 1024 * 1024 + 1))), await h.load('slot2')];
  });
  assert.deepEqual(codes, ['badkey', 'badkey', 'toobig', null]);
});
