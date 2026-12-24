import { H, HOMES, W, solid } from './map.ts';
import type { P } from './types.ts';

/** A* on a one metre grid, then straightened by line of walk. */
const N = W * H;
const grid = new Uint8Array(N);
for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) grid[j * W + i] = solid({ x: i - W / 2 + 0.5, z: j - H / 2 + 0.5 }) ? 1 : 0;
const ci = (x: number) => Math.max(0, Math.min(W - 1, Math.floor(x + W / 2)));
const cj = (z: number) => Math.max(0, Math.min(H - 1, Math.floor(z + H / 2)));
const at = (i: number, j: number): P => ({ x: i - W / 2 + 0.5, z: j - H / 2 + 0.5 });
// Pockets that nobody can walk into count as solid, so that no work is ever ordered there.
{
  const open = new Uint8Array(N), todo = [cj(HOMES[0].z) * W + ci(HOMES[0].x)]; open[todo[0]] = 1;
  while (todo.length) { const c = todo.pop()!; for (const d of [-1, 1, -W, W]) { const n = c + d; if (n >= 0 && n < N && !grid[n] && !open[n]) { open[n] = 1; todo.push(n); } } }
  for (let c = 0; c < N; c++) if (!open[c]) grid[c] = 1;
}
export const blocked = (p: P) => grid[cj(p.z) * W + ci(p.x)] === 1;

/** Closest walkable point, searched in growing rings. */
export function nearestFree(p: P): P {
  if (!blocked(p)) return { x: p.x, z: p.z };
  const i0 = ci(p.x), j0 = cj(p.z);
  for (let r = 1; r < 40; r++) {
    let best: P | null = null, bd = Infinity;
    for (let j = j0 - r; j <= j0 + r; j++) for (let i = i0 - r; i <= i0 + r; i++) {
      if (Math.max(Math.abs(i - i0), Math.abs(j - j0)) !== r || i < 0 || j < 0 || i >= W || j >= H || grid[j * W + i]) continue;
      const q = at(i, j), d = Math.hypot(q.x - p.x, q.z - p.z);
      if (d < bd) { bd = d; best = q; }
    }
    if (best) return best;
  }
  return { x: 0, z: 0 };
}

/** Walls built during a match: a bit for each side. Whoever is not the owner has to break through. */
export const newFence = () => new Uint8Array(N);
export const cell = (p: P) => cj(p.z) * W + ci(p.x);
export function clear(a: P, b: P, fence?: Uint8Array, bit = 0): boolean {
  const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.35);
  for (let k = 1; k <= n; k++) { const c = cell({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n }); if (grid[c] || (fence && fence[c] & bit)) return false; }
  return true;
}

const g = new Float32Array(N), from = new Int32Array(N), mark = new Uint32Array(N), shut = new Uint32Array(N);
let stamp = 0;
export function findPath(a: P, goal: P, fence?: Uint8Array, bit = 0): P[] {
  const b = nearestFree(goal), s = nearestFree(a);
  if (clear(s, b, fence, bit)) return [b];
  stamp++;
  const S = cj(s.z) * W + ci(s.x), T = cj(b.z) * W + ci(b.x), ti = T % W, tj = (T / W) | 0;
  const hk: number[] = [], hv: number[] = [];
  const push = (f: number, v: number) => {
    let i = hk.length; hk.push(f); hv.push(v);
    while (i > 0) { const q = (i - 1) >> 1; if (hk[q] <= f) break; hk[i] = hk[q]; hv[i] = hv[q]; i = q; }
    hk[i] = f; hv[i] = v;
  };
  const pop = () => {
    const top = hv[0], f = hk.pop()!, v = hv.pop()!, n = hk.length;
    if (n) {
      let i = 0;
      for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && hk[c + 1] < hk[c]) c++; if (hk[c] >= f) break; hk[i] = hk[c]; hv[i] = hv[c]; i = c; }
      hk[i] = f; hv[i] = v;
    }
    return top;
  };
  const h = (c: number) => { const dx = Math.abs((c % W) - ti), dy = Math.abs(((c / W) | 0) - tj); return Math.max(dx, dy) + 0.414 * Math.min(dx, dy); };
  g[S] = 0; mark[S] = stamp; from[S] = -1; push(h(S) * 1.25, S);
  while (hk.length) {
    const c = pop();
    if (c === T) break;
    if (shut[c] === stamp) continue;
    shut[c] = stamp;
    const i = c % W, j = (c / W) | 0;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if (!di && !dj) continue;
      const x = i + di, y = j + dj;
      if (x < 0 || y < 0 || x >= W || y >= H) continue;
      const n = y * W + x;
      if (grid[n] || shut[n] === stamp || (di && dj && (grid[j * W + x] || grid[y * W + i]))) continue;
      const ng = g[c] + (di && dj ? 1.414 : 1) + (fence && fence[n] & bit ? 16 : 0);
      if (mark[n] !== stamp || ng < g[n]) { mark[n] = stamp; g[n] = ng; from[n] = c; push(ng + h(n) * 1.25, n); }
    }
  }
  if (mark[T] !== stamp) return [];
  const raw: P[] = [b];
  for (let c = from[T]; c >= 0 && c !== S; c = from[c]) raw.push(at(c % W, (c / W) | 0));
  raw.reverse();
  const out: P[] = [];
  let cur = s, k = 0;
  while (k < raw.length) {
    let n = Math.min(raw.length - 1, k + 60);
    while (n > k && !clear(cur, raw[n], fence, bit)) n--;
    out.push(raw[n]); cur = raw[n]; k = n + 1;
  }
  return out;
}
