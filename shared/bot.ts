import { FORESTS, HAMLETS, HOMES, LAMPS, SITES, dist, forestAt, isHome, mirror } from './map.ts';
import { CFG } from './config.ts';
import type { Buyable, Foe, MyUnit, Order, P, Role, Side, Snapshot } from './types.ts';

const COUNTER: Record<Role, Role> = { knight: 'witch', witch: 'thief', thief: 'knight', peasant: 'knight', king: 'knight' };
const beats = (a: Role, b: Role) => a !== 'peasant' && a !== 'king' && (b === 'peasant' || b === 'king' || COUNTER[b] === a);

/** Plays from the same filtered snapshot as a human. It never sees the simulation. */
export class Bot {
  private next = 0;
  private suspect = new Map<string, number>();
  private trail: P | null = null;
  private trailAt = -99;
  private decoyAt = 40;
  private busy = new Map<number, number>();
  private wantFlag = 0;
  private side: Side;
  private level: 'easy' | 'normal';
  private rnd: () => number;

  constructor(side: Side, level: 'easy' | 'normal', rnd: () => number = Math.random) { this.side = side; this.level = level; this.rnd = rnd; }

  think(s: Snapshot): Order[] {
    const out: Order[] = [], easy = this.level === 'easy';
    const foeSide = (1 - this.side) as Side;
    for (const e of s.events) {
      if (e.e === 'captured' && e.side === foeSide) { this.trail = HAMLETS[e.hamlet]; this.trailAt = s.time; }
    }
    const king = s.units.find((u) => u.role === 'king');
    if (!king) return out;

    // The king is being taken: drop everything and strike whoever holds him.
    if (king.mode === 'lock') {
      const thief = s.foes.filter((f) => f.mode === 'lock').sort((a, b) => dist(a, king) - dist(b, king))[0];
      if (thief && (!easy || this.rnd() < 0.05)) for (const u of s.units) if (u !== king && dist(u, king) < 16 && u.mode !== 'lock' && u.cooldown <= 0) out.push({ t: 'attack', ids: [u.id], target: thief.id });
      return out;
    }
    if (s.time < this.next) return out;
    this.next = s.time + (easy ? 2.4 : 0.9) + this.rnd() * 0.5;

    const free = s.units.filter((u) => u.mode !== 'lock' && (this.busy.get(u.id) ?? 0) < s.time);
    const fighters = free.filter((u) => u.role !== 'king' && u.role !== 'peasant');
    this.study(s);
    this.moveKing(s, king, out);
    this.buy(s, out);

    // Guards: one fighter shadows the king, the rest hunt.
    const kingHome = isHome(this.side, king) && s.time < CFG.zoneStart;
    const guards = kingHome && king.mode !== 'walk' ? [] : fighters.slice().sort((a, b) => dist(a, king) - dist(b, king)).slice(0, easy ? 1 : 2);
    const hunters = fighters.filter((u) => !guards.includes(u));
    for (const guard of guards) {
      const threat = s.foes.filter((f) => dist(f, king) < 11 && !isHome(foeSide, f)).sort((a, b) => dist(a, king) - dist(b, king))[0];
      if (threat && (threat.masked || beats(guard.role, threat.role!)) && guard.cooldown <= 0) out.push({ t: 'attack', ids: [guard.id], target: threat.id });
      else if (dist(guard, king) > 5) { const k = guards.indexOf(guard) ? -1 : 1; out.push({ t: 'move', ids: [guard.id], x: king.x + 2.6 * k, z: king.z + 1.6 * k }); }
    }
    this.hunt(s, hunters, out, easy);
    this.work(s, free, out, easy);
    if (!easy) this.deceive(s, free, king, out);
    return out;
  }

