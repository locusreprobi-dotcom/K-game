import type { P, Side } from './types.ts';

/** The valley. Everything is symmetric under a 180 degree turn: (x, z) -> (-x, -z). */
export const W = 216, H = 162;
export const mirror = (p: P): P => ({ x: -p.x, z: -p.z });
export const dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.z - b.z);

/** Castles are modelled 20 units wide and drawn at this scale. */
export const CASTLE_SCALE = 1.2;
export const CASTLES: { x: number; z: number; rot: number }[] = [
  { x: -86, z: -60, rot: 0.86 }, { x: 86, z: 60, rot: 0.86 + Math.PI },
];
export const CASTLE_R = 10;
/** World point to castle space. The gate faces local +z. */
export function toCastle(side: Side, p: P): P {
  const c = CASTLES[side], dx = (p.x - c.x) / CASTLE_SCALE, dz = (p.z - c.z) / CASTLE_SCALE, s = Math.sin(c.rot), k = Math.cos(c.rot);
  return { x: dx * k - dz * s, z: dx * s + dz * k };
}
export function fromCastle(side: Side, p: P): P {
  const c = CASTLES[side], s = Math.sin(c.rot), k = Math.cos(c.rot);
  return { x: c.x + (p.x * k + p.z * s) * CASTLE_SCALE, z: c.z + (p.z * k - p.x * s) * CASTLE_SCALE };
}
export const inCastle = (side: Side, p: P) => { const l = toCastle(side, p); return Math.abs(l.x) < CASTLE_R && Math.abs(l.z) < CASTLE_R; };
export const gate = (side: Side, out = 13) => fromCastle(side, { x: 0, z: out });
/** The green in front of each castle: matches start here, and nobody can be attacked here early on. */
export const HOME_R = 14;
export const HOMES: P[] = [gate(0, 24), gate(1, 24)];
export const isHome = (side: Side, p: P) => dist(HOMES[side], p) < HOME_R || inCastle(side, p);

export const HAMLETS: P[] = [{ x: -28, z: -50 }, { x: 0, z: 0 }, { x: 28, z: 50 }];
/** Wheat fields: a safe one near each castle, and a rich one far out that both sides can reach. */
export interface Site extends P { r: number; kind: 'field' | 'forest'; rich: boolean }
const near: Site = { x: -84, z: -12, r: 9, kind: 'field', rich: false }, rich: Site = { x: 27, z: -64, r: 7.5, kind: 'field', rich: true };
export const FIELDS: Site[] = [near, rich, { ...near, ...mirror(near) }, { ...rich, ...mirror(rich) }];
/** Old stone circles, just to look at. */
export const RUINS: P[] = [{ x: -84, z: 42 }, { x: 84, z: -42 }];

export interface House extends P { rot: number; w: number; d: number; kind: number; mill?: 'water' | 'wind' }
/** A house of the village around `c`, facing its flag. */
const round = (c: P, deg: number, r: number, kind: number): House => { const a = (deg * Math.PI) / 180, x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r; return { x, z, rot: Math.atan2(c.x - x, c.z - z), w: 6.6, d: 5.2, kind }; };
/** Radius of the ground that belongs to each village. */
export const VILLAGE_R = [17, 13.5, 17];
const half: House[] = [
  round(HAMLETS[0], -44, 12.2, 1), round(HAMLETS[0], -90, 12.4, 3), round(HAMLETS[0], -137, 12.2, 1), round(HAMLETS[0], 117, 12, 3),
  { x: 6.3, z: -9.1, rot: -0.6, w: 6, d: 5, kind: 1 }, { x: 13.2, z: -1.8, rot: -1.43, w: 6, d: 5, kind: 3 },
  { x: -37.5, z: 1.5, rot: -2.5, w: 6.6, d: 5.6, kind: 1, mill: 'water' },
  { x: -97, z: -19, rot: 0.9, w: 5, d: 5, kind: 2, mill: 'wind' },
];
export const HOUSES: House[] = [...half, ...half.map((h) => ({ ...h, ...mirror(h), rot: h.rot + Math.PI }))];

