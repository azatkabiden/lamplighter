import type { World5 } from '../../core/types.ts';
import type { ViewContent } from './types.ts';
import { look as mobsCommon } from '../mobs/common/index.ts';
import { look as mobsForest } from '../mobs/forest/index.ts';
import { look as mobsSwamp } from '../mobs/swamp/index.ts';
import { look as mobsMines } from '../mobs/mines/index.ts';
import { look as mobsPass } from '../mobs/pass/index.ts';
import { look as mobsCity } from '../mobs/city/index.ts';
import { look as bossStump } from '../boss/stump/index.ts';
import { look as bossToad } from '../boss/toad/index.ts';
import { look as bossDrill } from '../boss/drill/index.ts';
import { look as bossOwl } from '../boss/owl/index.ts';
import { look as bossSnuffer } from '../boss/snuffer/index.ts';
import { look as worldsForest } from '../worlds/forest/index.ts';
import { look as worldsSwamp } from '../worlds/swamp/index.ts';
import { look as worldsMines } from '../worlds/mines/index.ts';
import { look as worldsPass } from '../worlds/pass/index.ts';
import { look as worldsCity } from '../worlds/city/index.ts';
import { look as worldsAbyss } from '../worlds/abyss/index.ts';
import { look as melee } from '../melee/index.ts';
import { look as ranged } from '../ranged/index.ts';
import { look as armor } from '../armor/index.ts';
import { look as artifacts } from '../artifacts/index.ts';
import { look as legendMelee } from '../legend/melee/index.ts';
import { look as legendRanged } from '../legend/ranged/index.ts';
import { look as legendArmor } from '../legend/armor/index.ts';
import { look as camp } from '../camp/index.ts';
import { look as decor } from '../decor/index.ts';

/** Content look folders. Empty ones await their tickets, the list needn't change. With equal keys the lower one wins. */
export const content: readonly ViewContent[] = [
  mobsCommon,
  mobsForest,
  mobsSwamp,
  mobsMines,
  mobsPass,
  mobsCity,
  bossStump,
  bossToad,
  bossDrill,
  bossOwl,
  bossSnuffer,
  worldsForest,
  worldsSwamp,
  worldsMines,
  worldsPass,
  worldsCity,
  worldsAbyss,
  melee,
  ranged,
  armor,
  artifacts,
  legendMelee,
  legendRanged,
  legendArmor,
  camp,
  decor,
];

/** Folders of one world and boss: the level doesn't load others' models. */
export const WORLD_OF: ReadonlyMap<ViewContent, World5> = new Map([[mobsForest, 'forest'], [worldsForest, 'forest'], [mobsSwamp, 'swamp'], [worldsSwamp, 'swamp'], [mobsMines, 'mines'], [worldsMines, 'mines'], [mobsPass, 'pass'], [worldsPass, 'pass'], [mobsCity, 'city'], [worldsCity, 'city']]);
export const BOSS_OF: ReadonlyMap<ViewContent, string> = new Map([[bossStump, 'stump'], [bossToad, 'toad'], [bossDrill, 'drill'], [bossOwl, 'owl'], [bossSnuffer, 'snuffer']]);
