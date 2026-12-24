import { CFG } from './config.ts';
import { FORESTS, HAMLETS, HOMES, FIELDS, SITES, dist, forestAt, fromCastle, inCastle, isHome, onBridge } from './map.ts';
import { blocked, findPath, nearestFree } from './path.ts';
import type { Buyable, EndReason, Foe, GameEvent, Goods, Mode, MyUnit, Order, P, Print, Role, Side, Snapshot, Stock, Summary } from './types.ts';

export interface Unit extends P {
  id: number; side: Side; role: Role; alive: boolean; lostAt: number | null; hp: number;
  path: P[]; mode: Mode; masked: boolean; unseen: number; still: number;
  /** Who it fights, whether it chose the fight itself, and where it stood before. */
  target: Unit | null; auto: boolean; post: P | null; swing: number; repath: number; hurt: number;
  guard: boolean;
  /** Gathering: which site, how long the current load has taken, and what is carried. */
  site: number | null; work: number; load: Goods | null; amount: number;
  crown: number; stride: number; outside: number;
}
interface Hit { by: Unit | null; from: P; to: Unit; dmg: number; kind: 'blade' | 'magic' | 'arrow' }
interface Capture { side: Side; k: number; paused: boolean }
interface Trace extends P { a: number; king: boolean; born: number; side: Side; known: boolean }

const other = (s: Side): Side => (s === 0 ? 1 : 0);
export const isFighter = (r: Role) => r === 'knight' || r === 'thief' || r === 'witch';

/** Authoritative game state. Knows everything; `view()` is the only way out to a player. */
export class Sim {
  time = 0;
  units: Unit[] = [];
  stock: [Stock, Stock] = [{ ...CFG.startStock }, { ...CFG.startStock }];
  earned: [number, number] = [0, 0];
  owners: (Side | null)[] = [null, null, null];
  captures: (Capture | null)[] = [null, null, null];
  traces: Trace[] = [];
  felled: number[] = FORESTS.map(() => 0);
  queue: [{ role: Role; left: number }[], { role: Role; left: number }[]] = [[], []];
  over: Summary | null = null;
  readonly log: Pick<Summary, 'paths' | 'crowns' | 'captures' | 'kills'> = { paths: [[], []], crowns: [], captures: [], kills: [0, 0] };

  private events: [GameEvent[], GameEvent[]] = [[], []];
  /** What each side currently calls the rival units it can see. */
  private names: [Map<Unit, string>, Map<Unit, string>] = [new Map(), new Map()];
  /** Whom each side has recognised through a spy, for as long as they stay in sight. */
  private spied: [Set<Unit>, Set<Unit>] = [new Set(), new Set()];
  private foundKing: [boolean, boolean] = [false, false];
  private alarmAt: [number, number] = [-99, -99];
  private hits: Hit[] = [];
  private nextId = 1;
  private n = 0;
  private rnd: () => number;

  constructor(seed = 1, start: readonly Role[] = CFG.start) {
    let a = seed >>> 0;
    this.rnd = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    for (const side of [0, 1] as Side[]) {
      start.forEach((role, i) => { const h = HOMES[side], k = side ? -1 : 1, row = Math.floor(i / 4), x = ((i % 4) - 1.5) * 4.6 + (row - 0.5) * 2.3, z = (row - 0.5) * 7; this.add(side, role, { x: h.x + x * k, z: h.z + z * k }); });
    }
  }

  add(side: Side, role: Role, p: P): Unit {
    const u: Unit = {
      ...nearestFree(p), id: this.nextId++, side, role, alive: true, lostAt: null, hp: CFG.hp[role], path: [], mode: 'idle', masked: true, unseen: 0, still: 0,
      target: null, auto: false, post: null, swing: 0, repath: 0, hurt: -99, guard: false, site: null, work: 0, load: null, amount: 0, crown: 0, stride: 0, outside: 0,
    };
    this.units.push(u);
    return u;
  }

  private mine(side: Side, ids: unknown): Unit[] {
    return Array.isArray(ids) ? this.units.filter((u) => u.alive && u.side === side && ids.includes(u.id)) : [];
  }
  private emit(side: Side | 'both', e: GameEvent) { if (side === 'both') { this.events[0].push(e); this.events[1].push(e); } else this.events[side].push(e); }
  /** Tells only those who can see the place. */
  private show(p: P, e: GameEvent) { for (const s of [0, 1] as Side[]) if (this.sees(s, p)) this.events[s].push(e); }
  private alive = (side: Side) => this.units.filter((u) => u.alive && u.side === side);

