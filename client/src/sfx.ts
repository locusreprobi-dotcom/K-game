/** Small sound effects, all synthesised. */
export class Sfx {
  private ctx = new AudioContext();
  private out = this.ctx.createGain();
  private noise: AudioBuffer;
  constructor() {
    this.out.connect(this.ctx.destination);
    this.noise = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  unlock() { return this.ctx.resume(); }
  volume(v: number) { this.out.gain.value = v; }
  private env(t: number, a: number, peak: number, dur: number) { const g = this.ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); g.connect(this.out); return g; }
  private tone(type: OscillatorType, f0: number, f1: number, dur: number, vol: number, delay = 0, a = 0.005) { const t = this.ctx.currentTime + delay, o = this.ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); o.connect(this.env(t, a, vol, dur)); o.start(t); o.stop(t + dur + 0.02); }
  private hiss(type: BiquadFilterType, f0: number, f1: number, dur: number, vol: number, delay = 0, a = 0.005, q = 1) { const t = this.ctx.currentTime + delay, s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(); s.buffer = this.noise; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur); s.connect(f).connect(this.env(t, a, vol, dur)); s.start(t, Math.random() * 0.8); s.stop(t + dur + 0.02); }

  click() { this.tone('triangle', 720, 520, 0.06, 0.1); }
  order() { this.tone('triangle', 420, 560, 0.08, 0.09); }
  step(vol: number, wood: boolean) { if (vol < 0.02) return; this.hiss('lowpass', wood ? 620 : 900, wood ? 260 : 300, wood ? 0.09 : 0.07, vol * (wood ? 0.35 : 0.2)); if (wood) this.tone('sine', 160, 95, 0.08, vol * 0.25); }
  birds(vol: number) { for (let i = 0; i < 9; i++) { const f = 2300 + Math.random() * 1900; this.tone('sine', f, f * (0.75 + Math.random() * 0.6), 0.07 + Math.random() * 0.06, 0.05 * vol, i * 0.07 + Math.random() * 0.08); } for (let i = 0; i < 12; i++) this.hiss('bandpass', 1500, 700, 0.06, 0.12 * vol, i * 0.055, 0.01, 1.5); }
  lamp(vol: number) { this.hiss('bandpass', 3200, 500, 0.35, 0.18 * vol, 0, 0.01, 0.8); }
  hood() { this.hiss('bandpass', 500, 1900, 0.28, 0.22, 0, 0.09, 0.7); }
  clash(vol = 1) { for (const f of [1870, 2790, 4130]) this.tone('square', f, f * 0.98, 0.32, 0.035 * vol); this.hiss('highpass', 3500, 2500, 0.12, 0.25 * vol); this.tone('sine', 150, 60, 0.18, 0.4 * vol); }
  struggle() { this.tone('sawtooth', 92, 88, 0.5, 0.14, 0, 0.03); this.tone('sawtooth', 138, 131, 0.5, 0.09, 0, 0.03); }
  flag(good: boolean) { (good ? [392, 523, 659] : [392, 349, 262]).forEach((f, i) => { this.tone('triangle', f, f, 0.42, 0.13, i * 0.12, 0.02); this.tone('sine', f * 2, f * 2, 0.3, 0.04, i * 0.12, 0.02); }); }
  coin() { this.tone('sine', 1318, 1318, 0.09, 0.09); this.tone('sine', 1975, 1975, 0.25, 0.09, 0.07); }
  no() { this.tone('triangle', 230, 170, 0.16, 0.14); }
  horn() { for (const [f, d] of [[110, 0], [165, 0.02], [220, 0.05]]) this.tone('sawtooth', f, f * 0.985, 2.2, 0.075, d, 0.35); this.hiss('lowpass', 300, 160, 2.4, 0.2, 0, 0.6); }
}
