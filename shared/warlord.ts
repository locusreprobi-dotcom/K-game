import { CFG } from './config.ts';
import { CASTLES, HAMLETS, HOMES, dist, useMap } from './map.ts';
import { course, fits, isWall, snap, type Thing } from './siege.ts';
import type { Build, Buyable, MyUnit, Order, P, Role, Side, Snapshot } from './types.ts';

type Plan = { kind: Build; x: number; z: number } | { kind: 'wall'; a: [number, number]; b: [number, number] } | { kind: 'stone' };
/**
 * Three castles, in metres from the keep, as the blue side builds them. The rival comes from +x and +z.
 * Gates come before the walls around them, so that nobody is ever locked out.
 */
const at = (kind: Build, x: number, z: number): Plan => ({ kind, x, z }), wall = (ax: number, az: number, bx: number, bz: number): Plan => ({ kind: 'wall', a: [ax, az], b: [bx, bz] });
export const LAYOUTS: Plan[][] = [
  // A square with towers on the corners that face the rival.
  [at('barracks', 18, 16), at('cottage', -12, 20), at('gate', 10, 28), wall(-24, 28, 36, 28), at('gate', 36, 6), wall(36, 28, 36, -24), at('tower', 36, 28), at('cottage', -12, 8), at('tower', 36, 0), at('cottage', 4, 20), at('gate', -24, 6), wall(-24, 28, -24, -24), at('gate', 10, -24), wall(-24, -24, 36, -24), at('cottage', 28, -16), at('tower', 4, 28), { kind: 'stone' }, at('tower', 36, -24), at('cottage', -12, -12), at('tower', -24, 28), at('tower', 20, 28)],
  // A long front with many towers; the back stays open.
  [at('cottage', -12, 20), at('barracks', 18, 16), at('gate', 14, 32), wall(-28, 32, 40, 32), at('tower', 40, 32), at('gate', 40, 2), wall(40, 32, 40, -20), at('cottage', -12, 8), at('tower', 8, 32), at('tower', 20, 32), at('cottage', 28, 4), at('tower', 40, 8), { kind: 'stone' }, at('cottage', 28, -16), at('tower', 40, -4), at('tower', -16, 32), at('cottage', 4, 20), at('tower', 40, -20)],
  // Soldiers first: a small yard, walls later.
  [at('barracks', 18, 16), at('barracks', -14, 20), at('cottage', -12, 8), at('cottage', 28, 4), at('cottage', -12, -12), at('tower', 36, 28), at('gate', 10, 28), wall(-24, 28, 36, 28), at('gate', 36, -2), wall(36, 28, 36, -20), at('tower', 4, 28), at('cottage', 28, -16), at('tower', 36, 8), { kind: 'stone' }, at('cottage', 4, 20), at('tower', -24, 28)],
];
/** What feeds each castle, and after how many steps of the plan above it comes. */
const FEED: [number, Plan][] = [[0, at('hut', 0, -40)], [0, at('hut', 12, -40)], [0, at('farm', -34, -10)], [1, at('cottage', -36, 28)], [1, at('hut', -12, -40)], [2, at('farm', -34, 6)], [2, at('quarry', -52, 12)], [4, at('hut', 24, -40)], [5, at('farm', -50, -10)], [7, at('farm', -34, -26)], [9, at('hut', -12, -52)], [11, at('farm', -50, -26)]];
const feed = (plan: Plan[]) => { const out: Plan[] = [], todo = FEED.slice(); plan.forEach((p, i) => { while (todo.length && todo[0][0] <= i) out.push(todo.shift()![1]); out.push(p); }); return [...out, ...todo.map((q) => q[1])]; };
const FIGHT: Role[] = ['knight', 'witch', 'thief'];

/** The bot of the stronghold mode. It plays from the same snapshot as a human and never sees the simulation. */
export class Warlord {
  private next = 0; private plan: Plan[]; private tries = new Map<number, number>(); private busy = new Map<number, number>();
  private war: { since: number; force: number } | null = null; private rest = 0; private goal: { hamlet: number; until: number } | null = null;
  private side: Side; private level: 'easy' | 'normal'; private rnd: () => number;
  constructor(side: Side, level: 'easy' | 'normal', rnd: () => number = Math.random) { this.side = side; this.level = level; this.rnd = rnd; this.plan = feed(LAYOUTS[Math.floor(rnd() * LAYOUTS.length) % LAYOUTS.length]); }
  private to = (x: number, z: number): P => { const c = CASTLES[this.side], k = this.side ? -1 : 1; return { x: c.x + x * k, z: c.z + z * k }; };

