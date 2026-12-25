import type { Lord, Snapshot, Side } from '../../shared/types.ts';
import { LORDS } from './text.ts';
import type { Voices } from './voices.ts';

export type Cue = keyof typeof LORDS.baron.lines;
/** Seconds of the match between two remarks, and how long the land must be calm before a lord gets bored. */
const GAP = 75, BORED = 170;

/**
 * The lord behind the bot in the stronghold mode: Baron Lichwa or Gromisław. He is told nothing: he remarks only on what the player's own
 * snapshot and events already show, so his words can never give anything away.
 */
export class Rival {
  private spoke = -999; private calm = 0; private met = false; private owners: (Side | null)[] = []; private last = new Map<Cue, number>(); private wait = 0; private over = false;
  private side: Side; private voices: Voices; private show: (name: string, text: string, sec: number) => void; private time = 0; readonly lord: Lord; private herald: () => number;
  /** `herald` sounds before Gromisław speaks and returns how long it takes. */
  constructor(lord: Lord, side: Side, voices: Voices, show: (name: string, text: string, sec: number) => void, herald: () => number) { this.lord = lord; this.herald = herald; this.side = side; this.voices = voices; this.show = show; }

  receive(s: Snapshot) {
    this.time = s.time; const now = s.hamlets.map((h) => h.owner), was = this.owners; this.owners = now;
    if (!this.met) { if (s.time > 5) { this.met = true; this.calm = s.time; this.say('start'); } return; }
    now.forEach((o, i) => { if (was[i] === undefined || was[i] === null || was[i] === o || o === null) return; this.calm = s.time; this.say(o === this.side ? 'lost' : 'took'); });
    if (s.time - this.calm > BORED && s.time - this.spoke > BORED) this.say('bored');
  }
  /** Blood on a king: the player's own or the lord's. */
  blood(own: boolean) { this.calm = this.time; this.say(own ? 'hurt' : 'bleed'); }
  fight() { this.calm = this.time; }
  end(won: boolean) { this.over = false; this.say(won ? 'lose' : 'win', true); this.over = true; }
  dispose() { this.over = true; clearTimeout(this.wait); }

  private say(cue: Cue, now = false) {
    if (this.over || (!now && this.time - this.spoke < GAP)) return; this.spoke = this.time;
    const who = LORDS[this.lord], all = who.lines[cue], prev = this.last.get(cue), pick = all.map((_, i) => i).filter((i) => all.length < 2 || i !== prev), n = pick[Math.floor(Math.random() * pick.length)]; this.last.set(cue, n);
    // The advisor has the first word. The lord waits for silence, and a remark that is late is worth nothing.
    clearTimeout(this.wait); const until = performance.now() + 9000; let heralded = this.lord !== 'gromislaw';
    const go = () => { if (this.voices.talking) { if (performance.now() < until) this.wait = window.setTimeout(go, 200); return; } if (heralded) { const sec = this.voices.exact(`${this.lord}-${cue}`, n + 1); this.show(who.name, all[n], Math.max(3.5, sec + 0.8)); } else { heralded = true; this.wait = window.setTimeout(go, this.herald() * 1000); } };
    this.wait = window.setTimeout(go, now ? 2200 : 700);
  }
}
