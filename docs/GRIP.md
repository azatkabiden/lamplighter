# How the hero holds items

Rules for style frames and for the game. The reason: in round 3 the hammer handle went almost along the forearm (22°) and came out at the wrist, and the fingers did not touch the lantern bail.

## Grip rules

1. **The handle lies across the palm.** The angle between the forearm (elbow → wrist) and the handle axis is 60–120° at rest and in the windup, 45–135° at the extreme point of the strike. The handle never runs along the arm and never presses into the wrist.
2. **The wrist bends like a living one.** Flexion and extension up to 50°, toward the thumb up to 20°, toward the little finger up to 35°. The forearm turns the hand, up to 80° each way. If that is not enough, the elbow, shoulder and torso move; the hand does not break.
3. **The elbow** bends one way, 35–170° between upper arm and forearm. The length of the upper arm and forearm is the same in all poses.
4. **The fingers wrap around.** Four fingers on one side, the thumb against them and over the index or middle finger. The gap between the fingers or palm and the handle is at most 3 mm at a hero height of 1.7 m, penetration at most 2 mm. Finger bend is computed from the handle thickness.
5. **The thumb points to the working part** (hammer head, blade). 5–15 cm of the handle is visible behind the fist, and it enters neither the arm, nor the sleeve, nor the cloak.
6. **Weight is visible.** Heavy things are held closer to the middle or with two hands, shoulder and torso balance them. A heavy hammer in one hand is held closer to the head, or the head is made smaller.
7. **The lantern hangs** plumb on bent fingers, the bail lies in the crook of the fingers, the body touches neither the leg nor the arm.
8. **Two hands** on one item: both palms are on the handle in all frames of the motion, with at least a palm's width between them.

## How it works in the game

- Every item has its grip described in the data: point, handle axis, side of the working part, thickness, type (`one hand`, `two hands`, `bow`, `pair`, `bail`), a second point for the second hand.
- The pose sets where the item is and where it points. The hand goes to the grip point, and the elbow and shoulder are solved by inverse kinematics with the limits from the rules above. The hand position is never set by hand apart from the item.
- A solution outside the limits is an error of the pose, not a reason to turn the hand.

## Grip by family

| Item | Type | Special |
|---|---|---|
| Sword, censer | one hand, lantern in the other | with the censer the hand holds the chain ring, the chain does not pass through the hand |
| Hammer, axe | one hand at rest, the second joins on the third strike | the lantern is on the belt meanwhile |
| Spear, scythe | two hands | lantern on the belt |
| Daggers, gloves | pair | lantern on the belt |
| Bow | left on the handle, right with three fingers on the string | the hand does not touch the string after the shot |
| Crossbow | right at the trigger, left under the stock | |
| Sling | right holds both ends of the strap, the lantern stays in the left | a new bomb appears in the cup by itself, without the left hand |
| Wand | one hand, thumb along it | |
| Discs | by the edge, between the thumb and bent fingers | caught with the same hand |
| Potion, artifacts | free hand, the item fits the palm | |

A strike has a margin: working angles stay at least 10° away from any limit, the torso gives the force.
The lantern and a weapon not in the hand hang in their places and do not pass through the cloak. A weapon swap is shown as a 0.25 s motion; if the swap is caused by a strike, it lasts until the touch, at least 0.18 s.

### Swap by a shot or a strike

- The new item is in the fist in the same frame as the shot or the start of the strike, the old one is already gone. The hands come to its stance in 0.18 s. Damage and tempo do not wait for this and do not change.
- The new item needs both hands: the lantern flies from the palm to the hook by itself, in 0.09 s, in an outward arc past the forearm. This is the only case when it moves without a hand. The hanging lantern is plumb, the left hand goes around it.
- Back to a one-handed item, the hand takes the lantern off the hook in 0.08–0.13 s, up to 0.15 s when running sideways. It goes straight from where it was; the hand jumps at most 0.2 m per frame.
- A roll right after the swap gathers the hands to the body in 0.08 s.
- A projectile, its tail and its flash start at the `hit` point of the item (at the cup for the sling) and join the path from the world in 0.12 s.
- Check: `node tools/bake/swap-grip.ts`, `swap.test.ts`: all 8 × 5 pairs both ways, at rest, running, after a roll, after a strike and with a roll right after the swap.

## Checking

- `checkGrip(pose, item)` returns all angles, lengths, gaps and intersections with the arm, clothes and body.
- The test goes through every frame (60 per second) of every animation with every item and armor set, including transitions between animations. One violation makes the test red.
- Pose sheet: every weapon type, start, middle and end of the strike, from two sides and a close-up of the hand. It is looked at by eye before acceptance.