  // ---------- orders ----------
  order(side: Side, o: Order) {
    if (this.over) return;
    if (o.t === 'buy') return this.buy(side, o.role);
    if (o.t === 'crown') return this.crown(side, o.id);
    const us = this.mine(side, o.ids);
    if (!us.length) return;
    if (o.t === 'attack') {
      let t: Unit | null = null;
      for (const [u, id] of this.names[side]) if (id === o.target) t = u;
      if (!t || !t.alive) return;
      for (const u of us) { this.drop(u); u.target = t; u.repath = 0; u.mode = 'walk'; }
      return;
    }
    for (const u of us) this.drop(u);
    if (o.t === 'move') {
      const c = nearestFree(o), cx = us.reduce((s, u) => s + u.x, 0) / us.length, cz = us.reduce((s, u) => s + u.z, 0) / us.length;
      const a = Math.atan2(c.x - cx, c.z - cz);
      us.forEach((u, i) => {
        const [f, r] = SLOTS[i % SLOTS.length], sa = Math.sin(a), ca = Math.cos(a);
        this.go(u, us.length === 1 ? c : { x: c.x + sa * f + ca * r, z: c.z + ca * f - sa * r });
      });
    } else if (o.t === 'gather') {
      us.forEach((u, i) => { u.site = o.site; if (u.load) this.carry(u); else this.go(u, spot(SITES[o.site], u.id + i)); });
    } else if (o.t === 'guard') for (const u of us) if (u.role !== 'king') u.guard = true;
  }
  private go(u: Unit, p: P) { u.path = findPath(u, p); u.mode = u.path.length ? 'walk' : 'idle'; }
  /** Forget the current order. */
  private drop(u: Unit) { u.path = []; u.target = null; u.post = null; u.auto = false; u.guard = false; u.site = null; u.work = 0; u.mode = 'idle'; }
  /** The fight is over: back to whatever this unit was doing. */
  private calm(u: Unit) {
    const post = u.post, auto = u.auto; u.target = null; u.post = null; u.auto = false; u.path = []; u.mode = 'idle';
    if (u.site !== null) { if (u.load) this.carry(u); else this.go(u, spot(SITES[u.site], u.id)); } else if (auto && post && !u.guard && dist(u, post) > 3) this.go(u, post);
  }
  private buy(side: Side, role: Buyable) {
    const cost = CFG.cost[role], s = this.stock[side];
    if (cost === undefined) return;
    if (this.alive(side).length + this.queue[side].length >= CFG.maxUnits) return this.emit(side, { e: 'denied', why: 'limit' });
    for (const k of ['food', 'wood'] as Goods[]) if (s[k] < cost[k]) return this.emit(side, { e: 'denied', why: k });
    s.food -= cost.food; s.wood -= cost.wood;
    this.queue[side].push({ role, left: CFG.spawnTime });
  }
  private crown(side: Side, id: number) {
    const u = this.mine(side, [id])[0]; if (!u || u.role === 'king') return;
    if (this.stock[side].wood < CFG.crownCost) return this.emit(side, { e: 'denied', why: 'wood' });
    this.stock[side].wood -= CFG.crownCost; u.crown = CFG.crownTime; this.log.crowns.push({ side, time: this.time, x: round(u.x), z: round(u.z) });
  }

