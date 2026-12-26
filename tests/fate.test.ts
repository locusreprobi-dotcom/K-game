import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CFG } from '../shared/config.ts';
import { HOMES } from '../shared/map.ts';
import { Siege } from '../shared/siege.ts';
import type { Fate, Side } from '../shared/types.ts';
import { parse } from '../shared/validate.ts';

const S = CFG.siege, F = S.fate, world = (teams: number[] = [0, 1]) => { const s = new Siege(7, ['king'], teams.map(() => 'even' as const), teams); for (const k of s.sides) s.stock[k] = { food: 300, wood: 300, stone: 50, flour: 0, bread: 100 }; return s; };
const run = (s: Siege, sec: number) => { for (let i = 0; i < sec * CFG.tick; i++) s.step(); }, inner = (s: Siege) => s as unknown as { ask(a: Side, k: Fate, b: Side): void; rnd: () => number; pairs: object[] };
const news = (s: Siege, side: Side) => s.view(side).events.flatMap((e) => (e.e === 'fate' ? [e.news] : [])), put = (s: Siege, side: Side, k: Fate, who: Side) => { inner(s).ask(side, k, who); s.view(side); s.view(who); }, pick = (s: Siege, side: Side, n: 0 | 1) => s.order(side, { t: 'choose', id: s.view(side).card!.id, pick: n });

test('a question comes now and then, to one player only, and never in a fight', () => {
  const s = world(), at: number[] = [], kinds: string[] = []; let last = 0; while (s.time < 2400) { s.step(); s.stock[0].food = s.stock[0].wood = s.stock[0].bread = 200; const c = s.view(0).card; if (c && c.id !== last) { last = c.id; at.push(s.time); kinds.push(c.kind); } }
  assert.ok(at[0] >= F.first[0] / 2); assert.ok(at.length >= 4 && at.length <= 10, `${at.length} questions in 40 minutes`); const own = kinds.filter((k) => k !== 'debt' && k !== 'bill'); assert.equal(new Set(own).size, own.length, 'nothing twice');
  const q = world(); put(q, 0, 'merchant', 1); assert.equal(q.view(0).card!.kind, 'merchant'); assert.equal(q.view(1).card, null); q.order(1, { t: 'choose', id: q.view(0).card!.id, pick: 0 }); assert.equal(q.stock[0].stone, 50, 'nobody answers for somebody else');
  const w = world(); (w as unknown as { askAt: number[] }).askAt[0] = 0; for (const x of [2, 4]) { w.add(0, 'knight', { x: HOMES[0].x + x, z: HOMES[0].z + 9 }).tough = 50; w.add(1, 'knight', { x: HOMES[0].x + x, z: HOMES[0].z + 11 }).tough = 50; } run(w, 12); assert.equal(w.view(0).card, null, 'not with a sword at the throat');
});

test('answers move goods and people, and the other side hears of it', () => {
  let s = world(); put(s, 0, 'merchant', 1); pick(s, 0, 0); assert.deepEqual([s.stock[0].food, s.stock[0].stone], [260, 110]); assert.equal(s.view(0).card, null);
  s = world(); put(s, 0, 'merchant', 1); pick(s, 0, 1); assert.deepEqual([s.stock[0].food, s.stock[0].stone], [300, 80]); s.order(0, { t: 'offer', to: 1, give: { wood: 10 }, want: { stone: 1 } }); assert.equal(s.view(1).offers!.length, 0); assert.ok(s.view(0).events.some((e) => e.e === 'denied' && e.why === 'shunned'));
  s = world(); put(s, 0, 'refugees', 1); pick(s, 0, 1); assert.deepEqual(news(s, 1), ['guests']); assert.equal(s.view(1).people, 1 + F.folk); s = world(); put(s, 0, 'refugees', 1); s.stock[0].food = 10; pick(s, 0, 0); assert.equal(s.view(0).card!.kind, 'refugees', 'what one cannot pay for is not an answer');
  s = world(); s.king(0).hp = 100; put(s, 0, 'cake', 1); pick(s, 0, 0); assert.ok(s.king(0).hp > 300); put(s, 0, 'cake', 1); pick(s, 0, 1); assert.equal(s.view(0).boon!.kind, 'might');
  s = world(); put(s, 0, 'birthday', 1); pick(s, 0, 0); assert.deepEqual([s.stock[0].bread, s.stock[1].bread], [70, 130]); assert.deepEqual(news(s, 1), ['gift']);
  s = world(); inner(s).rnd = () => 0.1; put(s, 0, 'granary', 1); pick(s, 0, 0); assert.deepEqual([s.stock[0].food, s.stock[1].food], [360, 240]); assert.deepEqual(news(s, 1), ['robbed']);
});

test('a loan comes back as a question, and so does a bill', () => {
  const s = world(); put(s, 0, 'loan', 1); pick(s, 0, 0); assert.deepEqual([s.stock[0].wood, s.stock[1].wood], [250, 350]); run(s, F.due + 2); assert.equal(s.view(1).card!.kind, 'debt'); const was = s.stock[1].wood; s.stock[1].wood = 100; pick(s, 1, 0); assert.ok(was > 0); assert.equal(Math.round(s.stock[1].wood), 30); assert.ok(news(s, 0).includes('repaid'));
  const q = world([0, 1, 2]); put(q, 0, 'goat', 1); pick(q, 0, 1); assert.equal(q.view(1).card!.kind, 'bill'); pick(q, 1, 1); assert.deepEqual(news(q, 2), ['unpaidBill'], 'everybody hears of an unpaid bill');
});

test('a wager and an auction wait for both answers', () => {
  const both = (k: Fate, a: 0 | 1, b: 0 | 1) => { const s = world(); inner(s).pairs.push({ kind: k, sides: [0, 1], said: [null, null] }); put(s, 0, k, 1); put(s, 1, k, 0); pick(s, 0, a); assert.equal(s.stock[0].food + s.stock[0].wood, 600, 'nothing happens yet'); pick(s, 1, b); return s; };
  let s = both('auction', 0, 1); assert.deepEqual([s.stock[0].food, s.stock[1].food, s.stock[0].stone, s.stock[1].stone], [220, 280, 130, 50]); s = both('auction', 0, 0); assert.deepEqual([s.stock[0].stone, s.stock[1].stone], [50, 50]);
  s = both('bet', 0, 1); assert.equal(s.stock[0].wood, 300); assert.deepEqual(news(s, 0), ['betOff']); s = both('bet', 0, 0); assert.equal(s.stock[0].wood, 220); run(s, 2); s.owners[3] = 1; run(s, 2); assert.ok(s.stock[1].wood > 375); assert.ok(news(s, 0).includes('betLost'));
});

test('silence is an answer too', () => { const s = world(); put(s, 0, 'birthday', 1); run(s, F.stand + 2); assert.ok(news(s, 0).includes('alone')); assert.equal(s.view(0).card, null); assert.deepEqual(parse('{"m":"order","o":{"t":"choose","id":4,"pick":1}}'), { m: 'order', o: { t: 'choose', id: 4, pick: 1 } }); assert.equal(parse('{"m":"order","o":{"t":"choose","id":4,"pick":2}}'), null); });
