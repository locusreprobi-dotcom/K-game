import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CFG } from '../shared/config.ts';
import { FORESTS, HAMLETS, HOMES, LAMPS, SITES, dist } from '../shared/map.ts';
import { Sim, type Unit } from '../shared/sim.ts';
import type { Role } from '../shared/types.ts';

const FIELD = { x: 0, z: -44 };
/** A world with two safe kings and nothing else. */
function world() { return new Sim(5, ['king']); }
function run(s: Sim, sec: number) { for (let i = 0; i < sec * CFG.tick && !s.over; i++) s.step(); }
function duel(a: Role, b: Role) {
  const s = world(), A = s.add(0, a, FIELD), B = s.add(1, b, { x: 5, z: -44 });
  run(s, 0.2);
  s.order(0, { t: 'attack', ids: [A.id], target: name(s, B) }); run(s, 4);
  return [A.alive, B.alive, s] as const;
}
const name = (s: Sim, u: Unit) => s.view(u.side ? 0 : 1).foes.find((f) => dist(f, u) < 0.1)!.id;

test('combat table is deterministic and independent of who attacks', () => {
  const win: [Role, Role][] = [['knight', 'thief'], ['thief', 'witch'], ['witch', 'knight'], ['knight', 'peasant'], ['witch', 'peasant'], ['thief', 'peasant']];
  for (const [a, b] of win) { assert.deepEqual(duel(a, b).slice(0, 2), [true, false], `${a}>${b}`); assert.deepEqual(duel(b, a).slice(0, 2), [false, true], `${b}<${a}`); }
  for (const r of ['knight', 'thief', 'witch', 'peasant'] as Role[]) assert.deepEqual(duel(r, r).slice(0, 2), [false, false], r);
});

test('taking the king ends the match, and a peasant only unmasks him', () => {
  const s = world(), k = s.king(1), a = s.add(0, 'witch', { x: 3, z: -44 });
  k.x = 0; k.z = -44; run(s, 0.2);
  s.order(0, { t: 'attack', ids: [a.id], target: name(s, k) }); run(s, 2.5); assert.equal(s.over, null, 'taking a king takes time');
  run(s, 2); assert.equal(s.over!.winner, 0); assert.equal(s.over!.reason, 'king');

  const q = world(), k2 = q.king(1), p = q.add(0, 'peasant', { x: 3, z: -44 });
  k2.x = 0; k2.z = -44; run(q, 0.2);
  q.order(0, { t: 'attack', ids: [p.id], target: name(q, k2) }); run(q, 3);
  assert.equal(q.over, null); assert.equal(p.alive, false); assert.equal(k2.masked, false);
});

test('taking the king ends the match sooner for a knight', () => {
  const held = (r: Role) => { const s = world(), k = s.king(1), a = s.add(0, r, { x: 3, z: -44 }); k.x = 0; k.z = -44; run(s, 0.2); s.order(0, { t: 'attack', ids: [a.id], target: name(s, k) }); run(s, 9); return s.over!.time; };
  assert.ok(held('knight') < held('thief') - 0.8);
});

test('everyone can gather, peasants carry twice as much, and it looks the same', () => {
  const trip = (r: Role) => { const s = world(), u = s.add(0, r, SITES[0]), g0 = s.gold[0]; s.order(0, { t: 'gather', ids: [u.id], site: 0 }); let load = 0, first = 0; for (let i = 0; i < 400 && !first; i++) { s.step(); load = Math.max(load, u.load); if (load && !u.load) first = s.time; } return { load, first, gain: s.gold[0] - g0 }; };
  const p = trip('peasant'), k = trip('king'); assert.equal(p.load, CFG.load * 2); assert.equal(k.load, CFG.load); assert.ok(p.first > 0 && k.first > 0); assert.ok(p.gain > k.gain);
});

test('a thief takes the gold of whoever it beats', () => {
  const s = world(), t = s.add(0, 'thief', FIELD), v = s.add(1, 'peasant', { x: 4, z: -44 }); v.load = 6; run(s, 0.2); const g = s.gold[0];
  s.order(0, { t: 'attack', ids: [t.id], target: name(s, v) }); run(s, 3); assert.ok(s.gold[0] >= g + 6 + CFG.thiefLoot);
});

