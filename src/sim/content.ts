import type { Content } from '../core/api.ts';
import { content as aiCommon } from './ai/common/index.ts';
import { content as mobsForest } from './mobs/forest/index.ts';
import { content as mobsSwamp } from './mobs/swamp/index.ts';
import { content as mobsMines } from './mobs/mines/index.ts';
import { content as mobsPass } from './mobs/pass/index.ts';
import { content as mobsCity } from './mobs/city/index.ts';
import { content as worldsForest } from './worlds/forest/index.ts';
import { content as worldsSwamp } from './worlds/swamp/index.ts';
import { content as worldsMines } from './worlds/mines/index.ts';
import { content as worldsPass } from './worlds/pass/index.ts';
import { content as worldsCity } from './worlds/city/index.ts';
import { content as bossStump } from './boss/stump/index.ts';
import { content as bossToad } from './boss/toad/index.ts';
import { content as bossDrill } from './boss/drill/index.ts';
import { content as bossOwl } from './boss/owl/index.ts';
import { content as bossSnuffer } from './boss/snuffer/index.ts';
import { content as legendMelee } from './legend/melee/index.ts';
import { content as legendRanged } from './legend/ranged/index.ts';
import { content as legendArmor } from './legend/armor/index.ts';
import { content as camp } from './camp/index.ts';
import { content as decor } from './decor/index.ts';
import { content as difficulty } from './difficulty/index.ts';

/** Папки содержимого. Пустые ждут своих тикетов, список менять не нужно. */
export const content: Content[] = [
  aiCommon,
  mobsForest,
  mobsSwamp,
  mobsMines,
  mobsPass,
  mobsCity,
  worldsForest,
  worldsSwamp,
  worldsMines,
  worldsPass,
  worldsCity,
  bossStump,
  bossToad,
  bossDrill,
  bossOwl,
  bossSnuffer,
  legendMelee,
  legendRanged,
  legendArmor,
  camp,
  decor,
  difficulty,
];
