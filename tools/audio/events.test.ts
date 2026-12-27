// Completeness and mix: every game event has a sound, warnings louder than all else, nothing clips or hums.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { test } from 'node:test';
import { addContent } from '../../src/audio/content.ts';
import { catalog, spanOf } from '../../src/audio/sfx/catalog.ts';
import { rate } from '../../src/audio/sfx/synth.ts';
import { data } from '../../src/data/index.ts';
import { sounds } from '../../src/view/stage/book.ts';
import { report } from './measure.ts';

addContent();
const has = (key: string): boolean => catalog.has(sounds[key] ?? key);
const missing = (keys: string[]): string[] => keys.filter((k) => !has(k));
/** Hit materials: not a sound name but its middle part. */
const MATERIALS = ['bark', 'stone', 'ice', 'cloth', 'metal'];
/** guard.swing sounds as the heavy's spare windup, the choir's beat hit is already sung. */
const SPARE = ['windup.guard.swing', 'windup.choir.beat'];
/** The cat answers with a purr right in app. */
const SILENT = /^(camp\.cat\.)/;

test('event tables lead to live sounds', () => {
  assert.deepEqual(Object.entries(sounds).filter(([, id]) => !catalog.has(id) && !MATERIALS.includes(id)), []);
});
test('every attack, foe, artifact and elite has a voice', () => {
  assert.deepEqual(missing(Object.keys(data.attacks).map((k) => `windup.${k}`)).filter((k) => !SPARE.includes(k)), []);
  for (const kind of ['foes', 'guards', 'bosses'] as const) assert.deepEqual(missing(Object.keys(data[kind]).flatMap((k) => [`voice.${k}`, `kill.${k}`])), []);
  assert.deepEqual(missing(Object.keys(data.artifacts).map((k) => `artifact.${k}`)), []);
  assert.deepEqual(missing(['grass', 'stone', 'snow', 'mud', 'water', 'wood'].map((k) => `step.${k}`)), []);
});
test('every cue the sim speaks of is audible', () => {
  const lines = execFileSync('grep', ['-rhoE', "emit\\('cue', \\{ id: '[a-z.-]+'", 'src/sim', '--include=*.ts', '--exclude=*.test.ts', '--exclude=proving.ts', '--exclude-dir=examples'], { encoding: 'utf8' });
  const ids = [...new Set([...lines.matchAll(/id: '([a-z.-]+)'/g)].map((m) => m[1]))];
  assert(ids.length > 20);
  assert.deepEqual(missing(ids.filter((id) => !SILENT.test(id)).map((id) => `cue.${id}`)), []);
});
test('loudness, harshness, hum and edges of every sound', () => {
  let quiet = 0, loud = -99;
  for (const [id, s] of catalog) {
    const r = report(s.patch.render(1, s.peak, undefined, spanOf(id, s)), rate);
    // Warnings lower per voice: the look supports them, so only combat ones hold the lower bound.
    if (s.priority === 3 && s.bus === 'combat') quiet = Math.min(quiet, r.lufs); else if (s.priority < 3) loud = Math.max(loud, r.lufs);
    assert(r.peak <= -3, `${id}: peak ${r.peak}`);
    assert(r.harsh + r.air < 0.33, `${id}: harsh, ${(100 * (r.harsh + r.air)).toFixed(0)}% above 2 kHz`);
    assert(r.low < 0.3, `${id}: hums, ${(100 * r.low).toFixed(0)}% below 80 Hz`);
    assert(r.head < 0.02 && r.end < 0.02, `${id}: click at the edge`);
  }
  assert(quiet > loud, `warning ${quiet.toFixed(1)}, others up to ${loud.toFixed(1)} LUFS`);
});
