# Prototype-playground

Small interactive prototypes in one library. UI follows [DESIGN.md](DESIGN.md).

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

`src/prototypes/drift` is a working example, and `src/shell/types.ts` documents
the format.
