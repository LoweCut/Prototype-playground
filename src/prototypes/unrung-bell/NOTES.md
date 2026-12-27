# The Unrung Bell: design notes

A 10-15 minute third-person soulslike slice. Lies of P's parry, poise-break and arm tools; Black Myth: Wukong's
staff, focus, spells, spirits and boss density; a mythic pen-and-ink underworld of hard shadow, saturated colour and gold.
All characters, names and designs are original; the mythology is public-domain Greek myth.

**Premise.** The great bell of the underworld tolled the hours for the dead. It has stopped, and the shades have come loose.
Sui, a stone-born courier of the dead with a bronze left arm, climbs from the bottom of the underworld to ring it.
Something ate the bell.

**The verb is the parry.** Every perfect parry rings a bell note, and a chain climbs the scale. It is the only bell left in the
underworld. Ringing fills qi, qi is ammunition, shots crack poise and open weak points, and openings feed the staff.
Parry → shoot → break → fatal. Turtling, kiting and mashing should all run dry; standing close and answering should not.

## Combat rules (starting numbers; `sim/tuning.ts` is the truth)

- **Health:** Sui 100, 3 sips. General 2300, Abbot 2900, Bell-Eater 3800; Wretch 80 (a full light string and a bit).
- **Perfect parry:** 180 ms from the guard press (220 against fury). No damage, no stamina. +1 qi, +0.5 focus, 0.2 poise to the
  attacker (fury 0.4), chain +1. A press that parries nothing leaves the window at 60 ms for the next 0.4 s: mashing fails.
  Parrying never locks you: you can parry again, attack or shoot at once.
- **Guard:** 35% of the damage becomes `regain` (lost, but recoverable by landing staff hits for ~6 s; being hit wipes it), costs
  stamina, moves at a walk. No stamina: guard breaks, 1 s stagger. Fury goes straight through a guard, and i-frames don't slip it.
- **Shots can be parried back** at the sender for big poise. That's how Brazier Shades and Harpies are meant to be beaten.
- **Dodge:** 0.42 s, i-frames 0.02-0.30, 18 stamina. In the first 160 ms of it: perfect dodge, afterimage, +1 focus, brief slow time (view only),
  and +1 qi if the foe is within 4 m.
- **Staff:** 4-hit light string (13, 13, 16, 26). Heavy: tap (26), or hold to charge (0.75 s; 46 + 26 per focus point spent).
  Heavy pressed mid-string is the varied finisher (`rise`, 41), quick, spends 1 focus. Everything is buffered 150 ms and can cancel into dodge/guard after the strike lands.
- **Arm tools (qi pips, 6).** Needles (1 qi): fast bronze quills, three in a fan (11 each), weak-point bonus. Lance (2 qi): charge 0.7 s, an exploding shell (95), huge poise,
  topples a reeling foe from afar. Thread (1 qi): yanks light foes in off their feet, or flies Sui to heavy ones with a free strike.
  Tap = quick shot at the lock. Hold = over-the-shoulder aim, slow walk. Shooting a foe in the wind-up on the weak point interrupts non-fury strikes.
  Empty needles still fire one worn quill (1 damage, 26 stamina): an answer to a Brazier Shade, not a way to win.
- **Poise:** full → reels, white border, 5 s. Charged heavy or a lance shell topples it → 4.3 s on its knees → interact/light close by = fatal blow (20% of a boss). Decays slowly when left alone.
- **Hold Still** (immobilise): 3 s on everything near in front (bosses 1.6 s), 32 s cooldown; each parry takes 2 s off.
- **Spirits:** each boss but the Bell-Eater leaves a one-shot summon; she carries one, chosen at a shrine. General: rushing triple slash. Oracle: ring of fire beads. Gaoler: chains drag light foes in and crack the rest. Smith: a hammer falls ahead and leaves fire that hurts only foes. Huntress: seven homing arrows. 40 s cooldown.
- **Bronze wheel (2 qi, from the Smith):** flies out through foes and home again, a hit each way. For crowds; the lance is still better on one body.
- **Sparks:** 25, at 100 + 35 per one owned. A full clear buys 14-17 (a test holds it there). Five are relics, each locked until its boss falls.
- **Raised shield (Chain Warden):** light blows and needles from the front do 10% and earn nothing. Heavies, the lance, thread, the wheel, spirits, parries and anything from behind get through.
- **Gourd:** 3 sips, 1 s to drink, 45%, can be hit out of it. Empty, landing 14 staff hits or parries earns one back.
- **Embers:** from kills; dropped on death and recoverable; spent on sparks at shrines.

