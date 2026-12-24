// Броня: по комплекту. '<вид>' обычная, '<вид>.rare' редкая и выше; легендарная живёт в src/view/legend/armor. Крой в models/armor.
import type { ArmorLook, ViewContent } from '../stage/types.ts';

const SETS = ['cloak', 'jacket', 'shell', 'chain', 'hunter', 'herbalist', 'miner', 'mantle'] as const;
const armor: Record<string, ArmorLook> = {};
for (const id of SETS) {
  // обычный плащ фонарщика это сам герой, каким он выходит в путь
  armor[id] = { model: id === 'cloak' ? 'hero/body' : `armor/${id}` };
  armor[`${id}.rare`] = { model: `armor/${id}-rare` };
}
export const look: ViewContent = { armor };