  /** Peasants earn gold; the first ones near home, later ones at the rich mine. */
  private work(s: Snapshot, free: MyUnit[], out: Order[], easy: boolean) {
    const hands = free.filter((u) => u.role === 'peasant'); if (s.zone && s.zone < 105) return;
    hands.forEach((u, i) => { if (u.site === null && u.mode === 'idle') { const near = this.side ? 2 : 0; out.push({ t: 'gather', ids: [u.id], site: !easy && i % 3 === 2 && s.time > 60 ? near + 1 : near }); } });
  }

  /** Suspicion grows from clues a human could notice too. */
  private study(s: Snapshot) {
    const now = new Set(s.foes.map((f) => f.id));
    for (const id of this.suspect.keys()) if (!now.has(id)) this.suspect.delete(id);
    for (const f of s.foes) {
      let v = this.suspect.get(f.id) ?? 0.25 + this.rnd() * 0.2;
      if (f.role) v = f.role === 'king' ? 9 : 0;
      else {
        if (this.trail && s.time - this.trailAt < 25 && dist(f, this.trail) < 6 + (s.time - this.trailAt) * 4) v += 0.12;
        if (f.mode === 'flag') v += 0.1;
        const pals = s.foes.filter((g) => g !== f && dist(f, g) < 5).length;
        if (pals >= 2) v += 0.05;
        if (f.mode === 'charge') v -= 0.5;
        if (f.load || f.mode === 'work') v -= 0.06;
        if (s.prints.some((p) => p.deep && !p.own && dist(p, f) < 3)) v -= 0.35;
      }
      this.suspect.set(f.id, Math.max(0, v));
    }
  }

  private moveKing(s: Snapshot, king: MyUnit, out: Order[]) {
    if ((this.busy.get(king.id) ?? 0) > s.time) return;
    const danger = s.foes.filter((f) => dist(f, king) < 15 && !(f.role === 'peasant' || f.role === 'king'));
    const guards = s.units.filter((u) => u !== king && u.role !== 'peasant' && dist(u, king) < 9).length;
    if (danger.length > guards || danger.some((f) => f.mode === 'charge')) {
      const home = s.zone && s.zone < 95 ? { x: 0, z: 0 } : HOMES[this.side];
      const f = danger[0], d = dist(f, king) || 1, away = { x: king.x + ((king.x - f.x) / d) * 14, z: king.z + ((king.z - f.z) / d) * 14 };
      const go = dist(home, f) > dist(home, king) ? home : away;
      out.push({ t: 'move', ids: [king.id], ...clampZone(go, s.zone) }); this.busy.set(king.id, s.time + 1.6); return;
    }
    const zone = s.zone;
    if (zone && Math.hypot(king.x, king.z) > zone - 14) { out.push({ t: 'move', ids: [king.id], ...clampZone(king, zone - 14) }); this.busy.set(king.id, s.time + 2); return; }
    if (king.mode === 'flag' || king.mode === 'walk') return;
    const list = this.side === 0 ? [0, 1, 2] : [2, 1, 0];
    const goal = list.find((h, i) => s.hamlets[h].owner !== this.side && (i === 0 ? s.time > 6 : i === 1 ? s.time > 110 : s.time > 330 && this.level === 'normal') && (!zone || dist(HAMLETS[h], { x: 0, z: 0 }) < zone - 5));
    if (goal !== undefined && s.time > this.wantFlag) {
      out.push({ t: 'flag', ids: [king.id], hamlet: goal }); this.wantFlag = s.time + 40 + this.rnd() * 40; this.busy.set(king.id, s.time + 3); return;
    }
    // Nothing to take: keep moving between quiet places so that standing still gives nothing away.
    const home = { x: HOMES[this.side].x + (this.rnd() - 0.5) * 16, z: HOMES[this.side].z + (this.rnd() - 0.5) * 16 };
    // Now and then the king pretends to be a farmhand.
    if (this.level === 'normal' && !zone && king.site === null && king.mode === 'idle' && this.rnd() < 0.06) { out.push({ t: 'gather', ids: [king.id], site: this.side ? 2 : 0 }); this.busy.set(king.id, s.time + 45); return; }
    if (!zone && !isHome(this.side, king) && this.rnd() < 0.5) { out.push({ t: 'move', ids: [king.id], ...home }); this.busy.set(king.id, s.time + 3); return; }
    if (this.rnd() < 0.05) {
      const f = FORESTS[Math.floor(this.rnd() * FORESTS.length)];
      const p = dist(f, HOMES[this.side]) < 60 ? { x: f.x + (this.rnd() - 0.5) * 8, z: f.z + (this.rnd() - 0.5) * 8 } : home;
      out.push({ t: 'move', ids: [king.id], ...clampZone(p, zone) }); this.busy.set(king.id, s.time + 4);
    }
  }