## The climb

| Area | Mood | What happens |
| --- | --- | --- |
| `grove` The Drowned Halls | Sunken prison-palace: teal and verdigris stone, black-green river with jade veins, fluted columns, chains, black cypress, green braziers | Quiet walk. One Wretch alone (parry). Two Wretches. Shrine 1 near the start. A Brazier Shade across the water (send shots back). **The Threadbare General** in a gated arena. Shrine 2 |
| `stairs` The Cinder Stair | Basalt causeways over a magma sea: maroon rock, orange-gold light, obsidian spikes, giant skulls and ribs, falling embers | Harpies over the drop (shoot), first Drumbearer (fury), mixed pack. **Lance** pickup |
| `temple` The Pale Meadow | A heroes' paradise gone wrong: jade grass, turquoise mist, white marble and gold, rose-magenta trees, broken statues | Ambush, Drumbearer and Brazier Shade, **Thread** pickup. **The Faceless Oracle**: ranged boss, bead volleys. Shrine 3 before it |
| `lake` The Last Shore | Black marble veined with gold, a crimson river, violet dusk, a huge golden sun-disc, banners, obsidian gates | Long silence, no enemies. Shrine 4. **Old Bell-Eater**, two phases. Then ring the bell |

Quiet before every arena. A shrine within ten seconds of every boss. One new idea per encounter; the boss tests it.

## Foes

Internal ids are older than the names.

- **howler, the Wretch**: gaunt shade in a bronze tragedy mask, hooked harpe blade. 2-3 hit strings, last one delayed.
- **lantern, the Brazier Shade**: robed floating wraith whose head is a caged fire. Slow glowing ember shots, backs off. Weak up close.
- **crane, the Bronze Harpy**: metal-feathered bird-woman, hovers 2.5-3.5 m up, throws feathers, swoops. Out of staff reach unless she swoops.
- **drummer, the Drumbearer**: huge stone-and-bronze brute with a war drum on its back. Slow, long reach, shockwave, a fury slam.
- **warden, the Chain Warden**: drowned gaol guard behind a curved bronze tower shield, short spear. Go round it, break it with a heavy, or parry.
- **hound, the Cinder Hound**: a true quadruped with its own skeleton and posture break (`ownPosture`). Bites, leaps, backs off between turns.
- **archer, the Marble Archer**: a statue until woken (`idle` means unawake: hold it dead still). Arrow volleys to parry back, a bow swipe up close.
- **oarsman, the Oarsman**: `elite`: a long duel on the Last Shore. A fatal blow doesn't kill it outright.
- **general** *The Threadbare General*: fallen hoplite champion, tall crested helm, torn cloak, long glaive. A parry teacher: clear rhythm strings of 2-4, one fury thrust. Phase 2 at 50%: faster, leaps, 5-hit string.
- **abbot** *The Faceless Oracle*: very tall veiled seer, blank gold mask, sleeves to the floor, censer staff. Blinks away, bead volleys to parry back, fire on the ground, ash. Phase 2: more beads in rhythm, fury grab.
- **belleater** *Old Bell-Eater*: 3.6 m bull-horned titan, cracked obsidian hide with molten seams, the bronze bell lodged in its chest. Phase 1 heavy slams, bell shockwaves, discs. Phase 2: bell cracked and ringing, long rhythmic strings, fury charge.
- **gaoler** *The Tide-Gaoler* (side): caged helm, anchor on a chain. Dangerous at 4-7 m; his long swings pass over anyone within 2.5 m (`inner`). Phase 2: the helm tears open, a second weight.
- **smith** *Brasshand* (side): one eye, one colossal gauntlet. Three beats and a held one, thrown slag, fire. Phase 2: the hammer runs white-hot.
- **huntress** *The Marble Huntress* (side): the fastest; a bow that splits into twin blades, arrow volleys, skips back. Phase 2: marble falls away to gold.

