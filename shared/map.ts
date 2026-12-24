import type { P, Side } from './types.ts';

/** The valley. Everything is symmetric under a 180 degree turn: (x, z) -> (-x, -z). */
export const W = 160, H = 120;
export const mirror = (p: P): P => ({ x: -p.x, z: -p.z });
export const dist = (a: P, b: P) => Math.hypot(a.x - b.x, a.z - b.z);

export const CASTLES: { x: number; z: number; rot: number }[] = [
  { x: -60, z: -40, rot: 0.86 }, { x: 60, z: 40, rot: 0.86 + Math.PI },
];
export const CASTLE_R = 10;
/** World point to castle space. The gate faces local +z. */
export function toCastle(side: Side, p: P): P {
  const c = CASTLES[side], dx = p.x - c.x, dz = p.z - c.z, s = Math.sin(c.rot), k = Math.cos(c.rot);
  return { x: dx * k - dz * s, z: dx * s + dz * k };
}
export function fromCastle(side: Side, p: P): P {
  const c = CASTLES[side], s = Math.sin(c.rot), k = Math.cos(c.rot);
  return { x: c.x + p.x * k + p.z * s, z: c.z - p.x * s + p.z * k };
}
export const inCastle = (side: Side, p: P) => { const l = toCastle(side, p); return Math.abs(l.x) < CASTLE_R && Math.abs(l.z) < CASTLE_R; };
export const gate = (side: Side, out = 13) => fromCastle(side, { x: 0, z: out });

export const HAMLETS: P[] = [{ x: -30, z: -25 }, { x: 0, z: 0 }, { x: 30, z: 25 }];
export interface House extends P { rot: number; w: number; d: number; kind: number; mill?: boolean }
const half: House[] = [
  { x: -39, z: -29, rot: 0.5, w: 7, d: 5.4, kind: 0 },
  { x: -31, z: -34.5, rot: -0.1, w: 7.4, d: 5.4, kind: 1 },
  { x: -34, z: -15, rot: 2.7, w: 6.6, d: 5.2, kind: 2 },
  { x: -7.2, z: 3.4, rot: 1.15, w: 6, d: 5, kind: 3 },
  { x: -25, z: 6.8, rot: 0.64, w: 6.4, d: 5.4, kind: 1, mill: true },
];
export const HOUSES: House[] = [...half, ...half.map((h) => ({ ...h, ...mirror(h), rot: h.rot + Math.PI }))];

/** River axis: u runs along the water, v across it. */
export const toUV = (p: P) => ({ u: 0.8 * p.x - 0.6 * p.z, v: 0.6 * p.x + 0.8 * p.z });
export const fromUV = (u: number, v: number): P => ({ x: 0.8 * u + 0.6 * v, z: -0.6 * u + 0.8 * v });
const bend = (u: number) => 5 * Math.sin(u / 18);
const split = (u: number) => (Math.abs(u) < 27 ? 17 * Math.cos((Math.PI * u) / 54) ** 2 : 0);
export const RIVER_W = 4.3;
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
const bridge = (u: number, v: number): Bridge => ({ ...fromUV(u, v), rot: Math.atan2(0.6, 0.8), len: 14, w: 4.6 });
export const BRIDGES: Bridge[] = [bridge(0, -17), bridge(0, 17), bridge(-42, bend(-42)), bridge(42, bend(42))];
/** Position along (l) and across (c) a bridge. */
export function onBridge(p: P, pad = 0): { b: Bridge; l: number; c: number } | null {
  for (const b of BRIDGES) {
    const dx = p.x - b.x, dz = p.z - b.z, l = dx * 0.6 + dz * 0.8, c = dx * 0.8 - dz * 0.6;
    if (Math.abs(l) < b.len / 2 + pad && Math.abs(c) < b.w / 2 + pad) return { b, l, c };
  }
  return null;
}

const F: (P & { r: number })[] = [
  { x: -12, z: -40, r: 13 }, { x: -61, z: 6, r: 14 }, { x: 16, z: -36, r: 10 }, { x: -20, z: -9.5, r: 6 }, { x: -48, z: 26, r: 8 },
];
export const FORESTS = [...F, ...F.map((f) => ({ ...mirror(f), r: f.r }))];
export const forestAt = (p: P) => FORESTS.findIndex((f) => dist(f, p) < f.r);

const b0 = BRIDGES[0], b2 = BRIDGES[2], b3 = BRIDGES[3];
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
  [gate(0, 6), gate(0, 14), { x: -38, z: -23 }, HAMLETS[0], { x: -20.5, z: -23.5 }, end(b0, -8), end(b0, 8), HAMLETS[1]],
  [{ x: -40, z: -23.5 }, { x: -44, z: -14 }, { x: -46, z: -2 }, { x: -43.5, z: 9 }, end(b2, -9), end(b2, 8), { x: -21, z: 34.5 }, { x: -6, z: 33 }, { x: 9, z: 28.5 }, { x: 21, z: 27.5 }, HAMLETS[2]],
  [HAMLETS[0], { x: -19, z: -27.5 }, { x: -6, z: -28.5 }, { x: 8, z: -32 }, { x: 22, z: -34 }, end(b3, -8), end(b3, 8)],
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

const L: P[] = [{ x: -45, z: -28 }, { x: -26, z: -28 }, { x: -48.6, z: -7 }, { x: -46.5, z: 13 }, { x: -13, z: -21 }, { x: -7, z: -31.6 }, { x: 21, z: -30.6 }, { x: -4.5, z: -8 }];
export const LAMPS: P[] = [...L, ...L.map(mirror)];

export function solid(p: P): boolean {
  if (Math.abs(p.x) > W / 2 - 3 || Math.abs(p.z) > H / 2 - 3) return true;
  if (onBridge(p, 0.2)) return !onBridge(p, -0.4) && bank(p) < 0.8;
  if (bank(p) < 0.6) return true;
  for (const s of [0, 1] as Side[]) {
    const l = toCastle(s, p), ax = Math.abs(l.x), az = Math.abs(l.z);
    if (ax < 11 && az < 11 && (ax > 8.4 || az > 8.4) && !(l.z > 0 && ax < 2)) return true;
    if (ax < 4.6 && l.z < -1.6 && l.z > -9) return true;
  }
  for (const h of HOUSES) {
    const dx = p.x - h.x, dz = p.z - h.z, s = Math.sin(h.rot), k = Math.cos(h.rot);
    if (Math.abs(dx * k - dz * s) < h.w / 2 + 0.7 && Math.abs(dx * s + dz * k) < h.d / 2 + 0.7) return true;
  }
  return false;
}
