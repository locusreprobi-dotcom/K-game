import * as THREE from 'three';
import { OPEN, GRANARIES, ROCKS, CASTLES, DENS, PACKS, WONDERS, FORESTS, H, HAMLETS, HOMES, HOUSES, LAMPS, RUINS, FIELDS, VILLAGE_R, W, bank, biomeAt, dist, inSite, onBridge, roadDist, type Biome } from '../../../shared/map.ts';
import { CURIOS } from './curios.ts';
import type { Glow } from './buildings.ts';
import type { Footprint } from './details.ts';
import { C, Geo, duskify, glowMat, rng, solidMat } from './geo.ts';
import { paintGround, groundTexture } from './ground.ts';
import { GROVE, LAND } from './theme.ts';
import { height } from './terrain.ts';
import { shore } from './coast.ts';

/**
 * A crown of overlapping lumps [radius, x, y, z]. Faces buried inside a neighbour are left out, the light falls off towards
 * the bottom of the whole crown, and loose leaves break the outline.
 */
/** While this is set, crowns are built from fewer faces, for trees seen from far away. */
let coarse = false;
export function crown(g: Geo, r: () => number, balls: number[][], tone: string, o: { squash?: number; rough?: number; leaves?: number; low?: number } = {}) {
  const sq = o.squash ?? 0.88, y0 = Math.min(...balls.map((b) => b[2] - b[0] * sq)), y1 = Math.max(...balls.map((b) => b[2] + b[0] * sq)), light = (y: number, k = 1) => { const t = (y - y0) / (y1 - y0); return ((o.low ?? 0.56) + 0.56 * t) * k; };
  balls.forEach(([R, x, y, z], n) => {
    const t = new Geo(Math.floor(r() * 1e6)); t.lump(R, '#ffffff', x, y, z, o.rough ?? 0.1, (R > 0.95 ? 2 : 1) - (coarse ? 1 : 0), sq, 0); const p = t.pos;
    for (let i = 0; i < p.length; i += 9) {
      const c = [0, 1, 2].map((k) => (p[i + k] + p[i + 3 + k] + p[i + 6 + k]) / 3); if (balls.some((b, m) => m !== n && Math.hypot(c[0] - b[1], (c[1] - b[2]) / sq, c[2] - b[3]) < b[0] * 0.86)) continue;
      const v = [p.slice(i, i + 3), p.slice(i + 3, i + 6), p.slice(i + 6, i + 9)], k = light(c[1], 0.92 + r() * 0.16); g.tri(v[0], v[1], v[2], tone, k);
      if (R > 0.6 && r() < (o.leaves ?? 0.16) && !coarse) { const d = [c[0] - x, (c[1] - y) * 0.6, c[2] - z], L = Math.hypot(d[0], d[1], d[2]) || 1, e = 0.26 + r() * 0.2; g.tri(v[0].map((q, a) => c[a] + (q - c[a]) * 0.62), v[1].map((q, a) => c[a] + (q - c[a]) * 0.62), c.map((q, a) => q + (d[a] / L) * e), tone, k * 1.1); }
    }
  });
}
/** Trunk with spreading roots. */
function trunk(g: Geo, r: () => number, path: number[][], bark: string, roots = 5) { g.loft(path, 7, bark, undefined, 0.1); const w = path[0][3]; for (let i = 0; i < roots; i++) { const a = (i / roots) * 6.283 + r() * 0.6, c = Math.cos(a), s = Math.sin(a); g.loft([[c * w * 0.4, 0.55, s * w * 0.4, w * 0.4], [c * w * 1.15, 0.16, s * w * 1.15, w * 0.3], [c * w * 1.9, -0.06, s * w * 1.9, w * 0.12]], 5, bark, undefined, 0.1); } }

