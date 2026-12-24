import { CFG } from './config.ts';
import { HAMLETS, HOMES, LAMPS, SITES, dist, forestAt, fromCastle, inCastle, isHome, onBridge } from './map.ts';
import { blocked, findPath, nearestFree } from './path.ts';
import type { Buyable, EndReason, Foe, GameEvent, Mode, MyUnit, Order, P, Print, Role, Side, Snapshot, Summary, Trick } from './types.ts';

export interface Unit extends P {
  id: number; side: Side; role: Role; alive: boolean; lostAt: number | null;
  path: P[]; mode: Mode; masked: boolean; unseen: number; still: number;
  target: Unit | null; charge: number; cooldown: number; repath: number;
  flag: number | null;
  /** Gathering: which site, how long the current load still takes, and what is in the sack. */
  site: number | null; work: number; load: number;
  boots: number; felt: number; birds: number; stride: number; outside: number;
}
interface Lock { a: Unit; b: Unit; left: number }
interface Capture { u: Unit; k: number; paused: boolean }
interface Trace extends P { a: number; deep: boolean; born: number; side: Side; known: boolean }

const other = (s: Side): Side => (s === 0 ? 1 : 0);
const BEATS: Record<Role, Role[]> = { knight: ['thief', 'peasant'], witch: ['knight', 'peasant'], thief: ['witch', 'peasant'], peasant: [], king: [] };
export const beats = (a: Role, b: Role) => BEATS[a].includes(b);

/** Authoritative game state. Knows everything; `view()` is the only way out to a player. */
export class Sim {
  time = 0;
  units: Unit[] = [];
  gold: [number, number] = [CFG.startGold, CFG.startGold];
  earned: [number, number] = [0, 0];
  owners: (Side | null)[] = [null, null, null];
  captures: (Capture | null)[] = [null, null, null];
  locks: Lock[] = [];
  traces: Trace[] = [];
  lampOut: number[] = LAMPS.map(() => -1);
  queue: [{ role: Role; left: number }[], { role: Role; left: number }[]] = [[], []];
  over: Summary | null = null;
  readonly log: Pick<Summary, 'paths' | 'tricks' | 'captures' | 'kills'> = { paths: [[], []], tricks: [], captures: [], kills: [0, 0] };

  private events: [GameEvent[], GameEvent[]] = [[], []];
  /** What each side currently calls the rival units it can see. */
  private names: [Map<Unit, string>, Map<Unit, string>] = [new Map(), new Map()];
  private nextId = 1;
  private n = 0;
  private rnd: () => number;

  constructor(seed = 1, start: readonly Role[] = CFG.start) {
    let a = seed >>> 0;
    this.rnd = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    for (const side of [0, 1] as Side[]) {
      start.forEach((role, i) => { const h = HOMES[side], a = Math.PI * (side ? 1 : 0), row = Math.floor(i / 4), x = ((i % 4) - 1.5) * 4.6 + (row - 0.5) * 2.3, z = (row - 0.5) * 7; this.add(side, role, { x: h.x + x * Math.cos(a), z: h.z + z * Math.cos(a) }); });
    }
  }

  add(side: Side, role: Role, p: P): Unit {
    const u: Unit = {
      ...nearestFree(p), id: this.nextId++, side, role, alive: true, lostAt: null, path: [], mode: 'idle', masked: true, unseen: 0, still: 0,
      target: null, site: null, work: 0, load: 0, charge: 0, cooldown: 0, repath: 0, flag: null, boots: 0, felt: 0, birds: 0, stride: 0, outside: 0,
    };
    this.units.push(u);
    return u;
  }

  private mine(side: Side, ids: unknown): Unit[] {
    return Array.isArray(ids) ? this.units.filter((u) => u.alive && u.side === side && ids.includes(u.id)) : [];
  }
  private emit(side: Side | 'both', e: GameEvent) { if (side === 'both') { this.events[0].push(e); this.events[1].push(e); } else this.events[side].push(e); }
  private locked = (u: Unit) => this.locks.some((l) => l.a === u || l.b === u);
  private alive = (side: Side) => this.units.filter((u) => u.alive && u.side === side);

