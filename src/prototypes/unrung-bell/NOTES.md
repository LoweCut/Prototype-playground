# The Unrung Bell: design notes

A 10-15 minute third-person soulslike slice. Lies of P's parry, poise-break and arm tools; Black Myth: Wukong's
staff, focus, spells, spirits and boss density; a liminal, dreamy, Dreamcast-era low-poly look after nophenia.
All characters, names and places are original; the mythology is the public-domain *Journey to the West*.

**Premise.** The mountain's great bell stopped ringing, and everything that lived by its hours came loose. Sui, a small
stone-born monkey courier with a lacquered wooden left arm, climbs to find out why. Something ate the bell.

**The verb is the parry.** Every perfect parry rings a bell note, and a chain climbs the scale. It is the only bell on the
mountain. Ringing fills qi, qi is ammunition, shots crack poise and open weak points, and openings feed the staff.
Parry → shoot → break → fatal. Turtling, kiting and mashing should all run dry; standing close and answering should not.

## Combat rules (starting numbers; `sim/tuning.ts` is the truth)

- **Health:** Sui 100, 3 sips. General 2300, Abbot 2900, Bell-Eater 3800; howler 80 (a full light string and a bit).
- **Perfect parry:** 180 ms from the guard press (220 against fury). No damage, no stamina. +1 qi, +0.5 focus, 0.2 poise to the
  attacker (fury 0.4), chain +1. A press that parries nothing leaves the window at 60 ms for the next 0.4 s: mashing fails.
  Parrying never locks you: you can parry again, attack or shoot at once.
- **Guard:** 35% of the damage becomes `regain` (lost, but recoverable by landing staff hits for ~6 s; being hit wipes it), costs
  stamina, moves at a walk. No stamina: guard breaks, 1 s stagger. Fury goes straight through a guard, and i-frames don't slip it.
- **Shots can be parried back** at the sender for big poise. That's how lanterns and cranes are meant to be beaten.
- **Dodge:** 0.42 s, i-frames 0.02-0.30, 18 stamina. In the first 160 ms of it: perfect dodge, afterimage, +1 focus, brief slow time (view only),
  and +1 qi if the foe is within 4 m.
- **Staff:** 4-hit light string (13, 13, 16, 26). Heavy: tap (26), or hold to charge (0.75 s; 46 + 26 per focus point spent).
  Heavy pressed mid-string is the varied finisher (`rise`, 41), quick, spends 1 focus. Everything is buffered 150 ms and can cancel into dodge/guard after the strike lands.
- **Arm tools (qi pips, 6).** Needles (1 qi): fast plucked hairs, three in a fan (11 each), weak-point bonus. Lance (2 qi): charge 0.7 s, an exploding shell (95), huge poise,
  topples a reeling foe from afar. Thread (1 qi): yanks light foes in off their feet, or flies Sui to heavy ones with a free strike.
  Tap = quick shot at the lock. Hold = over-the-shoulder aim, slow walk. Shooting a foe in the wind-up on the weak point interrupts non-fury strikes.
  Empty needles still fire one worn hair (1 damage, 26 stamina): an answer to a lantern, not a way to win.
- **Poise:** full → reels, white border, 5 s. Charged heavy or a lance shell topples it → 3.5 s on its knees → interact/light close by = fatal blow (20% of a boss). Decays slowly when left alone.
- **Hold Still** (immobilise): 3 s on everything near in front (bosses 1.6 s), 32 s cooldown; each parry takes 2 s off.
- **Spirits:** beating the General or the Abbot gives a one-shot summon (General: rushing triple slash; Abbot: ring of fire beads). 40 s cooldown.
- **Gourd:** 3 sips, 1 s to drink, 45%, can be hit out of it. Empty, landing 14 staff hits or parries earns one back.
- **Embers:** from kills; dropped on death and recoverable; spent on sparks at shrines.

## The climb

| Area | Mood | What happens |
| --- | --- | --- |
| `grove` Bamboo Below | Pale teal-green mist, tall bamboo, flooded path, a lone red doorframe | Quiet walk. One howler alone (parry). Two howlers. Shrine 1 near start. A lantern across water (send shots back). **The Threadbare General**, moon-gate arena. Shrine 2 |
| `stairs` Thousand Steps | Overcast violet-white snow, huge concrete slab stairs up a void, prayer flags, half-buried Buddha heads | Cranes over the drop (shoot), first drummer (fury), mixed pack. **Lance** pickup |
| `temple` Ash Temple | Burnt dusk: plum sky, ember orange, tilted columns, headless statues, floating doors | Ambush, drummer + lantern, **Thread** pickup. **The Faceless Abbot**: ranged boss, bead volleys. Shrine 3 before it |
| `lake` The Still Lake | Black mirror water under a giant pale moon, clocks/bells hanging in the sky, white stone causeway | Long silence, no enemies. Shrine 4. **The Bell-Eater**, two phases. Then ring the bell |

