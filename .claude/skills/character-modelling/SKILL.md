---
name: character-modelling
description: Model a textured, animated 3D character in Blender from a reference image and export it as a GLB for a prototype. Use when asked to model, sculpt, build or fix a 3D character, figure or creature, to match a character to reference art, or to review a character model's hands, hair, clothing, pose or shading.
---

# Character modelling

Build the character with Blender Python scripts, render it, compare it with the
reference, fix what differs, and repeat.

**Read [REFERENCE.md](REFERENCE.md) in full before modelling.** It is the method:
reading the reference, foreshortening, hands, hair, clothing, shading, and the
close-up review. It was copied unchanged from
[Adam-Vozzo/Prototype-Playground](https://github.com/Adam-Vozzo/Prototype-Playground/tree/main/tools/characters),
so some of it describes that repo. Where the two differ, this page wins.

## What's different in this repo

| REFERENCE.md says | Here |
| --- | --- |
| Blender at `C:/Program Files (x86)/…` | Use `blender` if it's installed. Otherwise install Blender as a Python module (below). |
| `node tools/characters/capture.cjs <Name>`, `details.cjs`, `capture.ts` | Not in this repo. Use `scripts/review.py` (below). |
| Export to `src/prototypes/characters/<Name>.glb` | Export into the prototype that uses it: `src/prototypes/<slug>/<Name>.glb`. |
| "Shared viewer", "integrating agent" | There isn't one. The prototype that uses the model shows it. |
| Lumi, Noa, Static, Kagari and other named characters | Examples in Adam's repo. Their sources and build scripts are at the link above. |
| Reuse the Lumi thumb in `build.py` | It's in `tools/characters/build.py` in Adam's repo. |

Keep the rest of that section: orthographic camera, about 6 units tall, packed
textures, a seamless `Idle` clip whose frame zero is the reference pose, and a
`TPose` clip with open hands.

## Files

- `tools/characters/<Name>/build.py`: builds the whole character, saves the
  `.blend` and exports the GLB. Rerunning it must give the same result.
- `tools/characters/<Name>/<Name>.blend`: the editable scene, with textures packed.
- `characters.local/inputs/<Name>/reference.png`: the supplied image. It's
  ignored by git: reference art is often someone else's, and this repo is public.
- `characters.local/review/<Name>/`: review renders, also ignored by git.

## Running Blender

With Blender installed:

```bash
blender --background --factory-startup --python-exit-code 1 --python tools/characters/<Name>/build.py
```

Without it, use the `bpy` package. It needs exactly the Python version its wheel
was built for (3.13 for bpy 5.3), and about 1 GB of disk. Keep the environment
outside the repo:

```bash
python3.13 -m venv ~/.venvs/blender && ~/.venvs/blender/bin/pip install bpy==5.3.1
```

Then run scripts with `~/.venvs/blender/bin/python <script>`. Rendering uses
Cycles on the CPU, so it works with no display or graphics card.

## Reviewing the export

`scripts/review.py` renders the actual GLB as colour, side-lit clay and wireframe
sheets: eight angles, then the crown from above and the underside.

```bash
R=.claude/skills/character-modelling/scripts/review.py
P=~/.venvs/blender/bin/python
$P $R model.glb out                                              # posed turn
$P $R model.glb out --clip TPose                                 # neutral turn
$P $R model.glb out --view 20,5 --reference reference.png        # beside the reference
$P $R model.glb out --clip TPose --view 0,0 --view 90,0 --target 3,5,0 --span 1 --name left-hand
```

- `--view` is yaw,elevation in degrees. Yaw 0 is the front and 90 is the
  character's left side.
- `--target` is x,y,z with Y up and +Z forward. `--span` is the visible height.
- `--frame` picks a frame within the clip, for checking the idle's extremes.
- It prints the clips in the file and the model's overall size.

Colour is lit evenly, which adds soft shading in creases. Judge exact flat colours
in the prototype itself. The wireframe shows the export's triangles, not the
original quads.

**Open the images and look at them.** Make close-ups of each region in the
"Required close-up review" table. Report what still differs, and what you
couldn't check.

## Using it in a prototype

Install `three` (and `@types/three` for development) the first time a prototype
needs it. Import the model with `import url from './<Name>.glb?url'` and load it
with `GLTFLoader`. Follow DESIGN.md for the controls: `touch-action: none` on the
canvas, pause while the tab is hidden, and start with ambient motion off under
reduced motion.