function pine(seed: number, tall: number) {
  const g = new Geo(seed), r = rng(seed), tiers = 6, n = 8; trunk(g, r, [[0, -0.1, 0, 0.36], [0.03, 0.8, 0, 0.27], [0, 1.9, 0.02, 0.22]], C.timberDark, 4);
  for (let t = 0; t < tiers; t++) {
    // Every tier is a skirt of branches that droop at the tips.
    const f = t / (tiers - 1), y = 1.15 + f * tall * 0.68, h = tall * (0.33 - f * 0.05), R = 2.2 * (1 - f * 0.74), tip = [(r() - 0.5) * 0.1, y + h, (r() - 0.5) * 0.1], off = r() * 6, col = ['#294d47', '#2f574f', '#366257', '#3e6d5f', '#477867', '#518570'][t];
    const p = Array.from({ length: 2 * n }, (_, k) => { const a = off + (k / (2 * n)) * Math.PI * 2, q = k % 2 ? 0.7 : 0.94 + r() * 0.2; return [Math.cos(a) * R * q, y + (k % 2 ? 0.2 : -0.24 - r() * 0.2), Math.sin(a) * R * q]; });
    for (let i = 0; i < 2 * n; i++) { const a = p[i], b = p[(i + 1) % (2 * n)], m = [a, b].map(([x, , z]) => [x * 0.5, 0, z * 0.5]), k = 0.86 + r() * 0.24, ya = y + h * 0.44, ua = [m[0][0], ya + (i % 2 ? -0.05 : 0.07), m[0][2]], ub = [m[1][0], ya + (i % 2 ? 0.07 : -0.05), m[1][2]]; g.tri(tip, ub, ua, col, k * 1.18); g.quad(ua, ub, b, a, col, k * (i % 2 ? 0.9 : 1)); g.tri(a, b, [0, y + 0.5, 0], '#1b3436'); }
  }
  g.cone(0.1, 0.5, 4, '#5f9478', 0, 1.15 + tall * 0.68 + tall * 0.28 + 0.12, 0); for (let i = 0; i < 5; i++) { const a = r() * 6.28; g.cone(0.09, 0.3, 5, '#7a5a40', Math.cos(a) * 0.95, 2 + r() * tall * 0.3, Math.sin(a) * 0.95, [Math.PI, 0, 0]); }
  return g.build();
}
function oak(seed: number, tone: string, bark = C.timber) {
  const g = new Geo(seed), r = rng(seed), j = () => (r() - 0.5) * 0.5; trunk(g, r, [[0, -0.1, 0, 0.44], [0.04, 0.7, 0, 0.33], [-0.03, 1.7, 0.03, 0.28], [0.05, 3, 0, 0.24], [0, 3.9, 0, 0.12]], bark);
  for (const [x, z] of [[1.05, 0.25], [-1.05, 0.15], [0.1, -0.95], [-0.05, 0.95]]) g.loft([[0, 1.95 + r() * 0.3, 0, 0.17], [x * 0.55, 2.65, z * 0.55, 0.13], [x * 1.1, 3.4, z * 1.1, 0.08]], 5, bark, undefined, 0.1);
  crown(g, r, [[1.75, 0, 4.4, 0], [1.25, 1.4 + j() * 0.4, 3.65, 0.4 + j()], [1.2, -1.35, 3.7 + j() * 0.5, 0.3 + j()], [1.1, 0.15, 3.5, 1.25], [1.1, 0.75, 5.3 + j(), -0.35], [1.0, -0.75, 5.15 + j(), 0.2], [1.12, 0, 3.75, -1.3], [0.8, 1.35, 4.75, -0.55], [0.7, -1.5, 4.65, -0.6], [0.62, 0.05, 6.05 + j() * 0.4, 0.1]], tone);
  return g.build();
}
/** Slim, light and golden. */
function birch(seed: number, tone: string) {
  const g = new Geo(seed), r = rng(seed); g.loft([[0, -0.1, 0, 0.27], [0.03, 0.5, 0, 0.2], [-0.04, 2.2, 0.03, 0.16], [0.05, 4.2, 0, 0.12], [0.08, 6, 0, 0.05]], 7, '#ece6dc', undefined, 0.05); g.cyl(0.24, 0.31, 0.3, 7, '#4a4244', 0, 0.05, 0);
  for (let i = 0; i < 13; i++) { const a = r() * 6.283, y = 0.45 + i * 0.29; g.at(0, y, 0, a, () => g.box(0.16 + r() * 0.14, 0.06 + r() * 0.05, 0.05, '#38323a', 0, 0, 0.175 - y * 0.012)); } for (const [x, z, y] of [[0.75, 0.2, 2.9], [-0.7, 0.1, 3.3], [0.1, -0.7, 3.6]]) g.loft([[0, y, 0, 0.08], [x, y + 0.85, z, 0.04]], 5, '#d9d2c6');
  crown(g, r, [[1.12, 0, 4.2, 0], [1.0, 0.6, 5.1, 0.25], [0.92, -0.5, 5.4, -0.1], [0.8, 0.1, 6.35, 0], [0.7, -0.75, 4.25, 0.5], [0.62, 0.75, 4, -0.45], [0.5, 0.05, 7.05, 0], [0.55, -0.1, 3.5, -0.6]], tone, { squash: 1.1, leaves: 0.3, low: 0.66 });
  return g.build();
}
/** Fir under heavy snow. */
function firn(seed: number, tall: number) {
  const g = new Geo(seed), r = rng(seed), n = 7; trunk(g, r, [[0, -0.1, 0, 0.36], [0, 0.8, 0, 0.27], [0, 1.8, 0, 0.2]], C.timberDark, 4); g.lump(0.95, '#e8eff7', 0.15, -0.12, 0.1, 0.12, 1, 0.3, 0.03);
  for (let t = 0; t < 5; t++) {
    const f = t / 4, y = 1.2 + f * tall * 0.62, h = tall * (0.34 - f * 0.04), R = 2.15 * (1 - f * 0.7), off = r() * 6, tip = [0, y + h, 0], col = ['#33605c', '#3b6b65', '#44766e', '#4d8177', '#578c80'][t], a = (k: number) => off + (k / (2 * n)) * Math.PI * 2;
    const p = Array.from({ length: 2 * n }, (_, k) => { const q = k % 2 ? 0.74 : 0.96 + r() * 0.14; return [Math.cos(a(k)) * R * q, y + (k % 2 ? 0.14 : -0.26 - r() * 0.14), Math.sin(a(k)) * R * q]; }), s = p.map(([x, yy, z], k) => { const q = (k % 2 ? 0.6 : 0.86) + r() * 0.05; return [x * q, yy + (y + h - yy) * (1 - q) * 0.72 + 0.17, z * q]; });
    for (let i = 0; i < 2 * n; i++) { const j = (i + 1) % (2 * n), k = 0.88 + r() * 0.2, w = (i % 2 ? '#e2ebf5' : '#f6f9fd'); g.quad([p[i][0] * 0.55, y + h * 0.42, p[i][2] * 0.55], [p[j][0] * 0.55, y + h * 0.42, p[j][2] * 0.55], p[j], p[i], col, k); g.tri(p[i], p[j], [0, y + 0.45, 0], '#1f3b40'); g.tri([tip[0], tip[1] + 0.12, tip[2]], s[j], s[i], w, 0.96 + r() * 0.06); g.quad(s[i], s[j], [s[j][0] * 0.96, s[j][1] - 0.16, s[j][2] * 0.96], [s[i][0] * 0.96, s[i][1] - 0.16, s[i][2] * 0.96], '#c3d3e6'); }
  }
  return g.build();
}
function palm(seed: number) {
  const g = new Geo(seed), r = rng(seed), P = [[0, -0.1], [0.08, 0.9], [0.24, 1.9], [0.48, 2.9], [0.8, 3.9], [1.18, 4.8], [1.45, 5.4]]; g.loft(P.map(([x, y], i) => [x, y, 0, 0.36 - i * 0.028]), 7, '#96714a', undefined, 0.12); for (let i = 0; i < 11; i++) { const t = (i + 0.5) / 11 * 5.4, k = P.findIndex((q) => q[1] > t), a = P[k - 1], b = P[k], u = (t - a[1]) / (b[1] - a[1]); g.cyl(0.33 - i * 0.012, 0.27 - i * 0.012, 0.13, 7, i % 2 ? '#7d5c3c' : '#ab8559', a[0] + (b[0] - a[0]) * u, t, 0, [0, i, -0.05 * i * 0.6]); }
  const x = 1.45, y = 5.4; for (let i = 0; i < 11; i++) {
    // Fronds are folded along the rib and cut into leaflets.
    const a = (i / 11) * 6.283 + r() * 0.35, up = i % 3 ? 0.55 : 1.05, c = Math.cos(a), s = Math.sin(a), col = ['#7a9b48', '#6a8e42', '#87a850'][i % 3], len = 2.6 + r() * 0.6, at = (t: number) => [x + c * t * len, y + 0.12 + up * Math.sin(t * 2.2) - t * t * (1.7 - up * 0.4), s * t * len], m = 6;
    for (let k = 0; k < m; k++) { const p = at(k / m), q = at((k + 1) / m), w = 0.5 * Math.sin(((k + 0.9) / (m + 0.6)) * Math.PI) + 0.06; for (const e of [-1, 1]) { const o = [p[0] + (q[0] - p[0]) * 1.15 - s * e * w, (p[1] + q[1]) / 2 - 0.24 * w - 0.05, p[2] + (q[2] - p[2]) * 1.15 + c * e * w]; if (e > 0) g.tri(p, o, q, col, 1.05 - k * 0.05); else g.tri(p, q, o, col, 0.86 - k * 0.04); } }
  }
  for (let i = 0; i < 4; i++) g.ball(0.2, i % 2 ? '#8a5a34' : '#a36c3e', x + Math.cos(i * 1.7) * 0.32, y - 0.18, Math.sin(i * 1.7) * 0.32, 1); return g.build();
}
function cactus(seed: number) {
  const g = new Geo(seed), r = rng(seed), stem = (path: number[][], c: string) => { g.loft(path, 9, c, undefined, 0.09); }; stem([[0, -0.1, 0, 0.36], [0, 0.6, 0, 0.43], [0, 2.2, 0, 0.42], [0, 2.95, 0, 0.36], [0, 3.25, 0, 0.18]], '#6c9654'); stem([[0.3, 1.35, 0, 0.17], [0.78, 1.4, 0, 0.21], [0.98, 1.72, 0, 0.22], [0.99, 2.4, 0, 0.22], [0.99, 2.62, 0, 0.1]], '#74a05a'); stem([[-0.3, 1.8, 0.05, 0.16], [-0.74, 1.86, 0.05, 0.19], [-0.92, 2.14, 0.05, 0.2], [-0.92, 2.7, 0.05, 0.19], [-0.92, 2.9, 0.05, 0.09]], '#6c9654');
  for (let i = 0; i < 34; i++) { const a = Math.floor(r() * 9) * 0.698, y = 0.4 + r() * 2.5; g.at(0, y, 0, a, () => g.cone(0.028, 0.16, 3, '#f0e6c8', 0, 0, 0.45, [1.4, 0, 0])); } for (const [x, y] of [[0, 3.32], [0.99, 2.7], [0.16, 3.22]]) { for (let k = 0; k < 5; k++) g.at(x, y, 0, k * 1.257, () => g.cone(0.07, 0.2, 4, '#e77fa8', 0, 0.05, 0.08, [0.7, 0, 0])); g.ball(0.055, '#ffe08a', x, y + 0.07, 0); } g.lump(0.42, '#d2a878', 0.6, 0.05, 0.42, 0.2, 1, 0.6); return g.build();
}
function deadTree(seed: number) {
  const g = new Geo(seed), r = rng(seed), b = '#5a4f48'; trunk(g, r, [[0, -0.1, 0, 0.48], [0.08, 0.8, 0.02, 0.35], [-0.06, 1.9, 0.05, 0.27], [0.14, 3, -0.04, 0.17], [0.05, 4, 0.05, 0.04]], b, 6);
  for (let i = 0; i < 7; i++) { const a = i * 0.95 + r() * 0.5, y = 1.6 + i * 0.27, l = 1.5 - i * 0.12 + r() * 0.4, c = Math.cos(a), s = Math.sin(a), w = 0.13 - i * 0.009, e = [c * l, y + l * 0.62, s * l]; g.loft([[0, y, 0, w], [c * l * 0.55, y + l * 0.2, s * l * 0.55, w * 0.7], [...e, 0.02]], 5, b, undefined, 0.12); g.loft([[c * l * 0.5, y + l * 0.2, s * l * 0.5, w * 0.5], [c * l * 0.75 - s * 0.35, y + l * 0.72, s * l * 0.75 + c * 0.35, 0.015]], 4, b); if (i % 2) for (let k = 0; k < 3; k++) { const t = 0.35 + k * 0.22, h = 0.45 + r() * 0.6; g.tri([c * l * t - 0.09, y + l * t * 0.45, s * l * t], [c * l * t, y + l * t * 0.45 - h, s * l * t], [c * l * t + 0.09, y + l * t * 0.45, s * l * t], '#8a9c66', 0.85 + r() * 0.3); } }
  g.lump(0.42, '#74905a', 0.3, 0.3, 0.25, 0.2, 1, 0.5); for (let i = 0; i < 3; i++) g.cyl(0.17, 0.1, 0.07, 6, '#c98a5a', 0.33, 0.9 + i * 0.24, 0.08 - i * 0.05); g.ball(0.12, '#1b171a', 0.02, 1.75, 0.27, 1, 1.4); return g.build();
}
function willow(seed: number) {
  const g = new Geo(seed), r = rng(seed); trunk(g, r, [[0, -0.1, 0, 0.58], [0.1, 0.8, 0, 0.42], [-0.05, 1.8, 0.04, 0.36], [0.05, 3, 0, 0.26], [0, 4, 0, 0.1]], '#5d4e42', 6); crown(g, r, [[1.55, 0, 4.1, 0], [1.05, 1.15, 3.85, 0.25], [1.05, -1.1, 3.9, -0.2], [0.95, 0.1, 3.8, 1.15], [0.95, -0.1, 3.85, -1.15]], '#718f56', { squash: 0.78 });
  // Curtains of thin hanging boughs.
  for (let i = 0; i < 38; i++) { const a = i * 0.62 + r() * 0.3, d = 1.35 + r() * 0.75, c = Math.cos(a), s = Math.sin(a), y = 3.95 - (d - 1.35) * 0.7, h = 1.7 + r() * 1.5, w = 0.13 + r() * 0.08, o = 0.1 + r() * 0.12, tone = ['#5f8049', '#6b8d50', '#7b9b5b'][i % 3], p = (t: number, k: number) => [c * (d + Math.sin(t * 2.4) * o * 2) - s * w * k, y - h * t, s * (d + Math.sin(t * 2.4) * o * 2) + c * w * k]; g.quad(p(0, -1), p(0, 1), p(0.5, 1.15), p(0.5, -1.15), tone, 1.06); g.tri(p(0.5, -1.15), p(0.5, 1.15), p(1, 0), tone, 0.8); }
  return g.build();
}
/** Scots pine of the heath: a tall red trunk with flat cushions of needles. */
function scots(seed: number) {
  const g = new Geo(seed), r = rng(seed); trunk(g, r, [[0, -0.1, 0, 0.4], [0.08, 1, 0, 0.29], [-0.08, 2.6, 0.04, 0.23], [0.12, 4.4, 0, 0.17], [0.02, 6, 0, 0.07]], '#8a5f48', 5); for (let i = 0; i < 4; i++) g.loft([[0, 1.3 + i * 0.5, 0, 0.07], [Math.cos(i * 2) * 0.5, 1.4 + i * 0.5, Math.sin(i * 2) * 0.5, 0.02]], 4, '#6d5148');
  const pads: number[][] = [[1.15, 1.1, 4.2, 0.3], [1.05, -1.15, 4.7, -0.1], [0.95, 0.2, 5, -1.05], [0.9, -0.2, 4.35, 1.1], [1.2, 0.1, 6, 0.05], [0.75, 0.8, 5.5, 0.4]]; for (const [, x, y, z] of pads) g.loft([[0, y - 0.75, 0, 0.1], [x * 0.6, y - 0.3, z * 0.6, 0.07], [x, y, z, 0.04]], 5, '#9a6a4e'); crown(g, r, pads, '#4f7a62', { squash: 0.46, leaves: 0.45, rough: 0.13 }); return g.build();
}

