# Lamplighter: game rules

An action RPG for Mac, Windows and Linux seen from above at an angle. In Russian it is called Фонарщик. The world went dark. The hero goes on runs, strikes the Faded and lights beacons.
The goal: a beautiful, cozy game where you always want one more run, without bugs or stutter. Combat, loot and atmosphere matter equally. The world and the models are our own.

## Glossary

- **Run**: one pass of a level, 8–12 minutes.
- **The Faded**: all foes. They do not die, they scatter into embers and fireflies.
- **Embers**: money.
- **Light**: 1 for the first lighting of each of the 15 beacons. Camp stage = Light ÷ 3, rounded down.
- **Power**: a number on weapons and armor. Hero Power: the average of melee weapon, ranged weapon and armor. **P** is the recommended Power of a level.
- **Flash**: a strike of light from the lantern. A **lens** changes it.
- **Guardian**: a strong foe at the end of the 1st and 2nd level of a world. **Boss**: at the end of the 3rd.
- **The Abyss**: an endless descent after the campaign.

## Loop

Camp → map → level and difficulty → fights, forks, secrets → guardian or boss → the boss plays out its death (guardian 2.5 s, boss 5.2 s, the hero is already invulnerable) → the beacon lights up, the land turns from cold to warm in 4 seconds, the camera goes to the beacon for a couple of seconds and returns (the hero stands still for that time and is invulnerable for 3 seconds) → 60 seconds of a calm walk for the remaining loot or straight home → results → camp → upgrade.

## Controls

| Action | Key |
|---|---|
| Walk | WASD |
| Aim | mouse, the hero faces the cursor in combat and the direction of movement out of combat. A strike or a shot out of combat keeps the hero facing the aim while the button is held and 0.6 s more, then the hero turns smoothly to the run |
| Melee | LMB, holding continues the combo |
| Ranged | RMB, holding repeats the shot or charges it |
| Roll | Space, in the direction of movement, toward the cursor when standing |
| Flash | Q |
| Artifacts | 1, 2, 3 |
| Potion | R |
| Prompted action | E |
| Inventory, map, pause | Tab, M, Esc |

All keys can be rebound. The last press of strike, shot, flash or a second roll waits for the end of the current roll or strike and 0.15 s more: an early press is not lost. A roll straight into a wall or a corner does not spend a charge, at an angle it slides along the wall. A roll interrupts any strike before the moment of contact and after it. A strike is steered to the nearest foe within a 25° arc and up to 1.3 of the strike length, steering can be turned off. If the cursor is on a foe's body within these limits, the strike goes to that foe, not to the nearest one. Only a roll and a flash interrupt the tail of a strike, a shot waits for its end. The combo resets after 0.8 s of idling or with a roll. The first strike after switching hands connects no sooner than 0.18 s, the switch is shown inside it. Where the lantern hangs affects only the picture: the center of light and flash is always the hero.

## Hero

Height 1.7 m. The unit in the game is the meter.

- **Start:** common Sword, Bow and Lamplighter's Cloak, Power 1, one charm on each, Resin potion, Plain Lens. The first artifact slot is open. A rare Hammer of Power 3 lies in the first chest of 1-1 once per game, after that there is an ordinary find.
- **"In combat"** means: a foe has noticed the hero, or one of them took damage in the last 3 s.
- **Changing items:** in combat only weapons can be changed, the rest out of combat. Health and ammo keep their share, and changing the ranged weapon in combat never gives more ammo than there was. The cooldown belongs to the item and runs in the bag, an artifact just slotted can be used only after its full cooldown. An equipped item cannot be salvaged or given to a transfer. An item waiting for salvage can be equipped: this takes it off salvage. Until a charm is chosen after a recut, the item cannot be salvaged or given to a transfer either.

- **Health** 100 × growth from armor Power (formula in BALANCE). Walking 5.2 m/s, during a strike 40%, with the Sword 60%, with Daggers and Coal Gloves 80%, with the Axe the hero stands still.
- **Roll**: 4 m in 0.38 s, invulnerable for the first 0.25 s, 2 charges, one charge per 2.5 s.
- **Potion**: heals 60% over 1 s, cooldown 25 s, never runs out.
- **Flash**: circle 5 m, damage 60 (grows with Power), pushes back 2 m, reveals the hidden, puts out shadow shields. It needs 100 charge and starts at 0. Ordinary foes give charge once, on death: small 3, normal 6, heavy 10, elite 25. Guardian and boss give 5 for every 2% of health, damage to their shield counts the same. Shields of other foes give no charge.
- **Health spark** drops from 8% of slain foes and heals 6%. The summoned do not give it.
- **When hit**: 0.35 s of invulnerability, a light stagger. A heavy hit knocks down for 0.6 s, no more than once per 3 s.
- **Low health** (below 25%): a soft pulse at the screen edge and muffled sound.
- **Death**: 3 attempts per run, that is 2 returns. The return comes after 2 s at the last campfire, or at the entrance if there was none, with full health, the slain do not come back. Guardian and boss heal 15%, but not above the threshold of the current phase, an elite heals fully. Out of attempts: camp, XP, embers and items stay, there is no Light and no beacon reward.
- **Hero level**: from 1 to 60, each new one from the 2nd on gives 1 charm point. A level gives no health or damage. After 60 the XP bar gives a “Gift of fire”: a chest with a rare item.
- **Charm points** are spent on item charms (rank 1 costs 1 point, rank 2 costs 2, rank 3 costs 3) and are moved in the inventory anywhere out of combat, they return by themselves on salvage. A charm picked from two options can be reconsidered until the first point is spent, after that only at Spark's.

