# Prototype-playground

Small interactive prototypes in one library. UI follows [DESIGN.md](DESIGN.md).

**Open the library:** https://lowecut.github.io/Prototype-playground/

## Run it

```bash
npm install
npm run dev
```

`dev` also prints a network address, so you can open it on a phone on the same
Wi-Fi. `npm run build` type-checks and writes a static site to `dist/`.

## Adding a prototype

```bash
npm run new my-idea
```

This creates `src/prototypes/my-idea/`, which the library lists by itself and
opens at `#/my-idea`:

- `meta.ts`: title, description, emoji and date for the library card. It loads
  with the library, so it imports nothing except types.
- `index.ts`: exports `mount(stage, { signal })`. It loads only when opened.
  `signal` aborts when the prototype closes; `mount` can also return a cleanup
  function.
- `style.css`: imported with `?inline` and applied with `useStyles(css, signal)`.
  Start every class with the prototype's name.

A prototype fills the whole window; the library adds no header. Put
`libraryLink()` from `src/lib/library.ts` in its pause menu (or its control bar,
if it has no menu) and on its opening and end screens, so there's always a way
back. Keep things clear of a phone's notch with `--edge-top`.

`src/prototypes/arvo-peak` is a working example, and `src/shell/types.ts` documents
the format.

## Publishing

Every push to `main` builds the site and publishes it to GitHub Pages, using
`.github/workflows/pages.yml`. Pull requests are built too, but not published.
Set **Settings → Pages → Build and deployment → Source** to **GitHub Actions**.
With **Deploy from a branch** it still works, but the page breaks for a short
while after each push until the built site is published again.

## Modelling characters

The `character-modelling` skill in `.claude/skills/` guides Claude through
building a 3D character in Blender from a reference image. Ask for a character
and attach the image. The method comes from
[Adam-Vozzo/Prototype-Playground](https://github.com/Adam-Vozzo/Prototype-Playground/tree/main/tools/characters).