/** Every kind of tree, by the number used in `theme.ts`. */
const plant = () => [pine(1, 6.4), pine(2, 7.4), pine(3, 5.6), oak(4, '#66894c'), oak(5, '#547f4c'), oak(6, '#7b9250'), oak(12, '#bd8446'), oak(13, '#a9643e'), birch(14, '#cfae4c'), birch(15, '#c8c455'), oak(16, '#d498b0', '#6b4a46'), oak(17, '#dcb9c6', '#6b4a46'), firn(18, 6.6), firn(19, 5.2), palm(20), cactus(21), deadTree(22), willow(23), scots(24)];
export const TREES = plant(); coarse = true;
const FAR = plant(); coarse = false;

/** Trees of the forests. They fall one by one and slowly grow back. */
export class Woods {
  private trees: { x: number; z: number; forest: number; m: THREE.InstancedMesh; i: number; full: THREE.Matrix4; down: boolean; t: number; dir: number }[] = [];
  private known: number[] = FORESTS.map(() => 0); private moving = new Set<number>();
  /** Every tree of the land, also those that nobody can fell. */ readonly all: { x: number; z: number }[] = [];
  add(x: number, z: number, m: THREE.InstancedMesh, i: number) { const forest = FORESTS.findIndex((f) => dist(f, { x, z }) < f.r + 0.1); if (forest >= 0) this.trees.push({ x, z, forest, m, i, full: new THREE.Matrix4().fromArray(m.instanceMatrix.array, i * 16), down: false, t: 1, dir: x * 7 }); }
  /** Everything small that grows or lies around in the realm. It gives way to buildings and comes back with the next match. */
  /** Patches of small things, and how far away they are still worth drawing. */
  cells: { m: THREE.InstancedMesh; x: number; z: number; r: number; far: number }[] = []; private crowns: { m: THREE.InstancedMesh; x: number; z: number; near: THREE.BufferGeometry; far: THREE.BufferGeometry }[] = [];
  /** Two shapes of the same tree: from a distance nobody can count the leaves. */
  two(m: THREE.InstancedMesh, far: THREE.BufferGeometry) { const b = m.boundingSphere!; this.crowns.push({ m, x: b.center.x, z: b.center.z, near: m.geometry, far }); }
  thin(cam: THREE.Vector3) { for (const c of this.crowns) { const d = Math.hypot(c.x - cam.x, c.z - cam.z, cam.y), g = d > (c.m.geometry === c.far ? 225 : 245) ? c.far : c.near; if (c.m.geometry !== g) c.m.geometry = g; } for (const c of this.cells) { const dx = Math.max(0, Math.hypot(c.x - cam.x, c.z - cam.z) - c.r); c.m.visible = dx * dx + cam.y * cam.y < c.far * c.far; } }
  loose: { x: number; z: number; m: THREE.InstancedMesh; i: number }[] = []; private gone: { m: THREE.InstancedMesh; i: number; was: THREE.Matrix4 }[] = [];
  tidy(x: number, z: number, w: number, d: number) { const none = new THREE.Matrix4().makeScale(0, 0, 0); for (const q of this.loose) if (Math.abs(q.x - x) < w && Math.abs(q.z - z) < d) { const was = new THREE.Matrix4(); q.m.getMatrixAt(q.i, was); if (was.elements[0] === 0 && was.elements[5] === 0) continue; this.gone.push({ m: q.m, i: q.i, was }); q.m.setMatrixAt(q.i, none); q.m.instanceMatrix.needsUpdate = true; } }
  reset() { for (const q of this.gone) { q.m.setMatrixAt(q.i, q.was); q.m.instanceMatrix.needsUpdate = true; } this.gone = [];
    this.trees.forEach((q, i) => { if (q.down) { q.down = false; q.t = 0; this.moving.add(i); } }); this.known.fill(0); }
  /** Matches the number of stumps; the trees nearest to the woodcutters go first. */
  set(forest: number, felled: number, near: { x: number; z: number }[]) {
    while (this.known[forest] < felled) { this.known[forest]++; let b = -1, bd = Infinity; this.trees.forEach((q, i) => { if (q.forest !== forest || q.down) return; const d = near.length ? Math.min(...near.map((p) => dist(p, q))) : i; if (d < bd) { bd = d; b = i; } }); if (b >= 0) { const w = near.filter((p) => dist(p, this.trees[b]) < 3.5)[0]; if (w) this.trees[b].dir = Math.atan2(-(this.trees[b].x - w.x), this.trees[b].z - w.z); this.trees[b].down = true; this.trees[b].t = 0; this.moving.add(b); } }
    while (this.known[forest] > felled) { this.known[forest]--; const i = this.trees.findIndex((q) => q.forest === forest && q.down); if (i >= 0) { this.trees[i].down = false; this.trees[i].t = 0; this.moving.add(i); } }
  }
  /** The standing tree of a forest closest to somebody, leaving out those that others work at. */
  near(p: { x: number; z: number }, taken: Set<number>) { let b = -1, bd = Infinity; this.trees.forEach((q, i) => { if (q.down || q.t < 1 || taken.has(i)) return; const d = dist(q, p); if (d < bd) { bd = d; b = i; } }); return b; }
  at(i: number) { return this.trees[i] ?? null; }
  get count() { return this.trees.length; }
  /** The tip of a tree, and `w`, how wide its crown is. */
  top(i: number): (THREE.Vector3 & { w: number }) | null { const q = this.trees[i]; if (!q) return null; const g = q.m.geometry; if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox!, v = new THREE.Vector3(0, b.max.y * 0.97, 0).applyMatrix4(q.full); return Object.assign(v, { w: (b.max.x - b.min.x) * 0.5 * q.full.getMaxScaleOnAxis() }); }
  stands(i: number) { return i >= 0 && !!this.trees[i] && !this.trees[i].down; }
  private hits = new Map<number, number>();
  /** An axe has struck: the crown trembles. */
  hit(i: number) { if (this.stands(i)) this.hits.set(i, 0.5); }
  update(dt: number) {
    for (const [i, t] of this.hits) { const q = this.trees[i], left = t - dt; if (q.down || left <= 0) { this.hits.delete(i); if (!q.down) { q.m.setMatrixAt(q.i, q.full); q.m.instanceMatrix.needsUpdate = true; } continue; } this.hits.set(i, left); const p = new THREE.Vector3().setFromMatrixPosition(q.full), k = Math.sin(left * 44) * left * 0.05; q.m.setMatrixAt(q.i, new THREE.Matrix4().makeTranslation(p.x, p.y, p.z).multiply(new THREE.Matrix4().makeRotationX(k)).multiply(new THREE.Matrix4().makeRotationZ(k * 0.7)).multiply(new THREE.Matrix4().makeTranslation(-p.x, -p.y, -p.z)).multiply(q.full)); q.m.instanceMatrix.needsUpdate = true; }
    const m = new THREE.Matrix4(), a = new THREE.Matrix4(), axis = new THREE.Vector3();
    for (const i of this.moving) {
      const q = this.trees[i]; q.t = Math.min(1, q.t + dt / (q.down ? 1.5 : 3)); const p = new THREE.Vector3().setFromMatrixPosition(q.full);
      if (q.down) { const k = Math.min(1, q.t / 0.7), s = q.t > 0.8 ? Math.max(0.0001, (1 - q.t) / 0.2) : 1; m.makeTranslation(p.x, p.y, p.z).multiply(a.makeRotationAxis(axis.set(Math.cos(q.dir), 0, Math.sin(q.dir)), k * k * 1.5)).multiply(a.makeScale(s, s, s)); } else { const s = Math.max(0.0001, q.t); m.makeTranslation(p.x, p.y, p.z).multiply(a.makeScale(s, s, s)); }
      m.multiply(a.makeTranslation(-p.x, -p.y, -p.z)).multiply(q.full); q.m.setMatrixAt(q.i, m); q.m.instanceMatrix.needsUpdate = true; if (q.t >= 1) this.moving.delete(i);
    }
  }
}