## End of a run

- The beacon is lit: the run is cleared, even if the game was closed during the walk or on the results. The hero and the boss died at the same time: a win.
- **A completed run** (for the shop and the legendary count): a beacon is lit, a trial is cleared for the first time that day (on any entry) or “Take” is chosen in the Abyss. Death and leaving for camp do not count as completion.
- Leaving for camp by choice keeps the same as death on the last attempt: XP, embers, items.
- Items from the results stay in the save until the player salvages or takes them.
- The bag (60) and the chest (120) are full: on the results and on “Take” in the Abyss the extra waits in Galka's wagon with no limit on space, but a new run can start only after the wagon is salvaged down to 20 items.
- Once Zahar has unlocked salvage, items can be salvaged mid-run out of combat too.

## First launch

New game → intro → straight into 1-1, by a dead campfire with someone else's lantern. The player first sees the camp after the first beacon. Until the end of 1-1 the world map and the camp are closed: both leaving from the pause and death on the last attempt start 1-1 over. XP, embers and items stay.

Before the first beacon 1-1 is gentler than usual: in the first three combat pieces there are at most 3 foes at once and no heavy ones, after that at most 5. Antlerback, Shieldbearer and Old Bruin hit for 60% of the usual damage, an elite leaves no fire trail. The first chest with the hammer always stands at the start of the way. Repeats of 1-1 follow the usual rules. In 1-2 and 1-3 before their beacon the number of foes is usual, but Antlerback and Shieldbearer hit for 90% and 75% of the usual damage.

## Statuses

| Status | What it does | Limit |
|---|---|---|
| Fire | 30% of hit damage over 3 s | does not stack, the strongest stays |
| Cold | slows by 10% per stack, 5 stacks freeze for 1.5 s; stacks fade after 4 s | after a freeze 6 s of immunity |
| Poison | 8% of hit damage per second, 5 s, up to 4 stacks | |
| Stun | the foe can't move for 1 s | each next one within 6 s is half as long |
| Slow | −30% speed | the strongest, does not stack |
| Light | the foe takes +10% damage for 4 s, shows through obstacles | does not stack |

On the hero: Fire, Cold, Poison and Slow work the same, Frozen lasts 0.8 s, there is no Stun. Bosses and guardians: freeze and stun turn into a 20% slow for the same time. Exception: a stun written into the fight itself (trunk, gas at the mouth, bell, ice, a wall for Old Bruin) works in full and is not shortened.

## Campaign order

| After | Unlocks |
|---|---|
| Old Trail (1-1) | blacksmith Zahar: upgrade and salvage. Before that there is nothing to upgrade |
| Mushroom Hollow (1-2) | Galka: shop |
| Old Man Stump (1-3) | Heat lens, the marshes, the clearing with the training dummy |
| Rotten Boardwalk (2-1) | herbalist Mint: choice of potion, artifacts on sale |
| Toad King (2-3) | Tide lens, the mines |
| The Hoist (3-1) | gem cutter Spark: charm recut |
| Blind Drill (3-3) | Prism lens, the pass |
| Cable Station (4-1) | guide Tikhon: daily trials |
| Ice Owl (4-3) | Rime lens, the city |
| The Snuffer (5-3) | Sunrise lens, **Night** difficulty, the Abyss and its keeper Ignat |
| The Snuffer on Night | **Darkness** difficulty |

Levels go in order, each difficulty has its own order from 1-1 to 5-3. A level cleared on this difficulty can be repeated. The second artifact slot opens at hero level 5, the third at 12.

**Mint's potions** (one of your choice): Resin (the usual one), Mint Ice (heals 40%, clears statuses and blocks them for 6 s), Boiling Water (heals 35%, for 5 s run speed +20%), Long Tea (heals 80% over 8 s, a hit interrupts it).

