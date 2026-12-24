import { sounds } from '../../../src/audio/boss/snuffer/index.ts';
import { look } from '../../../src/view/boss/snuffer/index.ts';
import { snufferKind } from '../../../src/view/boss/snuffer/moves.ts';
import { checkLook } from '../common/check.ts';
import { b } from './body.ts';

checkLook('snuffer', { look, sounds, kind: snufferKind, bones: b.bones, clips: ['combo.1', 'combo.2', 'snuffer.roll', 'tired', 'call', 'lower', 'ask', 'free'], death: [1, 2.4], breath: 6 });
