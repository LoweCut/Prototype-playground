# Murkpost

An original backpack roguelike. The genre's ideas are borrowed (a spatial inventory you fight from, energy per
turn, visible enemy intents, a pack that grows); the world, cast, gear, text and art are our own. **Keep it that way:**
don't bring in characters, gear, places, names or silhouettes from any existing game.

## Blot
Spilled ink that got up. A squat, lopsided **teardrop** of near-black blue ink (wide bottom, tip flopping to one
side like a sleepy nightcap), no neck, stubby feet, thin arms that end in drips. Two **amber** lamp eyes of
different sizes (the left is bigger), set in the ink itself: no mask, no horns, no pale face, no cape by default. A
drip falls now and then. Wears an overstuffed brown leather **satchel** that grows with the pack.

## World
A postal railway under a mountain, buried by an avalanche. Low-poly, chunky, about 270 lines high, dithered,
foggy. Greys, whites and dirty teal, punctured by **sodium-amber** lamps. Lonely but cosy.
- **Frost Cellars** (floors 1–2): snowed-in platforms, icicles, luggage, a dead train.
- **Mildew Exchange** (3–4): sorting office gone to fungus, pigeonholes, drifting letters. Olive and mustard.
- **Kilnworks** (5–6): brick ovens where undelivered post is burned. Soot, rust, orange.

## Pacing, from what reviewers say about the genre's best-known game
| Finding | What we do |
| --- | --- |
| Small pack at first, cells you place yourself on level-up | 3×3, then 3–4 cells a level, 7×5 at most |
| A boss closes each zone; full runs run past an hour | Three districts × two floors, 25–35 minutes |
| New rules arrive too fast | One idea a room on floor 1: hit, block, pack, then adjacency |
| Can be won without touching the pack | Foes outgrow raw numbers; bots check that good packing is what wins |
| Fighting the menus | Drag, or tap then tap; nothing nested; numbers on items are already final |

Satchel rules: use items straight from the pack in battle; it's locked while fighting and free to rearrange
everywhere else. Block goes at the start of your turn. Venom bites at the start of its owner's turn, ignores block,
then drops by 1. Chill takes that much off each hit its owner lands, and drops by 1 at the end of its owner's turn.
Might adds to each hit. Thorns hits back per hit taken. Mend heals at turn start, then drops by 1. Stun skips a turn.

Rules found while balancing: anything that costs 0 works once a turn unless its data says otherwise (no energy loops);
a foe can't be stunned twice running; from turn 14 foes gain 2 Might a turn, so fights end; with nothing that can hurt
a foe, Blot flails for 4.

## Files
| Part | Files |
| --- | --- |
| Contract | `types.ts`, `data/items.ts`, `data/foes.ts` (all numbers and looks) |
| Rules | `sim/*` (no DOM, no three.js) |
| Playing events | `director.ts` (order, timing, numbers on screen), `index.ts` (wiring) |
| View | `view/hero` (Blot and gear), `view/foes`, `view/world`, `view/{render,camera,fx,lofi,thumbs}.ts` |
| Interface, sound | `ui/*`, `style.css`, `audio.ts`, `audio/*` |

`node src/prototypes/murkpost/tests/run.mjs rules` checks the rules; `... bots [seeds]` plays runs. Run both after changing
numbers. Over 200 seeds the careful bot wins 37% and the careless one never does. New item: add it to `data/items.ts`;
`tsc` then insists every form has a model.
