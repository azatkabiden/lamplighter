import { sounds } from '../../../src/audio/boss/owl/index.ts';
import { look } from '../../../src/view/boss/owl/index.ts';
import { owlKind } from '../../../src/view/boss/owl/moves.ts';
import { checkLook } from '../common/check.ts';
import { BONES } from './bird.ts';

checkLook('owl', { look, sounds, kind: owlKind, bones: BONES, clips: ['flit', 'owl.snuff'], death: [1.6, 5], breath: 2.6 });