The three side bosses are optional: the bell asks only for the Bell-Eater. Their arenas are `sides` in `sim/level.ts` and `view/world/areas/sides.ts`, each with one gate and its sign over the turn-off. Shrines 4 and 5 were appended for them; never reorder shrines, saves keep the index.

The first Wretch is slower and only cuts once or twice. A second, short clack sounds 0.28 s before each blow lands.
A boss can't be hurt from outside its arena; embers dropped inside one wait outside its gate.

Tells: every strike has a readable wind-up of at least 0.45 s (0.35 inside a string), never tracks during the last 0.12 s before active.
Fury shows red. Everything else shows by pose. Only one or two foes attack at once; the others circle.

## Posture break

Timing lives in the sim (reeling 5 s, on its knees 4.3 s); the look must never change it. The break snaps (weapon arm and chest flung open, two uneven steps back, gold and white shards), sways open, and gathers itself as time runs out; the topple goes knee by knee, leans on the weapon, and pushes up over the last 0.8 s. Shared in `poses.ts`; creatures without a humanoid rig do their own.

## Look

Pen and ink, gold and fire. Every design is original.

- Shadow is a shape, nearly black, with a hard edge; forms are cut in bold planes with tapering strokes. Flat-banded lit materials, coloured light pools, real sun shadows, ink lines on scenery and hull outlines on figures (`view/ink.ts`), bloom on bright accents only.
- Few, saturated colours per thing: one hue, one accent, gold or bronze trim, ink. No grey, beige or pastel. Paint albedos bright and let the shader make the dark.
- Sharp silhouettes, heroic proportions, one signature shape per character, readable at 12 m. Smooth curves, crisp edges (`view/characters/shade.ts`).
- Ornament: Greek key, laurel, wave scrolls, skulls, chains, spikes, fluted columns, bronze and gold, torn cloth.
- Full resolution, linear-filtered textures drawn with smooth strokes.
- Reserved colours: white-gold `#ffe9a8` parry; red `#ff3b4a` fury; cyan `#7fe9ff` qi. Scenery and costumes must not look like these signals.
- **Interface**: notched obsidian panels, gold double rules and meander accents, crimson and teal fills, ink-brush banners and prompts, a parchment scroll for pickups, slanted health bars, qi crystals, focus bells, medallion touch buttons. The title is an ink wash on one side with the world showing on the other. System serif only.

## Files

| Part | Files |
| --- | --- |
| Contract | `types.ts` (view, events, input), `sim/ports.ts` (hero and foe halves of the sim), `view/characters/rig.ts` |
| Hero, combat, game flow | `sim/tuning.ts` (every number), `sim/hero.ts`, `sim/shots.ts`, `sim/progress.ts`, `sim/game.ts` |
| Foes and bosses | `sim/foes/{data,regulars,bosses}.ts` (moves and strings as data), `sim/foes/enemy.ts` (the brain) |
| Level and scenery | `sim/level.ts`, `view/world.ts`, `view/world/*` |
| Characters | `view/characters/poses.ts` (shared animation), `view/characters/hero.ts`, `view/characters/foes/*` |
| Feel | `view/feel.ts` (hit-stop, shake), `view/camera.ts`, `view/fx.ts`, `view/render.ts` |
| Sound | `audio.ts`, `audio/*` |
| Interface | `ui/*`, `style.css` (tokens). `ui/craft.ts` draws every tile (panels, brush strokes, scroll, gems, bells, medallions) as vector `--ubc-*` properties; text is always real text |

`node src/prototypes/unrung-bell/tests/run.mjs rules` checks the combat rules and plays the level with a bot;
`… run.mjs players all 20` runs seven modelled players through it. Run both after changing numbers.
In dev builds `window.unrung.freeze()` and `unrung.advance(seconds, input)` step the whole game by hand.
