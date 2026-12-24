import { sounds } from '../../../src/audio/boss/drill/index.ts';
import { look } from '../../../src/view/boss/drill/index.ts';
import { drillKind } from '../../../src/view/boss/drill/moves.ts';
import { checkLook } from '../common/check.ts';
import { BONES } from './old.ts';

checkLook('drill', { look, sounds, kind: drillKind, bones: BONES, clips: ['call', 'drill.dig', 'drill.bell'], death: [1.4, 5], breath: 3 });
