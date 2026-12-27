import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { test } from 'node:test';
import { parseSync } from 'vite';
import { forms, language, plural, speak, t } from '../core/text.ts';
import { choose } from './index.ts';
import { words } from './ru.ts';

const files = ['core', 'data', 'sim', 'ui', 'app', 'view'].flatMap((dir) => readdirSync(join('src', dir), { recursive: true, encoding: 'utf8' }).filter((f) => f.endsWith('.ts') && !f.endsWith('.test.ts')).map((f) => join('src', dir, f)));

type Node = { type: string; [key: string]: unknown };
const text = (n: unknown): string | null => { const it = n as { type?: string; value?: unknown } | undefined; return it?.type === 'Literal' && typeof it.value === 'string' ? it.value : null; };

/** Dictionary keys of every t('…'), t`…` and forms('…', '…') in a file. `loose`: calls whose text is not a plain literal. */
function keysOf(file: string): { keys: string[]; loose: string[] } {
  const code = readFileSync(file, 'utf8'), keys: string[] = [], loose: string[] = [];
  const walk = (n: unknown): void => {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) { n.forEach(walk); return; }
    const it = n as Node, name = ((it.callee ?? it.tag) as { name?: string } | undefined)?.name;
    if (it.type === 'TaggedTemplateExpression' && name === 't') {
      const parts = (it.quasi as { quasis: { value: { cooked: string } }[] }).quasis.map((q) => q.value.cooked);
      keys.push(parts.reduce((all, part, i) => `${all}{${i - 1}}${part}`));
    }
    if (it.type === 'CallExpression' && (name === 't' || name === 'forms')) {
      const args = it.arguments as unknown[], [a, b] = [text(args[0]), text(args[1])];
      if (a === null || (args.length > 1 && b === null)) loose.push(`${file}: ${code.slice(it.start as number, it.end as number).slice(0, 90)}`);
      else keys.push(name === 'forms' ? `${a}|${b}` : b ? `${a}#${b}` : a);
    }
    for (const k in it) if (typeof it[k] === 'object') walk(it[k]);
  };
  walk(parseSync(file, code).program);
  return { keys, loose };
}

/** Every module that a file loads before its own first line runs. */
function reach(file: string, seen = new Set<string>()): Set<string> {
  if (seen.has(file)) return seen;
  seen.add(file);
  for (const m of readFileSync(file, 'utf8').matchAll(/^(?:import|export)\s+(?!type\b)[^;]*?from '(\.[^']+)'/gm)) {
    if (m[1]!.endsWith('.ts')) reach(resolve(dirname(file), m[1]!), seen);
  }
  return seen;
}

test('the language is chosen before any module with player text loads', () => {
  const early = [...reach(resolve('src/app/main.ts'))].map((it) => it.slice(process.cwd().length + 1));
  assert.ok(early.length > 5);
  assert.deepEqual(early.filter((it) => /^src\/(data|sim|ui|view|world)\//.test(it)), []);
});

test('every text of the game has a Russian translation, the dictionary has nothing extra', () => {
  const found = files.filter((f) => f !== join('src', 'core', 'text.ts')).map(keysOf), used = new Set(found.flatMap((f) => f.keys));
  assert.ok(used.size > 1500, `${used.size} texts found`);
  assert.deepEqual([...used].filter((k) => !(k in words)), [], 'no translation');
  assert.deepEqual(Object.keys(words).filter((k) => !used.has(k)), [], 'not used in the code');
  assert.deepEqual(found.flatMap((f) => f.loose), [], 'the text must be a plain string, or it cannot be found');
});

test('a translation keeps the values and is really Russian', () => {
  const holes = (s: string): string => [...new Set(s.match(/\{\d\}/g))].sort().join();
  for (const [key, ru] of Object.entries(words)) {
    assert.equal(holes(ru), holes(key), key);
    if (key.includes('|')) assert.equal(ru.split('|').length, 3, `${key}: Russian has three forms`);
  }
});

test('the first launch takes the system language, the choice and old players keep theirs', () => {
  const store = (all: Record<string, unknown>) => ({ get: (s: string) => all[s] });
  assert.equal(choose(null, ['ru-RU', 'en']), 'ru');
  assert.equal(choose(store({}), ['de-DE', 'ru']), 'en');
  assert.equal(choose(store({ game: { lang: 'en' } }), ['ru']), 'en');
  assert.equal(choose(store({ game: { lang: 'xx' }, sound: {} }), ['en']), 'ru', 'settings from version 1.0, which had only Russian');
});

test('values, meanings and word forms in both languages', () => {
  try {
    assert.equal(`${language()} ${t`${2} of ${3}`} ${plural(1, forms('ember', 'embers'))} ${plural(5, forms('ember', 'embers'))}`, 'en 2 of 3 ember embers');
    speak('ru', { ...words, '{0} of {1}': '{0} из {1}', 'Open#test': 'Открыто' });
    assert.equal(t`${2} of ${3}`, '2 из 3');
    assert.equal(t('Open', 'test'), 'Открыто');
    assert.deepEqual([1, 3, 5, 11, 21, 1.5].map((n) => plural(n, forms('ember', 'embers'))), ['уголёк', 'уголька', 'угольков', 'угольков', 'уголёк', 'уголька']);
  } finally { speak('en'); }
});
