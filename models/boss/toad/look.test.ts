import { sounds } from '../../../src/audio/boss/toad/index.ts';
import { look } from '../../../src/view/boss/toad/index.ts';
import { toadKind } from '../../../src/view/boss/toad/moves.ts';
import { checkLook } from '../common/check.ts';
import { BONES } from './old.ts';

checkLook('toad', { look, sounds, kind: toadKind, bones: BONES, clips: ['call', 'choke', 'toad.gulp'], death: [1.4, 5], breath: 2.6 });
