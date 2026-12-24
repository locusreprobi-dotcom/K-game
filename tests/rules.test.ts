import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CFG } from '../shared/config.ts';
import { FIELDS, FORESTS, GATES, HAMLETS, HOMES, SITES, dist, solid } from '../shared/map.ts';
import { findPath } from '../shared/path.ts';
import { Sim, type Unit } from '../shared/sim.ts';
import type { Role } from '../shared/types.ts';

const OPEN = { x: 0, z: -44 };
/** A world with two kings at home and nothing else. */
function world() { return new Sim(5, ['king']); }
function run(s: Sim, sec: number) { for (let i = 0; i < sec * CFG.tick && !s.over; i++) s.step(); }
const name = (s: Sim, u: Unit) => s.view(u.side ? 0 : 1).foes.find((f) => dist(f, u) < 0.1)!.id;
const put = (u: Unit, x: number, z: number) => { u.x = x; u.z = z; return u; };

test('a duel goes to the stronger fighter, whoever strikes first', () => {
  for (const flip of [0, 1] as const) {
    const s = world(), k = s.add(flip, 'knight', OPEN), t = s.add(flip ? 0 : 1, 'thief', { x: 4, z: -44 }); run(s, 0.2);
    s.order(t.side, { t: 'attack', ids: [t.id], target: name(s, k) }); run(s, 12); assert.equal(k.alive, true); assert.equal(t.alive, false); assert.ok(k.hp < CFG.hp.knight);
  }
});

test('equal fighters fall together, so side order never matters', () => {
  const s = world(), a = s.add(0, 'knight', OPEN), b = s.add(1, 'knight', { x: 1.8, z: -44 }); run(s, 14); assert.equal(a.alive, b.alive); assert.equal(a.alive, false);
});

test('idle fighters attack rivals nearby, peasants and kings do not start fights', () => {
  const s = world(), k = s.add(0, 'knight', OPEN), p = s.add(1, 'peasant', { x: 7, z: -44 }); run(s, 1); assert.equal(k.target, p); assert.equal(p.target, null);
  const q = world(), a = put(q.king(0), 0, -44), b = q.add(1, 'peasant', { x: 5, z: -44 }); run(q, 3); assert.equal(a.target, null); assert.equal(b.target, null); assert.equal(a.masked, true);
});

test('beating the king ends the match', () => {
  const s = world(), k = put(s.king(1), 0, -44), a = s.add(0, 'knight', { x: 3, z: -44 }), b = s.add(0, 'knight', { x: -3, z: -44 }); run(s, 0.2);
  s.order(0, { t: 'attack', ids: [a.id, b.id], target: name(s, k) }); run(s, 3); assert.equal(s.over, null); run(s, 10); assert.equal(s.over!.winner, 0); assert.equal(s.over!.reason, 'king');
});

test('an escort saves the king: two raiders fail against four guards', () => {
  const s = world(), k = put(s.king(1), 0, -44); for (const r of ['knight', 'knight', 'witch', 'thief'] as Role[]) { const g = s.add(1, r, { x: 3, z: -42 }); s.order(1, { t: 'guard', ids: [g.id] }); }
  const a = s.add(0, 'knight', { x: -14, z: -44 }), b = s.add(0, 'knight', { x: -14, z: -42 }); run(s, 0.3);
  s.order(0, { t: 'attack', ids: [a.id, b.id], target: name(s, k) }); run(s, 25); assert.equal(s.over, null); assert.equal(a.alive || b.alive, false); assert.ok(k.hp > CFG.hp.king * 0.5, `king has ${k.hp}`);
});

test('guards follow the king wherever he goes', () => {
  const s = world(), k = s.king(0), g = s.add(0, 'knight', HOMES[0]); s.order(0, { t: 'guard', ids: [g.id] }); s.order(0, { t: 'move', ids: [k.id], ...HAMLETS[0] }); run(s, 14); assert.ok(dist(k, HAMLETS[0]) < 2); assert.ok(dist(g, k) < 7);
});

test('a spy looks under hoods without being told by anyone', () => {
  const s = world(); s.add(1, 'witch', { x: 0, z: -44 }).still = 0; const spy = s.add(0, 'thief', { x: 16, z: -44 }); run(s, 0.2); assert.equal(s.view(0).foes[0].role, undefined);
  put(spy, 8, -44); s.step(); assert.equal(s.view(0).foes[0].role, 'witch');
});

