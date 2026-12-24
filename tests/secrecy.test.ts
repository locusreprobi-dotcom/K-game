import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Bot } from '../shared/bot.ts';
import { CFG } from '../shared/config.ts';
import { SITES, dist } from '../shared/map.ts';
import { Sim } from '../shared/sim.ts';
import type { Side, Snapshot } from '../shared/types.ts';

const TOP = ['time', 'side', 'gold', 'income', 'queue', 'units', 'foes', 'hamlets', 'lamps', 'prints', 'events', 'zone'].sort();
const PUBLIC: Record<string, string[]> = {
  birds: ['x', 'z'], lock: ['x', 'z', 'dur', 'king'], fight: ['x', 'z', 'mine', 'role', 'foeRole', 'result'], saved: ['x', 'z'], gold: ['x', 'z', 'n', 'loot'],
  captured: ['hamlet', 'side'], fake: ['hamlet'], spawn: ['role'], lamp: ['lamp', 'x', 'z'], zone: ['stage'], zoneLoss: ['role'], denied: ['why'],
};

/** Checks one message against the full truth. */
function check(sim: Sim, side: Side, s: Snapshot) {
  assert.deepEqual(Object.keys(s).sort(), TOP);
  const truth = sim.units.filter((u) => u.alive && u.side !== side);
  assert.equal(s.gold, Math.floor(sim.gold[side]));
  for (const u of s.units) assert.ok(sim.units.some((v) => v.id === u.id && v.side === side), 'own list holds own units only');
  for (const f of s.foes) {
    assert.ok(Object.keys(f).every((k) => ['id', 'x', 'z', 'mode', 'masked', 'load', 'role'].includes(k)), `foe fields: ${Object.keys(f)}`);
    const u = truth.find((v) => dist(v, f) < 0.02)!;
    assert.ok(u, 'a visible foe exists'); assert.ok(sim.sees(side, u), 'and stands in sight');
    assert.equal('role' in f, !u.masked, 'role is present only without a hood');
    assert.notEqual(f.id, String(u.id));
  }
  for (const p of s.prints) assert.deepEqual(Object.keys(p).sort(), ['a', 'age', 'deep', 'own', 'x', 'z']);
  for (const h of s.hamlets) { assert.deepEqual(Object.keys(h).sort(), ['flag', 'owner', 'visible']); if (h.flag) { assert.ok(h.visible); assert.deepEqual(Object.keys(h.flag).sort(), ['k', 'paused', 'side']); } }
  for (const e of s.events) assert.deepEqual(Object.keys(e).filter((k) => k !== 'e').sort(), [...PUBLIC[e.e]].sort(), e.e);
}

test('no message of a full match leaks a secret', () => {
  for (const seed of [1, 2, 3]) {
    let a = seed; const rnd = () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; };
    const sim = new Sim(seed), bots = [new Bot(0, 'normal', rnd), new Bot(1, 'normal', rnd)];
    let checked = 0;
    while (!sim.over) {
      sim.step(); if (sim.over) break;
      const views = ([0, 1] as Side[]).map((s) => { const v = sim.view(s); check(sim, s, v); checked++; return v; });
      ([0, 1] as Side[]).forEach((s) => { for (const o of bots[s].think(views[s])) sim.order(s, o); });
    }
    assert.ok(checked > 500);
  }
});

test('a rival gets a new name after leaving sight', () => {
  const s = new Sim(9, ['king']), eye = s.add(0, 'peasant', { x: 0, z: -44 }), foe = s.add(1, 'thief', { x: 8, z: -44 });
  s.step(); const first = s.view(0).foes[0].id;
  foe.x = 60; foe.z = 5; s.step(); assert.equal(s.view(0).foes.length, 0);
  foe.x = 8; foe.z = -30; s.step(); const second = s.view(0).foes[0].id;
  assert.notEqual(first, second); assert.ok(eye.alive);
});

test('a pretended capture looks exactly like a real one until it completes', () => {
  const watch = (role: 'king' | 'peasant') => {
    const s = new Sim(9, ['king']), u = role === 'king' ? s.king(0) : s.add(0, role, { x: 0, z: 0 });
    u.x = 1.4; u.z = 1.2; s.add(1, 'peasant', { x: 15, z: -4 });
    s.order(0, { t: 'flag', ids: [u.id], hamlet: 1 });
    const out: string[] = [];
    for (let i = 0; i < (CFG.captureTime - 0.5) * CFG.tick; i++) { s.step(); const v = s.view(1); out.push(JSON.stringify([v.hamlets[1], v.foes.map(({ id: _, ...f }) => f), v.events])); }
    return out;
  };
  assert.deepEqual(watch('king'), watch('peasant'));
});

test('forged clues are identical to real ones on the wire', () => {
  const see = (role: 'knight' | 'peasant') => {
    const s = new Sim(4, ['king']), u = s.add(0, role, { x: -6, z: -44 }); s.add(1, 'peasant', { x: 0, z: -40 });
    s.gold[0] = 50; if (role === 'peasant') s.order(0, { t: 'trick', id: u.id, trick: 'boots' });
    s.order(0, { t: 'move', ids: [u.id], x: 8, z: -44 });
    const out = []; for (let i = 0; i < 40; i++) { s.step(); const v = s.view(1); out.push(v.prints, v.foes.map(({ id: _, ...f }) => f), v.events); } return out;
  };
  assert.deepEqual(see('knight'), see('peasant'));
});

test('a sack never tells who carries it', () => {
  const see = (role: 'king' | 'peasant') => {
    const s = new Sim(4, ['king']), u = role === 'king' ? s.king(0) : s.add(0, role, SITES[1]); u.x = SITES[1].x + 5; u.z = SITES[1].z; u.id = 50; s.add(1, 'peasant', { x: SITES[1].x + 12, z: SITES[1].z + 6 });
    s.order(0, { t: 'gather', ids: [50], site: 1 });
    const out = []; for (let i = 0; i < 120; i++) { s.step(); const v = s.view(1); out.push(v.foes.map(({ id: _, ...f }) => f), v.events); } return out;
  };
  assert.ok(JSON.stringify(see('king')).includes('"load":true')); assert.deepEqual(see('king'), see('peasant'));
});