  private hunt(s: Snapshot, hunters: MyUnit[], out: Order[], easy: boolean) {
    const late = s.time > 480 ? 0.35 : 0;
    const need = (easy ? 0.95 : 0.62) - late;
    const targets = s.foes.filter((f) => !(s.time < CFG.zoneStart && isHome((1 - this.side) as Side, f))).map((f) => ({ f, v: this.suspect.get(f.id) ?? 0 })).sort((a, b) => b.v - a.v);
    const used = new Set<number>();
    for (const { f, v } of targets) {
      const near = hunters.filter((u) => !used.has(u.id) && u.cooldown <= 0 && dist(u, f) < 26).sort((a, b) => dist(a, f) - dist(b, f));
      if (!near.length) continue;
      if (f.role === 'king') { for (const u of near) { out.push({ t: 'attack', ids: [u.id], target: f.id }); used.add(u.id); } continue; }
      if (f.role) {
        const u = near.find((q) => beats(q.role, f.role!));
        if (u) { out.push({ t: 'attack', ids: [u.id], target: f.id }); used.add(u.id); }
        const prey = near.find((q) => !used.has(q.id) && f.role && beats(f.role, q.role) && dist(q, f) < 9);
        if (prey && !u) { out.push({ t: 'move', ids: [prey.id], ...clampZone({ x: prey.x * 2 - f.x, z: prey.z * 2 - f.z }, s.zone) }); used.add(prey.id); }
      } else if (v > need) { out.push({ t: 'attack', ids: [near[0].id], target: f.id }); used.add(near[0].id); this.busy.set(near[0].id, s.time + 2.5); }
    }
    for (const u of hunters) {
      if (used.has(u.id) || u.mode === 'walk' || u.mode === 'charge') continue;
      if (this.rnd() > (easy ? 0.25 : 0.5)) continue;
      const prints = s.prints.filter((p) => !p.own && !p.deep && p.age < 25);
      const own = this.side === 0 ? HAMLETS[0] : HAMLETS[2];
      const theirs = this.side ? [SITES[0], SITES[1]] : [SITES[2], SITES[3]], spots: P[] = [HAMLETS[1], mirror(own), theirs[1], theirs[0], own, HAMLETS[1], ...FORESTS.slice(0, 5).map((f) => (this.side ? mirror(f) : f))];
      let p: P = spots[Math.floor(this.rnd() * (s.time < 60 ? 1 : s.time < 240 ? 5 : spots.length))];
      if (this.trail && s.time - this.trailAt < 30) p = this.trail;
      else if (prints.length && !easy) { const q = prints[prints.length - 1]; p = { x: q.x + Math.sin(q.a) * 14, z: q.z + Math.cos(q.a) * 14 }; }
      out.push({ t: 'move', ids: [u.id], ...clampZone({ x: p.x + (this.rnd() - 0.5) * 12, z: p.z + (this.rnd() - 0.5) * 12 }, s.zone) });
      this.busy.set(u.id, s.time + 1.5);
    }
  }

