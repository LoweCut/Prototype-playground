import type { SimEvent } from './sim';

/** All sound is synthesised: filtered noise for wind, steps and slides, tones for the rest. */
export class Sound {
  private ctx: AudioContext | null = null;
  private out!: GainNode;
  private noise!: AudioBuffer;
  private wind!: { gain: GainNode; filter: BiquadFilterNode };
  private scrape!: GainNode;
  private on = true;

  /** Browsers only allow sound after a press, so call this from one. */
  start(): void {
    if (this.ctx) return void this.ctx.resume();
    const ctx = (this.ctx = new AudioContext());
    this.out = ctx.createGain();
    this.out.gain.value = this.on ? 0.5 : 0;
    this.out.connect(ctx.destination);
    this.noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = this.noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    this.wind = this.loop(300, 'lowpass');
    this.scrape = this.loop(1500, 'bandpass').gain;
  }

  setOn(on: boolean): void {
    this.on = on;
    if (this.ctx) this.out.gain.setTargetAtTime(on ? 0.5 : 0, this.ctx.currentTime, 0.03);
  }

  suspend(): void {
    void this.ctx?.suspend();
  }

  close(): void {
    void this.ctx?.close();
    this.ctx = null;
  }

  update(speed: number, sliding: boolean): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    this.wind.gain.gain.setTargetAtTime(0.05 + Math.min(1, speed / 18) ** 2 * 0.5, now, 0.15);
    this.wind.filter.frequency.setTargetAtTime(220 + speed * 55, now, 0.15);
    this.scrape.gain.setTargetAtTime(sliding ? 0.16 : 0, now, 0.05);
  }

  step(): void {
    this.burst(0.07, 420 + Math.random() * 160, 0.35);
  }

  event(event: SimEvent, impact: number): void {
    if (event === 'land') this.burst(0.14, 210, Math.min(1, 0.25 + impact / 18));
    else if (event === 'jump') this.burst(0.1, 700, 0.22);
    else if (event === 'mantle' || event === 'climb') this.burst(0.12, 900, 0.3);
    else if (event === 'wall') this.burst(0.09, 520, 0.4);
  }

  stamp(finish: boolean): void {
    this.burst(0.16, 160, 1);
    const notes = finish ? [392, 523.25, 659.25, 783.99] : [523.25, 783.99];
    notes.forEach((note, i) => this.tone(note, 0.08 + i * 0.1, finish ? 0.7 : 0.35));
  }

  fall(): void {
    this.tone(147, 0, 0.4);
    this.tone(110, 0.12, 0.5);
  }

  private loop(frequency: number, type: BiquadFilterType): { gain: GainNode; filter: BiquadFilterNode } {
    const ctx = this.ctx!;
    const source = new AudioBufferSourceNode(ctx, { buffer: this.noise, loop: true });
    const filter = new BiquadFilterNode(ctx, { type, frequency });
    const gain = new GainNode(ctx, { gain: 0 });
    source.connect(filter).connect(gain).connect(this.out);
    source.start();
    return { gain, filter };
  }

  private burst(length: number, frequency: number, volume: number): void {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const source = new AudioBufferSourceNode(this.ctx, { buffer: this.noise });
    const filter = new BiquadFilterNode(this.ctx, { type: 'lowpass', frequency });
    const gain = new GainNode(this.ctx, { gain: volume });
    gain.gain.exponentialRampToValueAtTime(0.001, now + length);
    source.connect(filter).connect(gain).connect(this.out);
    source.start(now, Math.random() * 1.5, length);
  }

  private tone(frequency: number, delay: number, length: number): void {
    if (!this.ctx) return;
    const at = this.ctx.currentTime + delay;
    const oscillator = new OscillatorNode(this.ctx, { type: 'triangle', frequency });
    const gain = new GainNode(this.ctx, { gain: 0 });
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(0.22, at + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, at + length);
    oscillator.connect(gain).connect(this.out);
    oscillator.start(at);
    oscillator.stop(at + length);
  }
}