  // ---------- orders ----------
  order(side: Side, o: Order) {
    if (this.over) return;
    if (o.t === 'buy') return this.buy(side, o.role);
    if (o.t === 'trick') return this.trick(side, o);
    const us = this.mine(side, o.ids).filter((u) => !this.locked(u));
    if (!us.length) return;
    for (const u of us) { this.drop(u); }
    if (o.t === 'stop') return;
    if (o.t === 'move') {
      const c = nearestFree(o), cx = us.reduce((s, u) => s + u.x, 0) / us.length, cz = us.reduce((s, u) => s + u.z, 0) / us.length;
      const a = Math.atan2(c.x - cx, c.z - cz);
      us.forEach((u, i) => {
        const [f, r] = SLOTS[i % SLOTS.length], sa = Math.sin(a), ca = Math.cos(a);
        const p = us.length === 1 ? c : { x: c.x + sa * f + ca * r, z: c.z + ca * f - sa * r };
        u.path = findPath(u, p); u.mode = u.path.length ? 'walk' : 'idle';
      });
    } else if (o.t === 'flag') {
      const h = HAMLETS[o.hamlet];
      us.forEach((u, i) => { u.path = findPath(u, i === 0 ? { x: h.x + 1.4, z: h.z + 1.2 } : { x: h.x + SLOTS[i % 10][1], z: h.z + 2 + SLOTS[i % 10][0] }); u.mode = 'walk'; if (i === 0) u.flag = o.hamlet; });
    } else if (o.t === 'gather') {
      const q = SITES[o.site];
      us.forEach((u, i) => { u.site = o.site; u.mode = 'walk'; if (u.load) this.carry(u); else u.path = findPath(u, spot(q, u.id + i)); });
    } else {
      let t: Unit | null = null;
      for (const [u, id] of this.names[side]) if (id === o.target) t = u;
      if (!t || !t.alive) return;
      for (const u of us) if (u.role !== 'king') { u.target = t; u.charge = CFG.chargeTime; u.repath = 0; u.mode = 'walk'; }
    }
  }
  /** Forget the current order. */
  private drop(u: Unit) {
    u.path = []; u.target = null; u.flag = null; u.site = null; u.work = 0; u.mode = 'idle';
    this.captures.forEach((c, i) => { if (c?.u === u) this.captures[i] = null; });
  }
  private buy(side: Side, role: Buyable) {
    const cost = CFG.cost[role];
    if (cost === undefined) return;
    if (this.alive(side).length + this.queue[side].length >= CFG.maxUnits) return this.emit(side, { e: 'denied', why: 'limit' });
    if (this.gold[side] < cost) return this.emit(side, { e: 'denied', why: 'gold' });
    this.gold[side] -= cost;
    this.queue[side].push({ role, left: CFG.spawnTime });
  }
  private trick(side: Side, o: { id: number; trick: Trick; x?: number; z?: number }) {
    const u = this.mine(side, [o.id])[0], cost = CFG.tricks[o.trick];
    if (!u || cost === undefined) return;
    if (this.locked(u)) return this.emit(side, { e: 'denied', why: 'busy' });
    if (this.gold[side] < cost) return this.emit(side, { e: 'denied', why: 'gold' });
    if (o.trick === 'stone') {
      const p = { x: o.x ?? u.x, z: o.z ?? u.z };
      if (dist(u, p) > CFG.stoneRange || forestAt(p) < 0) return this.emit(side, { e: 'denied', why: 'range' });
      this.emit('both', { e: 'birds', x: round(p.x), z: round(p.z) });
      this.noteTrick(side, 'stone', p);
    } else if (o.trick === 'lamp') {
      const i = LAMPS.findIndex((l, k) => dist(l, u) < CFG.lampRadius && this.lampOut[k] < this.time);
      if (i < 0) return this.emit(side, { e: 'denied', why: 'range' });
      this.snuff(i); this.noteTrick(side, 'lamp', LAMPS[i]);
    } else {
      u[o.trick] = CFG.trickTime; u[o.trick === 'boots' ? 'felt' : 'boots'] = 0;
      this.noteTrick(side, o.trick, u);
    }
    this.gold[side] -= cost;
  }
  private noteTrick(side: Side, kind: Trick | 'flag', p: P) {
    const seen = kind === 'stone' || this.sees(other(side), p);
    this.log.tricks.push({ side, time: this.time, kind, x: p.x, z: p.z, seen });
  }
  private snuff(i: number) {
    const fresh = this.lampOut[i] < this.time;
    this.lampOut[i] = this.time + CFG.lampOut;
    if (fresh) for (const s of [0, 1] as Side[]) if (this.sees(s, LAMPS[i])) this.emit(s, { e: 'lamp', lamp: i, ...LAMPS[i] });
  }

