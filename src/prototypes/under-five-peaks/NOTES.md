# Under Five Peaks: working notes

A 2.5D dig-build-craft-brawl. Terraria's loop squeezed to 30-40 minutes, the mythology of *Journey to the West* in
the mood of Black Myth: Wukong, and the look of Easy Delivery Co. All names and designs are our own: no in-game names,
faces or exact set designs from Black Myth.

**Premise.** The Monkey King spent five hundred years under this mountain, then left. You are a small stone monkey who
hatched in the hole. An old tortoise who minds the shrine is certain you're him. Four things moved into the mountain
since; the way out is down. Verb: **break things** (rock, and whoever is behind it).

**Voice.** Deadpan, tired, mundane against myth. Item lore: two dry sentences, one concrete object, then a sting.
"The abbot counted his robes each night. He never counted his monks." Short plain UI text. No exposition, no exclamation marks.

**Tested so far.** Bots have won full runs (teleporting to ores and arenas), so fights and crafting are measured but walking pace is not.
Boss fights run 65-95 s in matching gear. Not yet played on a real phone, nor by someone new to it.

**The pick is a belt item**, held like any other: left mouse uses what's in hand, and right mouse does nothing, because browsers
open "Save image as" on it. K, RT and the touch Dig button borrow the best pick and hand back what was held.

**The world is 800 wide.** The main route stays near home; the far ends are for exploring. Saves from the 400-wide world (v1) still load at that size.

## Shape of a run (minutes)

| | |
|---|---|
| 0-3 | Move, dig, fell bamboo. The first frog drops a **wearable hat** (guaranteed). Workbench, torches, cave mouth within 40 tiles of home, glinting |
| 3-8 | Bronze ore, first chests, dusk warning; night 1 at the starting hut. The pedlar arrives at dawn if there's a room |
| 8-14 | The Roots: peaches (max health), second jump, tier 1 gear and pick. Summon: cracked bell → **Abbot Cinderpaw** (surface, at the shrine bell) |
| 14-21 | Loess Court: sun-iron, archers, worms, oxen. Red moon on night 3. Court summons → **The Dune Magistrate** |
| 21-28 | Silk Hollow: jade, spiders, mantises, dark. Bridal lantern → **Madam Ninefold Loom** |
| 28-40 | Kiln Heart: ember, imps, glazed golems. Cold ember → **Old Kiln, the Unfired King**. Won, keep playing |

Always one pinned goal with a hint. Something new every 60-90 s. Bosses gate the next pick: beating one drops the core
its pick recipe needs (`after` on recipes). Gate on readiness, never on the clock. Retry in under 10 s: summons are refunded on death.

**Borrowed because it works:** hold-to-dig with cracks that persist; upgrades that cross a hit-count boundary; drops that
fly to you; crafting that lists what you can make now and pulls from nearby chests; rooms that pay out a *person*; torches
as cheap permanent light and a breadcrumb trail; common material + rare toy on every foe; looks slots; prefix re-rolls.
**Fixed on purpose:** unclear goals, slow first pick, inventory mess (auto-stack, sort), corpse runs (keep items, drop half
your will), the climb home (home incense from the first minute).

## Combat

Light combo (hold) builds **focus** (0-3). Heavy spends it; direction picks the stance: neutral = **smash** (arc, breaks
tiles under it), forward = **thrust** (long poke down tunnels), down = **pillar** (plant the staff, vault about 5 tiles up,
then drop on them). Dodge has 0.24 s of safety; a perfect dodge gives focus and slows the attacker. Gourd sips recharge.
Three powers from altars. Foes: 2-4 hits for small ones, 6-8 hits to kill you in matching gear.

## Look: Easy Delivery Co.

*Verified from interviews:* made to read at 456×256; very little geometry; environments use crushed **photo-like**
textures while **characters and items are hand-drawn pixel art**; chunky characters; soft pools of lamplight in fog; dull
colours; animation with fake rounding errors. *Our settings:*

- 3D renders to a ~270-line target, nearest-neighbour up, UI crisp on top. 15 px per tile, 16 texels per tile. Hero ≈ 40 px tall.
- **Noisy muted world, clean flat characters.** World textures: multi-octave noise, stains, cracks, crushed to 12-20 muted
  colours. Characters: 4-6 flat colours per material, drawn seams, one darker edge tone, no noise. That split is the style *and* the readability.
