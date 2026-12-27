// Mixes game scenes and themes offline and measures them. node tools/audio/listen.ts <folder> [name…]: without names all scenes.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { open, serve } from '../browser.ts';
import { integrated, loudness } from './measure.ts';

const RATE = 44100, [dir, ...only] = process.argv.slice(2);
const forest = [[0, 'calm'], [16, 'alert'], [24, 'combat'], [40, 'boss'], [48, 'calm']];
const tune = (theme: string, options = {}, bars = 66): [string, unknown[]] => ['tune', [theme, bars, options]];
const boss = ['scene=boss.toad', 'diff=dusk', 'bot=medium', 'seed=3'];
const blows = ['bark', 'stone', 'ice', 'cloth', 'metal'].map((m) => `hit.sword.${m}.light`).concat(['daggers', 'gloves', 'spear', 'axe', 'censer', 'scythe', 'hammer'].map((w) => `hit.${w}.bark.heavy`), 'hit.hammer.stone.crit', '', ['grass', 'wood', 'stone', 'snow', 'mud', 'water'].flatMap((g) => [`step.${g}`, `step.${g}`]), '', 'heavy.windup', 'icepick.second', 'owl.cross.windup', 'overseer.whistle');
export const jobs: Record<string, [string, unknown[]]> = {
  camp: ['scene', [['scene=camp', 'bot=medium', 'seed=5'], 28]],
  talk: ['scene', [['scene=camp', 'bot=medium', 'seed=5'], 20, { talk: 8, mute: ['combat', 'ui', 'voices', 'ambient'] }]],
  forest: ['scene', [['scene=1-1', 'bot=medium', 'seed=7'], 28, { fight: true }]],
  boss: ['scene', [boss, 28]],
  crowd: ['scene', [boss, 20, { crowd: 40 }]],
  'crowd-music': ['scene', [boss, 20, { crowd: 40, mute: ['combat', 'ui', 'voices', 'ambient'] }]],
  'crowd-sfx': ['scene', [boss, 20, { crowd: 40, mute: ['music'] }]],
  blows: ['parade', [blows, 0.75]],
  ...Object.fromEntries(['camp', 'marsh', 'mine', 'pass', 'city', 'abyss', 'stump', 'toad', 'drill', 'owl', 'snuffer', 'finale', 'credits'].map((t) => [`t-${t}`, tune(t)])),
  't-forest': tune('forest'), 't-moods': tune('forest', { moods: forest }, 60),
};
mkdirSync(dir, { recursive: true });
const server = await serve(), names = only.length ? only : Object.keys(jobs), queue = [...names];
const { browser } = await open();
try {
  await Promise.all([0, 1, 2].map(async () => {
    for (let name = queue.shift(); name; name = queue.shift()) {
      const page = await browser.newPage(), from = performance.now();
      page.on('pageerror', (e) => console.log(name, 'error', e.message));
      await page.route('**/blank.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><script type="module" src="/tools/audio/stage.ts"></script>' }));
      await page.goto(`${server.url}/blank.html`);
      await page.waitForFunction('window.stage');
      const [kind, args] = jobs[name], got = await page.evaluate(`stage.${kind}(...${JSON.stringify(args)})`) as { pcm: string } & Record<string, unknown>;
      await page.close();
      const raw = Buffer.from(got.pcm, 'base64'), pcm = new Int16Array(raw.buffer, raw.byteOffset, raw.length / 2);
      const sides = [0, 1].map((c) => Float32Array.from({ length: pcm.length / 2 }, (_, i) => pcm[i * 2 + c] / 32768));
      const peak = sides.reduce((m, x) => x.reduce((a, v) => Math.max(a, Math.abs(v)), m), 0), short = loudness(sides, RATE, 3, 1);
      const { pcm: _, starts: __, ...rest } = got;
      const flat = sides.reduce((n, x) => n + x.reduce((a, v) => a + (Math.abs(v) > 0.86 ? 1 : 0), 0), 0);
      const row = { lufs: +integrated(loudness(sides, RATE)).toFixed(1), peak: +(20 * Math.log10(peak)).toFixed(1), top: +Math.max(...short).toFixed(1), flat, ...rest, short: short.map((v) => +v.toFixed(1)) };
      writeFileSync(join(dir, `${name}.json`), JSON.stringify(row));
      const head = Buffer.alloc(44);
      head.write('RIFF', 0); head.writeUInt32LE(36 + raw.length, 4); head.write('WAVEfmt ', 8); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(2, 22); head.writeUInt32LE(RATE, 24); head.writeUInt32LE(RATE * 4, 28); head.writeUInt16LE(4, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(raw.length, 40);
      writeFileSync(join(dir, `${name}.wav`), Buffer.concat([head, raw]));
      const { short: s, ...line } = row;
      console.log(name.padEnd(12), JSON.stringify(line), `${((performance.now() - from) / 1000).toFixed(0)} s`);
    }
  }));
} finally { await browser.close(); await server.close(); }