  // ---------- perception ----------
  /** Is this place in the side's sight? */
  sees(side: Side, p: P): boolean {
    if (dist(HOMES[side], p) < CFG.visionHome) return true;
    if (HAMLETS.some((h, i) => this.owners[i] === side && dist(h, p) < CFG.visionHamlet)) return true;
    return this.units.some((u) => u.alive && u.side === side && dist(u, p) < CFG.visionUnit);
  }
  private witchNear(side: Side, p: P, r: number) { return this.units.some((u) => u.alive && u.side === side && u.role === 'witch' && dist(u, p) < r); }
  /** Until the fog starts closing, nobody can be attacked at home. */
  private safe(u: Unit) { return this.time < CFG.zoneStart && isHome(u.side, u); }
  private near(side: Side, p: P, r: number) { return this.units.some((u) => u.alive && u.side === side && dist(u, p) < r); }
  hidden(u: Unit) { return u.still >= CFG.ambushStill && forestAt(u) >= 0 && !this.locked(u) && u.masked; }
  private visibleTo(side: Side, u: Unit) { return this.sees(side, u) && (!this.hidden(u) || this.near(side, u, CFG.ambushReveal) || this.witchNear(side, u, CFG.senseWitch)); }

  zone(): number | null {
    if (this.time < CFG.zoneStart) return null;
    const k = Math.min(1, (this.time - CFG.zoneStart) / (CFG.zoneEnd - CFG.zoneStart));
    return CFG.zoneFrom + (CFG.zoneTo - CFG.zoneFrom) * k;
  }

  // ---------- simulation ----------
  step() {
    if (this.over) return;
    const dt = 1 / CFG.tick;
    this.n++; this.time = this.n / CFG.tick;
    this.economy(dt);
    for (const u of this.units) if (u.alive) { this.advance(u, dt); this.deliver(u); }
    this.spread();
    this.fights(dt);
    if (this.over) return;
    this.flags(dt);
    this.clues();
    this.closing(dt);
    if (this.over) return;
    this.updateNames(dt);
    if (this.n % (2 * CFG.tick) === 0) for (const s of [0, 1] as Side[]) { const k = this.king(s); this.log.paths[s].push({ x: round(k.x), z: round(k.z) }); }
    if (this.n % CFG.tick === 0) this.traces = this.traces.filter((t) => this.time - t.born < CFG.printLife);
  }
  king(side: Side) { return this.units.find((u) => u.side === side && u.role === 'king')!; }

  income(side: Side) { return 1 / CFG.castleIncomeEvery + this.owners.filter((o) => o === side).length / CFG.hamletIncomeEvery; }
  private economy(dt: number) {
    for (const s of [0, 1] as Side[]) {
      const g = this.income(s) * dt; this.gold[s] += g; this.earned[s] += g;
      for (const q of this.queue[s]) q.left -= dt;
      while (this.queue[s][0]?.left <= 0) {
        const { role } = this.queue[s].shift()!;
        const u = this.add(s, role, fromCastle(s, { x: 0, z: 6 }));
        if (role === 'peasant') this.order(s, { t: 'gather', ids: [u.id], site: s ? 2 : 0 });
        else { u.path = findPath(u, { x: HOMES[s].x + (this.rnd() - 0.5) * 14, z: HOMES[s].z + (this.rnd() - 0.5) * 14 }); u.mode = 'walk'; }
        this.emit(s, { e: 'spawn', role });
      }
    }
  }

