// Armor: by set. '<kind>' normal, '<kind>.rare' rare and up; legendary lives in src/view/legend/armor. Cut in models/armor.
import type { ArmorLook, ViewContent } from '../stage/types.ts';

const SETS = ['cloak', 'jacket', 'shell', 'chain', 'hunter', 'herbalist', 'miner', 'mantle'] as const;
const armor: Record<string, ArmorLook> = {};
for (const id of SETS) {
  // the plain Lamplighter's cloak is the hero as they set out
  armor[id] = { model: id === 'cloak' ? 'hero/body' : `armor/${id}` };
  armor[`${id}.rare`] = { model: `armor/${id}-rare` };
}
export const look: ViewContent = { armor };
