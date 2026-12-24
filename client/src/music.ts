// Adaptive music for "Kaptury": three sample-locked layers plus one-shot stingers.
type Level = 0 | 1 | 2; // 0 calm, 1 suspicion, 2 chase
const LAYERS = ["mecz-1-dolina", "mecz-2-trop", "mecz-3-poscig"];
const MIX: Record<Level, number[]> = { 0: [1, 0, 0], 1: [1, 1, 0], 2: [0.75, 1, 1] };

export class Music {
  private ctx = new AudioContext();
  private master = this.ctx.createGain();
  private cache = new Map<string, Promise<AudioBuffer>>();
  private playing: { src: AudioBufferSourceNode; gain: GainNode }[] = [];
  private request = 0;

  constructor(private base = "/audio/", volume = 0.6) {
    this.master.gain.value = volume;
    this.master.connect(this.ctx.destination);
  }

  /** Browsers allow sound only after a click: call this from the first one. */
  unlock() { return this.ctx.resume(); }
  setVolume(v: number) { this.master.gain.setTargetAtTime(v, this.ctx.currentTime, 0.1); }

  private load(name: string) {
    let b = this.cache.get(name);
    if (!b) {
      b = fetch(`${this.base}${name}.ogg`).then(async (r) => {
        if (!r.ok) throw new Error(`Missing audio: ${name}`);
        return this.ctx.decodeAudioData(await r.arrayBuffer());
      });
      b.catch(() => this.cache.delete(name));
      this.cache.set(name, b);
    }
    return b;
  }

  private async loop(names: string[], gains: number[], fade = 2) {
    const id = ++this.request;
    const buffers = await Promise.all(names.map((n) => this.load(n)));
    if (id !== this.request) return; // something newer was requested meanwhile
    this.fadeOut(fade);
    const at = this.ctx.currentTime + 0.05;
    this.playing = buffers.map((buffer, i) => {
      const src = this.ctx.createBufferSource(), gain = this.ctx.createGain();
      src.buffer = buffer; src.loop = true;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(gains[i], at + fade);
      src.connect(gain).connect(this.master);
      src.start(at); // same start time for every layer keeps them in sync
      return { src, gain };
    });
  }

  private fadeOut(sec: number) {
    const t = this.ctx.currentTime;
    for (const { src, gain } of this.playing) {
      gain.gain.cancelScheduledValues(t);
      gain.gain.setTargetAtTime(0, t, sec / 4);
      src.stop(t + sec * 1.5);
    }
    this.playing = [];
  }

  menu() { return this.loop(["menu"], [1]); }
  match() { return this.loop(LAYERS, MIX[0]); }

  setTension(level: Level) {
    if (this.playing.length !== LAYERS.length) return;
    const t = this.ctx.currentTime;
    this.playing.forEach(({ gain }, i) => {
      gain.gain.cancelScheduledValues(t);
      gain.gain.setTargetAtTime(MIX[level][i], t, level === 2 ? 0.4 : 1.2);
    });
  }

  private async sting(name: string, volume = 1) {
    const buffer = await this.load(name);
    const src = this.ctx.createBufferSource(), gain = this.ctx.createGain();
    src.buffer = buffer; gain.gain.value = volume;
    src.connect(gain).connect(this.master); src.start();
  }

  unmask() { return this.sting("zdemaskowanie", 0.6); }
  end(won: boolean) { this.request++; this.fadeOut(1.2); return this.sting(won ? "zwyciestwo" : "porazka"); }
}