Quiet before every arena. A shrine within ten seconds of every boss. One new idea per encounter; the boss tests it.

## Foes

- **howler**: thin upright wolf in a paper mask, hooked blade. 2-3 hit strings, last one delayed.
- **lantern**: drifting acolyte with a lantern for a head. Slow glowing ember shots, backs off. Weak up close.
- **crane**: folded-paper crane, hovers 2.5-3.5 m up, throws feathers, swoops. Out of staff reach unless it swoops.
- **drummer**: squat stone brute with a drum on its back. Slow, long reach, shockwave, a fury slam.
- **general** *The Threadbare General*: lean wolf captain, torn banner cape, long glaive. A parry teacher: clear rhythm strings of 2-4, one fury thrust. Phase 2 at 50%: faster, leaps, 5-hit string.
- **abbot** *The Faceless Abbot*: very tall fox-monk, blank paper face, sleeves to the floor, censer staff. Blinks away, bead volleys to parry back, fire on the ground, ash. Phase 2: more beads in rhythm, fury grab.
- **belleater** *Old Bell-Eater*: 3.6 m bear, bronze bell lodged in its chest, ember seams. Phase 1 heavy slams, bell shockwaves, discs. Phase 2: bell cracked and ringing, long rhythmic strings, fury charge.

The first howler is slower and only cuts once or twice. A second, short clack sounds 0.28 s before each blow lands.
A boss can't be hurt from outside its arena; embers dropped inside one wait outside its gate.

Tells: every strike has a readable wind-up of at least 0.45 s (0.35 inside a string), never tracks during the last 0.12 s before active.
Fury shows red. Everything else shows by pose. Only one or two foes attack at once; the others circle.

## Look

After nophenia (from written descriptions; we couldn't see screenshots): Dreamcast/PS1-era low-poly, Y2K dreamcore, liminal and brutalist
spaces, cute painted-face characters in huge empty places, calm with unease. So:

- Simple low-poly forms, smooth curves with crisp edges (`view/characters/shade.ts` splits normals only at real corners; metal and lacquer pass `HARD`, never `flatShading` on a character), small nearest-filtered canvas textures (32-128 px), painted faces on a decal. No outlines, no PBR, no bloom.
- One dominant hue per area, fog in the sky's horizon colour, gradient sky with one enormous simple thing in it.
- Vast scale, few objects, each deliberate. Brutalist slabs instead of ornate temples. One out-of-place object per area
  (a red plastic chair, a standing door, a vending machine glowing in the snow, a train signal, clocks in the sky).
- Rendered at ~360 lines, light ordered dither, mild vertex snap on scenery only. Characters stay clean.
- Reserved colours: warm white-gold `#ffe9a8` parry; red `#ff3b4a` fury; cyan `#7fe9ff` qi. Scenery stays off all three (Sui's vermilion scarf is the exception).
- Palettes: grove sky `#7e9a96`→`#c3d1be`, ground `#4f5a42`; stairs `#8fa3c4`→`#dce3ee`, slab `#5d6474`, snow `#eef1f6`; temple `#241a36`→`#8a4f5c`, ground `#2e2826`, ember `#ff7a2f`; lake sky `#0b0d1a`→`#2b3354`, moon `#f3ead2`, stone `#c9ccd6`.
- **Sui**: ~1.35 m, about 4 heads tall, big round head, cream heart-shaped painted face with large dark eyes, ash-brown tufty fur, long tail, off-white short robe with black cord bow, black shorts, bandaged shins, vermilion scarf with trailing tails, lacquered jointed wooden left arm (black and red), long iron-tipped staff.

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
| Interface | `ui/*`, `style.css` (tokens). `ui/craft.ts` paints every tile (lacquer, brass, bells, lanterns, paper) as `--ubc-*` properties; text is always real text |

`node src/prototypes/unrung-bell/tests/run.mjs rules` checks the combat rules and plays the level with a bot;
`… run.mjs players all 20` runs seven modelled players through it. Run both after changing numbers.
In dev builds `window.unrung.freeze()` and `unrung.advance(seconds, input)` step the whole game by hand.
