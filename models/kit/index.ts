// Набор для моделей. Как им пользоваться: docs/MODELS.md. Образцы: models/forest, models/melee, models/mobs.
export * from './math.ts';
export * from './sdf.ts';
export * from './sheet.ts';
export * from './cloth.ts';
export * from './shapes.ts';
export { build, model, type Built, type BuildOptions, type Color, type MatName, type Part, type Skin } from './build.ts';
export { define, simpler, type Kind, type Spec } from './define.ts';
