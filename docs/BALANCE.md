# Balance, difficulty and economy

The starting numbers can be changed in T93 from simulator data. **The limits cannot be changed**: if a number misses a limit, the number is fixed.

## Growth

`growth(Power) = 2^(Power / 20)`: +20 Power is twice as strong, +1 Power is +3.5%. Below, `P` is the recommended Power of a level.

- Weapon damage = base × growth(weapon Power) × rarity (1.00 / 1.06 / 1.10) × (1 + sum of bonuses).
- Hero health = 100 × set × growth(armor Power) × rarity × (1 + sum of bonuses).
- Flash and artifact damage = base × growth(hero Power) × charms(hero Power).
- Damage of the hero's attacks to the hero, of own traps, level hazards and the living shadow grows like foe damage.
- Crit ×1.5, base chance 5%.
- A foe of a level with recommended Power P: health = base × growth(P) × charms(P), damage = base × growth(P) × (1 + 0.12 × d).
- **On Night and Darkness of the campaign** foe Power is 7 above P: the hero arrives there stronger than calculated (items above P, the best charms and artifacts to choose from) and without this would take 13 hits from a small foe. For a boss the bonus is only in damage: with it the fight would last over three minutes. Loot, XP and embers count by P.
- `charms(P) = 1 + 0.45 × d`, where `d = min(1, expected points / 54)`, expected points = expected hero level − 1. This is how foes account for the charms the player should already have.
- Expected hero level = 1 + 24 × (P − 1) / 44 up to 60: 25 by the end of Dusk, 44 by the end of Night, 60 on Darkness.
- More than 54 points have nowhere to go (9 charms of 6 each), so the extra ones just wait for new items.

**XP:** to the next level 100 × 1.16^(level − 1). A run on a level of P gives 1.4 of what the expected level needs. A level whose P is 10 or more below hero Power gives a quarter.

**Foe weight** for XP and embers: small 1, normal 3, heavy 6, elite 15, guardian 40, boss 80. A full Dusk level with a guardian: about 310. With a boss, on Night and on Darkness there are more foes, so embers and XP from them are also higher, by up to +25%, this is the reward for difficulty.

## Recommended Power

- Dusk: 1, 4, 7, 10, 14, 17, 20, 23, 26, 29, 32, 36, 39, 42, 45.
- Night: from 45 to 80 in steps of 2.5. Darkness: from 80 to 115 in steps of 2.5.
- The Abyss: 50 + 4 × (floor − 1) up to floor 19, then +0.4 per floor.
- The hero comes to a level with the needed Power or at most 2 below it: upgrades and the shop make up for that.

## Families

The measure: the Sword is 40 damage per second on one target. Damage per second is calculated from the ITEMS table, the test compares it to within 3%.
A crowd of 5 is measured with a random formation: three at 0.9–2.6 m from the hero, two waiting at 3–5 m, all within 240°, the hero strikes toward the nearest; the share is of the Sword, the test compares it to within 8% on 3000 groups of five.

| Family | One target | Crowd of 5 | Price |
|---|---|---|---|
| Sword | 1.00 | 1.00 | the reference |
| Daggers | 1.20 | 0.60 | very close |
| Hammer | 0.95 | 1.25 | long windup |
| Spear | 1.10 | 0.90 | narrow line |
| Scythe | 0.85 | 1.30 | slow |
| Axe | 1.05 | 1.10 | you stand still |
| Chain Censer | 0.80 | 1.20 | damage comes gradually |
| Coal Gloves | 1.15 | 0.75 | strength is in a long combo |
| Ranged, ammo included | 0.60–0.75 | 0.50–0.90 | ammo |

## Protection from overpowered builds

- Percentages of one kind add up. The kinds: damage, speed, crit, conditional. Different kinds multiply.
- Caps: crit chance 40%, crit multiplier 2.0, attack speed +50%, sum of damage bonuses +100%, sum of conditional bonuses +100%, damage reduction 60%, cooldown −40%, run speed +30%, healing from hits 2% of health per second, all healing except the potion and campfires 5%, flash no more than once per 8 s.
- Area: after the 5th target each next one takes 15% less, 40% at minimum.
- Ranged is measured together with the Sword over 120 s: the share of its damage, ammo included.
- Secondary hits (ricochet, echo, blast, thorns, lightning) do not trigger other secondary ones and do not heal.
- Damage from a percentage of health: up to 40% on ordinary foes, 10% on elites, 6% once per 12 s on guardians and bosses. Exception: small foes dying in chasms.
- **Build corridor:** the best is at most 1.3 times stronger than the average, the worst sensible one is no weaker than 0.75. Clear time and survival share are compared together, at equal Power. The measure: clear time ÷ survival share, average means the median. One target is checked separately with the same limit.

## Difficulty corridors (recommended Power)

