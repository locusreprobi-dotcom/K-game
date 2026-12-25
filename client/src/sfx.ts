import { level } from './levels.ts';
import { Voices } from './voices.ts';
/** One-shot sounds. A name with several takes never plays the same one twice in a row. */
const TAKES = {
  click: ['menu-select'], coin: ['gold-pickup'], buy: ['shop-open'], spawn: ['chest-open'], cloth: ['forage'], swing: ['sword-swing'], puff: ['sand-dash'],
  block: ['block-1', 'block-2'], hit: ['sword-hit-1', 'sword-hit-2', 'sword-hit-3'], thud: ['body-thud-1', 'body-thud-2'], heavy: ['body-thud-heavy-1', 'body-thud-heavy-2'], crit: ['crit-hit'],
  bell: ['war-bell'], hum: ['bell-hum'], horn: ['war-horn'], fanfare: ['level-up-orchestra'], crows: ['crows-1', 'crows-2'], roll: ['thunder-roll'], crack: ['thunder-crack'],
  grass: ['step-grass-1', 'step-grass-2', 'step-grass-3', 'step-grass-4'], dirt: ['step-dirt-1', 'step-dirt-2', 'step-dirt-3', 'step-dirt-4'], mud: ['step-mud-1', 'step-mud-2', 'step-mud-3', 'step-mud-4'],
  wood: ['step-wood-1', 'step-wood-2', 'step-wood-3', 'step-wood-4'], stone: ['step-stone-1', 'step-stone-2', 'step-stone-3', 'step-stone-4'],
} as const;
type Name = keyof typeof TAKES;
export type Surface = 'grass' | 'dirt' | 'mud' | 'wood' | 'stone';

export class Sfx {
  private ctx = new AudioContext(); private out = this.ctx.createGain(); private bank = new Map<string, AudioBuffer>(); private last = new Map<Name, number>(); private base: string; private loading = false; readonly voices: Voices;
  constructor(base = '/audio/') { this.base = base; const limit = this.ctx.createDynamicsCompressor(); limit.threshold.value = -8; limit.ratio.value = 8; this.out.connect(limit).connect(this.ctx.destination); this.voices = new Voices(this.ctx, this.out, base); }
  async unlock() {
    if (this.ctx.state !== 'running') void this.ctx.resume(); if (this.loading) return; this.loading = true;
    await Promise.all([...new Set(Object.values(TAKES).flat())].map(async (f) => { try { const r = await fetch(`${this.base}sfx/${f}.ogg`); if (r.ok) this.bank.set(f, await this.ctx.decodeAudioData(await r.arrayBuffer())); } catch { /* one missing sound is no reason to stop */ } })); await this.voices.load();
  }
  volume(v: number) { this.out.gain.value = v; }
  private play(name: Name, vol: number, rate = 1, jitter = 0.05, delay = 0) {
    const t = TAKES[name], prev = this.last.get(name) ?? -1; let i = Math.floor(Math.random() * t.length); if (i === prev && t.length > 1) i = (i + 1) % t.length; this.last.set(name, i);
    const b = this.bank.get(t[i]); if (!b || vol < 0.01) return;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.playbackRate.value = rate * (1 + (Math.random() - 0.5) * 2 * jitter); g.gain.value = vol * level(`sfx/${t[i]}`); s.connect(g).connect(this.out); s.start(this.ctx.currentTime + delay);
  }

  // Every file is levelled first, so these numbers alone decide what is louder.
  click() { this.play('click', 0.22); }
  order() { this.play('click', 0.14, 1.35); }
  no() { this.play('thud', 0.35, 0.9); }
  coin() { this.play('coin', 0.35); }
  buy() { this.play('buy', 0.4); }
  spawn() { this.play('spawn', 0.35); }
  chest() { this.play('spawn', 0.5, 0.85); this.play('coin', 0.5, 1, 0.05, 0.25); }
  trick() { this.play('cloth', 0.4); }
  /** Every role steps alike: only the ground makes a difference. */
  step(vol: number, on: Surface) { this.play(on, vol * 0.13, 1, 0.08); }
  hood() { this.play('swing', 0.3, 0.8); }
  hit(vol: number) { this.play('hit', 0.12 + vol * 0.38); }
  sweep(vol: number) { this.play('swing', 0.15 + vol * 0.3, 0.7); this.play('crit', 0.08 + vol * 0.3, 0.9); }
  stab(vol: number) { this.play('hit', 0.1 + vol * 0.35, 1.35); }
  blast(vol: number) { this.play('crack', 0.06 + vol * 0.26, 1.35); this.play('heavy', 0.1 + vol * 0.3, 0.8); }
  shot(vol: number, magic: boolean) { if (magic) this.play('puff', 0.08 + vol * 0.3, 1.5); else this.play('swing', 0.08 + vol * 0.25, 1.4); }
  fall(vol: number) { this.play('heavy', vol * 0.55); }
  chop(vol: number) { this.play('block', vol * 0.16, 0.75); }
  tree(vol: number) { this.play('heavy', vol * 0.35, 0.7); this.play('crows', vol * 0.18); }
  thunder() { this.play('roll', 0.4, 0.9 + Math.random() * 0.2, 0.05, 0.35); }
  /** Teeth through wood, and a blade through straw: short breaths of filtered noise. */
  private hiss(vol: number, from: number, to: number, sec: number) {
    if (vol < 0.01) return; const c = this.ctx, n = Math.floor(c.sampleRate * sec); if (!this.noise) { this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime; s.buffer = this.noise; f.type = 'bandpass'; f.Q.value = 1.4; f.frequency.setValueAtTime(from, t); f.frequency.linearRampToValueAtTime(to, t + sec); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + sec * 0.3); g.gain.linearRampToValueAtTime(0.0001, t + sec); s.connect(f).connect(g).connect(this.out); s.start(t, Math.random() * 0.4, n / c.sampleRate);
  }
  private noise: AudioBuffer | null = null;
  saw(vol: number) { this.hiss(vol * 0.05, 1500, 2600, 0.3); }
  mow(vol: number) { this.hiss(vol * 0.05, 3600, 2000, 0.28); }
  mine(vol: number) { this.play('block', vol * 0.12, 1.7); this.play('stone', vol * 0.16, 1.5); }
  nail(vol: number) { this.play('block', vol * 0.12, 1.35); }
  pluck(vol: number) { this.play('cloth', vol * 0.09, 1.3); }
  build() { this.play('heavy', 0.3, 1.3); this.play('spawn', 0.3, 0.9, 0.05, 0.1); }
  found() { this.play('bell', 0.55, 1, 0); }
  flag(mine: boolean) { if (mine) this.play('fanfare', 0.42, 1.12, 0); else this.play('horn', 0.4, 1.1, 0); }
  horn() { this.play('horn', 0.5, 0.85, 0); this.play('roll', 0.4, 1, 0, 0.7); }
  unhood() { this.play('crack', 0.5, 1, 0); }
  end(won: boolean, king: boolean) { if (king) this.play('crit', 0.5, 1, 0); if (won) this.play('fanfare', 0.6, 1, 0, 0.45); else { this.play('hum', 0.5, 0.8, 0, 0.35); this.play('roll', 0.4, 0.9, 0, 0.5); } }
}
