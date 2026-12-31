/**
 * All of Murkpost's sound, synthesised; there are no files. Nothing is made or scheduled until `start()`,
 * and without WebAudio every call is a quiet no-op. See audio/ for the parts.
 */
import { Ambience } from './audio/ambience';
import { Mixer, type PlayOpts } from './audio/mixer';
import { instruments, Song, type District, type Instruments, type Mood } from './audio/music';
import type { SoundName } from './audio/sfx';
import { seeded } from './audio/synth';

export type { SoundName, Mood, District, PlayOpts };

/** How far ahead notes are booked, and how often we look. */
const AHEAD = 0.5, EVERY = 120;

export class Sound {
  private mix: Mixer | null = null;
  private air: Ambience | null = null;
  private inst: Instruments | null = null;
  private songs: Song[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;
  private on = true;
  private paused = false;
  private district: District = 0;
  private mood: Mood = 'title';

  /** The factory lets a test render through an OfflineAudioContext. */
  constructor(private readonly make: () => BaseAudioContext = () => new AudioContext()) {}

  /** Call from a user gesture. Safe to call again. */
  start(): void {
    if (!this.mix) {
      try {
        const ctx = this.make();
        this.mix = new Mixer(ctx);
        this.inst = instruments(ctx);
        this.air = new Ambience(this.mix);
        this.mix.master.gain.value = this.on ? 1 : 0;
        this.levels();
        this.begin(1.5);
        // iOS unlocks on a source started inside the gesture.
        const blip = new AudioBufferSourceNode(ctx, { buffer: ctx.createBuffer(1, 1, ctx.sampleRate) });
        blip.connect(ctx.destination);
        blip.start();
        if (typeof AudioContext !== 'undefined' && ctx instanceof AudioContext) {
          this.timer = setInterval(() => this.tick(), EVERY);
          document.addEventListener('visibilitychange', this.visibility);
        }
      } catch {
        this.mix = this.air = this.inst = null;
        this.songs = [];
        return;
      }
    }
    this.wake();
    this.tick();
  }

  private readonly visibility = (): void => {
    const ctx = this.mix?.ctx;
    if (!(ctx instanceof AudioContext) || ctx.state === 'closed') return;
    if (document.hidden) void ctx.suspend().catch(() => {});
    else this.wake();
  };

  private wake(): void {
    const ctx = this.mix?.ctx;
    if (!this.on || typeof AudioContext === 'undefined' || !(ctx instanceof AudioContext)) return;
    // 'interrupted' is what iOS leaves behind after a call or a switch of apps.
    if (ctx.state !== 'running' && ctx.state !== 'closed' && !document.hidden) void ctx.resume().catch(() => {});
  }

  setOn(on: boolean): void {
    this.on = on;
    if (!this.mix) return;
    this.mix.master.gain.setTargetAtTime(on ? 1 : 0, this.mix.ctx.currentTime, 0.04);
    if (on) this.wake();
  }

  /** Menus: music and air drop back; taps still sound. */
  setPaused(paused: boolean): void {
    this.paused = paused;
    this.levels();
    if (!paused) this.wake();
  }

  private levels(): void {
    if (!this.mix) return;
    const now = this.mix.ctx.currentTime;
    this.mix.bus.music.gain.setTargetAtTime(this.paused ? 0.35 : 1, now, 0.15);
    this.mix.bus.amb.gain.setTargetAtTime(this.paused ? 0.4 : 1, now, 0.15);
  }

  /** Where we are and how it feels. Music crossfades when either changes. */
  place(district: District, mood: Mood): void {
    if (district === this.district && mood === this.mood) return;
    this.district = district;
    this.mood = mood;
    if (!this.mix) return;
    // A fight starts quickly; everything else drifts.
    const fade = mood === 'battle' || mood === 'boss' ? 0.8 : 2.4;
    for (const s of this.songs) s.fadeOut(fade);
    this.begin(fade);
    this.tick();
  }

  private begin(fade: number): void {
    const mix = this.mix!;
    this.songs.push(new Song(mix, this.inst!, this.district, this.mood, seeded((Math.random() * 1e9) | 0), fade));
    this.air!.place(this.district, this.mood);
  }

  play(name: SoundName, opts?: PlayOpts): void {
    if (!this.mix || !this.on) return;
    this.wake();
    try { this.mix.play(name, opts); } catch { /* a lost sound is better than a lost frame */ }
  }

  /** Books music and air up to `until` (context time). The timer calls this; a test can too. */
  tick(until?: number): void {
    const mix = this.mix;
    if (!mix || !this.on) return;
    const end = until ?? mix.ctx.currentTime + AHEAD;
    this.songs = this.songs.filter((s) => {
      if (s.done) { s.close(); return false; }
      s.tick(end);
      return true;
    });
    this.air!.tick(end);
  }

  dispose(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', this.visibility);
    const mix = this.mix;
    if (!mix) return;
    this.mix = null;
    for (const s of this.songs) s.close();
    this.songs = [];
    this.air?.close();
    mix.close();
    this.air = this.inst = null;
    if (typeof AudioContext !== 'undefined' && mix.ctx instanceof AudioContext) void mix.ctx.close().catch(() => {});
  }
}