  think(s: Snapshot): Order[] {
    if (s.time < this.next) return []; useMap('realm'); const easy = this.level === 'easy', out: Order[] = []; this.next = s.time + (easy ? 3 : 1.2) + this.rnd() * 0.5;
    const king = s.units.find((u) => u.role === 'king'); if (!king) return out;
    const home = HOMES[this.side], men = s.units.filter((u) => FIGHT.includes(u.role)), rams = s.units.filter((u) => u.role === 'ram'), foes = s.foes.filter((f) => f.role !== 'wolf' && f.role !== 'troll'), own = s.towers.filter((t) => t.side === this.side);
    this.build(s, own, out); this.buy(s, men.length, rams.length, own, out);
    if (dist(king, home) > 9 && king.mode !== 'fight' && this.free(king, s, 6)) out.push({ t: 'move', ids: [king.id], ...home });

    const close = foes.filter((f) => f.role !== 'peasant' && dist(f, home) < 62), army = men.filter((u) => u.mode !== 'fight');
    if (close.length && (!this.war || close.length > 3)) { const t = close.sort((a, b) => dist(a, home) - dist(b, home))[0]; this.send(s, army.filter((u) => dist(u, home) < 150), out, { t: 'attack', ids: [], target: t.id }, 3); return out; }

    // March when strong enough, go home when beaten.
    const want = Math.min(easy ? 20 : 42, (easy ? 9 : 8) + s.time / (easy ? 90 : 52)), ready = men.filter((u) => u.hp > 0.6);
    if (this.war && men.length < this.war.force * 0.3) { this.war = null; this.rest = s.time + (easy ? 120 : 60); this.send(s, [...men, ...rams], out, { t: 'move', ids: [], ...this.to(10, 38) }, 0); return out; }
    if (!this.war && s.time > (easy ? 640 : 420) && s.time > this.rest && ready.length >= want && (rams.length > 0 || s.time > 2400)) this.war = { since: s.time, force: ready.length };
    if (this.war) { this.attack(s, men, army, rams, out); return out; }
    if (rams.length) this.send(s, rams.filter((u) => dist(u, this.to(18, 26)) > 14), out, { t: 'move', ids: [], ...this.to(18, 24) }, 8);

    // Otherwise the whole troop takes villages one by one, starting with the closest.
    if (men.length >= 3) {
      if (!this.goal || s.time > this.goal.until || s.hamlets[this.goal.hamlet].owner === this.side) { const n = HAMLETS.map((h, i) => ({ i, d: dist(h, home) })).filter((q) => s.hamlets[q.i].owner !== this.side && q.d < 270).sort((a, b) => a.d - b.d)[0]; this.goal = n ? { hamlet: n.i, until: s.time + 90 } : null; }
      if (this.goal) { const h = HAMLETS[this.goal.hamlet]; this.send(s, army.filter((u) => dist(u, h) > 6), out, { t: 'move', ids: [], ...h }, 7); return out; }
    }
    this.send(s, army.filter((u) => dist(u, this.to(24, 36)) > 18), out, { t: 'move', ids: [], ...this.to(22, 36) }, 10); return out;
  }
  private free(u: MyUnit, s: Snapshot, hold: number) { if ((this.busy.get(u.id) ?? 0) > s.time) return false; this.busy.set(u.id, s.time + hold); return true; }
  private send(s: Snapshot, us: MyUnit[], out: Order[], o: Extract<Order, { t: 'move' | 'attack' }>, hold: number) { const ids = us.filter((u) => hold === 0 || this.free(u, s, hold)).map((u) => u.id).slice(0, 80); if (ids.length) out.push({ ...o, ids }); }