| What | Target |
|---|---|
| Kill a small, normal, heavy foe | 0.5–1 s, 1.5–3 s, 4–7 s |
| Elite, guardian, boss | 8–15 s, 25–45 s, 90–150 s |
| Hits from a small foe the hero survives | 9–12 |
| Heavy hits from a boss | 3–4 |
| The average bot clears on the first attempt | Dusk 80–90%, Night 60–70%, Darkness 40–50% |
| The weak bot clears the campaign on Dusk | at most 3 failures per level |
| The weak bot on Night, with its own items | clears about 44% of runs |
| Power 5 below the needed one | the average bot clears 15–30 points less often |
| Run length | 8–12 minutes; the bot on Dusk 6–10: it does not read notes or choose items |
| The whole campaign | 4–6 hours, to the end of Darkness 16–28 |

Boss base: health 3800, light hit 14, heavy hit 28. Blind Drill's health is 3500. A guardian's: 1400, 12 and 22. There is no hidden adjustment to the player.

## Embers

A run gives `I = 1000 × 1.03^P`.

| From | Share | To | Price | Share |
|---|---|---|---|---|
| Foes, by weight | 45% | Upgrade +1 Power | 220 × 1.03^Power × 1.12^(already done) | 60% |
| Chests and secrets | 20% | Item at Galka's (artifact ×1.5) | 800 × 1.03^Power | 20% |
| Salvage | 25% | Recut of one charm | 450 × 1.03^Power | 15% |
| Beacon, trials, achievements | 10% | Decorations, shop restock | 500–25000, 150 × 1.03^Power | 5% |

- Salvage: common 15, rare 35, legendary 130, all × 1.03^Power, plus 35% of what was invested in upgrades. Above Power 45 this whole sum does not grow until it becomes half of the full price (Power 68), then half.
- **On Night and Darkness** chests give 35%, the beacon 25% of the run income: this makes up for the cheaper salvage. In the Abyss the shares are as before.
- **Shares in practice** (bot campaign, from weak to strong). Income: Dusk 0.9–1.4 I per run, 1.0–1.1 on average, salvage 31–33%; Night 1.1–1.5 I, 1.3 on average, salvage 22%. The extra does not pile up: 90% of income is spent, the hero sets out on a new run with 0.1–0.2 I, the largest leftover is 1.5 I. Spending on Dusk: upgrades 50–62%, Galka 31–34%, transfer up to 9%, recut 6–7%. On Night: upgrades 56%, Galka 32%, transfer 6%, recut 7%. Recut on Dusk is below its share in the table, it was left so.
- **Transfer at Zahar's** (after 1-3): gives a legendary the Power of another item of the same slot, and that item disappears. 600 × 1.03^Power, where Power is the larger of the two. The item given must be strictly stronger than the legendary, otherwise a transfer would only spoil it. The upgrade counter and the invested embers are taken from the given item, the legendary's former ones are lost. This way a favorite legendary lives the whole game.
- Upgrade at most 12 times. It does not depend on rarity. The very first upgrade in the game is free: it teaches the forge.
- You cannot buy and salvage at a profit: a test checks this on all items and Powers.
- **Corridor:** the bot's reserve is at most 4 run incomes and it is not broke for more than 2 runs in a row. The miserly player is not part of the reserve limit: they refuse to spend by themselves, and cutting income for them would mean taking embers from the rest, whose reserve is no higher than 0.3 of an income.

## Loot

- The slot of a find (melee, ranged, armor) is equally likely.
- A run gives 6–9 items, 2–4 of them stronger than the equipped ones. The weak bot finds 4–6: it does not turn to every chest. Power of a find: P − 3 … P + 4, on elites and bosses P + 1 … P + 5.
- **The general Power cap** of any find, goods and reward: 50, after The Snuffer on Dusk 85, after The Snuffer on Night 130. Upgrades count above the cap. The Abyss has its own cap: 60, after Night 95, after Darkness the general one.
- Item Power and ammo are rounded to the nearest whole number, hero Power and P are not rounded in formulas.
- Artifact: 3% from a chest, 25% from a guardian, while some are not found yet. It is not part of the 6–9 items and does not drop twice.
- Rarity: common 70%, rare 27%, legendary 3%; elite and guardian 0 / 90 / 10, boss 0 / 80 / 20. Five completed runs without a legendary: the next one is guaranteed.
- Families of the last three finds come up half as often. A legendary not yet in the book is three times as likely.
- The first win over a boss: a lens and a rare item. The first win over each boss on Night and Darkness: a legendary.
- A level's loot is decided by the seed at the start of the run, quitting the game does not change it.

## Difficulty measurements (T93)

There are two kinds of measurements. "Build": items and charms by this document, 10 seeds per level. "Campaign hero": one who reached the level by playing through, with their own items, charms and artifacts. Such a hero is stronger than a build: on Night and Darkness their items are 2.5–3.4 above P. So a limit set for the recommended Power is measured with the same hero, but with items exactly at P.

To repeat: `node tools/bot/campaign.ts … --heroes folder`, then `node tools/balance/climb.ts scene=all diff=night bot=medium times=5 heroes=folder lead=0` (`lead` means items this much above P, without it their own).

