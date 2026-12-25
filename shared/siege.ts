import { CFG } from './config.ts';
import { useMap, FIELDS, FORESTS, GRANARIES, HAMLETS, HOMES, HOUSES, PACKS, ROCKS, ROCK_R, SITES, VILLAGE_R, bank, dist, fromCastle, inSite, solid, type MapId } from './map.ts';
import { HARD, blocked, cell, nearestFree } from './path.ts';
import { BUILT, Sim, WILD, isPerson, maxHp, other, round, share, spot, type Hit, type Unit, type Work } from './sim.ts';
import type { Build, Buyable, Folk, Level, Order, P, Role, Side, Snapshot, Stock } from './types.ts';

/*
 * The stronghold mode: open land, everyone in plain sight, walls that stop everybody, villages that work for whoever holds them.
 * The upper part knows only geometry. The page uses it too, to show where something would stand.
 */
const S = CFG.siege, G = S.cell, near = (v: number, off = 0) => Math.round((v - off) / G) * G + off;
export interface Thing extends P { kind: Work | 'house' | 'lair'; rot: number }
/** Footprints in metres. Walls and gates lie along an edge of the grid. */
export const SIZE: Record<Build | 'house' | 'lair', readonly [number, number]> = { tower: [4, 4], trap: [3, 3], gate: [1, 4], barracks: [12, 8], cottage: [8, 8], hut: [8, 8], farm: [12, 12], quarry: [8, 8], house: [7, 7], lair: [9, 9] };
/** Houses of the villages first, then the lairs. Orders and snapshots speak of them by their place in this list. */
export const standing = (): Thing[] => [...HOUSES.map((h) => ({ x: h.x, z: h.z, kind: 'house' as const, rot: h.rot })), ...PACKS.map((p) => ({ ...p, kind: 'lair' as const, rot: 0 }))];
export const isWall = (k: string): k is 'wall' | 'gate' => k === 'wall' || k === 'gate';
/** Half width along x and half depth along z. */
function half(t: Thing): [number, number] { if (isWall(t.kind)) return Math.abs(Math.sin(t.rot)) > 0.5 ? [G / 2, 0.5] : [0.5, G / 2]; const [w, d] = SIZE[t.kind]; return [w / 2, d / 2]; }
/** Distance from a point to the edge of a building; 0 inside. */
export function gap(t: Thing, p: P) { const [w, d] = half(t); return Math.hypot(Math.max(0, Math.abs(p.x - t.x) - w), Math.max(0, Math.abs(p.z - t.z) - d)); }
/** The place on the grid a building takes when the pointer is at `p`. A gate prefers to replace a wall. */
export function snap(kind: Build, p: P, all: readonly Thing[] = []): Thing {
  if (kind === 'gate') {
    let best: Thing | null = null, bd = 3; for (const t of all) if (t.kind === 'wall' && dist(t, p) < bd) { bd = dist(t, p); best = t; } if (best) return { x: best.x, z: best.z, kind, rot: best.rot };
    const a = { x: near(p.x), z: near(p.z, G / 2), kind, rot: 0 }, b = { x: near(p.x, G / 2), z: near(p.z), kind, rot: Math.PI / 2 }; return dist(b, p) <= dist(a, p) ? b : a;
  }
  if (kind === 'trap') return { x: round(p.x), z: round(p.z), kind, rot: 0 };
  if (kind === 'quarry') { const q = ROCKS.find((v) => dist(v, p) < 16); if (q) return { x: q.x, z: q.z, kind, rot: 0 }; }
  const [w, d] = SIZE[kind], odd = (v: number) => ((v / G) % 2 ? G / 2 : 0); return { x: near(p.x, kind === 'tower' ? 0 : odd(w)), z: near(p.z, kind === 'tower' ? 0 : odd(d)), kind, rot: 0 };
}
export const corner = (p: P): P => ({ x: near(p.x), z: near(p.z) });
/** Walls between two corners of the grid: first along the longer way, then around the bend. */
export function course(a: P, b: P): Thing[] {
  a = corner(a); b = corner(b); const out: Thing[] = [], dx = b.x - a.x, dz = b.z - a.z, wide = Math.abs(dx) >= Math.abs(dz), n = Math.abs(dx) / G, m = Math.abs(dz) / G, zx = wide ? a.z : b.z, xz = wide ? b.x : a.x;
  const alongX = () => { for (let i = 0; i < n; i++) out.push({ x: a.x + Math.sign(dx) * G * (i + 0.5), z: zx, kind: 'wall', rot: Math.PI / 2 }); }, alongZ = () => { for (let i = 0; i < m; i++) out.push({ x: xz, z: a.z + Math.sign(dz) * G * (i + 0.5), kind: 'wall', rot: 0 }); };
  if (wide) { alongX(); alongZ(); } else { alongZ(); alongX(); } return out;
}
/** Is the ground itself fit for this? */
export function fits(t: Thing): boolean {
  const [w, d] = half(t); if (HOMES.some((h) => gap(t, h) < 6) || (t.kind === 'quarry' && !ROCKS.some((q) => dist(q, t) < 1)) || GRANARIES.some((h) => gap(t, h) < 6.2)) return false;
  for (let i = 0; i <= 4; i++) for (let j = 0; j <= 4; j++) {
    const p = { x: t.x + w * (i / 2 - 1) * 0.97, z: t.z + d * (j / 2 - 1) * 0.97 };
    if (solid(p) || blocked(p) || bank(p) < 1.6 || (t.kind !== 'quarry' && ROCKS.some((q) => dist(q, p) < ROCK_R)) || FIELDS.some((q) => inSite(q, p, 0.6)) || FORESTS.some((q) => dist(q, p) < q.r + 0.5) || HAMLETS.some((h, k) => dist(h, p) < VILLAGE_R[k])) return false;
  }
  return true;
}
/** Does it clash with something that stands already? Walls may run into towers, and a gate may take the place of a wall. */
export function clash(t: Thing, q: Thing): boolean {
  if (isWall(t.kind) && isWall(q.kind)) return dist(t, q) < 0.5 && !(t.kind === 'gate' && q.kind === 'wall'); if ((isWall(t.kind) && q.kind === 'tower') || (isWall(q.kind) && t.kind === 'tower')) return false;
  const [a, b] = half(t), [c, d] = half(q); return Math.abs(t.x - q.x) < a + c - 0.7 && Math.abs(t.z - q.z) < b + d - 0.7;
}
/** Where the people of a village work. */
export const siteOf = (hamlet: number) => SITES.map((q, i) => [dist(q, HAMLETS[hamlet]), i]).sort((a, b) => a[0] - b[0])[0][1];
const PER = 4;