  private attack(s: Snapshot, men: MyUnit[], army: MyUnit[], rams: MyUnit[], out: Order[]) {
    const there = HOMES[1 - this.side], foe = s.foes.find((f) => f.role === 'king'), walls = s.towers.filter((t) => t.side !== this.side && t.kind !== 'trap'), mid = { x: men.reduce((a, u) => a + u.x, 0) / men.length, z: men.reduce((a, u) => a + u.z, 0) / men.length };
    if (foe && men.some((u) => dist(u, foe) < 34)) this.send(s, army, out, { t: 'attack', ids: [], target: foe.id }, 3);
    else {
      // Rams are slow, so the troop waits for them before the last stretch.
      const wait = rams.length > 0 && dist(mid, there) < 125 && rams.every((r) => dist(r, mid) > 24) && s.time - this.war!.since < 170; if (!wait) this.send(s, army, out, { t: 'move', ids: [], ...there }, 7); else this.send(s, army.filter((u) => dist(u, rams[0]) > 20), out, { t: 'move', ids: [], x: rams[0].x, z: rams[0].z }, 5);
    }
    for (const r of rams) {
      const t = walls.filter((w) => dist(w, r) < 46).sort((a, b) => dist(a, r) + (isWall(a.kind) ? 0 : 14) + dist(a, there) * 0.6 - dist(b, r) - (isWall(b.kind) ? 0 : 14) - dist(b, there) * 0.6)[0];
      if (r.mode !== 'fight') this.send(s, [r], out, t ? { t: 'attack', ids: [], target: t.key } : { t: 'move', ids: [], ...there }, t ? 4 : 9);
    }
  }

  private build(s: Snapshot, own: Snapshot['towers'], out: Order[]) {
    if (own.some((t) => t.built < 1 && !isWall(t.kind))) return; const things: Thing[] = own.map((t) => ({ x: t.x, z: t.z, kind: t.kind, rot: t.rot })), cost = CFG.siege.cost;
    for (let i = 0; i < this.plan.length; i++) {
      const p = this.plan[i]; if ((this.tries.get(i) ?? 0) > 3 || (p.kind === 'farm' && s.stock.food > 260)) continue; let need: number, order: Order | null = null;
      if (p.kind === 'stone') { const soft = own.find((t) => isWall(t.kind) && t.level === 0 && t.up === null); if (!soft || soft.id === null) continue; need = 0; if ((s.stock.stone ?? 0) < 60) continue; order = { t: 'upgrade', id: soft.id }; }
      else if (p.kind === 'wall') { const a = this.to(...p.a), b = this.to(...p.b), miss = course(a, b).filter((t) => !things.some((q) => isWall(q.kind) && dist(q, t) < 0.5) && fits(t)); if (!miss.length) continue; need = Math.min(60, miss.length * cost.wall.wood); order = { t: 'wall', ids: [], ax: a.x, az: a.z, bx: b.x, bz: b.z }; }
      else { const q = snap(p.kind, this.to(p.x, p.z), things); if (things.some((t) => t.kind === p.kind && dist(t, q) < 3)) continue; need = cost[p.kind].wood; order = { t: 'build', ids: [], x: q.x, z: q.z, what: p.kind }; }
      if (s.stock.wood < need) return; this.tries.set(i, (this.tries.get(i) ?? 0) + (p.kind === 'wall' ? 0.25 : 1)); this.busy.set(-1, s.time); out.push(order); return;
    }
    // Soldiers need beds: another cottage whenever the castle is full.
    if (s.people >= s.limit - 1 && s.limit < CFG.siege.roomMax && s.stock.wood >= 15) { const n = own.filter((t) => t.kind === 'cottage').length, p = this.to(-44 - (n % 2) * 8, -48 - Math.floor((n % 6) / 2) * 8); out.push({ t: 'build', ids: [], x: p.x, z: p.z, what: 'cottage' }); return; }
    const up = own.find((t) => t.kind === 'tower' && t.level < 2 && t.up === null), c = up && CFG.siege.towerUp[up.level]; if (up && c && up.id !== null && s.time > 300 && s.stock.wood > c.wood + 20 && (s.stock.stone ?? 0) >= c.stone) out.push({ t: 'upgrade', id: up.id });
  }
  private buy(s: Snapshot, men: number, rams: number, own: Snapshot['towers'], out: Order[]) {
    const easy = this.level === 'easy', buy = (role: Buyable) => { const c = CFG.cost[role]; if (s.stock.food < c.food + 12 || s.stock.wood < c.wood) return; out.push({ t: 'buy', role }); };
    // Workplaces are filled first; whoever is left becomes a soldier.
    if (!s.free || s.queue.length > (easy ? 0 : 1) || !own.some((t) => t.kind === 'barracks' && t.built >= 1)) return; if (s.stock.wood < 45 && men > 9) return;
    if (rams < (easy ? 2 : Math.min(5, 1 + Math.floor(s.time / 420))) && men >= 9 && s.time > (easy ? 480 : 240)) { buy('ram'); return; }
    const n = (r: Role) => s.units.filter((u) => u.role === r).length + s.queue.filter((q) => q.role === r).length, k = n('knight'), w = n('witch'), t = n('thief'); buy(w * 2 < k ? 'witch' : t * 3 < k ? 'thief' : 'knight');
  }
}