  private advance(u: Unit, dt: number) {
    u.cooldown = Math.max(0, u.cooldown - dt); u.boots = Math.max(0, u.boots - dt); u.felt = Math.max(0, u.felt - dt); u.birds -= dt;
    if (this.locked(u)) { u.still = 0; return; }
    let speed: number = CFG.speed;
    const t = u.target;
    if (t) {
      if (!t.alive || !this.visibleTo(u.side, t)) { this.drop(u); }
      else {
        const d = dist(u, t);
        if (d < CFG.contact) { if (this.safe(t)) { this.drop(u); this.emit(u.side, { e: 'denied', why: 'castle' }); } else if (u.cooldown <= 0) this.engage(u, t); else u.path = []; if (this.locked(u)) return; }
        else {
          if (d < CFG.chargeRange && u.cooldown <= 0) {
            u.mode = 'charge'; u.charge -= dt; speed *= CFG.chargeSpeed;
            if (u.charge <= 0) { this.drop(u); u.cooldown = CFG.attackCooldown; }
          } else u.mode = 'walk';
          if (u.target && (u.repath -= dt) <= 0) { u.path = findPath(u, t); u.repath = d < 6 ? 0.2 : 0.6; }
        }
      }
    }
    let left = speed * dt, moved = 0;
    while (left > 0 && u.path.length) {
      const p = u.path[0], d = dist(u, p);
      if (d <= left) { u.x = p.x; u.z = p.z; u.path.shift(); left -= d; moved += d; }
      else { u.x += ((p.x - u.x) / d) * left; u.z += ((p.z - u.z) / d) * left; moved += left; left = 0; }
    }
    if (u.site !== null) this.gather(u, dt);
    if (moved > 0) { u.still = 0; this.walked(u, moved); }
    else u.still += dt;
    if (!u.path.length && u.mode === 'walk' && !u.target) u.mode = 'idle';
  }

  /** Friends keep a little distance, so that a group never melts into one figure. */
  private spread() {
    const us = this.units.filter((u) => u.alive && u.mode !== 'lock' && u.mode !== 'flag' && u.mode !== 'work');
    for (let i = 0; i < us.length; i++) for (let j = i + 1; j < us.length; j++) {
      const a = us[i], b = us[j]; if (a.side !== b.side) continue;
      const d = dist(a, b); if (d >= 1.5) continue;
      const k = Math.min(0.09, (1.5 - d) / 2), ang = d < 0.05 ? a.id * 2.4 : Math.atan2(b.z - a.z, b.x - a.x), dx = Math.cos(ang) * k, dz = Math.sin(ang) * k;
      const p = { x: a.x - dx, z: a.z - dz }, q = { x: b.x + dx, z: b.z + dz };
      if (!blocked(p)) { a.x = p.x; a.z = p.z; } if (!blocked(q)) { b.x = q.x; b.z = q.z; }
    }
  }

  private walked(u: Unit, moved: number) {
    u.stride += moved;
    if (u.stride >= CFG.printEvery) {
      u.stride = 0;
      if (!onBridge(u) && !inCastle(0, u) && !inCastle(1, u)) {
        const next = u.path[0] ?? u.target ?? u;
        this.traces.push({ x: round(u.x), z: round(u.z), a: round(Math.atan2(next.x - u.x, next.z - u.z)), deep: u.felt <= 0 && (u.role === 'knight' || u.boots > 0), born: this.time, side: u.side, known: false });
      }
    }
    if (u.role === 'thief' && u.felt <= 0 && u.birds <= 0 && forestAt(u) >= 0) {
      u.birds = CFG.birdsEvery;
      this.emit('both', { e: 'birds', x: round(u.x), z: round(u.z) });
    }
  }