test('peasants bring wheat and timber, carrying twice as much as others', () => {
  const trip = (r: Role, site: number) => { const s = world(), u = s.add(0, r, HOMES[0]), kind = site < FIELDS.length ? 'food' : 'wood'; s.order(0, { t: 'gather', ids: [u.id], site }); let load = 0; for (let i = 0; i < 900; i++) { s.step(); load = Math.max(load, u.amount); if (load && !u.load) return { load, kind, s, u }; } throw new Error('no delivery'); };
  assert.equal(trip('peasant', 0).load, CFG.load * CFG.peasantLoad); assert.equal(trip('king', 0).load, CFG.load);
  const w = trip('peasant', 5); assert.ok(w.s.stock[0].wood > CFG.startStock.wood + 3); assert.equal(w.s.felled[1], 1); assert.equal(w.u.site, 5, 'and goes back to work');
});

test('a village belongs to whoever stands in it unopposed', () => {
  const s = world(), u = s.add(0, 'peasant', HAMLETS[1]); run(s, 5); assert.equal(s.owners[1], null); run(s, 4); assert.equal(s.owners[1], 0);
  const q = world(); q.add(0, 'peasant', HAMLETS[1]); q.add(1, 'peasant', { x: 4, z: 1 }); run(q, 12); assert.equal(q.owners[1], null); assert.ok(u.alive);
});

test('every road leads into the villages, and the wall has no other holes', () => {
  assert.equal(GATES.length, 8); for (const g of GATES) assert.equal(solid(g), false);
  for (const h of HAMLETS) assert.ok(findPath(HOMES[0], h).length > 0); for (const q of SITES) assert.equal(solid(q), false);
});

test('the castle shoots at raiders', () => { const s = world(), a = s.add(0, 'knight', HOMES[1]); run(s, 3); assert.ok(a.hp < CFG.hp.knight - CFG.towerDmg); });

test('kings leave golden tracks, a false crown leaves the same', () => {
  const gold = (role: Role, crown: boolean) => { const s = world(), u = role === 'king' ? put(s.king(0), -6, -44) : s.add(0, role, { x: -6, z: -44 }); s.stock[0].wood = 50; if (crown) s.order(0, { t: 'crown', id: u.id }); s.order(0, { t: 'move', ids: [u.id], x: 14, z: -43 }); run(s, 3); return s.traces.filter((t) => t.side === 0).every((t) => t.king); };
  assert.equal(gold('king', false), true); assert.equal(gold('peasant', false), false); assert.equal(gold('peasant', true), true);
});

test('standing still in a forest hides a unit until someone comes close', () => {
  const s = world(), f = FORESTS[2], u = s.add(1, 'peasant', f), a = s.add(0, 'knight', { x: f.x, z: f.z + 14 });
  run(s, 4); assert.equal(s.view(0).foes.length, 0);
  s.order(0, { t: 'move', ids: [a.id], x: f.x, z: f.z + 3.5 }); run(s, 2.4); assert.equal(s.view(0).foes.length, 1); assert.ok(u);
});

test('prices and limits are enforced', () => {
  const s = world(); s.stock[0] = { food: 100, wood: 0 }; s.order(0, { t: 'buy', role: 'knight' }); assert.equal(s.queue[0].length, 0);
  s.stock[0] = { food: 1000, wood: 1000 }; for (let i = 0; i < 30; i++) s.order(0, { t: 'buy', role: 'peasant' }); assert.equal(s.queue[0].length, CFG.maxUnits - 1);
  s.order(0, { t: 'buy', role: 'king' as never }); run(s, 7); assert.equal(s.units.filter((u) => u.side === 0 && u.role === 'king').length, 1);
});

test('players cannot command rival units', () => { const s = world(), foe = s.king(1); s.order(0, { t: 'move', ids: [foe.id], x: 0, z: 0 }); assert.equal(foe.path.length, 0); });
test('every match ends, even if nobody moves', () => { const s = new Sim(3); run(s, CFG.hardEnd + 5); assert.ok(s.over); assert.ok(s.over!.time <= CFG.hardEnd + 1); });
