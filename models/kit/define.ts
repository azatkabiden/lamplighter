// Model passport: tells the build what to bake and which limits to check.
import { build, model, type Built, type BuildOptions, type Part } from './build.ts';
import type { V3 } from './math.ts';
import type { Bone } from '../../src/view/render/model.ts';

/** Triangle limit of the detailed rank per ARCHITECTURE and reasonable ones for the rest. */
export const LIMITS = { hero: 25000, small: 8000, normal: 10000, heavy: 20000, boss: 40000, weapon: 6000, tree: 9500, prop: 8000, house: 40000 } as const;
export type Kind = keyof typeof LIMITS;

export type Spec = {
  kind: Kind;
  /** Size in meters: [width x, height y, depth z] and tolerance. The check catches a model of the wrong height. */
  size: V3; slack?: number;
  /** Own triangle limit if stricter than the kind. */
  tris?: number;
  bones?: readonly Bone[];
  /** Spots in rest pose: grip, lantern flame, maw. */
  points?: Record<string, V3>;
  /** How far animations carry the model beyond its size, m. */
  reach?: number;
  options?: Omit<BuildOptions, 'bones'>;
  /** Rank 0 parts. For trees and small things more ranks come back: lod 1 middle, 2 far. */
  parts: (lod: number) => (Part | Part[])[];
  lods?: number;
};
export type Defined = Spec & { bake: () => { model: ReturnType<typeof model>['model']; issues: string[]; parts: Built['parts'] } };

/** Describe a model. File models/<folder>/<name>.model.ts exports it via export default. */
export function define(s: Spec): Defined {
  return {
    ...s,
    bake() {
      const builds = Array.from({ length: s.lods ?? 1 }, (_, i) => build(s.parts(i), { ...s.options, bones: s.bones }));
      return model(builds, { bones: s.bones, points: s.points, reach: s.reach });
    },
  };
}

/** Simple rank from the same parts: share of triangles for each, small bits from the skip list removed. The far crowd and shadows use it. */
export const simpler = (parts: readonly Part[], share: number, skip: readonly string[] = []): Part[] => parts.filter((p) => !p.name || !skip.includes(p.name)).map((p) => ({ ...p, h: p.h && p.h * 1.15, tris: p.tris && Math.max(16, Math.round(p.tris * share)), facets: p.facets && Math.max(12, Math.round(p.facets * share)) }));
