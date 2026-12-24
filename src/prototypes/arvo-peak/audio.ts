/** Short synthesised cues. Silent until start(), which must come from a press. */
export class Sound {
  private ctx: AudioContext | null = null;
  on = true;

  start(): void {
    this.ctx ??= new AudioContext();
    void this.ctx.resume();
  }

  close(): void {
    void this.ctx?.close();
    this.ctx = null;
  }

  pave = () => this.play([150 + Math.random() * 30], 0.07, 0.16, 'triangle');
  dig = () => this.play([95], 0.1, 0.2, 'triangle');
  no = () => this.play([170, 140], 0.09, 0.09, 'square');
  arrive = () => this.play([620 + Math.random() * 180], 0.12, 0.035, 'sine');
  lost = () => this.play([240, 180], 0.2, 0.12, 'triangle');
  opened = () => this.play([440, 587], 0.16, 0.09, 'sine');
  dawn = () => this.play([330, 415, 494, 659], 0.35, 0.09, 'sine');
  over = () => this.play([330, 277, 220], 0.5, 0.12, 'triangle');

  private play(notes: number[], length: number, volume: number, type: OscillatorType): void {
    if (!this.ctx || !this.on) return;
    notes.forEach((frequency, i) => {
      const at = this.ctx!.currentTime + i * 0.09;
      const oscillator = new OscillatorNode(this.ctx!, { type, frequency });
      const gain = new GainNode(this.ctx!, { gain: 0 });
      gain.gain.setValueAtTime(volume, at);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
      oscillator.connect(gain).connect(this.ctx!.destination);
      oscillator.start(at);
      oscillator.stop(at + length);
    });
  }
}