// ---------- rules ----------
interface Post { unit: Unit | null; back: number }
/** What somebody from the castle does: fetch at `aim`, saw at the hut, bring it home. */
interface Job { at: Unit; stage: 'fetch' | 'saw' | 'home'; aim: P; t: number; wood: number }
type Shop = keyof typeof S.jobs;
/** `folk` of people who live in the castle; villagers carry the number of their house. */
export const TOWN = 1000;
export const isShop = (r: string): r is Shop => r in S.jobs;
export class Siege extends Sim {
  static override land: MapId = 'realm';
  override get hoods() { return false; }
  /** Houses and lairs, in the order of `standing()`. */
  stands: Unit[] = []; private posts: Post[] = []; private work: number[] = []; private jobs = new Map<Unit, Job>(); private came: [number, number] = [0, 0]; private hungry: [number, number] = [0, 0];
  constructor(seed = 1, start: readonly Role[] = S.start, levels: [Level, Level] = ['even', 'even']) {
    super(seed, start, levels); this.work = HAMLETS.map((_, i) => siteOf(i)); this.posts = HOUSES.map(() => ({ unit: null, back: 0 }));
    for (const s of [0, 1] as Side[]) { const extra = CFG.handicap[levels[s]].stock; this.stock[s] = { food: S.stock.food + extra, wood: S.stock.wood + extra, stone: S.stock.stone }; }
    for (const s of [0, 1] as Side[]) { const k = this.king(s); if (k) { k.tough = S.kingTough; k.hp = maxHp(k); } }
    for (const q of standing()) { const u = this.add(WILD, q.kind as Role, q); u.x = q.x; u.z = q.z; u.rot = q.rot; this.stands.push(u); }
    if (start === S.start) { this.dens = PACKS.map((at) => ({ at, role: 'wolf' as const, back: 0 })); }
    for (const u of this.units) if (u.role === 'peasant') u.folk = TOWN;
    this.refence();
  }