  private deceive(s: Snapshot, free: MyUnit[], king: MyUnit, out: Order[]) {
    const peasants = free.filter((u) => u.role === 'peasant');
    // A scout touches the most suspicious figure.
    const top = s.foes.filter((f) => f.masked && (this.suspect.get(f.id) ?? 0) > 0.55)[0];
    const scout = top && peasants.find((p) => dist(p, top) < 14);
    if (scout) { out.push({ t: 'attack', ids: [scout.id], target: top.id }); this.busy.set(scout.id, s.time + 3); return; }
    for (const p of peasants) if (s.zone && Math.hypot(p.x, p.z) > s.zone - 8) out.push({ t: 'move', ids: [p.id], ...clampZone(p, s.zone - 12) });
    if (s.time < this.decoyAt) return;
    this.decoyAt = s.time + 22 + this.rnd() * 25;
    const actor = (this.rnd() < 0.5 ? peasants[0] : undefined) ?? free.find((u) => u !== king && u.mode === 'idle');
    if (!actor) return;
    const roll = this.rnd();
    const flags = [0, 1, 2].filter((h) => s.hamlets[h].owner !== this.side && (!s.zone || dist(HAMLETS[h], { x: 0, z: 0 }) < s.zone - 5));
    if (roll < 0.45 && flags.length) { out.push({ t: 'flag', ids: [actor.id], hamlet: flags[Math.floor(this.rnd() * flags.length)] }); this.busy.set(actor.id, s.time + 25); }
    else if (roll < 0.62 && s.gold >= CFG.tricks.boots + 10) out.push({ t: 'trick', id: actor.id, trick: 'boots' }, { t: 'move', ids: [actor.id], ...clampZone(HAMLETS[1], s.zone) });
    else if (roll < 0.78 && s.gold >= CFG.tricks.stone + 6) {
      const f = FORESTS.find((q) => dist(q, actor) < CFG.stoneRange && forestAt(q) >= 0);
      if (f) out.push({ t: 'trick', id: actor.id, trick: 'stone', x: f.x, z: f.z });
    } else if (roll < 0.88 && s.gold >= CFG.tricks.lamp + 6 && LAMPS.some((l) => dist(l, actor) < CFG.lampRadius)) out.push({ t: 'trick', id: actor.id, trick: 'lamp' });
    else {
      const k = free.find((u) => u.role === 'knight');
      if (k && s.gold >= CFG.tricks.felt + 20) out.push({ t: 'trick', id: k.id, trick: 'felt' });
      else out.push({ t: 'move', ids: [actor.id], ...clampZone({ x: HAMLETS[1].x + (this.rnd() - 0.5) * 40, z: HAMLETS[1].z + (this.rnd() - 0.5) * 40 }, s.zone) });
    }
  }

  private buy(s: Snapshot, out: Order[]) {
    if (s.units.length + s.queue.length >= CFG.maxUnits || s.gold < 30) return;
    if (s.units.filter((u) => u.role === 'peasant').length + s.queue.filter((q) => q.role === 'peasant').length < 3 && s.time < 420) { out.push({ t: 'buy', role: 'peasant' }); return; }
    const count = (r: Role) => s.units.filter((u) => u.role === r).length + s.queue.filter((q) => q.role === r).length;
    const seen = s.foes.map((f) => f.role).find((r): r is Role => !!r && r !== 'king' && r !== 'peasant');
    const wish: Buyable[] = ['knight', 'thief', 'witch', 'peasant'];
    const role = seen ? (COUNTER[seen] as Buyable) : wish.sort((a, b) => count(a) - count(b))[0];
    out.push({ t: 'buy', role });
  }
}

function clampZone(p: P, zone: number | null): P {
  if (!zone) return { x: p.x, z: p.z };
  const d = Math.hypot(p.x, p.z), m = Math.max(6, zone - 8);
  return d > m ? { x: (p.x / d) * m, z: (p.z / d) * m } : { x: p.x, z: p.z };
}
export type { Foe };
