import type { Module } from '../core/api.ts';
import { abyss } from './abyss/index.ts';
import { ai } from './ai/index.ts';
import { artifacts } from './artifacts/index.ts';
import { boss } from './boss/index.ts';
import { campaign } from './campaign/index.ts';
import { combat } from './combat/index.ts';
import { difficulty } from './difficulty/index.ts';
import { elite } from './elite/index.ts';
import { enchants } from './enchants/index.ts';
import { hero } from './hero/index.ts';
import { level } from './level/index.ts';
import { loot } from './loot/index.ts';
import { melee } from './melee/index.ts';
import { meta } from './meta/index.ts';
import { nav } from './nav/index.ts';
import { ranged } from './ranged/index.ts';
import { trials } from './trials/index.ts';

/** Order within a phase and order of event delivery. */
export const modules: Module[] = [
  level, combat, hero, enchants, melee, ranged, artifacts, ai, difficulty, elite, boss, nav, loot, campaign, abyss, trials, meta,
] as Module[];