  // ---------- building ----------
  private thing = (u: Unit): Thing => ({ x: u.x, z: u.z, kind: u.role as Thing['kind'], rot: u.rot });
  private built = () => this.units.filter((u) => u.alive && BUILT.has(u.role));
  private place(side: Side, t: Thing) { return fits(t) && this.sees(side, t) && dist(t, HOMES[other(side)]) >= S.keepOut && !this.units.some((u) => u.alive && u.side === other(side) && u.folk < 0 && isPerson(u.role) && dist(u, t) < S.foeGap) && !this.built().some((q) => clash(t, this.thing(q))); }
  private raised(side: Side, t: Thing): Unit { const u = this.begun(side, t.kind as Work, t); u.rot = t.rot; if (isWall(t.kind)) { u.tough = S.wallTough; u.hp = maxHp(u) * 0.15; } return u; }
  private full(side: Side, kind: Work) { if (this.works(side).filter((u) => u.role === kind).length < S.max[kind]) return false; this.emit(side, { e: 'denied', why: 'many' }); return true; }
  protected override found(side: Side, p: P, what: Build): Unit | null {
    const own = this.works(side), t = snap(what, p, own.map(this.thing)); if (this.full(side, what)) return null;
    if (!this.place(side, t)) { this.emit(side, { e: 'denied', why: 'place' }); return null; } if (!this.pay1(side, S.cost[what])) return null;
    if (what === 'gate') for (const w of own) if (w.role === 'wall' && dist(w, t) < 0.5) this.kill(w);
    const u = this.raised(side, t); this.refence(); return u;
  }
  protected override raise(side: Side, a: P, b: P): Unit | null {
    let first: Unit | null = null, bad = false; const mine = this.works(side).filter((u) => isWall(u.role)).map(this.thing);
    for (const t of course(a, b).slice(0, 60)) { if (mine.some((q) => dist(q, t) < 0.5)) continue; if (!this.place(side, t)) { bad = true; continue; } if (this.full(side, 'wall') || !this.pay1(side, S.cost.wall)) break; const u = this.raised(side, t); first ??= u; }
    if (!first && bad) this.emit(side, { e: 'denied', why: 'place' }); this.refence(); return first;
  }
  override order(side: Side, o: Order) {
    if (o.t === 'raze') {
      const id = o.id, t = this.works(side).find((q) => q.id === id); if (!t || this.over) return; const n = Math.floor(S.cost[t.role as Work].wood * S.back * (t.built < 1 ? 1 : share(t)));
      this.kill(t); this.refence(); if (n) this.pay(side, 'wood', n, t, false); return;
    }
    // Everything goes up on its own, and people find their work themselves.
    if (o.t === 'build' || o.t === 'wall') { if (this.over) return; useMap(this.map); if (o.t === 'build') this.found(side, o, o.what); else this.raise(side, { x: o.ax, z: o.az }, { x: o.bx, z: o.bz }); return; }
    if (o.t === 'crown' || o.t === 'fort' || o.t === 'gather' || o.t === 'help') return;
    // A ram cannot chase people, so it keeps doing what it did.
    if (o.t === 'attack') { const t = this.aimed(side, o.target); if (t && !BUILT.has(t.role)) o = { ...o, ids: o.ids.filter((id) => this.units.find((u) => u.id === id)?.role !== 'ram') }; }
    super.order(side, o);
  }
  /** Houses and lairs stand where the map shows them, so people march there from anywhere. */
  protected override visibleTo(side: Side, u: Unit) { return u.role === 'house' || u.role === 'lair' || super.visibleTo(side, u); }
  protected override aimed(side: Side, key: string) { const n = /^s(\d+)$/.exec(key); return n ? this.stands[Number(n[1])] ?? null : super.aimed(side, key); }
  protected override upgrade(side: Side, id: number) {
    const t = this.works(side).find((q) => q.id === id); if (!t || t.built < 1 || t.up > 0) return;
    if (t.role === 'tower') { const c = S.towerUp[t.level]; if (c && this.pay1(side, c)) t.up = CFG.tower.upgradeTime; return; } if (!isWall(t.role)) return;
    // The whole connected wall turns to stone, as far as the timber lasts.
    const all = this.works(side).filter((u) => isWall(u.role) || u.role === 'tower'), run = [t]; for (let i = 0; i < run.length; i++) for (const w of all) if (!run.includes(w) && dist(w, run[i]) < G * 1.1) run.push(w);
    for (const w of run) if (isWall(w.role) && w.level === 0 && w.built >= 1 && w.up <= 0) { if (!this.pay1(side, { stone: S.wallStone })) return; w.up = 4; }
  }
  protected override strengthen() { /* the keep stays as it is */ }
  protected override stand(t: Unit, dt: number) {
    if (t.built < 1) { const d = Math.min(1 - t.built, dt / S.sec[t.role as Work]); t.built += d; t.hp += maxHp(t) * 0.85 * d; if (t.built > 0.9999) { t.built = 1; this.emit(t.side, { e: 'built', x: round(t.x), z: round(t.z), level: 0, kind: t.role as Work }); } return; }
    if (t.side !== WILD && t.hp < maxHp(t) && this.time - t.hurt > S.mendAfter) t.hp = Math.min(maxHp(t), t.hp + maxHp(t) * S.mend * dt);
    super.stand(t, dt);
  }
  override limit(side: Side) { return Math.min(S.roomMax, S.room + S.perCottage * this.works(side).filter((u) => u.role === 'cottage' && u.built >= 1).length); }
  /** Own walls stop their owner, gates let him through, and houses stop everyone. */
  protected override refence() {
    super.refence(); const f = this.fence;
    for (const u of this.units) {
      if (!u.alive || !BUILT.has(u.role) || u.role === 'trap' || u.role === 'farm') continue;
      if (isWall(u.role)) { const own = u.side ? 2 : 1, bits = own | (u.role === 'wall' ? 4 << u.side : 0); for (let k = -4; k <= 4; k++) for (const o of [-0.35, 0.35]) f[cell({ x: u.x + Math.sin(u.rot) * k * 0.48 + Math.cos(u.rot) * o, z: u.z + Math.cos(u.rot) * k * 0.48 - Math.sin(u.rot) * o })] |= bits; continue; }
      const [w, d] = half(this.thing(u)), in2 = u.role === 'tower' ? 0.4 : 0.7; for (let x = u.x - w + in2; x <= u.x + w - in2 + 0.01; x += 0.5) for (let z = u.z - d + in2; z <= u.z + d - in2 + 0.01; z += 0.5) f[cell({ x, z })] |= HARD;
    }
    // Nobody is walled in alive.
    for (const u of this.units) if (u.alive && !BUILT.has(u.role) && f[cell(u)] & this.bit(u) & HARD) for (let r = 1, done = false; r < 14 && !done; r++) for (let k = 0; k < 16; k++) { const p = { x: u.x + Math.cos(k * 0.3927) * r, z: u.z + Math.sin(k * 0.3927) * r }; if (!blocked(p) && !(f[cell(p)] & this.bit(u))) { u.x = p.x; u.z = p.z; if (u.path.length && u.goal) this.go(u, u.goal); done = true; break; } }
  }
  protected override bit(u: Unit) { return u.side === 0 ? 2 | 4 : u.side === 1 ? 1 | 8 : 3 | HARD; }
  protected override by(u: Unit, t: Unit): P {
    const [w, d] = half(this.thing(t)), bit = this.bit(u); let best: P = t, bd = Infinity;
    for (let k = 0; k < 16; k++) {
      const a = k * 0.3927, c = Math.cos(a), s = Math.sin(a), m = Math.max(Math.abs(c), Math.abs(s)), p = { x: t.x + (c / m) * (w + 1.2), z: t.z + (s / m) * (d + 1.2) }; if (blocked(p) || this.fence[cell(p)] & bit) continue;
      const v = dist(u, p) + ((u.id * 7 + k * 5) % 16) * 0.22; if (v < bd) { bd = v; best = p; }
    }
    return best;
  }
  protected override close(u: Unit, t: Unit) { return gap(this.thing(t), u) < 2.6; }
  protected override bulk(t: Unit) { if (!BUILT.has(t.role)) return 0; if (isWall(t.role) || t.role === 'trap') return 1.8; const [w, d] = half(this.thing(t)); return (w + d) / 2 + 0.9; }