/** River axis: u runs along the water, v across it. */
export const toUV = (p: P) => ({ u: 0.8 * p.x - 0.6 * p.z, v: 0.6 * p.x + 0.8 * p.z });
export const fromUV = (u: number, v: number): P => ({ x: 0.8 * u + 0.6 * v, z: -0.6 * u + 0.8 * v });
const bend = (u: number) => 7 * Math.sin(u / 24);
const split = (u: number) => (Math.abs(u) < 38 ? 24 * Math.cos((Math.PI * u) / 76) ** 2 : 0);
export const RIVER_W = 4.8;
/** Distance to the river bank: negative means water. */
export function bank(p: P): number {
  const { u, v } = toUV(p);
  let d = Infinity;
  for (let k = -3; k <= 3; k++) {
    const uu = u + k * 1.6, b = bend(uu), w = split(uu);
    d = Math.min(d, Math.hypot(uu - u, v - b - w), Math.hypot(uu - u, v - b + w));
  }
  return d - RIVER_W;
}
export interface Bridge extends P { rot: number; len: number; w: number }
const bridge = (u: number, v: number): Bridge => ({ ...fromUV(u, v), rot: Math.atan2(0.6, 0.8), len: 15, w: 5.4 });
export const BRIDGES: Bridge[] = [bridge(0, -24), bridge(0, 24), bridge(-62, bend(-62)), bridge(62, bend(62))];
/** Position along (l) and across (c) a bridge. */
export function onBridge(p: P, pad = 0): { b: Bridge; l: number; c: number } | null {
  for (const b of BRIDGES) {
    const dx = p.x - b.x, dz = p.z - b.z, l = dx * 0.6 + dz * 0.8, c = dx * 0.8 - dz * 0.6;
    if (Math.abs(l) < b.len / 2 + pad && Math.abs(c) < b.w / 2 + pad) return { b, l, c };
  }
  return null;
}

export type Grove = 'pine' | 'oak' | 'autumn' | 'birch' | 'blossom';
export interface Forest extends P { r: number; grove: Grove }
const F: (P & { r: number })[] = [
  { x: -98, z: 20, r: 12 }, { x: -58, z: -8, r: 12 }, { x: 0, z: -66, r: 10 }, { x: 52, z: -66, r: 12 }, { x: 18, z: -36, r: 9 },
];
const G: [Grove, Grove][] = [['pine', 'birch'], ['autumn', 'pine'], ['birch', 'oak'], ['oak', 'autumn'], ['blossom', 'blossom']];
export const FORESTS: Forest[] = [...F.map((f, i) => ({ ...f, grove: G[i][0] })), ...F.map((f, i) => ({ ...mirror(f), r: f.r, grove: G[i][1] }))];
export const forestAt = (p: P) => FORESTS.findIndex((f) => dist(f, p) < f.r);
/** Everything that can be worked: fields first, then forests. */
export const SITES: Site[] = [...FIELDS, ...FORESTS.map((f): Site => ({ x: f.x, z: f.z, r: f.r, kind: 'forest', rich: false }))];