| Place, bot | Hero | No deaths | At most one death | Limit |
|---|---|---|---|---|
| Dusk, weak | build | 37% (10% before the changes) | 73% (26%) | from 60% by the second attempt |
| Dusk, average | campaign | 98% | 99% | no deaths 80–90% |
| Night, average | campaign, items at P | 73% | 91% | no deaths 60–70% |
| Night, average | campaign, own items | 84% (96% without the Power bonus) | 100% | none |
| Darkness, average | campaign, items at P | 35% (75 runs, spread ±5; with a bonus of 8 it was 29%) | 73% | no deaths 40–50% |
| Darkness, average | campaign, own items | 48% (95% without the Power bonus) | 81% | none |
| Night, average, Power 5 below | campaign | 57% | 91% | 15–30 points less often than at P |
| Night, weak | campaign, items at P | 2% | 4% | 13% made it with three lives, for reference |
| Night, weak | campaign, own items | 9% | 29% | the measure: about 44% made it with three lives; all 3 seeds got through Night, 62% of levels on the first attempt, 28–71 runs for 15 levels |
| The Abyss, average | campaign after Darkness | floor 19 (from 13 to 33) | | 15–20 |
| The Abyss, average | campaign after Night | floor 11–16 (from 8 to 18) | | none |
| The Abyss, strong, Power 142 | build | floor 35 (from 18 to 83) | | 30–40 |

The average bot on Dusk is above the limit on purpose: +4 to foe Power gives it 90%, but leaves the weak one with 41% instead of 62% at no more than one death. The weak bot on Night is measured with its own items, not at P: with a bonus of 6 it clears 22% of runs, but the average one already has 80% with no deaths; per minute the weak one loses twice as much health.

The first Abyss measurements (floor 18 for the average bot, 23 for the strong one) are too low: the bot sometimes could not find the descent. With the fixed bot and the former growth of floor Power the average build reached floor 24.

| Number | Was | Now | Why |
|---|---|---|---|
| Antlerback: damage, windup | 22, 0.80 s | 17, 1.00 s | the main killer in the forest, took three healths from the weak bot per run |
| Stonemason: damage, windup, circle | 24, 0.90 s, 4 m | 18, 1.05 s, 3.3 m | there was no time to leave the circle: 47 deaths in 150 Darkness runs |
| Shieldbearer: damage, windup | 12, 0.55 s | 9, 0.70 s | 99 deaths of the weak bot in 150 Dusk runs |
| Icepick: damage, windups | 13, 0.45 and 0.35 s | 11, 0.55 and 0.50 s | the second lunge came faster than one can answer |
| Bellringer's bell: wave damage, speed | 22, 7 m/s | 10, 6 m/s | three waves in a row hit like three heavy hits |
| Bellringer's bell: windup, gap between waves | 1.0 s, 0.7 s | 1.5 s, 1.7 s | three waves in 1.4 s asked for three rolls, and there are two charges: the weak bot had at most one death in 40% of runs, now 65% |
| 5-2: share of Shades, foe spots | ×1, as placed | ×3, 80% closer to the middle of the piece | the average bot cleared the city more easily than the mines; the number of foes is the same |
| Shade: health, damage | 75, 12 | 115, 20 | the city was easier than the pass |
| Mannequin: health, damage | 190, 20 | 270, 30 | the same |
| Lampthief: health, damage | 80, 8 | 115, 16 | the same |
| Living shadow: damage | 8 | 10 | the same, but the weak bot dies from it most often |
| Guardian health | 900 | 1400 | the fight took 15–18 s with a limit of 25–45 |
| Boss health | 3400 | 3800 | Dusk 80 s with a limit of 90–150 |
| Drill health | 3800 | 3500 | he cannot be wounded under the floor: the average bot's fight reached 189 s |
| Foe damage bonus for the hero's charms | 0.35 | 0.12 | by Darkness foe hits outgrew the hero's health |
| Windups: Night, Darkness | ×1, ×0.85 | ×0.9, ×0.8 | the campaign hero cleared Night without deaths; Darkness damage alone did not bring it to the limit |
| Foe Power on Night and Darkness of the campaign | P | P + 7 | the hero took 12.4–13.2 hits from a small foe with a limit of 9–12, now 9.7–10.3 by calculation; for a boss the bonus is only in damage |
| Elites on Darkness | 7–8 | 6–7 | Darkness was twice as hard as the limit |
| Mirror: reflected projectile | 22 | 12 | a strong shooter died from their own arrows |
| 1-2 and 1-3 before their beacon: damage of Antlerback and Shieldbearer | 100% | 90%, 75% | a step up after the gentle 1-1: the weak bot clears 12 of 20 with no deaths |
| Common foes, forest and marshes: attacks | one each | two or three each, by distance | combat was monotonous. The strength is the same: the weak bot clears 95% of forest and marsh levels on the first attempt against 90%, deaths 4.8 against 5.6 per campaign (16 seeds) |
| Abyss floor Power | +3 up to 26, then +1 | +4 up to 19, then +0.4 | the average build hits the wall by floor 18, the strong one goes on |
| Embers for an achievement | 200 × 1.03^Power | 80 × 1.03^Power | they gave 23% of income, together with the beacon and trials 10% is due |