  // ---------- perception ----------
  /** Is this place in the side's sight? */
  sees(side: Side, p: P): boolean {
    if (dist(HOMES[side], p) < CFG.visionHome) return true;
    if (HAMLETS.some((h, i) => this.owners[i] === side && dist(h, p) < CFG.visionHamlet)) return true;
    return this.units.some((u) => u.alive && u.side === side && dist(u, p) < CFG.visionUnit);
  }
  private near(side: Side, p: P, r: number) { return this.units.some((u) => u.alive && u.side === side && dist(u, p) < r); }
  hidden(u: Unit) { return u.still >= CFG.ambushStill && forestAt(u) >= 0 && u.masked; }
  private visibleTo(side: Side, u: Unit) { return this.sees(side, u) && (!this.hidden(u) || this.near(side, u, CFG.ambushReveal)); }
  /** Does this side know who hides under the hood? */
  knows(side: Side, u: Unit) { return !u.masked || this.spied[side].has(u); }
  /** A king with a fighter at his side is hard to hurt. */
  shielded(k: Unit) { return k.role === 'king' && this.units.some((u) => u.alive && u.side === k.side && isFighter(u.role) && dist(u, k) < CFG.shieldRadius); }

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
    if (this.n % 3 === 0) this.watch();
    for (const u of this.units) if (u.alive) { this.advance(u, dt); this.deliver(u); }
    this.spread();
    this.towers();
    this.resolve();
    if (this.over) return;
    this.flags(dt);
    this.closing(dt);
    if (this.over) return;
    this.updateNames(dt);
    if (this.n % (2 * CFG.tick) === 0) for (const s of [0, 1] as Side[]) { const k = this.king(s); this.log.paths[s].push({ x: round(k.x), z: round(k.z) }); }
    if (this.n % CFG.tick === 0) this.traces = this.traces.filter((t) => this.time - t.born < CFG.printLife);
  }
  king(side: Side) { return this.units.find((u) => u.side === side && u.role === 'king')!; }

  private economy(dt: number) {
    if (this.n % (CFG.regrow * CFG.tick) === 0) this.felled = this.felled.map((f) => Math.max(0, f - 1));
    for (const s of [0, 1] as Side[]) {
      const g = (1 / CFG.castleEvery + this.owners.filter((o) => o === s).length / CFG.hamletEvery) * dt;
      this.stock[s].food += g; this.stock[s].wood += g; this.earned[s] += 2 * g;
      for (const q of this.queue[s]) q.left -= dt;
      while (this.queue[s][0]?.left <= 0) {
        const { role } = this.queue[s].shift()!;
        const u = this.add(s, role, fromCastle(s, { x: 0, z: 6 }));
        if (role === 'peasant') this.order(s, { t: 'gather', ids: [u.id], site: s ? 2 : 0 });
        else this.go(u, { x: HOMES[s].x + (this.rnd() - 0.5) * 14, z: HOMES[s].z + (this.rnd() - 0.5) * 14 });
        this.emit(s, { e: 'spawn', role });
      }
    }
  }

  /** Fighters without orders look after themselves and their king. */
  private watch() {
    for (const u of this.units) {
      if (!u.alive || u.target || !isFighter(u.role) || u.site !== null || (u.mode !== 'idle' && !u.guard)) continue;
      const king = this.king(u.side); let best: Unit | null = null, bd: number = CFG.aggro;
      for (const f of this.units) {
        if (!f.alive || f.side === u.side) continue;
        const d = Math.min(dist(u, f), u.guard ? dist(king, f) : Infinity); if (d < bd && this.visibleTo(u.side, f)) { bd = d; best = f; }
      }
      if (best) { u.target = best; u.auto = true; u.post = { x: u.x, z: u.z }; u.repath = 0; }
    }
  }

  private advance(u: Unit, dt: number) {
    u.crown = Math.max(0, u.crown - dt); u.swing = Math.max(0, u.swing - dt);
    if (u.hp < CFG.hp[u.role] && this.time - u.hurt > CFG.healAfter && isHome(u.side, u)) u.hp = Math.min(CFG.hp[u.role], u.hp + CFG.heal * dt);
    const t = u.target;
    if (t) {
      const home = u.guard ? this.king(u.side) : u.post;
      if (!t.alive || !this.visibleTo(u.side, t) || (u.auto && home && dist(u, home) > CFG.leash)) this.calm(u);
      else if (dist(u, t) <= CFG.reach[u.role]) {
        u.path = []; u.mode = 'fight'; u.still = 0;
        if (u.swing <= 0) { u.swing = CFG.strike; this.hits.push({ by: u, from: { x: u.x, z: u.z }, to: t, dmg: CFG.dmg[u.role], kind: u.role === 'witch' ? 'magic' : 'blade' }); }
        return;
      } else { u.mode = 'walk'; if ((u.repath -= dt) <= 0) { u.path = findPath(u, t); u.repath = dist(u, t) < 8 ? 0.2 : 0.6; } }
    } else if (u.guard && (u.repath -= dt) <= 0) {
      const k = this.king(u.side), [f, r] = SLOTS[1 + (u.id % 6)], p = { x: k.x + r * 1.3, z: k.z + f * 1.3 }; u.repath = 0.5;
      if (dist(u, p) > 2.2) this.go(u, p);
    }
    let left = CFG.speed * dt, moved = 0;
    while (left > 0 && u.path.length) {
      const p = u.path[0], d = dist(u, p);
      if (d <= left) { u.x = p.x; u.z = p.z; u.path.shift(); left -= d; moved += d; }
      else { u.x += ((p.x - u.x) / d) * left; u.z += ((p.z - u.z) / d) * left; moved += left; left = 0; }
    }
    if (u.site !== null && !u.target) this.gather(u, dt);
    if (moved > 0) { u.still = 0; this.walked(u, moved); }
    else u.still += dt;
    if (!u.path.length && u.mode === 'walk' && !u.target) u.mode = 'idle';
  }

  /** Figures keep a little distance, so that a group never melts into one. */
  private spread() {
    const us = this.units.filter((u) => u.alive && u.mode !== 'work');
    for (let i = 0; i < us.length; i++) for (let j = i + 1; j < us.length; j++) {
      const a = us[i], b = us[j], d = dist(a, b); if (d >= 1.5) continue;
      const k = Math.min(0.09, (1.5 - d) / 2), ang = d < 0.05 ? a.id * 2.4 : Math.atan2(b.z - a.z, b.x - a.x), dx = Math.cos(ang) * k, dz = Math.sin(ang) * k;
      const p = { x: a.x - dx, z: a.z - dz }, q = { x: b.x + dx, z: b.z + dz };
      if (!blocked(p)) { a.x = p.x; a.z = p.z; } if (!blocked(q)) { b.x = q.x; b.z = q.z; }
    }
  }

  /** Footprints appear only where the rival was not watching: tracks tell where someone went, not who walks right there. */
  private walked(u: Unit, moved: number) {
    u.stride += moved;
    if (u.stride < CFG.printEvery) return;
    u.stride = 0;
    if (onBridge(u) || inCastle(0, u) || inCastle(1, u) || this.visibleTo(other(u.side), u)) return;
    const next = u.path[0] ?? u.target ?? u;
    this.traces.push({ x: round(u.x), z: round(u.z), a: round(Math.atan2(next.x - u.x, next.z - u.z)), king: u.role === 'king' || u.crown > 0, born: this.time, side: u.side, known: false });
  }

  // ---------- work ----------
  /** Heads for the nearest place that takes goods: home or an own village. */
  private carry(u: Unit) {
    const p = [HOMES[u.side], ...HAMLETS.filter((_, i) => this.owners[i] === u.side)].sort((a, b) => dist(a, u) - dist(b, u))[0];
    this.go(u, { x: p.x + ((u.id * 7) % 5) - 2, z: p.z + ((u.id * 3) % 5) + 0.5 });
  }
  private gather(u: Unit, dt: number) {
    if (u.path.length) return;
    if (u.load) { this.carry(u); return; }
    let q = SITES[u.site!]; const f = u.site! - FIELDS.length;
    // Nothing left to fell: on to the nearest forest that still stands.
    if (f >= 0 && this.felled[f] >= CFG.trees) {
      const n = FORESTS.map((_, i) => i).filter((i) => this.felled[i] < CFG.trees).sort((a, b) => dist(FORESTS[a], u) - dist(FORESTS[b], u))[0];
      if (n === undefined) { u.mode = 'idle'; return; } u.site = FIELDS.length + n; q = SITES[u.site];
    }
    if (dist(u, q) > q.r + 1.5) { this.go(u, spot(q, u.id)); return; }
    u.mode = 'work'; u.still = 0; u.work += dt;
    if (u.work < CFG.gatherTime) return;
    u.work = 0; u.load = f >= 0 ? 'wood' : 'food'; u.amount = CFG.load * (u.role === 'peasant' ? CFG.peasantLoad : 1) * (q.rich ? 2 : 1);
    if (f >= 0) { const i = u.site! - FIELDS.length; this.felled[i]++; this.show(u, { e: 'tree', x: round(u.x), z: round(u.z), forest: i }); }
    this.carry(u);
  }
  /** Hands over the goods at home or in an own village, then goes back to work. */
  private deliver(u: Unit) {
    if (!u.load || (dist(u, HOMES[u.side]) > CFG.dropRadius && !HAMLETS.some((h, i) => this.owners[i] === u.side && dist(u, h) < CFG.dropRadius))) return;
    this.pay(u.side, u.load, u.amount, u, false); u.load = null; u.amount = 0;
    if (u.site !== null && !u.target) this.go(u, spot(SITES[u.site], u.id));
  }
  private pay(side: Side, kind: Goods, n: number, p: P, loot: boolean) { this.stock[side][kind] += n; this.earned[side] += n; this.emit(side, { e: 'gain', x: round(p.x), z: round(p.z), n, kind, loot }); }

  // ---------- fighting ----------
  /** Archers on the castle walls shoot at rivals who come close. */
  private towers() {
    if (this.n % CFG.tick) return;
    for (const s of [0, 1] as Side[]) {
      let best: Unit | null = null, bd: number = CFG.towerRange;
      for (const f of this.units) if (f.alive && f.side !== s) { const d = dist(HOMES[s], f); if (d < bd && this.visibleTo(s, f)) { bd = d; best = f; } }
      if (best) this.hits.push({ by: null, from: fromCastle(s, { x: 0, z: 10 }), to: best, dmg: CFG.towerDmg, kind: 'arrow' });
    }
  }
  /** All blows of one moment land together, so nobody gains from being listed first. */
  private resolve() {
    const dead = new Map<Unit, Unit | null>();
    for (const h of this.hits) {
      const t = h.to; if (!t.alive) continue;
      t.hp -= h.dmg * (this.shielded(t) ? CFG.shield : 1); t.hurt = this.time;
      for (const u of [h.by, t]) if (u) { u.masked = false; u.unseen = 0; u.hurt = this.time; }
      const e: GameEvent = { e: 'hit', x: round(t.x), z: round(t.z), fx: round(h.from.x), fz: round(h.from.z), kind: h.kind, king: t.role === 'king' };
      this.show(t, e);
      if (h.by && !t.target && (t.mode !== 'walk' || t.guard)) { t.target = h.by; t.auto = true; t.post = { x: t.x, z: t.z }; t.repath = 0; }
      if (t.role === 'king' || this.time - this.alarmAt[t.side] > 8) { if (this.time - this.alarmAt[t.side] > 3) this.emit(t.side, { e: 'alarm', x: round(t.x), z: round(t.z), king: t.role === 'king' }); this.alarmAt[t.side] = this.time; }
      if (t.hp <= 0) dead.set(t, h.by);
    }
    this.hits = [];
    const lost: Side[] = [];
    for (const [t, by] of dead) {
      if (t.role === 'king') { t.hp = 0; lost.push(t.side); continue; }
      if (by && t.load && by.alive) this.pay(by.side, t.load, t.amount, by, true);
      for (const s of [0, 1] as Side[]) if (s === t.side || this.sees(s, t)) this.emit(s, { e: 'slain', x: round(t.x), z: round(t.z), mine: s === t.side, role: t.role });
      this.log.kills[other(t.side)]++; this.kill(t);
    }
    if (lost.length) this.finish(lost.length > 1 ? null : other(lost[0]), lost.length > 1 ? 'draw' : 'king');
  }
  private kill(u: Unit) { u.alive = false; u.lostAt = this.time; this.drop(u); }

  /** A village goes to whoever stands in it unopposed. */
  private flags(dt: number) {
    HAMLETS.forEach((h, i) => {
      const at = ([0, 1] as Side[]).filter((s) => this.near(s, h, CFG.captureRadius)); let c = this.captures[i];
      if (at.length === 2) { if (c) c.paused = true; return; }
      if (!at.length || at[0] === this.owners[i]) { this.captures[i] = null; return; }
      const s = at[0];
      if (!c || c.side !== s) { c = this.captures[i] = { side: s, k: 0, paused: false }; if (this.owners[i] !== null) this.emit(this.owners[i]!, { e: 'raid', hamlet: i }); }
      c.paused = false; c.k += dt / CFG.captureTime; if (c.k < 1) return;
      this.captures[i] = null; this.owners[i] = s; this.log.captures.push({ side: s, time: this.time, hamlet: i }); this.emit('both', { e: 'captured', hamlet: i, side: s });
    });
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
      u.outside += dt;
      if (u.outside < CFG.zoneGrace) continue;
      if (u.role === 'king') gone.push(u.side); else { this.kill(u); this.emit(u.side, { e: 'zoneLoss', role: u.role }); }
    }
    if (gone.length) return this.finish(gone.length > 1 ? null : other(gone[0]), gone.length > 1 ? 'draw' : 'zone');
    if (this.time >= CFG.hardEnd) {
      const c = [0, 1].map((s) => this.owners.filter((o) => o === s).length);
      if (c[0] !== c[1]) return this.finish(c[0] > c[1] ? 0 : 1, 'hamlets');
      const d = this.earned[0] - this.earned[1];
      this.finish(Math.abs(d) < 1 ? null : d > 0 ? 0 : 1, Math.abs(d) < 1 ? 'draw' : 'goods');
    }
  }

  /** Rival units get a fresh random name every time they come back into sight. */
  private updateNames(dt: number) {
    for (const s of [0, 1] as Side[]) for (const u of this.units) {
      if (u.side === s) continue;
      const vis = u.alive && this.visibleTo(s, u);
      if (!vis) { this.names[s].delete(u); this.spied[s].delete(u); }
      else {
        if (!this.names[s].has(u)) this.names[s].set(u, Math.floor(this.rnd() * 2 ** 40).toString(36));
        if (this.units.some((q) => q.alive && q.side === s && q.role === 'thief' && dist(q, u) < CFG.spy)) this.spied[s].add(u);
      }
      if (this.time - u.hurt < 4 || vis) u.unseen = 0;
      else if (!u.masked && (u.unseen += dt) >= CFG.rehood) u.masked = true;
      if (u.role === 'king') { const k = vis && this.knows(s, u); if (k && !this.foundKing[s]) this.emit(s, { e: 'found', x: round(u.x), z: round(u.z) }); this.foundKing[s] = k; }
    }
  }

  finish(winner: Side | null, reason: EndReason) {
    if (this.over) return;
    this.over = {
      winner, reason, time: this.time, ...this.log,
      units: this.units.map((u) => ({ side: u.side, role: u.role, lostAt: u.lostAt })),
      earned: [Math.round(this.earned[0]), Math.round(this.earned[1])],
    };
  }

  // ---------- the only way out ----------
  /** Everything `side` may know right now. Collects its events and newly found footprints. */
  view(side: Side): Snapshot {
    const foeSide = other(side), units: MyUnit[] = this.alive(side).map((u) => ({
      id: u.id, role: u.role, x: round(u.x), z: round(u.z), mode: u.mode, hp: share(u), masked: !(this.names[foeSide].has(u) && this.knows(foeSide, u)), guard: u.guard, shield: this.shielded(u),
      crown: Math.ceil(u.crown), hidden: this.hidden(u), outside: round(u.outside), seen: this.names[foeSide].has(u), site: u.site, load: u.load,
    }));
    const foes: Foe[] = [];
    for (const [u, id] of this.names[side]) if (u.alive) {
      const known = this.knows(side, u), f: Foe = { id, x: round(u.x), z: round(u.z), mode: u.mode, masked: !known, load: u.load };
      if (known) { f.role = u.role; f.hp = share(u); }
      foes.push(f);
    }
    foes.sort((a, b) => (a.id < b.id ? -1 : 1));
    const prints: Print[] = [];
    for (const t of this.traces) if (!t.known && t.side !== side && this.near(side, t, CFG.inspect)) { t.known = true; prints.push({ x: t.x, z: t.z, a: t.a, king: t.king, age: Math.round(this.time - t.born) }); }
    const forests: [number, number][] = [];
    FORESTS.forEach((f, i) => { if (this.sees(side, f)) forests.push([i, this.felled[i]]); });
    const events = this.events[side]; this.events[side] = [];
    return {
      time: this.time, side, stock: { food: Math.floor(this.stock[side].food), wood: Math.floor(this.stock[side].wood) },
      queue: this.queue[side].map((q) => ({ role: q.role, left: round(q.left) })), units, foes,
      hamlets: HAMLETS.map((h, i) => {
        const visible = this.sees(side, h), c = this.captures[i];
        return { owner: this.owners[i], visible, flag: visible && c ? { side: c.side, k: round(c.k), paused: c.paused } : null };
      }),
      forests, prints, events, zone: this.zone(),
    };
  }
}

const share = (u: Unit) => round(Math.max(0, u.hp) / CFG.hp[u.role]);
/** A place to work at, different for every unit. */
const spot = (q: { x: number; z: number; r: number }, n: number): P => { const a = n * 2.4, d = q.r * (0.35 + ((n * 37) % 50) / 100); return { x: q.x + Math.cos(a) * d, z: q.z + Math.sin(a) * d }; };
const round = (v: number) => Math.round(v * 100) / 100;
/** Formation offsets: forward, right. The first unit walks in the middle. */
const SLOTS: [number, number][] = [[0, 0], [2.2, 0], [-1.3, -1.9], [-1.3, 1.9], [1.2, 2.8], [1.2, -2.8], [-3.2, 0], [3.6, 1.6], [3.6, -1.6], [-3, 3], [-3, -3], [4.8, 0], [-5, 1.5], [-5, -1.5]];
