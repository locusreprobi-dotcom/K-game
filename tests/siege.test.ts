import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CFG } from '../shared/config.ts';
import { FIELDS, GRANARIES, HAMLETS, HOMES, HOUSES, MAP, PACKS, SITES, W, biomeAt, dist, useMap, type Biome } from '../shared/map.ts';
import { findPath } from '../shared/path.ts';
import { Room } from '../shared/room.ts';
import { Siege, clash, course, fits, siteOf, snap, standing } from '../shared/siege.ts';
import { Sim, maxHp, type Unit } from '../shared/sim.ts';
import { Warlord } from '../shared/warlord.ts';
import { Tension } from '../client/src/tension.ts';
import type { Role, ServerMsg, Snapshot } from '../shared/types.ts';

const S = CFG.siege, world = (who: Role[] = ['king']) => { const s = new Siege(5, who); s.stock[0] = { food: 500, wood: 2000 }; return s; };
const run = (s: Sim, sec: number) => { for (let i = 0; i < sec * CFG.tick && !s.over; i++) s.step(); };
/** A yard around the blue keep, from (-164, -124) to (-104, -68). */
const ring = (s: Siege, ids: number[]) => { for (const [ax, az, bx, bz] of [[-164, -68, -104, -124], [-164, -68, -164, -124], [-164, -124, -104, -124]]) s.order(0, { t: 'wall', ids, ax, az, bx, bz }); };
const finish = (s: Siege) => { for (const u of s.works(0)) { u.built = 1; u.hp = maxHp(u); } };

test('the realm is fair, open and shows every kind of land', () => {
  useMap('realm'); const all = new Set<Biome>(); for (let x = -230; x < 230; x += 6) for (let z = -170; z < 170; z += 6) all.add(biomeAt({ x, z })); assert.equal(all.size, 7);
  for (const h of HAMLETS) assert.ok(findPath(HOMES[0], h).length, `no way to ${h.x},${h.z}`); for (const p of [...PACKS, ...GRANARIES]) assert.ok(dist(p, HOMES[0]) > 15); assert.ok(findPath(HOMES[0], HOMES[1]).length);
  for (let i = 0; i < 4; i++) { assert.ok(Math.abs(dist(HAMLETS[i], HOMES[0]) - dist(HAMLETS[i + 4], HOMES[1])) < 0.01); assert.ok(dist(SITES[siteOf(i)], HAMLETS[i]) < 50); assert.equal(SITES[siteOf(i)].kind, SITES[siteOf(i + 4)].kind); }
  let free = 0, n = 0; for (let x = -180; x <= -100; x += 4) for (let z = -136; z <= -56; z += 4) { n++; if (fits({ x, z, kind: 'tower', rot: 0 })) free++; } assert.ok(free / n > 0.75, `only ${free} of ${n} squares are free`);
});

test('matches on different lands run side by side', () => {
  const a = new Sim(3), b = new Siege(3); for (let i = 0; i < 80; i++) { a.step(); assert.equal(MAP, 'valley'); assert.equal(W, 384); b.step(); assert.equal(MAP, 'realm'); assert.equal(W, 480); }
  assert.equal(a.view(0).hamlets.length, 7); assert.equal(b.view(0).hamlets.length, 8); const alone = new Sim(3); run(alone, 8); assert.deepEqual(a.view(0).units, alone.view(0).units);
});

test('people build on the grid, walls stop their owner and gates let him through', () => {
  const s = world(['king', 'peasant', 'peasant', 'peasant', 'peasant']), ids = s.view(0).units.filter((u) => u.role === 'peasant').map((u) => u.id);
  ring(s, ids); assert.equal(s.works(0).length, 58); assert.equal(s.stock[0].wood, 2000 - 58 * S.cost.wall); run(s, 16); assert.ok(s.works(0).some((w) => w.built === 1)); finish(s);
  const k = s.add(0, 'knight', { x: -120, z: -80 }), out = { x: -84, z: -80 }; s.order(0, { t: 'move', ids: [k.id], ...out }); run(s, 15); assert.ok(k.x < -104, 'walked through a wall');
  s.order(0, { t: 'build', what: 'gate', ids, x: -104, z: -82 }); finish(s); assert.equal(s.works(0).length, 58); s.order(0, { t: 'move', ids: [k.id], ...out }); run(s, 15); assert.ok(dist(k, out) < 2, `stopped at ${k.x},${k.z}`);
});

test('gates never move, whoever crowds around them', () => {
  const s = world(['king', 'peasant']), id = s.view(0).units[1].id; s.order(0, { t: 'build', what: 'gate', ids: [id], x: -120, z: -68 }); finish(s); const g = s.works(0)[0], at = { x: g.x, z: g.z };
  for (let i = 0; i < 9; i++) s.add(0, 'knight', { x: -121 + (i % 3), z: -68 + Math.floor(i / 3) }); run(s, 5); assert.deepEqual({ x: g.x, z: g.z }, at);
});