  // ---------- fighting ----------
  protected override scale(h: Hit) {
    const by = h.by?.role, t = h.to.role; if (t === 'ram') return h.kind === 'arrow' ? S.arrowOnRam : 1; if (!BUILT.has(t)) return by === 'ram' ? 0 : 1;
    const k = isWall(t) || t === 'tower' ? S.onWall : S.onHouse; return by === 'ram' ? k.ram : by === 'witch' ? k.witch : k.other;
  }
  /** Several archers in the keep, each with a target of his own while there are enough. */
  protected override walls() {
    if (this.n % CFG.tick) return;
    for (const s of [0, 1] as Side[]) {
      const at = this.units.filter((f) => f.alive && f.side !== s && !BUILT.has(f.role) && dist(HOMES[s], f) < S.range && this.visibleTo(s, f)).sort((a, b) => dist(HOMES[s], a) - dist(HOMES[s], b)); if (!at.length) continue;
      for (let i = 0; i < S.archers; i++) this.hits.push({ by: null, from: fromCastle(s, { x: i * 1.6 - 3.2, z: -3 }), to: at[i % at.length], dmg: S.arrow, kind: 'arrow' });
    }
  }
  protected override walk(u: Unit, left: number) { return super.walk(u, u.role === 'ram' ? left * S.ramSpeed : left); }
  protected override toppled(t: Unit, by: Unit | null) {
    this.refence(); const i = this.stands.indexOf(t); if (i < 0) return;
    if (t.role === 'house') { const p = this.posts[i]; if (p.unit?.alive) this.leave(p.unit); p.back = Infinity; return; }
    this.dens.forEach((d) => { if (dist(d.at, t) < 1) d.back = Infinity; }); if (by && by.side !== WILD) for (const g of ['food', 'wood'] as const) this.pay(by.side, g, S.lairGift, { x: t.x + (g === 'wood' ? 2 : 0), z: t.z }, true);
  }

