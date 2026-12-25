import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CFG } from '../shared/config.ts';
import { FIELDS, FORESTS, GATES, HAMLETS, HOMES, SITES, dist, solid, SHRINES, H, W, WONDERS, PACKS, DENS, bank, mirror } from '../shared/map.ts';
import { findPath } from '../shared/path.ts';
import { Sim, type Unit } from '../shared/sim.ts';
import { Room } from '../shared/room.ts';
import { parse } from '../shared/validate.ts';
import type { Level, Role, ServerMsg } from '../shared/types.ts';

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
  const w = trip('peasant', FIELDS.length + 1); assert.ok(w.s.stock[0].wood > CFG.startStock.wood + 3); assert.equal(w.s.felled[1], 1); assert.equal(w.u.site, FIELDS.length + 1, 'and goes back to work');
});

test('a village belongs to whoever stands in it unopposed', () => {
  const s = world(), u = s.add(0, 'peasant', HAMLETS[1]); run(s, 5); assert.equal(s.owners[1], null); run(s, 4); assert.equal(s.owners[1], 0);
  const q = world(); q.add(0, 'peasant', HAMLETS[1]); q.add(1, 'peasant', { x: 4, z: 1 }); run(q, 12); assert.equal(q.owners[1], null); assert.ok(u.alive);
});

test('every road leads into the villages, and the wall has no other holes', () => {
  assert.equal(GATES.length, 18); for (const g of GATES) assert.equal(solid(g), false);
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
  s.stock[0] = { food: 1000, wood: 1000 }; for (let i = 0; i < 60; i++) s.order(0, { t: 'buy', role: 'peasant' }); assert.equal(s.queue[0].length, CFG.maxUnits - 1);
  s.order(0, { t: 'buy', role: 'king' as never }); run(s, 7); assert.equal(s.units.filter((u) => u.side === 0 && u.role === 'king').length, 1);
});

test('players cannot command rival units', () => { const s = world(), foe = s.king(1); s.order(0, { t: 'move', ids: [foe.id], x: 0, z: 0 }); assert.equal(foe.path.length, 0); });
test('every match ends, even if nobody moves', () => { const s = new Sim(3); run(s, CFG.hardEnd + 5); assert.ok(s.over); assert.ok(s.over!.time <= CFG.hardEnd + 1); });

