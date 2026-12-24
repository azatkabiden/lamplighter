// Полнота и сведение: у каждого события игры есть звук, предупреждения громче всего прочего, ничего не режет и не гудит.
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
/** Материалы удара: это не имя звука, а его середина. */
const MATERIALS = ['bark', 'stone', 'ice', 'cloth', 'metal'];
/** guard.swing звучит запасным замахом тяжёлого, у хора удар в такт уже спет. */
const SPARE = ['windup.guard.swing', 'windup.hor.beat'];
/** Кот отвечает мурчанием прямо в app. */
const SILENT = /^(camp\.cat\.)/;

test('таблицы событий ведут к живым звукам', () => {
  assert.deepEqual(Object.entries(sounds).filter(([, id]) => !catalog.has(id) && !MATERIALS.includes(id)), []);
});
test('у каждой атаки, врага, артефакта и элитной есть голос', () => {
  assert.deepEqual(missing(Object.keys(data.attacks).map((k) => `windup.${k}`)).filter((k) => !SPARE.includes(k)), []);
  for (const kind of ['foes', 'guards', 'bosses'] as const) assert.deepEqual(missing(Object.keys(data[kind]).flatMap((k) => [`voice.${k}`, `kill.${k}`])), []);
  assert.deepEqual(missing(Object.keys(data.artifacts).map((k) => `artifact.${k}`)), []);
  assert.deepEqual(missing(['grass', 'stone', 'snow', 'mud', 'water', 'wood'].map((k) => `step.${k}`)), []);
});
test('каждый знак, о котором говорит sim, слышен', () => {
  const lines = execFileSync('grep', ['-rhoE', "emit\\('cue', \\{ id: '[a-z.-]+'", 'src/sim', '--include=*.ts', '--exclude=*.test.ts', '--exclude=proving.ts', '--exclude-dir=examples'], { encoding: 'utf8' });
  const ids = [...new Set([...lines.matchAll(/id: '([a-z.-]+)'/g)].map((m) => m[1]))];
  assert(ids.length > 20);
  assert.deepEqual(missing(ids.filter((id) => !SILENT.test(id)).map((id) => `cue.${id}`)), []);
});
test('громкость, резкость, гул и края каждого звука', () => {
  let quiet = 0, loud = -99;
  for (const [id, s] of catalog) {
    const r = report(s.patch.render(1, s.peak, undefined, spanOf(id, s)), rate);
    // Предупреждения на голос ниже: их поддерживает вид, поэтому нижнюю черту держат только боевые.
    if (s.priority === 3 && s.bus === 'combat') quiet = Math.min(quiet, r.lufs); else if (s.priority < 3) loud = Math.max(loud, r.lufs);
    assert(r.peak <= -3, `${id}: пик ${r.peak}`);
    assert(r.harsh + r.air < 0.33, `${id}: режет, ${(100 * (r.harsh + r.air)).toFixed(0)} % выше 2 кГц`);
    assert(r.low < 0.3, `${id}: гудит, ${(100 * r.low).toFixed(0)} % ниже 80 Гц`);
    assert(r.head < 0.02 && r.end < 0.02, `${id}: щелчок на краю`);
  }
  assert(quiet > loud, `предупреждение ${quiet.toFixed(1)}, прочее до ${loud.toFixed(1)} LUFS`);
});
