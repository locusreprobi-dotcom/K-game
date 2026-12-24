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
  private ctx = new AudioContext(); private out = this.ctx.createGain(); private bank = new Map<string, AudioBuffer>(); private last = new Map<Name, number>(); private base: string; private loading = false;
  constructor(base = '/audio/') { this.base = base; const limit = this.ctx.createDynamicsCompressor(); limit.threshold.value = -8; limit.ratio.value = 8; this.out.connect(limit).connect(this.ctx.destination); }
  async unlock() {
    if (this.ctx.state !== 'running') void this.ctx.resume(); if (this.loading) return; this.loading = true;
    await Promise.all([...new Set(Object.values(TAKES).flat())].map(async (f) => { try { const r = await fetch(`${this.base}sfx/${f}.ogg`); if (r.ok) this.bank.set(f, await this.ctx.decodeAudioData(await r.arrayBuffer())); } catch { /* one missing sound is no reason to stop */ } }));
  }
  volume(v: number) { this.out.gain.value = v; }
  private play(name: Name, vol: number, rate = 1, jitter = 0.05, delay = 0) {
    const t = TAKES[name], prev = this.last.get(name) ?? -1; let i = Math.floor(Math.random() * t.length); if (i === prev && t.length > 1) i = (i + 1) % t.length; this.last.set(name, i);
    const b = this.bank.get(t[i]); if (!b || vol < 0.01) return;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.playbackRate.value = rate * (1 + (Math.random() - 0.5) * 2 * jitter); g.gain.value = vol; s.connect(g).connect(this.out); s.start(this.ctx.currentTime + delay);
  }

  click() { this.play('click', 0.35); }
  order() { this.play('click', 0.2, 1.35); }
  no() { this.play('thud', 0.5, 0.9); }
  coin() { this.play('coin', 0.3); }
  buy() { this.play('buy', 0.5); }
  spawn() { this.play('spawn', 0.4); }
  trick() { this.play('cloth', 0.6); }
  throwStone() { this.play('swing', 0.5, 1.3); }
  /** Every role steps alike: only the ground makes a difference. */
  step(vol: number, on: Surface) { this.play(on, vol * 0.75, 1, 0.08); }
  birds(vol: number) { this.play('crows', vol * 0.8); }
  lamp(vol: number) { this.play('puff', vol * 0.35, 1.5); }
  hood() { this.play('swing', 0.45, 0.8); }
  lock(king: boolean) { this.play('block', 0.55); if (king) this.play('bell', 0.8, 1, 0, 0.12); }
  clash() { this.play('hit', 0.6); this.play('heavy', 0.6, 1, 0.05, 0.06); }
  flag(mine: boolean) { if (mine) this.play('fanfare', 0.38, 1.12, 0); else this.play('horn', 0.35, 1.1, 0); }
  fake() { this.play('cloth', 0.55, 0.8); }
  horn() { this.play('horn', 0.8, 0.85, 0); this.play('roll', 0.45, 1, 0, 0.7); }
  unhood() { this.play('crack', 0.7, 1, 0); }
  end(won: boolean, king: boolean) { if (king) { this.play('crit', 0.6, 1, 0); } if (won) this.play('fanfare', 0.9, 1, 0, 0.45); else { this.play('hum', 0.8, 0.8, 0, 0.35); this.play('roll', 0.6, 0.9, 0, 0.5); } }
}
