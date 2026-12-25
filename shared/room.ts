import { Bot } from './bot.ts';
import { CFG } from './config.ts';
import { HOMES } from './map.ts';
import { Sim } from './sim.ts';
import { Siege } from './siege.ts';
import { Warlord } from './warlord.ts';
import type { ClientMsg, GameMode, Level, Lord, ServerMsg, Side } from './types.ts';

export type RoomKind = 'duel' | 'easy' | 'normal' | 'tutorial';
interface Seat { name: string; skin: number; token: string; ready: boolean; send: ((m: ServerMsg) => void) | null; goneAt: number }

/** One table with two seats. Runs on the server, and in the browser for solo play. */
export class Room {
  seats: [Seat | null, Seat | null] = [null, null];
  phase: 'lobby' | 'play' | 'end' = 'lobby';
  sim: Sim | null = null;
  /** Which simulation side each seat plays. Swapped on rematch. */
  private sideOf: [Side, Side] = [0, 1];
  private bot: Bot | Warlord | null = null;
  /** Which game is played here. The host may change it between matches. */
  game: GameMode = 'hoods';
  /** Who commands the bot of the stronghold mode. */
  lord: Lord = 'baron';
  private pausedLeft: number | null = null;
  /** How hard each seat has it. Stays with the seat when sides swap. */
  levels: [Level, Level] = ['even', 'even'];
  emptySince = 0;
  readonly code: string;
  readonly kind: RoomKind;
  private now: () => number;
  static readonly SEAT_HOLD = 60;

  constructor(code: string, kind: RoomKind = 'duel', now: () => number = () => Date.now() / 1000) {
    this.code = code; this.kind = kind; this.now = now; this.emptySince = now();
    if (kind !== 'duel') this.seats[1] = { name: kind === 'tutorial' ? 'Mistrz kaptura' : 'Bot', skin: 1, token: '', ready: true, send: null, goneAt: 0 };
  }

  /** Returns the seat index, or null when the room is full. */
  join(name: string, send: (m: ServerMsg) => void, token: string, known?: string): number | null {
    let i = known ? this.seats.findIndex((s) => s && s.token && s.token === known) : -1;
    if (i < 0) {
      i = this.seats.findIndex((s) => !s);
      if (i < 0) return null;
      this.seats[i] = { name: name || (i ? 'Gość' : 'Gospodarz'), skin: i, token, ready: this.kind !== 'duel', send, goneAt: 0 };
    } else { const s = this.seats[i]!; s.send = send; s.goneAt = 0; if (name) s.name = name; }
    this.tellRoom();
    if (this.phase === 'play') { send({ m: 'start', game: this.game, side: this.sideOf[i], skins: this.skins(), levels: this.bySide() }); if (this.pausedLeft !== null && !this.missing()) this.unpause(); }
    if (this.phase === 'end' && this.sim?.over) send({ m: 'end', summary: this.sim.over, side: this.sideOf[i] });
    this.maybeStart();
    return i;
  }

  /** The connection dropped. The seat is kept for a while. */
  drop(i: number, send?: (m: ServerMsg) => void) {
    const s = this.seats[i];
    if (!s || (send && s.send !== send)) return;
    s.send = null; s.goneAt = this.now(); s.ready = false;
    if (!this.seats.some((q) => q?.send)) this.emptySince = this.now();
    this.tellRoom();
  }
  /** The player left on purpose. */
  leave(i: number) {
    if (this.phase === 'play' && this.sim && !this.sim.over) this.end(1 - i, 'left');
    this.seats[i] = null;
    if (!this.seats.some((q) => q?.send)) this.emptySince = this.now();
    this.tellRoom();
  }

  handle(i: number, msg: ClientMsg) {
    const s = this.seats[i];
    if (!s) return;
    if (msg.m === 'skin') { if (this.phase !== 'play') { s.skin = msg.n; this.tellRoom(); } }
    // A new level is a new deal: nobody is dragged into a match they did not agree to.
    else if (msg.m === 'level') { if (this.phase !== 'play' && (i === 0 || msg.seat === i) && this.levels[msg.seat] !== msg.level) { this.levels[msg.seat] = msg.level; if (this.kind === 'duel') for (const q of this.seats) if (q) q.ready = false; this.tellRoom(); } }
    else if (msg.m === 'game') { if (this.phase !== 'play' && i === 0 && this.kind !== 'tutorial' && this.game !== msg.game) { this.game = msg.game; if (this.kind === 'duel') for (const q of this.seats) if (q) q.ready = false; this.tellRoom(); } }
    else if (msg.m === 'ready' && this.phase !== 'play') { s.ready = msg.on; this.tellRoom(); this.maybeStart(); }
    else if (msg.m === 'order' && this.phase === 'play' && this.pausedLeft === null) this.sim!.order(this.sideOf[i], msg.o);
    else if (msg.m === 'surrender' && this.phase === 'play') this.end(1 - i, 'surrender');
  }