test('buildings keep off fields, villages, water and each other', () => {
  const s = world(['king', 'peasant']), ids = [s.view(0).units[1].id], n = () => s.works(0).length, build = (what: 'barracks' | 'cottage' | 'tower', x: number, z: number) => s.order(0, { t: 'build', what, ids, x, z });
  build('cottage', FIELDS[0].x, FIELDS[0].z); build('cottage', GRANARIES[0].x, GRANARIES[0].z); build('tower', HOMES[1].x + 8, HOMES[1].z); assert.equal(n(), 0); build('barracks', -122, -80); assert.equal(n(), 1); build('cottage', -124, -78); assert.equal(n(), 1); build('cottage', -108, -80); assert.equal(n(), 2);
  assert.equal(clash(snap('tower', { x: -104, z: -68 }), course({ x: -104, z: -68 }, { x: -100, z: -68 })[0]), false);
});

test('soldiers need barracks, cottages make room, taking down gives wood back', () => {
  const s = world(['king', 'peasant', 'peasant']), ids = s.view(0).units.slice(1).map((u) => u.id); s.order(0, { t: 'buy', role: 'knight' }); assert.equal(s.queue[0].length, 0); assert.ok(s.view(0).events.some((e) => e.e === 'denied' && e.why === 'barracks')); s.order(0, { t: 'buy', role: 'peasant' }); assert.equal(s.queue[0].length, 1);
  s.order(0, { t: 'build', what: 'barracks', ids, x: -122, z: -80 }); run(s, 25); s.order(0, { t: 'buy', role: 'ram' }); run(s, 7); assert.ok(s.units.some((u) => u.role === 'ram' && u.side === 0));
  assert.equal(s.limit(0), S.room); s.order(0, { t: 'build', what: 'cottage', ids, x: -152, z: -76 }); run(s, 20); assert.equal(s.limit(0), S.room + S.perCottage); const c = s.works(0).find((u) => u.role === 'cottage')!, w = s.stock[0].wood; s.order(0, { t: 'raze', id: c.id }); assert.ok(s.stock[0].wood > w + 5); assert.equal(s.limit(0), S.room); s.order(1, { t: 'raze', id: s.works(0)[0].id }); assert.equal(s.works(0).length, 1);
});

test('a taken village works on its own, changes its master, and loses a worker with every house', () => {
  const s = world(['king']), v = HAMLETS[0], k = s.add(0, 'knight', v), folk = (side: 0 | 1) => s.units.filter((u) => u.alive && u.side === side && u.folk >= 0); assert.equal(folk(0).length, 0); run(s, 10); assert.equal(s.owners[0], 0); assert.equal(folk(0).length, 4);
  const view = s.view(0); assert.equal(view.folk.length, 4); assert.ok(!view.units.some((u) => u.role === 'peasant')); s.order(0, { t: 'move', ids: [view.folk[0].id], x: 0, z: 0 }); assert.notEqual(s.units.find((u) => u.id === view.folk[0].id)!.site, null);
  const food = s.stock[0].food; run(s, 75); assert.ok(s.stock[0].food > food + 75 / CFG.castleEvery + 12, `only ${s.stock[0].food - food}`);
  const h = s.stands[1], foe = [0, 1, 2].map((i) => s.add(1, 'knight', { x: h.x + 7, z: h.z + i * 2 })); s.order(1, { t: 'attack', ids: foe.map((u) => u.id), target: 's1' }); run(s, 40); assert.equal(h.alive, false); assert.ok(folk(0).length <= 3); assert.ok(s.view(0).standing.some(([i, hp]) => i === 1 && hp === 0));
  k.alive = false; for (const u of foe) { u.x = v.x; u.z = v.z; u.path = []; } run(s, 12); assert.equal(s.owners[0], 1); assert.equal(folk(0).length, 0); assert.equal(folk(1).length, 3);
});

test('a den torn down stays empty and leaves goods', () => {
  const s = new Siege(4); run(s, 2); const n = HOUSES.length, den = s.stands[n]; assert.equal(den.role, 'lair'); assert.equal(standing().length, n + PACKS.length); const beasts = () => s.units.filter((u) => u.alive && u.role === 'wolf' && dist(u, den) < 25).length; assert.equal(beasts(), 3);
  const men = Array.from({ length: 6 }, (_, i) => s.add(0, 'knight', { x: den.x - 8, z: den.z + i * 2 })); run(s, 15); const wood = s.stock[0].wood; s.order(0, { t: 'attack', ids: men.map((u) => u.id), target: `s${n}` }); run(s, 25); assert.equal(den.alive, false); assert.ok(s.stock[0].wood >= wood + S.lairGift - 5); run(s, 130); assert.equal(beasts(), 0);
});

