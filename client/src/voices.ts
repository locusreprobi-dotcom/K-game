import { level } from './levels.ts';

/** Takes per line: `public/audio/voice/<who>-<cue>-<n>.ogg`. The words are in reference/dubbing.md. To re-record a line, replace its file and run scripts/levels.py. */
const LINES = {
  'news-chest': 2,
  'news-boon': 1,
  'news-vet': 1,
  'news-tower': 2,
  'news-village': 3,
  'news-lostvillage': 2,
  'news-raid': 1,
  'news-danger': 2,
  'news-fog': 1,
  'news-hungry': 3,
  'news-nowood': 2,
  'news-nofood': 1,
  'news-nostone': 1,
  'news-full': 1,
  'news-won': 2,
  'news-lost': 2,
  'peasant-pick': 5,
  'peasant-go': 4,
  'peasant-food': 3,
  'peasant-wood': 3,
  'peasant-build': 3,
  'peasant-annoyed': 3,
  'news-timber': 1,
  'life-village': 6,
  'knight-pick': 4,
  'knight-go': 4,
  'knight-attack': 4,
  'knight-guard': 2,
  'knight-annoyed': 2,
  'witch-pick': 3,
  'witch-go': 3,
  'witch-attack': 3,
  'thief-pick': 3,
  'thief-go': 3,
  'thief-attack': 2,
  'king-pick': 4,
  'king-go': 3,
  'baron-start': 2,
  'baron-took': 2,
  'baron-lost': 2,
  'baron-hurt': 2,
  'baron-bleed': 2,
  'baron-bored': 2,
  'baron-win': 1,
  'baron-lose': 1,
  'troll-spot': 4,
  'troll-roar': 5,
  'troll-die': 3,
  'cry-hurt': 4,
  'cry-die': 3,
  'beast-dog': 2,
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
 * so that quick clicking never turns into a babble. Only own people speak, so a rival never gives a role away; the baron
 * of the stronghold mode remarks on what the player sees anyway.
 */
export class Voices {
  on = true;
  private bank = new Map<string, AudioBuffer>(); private last = new Map<Line, number>(); private busy = 0; private rest = 0; private now: { s: AudioBufferSourceNode; g: GainNode } | null = null; private ctx: AudioContext; private out: AudioNode; private base: string;
  constructor(ctx: AudioContext, out: AudioNode, base: string) { this.ctx = ctx; this.out = out; this.base = base; }
  async load() {
    const all = Object.entries(LINES).flatMap(([l, n]) => Array.from({ length: n }, (_, i) => `${l}-${i + 1}`));
    await Promise.all(all.map(async (f) => { try { const r = await fetch(`${this.base}voice/${f}.ogg`); if (r.ok) this.bank.set(f, await this.ctx.decodeAudioData(await r.arrayBuffer())); } catch { /* silence is fine */ } }));
  }
  /** Any loaded take but the last one. Takes without a file are passed over. */
  private take(l: Line) { const all = Array.from({ length: LINES[l] }, (_, i) => i).filter((i) => this.bank.has(`${l}-${i + 1}`)), prev = this.last.get(l), pool = all.length > 1 ? all.filter((i) => i !== prev) : all; if (!pool.length) return null; const i = pool[Math.floor(Math.random() * pool.length)]; this.last.set(l, i); return `${l}-${i + 1}`; }
  private start(l: Line, vol: number, rate = 1, f = this.take(l)) {
    const b = f && this.bank.get(f); if (!b || vol < 0.02) return null;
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
  get talking() { return this.ctx.currentTime < this.busy; }
  /** One given take, for a speaker whose words are also on the screen. Returns its length, or 0 when it is silent. */
  exact(line: Line, n: number, vol = 0.85) { const t = this.ctx.currentTime, p = this.on ? this.start(line, vol, 1, `${line}-${n}`) : null; if (!p) return 0; this.now = p; this.busy = t + p.time; this.rest = this.busy + 1; return p.time; }
  /** Cries, beasts and talk in the villages: part of the world, heard from afar and never in the way. */
  private quiet = new Map<Line, number>();
  world(line: string, vol: number, gap = 0.5, rate = 1) { const t = this.ctx.currentTime; if (!this.on || !known(line) || t < (this.quiet.get(line) ?? 0)) return; const p = this.start(line, vol, rate); if (p) this.quiet.set(line, t + p.time + gap); }
}
