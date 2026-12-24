/** Music and ambience: long loops that fade in and out. Audio elements keep them compressed in memory. */
type Level = 0 | 1 | 2; // 0 calm, 1 someone is near, 2 fight
type Scene = 'menu' | 'match' | 'none';

/** Track and its trim, so that all of them sound equally loud. */
const TRACKS = {
  menu: ['music/menu-theme', 0.5], bed: ['music/music-bed', 0.52], hymn: ['music/day-hymn-2', 0.52], council: ['music/quiet-council', 0.75],
  drums: ['music/war-drums', 0.24], combat: ['music/music-combat', 0.55], dread: ['music/soot-banner-dread', 0.66],
  forest: ['ambient/forest-ambient', 0.5], water: ['ambient/water', 0.6], castle: ['ambient/castle-ambient', 0.5], wind: ['ambient/wind', 0.4],
} as const;
type Id = keyof typeof TRACKS;
const CALM: Id[] = ['bed', 'council', 'hymn'], AMBIENT: Id[] = ['forest', 'water', 'castle', 'wind'];

class Loop {
  gain: GainNode; private el: HTMLAudioElement | null = null; private want = 0; private busy = false;
  private ctx: AudioContext; private url: string; private onEnd: (() => void) | null; private trim: number;
  constructor(ctx: AudioContext, out: AudioNode, url: string, trim: number, onEnd: (() => void) | null = null) { this.ctx = ctx; this.url = url; this.trim = trim; this.onEnd = onEnd; this.gain = ctx.createGain(); this.gain.gain.value = 0; this.gain.connect(out); }
  /** Moves towards a volume. The file loads the first time it is needed and rests when silent. */
  set(v: number, sec: number) {
    if (Math.abs(v - this.want) < 0.01 && (v === 0 || this.el || this.busy)) return;
    this.want = v; this.gain.gain.setTargetAtTime(v * this.trim, this.ctx.currentTime, sec / 3);
    if (v > 0) void this.start(); else setTimeout(() => { if (this.want === 0) this.el?.pause(); }, sec * 1400);
  }
  rewind() { if (this.el) this.el.currentTime = 0; }
  private async start() {
    if (!this.el) {
      if (this.busy) return; this.busy = true;
      try {
        const r = await fetch(this.url); if (!r.ok) throw new Error(this.url);
        const el = new Audio(URL.createObjectURL(new Blob([await r.arrayBuffer()], { type: 'audio/ogg' }))); el.loop = !this.onEnd; if (this.onEnd) el.onended = this.onEnd;
        this.ctx.createMediaElementSource(el).connect(this.gain); this.el = el;
      } catch { /* the game goes on without this track */ } finally { this.busy = false; }
    }
    this.play();
  }
  /** Browsers refuse to play before the first click, so this is tried again after it. */
  play() { if (this.want > 0) this.el?.play().catch(() => {}); }
}

export class Music {
  private ctx = new AudioContext(); private master = this.ctx.createGain(); private nature = this.ctx.createGain();
  private loops = {} as Record<Id, Loop>;
  private scene: Scene = 'none'; private level: Level = 0; private closing = false; private calm = 0;

  constructor(base = '/audio/') {
    this.master.connect(this.ctx.destination); this.nature.connect(this.ctx.destination);
    for (const id of Object.keys(TRACKS) as Id[]) this.loops[id] = new Loop(this.ctx, AMBIENT.includes(id) ? this.nature : this.master, `${base}${TRACKS[id][0]}.ogg`, TRACKS[id][1], CALM.includes(id) ? () => this.nextCalm() : null);
  }
  async unlock() { if (this.ctx.state !== 'running') { await this.ctx.resume(); for (const l of Object.values(this.loops)) l.play(); } }
  setVolume(music: number, effects: number) { this.master.gain.setTargetAtTime(music, this.ctx.currentTime, 0.1); this.nature.gain.setTargetAtTime(effects * 0.8, this.ctx.currentTime, 0.1); }

  menu() { this.scene = 'menu'; this.mix(2.5); }
  match() { this.scene = 'match'; this.level = 0; this.closing = false; this.calm = Math.floor(Math.random() * CALM.length); this.loops[CALM[this.calm]].rewind(); this.mix(3); }
  /** Silence under the final moment. */
  hush() { this.scene = 'none'; this.mix(1.2); }
  /** Call only with what this player can perceive: music must never betray a hidden rival. */
  setTension(level: Level, closing: boolean) { if (this.scene !== 'match' || (level === this.level && closing === this.closing)) return; this.level = level; this.closing = closing; this.mix(level === 2 ? 0.9 : 3.5); }
  private nextCalm() { this.loops[CALM[this.calm]].rewind(); this.calm = (this.calm + 1) % CALM.length; if (this.scene === 'match') this.mix(1.5); }
  private mix(sec: number) {
    const on: Partial<Record<Id, number>> = {};
    if (this.scene === 'menu') on.menu = 1;
    if (this.scene === 'match') {
      const base: Id = this.closing ? 'dread' : CALM[this.calm];
      if (this.level === 2) { on.combat = 1; on[base] = 0.12; } else { on[base] = this.level === 1 ? 0.62 : 1; if (this.level === 1) on.drums = 1; }
    }
    for (const id of Object.keys(TRACKS) as Id[]) if (!AMBIENT.includes(id)) this.loops[id].set(on[id] ?? 0, sec);
  }
  /** Sounds of the place the camera looks at, each from 0 to 1. */
  ambience(a: { forest: number; water: number; castle: number; wind: number }) { for (const id of ['forest', 'water', 'castle', 'wind'] as const) this.loops[id].set(Math.round(a[id] * 20) / 20, 1.2); }
}
