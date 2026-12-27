/** Level task in words: what is closed, what opens it, how much is left. Where it is and how much is done is read by ui/hud/task.ts. */
import { t } from '../core/text.ts';
export interface TaskDef {
  /** Sign on the marker and map and what it is. */
  icon: string; mark: string;
  /** Before the count: "Fires: 2 of 4", "Raft: 42 s more". */
  score: string;
  /** What to do until done, and what came of it. */
  say: string; done: string;
  /** Already riding or running: instead of say. */
  way?: string;
}
const task = (icon: string, mark: string, score: string, say: string, done: string, way?: string): TaskDef => ({ icon, mark, score, say, done, way });

export const tasks = {
  cart: task('lift', t("Zahar's cart"), '', t('Zahar is pinned. Lift the cart'), t('Zahar is free')),
  cocoon: task('person', t('Cocoon'), '', t("Galka's caught in a web. Cut the cocoon"), t('The cocoon is torn')),
  help: task('person', t('Someone needs help'), '', t('Someone nearby needs help'), t('Help has arrived')),
  fires: task('fire', t('Watch fire'), t('Fires'), t('Briars block the clearing. Light the watch fires'), t('The briars parted, the clearing is open')),
  raft: task('ride', t('Raft'), t('Raft'), t('Step on the raft, it will cross the pool'), t('Past the pool'), t('Fight them off until it lands')),
  boat: task('person', t("Mint's boat"), '', t("Mint's boat is stuck. Help out"), t('Mint is free')),
  bells: task('bell', t('Bell'), t('Bells'), t('Each ring lowers the water and opens a causeway'), t("The water's gone, the causeways are open")),
  swarm: task('fireflies', t('Fireflies'), '', t('Follow the fireflies: they know the ford'), t('Ford crossed')),
  cage: task('ride', t('Cage'), t('Stops'), t('Step into the cage. Fight them off at the stops'), t('Past the chasm')),
  lift: task('person', t("Spark's cage"), '', t("Spark's cage is jammed. Help out"), t('Spark is free')),
  song: task('crystal', t('Singing crystal'), t('Notes'), t('Repeat the tune and the wall will part'), t('The wall has parted')),
  points: task('lever', t('Switch lever'), '', t('Rubble blocks the shortcut. Throw the switch'), ''),
  wagon: task('ride', t('Minecart signal'), '', t('The switch points at the rubble. Send the minecart'), t('The rubble is smashed')),
  gondola: task('ride', t('Cable car'), t('Cable car'), t('Step into the cable car, it will cross the gorge'), t('Past the gorge'), t('Fight them off until it arrives')),
  cabin: task('person', t("Tikhon's cable car"), '', t('Tikhon is snowed in. Help out'), t('Tikhon is free')),
  slope: task('shelter', t('Shelter'), t('Avalanche'), t('An avalanche is coming. Snow ledges with a lantern are safe'), t('The mountain is quiet'), t('Run from shelter to shelter')),
  mirrors: task('mirror', t('Mirror'), t('Mirrors'), t('Guide the beam to the ice door'), t('The door has melted')),
  light: task('lamp-off', t('Tram light'), '', t("The tram won't go while it's dark. Turn on the light"), ''),
  tram: task('ride', t('Tram'), t('Tram'), t('The light is on. Step into the tram'), t('Past the street'), t('Fight them off until it arrives')),
  clock: task('clock', t('Clock'), '', t('The hand sweeps the square. Get out of its path'), ''),
  tower: task('frame', t('Frame'), t('Frames'), t('Go to the burning frame and fight them off'), t('The tower gates are open')),
} satisfies Record<string, TaskDef>;
export type TaskId = keyof typeof tasks;
/** No task on the level or it is done before arrival. */
export const HOMEWARD = t('Reach the beacon and light it');
