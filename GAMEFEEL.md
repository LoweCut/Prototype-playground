# Game feel ("juice")

How to make the thing you play with feel alive. Read this before building or
polishing anything people poke, throw, steer, hit or stroke.

**What it covers:** the play surface (the canvas, the scene, the toy).
[`DESIGN.md`](DESIGN.md) still owns the interface around it: buttons, menus,
panels, labels. A game's explosion can take a second and overshoot wildly. Its
settings panel can't. DESIGN.md's rules on reduced motion, performance and never
losing input apply to both.

A **must** is a hard rule. A **should** is the default. Points marked with a
letter come from the sources in §13: talks **[V]** **[G]** **[J]**, Disney's
animators **[D]**, Penner on easing **[P]** and Emily Short **[S]**. Unmarked
points are our own, from phones, from this repo and from stepping through the
talks' footage a frame at a time (§12). Numbers are starting points to tune by
hand, unless they're marked as a must.

> Copied from [Adam-Vozzo/Prototype-Playground](https://github.com/Adam-Vozzo/Prototype-Playground/blob/934fbdb3e1fb49692ca62d4eb1d25af45314d3a6/GAMEFEEL.md). "This repo",
> "this library" and the prototypes named as examples (Stillwater, Knack, Soft
> Cube…) mean that one. Links to `src/…` go there too: `createAudio()` and
> `hapticTick()` don't exist here yet, so write or port them when you need them.

---

## 1. Principles

1. **Maximum output for minimum input.** [J] One small touch sets off several
   responses: it moves, it sounds, its neighbours react, something is left
   behind. The piece should answer everything you do to it.
2. **The bare action comes first.** [G] Take away the score, story, art and
   music. If moving around an empty room isn't fun, fix that before adding any
   effect. Juice amplifies a good action and can't rescue a bad one.
3. **Double down on what it's about.** [G] Pick the one verb that matters and
   spend the polish there. A shooter wants kick and shudder. A jumping game wants
   friction, weight and a *still* camera so you can judge the landing.
4. **Juice is information.** [V][G] It closes the loop between what the person
   did and what changed. Every effect should say something: you hit it, it hurt,
   it's nearly broken, you went this way already. The word was coined for
   "constant and bountiful user feedback" that teaches the rules as you play. [S]
5. **Many tiny things, stacked.** [V] No single trick does it. Vlambeer's demo
   gets from lifeless to great in about 30 small steps, many of them a changed
   number.
6. **Leave headroom.** If a footstep uses everything you've got, the boss has
   nothing left. Actions that all have the same intensity turn tedious. [D]
   Decide the biggest moment first and scale down from it (§5).
7. **Make it matter.** [V] The world has to act on the player too. Give the main
   action a small cost or a reason *not* to do it (recoil, slowing down, a turn
   you can't make), and make failure a moment rather than a reset.
8. **People feel it, they don't see it.** [V] Nobody will praise your 20 ms
   pause. They'll say it's fun, or that it isn't. Judge by playing with it on and
   off, and by watching someone else play.

---

## 2. Order of work

Go down the list. Don't skip ahead to screen shake.

1. **Tune the action in a grey box.** Speed, weight, friction, forgiveness (§4).
2. **Fix dull numbers.** Things that take too long to break, too few things to
   hit, a slow repeat rate, tiny projectiles. Changing a value is the cheapest
   juice there is. [V] Push it until it's clearly too much. That's often just
   right. [D]
3. **Add sound.** The most effect for the least work. [J] (§7)
4. **Add contact feedback:** flash, squash, knockback, particles. (§5, §6)
5. **Sort out the camera:** smoothing, framing, then kick and shake. (§8)
6. **Leave marks** so the place remembers what happened. (§9)
7. **Give it stakes and an ending.** [V]
8. **Turn it all off, then on.** Put one `JUICE` multiplier (0–1) on the effects
   so you can compare. At 0 it must still be playable and readable. At 1 it
   should be obvious which you'd rather play.
9. **Hand it to someone who hasn't seen it.** You go numb to your own effects,
   shake most of all. [V] Then cut whatever they found confusing or sickening.

---

## 3. Match the verb

Much of this library is calm and tactile, and the talks are mostly about
shooting things. Translate; don't copy. Nijman says every game wants screen
shake, even a puzzle game. [V] Here principle 3 wins: **shake is not a default.**

| If it's about… | Double down on | Go easy on |
| --- | --- | --- |
| Hitting, shooting, smashing | Hit-stop, knockback, kick, bass, debris | Long wind-ups on the player's own action |
| Jumping, balancing, precision | Weight, landing squash, dust, forgiveness | Any camera shake or sway while aiming |
| Throwing, swinging, flinging | Follow-through, stretch with speed, trails, whoosh that tracks speed | Effects that hide where it will land |
| Stroking, wiping, tearing, drawing | Response that follows the finger exactly, texture sound, marks that stay | Flashes, shake, pop-up praise |
| Strolling, looking, listening | Footfalls, things that notice you, camera drift, ambience that shifts | Anything that interrupts |
| Collecting, matching, chaining | Rising pitch, count-up, a big finish | Making each small pickup loud |

---

## 4. The action itself

- **Respond on the same frame.** The first visible change happens the frame the
  input arrives, even if the full move takes longer.
- **Wind-ups belong to everyone else.** People follow an action when a smaller
  move announces it: a crouch, a draw back, a glance. [D] Give enemies, scenery
  and anything automatic a clear one. On the player's own action it's lag, so put
  the weight in what comes after instead.
- **Direct manipulation is 1:1.** While a finger is down, the thing stays under
  it. Smoothing starts on release, and release keeps the finger's velocity.
- **Forgive near misses.** In a platformer, allow a jump ~100 ms after leaving a
  ledge, remember a press made ~120 ms too early, and nudge past clipped corners.
  `T` in [`src/prototypes/pixel-room/actors.ts`](https://github.com/Adam-Vozzo/Prototype-Playground/blob/934fbdb3e1fb49692ca62d4eb1d25af45314d3a6/src/prototypes/pixel-room/actors.ts) has all three.
- **Give the avatar momentum and friction.** [G] Quick to start, slightly slower
  to stop, and a way to do it well: a held jump goes higher, a good push goes
  further.
- **A finger hides what it touches.** Put the response around or above the
  contact point, not only under it.
- **Make things big.** [V][G] Projectiles, pickups and explosions read best far
  larger than life, more so on a phone. Hit areas can be kinder still.

---

## 5. Impact

When two things meet, fire several cues **on the same frame**. Each is small.
Together they're the hit.

**Bursts start at full size.** In nearly every hit we stepped through, the spark,
flash, blood or number is biggest on its first frame, then thins out over
0.1–0.5 s. Don't ease a burst in: it reads as late and soft. Rings and smoke are
the exception, because they spread.

| Cue | What it does | Start with |
| --- | --- | --- |
| **Contact mark** | A puff, spark or ring *at the point of contact*, so nothing just vanishes [V] | 4–8 particles, gone in 0.1–0.3 s |
| **Launch flash** | A bright blob where the shot or throw leaves, from head-sized to wider than the character [V][G] | One frame, two at most |
| **Hit flash** | The thing that was hit becomes a solid white silhouette, then settles [V][G][J] | 70–130 ms (limits in §10) |
| **Knockback** | It moves away from the hit. A few pixels can change the situation, too [V] | 2–6 px, eased out |
| **Recoil** | The one who acted is pushed back, and so is what they're holding [V][G] | 1–4 px, back in ~100 ms |
| **Hit-stop** | The simulation pauses for an instant so the eye registers it [V][G] | Depends on pace: see below |
| **Squash** | Flatten on contact, wobble back [J] | 10–30%, scaled by speed |
| **Neighbours react** | Nearby things jump, sway or ring a little [J] | ~5% scale, falling off with distance |
| **Sound** | §7 | Same frame, loudness from impact speed |
| **Camera** | §8 | Bigger hits only |

- **Scale every cue from one number,** the impact's strength from 0 to 1. A soft
  touch and a slam then differ everywhere at once. Knack's digger drives its thud
  from impact speed and its puff of dust from how hard the tip bites
  ([`src/prototypes/knack/digger/view.ts`](https://github.com/Adam-Vozzo/Prototype-Playground/blob/934fbdb3e1fb49692ca62d4eb1d25af45314d3a6/src/prototypes/knack/digger/view.ts)).
- **Plan three or four tiers** and keep them apart:

  | Tier | How often | Gets |
  | --- | --- | --- |
  | Touch | Constantly | Sound, tiny squash or puff |
  | Hit | Every second or so | + flash, knockback, haptic tick |
  | Break | Every few seconds | + short hit-stop, debris, small camera kick |
  | Event | Once a minute | + long hit-stop or slow motion, shake, a sound nothing else uses |

- **Match hit-stop to how often hits come.** Rapid fire: 0–30 ms. [V] One
  deliberate blow, like a sword or a hammer: 60–130 ms. The finisher: up to
  300 ms, once. Stillwater uses 25 ms for a kill and 90 ms for a boss (`freeze`
  in [`src/prototypes/stillwater/game.ts`](https://github.com/Adam-Vozzo/Prototype-Playground/blob/934fbdb3e1fb49692ca62d4eb1d25af45314d3a6/src/prototypes/stillwater/game.ts)).
- **Keep something moving in a long stop.** Past about 0.1 s, a dead-still frame
  can pass for a stutter. Hold the bodies and let the spark flicker or the victim
  tremble. Animators found the same with held poses: let them drift a little
  further instead of freezing. [D]
- **Hit-stop must not eat input or stack up.** Keep reading input while the
  simulation is stopped, take the longest pause rather than the sum, and keep the
  total under about 10% of play time.
- **Don't stop a bounce.** A ball gets one flattened frame on the ground. Hold it
  longer and it looks like it's hopping. [D]
- **Destroyed things leave in style.** From dull to good: vanish, fade, fall,
  fall *in the direction they were hit* with some spin, shatter. [J]
- **The aftermath is where the character is.** The swing takes a few frames; what
  follows can last many times longer, and says more. [D] Spend time on the tumble,
  the wobble, the settling dust.
- **Dead things must look dead.** Darken or desaturate debris so nobody mistakes
  it for something still in play. [J]

---

## 6. Motion

- **Nothing teleports.** [J] In the scene, anything that appears, moves, grows or
  leaves is eased. Position, rotation and scale can each have their own curve.
- **People read forces from motion.** [P] When something changes speed or
  direction, they look for what pushed it. If nothing did, it looks yanked by an
  invisible chain. So change velocity suddenly only at a visible hit, and when you
  retarget something mid-move, carry its current velocity over (a spring does).
- **Pick the curve by the cause:**

  | What's happening | Curve |
  | --- | --- |
  | Struck, thrown, or answering a finger | Ease-out: fastest on the first frame |
  | Falling | Real gravity, or quadratic ease-in |
  | Going from one rest to another by itself | Ease-in-out [P] |
  | Arriving with some character | Slight overshoot, then settle [J] |
  | A machine | Linear. On anything else it looks stiff [P] |

  Quadratic and cubic look natural. From the fourth power up it turns
  other-worldly [P], which is good for magic and wrong for a ball.
- **How long it takes says what it is.** [D] The same two poses mean different
  things at different speeds. Disney's list, converted to time at their usual two
  film frames per drawing:

  | Time between poses | Reads as |
  | --- | --- |
  | Under 0.2 s | Struck by something |
  | ~0.3 s | Dodging it |
  | 0.4–0.5 s | A crisp order, a wave over |
  | 0.75 s and up | Searching, thinking, stretching |

- **Spend the time at the poses,** and pass through the middle fast. [D]
- **Move in arcs.** [D] Living things rarely travel in straight lines. Easing x
  and y with the same curve draws a straight line, so give them different curves
  or a control point. The blow itself can be straight; the wind-up and the
  follow-through sweep.
- **Overshoot and bounce are welcome here.** [J] Going slightly past the target
  and settling gives things mass. Keep the interface on DESIGN.md §7's curves.
- **Break up the lockstep.** [J] When many things move together, give each a
  small random delay (0–150 ms). It costs one line and stops them looking like a
  spreadsheet. Paired parts too: two arms doing exactly the same thing look
  wooden. [D]
- **Squash and stretch keeps volume,** like a half-filled flour sack. [D] Longer
  means thinner: scale one axis by `s` and the other by `1 / s`. Stretch along the
  velocity while it's fast, squash along the contact for the hit, and stay round
  at the slow top of the arc.
- **Nothing stops all at once.** First one part, then another. [D] Hair, scarves,
  tools and tails start after the body and settle after it. Vlambeer's lagging gun
  began as a bug and stayed because it looked carried. [V] For springs, see
  `follower()` in [`src/prototypes/ebblight/kit/spring.ts`](https://github.com/Adam-Vozzo/Prototype-Playground/blob/934fbdb3e1fb49692ca62d4eb1d25af45314d3a6/src/prototypes/ebblight/kit/spring.ts).
- **One thing at a time.** [D] A smaller action supports the main one and never
  competes with it. Anything people need to notice, like a score or a change of
  face, comes just before or after the big move. In the middle it's lost.
- **Step the pose, not the position.** Pixel art can animate at 12 fps, but
  anything touching the ground has to move every frame while the camera does, or
  its feet slide. [D]
- **Vary what repeats.** Slight spread, rotation, size or timing on every shot,
  step and splash, so no two look stamped. [V]
- **Smooth with time, not frames.** The classic "move 10% of the way every
  frame" [J] runs twice as fast on a 120 Hz phone. This feels the same everywhere:

  ```ts
  x += (goal - x) * (1 - Math.exp(-dt / 0.16)); // 0.16 s ≈ 10% per frame at 60 Hz
  ```

- **Give it a face, when it suits.** [J] Eyes that blink and look at the action
  add more personality than any effect here for the work involved. Without a face,
  let things notice you: turn, lean, startle, relax.
- **Reward poking.** [J] A surprising answer to something people weren't meant to
  try is juice, and needs no particles. Text games do it with nothing else: a fun,
  unique reply to as many commands as possible. [S]

### Disney's twelve principles

All twelve [D], in the book's order, with what each means when someone is playing
rather than watching. The biggest difference: a film can make people wait and a
toy can't, so the player's own action answers first and performs second.

1. **Squash and stretch.** Living things change shape as they move; only rigid
   things don't. Volume stays the same. How much something squashes tells people
   what it's made of, so a stone gets none and a slime gets a lot. (Above; bounces
   in §5.)
2. **Anticipation.** A small move announces the big one, usually in the opposite
   direction. It also makes surprises work, because a surprise needs an
   expectation to break. Use it on everything except the player's own action (§4).
3. **Staging.** Present one idea at a time so nobody can miss it: clear outline,
   nothing in front, and the camera at the right distance. If the feet matter,
   show the feet. (Silhouette test in §10, framing in §8.)
4. **Straight ahead and pose to pose.** Two ways to make movement. *Straight
   ahead* works forward from the first drawing and finds out where it ends up:
   lively and surprising, but hard to land on a mark. *Pose to pose* fixes the key
   drawings first and fills the gaps: clear and controlled, but wooden if the
   poses don't relate. In code, that's simulation against keyframes:
   - Simulate what's loose or poked: cloth, hair, debris, water, ragdolls.
   - Set poses for what must read or land exactly: a wind-up, a grab, a reaction,
     a victory.
   - Best is both. Plan the poses, then let the loose parts simulate on top.
5. **Follow through and overlapping action.** Parts stop at different times, soft
   parts drag behind hard ones, and a held pose keeps drifting. The ending says
   the most. (Above; aftermath and long stops in §5.)
6. **Slow in and slow out.** Most of the time goes to the poses, with a quick
   passage between. Do it to everything and it turns mechanical, so match the
   curve to the cause. (Above.)
7. **Arcs.** Swings, turns, nods and steps curve. Straight paths are for machines
   and for the blow itself. (Above.)
8. **Secondary action.** A second, smaller action that supports the first: someone
   sad wipes away a tear while turning to go. If it's more interesting than the
   main action, it's the wrong one. Get the main action right on its own, then
   add this in a second pass. (Above.)
9. **Timing.** The number of frames between two poses decides what they mean, and
   shows mood: the same turn of the head can be nervous, relaxed or lethargic.
   (Table above.)
10. **Exaggeration.** Find the essence and push that: if it's sad, make it sadder;
    if it's heavy, heavier. It doesn't mean distorting everything, and it stops
    where people stop believing it. (How far to push: §2.)
11. **Solid drawing.** Things need weight, depth and balance from every angle. In
    2D, let light, overlap and shadow agree on one form. In 3D, check it from the
    angles the player can reach, not only the best one. Avoid *twins*, where left
    and right match exactly: shift the weight, tilt the head, offset one arm. Prefer
    shapes that look ready to move, one side straighter and the other fuller.
12. **Appeal.** People should enjoy looking at it. That isn't the same as cute:
    villains need it just as much. It comes from charm, simple shapes and a clear
    design, and it's lost to clutter, clumsy shapes and awkward moves. Test it
    standing still with every effect off. If nobody wants to touch it, no amount of
    juice will help.

For building characters, use the `character-modelling` skill. It covers proportions,
posing and review; 4, 11 and 12 apply there too.

---

## 7. Sound & haptics

- **Sound changes what people see.** Two circles crossing look like they pass
  through each other. Add a click as they meet and they bounce. [J] Every contact
  that matters gets a sound.
- **Give hits weight.** [V][G] More low end makes the same action feel stronger.
  Phone speakers barely play deep bass, so also put body in the 150–400 Hz range
  and check on a real phone, not only on headphones.
- **Never play the same sound twice in a row.** [G] Vary pitch by ±3–8% and level
  a little, or rotate a few samples. Give each sound a minimum gap so twenty hits
  in a frame don't clip. [`src/prototypes/stillwater/sound.ts`](https://github.com/Adam-Vozzo/Prototype-Playground/blob/934fbdb3e1fb49692ca62d4eb1d25af45314d3a6/src/prototypes/stillwater/sound.ts) does both.
- **Raise the pitch along a streak.** [G] It says "keep going" with no text.
  Paddle Bounce climbs a pentatonic scale ([`src/prototypes/paddle-bounce/sound.ts`](https://github.com/Adam-Vozzo/Prototype-Playground/blob/934fbdb3e1fb49692ca62d4eb1d25af45314d3a6/src/prototypes/paddle-bounce/sound.ts)).
- **Tie continuous sounds to speed:** drag, whoosh, purr, scrape. Silence when
  still makes movement louder.
- **Quiet is a tool.** Duck the ambience for a moment under the biggest hit.
- **Haptics go with a sound or a visual, never alone.** Use `hapticTick()` from
  [`src/lib/haptics.ts`](https://github.com/Adam-Vozzo/Prototype-Playground/blob/934fbdb3e1fb49692ca62d4eb1d25af45314d3a6/src/lib/haptics.ts) for contact moments, not continuously. On iOS it only fires
  inside a tap and has one strength, so a mid-air collision won't tick there.
- Start audio with `createAudio()` from [`src/lib/audio.ts`](https://github.com/Adam-Vozzo/Prototype-Playground/blob/934fbdb3e1fb49692ca62d4eb1d25af45314d3a6/src/lib/audio.ts) inside a tap. The piece
  **must** still make sense muted.

---

## 8. Camera

Get the framing right before you shake anything.

- **Frame what matters, not the player.** [V][G] Look ahead in the direction of
  travel or aim, and lean toward threats and goals before they arrive. The person
  already knows where they are.
- **Smooth the follow** so it trails slightly (a time constant of 0.1–0.2 s).
  [V] When precision matters, hold still inside a dead zone.
- **Kick first, then shake.** [V] A kick is one shove with a direction: away from
  the shot, or along the blow. It says more than random jitter and tires people
  less. The Breakout demo's shake is only this: a push along the ball's path that
  springs back. [J]
- **Shake is for the top tiers.** It grows with the *square* of the impact, so
  small hits barely register, and it's gone within ~0.3 s. Take the strongest
  value, never the sum.
- **Shake the world, not the interface.** Controls and score stay put so targets
  don't move under a thumb. Convert touches using the camera *without* its shake.
- **Cap the total offset** at about 3% of the screen's short side (~12 px on a
  phone), and draw the scene at least that far past its edges so no gap shows.
- **Slow motion** is for once-a-minute moments. It can be crude: Nijman's is just
  the frame rate dropped to 10. [V]

---

## 9. Permanence

Let the place remember. [V][G] Marks, debris, spent shells, footprints, wiped
frost and settled dust turn an effect into history, and show people where they've
been.

- **Default to keeping things.** Ask why it should disappear, not why it should
  stay. Smoke that hangs after the noise stops counts too. [V]
- **Give misses somewhere to land.** [V] Scenery that breaks, rings or sways makes
  every attempt do something.
- **On a phone, bake it.** Once debris settles, draw it once into an offscreen
  canvas or texture and drop the object. A thousand marks then cost the same as
  one.
- Where people would expect it, save the state so it's still there next visit.

---

## 10. Limits

These win over everything above.

**Comfort (must)**

- **Reduced motion** removes shake, camera kick, sway, zoom punches and slow
  motion. Keep sound, haptics, colour and small squashes so impacts still read.
  Check it live; people change it mid-session.
- **Offer a "Screen shake" toggle** if shake happens in normal play. Soft Cube has
  one. Nuclear Throne had to add one because players were getting nauseous. [V]
- **No strobing.** Nothing bigger than about 150 × 150 CSS px in total may flash
  more than three times in any second
  ([WCAG 2.3.1](https://www.w3.org/WAI/WCAG22/Understanding/three-flashes-or-below-threshold.html)).
  For a big moment use one soft flash that fades, never a flicker, and avoid
  saturated red. The Breakout finale breaks this, so don't copy that part: it
  repaints the whole background in random colours on every block, about five
  flashes in 1.2 s at its busiest.
- **No cue stands alone.** Anything people need to know comes through at least two
  of sight, sound and touch.

**Readability (must)**

- You can always find the player, the threat and the goal in one glance. If an
  effect covers them, shrink it, move it behind, or shorten it.
- Effects use different colours or brightness from things you can interact with.
- **Silhouette test.** Fill the main shapes with one flat colour. You should still
  be able to tell what each is doing. [D] A white hit flash does exactly this to
  the pose, so a muddled one shows.

**Performance (must)**

- **60 fps on a mid-range phone with everything firing at once.** A dropped frame
  undoes more feel than the effect added. Test the worst moment, not the average.
- Cap and pool particles (Stillwater stops at 180 sparks). When the cap is hit,
  drop the least important, not the newest.
- Use delta time for everything, including shake and hit-stop, and clamp it after
  a pause.
- Don't write a particle engine. [J] An array, a loop and a cap is enough.

---

## 11. Recipe: kick, shake and hit-stop

Copy it and tune it. All times are in seconds, so it feels the same at 60 and
120 Hz.

```ts
const JUICE = 1; // 0 = off, to compare
let shakeOn = true; // false for reduced motion or the "Screen shake" toggle
let shake = 0, stop = 0, t = 0;
const kick = { x: 0, y: 0 };

/** power: 0–1. dx, dy: unit direction to shove the camera, if there is one. */
function impact(power: number, dx = 0, dy = 0): void {
  shake = Math.max(shake, power); // the strongest wins, never the sum
  stop = Math.max(stop, JUICE * (power < 0.3 ? 0 : 0.02 + 0.07 * power * power));
  kick.x = dx * 6 * power;
  kick.y = dy * 6 * power;
}

function frame(dt: number): void {
  dt = Math.min(dt, 0.05);
  t += dt;
  readInput(); // every frame, so a press during a stop isn't lost
  if (stop > 0) stop -= dt;
  else step(dt);

  shake = Math.max(0, shake - dt / 0.3); // a full shake is gone in 0.3 s
  const settle = Math.exp(-dt / 0.05);
  kick.x *= settle;
  kick.y *= settle;
  const follow = 1 - Math.exp(-dt / 0.12);
  camera.x += (goal.x - camera.x) * follow; // convert touches with this one
  camera.y += (goal.y - camera.y) * follow;

  const on = shakeOn ? JUICE : 0;
  const px = 7 * shake * shake * on; // squared: small hits stay small
  draw(
    camera.x + kick.x * on + px * Math.sin(t * 143),
    camera.y + kick.y * on + px * Math.cos(t * 178),
  );
}
```

The stops here suit a game with frequent hits. For slow, heavy blows, raise `0.07`
to about `0.11`, and trigger a longer finisher by hand.

### Values from the Breakout demo

Read from the [demo's source](https://github.com/grapefrukt/juicy-breakout) [J],
on an 800 × 600 stage at 60 fps. It's a loud demo on purpose, so treat these as
the top of the range.

| Effect | Value |
| --- | --- |
| Screen push on a bounce | Peaks at ~6 px (1% of the height) by the 4th frame, springs back, settled in ~0.8 s |
| Ball pops when it hits | To 2.5× size, back to normal in ~0.2 s |
| Ball flashes white | Fades over 0.7 s with a slight overshoot |
| Every block jumps | +20% in 0.05 s, elastic return over 0.6 s, random delay up to 0.02 s |
| Blocks arrive | 0.7 s, from above, tilted up to 45° and at 20% size |
| Paddle stretches as it moves | Width +1% per px it moved, height shrinks half as much |
| Puff on contact | 5 particles in a 90° fan, 0.3–0.6 s, each a slightly different shade |
| Confetti off the paddle | 20 pieces, up to 0.3 s random delay |
| Block sounds | 12 plings played in order, one per block, starting over after 1 s without a hit |
| Broken block | Darkened to 70%, pushed by the ball, falls and spins for 2 s |

---

## 12. Frame by frame

What the talks' example games do on screen, measured from the video. Open the
links to see each one; on YouTube, pause and press `.` or `,` to step a frame.
The footage is 25 or 30 fps, so times are good to about ±0.04 s.

### Hits

| Watch | What happens |
| --- | --- |
| [Nuclear Throne, slowed down](https://youtu.be/216_5nu4aVQ?t=176) [G] | A round flash wider than the character for one game frame. The bullet is nearly as tall as the character. On contact the enemy is solid white with a yellow burst for two game frames, *then* gets knocked back. It flashes again as it dies, fades to a dark corpse, and stays |
| [Nuclear Throne, full speed](https://youtu.be/216_5nu4aVQ?t=178) [G] | The camera jumps ~2% of the screen height in one frame, opposite the shot, then two or three shrinking wobbles. All over in ~0.17 s |
| [Vlambeer's demo](https://youtu.be/AJdEqssNZ-U?t=1001) [V] | A white disc the size of the character's head as it fires, one video frame. Each hit turns the enemy into a white silhouette for ~0.08 s |
| [Street Fighter II](https://youtu.be/216_5nu4aVQ?t=185) [G] | Both fighters hold the contact pose for ~0.3 s. The spark flickers for the first half and is gone before they move again |
| [Wind Waker](https://youtu.be/216_5nu4aVQ?t=189) [G] | Ordinary hits hold ~0.1 s. The last one holds ~0.3 s under a burst that fills much of the screen, and only fades once time restarts |
| [Shantae](https://youtu.be/216_5nu4aVQ?t=193) [G] | White silhouette for ~0.13 s, a star at the contact point, then a ring that grows for ~0.27 s. The new pose shows after the flash, not during it |
| [Super Mario World](https://youtu.be/216_5nu4aVQ?t=225) [G] | A shell runs through a line of enemies, one every ~0.07 s. Each gets a white star, flips off along the same arc, and leaves its score: 200, 400, 800, up to an extra life in red. The numbers hang in a row, so you read the chain after it's over |
| [Castle Crashers](https://youtu.be/216_5nu4aVQ?t=199) [G] | A hit every ~0.4 s. The damage number is largest on the contact frame and shrinks to its reading size within ~0.12 s |

So a good hit has an order: **contact** (flash, spark and sound at full strength,
everything held), **release** (knockback, camera, debris), then **settle** (the
number drifts, dust thins, the body lies there).

### Bursts and explosions

| Watch | What happens |
| --- | --- |
| [Vlambeer's explosion](https://youtu.be/AJdEqssNZ-U?t=1641) [V] | Two plain circles, four or five characters wide: solid black for ~0.12 s, then solid white for ~0.12 s, then gone. Later, dark smoke [hangs around](https://youtu.be/AJdEqssNZ-U?t=1818) for seconds |
| [Super Time Force](https://youtu.be/216_5nu4aVQ?t=205) [G] | Flat squares, circles and outlines in white, yellow, orange and cyan, changing shape almost every frame. Done in ~0.45 s |
| [Ridiculous Fishing](https://youtu.be/216_5nu4aVQ?t=168) [G] | A blood burst bigger than the fish on its first frame, thinning in see-through layers over ~0.5 s as the money pops out |
| [Super Time Force, running](https://youtu.be/216_5nu4aVQ?t=209) [G] | Small grey puffs where each jump starts and lands. They stay put after the character has gone |

Simple shapes at high contrast beat detailed ones that are too small or too
faint. Reach for two circles before a particle texture.

### Before and after

The quickest way to see all of this at once. Both talks replay the plain version
right before the finished one.

- Vlambeer: [plain](https://youtu.be/AJdEqssNZ-U?t=1806), then
  [juicy](https://youtu.be/AJdEqssNZ-U?t=1818). [V] Same level, same character,
  same enemies.
- Breakout: [plain](https://youtu.be/Fy0aCDmgnxg?t=854), then
  [juicy](https://youtu.be/Fy0aCDmgnxg?t=869). [J] The balls and trails end up
  covering the screen, which suits a finale and nothing else.

---

## Checklist

Run before merging anything with a play surface, along with DESIGN.md §11.

- [ ] The bare action is fun in an empty room with every effect off.
- [ ] You can name the one verb, and most of the polish is on it.
- [ ] Every input changes something on the same frame.
- [ ] Every contact has a mark, a sound and a reaction, scaled by strength.
- [ ] Small, medium and big moments are clearly different sizes.
- [ ] Bursts are at full size on their first frame.
- [ ] Nothing changes speed or direction without a visible cause.
- [ ] It has appeal: you'd want to touch it standing still, with every effect off.
- [ ] Repeated sounds and effects vary; nothing plays identically twice in a row.
- [ ] The camera shows what's coming, and controls stay still when it shakes.
- [ ] Something is left behind after a minute of play.
- [ ] Player, threat and goal are readable at the busiest moment, and the main
      shapes pass the silhouette test.
- [ ] 60 fps on a phone at that same moment; same feel at 60 and 120 Hz.
- [ ] Reduced motion: no shake, kick or slow motion, and impacts still read.
- [ ] Shake can be turned off. No large flashes more than three times a second.
- [ ] Makes sense muted.
- [ ] Someone who hasn't seen it has played it.

---

## 13. Sources

- **[V]** Jan Willem Nijman (Vlambeer),
  [The art of screenshake](https://www.youtube.com/watch?v=AJdEqssNZ-U), 2013.
  Turns a dull shooter into a good one, one small change at a time. In his order:
  basic animation and sound, less enemy health, faster fire, more enemies, bigger
  bullets, muzzle flash, faster bullets, less accuracy, impact effects, hit
  animation, enemy knockback, permanence, camera smoothing, camera framing, screen
  shake, player knockback, hit-stop, gun lag, gun kick, strafing, spent shells,
  more bass, a triple machine gun, random explosions, faster enemies, more of them,
  even faster fire, camera kick, bigger explosions, lingering smoke, and finally a
  way to lose.
- **[G]** Mark Brown (Game Maker's Toolkit),
  [Secrets of Game Feel and Juice](https://www.youtube.com/watch?v=216_5nu4aVQ),
  2015. Five minutes on why controls come first and why polish should speak to
  what the game is about.
- **[J]** Martin Jonasson & Petri Purho,
  [Juice it or lose it](https://www.youtube.com/watch?v=Fy0aCDmgnxg), 2012. The
  same treatment for Breakout: easing, squash and stretch, sound, particles, shake
  and a face.

- **[D]** Disney's twelve principles of animation, from chapter 3 of *The Illusion
  of Life* by Frank Thomas and Ollie Johnston, 1981. All twelve are listed in §6,
  in our own words. It's a book, so the pages aren't copied here.
- **[P]** Robert Penner, [Easing functions](https://robertpenner.com/easing/). The
  curves most tools use, and
  [the chapter that explains them](https://robertpenner.com/easing/penner_chapter7_tweening.pdf)
  (PDF, 2002). [easings.net](https://easings.net/) shows them side by side.
- **[S]** Emily Short,
  [Make it juicy!](https://emshort.blog/2008/05/24/make-it-juicy/), 2008. Juice
  in games made only of text. She quotes the article that coined the word,
  [How to Prototype a Game in Under 7 Days](https://www.gamedeveloper.com/game-platforms/how-to-prototype-a-game-in-under-7-days).

Also on the Breakout demo's reading list, not studied for this guide: Steve
Swink's book *Game Feel*.
