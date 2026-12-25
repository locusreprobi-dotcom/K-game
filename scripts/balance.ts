import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { Bot } from '../shared/bot.ts';
import { CFG } from '../shared/config.ts';
import { Sim } from '../shared/sim.ts';
import { Siege } from '../shared/siege.ts';
import { Warlord } from '../shared/warlord.ts';
import type { Level, Lord, Summary } from '../shared/types.ts';

/**
 * Bot against bot, many times, on all processors.
 * Usage: npm run balance -- 200 [first seed] [blue level] [red level] [siege] [blue lord] [red lord], where a level is light, even or heavy.
 * With `siege` at the end the bots play the stronghold mode; a match longer than forty minutes counts as a draw.
 */
const N = Number(process.argv[2] ?? 200), FROM = Number(process.argv[3] ?? 0), LEVELS = [process.argv[4] ?? 'even', process.argv[5] ?? 'even'] as [Level, Level], SIEGE = process.argv[6] === 'siege', LORDS = [process.argv[7] ?? 'baron', process.argv[8] ?? 'baron'] as [Lord, Lord];

type Short = Pick<Summary, 'winner' | 'reason' | 'time' | 'kills'> & { crowns: number; captures: number };
function play(g: number, levels: [Level, Level]): Short {
  let a = g * 7919 + 13;
  const rnd = () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; };
  const sim = SIEGE ? new Siege(g + 1, CFG.siege.start, levels) : new Sim(g + 1, CFG.start, levels), bots = SIEGE ? [new Warlord(0, 'normal', rnd, LORDS[0]), new Warlord(1, 'normal', rnd, LORDS[1])] : [new Bot(0, 'normal', rnd), new Bot(1, 'normal', rnd)];
  while (!sim.over) {
    sim.step(); if (sim.time > 2400) sim.finish(null, 'draw'); if (sim.over) break;
    const order = sim.n % 4 < 2 ? [0, 1] : [1, 0];
    if (sim.n % 2 === 0) for (const s of order as (0 | 1)[]) for (const o of bots[s].think(sim.view(s))) sim.order(s, o);
  }
  const r = sim.over!; return { winner: r.winner, reason: r.reason, time: r.time, kills: r.kills, crowns: r.crowns.length, captures: r.captures.length };
}

if (!isMainThread) parentPort!.on('message', (g: number) => parentPort!.postMessage(play(g, workerData)));
else {
  const done: Short[] = []; let next = 0;
  await Promise.all(Array.from({ length: Math.min(N, Math.max(1, availableParallelism() - 1)) }, () => new Promise<void>((ok, fail) => {
    const w = new Worker(new URL(import.meta.url), { argv: process.argv.slice(2), workerData: LEVELS }), more = () => { if (next < N) w.postMessage(FROM + next++); else { void w.terminate(); ok(); } };
    w.on('message', (r: Short) => { done.push(r); more(); }); w.on('error', fail); more();
  })));
  const wins = [0, 0, 0], reasons: Record<string, number> = {}, sum = (f: (r: Short) => number) => done.reduce((n, r) => n + f(r), 0) / N, times = done.map((r) => r.time).sort((x, y) => x - y);
  for (const r of done) { wins[r.winner ?? 2]++; reasons[r.reason] = (reasons[r.reason] ?? 0) + 1; }
  const mmss = (t: number) => `${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, '0')}`, pct = (n: number) => `${((n / N) * 100).toFixed(1)}%`;
  console.log(`mecze: ${N}, poziomy: ${LEVELS.join(' / ')}`);
  console.log(`wygrane: niebiescy ${pct(wins[0])}, czerwoni ${pct(wins[1])}, remisy ${pct(wins[2])}`);
  console.log(`czas: średnio ${mmss(sum((r) => r.time))}, 10% ${mmss(times[Math.floor(N * 0.1)])}, mediana ${mmss(times[N >> 1])}, 90% ${mmss(times[Math.floor(N * 0.9)])}`);
  console.log('zakończenia:', reasons); console.log(`fałszywe korony na mecz: ${sum((r) => r.crowns).toFixed(1)}`);
  console.log(`przejęcia na mecz: ${sum((r) => r.captures).toFixed(1)}, straty na mecz: ${sum((r) => r.kills[0] + r.kills[1]).toFixed(1)}, przed 16:00: ${pct(times.filter((t) => t < 960).length)}`);
}
