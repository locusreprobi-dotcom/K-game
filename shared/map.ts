import type { P, Side } from './types.ts';

/** The valley. Everything is symmetric under a 180 degree turn: (x, z) -> (-x, -z). */
export const W = 384, H = 288;
export const mirror = (p: P): P => ({ x: -p.x, z: -p.z });
export const dist = (a: P, b: P) => { const x = a.x - b.x, z = a.z - b.z; return Math.sqrt(x * x + z * z); };

/** Castles are modelled 20 units wide and drawn at this scale. */
export const CASTLE_SCALE = 1.2;
export const CASTLES: { x: number; z: number; rot: number }[] = [
  { x: -116, z: -82, rot: 0.86 }, { x: 116, z: 82, rot: 0.86 + Math.PI },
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

/** Seven villages: one near each castle, the island, one farther out on each bank, and one at each far end of the river. */
export const HAMLETS: P[] = [{ x: -46, z: -64 }, { x: 0, z: 0 }, { x: 46, z: 64 }, { x: 34, z: -75 }, { x: -34, z: 75 }, { x: 94, z: -120 }, { x: -94, z: 120 }];
/** Wheat fields (rectangles, `w` along local x) and forests (circles). */
export interface Site extends P { r: number; kind: 'field' | 'forest'; rich: boolean; w: number; d: number; rot: number }
const field = (x: number, z: number, w: number, d: number, rot: number, rich: boolean): Site => ({ x, z, w, d, rot, r: Math.hypot(w, d) / 2, kind: 'field', rich });
const near = field(-121, -32, 19, 15, 0.12, false), rich = field(3, -55, 19, 12, -0.1, true), far = field(60, -128, 19, 12, 0.08, true);
export const FIELDS: Site[] = [near, rich, { ...near, ...mirror(near) }, { ...rich, ...mirror(rich) }, far, { ...far, ...mirror(far) }];
/** Is a point inside a site, or within `pad` metres of it? */
export function inSite(q: Site, p: P, pad = 0): boolean {
  if (q.kind === 'forest') return dist(q, p) < q.r + pad;
  const dx = p.x - q.x, dz = p.z - q.z, s = Math.sin(q.rot), k = Math.cos(q.rot); return Math.abs(dx * k - dz * s) < q.w / 2 + pad && Math.abs(dx * s + dz * k) < q.d / 2 + pad;
}
/** Old stone circles, just to look at. */
export const RUINS: P[] = [{ x: -68, z: -96 }, { x: 68, z: 96 }];

export interface House extends P { rot: number; w: number; d: number; kind: number; mill?: 'water' | 'wind' }
/** A house of the village around `c`, facing its flag. */
const round = (c: P, deg: number, r: number, kind: number): House => { const a = (deg * Math.PI) / 180, x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r; return { x, z, rot: Math.atan2(c.x - x, c.z - z), w: 6.6, d: 5.2, kind }; };
/** Radius of the ground that belongs to each village. */
export const VILLAGE_R = [17, 16, 17, 15, 15, 15, 15];
const half: House[] = [
  round(HAMLETS[0], -44, 12.2, 1), round(HAMLETS[0], -90, 12.4, 3), round(HAMLETS[0], -137, 12.2, 1), round(HAMLETS[0], 117, 12, 3),
  round(HAMLETS[1], -65, 12.6, 1), round(HAMLETS[1], -9, 12.6, 3),
  round(HAMLETS[3], -62, 10.6, 3), round(HAMLETS[3], -118, 10.6, 1), round(HAMLETS[3], 100, 10.6, 1),
  round(HAMLETS[5], -52, 10.6, 1), round(HAMLETS[5], -112, 10.6, 3), round(HAMLETS[5], 108, 10.6, 3),
  { x: -46.5, z: 6.7, rot: -2.5, w: 6.6, d: 5.6, kind: 1, mill: 'water' },
  { x: -134, z: -48, rot: 0.9, w: 5, d: 5, kind: 2, mill: 'wind' },
];
export const HOUSES: House[] = [...half, ...half.map((h) => ({ ...h, ...mirror(h), rot: h.rot + Math.PI }))];

/** River axis: u runs along the water, v across it. */
export const toUV = (p: P) => ({ u: 0.8 * p.x - 0.6 * p.z, v: 0.6 * p.x + 0.8 * p.z });
export const fromUV = (u: number, v: number): P => ({ x: 0.8 * u + 0.6 * v, z: -0.6 * u + 0.8 * v });
const bend = (u: number) => 9 * Math.sin(u / 32);
const split = (u: number) => (Math.abs(u) < 50 ? 30 * Math.cos((Math.PI * u) / 100) ** 2 : 0);
export const RIVER_W = 5.6;
/** Distance to the river bank: negative means water. */
export function bank(p: P): number {
  const { u, v } = toUV(p);
  let d = Infinity;
  for (let k = -3; k <= 3; k++) {
    const uu = u + k * 2, b = bend(uu), w = split(uu);
    d = Math.min(d, Math.hypot(uu - u, v - b - w), Math.hypot(uu - u, v - b + w));
  }
  return d - RIVER_W;
}
export interface Bridge extends P { rot: number; len: number; w: number }
const bridge = (u: number, v: number): Bridge => ({ ...fromUV(u, v), rot: Math.atan2(0.6, 0.8), len: 17, w: 6 });
export const BRIDGES: Bridge[] = [bridge(0, -30), bridge(0, 30), bridge(-82, bend(-82)), bridge(82, bend(82)), bridge(-150, bend(-150)), bridge(150, bend(150))];
/** Position along (l) and across (c) a bridge. */
export function onBridge(p: P, pad = 0): { b: Bridge; l: number; c: number } | null {
  for (const b of BRIDGES) {
    const dx = p.x - b.x, dz = p.z - b.z, l = dx * 0.6 + dz * 0.8, c = dx * 0.8 - dz * 0.6;
    if (Math.abs(l) < b.len / 2 + pad && Math.abs(c) < b.w / 2 + pad) return { b, l, c };
  }
  return null;
}

/** Regions of the valley. They differ in looks only, so both sides play the same map. */
export type Biome = 'meadow' | 'snow' | 'desert' | 'swamp' | 'autumn' | 'blossom' | 'heath';
const LANDS: (P & { b: Biome })[] = [
  { x: -96, z: -66, b: 'meadow' }, { x: -38, z: -58, b: 'meadow' }, { x: -106, z: 6, b: 'autumn' }, { x: -70, z: 18, b: 'autumn' }, { x: 0, z: 0, b: 'blossom' }, { x: 24, z: -36, b: 'blossom' }, { x: -24, z: 38, b: 'blossom' },
  { x: 40, z: -84, b: 'snow' }, { x: 84, z: -92, b: 'snow' }, { x: 126, z: -70, b: 'snow' }, { x: 100, z: 62, b: 'desert' }, { x: 106, z: 4, b: 'desert' }, { x: 60, z: 20, b: 'desert' }, { x: 48, z: 70, b: 'desert' }, { x: -44, z: 84, b: 'swamp' }, { x: -100, z: 76, b: 'swamp' }, { x: 6, z: 84, b: 'autumn' },
  // The outer ring.
  { x: -160, z: -118, b: 'heath' }, { x: -172, z: -60, b: 'heath' }, { x: -64, z: -128, b: 'heath' }, { x: 14, z: -126, b: 'snow' }, { x: 96, z: -124, b: 'snow' }, { x: 164, z: -110, b: 'snow' }, { x: 168, z: -40, b: 'heath' },
  { x: 166, z: 30, b: 'desert' }, { x: 160, z: 112, b: 'desert' }, { x: 64, z: 126, b: 'blossom' }, { x: -20, z: 126, b: 'autumn' }, { x: -96, z: 124, b: 'swamp' }, { x: -164, z: 104, b: 'swamp' }, { x: -168, z: 34, b: 'autumn' }, { x: -168, z: -10, b: 'meadow' },
];
/** The land at a point, with wavy borders. */
export function biomeAt(p: P): Biome {
  const q = { x: p.x + 9 * Math.sin(p.z * 0.085) + 3 * Math.sin(p.z * 0.31), z: p.z + 9 * Math.sin(p.x * 0.077 + 1) + 3 * Math.sin(p.x * 0.29) }; let best: Biome = 'meadow', d = Infinity;
  for (const l of LANDS) { const e = (l.x - q.x) ** 2 + (l.z - q.z) ** 2; if (e < d) { d = e; best = l.b; } } return best;
}
export type Grove = 'oak' | 'autumn' | 'birch' | 'blossom' | 'snow' | 'palm' | 'dead' | 'pine';
export interface Forest extends P { r: number; grove: Grove }
const F: (P & { r: number })[] = [
  { x: -128, z: 24, r: 13 }, { x: -80, z: -12, r: 14 }, { x: -14, z: -93, r: 11 }, { x: 80, z: -92, r: 14 }, { x: 28, z: -42, r: 11 }, { x: -126, z: 64, r: 12 },
  { x: -160, z: -22, r: 14 }, { x: -62, z: -126, r: 13 }, { x: 18, z: -124, r: 12 }, { x: -160, z: -92, r: 13 },
];
const G: [Grove, Grove][] = [['birch', 'palm'], ['autumn', 'palm'], ['oak', 'autumn'], ['snow', 'dead'], ['blossom', 'blossom'], ['dead', 'snow'], ['oak', 'palm'], ['pine', 'blossom'], ['snow', 'autumn'], ['pine', 'palm']];
export const FORESTS: Forest[] = [...F.map((f, i) => ({ ...f, grove: G[i][0] })), ...F.map((f, i) => ({ ...mirror(f), r: f.r, grove: G[i][1] }))];
export const forestAt = (p: P) => FORESTS.findIndex((f) => dist(f, p) < f.r);
/** The handiest forest for each side, as an index into SITES. */
export const NEAR_WOOD = [FIELDS.length + 1, FIELDS.length + F.length + 1] as const;
/** Everything that can be worked: fields first, then forests. */
export const SITES: Site[] = [...FIELDS, ...FORESTS.map((f): Site => ({ x: f.x, z: f.z, r: f.r, kind: 'forest', rich: false, w: 0, d: 0, rot: 0 }))];

const b0 = BRIDGES[0], b2 = BRIDGES[2], b4 = BRIDGES[4];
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
  [gate(0, 6), gate(0, 14), HOMES[0], { x: -70, z: -60 }, HAMLETS[0], { x: -38, z: -50 }, end(b0, -10), end(b0, 10), { x: -8, z: -11 }, HAMLETS[1]],
  [HOMES[0], { x: -101, z: -46 }, { x: -103, z: -18 }, { x: -103, z: 6 }, { x: -93, z: 27 }, end(b2, -11), end(b2, 10), { x: -52, z: 67 }, HAMLETS[4]],
  [HAMLETS[0], { x: -28, z: -69 }, { x: -8, z: -73 }, { x: 14, z: -77 }, HAMLETS[3]],
  [HAMLETS[3], { x: 50, z: -80 }, { x: 60, z: -106 }, { x: 78, z: -117 }, HAMLETS[5]],
  [{ x: -93, z: 27 }, { x: -106, z: 42 }, { x: -126, z: 45 }, { x: -145, z: 54 }, { x: -148, z: 74 }, { x: -136, z: 87 }, end(b4, -11), end(b4, 10), HAMLETS[6]],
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

/** A lamp every now and then beside the roads. */
const L: P[] = [];
for (const road of roads) for (let i = 9; i < road.length - 3; i += 11) { const a = road[i], b = road[i + 1], d = dist(a, b) || 1, s = i % 2 ? 3.3 : -3.3, p = { x: a.x + ((b.z - a.z) / d) * s, z: a.z - ((b.x - a.x) / d) * s }; if (bank(p) > 2 && dist(p, HOMES[0]) > 9 && !FIELDS.some((q) => inSite(q, p, 1)) && GATES.every((g) => dist(g, p) > 5) && roadDist(p) > 2.6 && [...L, ...L.map(mirror)].every((l) => dist(l, p) > 9)) L.push(p); }
export const LAMPS: P[] = [...L, ...L.map(mirror)];

/** Places with a story. The first four are shrines, the last two are dens of trolls. */
export type Wonder = 'oak' | 'pyramid' | 'dragon' | 'beacon' | 'hut' | 'ice';
export const WONDERS: (P & { kind: Wonder })[] = [{ x: -76, z: -36, kind: 'oak' }, { x: 76, z: 36, kind: 'pyramid' }, { x: 128, z: -127, kind: 'dragon' }, { x: -128, z: 127, kind: 'beacon' }, { x: -104, z: 56, kind: 'hut' }, { x: 104, z: -56, kind: 'ice' }];
export const SHRINES: P[] = WONDERS.slice(0, 4);
export const DENS: P[] = [{ x: -96, z: 60 }, { x: 96, z: -60 }];
/** Wolves live here, three to a pack. */
export const PACKS: P[] = [{ x: 6, z: -97 }, { x: -6, z: 97 }, { x: -130, z: -2 }, { x: 130, z: 2 }, { x: 162, z: -92 }, { x: -162, z: 92 }];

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
  for (const q of WONDERS) if (dist(q, p) < 4.6) return true;
  for (const q of RUINS) if (dist(q, p) > 5 && dist(q, p) < 7 && Math.sin(Math.atan2(p.z - q.z, p.x - q.x) * 8) > 0.35) return true;
  for (const h of HOUSES) {
    const dx = p.x - h.x, dz = p.z - h.z, s = Math.sin(h.rot), k = Math.cos(h.rot);
    if (Math.abs(dx * k - dz * s) < h.w / 2 + 0.7 && Math.abs(dx * s + dz * k) < h.d / 2 + 0.7) return true;
  }
  return false;
}
