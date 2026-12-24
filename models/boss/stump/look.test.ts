import { sounds } from '../../../src/audio/boss/stump/index.ts';
import type { Bone } from '../../../src/view/render/model.ts';
import { look } from '../../../src/view/boss/stump/index.ts';
import { stumpKind } from '../../../src/view/boss/stump/moves.ts';
import { checkLook } from '../common/check.ts';
import { BONES } from './old.ts';

checkLook('stump', { look, sounds, kind: stumpKind, bones: BONES as Bone[], clips: ['bound', 'call'], death: [1.6, 5], breath: 3.4 });