  /** Heads for the nearest place that takes gold: home or an own hamlet. */
  private carry(u: Unit) {
    const places = [HOMES[u.side], ...HAMLETS.filter((_, i) => this.owners[i] === u.side)].sort((a, b) => dist(a, u) - dist(b, u));
    u.path = findPath(u, { x: places[0].x + ((u.id * 7) % 5) - 2, z: places[0].z + ((u.id * 3) % 5) + 0.5 }); u.mode = 'walk';
  }
  private gather(u: Unit, dt: number) {
    const q = SITES[u.site!];
    if (u.load || u.path.length) return;
    if (dist(u, q) > q.r + 3) { u.path = findPath(u, spot(q, u.id)); u.mode = 'walk'; return; }
    u.mode = 'work'; u.still = 0; u.work += dt;
    if (u.work < CFG.gatherTime) return;
    const full = q.rich ? CFG.loadRich : CFG.load; u.work = 0; u.load = u.role === 'peasant' ? full * 2 : full; this.carry(u);
  }
  /** Empties the sack when standing at home or in an own hamlet, then goes back to work. */
  private deliver(u: Unit) {
    if (!u.load || (dist(u, HOMES[u.side]) > CFG.dropRadius && !HAMLETS.some((h, i) => this.owners[i] === u.side && dist(u, h) < CFG.dropRadius))) return;
    this.pay(u.side, u.load, u, false); u.load = 0;
    if (u.site !== null) { u.path = findPath(u, spot(SITES[u.site], u.id)); u.mode = 'walk'; }
  }
  private pay(side: Side, n: number, p: P, loot: boolean) { this.gold[side] += n; this.earned[side] += n; this.emit(side, { e: 'gold', x: round(p.x), z: round(p.z), n, loot }); }

  private engage(a: Unit, b: Unit) {
    const ambush = a.still >= CFG.ambushStill && forestAt(a) >= 0;
    const king = b.role === 'king' && a.role !== 'peasant';
    const dur = king ? (a.role === 'knight' ? CFG.lockKingKnight : CFG.lockKing) : this.locks.some((l) => l.a === b && l.b.role === 'king') ? CFG.lockRescue : ambush ? CFG.lockAmbush : CFG.lock;
    for (const u of [a, b]) { u.masked = false; u.unseen = 0; u.path = []; u.mode = 'lock'; u.flag = null; u.site = null; u.work = 0; this.captures.forEach((c, i) => { if (c?.u === u) this.captures[i] = null; }); }
    a.target = null; b.target = null;
    this.locks.push({ a, b, left: dur });
    this.emit('both', { e: 'lock', x: round(b.x), z: round(b.z), dur, king });
  }
  private fights(dt: number) {
    const taken: Side[] = [];
    for (const l of [...this.locks]) {
      if (!this.locks.includes(l)) continue;
      l.left -= dt;
      if (l.left > 0) continue;
      this.locks = this.locks.filter((x) => x !== l);
      const { a, b } = l;
      if (b.role === 'king' && a.role !== 'peasant') { taken.push(b.side); continue; }
      const tell = (r: 'won' | 'lost' | 'both' | 'scout', q: 'won' | 'lost' | 'both' | 'scout') => {
        this.emit(a.side, { e: 'fight', x: b.x, z: b.z, mine: true, role: a.role, foeRole: b.role, result: r });
        this.emit(b.side, { e: 'fight', x: b.x, z: b.z, mine: false, role: b.role, foeRole: a.role, result: q });
      };
      if (a.role === b.role) { this.kill(a); this.kill(b); this.log.kills[0]++; this.log.kills[1]++; tell('both', 'both'); }
      else if (beats(a.role, b.role)) { this.win(a, b); tell('won', 'lost'); }
      else if (a.role === 'peasant') { this.win(b, a, false); tell('scout', 'won'); }
      else { this.win(b, a); tell('lost', 'won'); }
    }
    if (taken.length) this.finish(taken.length > 1 && taken[0] !== taken[1] ? null : other(taken[0]), taken.length > 1 && taken[0] !== taken[1] ? 'draw' : 'king');
    for (const u of this.units) if (u.alive && u.mode === 'lock' && !this.locked(u)) u.mode = 'idle';
  }
  private win(a: Unit, b: Unit, tired = true) {
    const loot = b.load + (a.role === 'thief' ? CFG.thiefLoot : 0); if (loot) this.pay(a.side, loot, a, true);
    this.kill(b); if (tired) a.cooldown = CFG.attackCooldown; this.log.kills[a.side]++; }
  private kill(u: Unit) {
    u.alive = false; u.lostAt = this.time; this.drop(u);
    for (const l of this.locks) if (l.a === u && l.b.role === 'king') this.emit('both', { e: 'saved', x: l.b.x, z: l.b.z });
    this.locks = this.locks.filter((l) => l.a !== u && l.b !== u);
  }