  // ---------- goods ----------
  protected override economy(dt: number) {
    if (this.n % (S.regrow * CFG.tick) === 0) this.felled = this.felled.map((f) => Math.max(0, f - 1));
    for (const s of [0, 1] as Side[]) {
      const g = (CFG.handicap[this.levels[s]].gain * dt) / CFG.castleEvery, st = this.stock[s], n = this.people(s); st.food += g; st.wood += g; this.earned[s] += 2 * g; st.food = Math.max(0, st.food - (n * dt) / S.eat);
      if (st.food > 1) { this.hungry[s] = 0; if (n < this.limit(s) && (this.came[s] += dt) >= S.arrive) { this.came[s] = 0; const u = this.add(s, 'peasant', fromCastle(s, { x: 0, z: 3 })); u.folk = TOWN; } }
      else if ((this.hungry[s] += dt) >= S.starve) { this.hungry[s] = 0; const u = this.idle(s)[0] ?? this.town(s)[0]; if (u) this.leave(u); }
      // Soldiers step out of the barracks one after another.
      const q = this.queue[s]; if (!q.length) continue; q[0].left -= dt; if (q[0].left > 0) continue;
      const { role } = q.shift()!, b = this.barracks(s), k = s ? -1 : 1, at = b ? { x: b.x, z: b.z + 5.4 * k } : fromCastle(s, { x: 0, z: 3 }), u = this.add(s, role, at); this.evade(u); this.go(u, { x: at.x + (this.rnd() - 0.5) * 9, z: at.z + (3 + this.rnd() * 5) * k }); this.emit(s, { e: 'spawn', role });
    }
    if (this.n % 5 === 0) this.villages(); if (this.n % 10 === 0) this.hire(); for (const [u, j] of this.jobs) this.toil(u, j, dt);
  }
  private town(side: Side) { return this.units.filter((u) => u.alive && u.side === side && u.folk === TOWN); }
  private idle(side: Side) { return this.town(side).filter((u) => !this.jobs.has(u) && !u.target); }
  /** Everyone who eats at the castle. Villagers live on their own. */
  people(side: Side) { return this.alive(side).length + this.town(side).length + this.queue[side].length; }
  /** Free people take empty places, the closest one first; the rest gather around the fire. */
  private hire() {
    for (const s of [0, 1] as Side[]) {
      const free = this.idle(s); if (!free.length) continue; const busy = new Map<Unit, number>(); for (const j of this.jobs.values()) busy.set(j.at, (busy.get(j.at) ?? 0) + 1);
      for (const b of this.works(s)) if (isShop(b.role) && b.built >= 1) for (let n = busy.get(b) ?? 0; n < S.jobs[b.role].crew && free.length; n++) { free.sort((p, q) => dist(p, b) - dist(q, b)); const u = free.shift()!, j: Job = { at: b, stage: 'fetch', aim: b, t: 0, wood: -1 }; this.jobs.set(u, j); u.load = null; this.fetch(u, j); }
      for (const u of free) if (u.mode === 'idle') { const h = HOMES[s], k = s ? -1 : 1, a = u.id * 2.4, p = { x: h.x + Math.cos(a) * 3.6, z: h.z + 3 * k + Math.sin(a) * 3 }; if (dist(u, p) > 2) this.go(u, p); }
    }
  }
  /** Picks the next place to work at. */
  private fetch(u: Unit, j: Job) {
    j.stage = 'fetch'; j.t = 0; u.repath = 0; const b = j.at, a = this.rnd() * 6.283, r = Math.sqrt(this.rnd());
    if (b.role === 'hut') { const n = FORESTS.map((_, i) => i).filter((i) => this.felled[i] < CFG.trees).sort((p, q) => dist(FORESTS[p], b) - dist(FORESTS[q], b))[0]; j.wood = n ?? -1; j.aim = n === undefined ? this.by(u, b) : { x: FORESTS[n].x + Math.cos(a) * r * FORESTS[n].r * 0.85, z: FORESTS[n].z + Math.sin(a) * r * FORESTS[n].r * 0.85 }; }
    else j.aim = b.role === 'farm' ? { x: b.x + (this.rnd() - 0.5) * 8, z: b.z + (this.rnd() - 0.2) * 5.6 } : this.by(u, b);
    this.go(u, j.aim);
  }
  private toil(u: Unit, j: Job, dt: number) {
    if (!u.alive || !j.at.alive) { this.jobs.delete(u); if (u.alive) { u.load = null; u.mode = 'idle'; } return; }
    if (u.target) return; if (j.stage === 'home' && !u.load) { this.fetch(u, j); return; } if (u.path.length) return;
    if (dist(u, j.aim) > 2.4) { if ((u.repath -= dt) > 0) return; this.go(u, j.aim); u.repath = u.path.length ? 0.2 : 3; return; }
    const w = S.jobs[j.at.role as Shop]; if (j.stage === 'home') { this.carry(u); j.aim = u.path[u.path.length - 1] ?? j.aim; return; }
    if (j.stage === 'fetch' && j.at.role === 'hut' && (j.wood < 0 || this.felled[j.wood] >= CFG.trees)) { if ((j.t += dt) > 3) this.fetch(u, j); return; }
    u.mode = 'work'; u.still = 0; if ((j.t += dt * CFG.handicap[this.levels[u.side]].gain) < (j.stage === 'saw' ? S.saw : w.sec)) return; j.t = 0; u.mode = 'idle'; u.amount = w.load;
    if (j.stage === 'fetch' && j.at.role === 'hut') { this.felled[j.wood]++; this.show(u, { e: 'tree', x: round(u.x), z: round(u.z), forest: j.wood }); u.load = 'wood'; j.stage = 'saw'; j.aim = this.by(u, j.at); this.go(u, j.aim); return; }
    u.load = j.at.role === 'farm' ? 'food' : j.at.role === 'quarry' ? 'stone' : 'wood'; j.stage = 'home'; this.carry(u); j.aim = u.path[u.path.length - 1] ?? this.by(u, j.at);
  }
  private evade(u: Unit) { if (this.fence[cell(u)] & this.bit(u) & HARD) this.refence(); }
  private barracks(side: Side) { return this.works(side).find((u) => u.role === 'barracks' && u.built >= 1); }
  protected override buy(side: Side, role: Buyable) {
    if (role === 'peasant') return; if (!this.barracks(side)) return this.emit(side, { e: 'denied', why: 'barracks' });
    // A soldier is somebody who had no work.
    const b = this.barracks(side)!, u = this.idle(side).sort((p, q) => dist(p, b) - dist(q, b))[0]; if (!u) return this.emit(side, { e: 'denied', why: 'hands' }); if (!this.pay1(side, CFG.cost[role])) return;
    this.leave(u); this.queue[side].push({ role, left: CFG.spawnTime });
  }
  /** One worker for every house that stands, on his own, for whoever holds the village. */
  private villages() {
    this.posts.forEach((p, i) => {
      const k = Math.floor((i % (HOUSES.length / 2)) / PER) + (i >= HOUSES.length / 2 ? HAMLETS.length / 2 : 0), side = this.owners[k]; let u = p.unit;
      if (u && !u.alive) { p.unit = u = null; if (p.back !== Infinity) p.back = this.time + S.folkBack; }
      if (u && u.side !== side) { this.leave(u); p.unit = u = null; p.back = Math.min(p.back, this.time); }
      if (!u && side !== null && p.back <= this.time) { const h = HOUSES[i]; u = p.unit = this.add(side, 'peasant', { x: h.x + Math.sin(h.rot) * 5, z: h.z + Math.cos(h.rot) * 5 }); u.folk = i; }
      // Whoever lost the way tries again after a while.
      if (u && u.site === null && !u.target && this.n % 20 === 0) { u.site = this.work[k]; if (u.load) this.carry(u); else this.go(u, spot(SITES[u.site], u.id)); }
    });
  }
  /** Goes away without a fight: the village has a new master, or the house is gone. */
  private leave(u: Unit) { u.alive = false; u.lostAt = this.time; this.drop(u); }
  protected override armful(u: Unit) { return u.folk === TOWN ? u.amount : u.folk >= 0 ? S.haul : super.armful(u); }
  protected override store(u: Unit) { const g = GRANARIES[u.side]; return Math.abs(u.x - g.x) < 7 && Math.abs(u.z - g.z) < 6.6; }
  protected override carry(u: Unit) { const g = GRANARIES[u.side], k = ((u.id * 5) % 12) / 11 - 0.5; this.go(u, { x: g.x + k * 9, z: g.z + (u.side ? -5.6 : 5.6) }); }
  protected override gather(u: Unit, dt: number) {
    if (!u.path.length && u.load) { if ((u.repath -= dt) > 0) return; this.carry(u); u.repath = u.path.length ? 0 : 2; return; }
    super.gather(u, dt);
  }