const field = { x: -88, z: -34 };
test('a peasant builds a tower, it shoots, grows stronger and can be razed', () => {
  const s = world(), p = s.add(0, 'peasant', field); s.stock[0] = { food: 100, wood: 100 }; s.order(0, { t: 'build', what: 'tower', ids: [p.id], x: field.x + 5, z: field.z }); assert.equal(s.towers(0).length, 1); assert.equal(s.stock[0].wood, 100 - CFG.tower.cost[0].wood);
  const t = s.towers(0)[0]; run(s, 4); assert.ok(t.built < 1); run(s, 10); assert.equal(t.built, 1);
  s.order(0, { t: 'upgrade', id: t.id }); run(s, CFG.tower.upgradeTime + 0.5); assert.equal(t.level, 1);
  const k = s.add(1, 'knight', { x: t.x, z: t.z + 14 }); run(s, 3); assert.ok(k.hp < CFG.hp.knight); k.hp = 9999; run(s, 0.2);
  s.order(1, { t: 'attack', ids: [k.id], target: s.view(1).towers.find((q) => q.side === 0)!.key }); run(s, 40); assert.equal(t.alive, false); assert.equal(s.over, null);
});
test('towers need free ground, away from roads, fields and the rival castle', () => {
  const s = world(), p = s.add(0, 'peasant', HOMES[0]); s.stock[0].wood = 500; for (const at of [HOMES[0], FIELDS[0], HOMES[1], HAMLETS[0]]) s.order(0, { t: 'build', what: 'tower', ids: [p.id], ...at }); assert.equal(s.towers(0).length, 0); assert.equal(s.stock[0].wood, 500);
});
test('fire burns everyone near the spot, and nobody who left in time', () => {
  const s = world(), w = s.add(0, 'witch', { x: -88, z: -34 }), a = s.add(1, 'peasant', { x: -79, z: -34 }), b = s.add(1, 'peasant', { x: -78, z: -35 }); run(s, 0.3); s.order(0, { t: 'attack', ids: [w.id], target: name(s, a) }); run(s, 0.7); b.x = -70; b.z = -26; run(s, 0.8); assert.ok(a.hp < CFG.hp.peasant); assert.equal(b.hp, CFG.hp.peasant);
});
test('a spy stabs whoever is busy with someone else', () => {
  const s = world(), k = s.add(1, 'knight', { x: -86, z: -34 }), f = s.add(0, 'knight', { x: -88, z: -34 }), t = s.add(0, 'thief', { x: -86, z: -31.8 }); k.target = f; const seen: string[] = []; for (let i = 0; i < 30; i++) { s.step(); for (const e of s.view(0).events) if (e.e === 'hit') seen.push(`${e.kind}${e.n}`); } assert.ok(t.alive); assert.ok(seen.includes(`stab${CFG.dmg.thief * CFG.stab}`), seen.join());
});
const g0 = { x: -88, z: -34 };
test('a wall lets its owner through and stops the rival, who has to break it', () => {
  const s = world(), p = s.add(0, 'peasant', { x: g0.x, z: g0.z - 6 }); s.stock[0].wood = 200; s.order(0, { t: 'wall', ids: [p.id], ax: g0.x - 14, az: g0.z, bx: g0.x + 14, bz: g0.z });
  const ws = s.works(0).filter((u) => u.role === 'wall'); assert.ok(ws.length >= 5, String(ws.length)); assert.equal(s.stock[0].wood, 200 - ws.length * CFG.wall.cost); run(s, 45); assert.ok(ws.every((w) => w.built === 1), 'one builder finishes the whole line');
  s.order(0, { t: 'move', ids: [p.id], x: g0.x, z: g0.z + 8 }); run(s, 4); assert.ok(p.z > g0.z + 6, 'own people walk through'); assert.ok(ws.every((w) => w.alive)); p.x = -110; p.z = -70; p.path = [];
  s.stock[0].wood = 200; s.order(0, { t: 'upgrade', id: ws[0].id }); run(s, 5); assert.ok(ws.every((w) => w.level === 1), 'the connected wall turns to stone');
  // A fully walled-in rival has to chop its way out.
  const q = s.add(1, 'knight', { x: g0.x, z: g0.z + 5 }); s.order(1, { t: 'move', ids: [q.id], x: g0.x, z: g0.z - 7 }); run(s, 1.5); assert.ok(q.z > g0.z - 1 || Math.abs(q.x - g0.x) > 10, 'no walking through');
});
test('someone behind a closed ring breaks one piece and goes on', () => {
  const s = world(), q = s.add(1, 'knight', g0); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283, w = s.add(0, 'wall', { x: 0, z: 0 }); w.x = g0.x + Math.sin(a) * 7; w.z = g0.z + Math.cos(a) * 7; w.rot = a + 1.5708; } s['refence']();
  s.order(1, { t: 'move', ids: [q.id], x: g0.x - 14, z: g0.z }); run(s, 20); assert.equal(s.works(0).length, 11); assert.ok(dist(q, { x: g0.x - 14, z: g0.z }) < 2, `${q.x} ${q.z} ${q.mode}`);
});
test('a pit is invisible until it bites, unless a spy is near', () => {
  const s = world(), t = s.add(0, 'trap', g0), k = s.add(1, 'knight', { x: g0.x + 8, z: g0.z }); run(s, 0.3); assert.equal(s.view(1).towers.length, 0); const spy = s.add(1, 'thief', { x: g0.x + 5, z: g0.z + 4 }); run(s, 0.3); assert.equal(s.view(1).towers.length, 1); spy.x = -110; spy.z = -70;
  s.order(1, { t: 'move', ids: [k.id], x: g0.x - 8, z: g0.z }); run(s, 3); assert.equal(t.alive, false); assert.equal(k.hp, CFG.hp.knight - CFG.trap.dmg);
});
test('a stronger castle gives room and sharper archers', () => {
  const s = world(); s.stock[0] = { food: 500, wood: 500 }; s.order(0, { t: 'fort' }); assert.equal(s.view(0).castle, 1); assert.equal(s.view(0).limit, CFG.maxUnits + CFG.fort.units); assert.equal(s.view(1).castles[0], null); for (let i = 0; i < 5; i++) s.order(0, { t: 'fort' }); assert.equal(s.forts[0], 3);
});
test('beasts guard their den, give goods and never win', () => {
  const s = new Sim(5); run(s, 1); const pack = s.units.filter((u) => u.role === 'wolf' && u.den === 0), at = { ...pack[0] }; assert.equal(pack.length, 3);
  for (let i = 0; i < 5; i++) s.add(0, 'knight', { x: at.x + 8, z: at.z + i * 2 }); const wood = s.stock[0].wood; run(s, 25); assert.ok(pack.every((w) => !w.alive)); assert.ok(s.stock[0].wood >= wood + CFG.wild.packGift); assert.ok(s.units.some((u) => u.kills > 0)); assert.equal(s.over, null);
});
test('a chest opens for whoever comes first, a shrine blesses whoever stands there alone', () => {
  const s = world(); s.chests = [{ x: g0.x, z: g0.z }]; s.add(0, 'peasant', g0); s.step(); assert.equal(s.chests.length, 0); assert.ok(s.view(0).events.some((e) => e.e === 'chest')); assert.ok(!s.view(1).events.some((e) => e.e === 'chest'));
  const q = SHRINES[0]; s.boons = [null, null]; s.add(0, 'peasant', { x: q.x, z: q.z + 5 }); run(s, CFG.shrine.time + 0.5); assert.ok(s.view(0).boon); assert.ok(s.view(0).shrines[0].rest > 100); assert.ok(s.view(1).events.some((e) => e.e === 'boon' && !e.mine));
});
test('every place where one may build can be reached', () => {
  for (let x = 6 - W / 2; x < W / 2 - 5; x += 3) for (let z = 6 - H / 2; z < H / 2 - 5; z += 3) if (!Sim.badSpot({ x, z }) || !Sim.badWall({ x, z })) assert.ok(findPath(HOMES[0], { x, z }).length, `${x} ${z}`);
});