test('a guard can save the king', () => {
  const s = world(), k = s.king(1), a = s.add(0, 'knight', { x: 3, z: -44 }), g = s.add(1, 'witch', { x: -4, z: -44 });
  k.x = 0; k.z = -44; run(s, 0.2);
  s.order(0, { t: 'attack', ids: [a.id], target: name(s, k) }); run(s, 0.8);
  s.order(1, { t: 'attack', ids: [g.id], target: name(s, a) }); run(s, 4);
  assert.equal(s.over, null); assert.equal(a.alive, false); assert.equal(k.alive && g.alive, true);
});

test('home protects its own until the fog closes in', () => {
  const s = world(), k = s.king(1), a = s.add(0, 'knight', { x: HOMES[1].x + 4, z: HOMES[1].z });
  run(s, 0.2); s.order(0, { t: 'attack', ids: [a.id], target: name(s, k) }); run(s, 6);
  assert.equal(s.over, null); assert.equal(a.masked, false, 'intruders lose their hood');
});

test('only a king captures, everyone can pretend', () => {
  for (const role of ['king', 'peasant'] as Role[]) {
    const s = world(), u = role === 'king' ? s.king(0) : s.add(0, role, HAMLETS[0]);
    u.x = HAMLETS[0].x; u.z = HAMLETS[0].z;
    s.order(0, { t: 'flag', ids: [u.id], hamlet: 0 }); run(s, 5);
    assert.ok(s.captures[0]!.k > 0.3);
    run(s, 6); assert.equal(s.owners[0], role === 'king' ? 0 : null);
  }
});

test('rivals nearby pause a capture', () => {
  const s = world(), u = s.king(0); u.x = HAMLETS[1].x; u.z = HAMLETS[1].z;
  s.add(1, 'peasant', { x: 0, z: 4.5 });
  s.order(0, { t: 'flag', ids: [u.id], hamlet: 1 }); run(s, 14); assert.equal(s.owners[1], null);
});

test('clues and their forgeries', () => {
  const tracks = (role: Role, prep?: (s: Sim, u: Unit) => void) => { const s = world(), u = s.add(0, role, FIELD); s.gold[0] = 100; prep?.(s, u); s.order(0, { t: 'move', ids: [u.id], x: 14, z: -43 }); run(s, 3); return s.traces.filter((t) => t.side === 0).some((t) => t.deep); };
  assert.equal(tracks('knight'), true); assert.equal(tracks('peasant'), false); assert.equal(tracks('king'), false);
  assert.equal(tracks('peasant', (s, u) => s.order(0, { t: 'trick', id: u.id, trick: 'boots' })), true);
  assert.equal(tracks('knight', (s, u) => s.order(0, { t: 'trick', id: u.id, trick: 'felt' })), false);
  const s = world(), w = s.add(0, 'witch', LAMPS[0]); run(s, 0.2); assert.ok(s.lampOut[0] > s.time); assert.ok(w.alive);
});

test('standing still in a forest hides a unit until someone comes close', () => {
  const s = world(), f = FORESTS[2], u = s.add(1, 'thief', f), a = s.add(0, 'knight', { x: f.x, z: f.z + 9.500 });
  run(s, 4); assert.equal(s.view(0).foes.length, 0);
  s.order(0, { t: 'move', ids: [a.id], x: f.x, z: f.z + 3.5 }); run(s, 3); assert.equal(s.view(0).foes.length, 1); assert.ok(u.alive);
});

test('gold, prices and limits are enforced', () => {
  const s = world(); s.order(0, { t: 'buy', role: 'knight' }); assert.equal(s.queue[0].length, 0);
  s.gold[0] = 1000; for (let i = 0; i < 20; i++) s.order(0, { t: 'buy', role: 'peasant' }); assert.equal(s.queue[0].length, CFG.maxUnits - 1);
  s.order(0, { t: 'buy', role: 'king' as never }); run(s, 7); assert.equal(s.units.filter((u) => u.side === 0 && u.role === 'king').length, 1);
});

test('players cannot command rival units', () => {
  const s = world(), foe = s.king(1); s.order(0, { t: 'move', ids: [foe.id], x: 0, z: 0 }); assert.equal(foe.path.length, 0);
});

test('every match ends, even if nobody moves', () => {
  const s = new Sim(3); run(s, CFG.hardEnd + 5); assert.ok(s.over); assert.ok(s.over!.time <= CFG.hardEnd + 1);
});