export function buildNature(glows: Glow[], footprints: Footprint[] = []): { group: THREE.Group; woods: Woods; lush: THREE.Group } {
  // The realm is wider and much more open.
  const wide = OPEN, AREA = (W * H) / (384 * 288), few = wide ? 0.3 : 1;
  const woods = new Woods(), stumps: { x: number; z: number; s: number }[] = [];
  const group = new THREE.Group(), lush = new THREE.Group(), r = rng(77), dummy = new THREE.Object3D();
  const clearOf = (list: Footprint[], p: { x: number; z: number }, pad = 0) => list.every((f) => Math.hypot(p.x - f.x, p.z - f.z) > f.r + pad);
  const free = (x: number, z: number, pad = 0) => {
    const p = { x, z };
    return clearOf(footprints, p, Math.max(0, pad * 0.4)) && bank(p) > 1.4 + pad && roadDist(p) > 3.4 + pad && !onBridge(p, 2) && CASTLES.every((c) => dist(c, p) > (OPEN ? 70 : 19) + pad) && ROCKS.every((q) => dist(q, p) > 9 + pad) && GRANARIES.every((c) => dist(c, p) > 9) && HOMES.every((h) => dist(h, p) > 16 + pad) && HOUSES.every((h) => dist(h, p) > 7 + pad) && HAMLETS.every((h, i) => dist(h, p) > VILLAGE_R[i] + 2.5 + pad) && LAMPS.every((l) => dist(l, p) > 1.8) && FIELDS.every((q) => !inSite(q, p, 4 + pad)) && RUINS.every((q) => dist(q, p) > 10 + pad) && WONDERS.every((q) => dist(q, p) > 10 + pad) && DENS.every((q) => dist(q, p) > 8 + pad) && PACKS.every((q) => dist(q, p) > 6.5 + pad);
  };
  // A forest that the rules know is a forest, however close to a castle it lies.
  const grows = (x: number, z: number) => { const p = { x, z }; return clearOf(footprints, p, 0.4) && bank(p) > 1.6 && roadDist(p) > 3 && !onBridge(p, 2) && CASTLES.every((c) => dist(c, p) > 19) && HAMLETS.every((h, i) => dist(h, p) > VILLAGE_R[i] + 2) && FIELDS.every((q) => !inSite(q, p, 2)) && ROCKS.every((q) => dist(q, p) > 8) && WONDERS.every((q) => dist(q, p) > 8) && DENS.every((q) => dist(q, p) > 8) && PACKS.every((q) => dist(q, p) > 6.5); };
  const spots: { x: number; z: number; kind: number }[] = [], any = (a: number[]) => a[Math.floor(r() * a.length)];
  const far = (x: number, z: number, d: number) => spots.every((s) => (s.x - x) ** 2 + (s.z - z) ** 2 > d * d);
  for (const f of FORESTS) for (let i = 0; i < f.r * f.r * 0.8; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * f.r, x = f.x + Math.cos(a) * d, z = f.z + Math.sin(a) * d; if (Math.abs(x) < W / 2 - 2 && Math.abs(z) < H / 2 - 2 && grows(x, z) && far(x, z, 3.3)) spots.push({ x, z, kind: any(GROVE[f.grove].trees) }); }
  // Elsewhere: small clumps with open grass between them.
  for (let i = 0; i < 380 * AREA; i++) {
    const cx = (r() - 0.5) * (W - 10), cz = (r() - 0.5) * (H - 10), l = LAND[biomeAt({ x: cx, z: cz })]; if (r() > l.clumps * few || !free(cx, cz, 2) || !far(cx, cz, 11)) continue;
    for (let k = 0; k < 1 + Math.floor(r() * 4); k++) { const x = cx + (r() - 0.5) * 8, z = cz + (r() - 0.5) * 8; if (free(x, z, 1) && far(x, z, 3.2)) spots.push({ x, z, kind: any(l.trees) }); }
  }
  for (let i = 0; i < 1150 * AREA; i++) { const x = (r() - 0.5) * (W + 80), z = -H / 2 - 40 + r() * (H + 66); if ((Math.abs(x) > W / 2 - 2 || Math.abs(z) > H / 2 - 2) && shore(x, z) > 7.5 && bank({ x, z }) > 2 && far(x, z, 5) && Math.sin(x * 0.12) + Math.cos(z * 0.15 + x * 0.05) > -0.4) spots.push({ x, z, kind: any(LAND[biomeAt({ x, z })].trees) }); }
  woods.all.push(...spots.map((p) => ({ x: p.x, z: p.z })));

  paintGround(spots.map((p) => ({ x: p.x, z: p.z, s: 1 })));
  const grassMat = duskify(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { sway: 0.014, grass: true, rooted: { ground: groundTexture, top: 0.5, keep: 0.72 } }), stoneMat = duskify(new THREE.MeshLambertMaterial({ vertexColors: true }), { rooted: { ground: groundTexture, top: 0.55, keep: 0.72 } });
  const leafMat = duskify(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { sway: 0.014 }), cropMat = duskify(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { sway: 0.014, crop: true });
  const place = (geo: THREE.BufferGeometry, mat: THREE.Material, list: { x: number; z: number; s: number; y?: number; c?: string; rot?: number }[], shadow = true, trees = false, to = group, farDist = 1e9, low: THREE.BufferGeometry | null = null, sink = 0.12) => {
    // Split by area for culling.
    const cells = new Map<string, typeof list>();
    for (const p of list) { const D = farDist < 1e9 ? 70 : 105, k = `${Math.floor((p.x + 280) / D)},${Math.floor((p.z + 280) / D)}`; if (!cells.has(k)) cells.set(k, []); cells.get(k)!.push(p); }
    for (const c of cells.values()) {
      const m = new THREE.InstancedMesh(geo, mat, c.length), tint = new THREE.Color();
      c.forEach((p, i) => { dummy.position.set(p.x, (p.y ?? height(p.x, p.z)) - sink, p.z); dummy.rotation.set(0, p.rot ?? r() * 6.283, 0); dummy.scale.set(p.s, p.s * (0.92 + r() * 0.2), p.s); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); m.setColorAt(i, tint.set(p.c ?? '#ffffff').multiplyScalar(0.86 + r() * 0.28)); });
      m.castShadow = shadow; m.receiveShadow = true; m.computeBoundingSphere(); to.add(m); if (low) woods.two(m, low); if (farDist < 1e9) { const b = m.boundingSphere!; woods.cells.push({ m, x: b.center.x, z: b.center.z, r: b.radius, far: farDist }); } if (wide) c.forEach((p, i) => woods.loose.push({ x: p.x, z: p.z, m, i })); if (trees) c.forEach((p, i) => woods.add(p.x, p.z, m, i));
    }
  };
  const kinds = TREES, lists: { x: number; z: number; s: number }[][] = kinds.map(() => []);
  for (const p of spots) lists[p.kind].push({ x: p.x, z: p.z, s: 0.95 + r() * 0.42 });
  kinds.forEach((g, i) => { if (lists[i].length) place(g, leafMat, lists[i], true, true, group, 1e9, FAR[i]); });
  for (const p of spots) if (FORESTS.some((f) => dist(f, p) < f.r)) stumps.push({ x: p.x, z: p.z, s: 1 });

  const scatter = (n: number, ok: (x: number, z: number) => boolean, s: () => number, c?: (x: number, z: number) => string) => { const o: { x: number; z: number; s: number; c?: string }[] = []; for (let i = 0; i < n * 6 && o.length < n; i++) { const x = (r() - 0.5) * (W + 8), z = (r() - 0.5) * (H + 6); if (ok(x, z)) o.push({ x, z, s: s(), ...(c ? { c: c(x, z) } : {}) }); } return o; };
  const mat = solidMat();
  place(new Geo(81).cyl(0.4, 0.52, 0.55, 7, C.timberDark, 0, 0.25, 0).cyl(0.36, 0.36, 0.05, 7, '#d8b283', 0, 0.54, 0).build(), mat, stumps, false);
  const boulders: Footprint[] = [];
  for (let k = 0; k < 4; k++) {
    const g = new Geo(30 + k); g.lump(0.85, k % 2 ? '#c2b8ae' : '#cfc7bb', 0, 0.25, 0, 0.2, 1, 0.72, 0.08, true); if (k > 1) g.lump(0.45, '#b4b0b4', 0.9, 0.1, 0.3, 0.25, 0, 0.8);
    const list = scatter(98 * AREA * (wide ? 0.5 : 1), (x, z) => bank({ x, z }) > -0.4 && roadDist({ x, z }) > 2 && free(x, z, -1.2), () => 0.5 + r() * r() * 1.8, (x, z) => LAND[biomeAt({ x, z })].rock);
    for (const b of list) boulders.push({ x: b.x, z: b.z, r: 1.15 * b.s + 0.6 });
    place(g.build(), stoneMat, list);
  }
  // Outcrops of stone, pale and angular, so that they stand out from afar. A quarry replaces the middle.
  { const all: { x: number; z: number; s: number }[][] = [[], []]; for (const q of ROCKS) for (let i = 0; i < 26; i++) { const a = i * 2.4, d = 6.4 * Math.sqrt(i / 26); all[i % 2].push({ x: q.x + Math.cos(a) * d, z: q.z + Math.sin(a) * d, s: (0.7 + r() * 0.8) * (1.25 - d / 14) }); } if (ROCKS.length) { place(new Geo(36).box(1.3, 1.5, 1.1, '#b4b7c3', 0, 0.6, 0, [0.12, 0, 0.1], 0.06).box(0.8, 0.9, 0.9, '#8f93a2', 0.8, 0.35, 0.3, [0, 0.5, 0.1], 0.06).build(), mat, all[0]); place(new Geo(37).box(1.1, 1, 1.3, '#a2a6b4', 0, 0.35, 0, [0, 0, -0.14], 0.06).box(0.6, 0.6, 0.7, '#cdd0da', -0.6, 0.25, 0.5, [0.1, 0.8, 0], 0.06).build(), mat, all[1]); } }
  const bushes: Footprint[] = [];
  {
    const bush = new Geo(50).lump(0.85, '#e4e8dc', 0, 0.45, 0, 0.1, 2, 0.8, 0.08, true).lump(0.6, '#ffffff', 0.8, 0.3, 0.2, 0.1, 2, 0.8, 0.08, true).build();
    const list = scatter(330 * AREA * (wide ? 0.4 : 1), (x, z) => LAND[biomeAt({ x, z })].bush !== null && free(x, z, -0.6), () => 0.6 + r() * 0.7, (x, z) => LAND[biomeAt({ x, z })].bush!);
    for (const b of list) bushes.push({ x: b.x, z: b.z, r: 1.0 * b.s + 0.5 });
    place(bush, leafMat, list);
  }

  // Place curios BEFORE ground cover so grass/flowers/clover never sprout through them, and keep them off slopes/boulders.
  const taken: Footprint[] = [...footprints];
  const openBase = (p: { x: number; z: number }) =>
    bank(p) > 1.1 &&
    roadDist(p) > (wide ? 1.5 : 2.6) &&
    !onBridge(p, 2.5) &&
    HAMLETS.every((h, i) => dist(h, p) > Math.max(10.5, VILLAGE_R[i] - 3.5)) &&
    HOUSES.every((h) => dist(h, p) > 5.5) &&
    HOMES.every((h) => dist(h, p) > (wide ? 5 : 14)) &&
    CASTLES.every((c) => dist(c, p) > (wide ? 16 : 14)) &&
    GRANARIES.every((c) => dist(c, p) > 7.5) &&
    ROCKS.every((q) => dist(q, p) > 7.8) &&
    WONDERS.every((q) => dist(q, p) > 9.5) &&
    RUINS.every((q) => dist(q, p) > 6.5) &&
    DENS.every((q) => dist(q, p) > 7) &&
    PACKS.every((q) => dist(q, p) > 5.5) &&
    FIELDS.every((q) => !inSite(q, p, 1.1));

  if (wide) {
    const at = new Map<string, { x: number; z: number; s: number }[]>(), all: { x: number; z: number }[] = [];
    for (let i = 0; i < 6000 && all.length < 170; i++) {
      const x = (r() - 0.5) * (W - 16), z = (r() - 0.5) * (H - 16), p = { x, z }, b = biomeAt(p);
      if (!openBase(p) || !clearOf(footprints, p, 1.0) || !clearOf(boulders, p, 1.2) || !clearOf(bushes, p, 0.8) || bank(p) < 3 || roadDist(p) < 3.2 || CASTLES.some((c) => dist(c, p) < 46) || HAMLETS.some((h, k) => dist(h, p) < VILLAGE_R[k] + 4) || FORESTS.some((f) => dist(f, p) < f.r + 1) || ROCKS.some((q) => dist(q, p) < 11) || WONDERS.some((q) => dist(q, p) < 11) || PACKS.some((q) => dist(q, p) < 9) || FIELDS.some((q) => inSite(q, p, 3)) || all.some((q) => dist(q, p) < 15) || !far(x, z, 3.4)) continue;
      const ys = [height(x, z), height(x + 1.4, z), height(x - 1.4, z), height(x, z + 1.4), height(x, z - 1.4)];
      if (Math.max(...ys) - Math.min(...ys) > 0.22) continue;
      const kinds = CURIOS[b], k = Math.floor(r() * kinds.length), key = `${b}/${k}`;
      if (!at.has(key)) at.set(key, []);
      at.get(key)!.push({ x, z, s: 0.9 + r() * 0.3 });
      all.push(p);
      taken.push({ x, z, r: 2.0 });
    }
    for (const [key, list] of at) { const [b, k] = key.split('/'); place(CURIOS[b as Biome][Number(k)]().build(), mat, list, true, false, group, 420, null, 0.0); }
  }

  const s2 = Math.sin;
  // Bent blades in two pieces, many and small: a carpet instead of single spikes.
  const sheaf = (seed: number, n: number, wide: number, tall: number) => { const g = new Geo(seed), q = rng(seed); for (let i = 0; i < n; i++) { const a = i * 2.4, d = 0.08 + Math.sqrt((i + 0.5) / n) * wide, x = Math.cos(a) * d, z = Math.sin(a) * d, h = tall * (0.6 + q() * 0.6) * (1 - d * 0.45), lx = Math.cos(a) * h * 0.42 + (q() - 0.5) * 0.12, lz = Math.sin(a) * h * 0.42 + (q() - 0.5) * 0.12, w = 0.055 + q() * 0.025, c = i % 3 ? '#ffffff' : '#dfe5d2', b = [x + lx * 0.35, h * 0.6, z + lz * 0.35]; g.tri([x - w, 0, z], [x + w, 0, z], [b[0] + w * 0.7, b[1], b[2]], c); g.tri([x - w, 0, z], [b[0] + w * 0.7, b[1], b[2]], [b[0] - w * 0.7, b[1], b[2]], c); g.tri([b[0] - w * 0.7, b[1], b[2]], [b[0] + w * 0.7, b[1], b[2]], [x + lx, h, z + lz], c); } return g; };
  const tuft = sheaf(51, 9, 0.42, 0.62);
  // Thick in some places, sparse in others.
  const open = (p: { x: number; z: number }) => openBase(p) && clearOf(taken, p);
  const wave = (x: number, z: number) => Math.sin(x * 0.13 + 1) + Math.sin(z * 0.17) + Math.sin((x + z) * 0.07), tall = tuft.build(), tone = (x: number, z: number) => LAND[biomeAt({ x, z })].tuft;
  const grassy = (x: number, z: number) => r() < LAND[biomeAt({ x, z })].tufts * (wave(x, z) > 0 ? 1 : 0.35) && open({ x, z });
  // Meadows are not one lawn: short turf, tall seeding grass in drifts, clover in the hollows, broad leaves here and there.
  const GREEN: Biome[] = ['meadow', 'blossom', 'heath', 'autumn', 'swamp'], drift = (x: number, z: number, k: number) => Math.sin(x * 0.061 + k * 2.1) * Math.cos(z * 0.073 - k) + Math.sin((x + z * 0.6) * 0.041 + k * 3.7) * 0.6, lawn = (x: number, z: number, k: number, more: number) => GREEN.includes(biomeAt({ x, z })) && drift(x, z, k) > more && open({ x, z });
  const mixed = (x: number, z: number) => { const c = new THREE.Color(tone(x, z)), k = drift(x, z, 5); return `#${c.offsetHSL(k * 0.022, k * 0.05, k * 0.035).getHexString()}`; };
  place(tall, grassMat, scatter(13500 * AREA, grassy, () => 0.7 + r() * 0.9, mixed), false, false, group, 172, null, 0.04);
  // Stalks with seed heads that bow in the wind.
  const seeds = new Geo(56); { const q = rng(56); for (let i = 0; i < 7; i++) { const a = i * 2.4, d = 0.06 + q() * 0.3, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 0.85 + q() * 0.5, lx = Math.cos(a) * 0.16, lz = Math.sin(a) * 0.16, w = 0.022; seeds.tri([x - w, 0, z], [x + w, 0, z], [x + lx, h, z + lz], '#dfe3c4'); seeds.tri([x, 0, z - w], [x, 0, z + w], [x + lx, h, z + lz], '#c9cfaa'); const e = 0.05, t = [x + lx * 1.35, h + 0.26, z + lz * 1.35], b = [x + lx * 0.96, h - 0.06, z + lz * 0.96], m = (dx: number, dz: number) => [x + lx * 1.12 + dx, h + 0.07, z + lz * 1.12 + dz]; for (const [p1, p2] of [[m(e, 0), m(0, e)], [m(0, e), m(-e, 0)], [m(-e, 0), m(0, -e)], [m(0, -e), m(e, 0)]]) { seeds.tri(b, p1, p2, '#e8d9a0'); seeds.tri(p1, t, p2, '#f2e6b4'); } } for (let i = 0; i < 5; i++) { const a = i * 1.3 + 0.5, h = 0.4 + q() * 0.2; seeds.tri([Math.cos(a) * 0.1 - 0.05, 0, Math.sin(a) * 0.1], [Math.cos(a) * 0.1 + 0.05, 0, Math.sin(a) * 0.1], [Math.cos(a) * 0.34, h, Math.sin(a) * 0.34], '#ffffff'); } }
  place(seeds.build(), grassMat, scatter(3400 * AREA, (x, z) => lawn(x, z, 1, 0.45), () => 0.75 + r() * 0.6, mixed), false, false, group, 172, null, 0.04);
  // Clover: low leaves in threes and white heads.
  const clover = new Geo(57); { const q = rng(57); for (let i = 0; i < 9; i++) { const a = i * 2.4, d = 0.1 + Math.sqrt(i / 9) * 0.5, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 0.1 + q() * 0.1; for (let k = 0; k < 3; k++) { const b = a + k * 2.094, c = Math.cos(b) * 0.11, s1 = Math.sin(b) * 0.11; clover.quad([x, h, z], [x + c - s1 * 0.6, h + 0.03, z + s1 + c * 0.6], [x + c * 1.7, h + 0.02, z + s1 * 1.7], [x + c + s1 * 0.6, h + 0.03, z + s1 - c * 0.6], k ? '#6f9d4e' : '#82b05c'); } if (i % 3 === 0) clover.ball(0.06, i % 2 ? '#f1e4ea' : '#ffffff', x + 0.07, h + 0.13, z, 0); } }
  place(clover.build(), leafMat, scatter(1500 * AREA, (x, z) => lawn(x, z, 2, 0.5), () => 0.8 + r() * 0.7), false, false, group, 120, null, 0.01);
  // Burdock and dock: a rosette of broad leaves.
  const dock = new Geo(58); for (let i = 0; i < 7; i++) { const a = i * 0.898, c = Math.cos(a), s1 = Math.sin(a), l = 0.5 + (i % 3) * 0.12, w = 0.13, p = (t: number, o: number, y: number) => [c * t - s1 * o, y, s1 * t + c * o]; dock.quad(p(0.04, -0.03, 0.02), p(0.04, 0.03, 0.02), p(l * 0.55, w, 0.26), p(l * 0.55, -w, 0.26), i % 2 ? '#5f8b45' : '#6f9b50', 0.95); dock.tri(p(l * 0.55, -w, 0.26), p(l * 0.55, w, 0.26), p(l, 0, 0.14), i % 2 ? '#6a964c' : '#7ba65a', 1.05); }
  place(dock.build(), leafMat, scatter(620 * AREA, (x, z) => lawn(x, z, 3, 0.1), () => 0.8 + r() * 0.8), false, false, group, 170, null, 0.01);
  // Dry things for dry lands, heather for the heath, frozen blades for the snow.
  const heather = new Geo(59); for (let i = 0; i < 8; i++) { const a = i * 2.4, d = 0.1 + (i / 8) * 0.34, x = Math.cos(a) * d, z = Math.sin(a) * d, h = 0.34 + (i % 3) * 0.09; heather.box(0.025, h, 0.025, '#6a5a44', x, h / 2, z, [s2(a) * 0.25, 0, -Math.cos(a) * 0.25]); heather.loft([[x * 1.1, h * 0.45, z * 1.1, 0.05], [x * 1.3, h * 0.8, z * 1.3, 0.075], [x * 1.45, h * 1.2, z * 1.45, 0.012]], 5, ['#b06fa8', '#c48abc', '#9a5f9c'][i % 3]); }
  place(heather.build(), cropMat, scatter(1500 * AREA, (x, z) => biomeAt({ x, z }) === 'heath' && drift(x, z, 4) > -0.1 && open({ x, z }), () => 0.8 + r() * 0.8), false, false, group, 200, null, 0.04);
  const straw = sheaf(62, 8, 0.3, 0.9).build(); place(straw, cropMat, scatter(520 * AREA, (x, z) => biomeAt({ x, z }) === 'desert' && drift(x, z, 6) > 0.05 && open({ x, z }), () => 0.7 + r() * 0.7, () => (r() > 0.5 ? '#c9a662' : '#b8955a')), false, false, group, 200, null, 0.04);
  place(straw, cropMat, scatter(420 * AREA, (x, z) => biomeAt({ x, z }) === 'snow' && drift(x, z, 7) > 0.1 && open({ x, z }), () => 0.5 + r() * 0.5, () => (r() > 0.5 ? '#c9d8dc' : '#a8b4a8')), false, false, group, 200, null, 0.04);
  const reed = new Geo(52); for (let i = 0; i < 6; i++) { const x = (r() - 0.5) * 0.9, z = (r() - 0.5) * 0.7, h = 1.2 + r() * 0.8; reed.box(0.05, h, 0.05, '#6f8560', x, h / 2, z, [(r() - 0.5) * 0.25, 0, (r() - 0.5) * 0.25]); if (i % 2) reed.cyl(0.08, 0.08, 0.4, 5, C.timber, x, h, z); }
  place(reed.build(), cropMat, scatter(210 * AREA, (x, z) => { const d = bank({ x, z }); return d > -0.6 && d < 0.7 && !onBridge({ x, z }, 2.5) && clearOf(footprints, { x, z }, 0.6); }, () => 0.8 + r() * 0.5));

  // Flowers in the meadows and ripe wheat in the fields.
  const petal = (col: string, seed: number) => { const g = new Geo(seed); for (let i = 0; i < 4; i++) { const x = (r() - 0.5) * 0.9, z = (r() - 0.5) * 0.9, h = 0.35 + r() * 0.3; g.box(0.03, h, 0.03, '#7f9d4c', x, h / 2, z); g.cone(0.13, 0.14, 5, col, x, h + 0.03, z, [Math.PI, r(), 0], 0.15); g.ball(0.045, '#ffe9a8', x, h + 0.1, z); } return g.build(); };
  const beds = new Map<string, { x: number; z: number; s: number }[]>();
  for (let i = 0; i < 5800 * AREA; i++) { const x = (r() - 0.5) * (W - 8), z = (r() - 0.5) * (H - 8), p = { x, z }, l = LAND[biomeAt(p)]; if (!l.flowers.length || Math.sin(x * 0.11 + 2) * Math.cos(z * 0.13) + Math.sin((x - z) * 0.05) < 0.35 || !open(p)) continue; const c = l.flowers[Math.sin(x * 0.7 + z * 0.4) > 0.1 ? 0 : 1]; if (!beds.has(c)) beds.set(c, []); beds.get(c)!.push({ x, z, s: 0.95 + r() * 0.6 }); }
  let n = 70; for (const [c, list] of beds) place(petal(c, n++), cropMat, list, false, false, group, 260, null, 0.04);
  const wheat = new Geo(80); for (let i = 0; i < 9; i++) { const x = (r() - 0.5) * 1.05, z = (r() - 0.5) * 0.5, h = 1.0 + r() * 0.35; wheat.box(0.04, h, 0.04, '#c9a04a', x, h / 2, z, [(r() - 0.5) * 0.16, 0, (r() - 0.5) * 0.16]); wheat.box(0.11, 0.34, 0.11, i % 2 ? '#f0cf72' : '#e2b954', x, h + 0.1, z); }
  const rows: { x: number; z: number; s: number; rot: number }[] = []; for (const q of FIELDS) { const s = Math.sin(q.rot), k = Math.cos(q.rot); for (let i = 0; i * 1.0 < q.w - 0.6; i++) for (let j = 0; j * 1.25 < q.d - 0.4; j++) { if (r() < 0.06) continue; const a = -q.w / 2 + 0.6 + i, b = -q.d / 2 + 0.36 + j * 1.25; rows.push({ x: q.x + a * k + b * s, z: q.z - a * s + b * k, s: 0.92 + r() * 0.24, rot: q.rot }); } }
  place(wheat.build(), cropMat, rows, false, false, group, 420);

  // Ultra only: a second, thicker layer of grass, ferns and pebbles. Looks alone; nobody can hide in it.
  const blade = sheaf(53, 10, 0.6, 0.42);
  place(blade.build(), grassMat, scatter(24000 * AREA, grassy, () => 0.7 + r() * 0.8, mixed), false, false, lush, 172, null, 0.04);
  const fern = new Geo(54); for (let i = 0; i < 6; i++) { const a = i * 1.047, c = Math.cos(a), s = Math.sin(a), p = (t: number, w: number) => [c * t * 0.95 - s * w, 0.62 * Math.sin(t * 2.5), s * t * 0.95 + c * w]; for (let k = 0; k < 4; k++) for (const e of [-1, 1]) fern.tri(p(k / 4, 0), p(k / 4 + 0.12, e * (0.22 - k * 0.04)), p((k + 1) / 4, 0), i % 2 ? '#6f8f55' : '#5f8049', 0.9 + k * 0.08); }
  const ferns: { x: number; z: number; s: number }[] = []; for (let i = 0; i < 2600; i++) { const f = FORESTS[i % FORESTS.length], a = r() * 6.283, d = Math.sqrt(r()) * f.r * 1.1, x = f.x + Math.cos(a) * d, z = f.z + Math.sin(a) * d; if (f.grove !== 'palm' && f.grove !== 'snow' && free(x, z, -1.4) && clearOf(taken, { x, z })) ferns.push({ x, z, s: 0.7 + r() * 0.7 }); } place(fern.build(), leafMat, ferns, false, false, lush, 230, null, 0.04);
  place(new Geo(55).lump(0.16, '#ffffff', 0, 0.1, 0, 0.2, 0, 0.6).build(), stoneMat, scatter(1500, (x, z) => bank({ x, z }) > 0.2 && roadDist({ x, z }) > 1.8 && HAMLETS.every((h) => dist(h, { x, z }) > 10.5) && clearOf(taken, { x, z }, 0.2), () => 0.5 + r() * 1.3, (x, z) => LAND[biomeAt({ x, z })].rock), false, false, lush, 200, null, 0.02);

  // Glowing mushrooms, mostly in forests.
  const caps = new Geo(60), stems = new Geo(61); let count = 0;
  for (let i = 0; i < 1200 && count < 60; i++) {
    const f = FORESTS[Math.floor(r() * FORESTS.length)], a = r() * 6.283, d = f.r * (0.55 + r() * 0.55), x = f.x + Math.cos(a) * d, z = f.z + Math.sin(a) * d;
    if (!free(x, z, -0.8) || !clearOf(taken, { x, z }, 0.6) || Math.abs(x) > W / 2 - 4 || Math.abs(z) > H / 2 - 4 || f.grove === 'autumn' || f.grove === 'palm' || f.grove === 'snow' || !far(x, z, 1.3)) continue;
    count++; const cyan = r() > 0.42, col = cyan ? C.cyan : C.violet, y = height(x, z);
    for (let k = 0; k < 3; k++) { const s = k ? 0.5 + r() * 0.35 : 1.35, ox = k ? (r() - 0.5) * 1.6 : 0, oz = k ? (r() - 0.5) * 1.3 : 0; stems.cyl(0.09 * s, 0.14 * s, 0.75 * s, 5, '#cfd8dc', x + ox, y + 0.35 * s, z + oz); caps.cone(0.52 * s, 0.42 * s, 7, col, x + ox, y + 0.85 * s, z + oz, [0, r(), 0], 0.14); caps.cyl(0.52 * s, 0.36 * s, 0.09, 7, col, x + ox, y + 0.62 * s, z + oz); }
    glows.push({ x, y: 0, z, r: 3.6, color: col, k: 0.5 });
  }
  // One curiosity after another: giant mushrooms, ice crystals, bones, pumpkins.
  for (let i = 0; i < 2350 * AREA; i++) {
    const x = (r() - 0.5) * (W - 14), z = (r() - 0.5) * (H - 14), b = biomeAt({ x, z }); if (r() > (wide ? 0.05 : 0.16) || !free(x, z, 1) || !clearOf(taken, { x, z }, 1.2) || !far(x, z, 4)) continue; const y = height(x, z);
    if (b === 'swamp') { const h = 2 + r() * 2.6, c = r() > 0.5 ? '#c65a6a' : '#7e8f5e'; stems.cyl(0.22, 0.42, h, 7, '#d9d2bd', x, y + h / 2, z); stems.cone(1.7, 1.2, 9, c, x, y + h + 0.4, z, [0, r(), 0], 0.1); stems.cyl(1.7, 1.2, 0.16, 9, '#efe6cf', x, y + h - 0.18, z); for (let k = 0; k < 5; k++) stems.ball(0.17, '#fff3da', x + Math.cos(k * 1.3) * 0.85, y + h + 0.42, z + Math.sin(k * 1.3) * 0.85); spots.push({ x, z, kind: 0 }); }
    else if (b === 'snow') { for (let k = 0; k < 4; k++) caps.cone(0.34 + r() * 0.2, 1.5 + r() * 1.8, 5, k % 2 ? '#a8e4ff' : '#cdf2ff', x + (r() - 0.5) * 1.4, y + 0.7, z + (r() - 0.5) * 1.4, [(r() - 0.5) * 0.7, 0, (r() - 0.5) * 0.7], 0.1); glows.push({ x, y: 0, z, r: 3.4, color: '#8fdcff', k: 0.35 }); spots.push({ x, z, kind: 0 }); }
    else if (b === 'desert' && r() > 0.5) { stems.at(x, y, z, r() * 6, () => { for (let k = 0; k < 6; k++) for (const s of [-1, 1]) stems.box(0.12, 1.3 - k * 0.1, 0.14, '#f0e6d2', s * (0.62 - k * 0.05), 0.55, k * 0.62, [0, 0, s * 0.42]); stems.box(0.2, 0.2, 4.2, '#e6dac2', 0, 1.1, 1.4); stems.lump(0.6, '#f0e6d2', 0, 0.8, -1.1, 0.1, 1, 0.8); }); spots.push({ x, z, kind: 0 }); }
    else if (b === 'autumn' && r() > 0.6) { for (let k = 0; k < 4; k++) { const a = x + (r() - 0.5) * 2.4, c = z + (r() - 0.5) * 2.4, s = 0.35 + r() * 0.3; stems.ball(s, '#e8842e', a, y + s * 0.7, c, 1, 0.8); stems.box(0.08, 0.2, 0.08, '#5f7a3c', a, y + s * 1.5, c); } spots.push({ x, z, kind: 0 }); }
  }
  const cm = new THREE.Mesh(caps.build(), glowMat()); (cm.material as THREE.MeshBasicMaterial).color.setScalar(0.92); group.add(cm, new THREE.Mesh(stems.build(), mat));
  lush.visible = false; group.add(lush); return { group, woods, lush };
}
