/** Default export of `src/prototypes/<slug>/meta.ts`. Loaded up front for the library. */
export interface PrototypeMeta {
  title: string;
  /** One sentence, shown on the library card. */
  description: string;
  /** The prototype's identity on its card. */
  emoji: string;
  /** YYYY-MM-DD. The library shows the newest first. */
  created: string;
}

export interface MountContext {
  /** Aborts when the prototype closes. Pass it to `addEventListener` and `useStyles`. */
  signal: AbortSignal;
}

/** `src/prototypes/<slug>/index.ts`. Loaded only when the prototype is opened. */
export interface PrototypeModule {
  /**
   * Render into `stage`, which fills the window with nothing around it. Include a `libraryLink()`
   * (src/lib/library.ts) in the pause menu, or wherever controls live, so people can leave.
   *
   * Everything that outlives the DOM (animation frames,
   * timers, observers, window listeners) must stop when `signal` aborts or in
   * the returned function.
   */
  mount(stage: HTMLElement, context: MountContext): void | (() => void);
}