  private flags(dt: number) {
    HAMLETS.forEach((h, i) => {
      let c = this.captures[i];
      if (c && (!c.u.alive || c.u.flag !== i || dist(c.u, h) > CFG.captureRadius)) c = this.captures[i] = null;
      if (!c) {
        const u = this.units.find((v) => v.alive && v.flag === i && dist(v, h) < CFG.captureRadius && !v.path.length && this.owners[i] !== v.side && !this.locked(v));
        if (u) { c = this.captures[i] = { u, k: 0, paused: false }; u.mode = 'flag'; }
      }
      if (!c) return;
      c.paused = this.near(other(c.u.side), h, CFG.contestRadius);
      if (c.paused) return;
      c.k += dt / CFG.captureTime;
      if (c.k < 1) return;
      const u = c.u; this.captures[i] = null; u.flag = null; u.mode = 'idle';
      if (u.role === 'king') {
        this.owners[i] = u.side; this.log.captures.push({ side: u.side, time: this.time, hamlet: i });
        this.emit('both', { e: 'captured', hamlet: i, side: u.side });
      } else {
        this.noteTrick(u.side, 'flag', h); this.emit(u.side, { e: 'fake', hamlet: i });
        if (this.sees(other(u.side), h)) this.emit(other(u.side), { e: 'fake', hamlet: i });
      }
    });
  }

  private clues() {
    for (const u of this.units) if (u.alive && u.role === 'witch' && u.felt <= 0) LAMPS.forEach((l, i) => { if (dist(l, u) < CFG.lampRadius) this.snuff(i); });
  }

  private closing(dt: number) {
    if (this.time === CFG.zoneWarn) this.emit('both', { e: 'zone', stage: 'warn' });
    if (this.time === CFG.zoneStart) this.emit('both', { e: 'zone', stage: 'start' });
    if (this.time === CFG.allUnmasked) this.emit('both', { e: 'zone', stage: 'unmask' });
    const r = this.zone();
    if (r === null) return;
    const gone: Side[] = [];
    for (const u of this.units) if (u.alive) {
      if (this.time >= CFG.allUnmasked) { u.masked = false; u.unseen = 0; }
      if (Math.hypot(u.x, u.z) <= r) { u.outside = 0; continue; }
      u.outside += dt; u.masked = false; u.unseen = 0;
      if (u.outside < CFG.zoneGrace) continue;
      if (u.role === 'king') gone.push(u.side); else { this.kill(u); this.emit(u.side, { e: 'zoneLoss', role: u.role }); }
    }
    if (gone.length) return this.finish(gone.length > 1 ? null : other(gone[0]), gone.length > 1 ? 'draw' : 'zone');
    if (this.time >= CFG.hardEnd) {
      const c = [0, 1].map((s) => this.owners.filter((o) => o === s).length);
      if (c[0] !== c[1]) return this.finish(c[0] > c[1] ? 0 : 1, 'hamlets');
      const d = this.earned[0] - this.earned[1];
      this.finish(Math.abs(d) < 1 ? null : d > 0 ? 0 : 1, Math.abs(d) < 1 ? 'draw' : 'gold');
    }
  }