- No outlines, bloom, gloss, PBR, smooth gradients, bright voxel greens. Metal is painted highlights. Facets differ a little.
- About three heads tall, head wider than the shoulders, mitten hands 1.4×, block feet, almost no neck. Dot eyes set slightly wrong. Mouths shut.
- Poses step at 12 fps (`step12`), positions stay smooth. Tiny part jitter on people. Attacks answer on the first frame and hold big poses.
- Nothing true: props lean 2-4°, boxes taper 5%, thin things are fattened (≥ 0.12 tiles ≈ 2 px).
- **Silhouette first.** Gear must move the outline by ≥ 0.25 tiles; exaggerate 1.5-2×; each set has at least two of: something
  above the head, shoulder width, hem shape, something trailing. Detail under 2 px is noise.
- Triangles: body 300-500, armour piece 60-250, weapon 40-200, small foe 150-450, boss 800-1800, prop 12-150.

| Place | Colours |
|---|---|
| Night / void | `#0e1420` |
| Fog, dusk | `#5c6878` |
| Snow | `#d4dae0` / `#8794a8` |
| Grove | moss `#5d6b46`, bamboo `#7d8a55`, fallen leaves `#a8653a`, earth `#5e4a3a` |
| Loess | ochre `#a37c4a`, bone `#cfc0a0`, rust `#7e4a30` |
| Silk | plum `#4a3a50`, violet `#6d5a78`, sick gold `#b59a4e` |
| Kiln | basalt `#2c2a30`, crimson `#7c2d28`, ember `#ff8a3c` |
| Lamp | `#ffc46b` |
| Accents, sparing | vermilion `#b5382e`, verdigris `#3f7d6e`, gilt `#d9a441` |

Hero: ash-brown fur `#7a6350`, dark `#54402f`, pale face `#d9b999`, vermilion scarf `#b5382e`, indigo cloth `#3b4a63`.

## Who owns what

`ids.ts types.ts data/tune.ts sim/grid.ts sim/api.ts view/kit.ts view/rig.ts index.ts` are the contract: ask before changing them.
`sim/api.ts` lists every sim export. View modules export:

| File | Exports |
|---|---|
| `view/screen.ts` | `class Screen(canvas)`: `scene`, `camera`, `resize(w,h)`, `render(frame)`, `pick(px,py): Vec` (world point at z = 0, without shake), `dispose()` |
| `view/env/index.ts` | `class Environment implements ViewPart` (constructor `(world: World)`): terrain, walls, liquids, things, backdrops, sky, weather, **and the light grid**; `lightAt(x,y)`; `addLamp(x,y,z,radius,hex,strength)` per frame, for others |
| `view/hero/index.ts` | `class HeroBody implements ViewPart` (hero + doubles), `tip(out)`, `class Doll` |
| `view/armour/index.ts`, `view/weapons/index.ts` | see `view/rig.ts` |
| `view/foes/index.ts` | `class FoeBodies implements ViewPart`; bosses come from `view/bosses/index.ts` `buildBoss(id)`. `FoeModel { root; fx: Fx; update(foe, frame): void; dispose() }` in `view/foes/model.ts` |
| `view/people.ts` | `class People implements ViewPart` |
| `view/icons.ts` | `class Icons`: `get(id: ItemId): string` (data URL, 32×32 pixel render), `power(id)`, `relic(id)`, `dispose()` |
| `view/fx/index.ts` | `class Effects implements ViewPart` (particles, trails, shots, zones, drops, numbers, target cursor) |
| `view/camera.ts`, `view/feel.ts` | `class ChaseCamera`, `class Feel` (hit-stop, shake, kick) |
| `audio.ts` | `class Sound { start() handle(events, state) update(state, dt) setOn(b) setPaused(b) ui(kind) close() }` |
| `ui/hud.ts`, `ui/bag.ts`, `ui/menus.ts`, `ui/input.ts` | the interface |

Rendering is all gamma-space hex colours through `lookMaterial` (`view/kit.ts`); no three.js lights.
