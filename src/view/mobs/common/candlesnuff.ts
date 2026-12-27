// Candlesnuff: scurries, robe sweeping the ground. Spell: inhales, raises the staff and blows on the flames.
import { mobKind, type MobKind } from '../../anim/clips.ts';
import { skeleton } from '../../anim/skeleton.ts';
import type { Bone } from '../../render/model.ts';
import { both, calm, general, paws, sole, stride, type Clips } from './moves.ts';

const NAMES = ['body', 'hem', 'head', 'lips', 'hat', 'staff', 'cheek.L', 'cheek.R', 'arm.L', 'arm.R', 'fore.L', 'fore.R', 'leg.L', 'leg.R', 'foot.L', 'foot.R'], REST = calm('body', 'hem', 'head', 'lips', 'hat', 'staff', 'cheek*', 'arm*', 'fore*', 'leg*', 'foot*'), base = general(NAMES, { low: 0.16, far: 0.5 });
export const CANDLESNUFF: Clips = {
  ...base,
  // sleeps standing, hung on the staff; the staff arm doesn't curl
  sleep: { loop: true, keys: base.sleep.keys.map((k, i) => ({ ...k, body: [0.2, 0, -0.1, 0, i === 1 ? -0.05 : -0.07, 0, i === 1 ? 1 : 0.95], hat: [0.25, 0, -0.15], staff: [-0.2, 0, 0.1, 0, 0.06, 0], 'arm.R': [0, 0, 0], 'fore.R': [0, 0, 0] })) },
  stun: { loop: true, keys: base.stun.keys.map((k, i) => ({ ...k, hat: [0.5, 0, i < 2 ? 0.4 : -0.4], staff: [0.1, 0, i < 2 ? 0.25 : 0.1], 'arm.R': [0, 0, 0], 'fore.R': [0, 0, 0] })) },
  spawn: { ...base.spawn, keys: base.spawn.keys.map((k, i) => (i === 1 ? { ...k, body: [-0.12, 0, 0, 0, 0.02, 0, 1.08], hat: [-0.2, 0, 0, 0, 0.12, 0] } : k)) },
  // collapses into an empty robe: legs fold, hat covers, staff topples sideways
  death: { fade: 0.05, keys: [
    { at: -1, body: [-0.2, 0, 0, 0, 0.02, -0.05, 1.05], head: [-0.35, 0, 0], hat: [-0.2, 0, 0, 0, 0.1, 0], ...both('arm', [-0.9, 0, 0.6]), staff: [0, 0, 0] },
    { at: -0.35, body: [-0.3, 0.3, 0.1, 0, 0.05, -0.22, 1.06], head: [-0.4, 0.2, 0.1], hat: [-0.5, 0, 0.2, 0, 0.3, 0], ...both('arm', [-1.4, 0, 0.8]), staff: [0, 0, -0.5, -0.1, 0.05, 0] },
    { at: 0, body: [0.1, 0.45, 0.2, 0, -0.26, -0.32, 0.62], head: [0.3, 0.2, 0.2], hat: [0.1, 0, 0.1, 0, 0.12, 0], ...both('arm', [-0.4, 0, 0.7]), ...both('leg', [-0.5, 0, 0.3]), hem: [0, 0, 0, 0, 0, 0, 0.9], staff: [0.1, 0, -1.2, -0.15, -0.1, 0] },
    { at: 0.35, body: [0.06, 0.45, 0.18, 0, -0.24, -0.33, 0.68], hat: [0.25, 0, 0.15, 0, 0.02, 0], staff: [0.1, 0, -1.4, -0.15, -0.16, 0] },
    { at: 1, body: [0.16, 0.45, 0.22, 0, -0.32, -0.33, 0.52], head: [0.45, 0.2, 0.25], hat: [0.35, 0, 0.2, 0, -0.03, 0.04], ...both('arm', [-0.1, 0, 0.6]), staff: [0.1, 0, -1.4, -0.15, -0.14, 0] },
  ] },
  idle: { loop: true, keys: [
    { at: 0, body: [0.05, 0.06, 0.02], hem: [0, 0, 0], head: [0.04, 0.12, 0.04], hat: [0, 0, 0], lips: [0, 0, 0], staff: [0, 0, 0], ...both('cheek', [0, 0, 0]), ...both('arm', [0, 0, 0]), ...both('fore', [0, 0, 0]) },
    { at: 0.3, body: [0, 0, 0, 0, 0.014, 0, 1.03], hem: [0.03, 0.12, 0], head: [-0.06, 0, 0.02], hat: [0.12, 0, 0.06], lips: [0, 0, 0, 0, 0, -0.02], ...both('cheek', [0, 0, 0, 0.018, 0, 0.01]), 'arm.L': [-0.15, 0, 0.1], 'fore.L': [-0.25, 0.2, 0], staff: [0, 0, 0, 0, 0.02, 0] },
    { at: 0.55, body: [0.07, -0.06, -0.02, 0, -0.006, 0, 0.985], hem: [-0.02, 0, 0], head: [0.06, -0.14, -0.04], hat: [-0.1, 0, -0.05], lips: [0, 0, 0, 0, 0, 0.03], ...both('cheek', [0, 0, 0]), 'arm.L': [0.05, 0, 0.02], 'fore.L': [0, 0, 0], staff: [0, 0, 0] },
    { at: 0.8, body: [0.01, 0, 0, 0, 0.012, 0, 1.025], hem: [0.03, -0.12, 0], hat: [0.1, 0, 0], lips: [0, 0, 0, 0, 0, -0.01], staff: [0, 0, 0, 0, 0.015, 0] },
  ] },
  run: { loop: true, keys: stride({ swing: 0.5, lift: 0.035, lean: 0.16, roll: 0.08, arm: 0 }).map((k, i) => ({ ...k, hem: [-0.14, i < 2 ? 0.2 : -0.2, 0], head: [-0.1, 0, 0], hat: [i % 2 ? 0.2 : 0.05, 0, i < 2 ? 0.1 : -0.1], staff: [-0.12, 0, 0, 0, i % 2 ? 0.07 : 0.03, i < 2 ? 0.04 : -0.04], 'arm.R': [0, 0, 0], 'fore.R': [-0.05, 0, 0] })) },
  'candlesnuff.thread': { fade: 0.1, keys: [
    { at: -1, ...REST },
    { at: -0.5, body: [-0.16, -0.2, 0, 0, 0.02, -0.06, 1.06], head: [-0.3, 0.25, 0], hat: [0.35, 0, 0], lips: [0, 0, 0, 0, 0, -0.03], ...both('cheek', [0, 0, 0, 0.045, 0, 0.02, 0.88]), staff: [-0.1, 0, 0.04, 0.02, 0.24, 0.02], 'arm.R': [-0.5, 0, -0.15], 'fore.R': [-0.35, 0, 0], 'arm.L': [-0.5, 0, 0.5], 'fore.L': [-0.4, 0, 0] },
    { at: -0.12, body: [-0.24, -0.3, 0, 0, 0.03, -0.1, 1.1], head: [-0.4, 0.35, 0], hat: [0.5, 0, 0], lips: [0, 0, 0, 0, 0, -0.045], ...both('cheek', [0, 0, 0, 0.07, 0, 0.03, 0.8]), staff: [-0.14, 0, 0.06, 0.03, 0.34, 0.02], 'arm.R': [-0.72, 0, -0.2], 'arm.L': [-1, 0, 0.75] },
    { at: 0, body: [0.2, 0.12, 0, 0, -0.03, 0.06, 0.96], head: [0.12, -0.35, 0], hat: [-0.35, 0, 0], lips: [0, 0, 0, 0, 0, 0.07], ...both('cheek', [0, 0, 0, -0.02, 0, 0, 1.05]), hem: [0.2, 0, 0], staff: [0.18, 0, -0.04, 0.04, 0.14, 0.12], 'arm.R': [-0.4, 0, 0], 'fore.R': [0.1, 0, 0], 'arm.L': [-0.7, 0, 0.2], 'fore.L': [0.2, 0, 0] },
    { at: 0.45, body: [0.12, 0.06, 0, 0, -0.02, 0.03, 0.98], head: [0.06, -0.2, 0], hat: [0.1, 0, 0], staff: [0.08, 0, 0, 0.02, 0.06, 0.05], 'arm.R': [-0.15, 0, 0] },
    { at: 1, ...REST },
  ] },
  // gust: inhales sideways, robe twisted, and blows straight at the hero, bent over
  'candlesnuff.gust': { fade: 0.08, keys: [
    { at: -1, ...REST },
    { at: -0.5, body: [-0.3, 0.55, 0, 0, 0, -0.16, 1.06], hem: [0, 0.5, 0], head: [-0.2, -0.3, 0], hat: [0.3, 0, -0.2], lips: [0, 0, 0, 0, 0, -0.03], ...both('cheek', [0, 0, 0, 0.08, 0, 0.03, 0.8]), staff: [0, 0, -0.2, -0.05, 0.1, -0.1], 'arm.L': [-0.3, 0, 0.9], 'fore.L': [-0.8, 0, 0], 'leg.L': [-0.3, 0, 0], 'leg.R': [0.3, 0, 0] },
    { at: -0.14, body: [-0.42, 0.75, 0, 0, 0.02, -0.24, 1.1], hem: [0, 0.75, 0], head: [-0.35, -0.4, 0], hat: [0.5, 0, -0.25], ...both('cheek', [0, 0, 0, 0.12, 0, 0.05, 0.7]), 'arm.L': [-0.2, 0, 1.2] },
    { at: 0, body: [0.5, -0.15, 0, 0, -0.08, 0.22, 0.95], hem: [0.35, -0.4, 0], head: [-0.25, 0.1, 0], hat: [-0.55, 0, 0, 0, 0.05, 0], lips: [0, 0, 0, 0, 0, 0.1], ...both('cheek', [0, 0, 0, -0.03, 0, 0, 1.1]), staff: [0.25, 0, 0.1, 0.02, 0.04, 0.16], 'arm.R': [-0.4, 0, 0], 'arm.L': [-1.3, 0, 0.3], 'fore.L': [0.1, 0, 0], 'leg.L': [-0.45, 0, 0], 'leg.R': [0.45, 0, 0] },
    { at: 0.4, body: [0.4, -0.1, 0, 0, -0.06, 0.16, 0.95], hem: [0.25, 0, 0], hat: [-0.3, 0, 0.1], lips: [0, 0, 0, 0, 0, 0.07], 'arm.L': [-1, 0, 0.3] },
    { at: 1, ...REST },
  ] },
};
export const candlesnuffKind = (bones: readonly Bone[]): MobKind => mobKind(skeleton(bones), CANDLESNUFF, { stride: 0.95, breath: 2.4, paws: paws('foot', sole(0.15, 0.04, 1.05), [-0.06, 0.4], [0.44, 0.9]) });
