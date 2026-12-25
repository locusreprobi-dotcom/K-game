import type { Snapshot, Side } from '../../shared/types.ts';
import { BARON } from './text.ts';
import type { Voices } from './voices.ts';

export type Cue = keyof typeof BARON.lines;
/** Seconds of the match between two remarks, and how long the land must be calm before he gets bored. */
const GAP = 75, BORED = 170;

/**
 * Baron Lichwa, the lord behind the bot in the stronghold mode. He is told nothing: he remarks only on what the player's own
 * snapshot and events already show, so his words can never give anything away.
 */
export class Rival {
  private spoke = -999; private calm = 0; private met = false; private owners: (Side | null)[] = []; private last = new Map<Cue, number>(); private wait = 0; private over = false;
  private side: Side; private voices: Voices; private show: (name: string, text: string, sec: number) => void; private time = 0;
  constructor(side: Side, voices: Voices, show: (name: string, text: string, sec: number) => void) { this.side = side; this.voices = voices; this.show = show; }

  receive(s: Snapshot) {
    this.time = s.time; const now = s.hamlets.map((h) => h.owner), was = this.owners; this.owners = now;
    if (!this.met) { if (s.time > 5) { this.met = true; this.calm = s.time; this.say('start'); } return; }
    now.forEach((o, i) => { if (was[i] === undefined || was[i] === null || was[i] === o || o === null) return; this.calm = s.time; this.say(o === this.side ? 'lost' : 'took'); });
    if (s.time - this.calm > BORED && s.time - this.spoke > BORED) this.say('bored');
  }
  /** Blood on a king: the player's own or the baron's. */
  blood(own: boolean) { this.calm = this.time; this.say(own ? 'hurt' : 'bleed'); }
  fight() { this.calm = this.time; }
  end(won: boolean) { this.over = false; this.say(won ? 'lose' : 'win', true); this.over = true; }
  dispose() { this.over = true; clearTimeout(this.wait); }

  private say(cue: Cue, now = false) {
    if (this.over || (!now && this.time - this.spoke < GAP)) return; this.spoke = this.time;
    const all = BARON.lines[cue], prev = this.last.get(cue), pick = all.map((_, i) => i).filter((i) => all.length < 2 || i !== prev), n = pick[Math.floor(Math.random() * pick.length)]; this.last.set(cue, n);
    // The advisor has the first word. The baron waits for silence, and a remark that is late is worth nothing.
    clearTimeout(this.wait); const until = performance.now() + 9000;
    const go = () => { if (this.voices.talking) { if (performance.now() < until) this.wait = window.setTimeout(go, 200); return; } const sec = this.voices.exact(`baron-${cue}`, n + 1); this.show(BARON.name, all[n], Math.max(3.5, sec + 0.8)); };
    this.wait = window.setTimeout(go, now ? 2200 : 700);
  }
}