  /** Rival units get a fresh random name every time they come back into sight. */
  private updateNames(dt: number) {
    for (const s of [0, 1] as Side[]) for (const u of this.units) {
      if (u.side === s) continue;
      const vis = u.alive && this.visibleTo(s, u);
      if (!vis) this.names[s].delete(u);
      else if (!this.names[s].has(u)) this.names[s].set(u, Math.floor(this.rnd() * 2 ** 40).toString(36));
      if (isHome(s, u) && u.alive) { u.masked = false; u.unseen = 0; }
      if (vis) u.unseen = 0;
      else if (!u.masked && (u.unseen += dt) >= CFG.rehood) u.masked = true;
    }
  }

  finish(winner: Side | null, reason: EndReason) {
    if (this.over) return;
    this.over = {
      winner, reason, time: this.time, ...this.log,
      units: this.units.map((u) => ({ side: u.side, role: u.role, lostAt: u.lostAt })),
      gold: [Math.round(this.earned[0]), Math.round(this.earned[1])],
    };
  }

  // ---------- the only way out ----------
  /** Everything `side` may know right now. Collects its events and newly found footprints. */
  view(side: Side): Snapshot {
    const units: MyUnit[] = this.alive(side).map((u) => ({
      id: u.id, role: u.role, x: round(u.x), z: round(u.z), mode: u.mode, masked: u.masked, boots: Math.ceil(u.boots), felt: Math.ceil(u.felt),
      cooldown: round(u.cooldown), hidden: this.hidden(u), outside: round(u.outside), seen: this.names[other(side)].has(u), site: u.site, load: u.load,
    }));
    const foes: Foe[] = [];
    for (const [u, id] of this.names[side]) if (u.alive) {
      const f: Foe = { id, x: round(u.x), z: round(u.z), mode: u.mode, masked: u.masked, load: u.load > 0 };
      if (!u.masked) f.role = u.role;
      foes.push(f);
    }
    foes.sort((a, b) => (a.id < b.id ? -1 : 1));
    const prints: Print[] = [];
    for (const t of this.traces) if (!t.known) {
      const own = t.side === side;
      if (own) { if (this.time - t.born < 0.15) prints.push({ x: t.x, z: t.z, a: t.a, deep: t.deep, age: 0, own }); }
      else if (this.near(side, t, CFG.inspect) || this.witchNear(side, t, CFG.inspectWitch)) { t.known = true; prints.push({ x: t.x, z: t.z, a: t.a, deep: t.deep, age: Math.round(this.time - t.born), own }); }
    }
    const lamps: [number, boolean][] = [];
    LAMPS.forEach((l, i) => { if (this.sees(side, l)) lamps.push([i, this.lampOut[i] < this.time]); });
    const events = this.events[side]; this.events[side] = [];
    return {
      time: this.time, side, gold: Math.floor(this.gold[side]), income: Math.round(this.income(side) * 60),
      queue: this.queue[side].map((q) => ({ role: q.role, left: round(q.left) })), units, foes,
      hamlets: HAMLETS.map((h, i) => {
        const visible = this.sees(side, h), c = this.captures[i];
        return { owner: this.owners[i], visible, flag: visible && c ? { side: c.u.side, k: round(c.k), paused: c.paused } : null };
      }),
      lamps, prints, events, zone: this.zone(),
    };
  }
}

/** A place to work at, different for every unit. */
const spot = (q: { x: number; z: number; r: number; kind: string }, n: number): P => { const a = n * 2.4, d = q.kind === 'mine' ? q.r - 1 : q.r * (0.35 + ((n * 37) % 50) / 100); return { x: q.x + Math.cos(a) * d, z: q.z + Math.sin(a) * d }; };
const round = (v: number) => Math.round(v * 100) / 100;
/** Formation offsets: forward, right. The first unit walks in the middle. */
const SLOTS: [number, number][] = [[0, 0], [1.9, 0], [-1.3, -1.7], [-1.3, 1.7], [1.2, 2.6], [1.2, -2.6], [-3.2, 0], [3.4, 1.4], [3.4, -1.4], [-3, 2.8]];
