# Prototype-playground

Before creating or changing any UI, read [DESIGN.md](DESIGN.md) and follow it.
Its **must** rules are hard requirements; skipping a **should** needs a stated
reason. Run its review checklist (§11) before calling UI work done.

DESIGN.md refers to shared files that don't exist in this repo yet. Create each
one, to match the spec, when the first UI work needs it:

- `src/shell/shell.css`: design tokens (`--tap*`, `--dur-*`, `--ease-*`,
  `--focus`) and the global rules
- `src/lib/icon.ts`: Lucide helpers `icon()` and `setIcon()`
- `src/lib/feedback.ts`: `setBusy()`
