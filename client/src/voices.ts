import { level } from './levels.ts';

/** Takes per line: `public/audio/voice/<who>-<cue>-<n>.ogg`. To re-record a line, replace its file and run scripts/levels.py. */
const LINES = {
  'knight-pick': 2,
  'knight-go': 2,
  'knight-attack': 2,
  'knight-guard': 1,
  'peasant-pick': 3,
  'peasant-go': 2,
  'peasant-food': 2,
  'peasant-wood': 2,
  'peasant-build': 2,
  'witch-pick': 2,
  'witch-go': 2,
  'witch-attack': 2,
  'thief-pick': 3,
  'thief-go': 2,
  'thief-attack': 1,
  'king-pick': 3,
  'king-go': 2,
  'troll-spot': 4,
  'troll-roar': 5,
  'troll-die': 3,
  'cry-hurt': 4,
  'cry-die': 3,
  'news-timber': 1,
  'news-chest': 1,
  'news-boon': 1,
  'news-vet': 1,
  'news-tower': 1,
  'news-village': 2,
  'news-danger': 1,
  'news-fog': 1,
  'news-won': 1,
  'news-lost': 1,
  'life-village': 12,
  'beast-dog': 2,
  dachshund: 3,
  'beast-wolf': 2,
  'beast-sheep': 2,
  'beast-deer': 2,
  'beast-boar': 2,
  'beast-camel': 1,
  'beast-rabbit': 1,
} as const;
export type Line = keyof typeof LINES;
const known = (l: string): l is Line => l in LINES;

/**
 * People talk one at a time. An answer to the player is dropped when somebody is still talking or has just answered,
 * so that quick clicking never turns into a babble. Only own people speak: a rival never gives a role away.
 */
export class Voices {
  on = true;
  private bank = new Map<string, AudioBuffer>(); private last = new Map<Line, number>(); private busy = 0; private rest = 0; private now: { s: AudioBufferSourceNode; g: GainNode } | null = null; private ctx: AudioContext; private out: AudioNode; private base: string;
  constructor(ctx: AudioContext, out: AudioNode, base: string) { this.ctx = ctx; this.out = out; this.base = base; }
  async load() {
    const all = Object.entries(LINES).flatMap(([l, n]) => Array.from({ length: n }, (_, i) => `${l}-${i + 1}`));
    await Promise.all(all.map(async (f) => { try { const r = await fetch(`${this.base}voice/${f}.ogg`); if (r.ok) this.bank.set(f, await this.ctx.decodeAudioData(await r.arrayBuffer())); } catch { /* silence is fine */ } }));
  }
  private take(l: Line) { const n = LINES[l], prev = this.last.get(l) ?? -1; let i = Math.floor(Math.random() * n); if (i === prev && n > 1) i = (i + 1) % n; this.last.set(l, i); return `${l}-${i + 1}`; }
  private start(l: Line, vol: number, rate = 1) {
    const f = this.take(l), b = this.bank.get(f); if (!b || vol < 0.02) return null;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.playbackRate.value = rate; g.gain.value = vol * level(`voice/${f}`); s.connect(g).connect(this.out); s.start(); return { s, g, time: b.duration / rate };
  }
  /** One of the player's own people answers. */
  reply(line: string, chance = 1) {
    const t = this.ctx.currentTime; if (!this.on || !known(line) || t < this.busy || t < this.rest || Math.random() > chance) return;
    const p = this.start(line, 0.8); if (!p) return; this.now = p; this.busy = t + p.time; this.rest = this.busy + 1.6;
  }
  /** News cut in on small talk. */
  news(line: Line, vol = 0.85) {
    if (!this.on) return; const t = this.ctx.currentTime; if (this.now && t < this.busy) { this.now.g.gain.setTargetAtTime(0, t, 0.05); this.now.s.stop(t + 0.3); }
    const p = this.start(line, vol); if (!p) return; this.now = p; this.busy = t + p.time; this.rest = this.busy + 1;
  }
  /** Cries, beasts and talk in the villages: part of the world, heard from afar and never in the way. */
  private quiet = new Map<Line, number>();
  world(line: string, vol: number, gap = 0.5, rate = 1) { const t = this.ctx.currentTime; if (!this.on || !known(line) || t < (this.quiet.get(line) ?? 0)) return; const p = this.start(line, vol, rate); if (p) this.quiet.set(line, t + p.time + gap); }
}