  // ---------- the rest ----------
  protected override wonders() {
    if (this.n % 10) return; this.dens.forEach((d, i) => { if (d.back > this.time || this.units.some((u) => u.alive && u.den === i)) return; for (let k = 0; k < 3; k++) { const u = this.add(WILD, d.role, { x: d.at.x + Math.cos(k * 2.1 + 0.5) * 6.4, z: d.at.z + Math.sin(k * 2.1 + 0.5) * 6.4 }); u.den = i; u.post = { x: u.x, z: u.z }; } });
  }
  protected override homeSight() { return S.sight; }
  override zone() { return null; }
  /** There is no closing fog: a siege lasts until a king falls. */
  protected override closing() { /* nothing */ }
  protected override more(side: Side) {
    const folk: Folk[] = []; for (const u of this.units) if (u.alive && u.side === side && u.folk >= 0) folk.push({ id: u.id, x: round(u.x), z: round(u.z), mode: u.mode, hp: share(u), load: u.load });
    const list: [number, number][] = []; this.stands.forEach((u, i) => { if (u.hp < maxHp(u) && this.sees(side, u)) list.push([i, u.alive ? Math.max(0.01, share(u)) : 0]); }); const st = this.stock[side]; return { folk, standing: list, people: this.people(side), free: this.idle(side).length, stock: { food: Math.floor(st.food), wood: Math.floor(st.wood), stone: Math.floor(st.stone ?? 0) } };
  }
  /** Shows the owner how many work in each place. */
  override view(side: Side): Snapshot {
    const v = super.view(side), n = new Map<number, number>(); for (const j of this.jobs.values()) n.set(j.at.id, (n.get(j.at.id) ?? 0) + 1); for (const t of v.towers) if (t.id !== null && isShop(t.kind)) t.crew = [n.get(t.id) ?? 0, S.jobs[t.kind].crew]; return v;
  }
  /** For tests and bots. */
  static price(kind: Work): Partial<Stock> { return S.cost[kind]; }
  static person = isPerson; static free = nearestFree;
}