test('a ram opens a wall many times faster than a knight, and never hurts people', () => {
  const left = (role: Role) => { const s = world(['king', 'peasant']); s.order(0, { t: 'wall', ids: [s.view(0).units[1].id], ax: -104, az: -92, bx: -104, bz: -84 }); finish(s); const w = s.works(0)[0], u = s.add(1, role, { x: -98, z: -90 }); s.king(0).x = -160; s.king(0).z = -60; run(s, 0.3); const key = s.view(1).towers.find((t) => dist(t, w) < 0.1)!.key; s.order(1, { t: 'attack', ids: [u.id], target: key }); u.hp = 1e6; run(s, 6); return maxHp(w) - w.hp; };
  const ram = left('ram'), knight = left('knight'); assert.ok(ram > knight * 6, `${ram} against ${knight}`);
  const s = world(), r = s.add(1, 'ram', { x: 0, z: -40 }), p = s.add(0, 'knight', { x: 3, z: -40 }); run(s, 0.3); s.order(1, { t: 'attack', ids: [r.id], target: s.view(1).foes.find((f) => dist(f, p) < 0.5)!.id }); run(s, 5); assert.ok(p.hp > CFG.hp.knight * 0.99);
});

test('everybody is in plain sight: no hoods, no footprints, no closing fog', () => {
  const s = world(), u = s.add(1, 'thief', { x: -110, z: -60 }); run(s, 1); const f = s.view(0).foes.find((q) => dist(q, u) < 0.5)!; assert.equal(f.role, 'thief'); assert.equal(f.masked, false); s.order(1, { t: 'move', ids: [u.id], x: -60, z: -40 }); run(s, 12); assert.equal(s.traces.length, 0); s.n = 12000; run(s, 1); assert.equal(s.view(0).zone, null);
});

test('two bots besiege each other to the end', { timeout: 240000 }, () => {
  let a = 77; const rnd = () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; }, s = new Siege(2), bots = [new Warlord(0, 'normal', rnd), new Warlord(1, 'normal', rnd)]; let stone = 0, rams = 0;
  while (!s.over && s.time < 2400) { s.step(); if (s.n % 2 === 0) for (const k of s.n % 4 ? [0, 1] as const : [1, 0] as const) for (const o of bots[k].think(s.view(k))) s.order(k, o); if (s.n % 100 === 0) { rams = Math.max(rams, s.units.filter((u: Unit) => u.role === 'ram').length); stone = Math.max(stone, s.units.filter((u) => u.role === 'wall').length); } }
  assert.ok(stone > 20); assert.ok(rams > 0); assert.equal(s.over?.reason, 'king');
});

test('the host picks the mode, and both players start in the same land', () => {
  const r = new Room('x'), got: ServerMsg[][] = [[], []]; r.join('A', (m) => got[0].push(m), 'a'); r.join('B', (m) => got[1].push(m), 'b'); r.handle(1, { m: 'game', game: 'siege' }); assert.equal(r.game, 'hoods'); r.handle(0, { m: 'game', game: 'siege' }); assert.equal(r.game, 'siege'); r.handle(0, { m: 'ready', on: true }); r.handle(1, { m: 'ready', on: true });
  for (const q of got) { const m = q.find((v) => v.m === 'start'); assert.ok(m && m.m === 'start' && m.game === 'siege'); } assert.ok(r.sim instanceof Siege); r.tick(); assert.ok(got[1].some((m) => m.m === 'snap'));
});

test('battle music needs a battle, not wolves or somebody passing by', () => {
  const home = { x: 0, z: 0 }, play = (ours: number, foes: { role: Role; mode?: string }[], sec: number, king = -99) => { const t = new Tension(); let out = 0; for (let i = 0; i < sec * 10; i++) out = t.read({ time: i / 10, units: [{ role: 'king', x: 100, z: 0, mode: 'idle' }, ...Array.from({ length: ours }, (_, k) => ({ role: 'knight', x: 100 + k, z: 5, mode: 'fight' }))], foes: foes.map((f, k) => ({ x: 100 + k, z: 7, mode: 'fight', ...f })) } as unknown as Snapshot, home, king); return out; };
  const w = (role: Role, n: number, mode = 'fight') => Array.from({ length: n }, () => ({ role, mode })); assert.equal(play(4, w('wolf', 3), 20), 0); assert.equal(play(0, w('knight', 1, 'walk'), 20), 0); assert.equal(play(1, w('knight', 1), 20), 0); assert.equal(play(3, w('knight', 3), 1), 0); assert.equal(play(4, w('knight', 4), 6), 2); assert.equal(play(0, w('knight', 1), 4, 1), 2);
});