## Difficulties

| | Dusk | Night | Darkness |
|---|---|---|---|
| Recommended Power | 1–45 | 45–80 | 80–115 |
| Foe Power in the campaign | as recommended | higher by 7 | higher by 7 |
| Elites per level | 3–4, 1 trait | 5–6, 1–2 | 6–7, 2 |
| Behavior | usual | foes flank, shooters retreat, windups 10% shorter, but not below 0.35 s | more groups of different kinds, windups 20% shorter |
| Bosses | 3 phases | new attack | new attack, pauses 25% shorter |
| Legendaries | the first 21 | 11 more | 10 more |

## Camp

A clearing by the fire, you walk it yourself, 40 × 30 m, the way to any villager is at most 6 s. Six stages by the number of cleared worlds (0–5):

0. Campfire, tent, item chest, map board under a leaky awning, darkness beyond the edge of light.
1. Zahar's forge, Galka's wagon, training dummy, the first garlands, Cinder the cat.
2. Mint's greenhouse, a footbridge over the stream, Foam the cat.
3. Spark's workshop in a log cabin, crystal lanterns, stone paths.
4. Trial board and Tikhon's tower, a snow slide, Snowdrift the cat.
5. The descent into the Abyss with Ignat, the square, all lights on, Candle the cat.

A rescue counts when the beacon on the level is lit. Before that the villager waits in the same place again on a new attempt. After the beacon they live in a tent and offer all their services at once, the building appears at the next stage. On repeats and other difficulties a chest from the level's chest count stands at the rescue spot. Cats can be petted, this gives nothing. **Decorations** (12, for embers and achievements, Bunting and Bench are given free after 1-1): Bunting, Swing, Bench, Lily Pond, Flower Bed, Kite, Birdhouse, Snowman, Scarecrow, Fountain, Big Garland, Hero Statue.

**Item storage**: 60 places in the hero's bag and 120 in the chest at camp. The bag is full: the item waits on the run results, where it can be taken, salvaged or swapped in. A find never disappears silently.

**Galka's shop**: 3 items and 1 artifact (while some are not found yet), restocked after every completed run. When all artifacts are found, their place holds a fourth item. Power of the goods: P of the last run −1 … +3, after Night and Darkness no lower than the average Power of the hero's best items −1 … +3, common 60%, rare 40%, can be restocked for embers once. The **training dummy** shows damage per second, combo and statuses.

## The Abyss

Opens after the campaign. A floor: 3–4 minutes, 3–5 map pieces of one world, worlds take turns.
- Recommended Power: 50 on the first floor, +4 per floor up to the 19th (122), then +0.4. Foe growth is the same. Up to P 80 Night rules, then Darkness, 2 elites per floor.
- A floor gives a third of a run: 2–3 items, a third of embers and XP for its P. Power of Abyss finds is at most 60, after Night at most 95, after Darkness only the general cap (BALANCE, "Loot"): one descent does not replace the next difficulty. Foes grow by floor as before. The cap is written at the entrance. Night items drop at once, Darkness items after it is unlocked.
- A campfire every 3 floors from the start of the descent: **Take** (the descent is over, everything is yours) or **Take the risk**: 25% more items and embers on the next three floors, adds up to +100%. Death or leaving for camp between campfires loses 75% of all embers and items of the descent, the seed decides which. Pending salvage finishes before the count, so the order of actions does not reduce the loss. XP is not lost. Closing the game keeps the descent: it continues from the start of the current floor, the slain and the opened chests do not come back. If an equipped item is lost, the strongest of the remaining ones takes its place, and if there is none, a starter one of Power 1, which salvages for 0 embers.
- One attempt from campfire to campfire. At a campfire health is full.
- Conditions are added on floors 6, 11, 16 and then every 5, the last 3 apply.
- A repeated Snuffer on Night, Darkness and in the Abyss is a “memory”: Ignat by the fire says one line about it.
- Every 10 floors a boss in the order of worlds with one elite trait. On the 50th Ignat's Shadow: The Snuffer by Darkness rules with two elite traits, without the lantern scene. Then the boss order repeats.
- You can start from floor 1 or from 11, 21, 31… if you reached them before. After Night is cleared you can start from floor 11 at once, after Darkness also from 21. Such a start gives no record or achievements: they count from the next floor. The cap on finds is the same. Conditions are at once those the floor calls for.
- The depth record is kept separately for each melee weapon.

**Conditions (12):**

