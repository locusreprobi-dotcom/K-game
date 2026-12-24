import { Bot } from '../shared/bot.ts';
import { CFG } from '../shared/config.ts';
import { Sim } from '../shared/sim.ts';

/** Bot against bot, many times. Usage: npm run balance -- 200 [first seed] */
const N = Number(process.argv[2] ?? 200), FROM = Number(process.argv[3] ?? 0);
const wins = [0, 0, 0], reasons: Record<string, number> = {}, times: number[] = [], tricks: Record<string, number> = {};
let captures = 0, kills = 0;
for (let g = 0; g < N; g++) {
  let a = (g + FROM) * 7919 + 13;
  const rnd = () => { a = (a * 1103515245 + 12345) & 0x7fffffff; return a / 0x7fffffff; };
  const sim = new Sim(g + FROM + 1), bots = [new Bot(0, 'normal', rnd), new Bot(1, 'normal', rnd)];
  while (!sim.over) {
    sim.step(); if (sim.over) break;
    const order = sim.time * CFG.tick % 2 < 1 ? [0, 1] : [1, 0];
    for (const s of order as (0 | 1)[]) for (const o of bots[s].think(sim.view(s))) sim.order(s, o);
  }
  const r = sim.over!;
  wins[r.winner ?? 2]++; reasons[r.reason] = (reasons[r.reason] ?? 0) + 1; times.push(r.time);
  for (const t of r.tricks) tricks[t.kind] = (tricks[t.kind] ?? 0) + 1;
  captures += r.captures.length; kills += r.kills[0] + r.kills[1];
}
times.sort((x, y) => x - y);
const mmss = (t: number) => `${Math.floor(t / 60)}:${String(Math.round(t % 60)).padStart(2, '0')}`;
console.log(`mecze: ${N}`);
console.log(`wygrane: niebiescy ${((wins[0] / N) * 100).toFixed(1)}%, czerwoni ${((wins[1] / N) * 100).toFixed(1)}%, remisy ${((wins[2] / N) * 100).toFixed(1)}%`);
console.log(`czas: średnio ${mmss(times.reduce((x, y) => x + y, 0) / N)}, 10% ${mmss(times[Math.floor(N * 0.1)])}, mediana ${mmss(times[N >> 1])}, 90% ${mmss(times[Math.floor(N * 0.9)])}`);
console.log('zakończenia:', reasons); console.log('podstępy na mecz:', Object.fromEntries(Object.entries(tricks).map(([k, v]) => [k, +(v / N).toFixed(1)])));
console.log(`przejęcia na mecz: ${(captures / N).toFixed(1)}, straty na mecz: ${(kills / N).toFixed(1)}, przed 16:00: ${((times.filter((t) => t < 960).length / N) * 100).toFixed(0)}%`);