const b0 = BRIDGES[0], b2 = BRIDGES[2];
/** Point on a bridge axis, `l` metres from its middle. */
const end = (b: Bridge, l: number): P => ({ x: b.x + 0.6 * l, z: b.z + 0.8 * l });
/** Rounds a polyline with a Catmull-Rom curve. */
function curve(p: P[]): P[] {
  const out: P[] = [];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)], n = Math.max(2, Math.round(dist(b, c) / 2.5));
    for (let k = 0; k < n; k++) { const t = k / n, f = (w: number, x: number, y: number, z: number) => 0.5 * (2 * x + (y - w) * t + (2 * w - 5 * x + 4 * y - z) * t * t + (3 * x - w - 3 * y + z) * t * t * t); out.push({ x: f(a.x, b.x, c.x, d.x), z: f(a.z, b.z, c.z, d.z) }); }
  }
  out.push(p[p.length - 1]); return out;
}
const roads: P[][] = [
  [gate(0, 6), gate(0, 14), HOMES[0], { x: -48, z: -46 }, HAMLETS[0], { x: -22, z: -38 }, end(b0, -9), end(b0, 9), { x: -6, z: -8 }, HAMLETS[1]],
  [HOMES[0], { x: -70, z: -28 }, { x: -77, z: -10 }, { x: -78, z: 6 }, { x: -70, z: 20 }, end(b2, -10), end(b2, 9), { x: -40, z: 52 }, { x: -27, z: 57 }],
  [HAMLETS[0], { x: -12, z: -51 }, { x: 8, z: -52 }, { x: 25, z: -57 }],
].map(curve);
export const ROADS: P[][] = [...roads, ...roads.map((r) => r.map(mirror))];
export function roadDist(p: P): number {
  let d = Infinity;
  for (const r of ROADS) for (let i = 1; i < r.length; i++) {
    const a = r[i - 1], b = r[i], vx = b.x - a.x, vz = b.z - a.z;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.z - a.z) * vz) / (vx * vx + vz * vz)));
    d = Math.min(d, Math.hypot(p.x - a.x - t * vx, p.z - a.z - t * vz));
  }
  return d;
}

/** Where roads enter a village. */
export const GATES: (P & { hamlet: number; rot: number })[] = [];
HAMLETS.forEach((h, k) => {
  for (const road of ROADS) for (let i = 1; i < road.length; i++) {
    const a = road[i - 1], b = road[i], da = dist(a, h) - VILLAGE_R[k], db = dist(b, h) - VILLAGE_R[k]; if (da * db > 0) continue;
    const t = da / (da - db || 1), p = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
    if (GATES.every((g) => dist(g, p) > 5)) GATES.push({ ...p, hamlet: k, rot: Math.atan2(p.x - h.x, p.z - h.z) });
  }
});
/** The low wall around the two villages on dry land. */
const wall = (p: P) => HAMLETS.some((h, k) => k !== 1 && Math.abs(dist(h, p) - VILLAGE_R[k]) < 0.75) && GATES.every((g) => dist(g, p) > 3.4);
export const villageAt = (p: P) => HAMLETS.findIndex((h, k) => dist(h, p) < VILLAGE_R[k]);

const L: P[] = [{ x: -52, z: -41.5 }, { x: -37, z: -45 }, { x: -20, z: -46 }, { x: -70, z: -17 }, { x: -73, z: 6 }, { x: -24.5, z: -25 }, { x: 4, z: -47.500 }, { x: -7, z: -4 }];
export const LAMPS: P[] = [...L, ...L.map(mirror)];

export function solid(p: P): boolean {
  if (Math.abs(p.x) > W / 2 - 4 || Math.abs(p.z) > H / 2 - 4) return true;
  if (onBridge(p, 0.2)) return !onBridge(p, -0.4) && bank(p) < 0.8;
  if (bank(p) < 0.6) return true;
  for (const s of [0, 1] as Side[]) {
    const l = toCastle(s, p), ax = Math.abs(l.x), az = Math.abs(l.z);
    if (ax < 11 && az < 11 && (ax > 8.4 || az > 8.4) && !(l.z > 0 && ax < 2)) return true;
    if (ax < 4.8 && l.z < -1.5 && l.z > -9) return true;
  }
  if (wall(p)) return true;
  for (const q of RUINS) if (dist(q, p) > 5 && dist(q, p) < 7 && Math.sin(Math.atan2(p.z - q.z, p.x - q.x) * 8) > 0.35) return true;
  for (const h of HOUSES) {
    const dx = p.x - h.x, dz = p.z - h.z, s = Math.sin(h.rot), k = Math.cos(h.rot);
    if (Math.abs(dx * k - dz * s) < h.w / 2 + 0.7 && Math.abs(dx * s + dz * k) < h.d / 2 + 0.7) return true;
  }
  return false;
}
