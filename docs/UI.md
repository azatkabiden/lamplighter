# Screens

Material: dark wood, warm paper, brass, lantern light. The font is the system one: headings `ui-serif`, text `ui-rounded`. Colors are in `src/ui/kit/tokens.ts`. No glass cards, no neon. All screens from 1280×720 to 4K, interface scale 80–140%.

## In a run

- Bottom center: health, the potion next to it. To its left the melee and ranged weapons with ammo, to the right 3 artifacts and the flash as a round lantern. Rolls are two dots under the hero.
- Top right: a 120 px minimap, embers below it. Top center: the guardian or boss bar with phases.
- Left: found items pop up for 3 s, a “stronger / weaker” comparison with an arrow.
- Beyond the screen edge: a marker of the attacking enemy, the campfire and the goal. The goal is the nearest unfinished task of the level (fire, bell, mirror, lever), after it the beacon. It is also on the minimap and the level map. If an optional task was passed by: the beacon at once.
- The level task is one thin translucent line at the top: 7 s on entry, 5 s at a special place, 4 s after each step (“Fires: 2 of 4”), all the time with the seconds left while riding and under an avalanche. The words are in `src/data/tasks.ts`.
- Everything important is in one zone at the bottom, the center of the screen is clear. “Less interface” hides what does not change.
- **The combat screen does not cover the world**. At 1728×1117 and 100% the permanent panels together take at most 4% of the screen: the shelf at the bottom is noticeably lower and narrower, the minimap about 120 px, the boss bar thin. In combat there is a minimum of wood and frames, pictures and numbers matter more than backings.
- **At rest the panels are translucent** (about half), the world shows through them. What changed or needs attention (damage, low health, potion, flash or artifact ready, out of shots) becomes solid for 2–3 s and fades smoothly. Low health is always visible. Numbers and icons read on night and day backgrounds without a backing: a dark outline.
- Finds and events are shorter and smaller and leave by themselves. The size shares the scale setting, the settings have “Panel visibility in combat” 30–100%.

## List of screens

| Screen | What is on it | States to check |
|---|---|---|
| Launch, menu | a live view of the camp at its current stage (before the first beacon: a dead campfire); Continue, New game, Saves, Settings, Quit | first launch without “Continue”, a save exists, all 3 slots taken, a save is damaged |
| Intro, loading | 4 pictures, hold to skip; loading with a drawing of the world and a villager's line | not shown if faster than 0.5 s |
| Saves | 3 slots: time, level, beacons, picture; delete by holding 1.5 s | empty, taken, restored from a copy |
| Inventory (Tab) | the hero up close, worn items, bag, comparison, charms, salvage | empty, 60 items, a long name, an item stronger than the worn one, the “new” mark, a lock against salvage |
| Charms (in the inventory) | three slots, a choice of two options, ranks, free points, refund all | no points, the item dropped in combat, the item is weaker than the worn one |
| Artifacts and lens | 3 slots and a lens, cooldown, what it does | the slot is still locked, only one item |
| Camp chest | bag ↔ chest, filter by kind, Power, rarity | both full, Galka's wagon is not empty |
| Conversation, note | portrait, up to three lines, skip; a note on paper | the villager's business right away by a button, without a conversation |
| New level, “unlocked” | a line at the top and an icon, not in the way in combat | several events at once |
| World map (board) | 5 worlds as one drawn map, 15 beacons, difficulty, rewards, recommended Power | locked, open, completed, Power below the needed |
| Level map (M) | discovered places, chests, secrets “Found 1 of 3” | |
| Forge | upgrade, transfer, salvage, “salvage all common” with a list | not enough embers, the limit of 12, the item is worn |
| Shop, herbalist, gem cutter | goods, price, comparison; potion; a choice of two new charms or keeping the old one | everything bought, nothing to change |
| Trials | three runs of the day, conditions, reward | completed, the clock was changed |
| The Abyss | where to start, records, conditions; at the campfire “Take” and “Take the risk” with what is at stake | |
| Run results | time, enemies, XP, embers, items, what is new | victory, death, quitting, a full bag |
| Death | “The fire still holds”, lives left | the last life |
| Book | items, enemies, notes, achievements, villagers | empty, everything collected |
| Pause | Continue, Settings, Back to camp (what you keep, in the Abyss what you lose), Save and quit | |
| Credits | over the camp | |
| Errors | no space, failed write, graphics restarted, the run ended because of a new version | what happened, what is saved, what to press |

## Settings

- **Graphics:** quality Auto, Low, Medium, High; frame rate limit 60, 120, No limit; full screen; distance blur; interface scale.
- **Sound:** overall, music, combat, ambience; background sound.
- **Game:** language (English, Russian; the game saves and reloads), aim assist, shake, flashes (fewer bright ones), damage numbers, hold or press, hints, panel visibility in combat, less interface.
- **Comfort:** outline of enemies and danger zones (color by scheme, up to 10 calls per frame, free when off), color schemes, large text, less motion, combat slowed down to 80% without a penalty.
- **Keys:** rebinding, a warning about a double binding, reset.

## Rules

- Any screen closes with Esc and opens in at most 100 ms. The inventory and the map pause the game.
- Everything is reachable from the keyboard, the focus is visible. Text is at least 14 px, contrast from 4.5 : 1.
- For writers of text: write English in `t('…')`, `` t`…${n}…` `` or `forms('ember', 'embers')` and add the Russian to `src/lang/ru.ts` ([ARCHITECTURE](ARCHITECTURE.md#languages)); both must fit the place.
- Numbers follow the language: “12,400” and “1.3” in English, a space and a decimal comma in Russian. Word forms go through `plural`: 1 ember, 2 embers; Russian has three forms.
- Dangerous actions name their consequences: “Salvage 7 items → 310 embers”, 10 s to undo. Embers and charm points are credited when the undo has expired. Leaving the screen, saving and starting a run finish the salvage at once. A legendary or upgraded item and an item with charm points invested always ask before salvage, the focus is on the refusal.
- The window loses focus: pause in combat.
