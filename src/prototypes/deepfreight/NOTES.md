# Deepfreight

A roguelike fishing boat. Systems from *Dredge*, look from *WEBFISHING*, world and escalation from *Risk of
Rain 2*. Our own names, creatures, text and art: borrow how those games work, never their content.

## Premise

The freight hauler *Ansel* came apart in orbit and its parcels fell into an alien ocean. You're a small
animal in a small boat, paid to recover the mail. The crew never mentions that the sea is also reading it.

## A run (25 min, four places and the one below, one clock)

1. **Day (90 s).** Start at the dock. Fish spots; every catch must fit a 6 × 5 hold beside your gear.
2. **Sell** for scrip, **open pods** for freight. Items bolt to the boat, stack without limit, take no cells.
3. **Dusk (15 s).** A bell; day fish sink, night fish surface (worth 2-3×, stranger). The dock is safe.
4. **Night (45 s).** Dread climbs in the dark. At 25 the sea lies to you (phantoms), at 50 the Pale Trawler
   hunts, at 75 the lies have teeth.
5. **The Lift.** Feed it fish (sell or feed?), then hold its circle for 45 s against the boss and a swarm.
   Leave for the next place.
6. **Return Address.** The fourth Lift goes down: no dock, land or fish, only a sealed arena with six pillars and
   **the Sender**, who posted it all and wants it back. Three phases (moves in `sim/sender.ts`); then dawn, the
   Lift home and Marge's letter.

The pull: *one more fish*. Clock, hold, freshness and dread all converge at dusk, and the threat rises
with the clock, never with the place. A bad cast costs time, never the fish.

| Rule | Number |
| --- | --- |
| Threat | `c = (1 + 0.08·min) · 1.15^stage` (`min` = run clock) |
| Enemy hull / damage | `1 + 0.7(c−1)` / `1 + 0.3(c−1)` |
| Prices | `base · c^1.1`; fish prices rise with stage |
| Clock | full speed moving, fighting or fishing; 12% adrift; stopped in hold, shop, menus |
| Damage | any hit ≥ 12% of max hull also breaks a hold cell; what was there floats for 10 s |
| Boost | 4 s of heat, then it overheats and breaks |
| Dread | unlit night +1.6/s, less with a better lamp, dock −12/s, day −3/s |

## Who owns what

| Files | What |
| --- | --- |
| `types.ts`, `data/` | The contract and content |
| `sim/` | Rules only: no three, no DOM. Runs headless |
| `view/kit.ts`, `render.ts`, `waves.ts` | Shared look: low-res frame × tint of the hour; alpha carries lamplight |
| `view/…` | `environment` (sea, land, places), `boat` (boat, crew, freight), `creatures`, `fx`, `sprites` (2D icons) |
| `ui/` | HUD, touch controls, hold, minigames, dock, menus |

## Look

Near-unlit flat facets, no outlines on 3D, blob shadows, cream `#ffeed5` for white and navy `#101c31` for
black, torn cream foam where sea meets anything. Faces are inked 2D decals. Fish are pixel sprites. Friends
bounce; hostiles hold still, then jerk, and their pupils shrink in one frame. Saturated `#ff0031`/`#ff617b`
means danger and nothing else; mint lanes show the gaps in a wave.

## Balance

Tuned with a headless bot that plays whole runs, reels at 70% accuracy and dodges with slow, noisy reactions.
It should mostly sink in the second to fourth place at 10-17 minutes, and win now and then. Per place that means
about 5 minutes, 4 pods, 6 items, and a Lift fight of 45-110 s. If you change enemy numbers, check that again.

Bosses climb by place through what they do: each has new moves, second halves and shorter rests (table in
`sim/bosses.ts`; no telegraph under 0.8 s, and every move leaves a way out). The bot loses about 0%, 15%, 55% and
75% of the fights in places 1-4. They pay for it: 75% of your hull back between places, and a rare from the boss
20% of the time, +20% per place. The Sender is fought at full hull, with 35% back at each phase; with 25 items a
careful bot wins about 85% of the time, an average one 65%, a careless one 30%, in 2.5-3.5 minutes. After 130 s
it starts to give way, so a weak build still gets there.

## Interface materials

The interface is made of things from the game, in 3 px pixels: deck planks for readouts, parcel card with tape
for anything you open, paper labels for words, painted planks for buttons, a rope coil and float for the
thumbstick. `ui/pixels.ts` draws them and `skin.css` applies them, over the layout in `style.css` and
`panels.css`. No rounded corners. Small drawings (eye, dial, chart, lettering, hull) are drawn at low resolution
and passed through `snap()`. Names, numbers and buttons use Jersey 20 (OFL); sentences stay in the plain font so
they're easy to read.
