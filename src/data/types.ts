import type { Difficulty, Rarity, Weight, World5 } from '../core/types.ts';

/** Строки таблиц из docs. Проценты записаны долями: 0.15 значит 15%. Углы в радианах, время в секундах. */

/** Хват по GRIP: где держать и куда смотрит вещь. Нужен только картинке. */
export interface Grip { type: 'one' | 'two' | 'bow' | 'pair' | 'hoop'; at: [number, number, number]; axis: [number, number, number]; radius: number; second?: [number, number, number] }

export interface MeleeHit { damage: number; time: number; reach: number; arc: number; shape: 'sector' | 'line' | 'circle' }
export interface MeleeFamily { id: string; name: string; hits: MeleeHit[]; /** Доля времени удара до касания. */ touch: number; /** Скорость ходьбы во время удара. */ walk: number; grip?: Grip }
export interface RangedFamily {
  id: string; name: string;
  mode: 'shot' | 'draw' | 'burst' | 'lob' | 'beam' | 'disc';
  damage: number; drawnDamage: number; time: number; drawTime: number; burst: number;
  ammo: number; ammoPerSwing: number; speed: number; range: number; spread: number; spreadMoving: number; area: number;
  grip?: Grip;
}
export interface ArmorKit { id: string; name: string; health: number; move: number }
/** family — семейство оружия или комплект. difficulty — с какой сложности падает. */
export interface Legend { id: string; name: string; slot: 'melee' | 'ranged' | 'armor'; family: string; difficulty: Difficulty; about: string; joke: string; numbers: Record<string, number> }
export interface ArtifactDef { id: string; name: string; cooldown: number; about: string; joke: string; numbers: Record<string, number> }
export interface CharmDef { id: string; name: string; slot: 'melee' | 'ranged' | 'armor'; /** Числа по ступеням 1, 2, 3. */ levels: Record<string, [number, number, number]>; about: string }
export interface LensDef { id: string; name: string; boss: string; damage: number; push: number; about: string; numbers: Record<string, number> }
export interface PotionDef { id: string; name: string; heal: number; time: number; about: string; numbers: Record<string, number> }

export interface FoeDef {
  id: string; name: string; world: World5 | 'all'; weight: Weight;
  hp: number; damage: number; speed: number; r: number;
  /** id атак в реестре attacks. */
  attacks: string[];
  about: string; weakness: string; numbers: Record<string, number>;
}
export interface GuardDef { id: string; name: string; base: string; level: string; hp: number; r: number; attacks: string[]; about: string }
export interface BossDef { id: string; name: string; level: string; hp: number; r: number; light: number; heavy: number; arena: number; intro: string }
export interface EliteDef { id: string; name: string; from: Difficulty; bossAllowed: boolean; forbids: string[]; about: string; numbers: Record<string, number> }
export interface ConditionDef { id: string; name: string; forbids: string[]; about: string; numbers: Record<string, number> }
export interface LevelDef { id: string; name: string; world: World5; power: Record<Difficulty, number>; pieces: string[]; special: string; guard: string; boss: string; rescue: string }
export interface AchievementDef { id: string; name: string; group: string; about: string; goal: number; counter: string; star: boolean }
export interface DecorDef { id: string; name: string; price: number; about: string }

/** Кусок карты: точки в метрах от левого верхнего угла. Поворот и отражение делает генератор. */
export interface PieceDef {
  id: string; world: World5; role: 'fight' | 'passage' | 'fork' | 'special' | 'arena'; w: number; d: number;
  exits: { x: number; z: number; side: 'n' | 'e' | 's' | 'w'; width: number }[];
  /** Отрезки [x, z, x2, z2, толщина]; low — низкая, снаряды и взгляд проходят. */
  walls: { at: [number, number, number, number, number]; low?: boolean }[];
  grounds: { kind: string; at: [number, number, number, number]; face?: number; level?: number }[];
  layouts: PieceLayout[];
}
export interface PieceLayout { spots: { kind: string; x: number; z: number; face?: number; tags?: string[] }[] }

export interface GameData {
  melee: Record<string, MeleeFamily>; ranged: Record<string, RangedFamily>; armor: Record<string, ArmorKit>;
  legends: Record<string, Legend>; artifacts: Record<string, ArtifactDef>; charms: Record<string, CharmDef>;
  lenses: Record<string, LensDef>; potions: Record<string, PotionDef>;
  foes: Record<string, FoeDef>; guards: Record<string, GuardDef>; bosses: Record<string, BossDef>;
  elites: Record<string, EliteDef>; conditions: Record<string, ConditionDef>; levels: Record<string, LevelDef>;
  achievements: Record<string, AchievementDef>; decor: Record<string, DecorDef>;
  pieces: Record<string, PieceDef>;
  text: Record<string, string>;
}
export type RarityTable = Record<Rarity, number>;