  /** Call `CFG.tick` times per second. */
  tick() {
    if (this.phase !== 'play' || !this.sim) return;
    if (this.missing()) {
      const gone = this.seats.findIndex((s) => s && s.token && !s.send);
      const left = Math.ceil(Room.SEAT_HOLD - (this.now() - this.seats[gone]!.goneAt));
      if (left <= 0) { this.pausedLeft = null; this.end(1 - gone, 'left'); return; }
      if (left !== this.pausedLeft) { this.pausedLeft = left; this.all({ m: 'pause', left }); }
      return;
    }
    if (this.pausedLeft !== null) this.unpause();
    this.sim.step();
    this.seats.forEach((s, i) => {
      if (this.bot && i === 1) { for (const o of this.bot.think(this.sim!.view(this.sideOf[1]))) this.sim!.order(this.sideOf[1], o); }
      else if (s?.send) s.send({ m: 'snap', s: this.sim!.view(this.sideOf[i]) });
    });
    if (this.sim.over) this.finished();
  }

  /** Skins by side. Two players never look alike: the second one gets a contrasting set. */
  private skins(): [number, number] {
    const a = this.seats[0]?.skin ?? 0; let b = this.seats[1]?.skin ?? 1; if (a === b) b = (b + 1) % 8;
    return this.sideOf[0] === 0 ? [a, b] : [b, a];
  }
  private bySide(): [Level, Level] { return this.sideOf[0] === 0 ? [this.levels[0], this.levels[1]] : [this.levels[1], this.levels[0]]; }
  private missing() { return this.seats.some((s) => s && s.token && !s.send); }
  private unpause() { this.pausedLeft = null; this.all({ m: 'pause', left: null }); }
  private all(m: ServerMsg) { for (const s of this.seats) s?.send?.(m); }

  private maybeStart() {
    if (this.phase === 'play' || !this.seats.every((s) => s?.ready)) return;
    if (this.phase === 'end' && this.kind !== 'tutorial') this.sideOf = [this.sideOf[1], this.sideOf[0]];
    const seed = Math.floor(Math.random() * 2 ** 31);
    if (this.kind === 'tutorial') {
      this.game = 'hoods'; this.sim = new Sim(seed, []);
      const h = HOMES[0]; this.sim.add(0, 'king', { x: h.x, z: h.z - 3 }); this.sim.add(0, 'knight', { x: h.x + 5, z: h.z + 1 }); this.sim.add(0, 'peasant', { x: h.x - 5, z: h.z + 1 });
      this.sim.add(1, 'king', { x: 5, z: -4 }).hp = 90; this.sim.add(1, 'peasant', { x: 1, z: -7 });
      this.sim.stock[0] = { food: 16, wood: 38 }; this.sideOf = [0, 1]; this.sim.skyAt = Infinity; // rain would wash the lesson away
      // The rival king passed the first village on his way to the island.
      for (let k = 0; k < 16; k++) { const t = k / 15; this.sim.traces.push({ x: -41.5 + 13 * t, z: -56 + 18.5 * t, a: 0.6, king: true, born: 260, side: 1, known: false }); }
    } else this.sim = this.game === 'siege' ? new Siege(seed, CFG.siege.start, this.bySide()) : new Sim(seed, CFG.start, this.bySide());
    this.bot = this.kind === 'easy' || this.kind === 'normal' ? this.game === 'siege' ? new Warlord(this.sideOf[1], this.kind, Math.random, this.lord) : new Bot(this.sideOf[1], this.kind) : null;
    this.phase = 'play'; this.pausedLeft = null;
    this.seats.forEach((s) => { if (s?.token) s.ready = this.kind !== 'duel'; });
    this.tellRoom();
    this.seats.forEach((s, i) => s?.send?.({ m: 'start', game: this.game, side: this.sideOf[i], skins: this.skins(), levels: this.bySide() }));
  }
  private end(winnerSeat: number, reason: 'left' | 'surrender') { this.sim!.finish(this.sideOf[winnerSeat], reason); this.finished(); }
  private finished() {
    this.phase = 'end';
    this.seats.forEach((s, i) => { if (s?.token) s.ready = false; s?.send?.({ m: 'end', summary: this.sim!.over!, side: this.sideOf[i] }); });
    this.tellRoom();
  }
  private tellRoom() {
    const get = <T>(f: (s: Seat | null) => T): [T, T] => [f(this.seats[0]), f(this.seats[1])];
    this.seats.forEach((s, i) => s?.send?.({
      m: 'room', code: this.code, side: i as Side, token: s.token, phase: this.phase, bot: this.kind !== 'duel',
      names: get((q) => q?.name ?? ''), skins: get((q) => q?.skin ?? 0), ready: get((q) => q?.ready ?? false), online: get((q) => !!q && (!q.token || !!q.send)), levels: [...this.levels], game: this.game,
    }));
  }
}