| Condition | What it does |
|---|---|
| Draught | flash charges half as fast |
| Crowd | 40% more small foes, 30% less health on them |
| Iron | twice as many Shieldbearers |
| Fog | you see only 9 m, shooters reach no more than 8 m |
| Black Ice | the hero and foes speed up and stop in 0.5 s instead of 0.1 s |
| Hotheads | the slain explode after 1 s: circle 2 m, damage 12, the circle shows |
| Hunger | one potion between campfires, a health spark drops from 15% of foes instead of 8% |
| Echo | every third foe attack repeats after 0.8 s, its zone shows again |
| Nomads | twice as many elites |
| Long Night | light shrinks from 10 to 5 m over 8 s, hitting a foe restores it; shooters fire only from the light |
| Swap | on each item charm ranks are shuffled between charms, the sum is the same, anew on each floor |
| Silence | no ground zones, but the windup, sound and pose remain, windups are 25% longer |

They do not combine: Fog and Long Night; Silence with Fog or Long Night.

## Daily trials

Every day 3 runs with one seed for the computer's date: easy, medium, hard. Each has 1, 2 or 3 conditions from the Abyss list and a set weapon type (the item is lent for the time). P: hero Power −5, 0 and +5. The reward comes once a day: embers, a rare item, for all three the key to Tikhon's chest with a choice of one item out of three. An opened chest waits for the choice even after the day changes, until the item is taken. Skipping a day takes nothing away. Rewards are remembered as a list of dates. A new date counts no sooner than 20 hours after the last one by the computer's clock, and if the clock went back, by game time. A repeat clear of a trial on the same day gives no embers, XP or items. P is fixed at the first entry into the trial of that date. The first entry gives everything found, even if you leave or die. Later entries on the same date have no finds or XP, but a win still gives the day's reward once, the board says so. Closed the game and continued: it is the same entry.

- The seed picks the level from the cleared ones. Foe behavior: up to P 45 Dusk rules, up to 80 Night, above that Darkness, but no harder than the unlocked difficulty. Three attempts, as in a usual run.
- Hero Power for a trial counts the hero's strongest items, bag and chest included.
- The slot of the lent weapon is closed until the end of the trial: your own and found weapons of that kind can be equipped only afterwards. Other items can be changed.
- The lent item cannot be salvaged, upgraded, transferred, recut or put into the chest. After the trial it disappears, charm points return.

## Collection and achievements

The book: items, foes (picture, habits, weakness, counter), notes, villagers. 40 achievements, each gives 80 × 1.03^Power embers, those marked ★ also one decoration you do not have, your choice, free. If you have them all, 2000 embers instead.

- **Journey (8):** the first beacon; each of the 5 worlds; all of Night ★; all of Darkness ★.
- **Combat (10):** 1000 Faded (those summoned by a boss, guardian or foe do not count toward achievements); 10 foes with one flash; 30 hits in a row without taking damage; a guardian without damage; a boss without a potion; a boss without damage ★; 50 rolls through an attack; 100 foes by other hands (gas, minecart, spores, their own projectiles); beat an elite in 5 s; a level without ranged attacks.
- **Items (8):** the first legendary; a legendary from each of the 8 melee families; from each of the 5 ranged ones; all armor sets ★; all artifacts; all lenses; an item upgraded to the limit; every charm unlocked on one item.
- **Exploration (6):** 10 secrets; 50 secrets ★; all notes; all foes in the book; all cats petted ★; every map piece of every world seen ★.
- **The Abyss and trials (8):** floors 10, 20, 30 ★, 50 ★; take the risk 4 times in a row; 7 trials; 30 trials ★; three trials in a day.

## Combat feel

- From a press to the start of movement at most 50 ms.
- Frame stop on a hit: light hit 30 ms, heavy 70, finishing an elite 120, a boss 300 with slow motion. With several targets one is taken, not the sum. Only the picture stops, the combat calculation goes on, then the picture catches up in 80 ms.
- **When a hit interrupts a foe:** a small one by any hit in the first 60% of the windup; a normal one by a hit with a base of 25 or more, no more than once per 3 s; heavy and elite ones only by stun and freeze; guardian and boss only by stun by their own rules. A visible stagger does not break the windup.
- A foe when hit: a white flash of 60 ms, a stagger by weight, a lean, sparks by material, sound by material.
- Camera shake only from heavy hits, up to 0.12 m, can be turned off. Damage numbers are on, crits are larger, on a crowd they add up.
- Camera: tilt and field of view as in frame F2-0, the hero near the center, shift toward the cursor up to 1.5 m. Whatever covers the hero or a foe nearby becomes transparent. In a boss arena the camera moves back by 15%.
- The rule of fairness: every foe attack is seen and heard in advance, the danger zone is drawn on the ground. What is drawn is what is dangerous: a hit does not go beyond the drawing by more than 0.2 m, and the strip of a dash glows until it ends. At most 3 melee foes and 2 shooters attack at once. A foe does not start an attack off screen.