test('the valley is the same seen from either castle', () => {
  const twin = (list: readonly { x: number; z: number }[]) => list.every((p) => list.some((q) => dist(q, mirror(p)) < 0.01)); for (const list of [HAMLETS, SITES, WONDERS, PACKS, DENS, HOMES, GATES]) assert.ok(twin(list));
  for (let x = 1.5 - W / 2; x < 0; x += 5) for (let z = 1.5 - H / 2; z < H / 2; z += 5) { const p = { x, z }; assert.equal(solid(p), solid(mirror(p)), `${x} ${z}`); assert.ok(Math.abs(bank(p) - bank(mirror(p))) < 0.01); }
  for (const q of SHRINES) assert.ok(findPath(HOMES[0], { x: q.x, z: q.z + 6 }).length);
});
const deal = (levels: [Level, Level]) => new Sim(5, ['king'], levels);
test('a handicap changes goods and blows, and nothing for an even match', () => {
  const rate = (l: Level) => { const s = deal([l, 'even']), k = s.earned[0]; run(s, 60); return s.earned[0] - k; }; assert.ok(rate('light') > rate('even') * 1.1 && rate('heavy') < rate('even') * 0.95);
  assert.ok(deal(['light', 'even']).stock[0].food > deal(['light', 'even']).stock[1].food);
  const left = (levels: [Level, Level]) => { const s = deal(levels), k = s.add(0, 'knight', OPEN), t = s.add(1, 'knight', { x: 1.8, z: -44 }); run(s, 14); return [k.alive, t.alive]; };
  assert.deepEqual(left(['light', 'even']), [true, false]); assert.deepEqual(left(['even', 'heavy']), [true, false]); assert.deepEqual(left(['even', 'even']), [false, false]); assert.deepEqual(left(['heavy', 'heavy']), [false, false]);
});
test('a handicap never changes how anybody walks', () => {
  const at = (levels: [Level, Level]) => { const s = deal(levels), u = s.add(0, 'knight', HOMES[0]); s.order(0, { t: 'move', ids: [u.id], x: -46, z: -58 }); run(s, 5); return [u.x, u.z]; }; assert.deepEqual(at(['light', 'heavy']), at(['heavy', 'light']));
});
test('the room keeps levels with the player, asks for consent again, and lets only the host set both', () => {
  const r = new Room('abcd'), levels = () => r.seats.slice(0, 2).map((s) => s.level), dealt = (i: number) => last(i)!.realms.map((q) => q.level), log: ServerMsg[][] = [[], []], last = (i: number) => r.sim && log[i].findLast((m) => m.m === 'start') as Extract<ServerMsg, { m: 'start' }>;
  r.join('A', (m) => log[0].push(m), 'a'); r.join('B', (m) => log[1].push(m), 'b');
  r.handle(1, { m: 'level', seat: 0, level: 'heavy' }); assert.deepEqual(levels(), ['even', 'even'], 'a guest cannot touch the host');
  r.handle(1, { m: 'ready', on: true }); r.handle(0, { m: 'level', seat: 1, level: 'light' }); assert.deepEqual(levels(), ['even', 'light']); assert.equal(r.seats[1]!.ready, false, 'a change needs a new yes');
  for (const i of [0, 1]) r.handle(i, { m: 'ready', on: true }); assert.deepEqual(dealt(0), ['even', 'light']); assert.deepEqual(r.sim!.levels, ['even', 'light']);
  r.handle(0, { m: 'level', seat: 0, level: 'light' }); assert.deepEqual(levels(), ['even', 'light'], 'not during a match');
  r.handle(1, { m: 'surrender' }); for (const i of [0, 1]) r.handle(i, { m: 'ready', on: true }); assert.deepEqual(dealt(1), ['light', 'even'], 'the level follows its player to the other side'); assert.deepEqual(r.sim!.levels, ['light', 'even']);
  assert.equal(parse('{"m":"level","seat":4,"level":"light"}'), null); assert.equal(parse('{"m":"level","seat":0,"level":"god"}'), null); assert.deepEqual(parse('{"m":"level","seat":1,"level":"heavy"}'), { m: 'level', seat: 1, level: 'heavy' });
});
test('random orders never break the simulation', () => {
  for (const seed of [11, 12]) {
    let a = seed; const rnd = () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; }, s = new Sim(seed), at = () => ({ x: (rnd() - 0.5) * W * 1.1, z: (rnd() - 0.5) * H * 1.1 });
    for (let i = 0; i < 4200 && !s.over; i++) {
      for (const side of [0, 1] as const) if (i % 4 === side) {
        s.stock[side].food += 3; s.stock[side].wood += 3; const v = s.view(side), some = v.units.filter(() => rnd() < 0.25).map((u) => u.id), p = at(), q = at(), keys = [...v.foes.map((f) => f.id), ...v.towers.map((t) => t.key)], t = v.towers[Math.floor(rnd() * v.towers.length)]?.id ?? 1, near = v.units[Math.floor(rnd() * v.units.length)], n = { x: near.x + (rnd() - 0.5) * 20, z: near.z + (rnd() - 0.5) * 20 }, k = Math.floor(rnd() * 12);
        s.order(side, ([{ t: 'move', ids: some, ...p }, { t: 'attack', ids: some, target: keys[Math.floor(rnd() * keys.length)] ?? 'x' }, { t: 'gather', ids: some, site: Math.floor(rnd() * SITES.length) }, { t: 'guard', ids: some }, { t: 'stop', ids: some }, { t: 'buy', role: (['peasant', 'knight', 'thief', 'witch'] as const)[Math.floor(rnd() * 4)] }, { t: 'build', what: rnd() < 0.5 ? 'tower' : 'trap', ids: some, ...n }, { t: 'wall', ids: some, ax: n.x, az: n.z, bx: q.x, bz: q.z }, { t: 'fort' }, { t: 'help', ids: some, id: t }, { t: 'upgrade', id: t }, { t: 'crown', id: some[0] ?? 1 }] as const)[k]);
      }
      s.step(); for (const u of s.units) assert.ok(Number.isFinite(u.x + u.z + u.hp) && Math.abs(u.x) <= W / 2 && Math.abs(u.z) <= H / 2, `${u.role} ${u.x} ${u.z} ${u.hp}`);
    }
  }
});
