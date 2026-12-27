import { catalog, type SoundContent } from './sfx/catalog.ts'
import { sounds as places } from './sfx/places.ts'
import { sounds as mobsCommon } from './mobs/common/index.ts'
import { sounds as mobsForest } from './mobs/forest/index.ts'
import { sounds as mobsSwamp } from './mobs/swamp/index.ts'
import { sounds as mobsMines } from './mobs/mines/index.ts'
import { sounds as mobsPass } from './mobs/pass/index.ts'
import { sounds as mobsCity } from './mobs/city/index.ts'
import { sounds as bossStump } from './boss/stump/index.ts'
import { sounds as bossToad } from './boss/toad/index.ts'
import { sounds as bossDrill } from './boss/drill/index.ts'
import { sounds as bossOwl } from './boss/owl/index.ts'
import { sounds as bossSnuffer } from './boss/snuffer/index.ts'
import { sounds as legendMelee } from './legend/melee/index.ts'
import { sounds as legendRanged } from './legend/ranged/index.ts'
import { sounds as legendArmor } from './legend/armor/index.ts'

/** Content sounds. Empty folders await their tickets, the list need not change. Call before createMixer: it prepares all in the catalog. */
export const content: readonly SoundContent[] = [places, mobsCommon, mobsForest, mobsSwamp, mobsMines, mobsPass, mobsCity, bossStump, bossToad, bossDrill, bossOwl, bossSnuffer, legendMelee, legendRanged, legendArmor]
export function addContent(): void {
  // Legendaries in the hero's hands are loud but not a danger: foe warnings matter more.
  for (const list of content) for (const [id, s] of Object.entries(list)) catalog.set(id, { peak: .22, bus: 'combat', priority: 1, ...s, ...(id.startsWith('legend.') && { priority: Math.min(2, s.priority ?? 1) }) })
}
