import * as THREE from 'three';
import type { Skin } from '../skins.ts';
import type { Blow, Goods, Mode, Role, Side } from '../../../shared/types.ts';
import { crowd } from './crowd.ts';
import { C, Geo, TEAM, WORN, duskify } from './geo.ts';

/*
 * A rival under a hood: one cloak and one set of movements for every role, so nothing betrays who it is.
 * Own people, and rivals who were recognised, wear the full costume of their role.
 */
type Ring = number[][];
function ring(n: number, y: number, rx: number, rz: number, fold: number, dz = 0): Ring {
  return Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + 0.26, k = 1 + (i % 2 ? -fold : fold); return [Math.sin(a) * rx * k, y, Math.cos(a) * rz * k + dz]; });
}
function skin(g: Geo, a: Ring, b: Ring, color: string, shade = 1) { const n = a.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n; g.quad(a[i], a[j], b[j], b[i], color, shade * (i % 2 ? 0.93 : 1.05)); } }
/** A stack of rings: [height, half width, half depth, fold]. */
function body(g: Geo, rows: [number, number, number, number][], colors: string[], n = 12) { const r = rows.map(([y, a, b, f]) => ring(n, y, a, b, f)); for (let i = 1; i < r.length; i++) skin(g, r[i - 1], r[i], colors[Math.min(colors.length - 1, i - 1)], 0.96 + i * 0.03); }

function band(g: Geo, s: Skin) {
  const at = (a: number, y: number, r: number, fn: () => void) => g.at(Math.sin(a) * r, y, Math.cos(a) * r * 0.95, a, fn);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * 6.283;
    if (s.band === 'stripes' && i % 2 === 0) at(a, 0.62, 0.86, () => g.box(0.13, 0.72, 0.04, s.trim, 0, 0, 0, [-0.2, 0, 0]));
    if (s.band === 'diamonds') at(a, 0.52, 0.89, () => g.box(0.17, 0.17, 0.04, s.trim, 0, 0, 0, [-0.2, 0, 0.785]));
    if (s.band === 'patches' && i % 3 === 0) at(a + 0.2, 0.6 + (i % 2) * 0.35, 0.83 - (i % 2) * 0.09, () => { g.box(0.3, 0.3, 0.04, s.main, 0, 0, 0, [-0.2, 0, 0.15]); g.box(0.3, 0.035, 0.05, s.trim, 0, 0.15, 0.01, [-0.2, 0, 0.15]); });
  }
}
export function cloak(s: Skin) {
  const g = new Geo(1), n = 16, c = s.cloak;
  body(g, [[0.08, 0.93, 0.89, 0.1], [0.13, 0.95, 0.91, 0.1], [0.27, 0.91, 0.87, 0.1], [0.6, 0.8, 0.76, 0.085], [1.0, 0.7, 0.65, 0.06], [1.45, 0.6, 0.53, 0.04], [1.85, 0.59, 0.47, 0.02], [2.2, 0.27, 0.25, 0]], [s.trim, s.trim, c], n);
  // Shoulder cape in two layers, sewn with a trim.
  skin(g, ring(n, 1.42, 0.83, 0.71, 0.07), ring(n, 1.51, 0.81, 0.69, 0.07), s.trim); skin(g, ring(n, 1.51, 0.81, 0.69, 0.07), ring(n, 1.8, 0.7, 0.58, 0.04), s.main, 0.96); skin(g, ring(n, 1.8, 0.7, 0.58, 0.04), ring(n, 2.06, 0.47, 0.4, 0.02), s.main, 1.05); skin(g, ring(n, 2.06, 0.47, 0.4, 0.02), ring(n, 2.28, 0.27, 0.25, 0), s.main, 1.1);
  // Wide sleeves folded in front, hands hidden inside.
  for (const k of [-1, 1]) { g.loft([[k * 0.56, 1.72, 0.05, 0.17, 0.16], [k * 0.66, 1.38, 0.2, 0.19, 0.18], [k * 0.48, 1.18, 0.5, 0.19, 0.18], [k * 0.16, 1.14, 0.7, 0.18, 0.17], [k * 0.02, 1.13, 0.71, 0.19, 0.18]], 8, c); g.loft([[k * 0.08, 1.135, 0.71, 0.2, 0.19], [k * 0.015, 1.13, 0.715, 0.205, 0.195]], 8, s.trim); }
  g.box(0.05, 0.9, 0.05, s.dark, 0, 0.62, 0.8, [0.18, 0, 0]); g.ball(0.1, s.trim, 0, 2.02, 0.45, 1); g.ball(0.05, s.main, 0, 2.02, 0.54); for (const k of [-1, 1]) g.box(0.035, 0.42, 0.035, s.trim, k * 0.06, 1.8, 0.56, [-0.35, 0, k * 0.1]); band(g, s); return g.build();
}
/** Origin at the neck, opening towards +z. */
export function hood(s: Skin) {
  const g = new Geo(2), c = s.cloak, n = 14, y = 0.3;
  /** Pointed at the top, narrow at the chin. */
  const arch = (w: number, top: number, bot: number, z: number, lean: number): Ring => Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, sn = Math.sin(a), cs = Math.cos(a), t = Math.max(0, cs); return [sn * w * (cs < 0 ? 1 - cs * cs * 0.18 : 1 - t * t * 0.16), y + (cs > 0 ? cs * top + t ** 6 * 0.08 : cs * bot), z + t * lean]; });
  const rim = arch(0.42, 0.6, 0.42, 0.38, 0.2), lip = arch(0.475, 0.665, 0.455, 0.33, 0.19), mid = arch(0.525, 0.67, 0.47, 0.03, 0.02), rear = arch(0.47, 0.56, 0.44, -0.28, -0.06), back = arch(0.26, 0.33, 0.3, -0.52, -0.14), inner = arch(0.345, 0.48, 0.36, 0.24, 0.1), tip = [0, y + 0.3, -0.98];
  const S = (a: Ring, b: Ring, col: string, k = 1) => { for (let i = 0; i < n; i++) { const j = (i + 1) % n; g.quad(a[i], a[j], b[j], b[i], col, k * (i % 2 ? 0.95 : 1.05)); } };
  S(rim, lip, s.trim, 1.08); S(lip, mid, c, 1.2); S(mid, rear, c, 1.1); S(rear, back, c, 0.98); for (let i = 0; i < n; i++) g.tri(back[i], back[(i + 1) % n], tip, c, i % 2 ? 0.86 : 0.96); g.ball(0.055, s.trim, 0, y + 0.29, -1.0);
  S(inner, rim, '#15131f'); for (let i = 1; i < n - 1; i++) g.tri(inner[0], inner[i + 1], inner[i], '#07060c');
  for (const k of [-1, 1]) g.ball(0.042, '#ffe9b0', k * 0.12, 0.34, 0.3, 0, 0.7); return g.build();
}
export const logs = () => { const g = new Geo(9); for (const [x, y] of [[-0.2, 0], [0.2, 0], [0, 0.32]]) { g.cyl(0.19, 0.19, 1.9, 7, '#7a553c', x, y, 0, [Math.PI / 2, 0, 0]); for (const s of [-1, 1]) g.cyl(0.15, 0.15, 0.04, 7, '#dcb98a', x, y, s * 0.96, [Math.PI / 2, 0, 0]); } return g.build(); };
/** Two poles and rungs, standing upright; the foot is the origin. */
export function ladderGeo(h: number) { const g = new Geo(12); for (const k of [-1, 1]) g.loft([[k * 0.36, 0, 0, 0.07], [k * 0.31, h, 0, 0.055]], 6, '#8a6343', undefined, 0.1); for (let y = 0.35; y < h - 0.1; y += 0.46) g.cyl(0.045, 0.045, 0.72, 5, '#b08a5c', 0, y, 0, [0, 0, Math.PI / 2]); return g; }
const sack = () => new Geo(9).lump(0.56, '#d8b36a', 0, 0, 0, 0.1, 1, 0.95, 0.06, true).cyl(0.16, 0.24, 0.24, 6, '#b98f4c', 0, 0.55, 0).box(0.1, 0.1, 0.9, '#8a6a42', -0.18, 0.5, 0.45, [0.3, 0, 0]).build();
const blocks = () => { const g = new Geo(9); g.box(0.85, 0.6, 0.6, '#b4b7c3', 0, 0, 0, undefined, 0.06).box(0.6, 0.5, 0.5, '#8f93a2', 0.08, 0.52, 0, [0, 0.3, 0], 0.06).box(1, 0.1, 0.1, '#8a6a42', 0, -0.36, 0.2); return g.build(); };
type Who = 'king' | 'knight' | 'thief' | 'witch' | 'peasant' | 'archer';
/** Boot and trouser leg; under a cloak only the dark boot shows. */
function leg(role: Who | null) {
  const g = new Geo(3), [boot, cloth] = { king: ['#4a2f2a', '#d9cfbf'], knight: ['#7d8498', '#959cb0'], thief: ['#2a2530', '#3a3541'], witch: ['#2a2036', '#3a2a4a'], peasant: ['#5a4030', '#7d6a50'], archer: ['#4a3426', '#6d6248'], none: ['#2a2028', '#2a2028'] }[role ?? 'none'];
  g.loft([[0, 0.1, -0.14, 0.1, 0.09], [0, 0.1, 0.06, 0.13, 0.11], [0, 0.075, 0.24, 0.125, 0.075], [0, 0.06, 0.35, 0.07, 0.04]], 7, boot); g.box(0.24, 0.04, 0.5, '#1d181c', 0, 0.02, 0.08); if (!role) return g.build();
  g.loft([[0, 0.12, -0.01, 0.125, 0.13], [0, 0.34, -0.02, 0.14, 0.15], [0, 0.56, 0, 0.165, 0.17]], 8, boot); g.loft([[0, 0.5, 0, 0.14, 0.15], [0, 0.8, 0.02, 0.17, 0.18], [0, 1.06, 0, 0.2, 0.2]], 8, cloth);
  if (role === 'knight') { g.ball(0.13, '#aab1c4', 0, 0.62, 0.12, 1); g.box(0.05, 0.36, 0.05, '#b9c0d2', 0, 0.36, 0.14, [0.03, 0, 0]); } else { g.cyl(0.18, 0.185, 0.09, 8, role === 'king' ? '#e8e0d0' : boot, 0, 0.55, 0); if (role === 'thief' || role === 'peasant') for (const y of [0.24, 0.38]) g.cyl(0.15, 0.15, 0.035, 8, role === 'thief' ? '#6a5038' : '#c0a67c', 0, y, -0.01); }
  return g.build();
}

const HAIR: Record<Who, string> = { king: '#80705f', knight: '#5a3d2b', thief: '#2e2730', witch: '#a9a5b8', peasant: '#96673a', archer: '#6b4a30' };
/** Head with a chin, a nose and real eyelids. The neck is the origin. */
function face(g: Geo, role: Who) {
  const hair = HAIR[role], pale = role === 'witch' ? '#cfae98' : C.skin, shade = '#b98768';
  g.loft([[0, -0.12, 0, 0.17, 0.17], [0, 0.1, 0.01, 0.15, 0.15]], 8, shade); g.loft([[0, 0.03, 0.1, 0.09, 0.08], [0, 0.1, 0.06, 0.19, 0.21], [0, 0.24, 0.03, 0.275, 0.29], [0, 0.42, 0.01, 0.3, 0.31], [0, 0.58, -0.01, 0.27, 0.28], [0, 0.7, -0.03, 0.13, 0.15]], 10, pale, undefined, 0.03);
  g.loft([[0, 0.45, 0.3, 0.035, 0.03], [0, 0.34, 0.37, 0.045, 0.05], [0, 0.27, 0.35, 0.06, 0.045], [0, 0.25, 0.3, 0.03]], 5, role === 'witch' ? pale : '#cf9a78');
  for (const k of [-1, 1]) { g.box(0.085, 0.06, 0.03, '#f4eee6', k * 0.12, 0.4, 0.3, [0, k * 0.3, 0]); g.box(0.045, 0.06, 0.035, role === 'witch' ? '#3a7a6a' : '#2a2026', k * 0.115, 0.4, 0.306, [0, k * 0.3, 0]); g.box(0.105, 0.025, 0.05, shade, k * 0.12, 0.44, 0.3, [0, k * 0.3, 0]); g.box(0.125, 0.035, 0.05, hair, k * 0.125, 0.485, 0.3, [0, k * 0.3, k * -0.14]); g.loft([[k * 0.27, 0.42, 0.02, 0.03, 0.03], [k * 0.33, 0.36, 0, 0.025, 0.07], [k * 0.29, 0.28, 0.02, 0.02, 0.03]], 5, pale); }
  g.box(0.13, 0.022, 0.03, '#8d5345', 0, 0.17, 0.27); return hair;
}
/** Costume without the arms. Feet at zero, neck at 2.12. */
export function costume(role: Who, s: Skin) {
  const g = new Geo(7), Y = 2.12, steel = '#a4abbd', bright = '#c3c9d8';
  if (role === 'king') {
    body(g, [[0.26, 0.66, 0.62, 0.09], [0.4, 0.63, 0.59, 0.08], [0.8, 0.52, 0.47, 0.06], [1.2, 0.42, 0.36, 0.03], [1.55, 0.5, 0.38, 0.01], [1.8, 0.5, 0.37, 0.01], [2.14, 0.2, 0.19, 0]], [s.trim, s.main], 14);
    // A long cape, open in front, lined with the trim, and an ermine collar.
    const p = (t: number, r: number, y: number) => [Math.sin(t) * r, y, Math.cos(t) * r * 0.95 - 0.04], rows = [[0.1, 1.06], [0.34, 1.0], [1.0, 0.74], [1.6, 0.6], [2.0, 0.44]]; for (let i = 0; i < 12; i++) { const a = Math.PI + (i - 6) * 0.3, b = a + 0.3, f = i % 2 ? 0.96 : 1.05; for (let k = 1; k < rows.length; k++) { const [y0, r0] = rows[k - 1], [y1, r1] = rows[k], fold = (r: number, o: number) => r * (1 + (((i + o) % 2) * 2 - 1) * 0.045 * (1.2 - y0 * 0.4)); g.quad(p(b, fold(r0, 1), y0), p(a, fold(r0, 0), y0), p(a, fold(r1, 0), y1), p(b, fold(r1, 1), y1), k === 1 ? '#efe8da' : s.dark, f); g.quad(p(a, r0 * 0.93, y0 + 0.02), p(b, r0 * 0.93, y0 + 0.02), p(b, r1 * 0.93, y1), p(a, r1 * 0.93, y1), s.trim, 0.7 * f); } }
    skin(g, ring(14, 1.7, 0.7, 0.58, 0.05), ring(14, 1.95, 0.55, 0.47, 0.04), '#efe8da'); skin(g, ring(14, 1.95, 0.55, 0.47, 0.04), ring(14, 2.18, 0.28, 0.27, 0.02), '#f7f1e6'); for (let i = 0; i < 14; i++) { const a = i * 0.449; g.box(0.035, 0.1, 0.05, '#2a2530', Math.sin(a) * (0.6 - (i % 2) * 0.08), 1.84 + (i % 2) * 0.12, Math.cos(a) * (0.51 - (i % 2) * 0.07), [-0.5, 0, 0]); }
    for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.2; g.ball(0.05, C.gold, Math.sin(a) * 0.52, 1.72 - Math.cos(a) * 0.14, 0.36 + Math.cos(a) * 0.12, 0); } g.ball(0.1, '#b8323c', 0, 1.52, 0.46, 1);
    g.cyl(0.46, 0.46, 0.12, 14, '#5a3a2a', 0, 1.18, 0); g.box(0.2, 0.17, 0.06, C.gold, 0, 1.18, 0.41); g.box(0.16, 0.8, 0.04, s.trim, 0, 0.72, 0.53, [-0.24, 0, 0]); for (const y of [0.5, 0.75, 1]) g.box(0.08, 0.08, 0.04, s.main, 0, y, 0.6 - (y - 0.5) * 0.26, [-0.24, 0, 0.785]);
  } else if (role === 'knight') {
    body(g, [[0.7, 0.5, 0.42, 0.05], [0.95, 0.45, 0.38, 0.03], [1.15, 0.41, 0.33, 0], [1.5, 0.52, 0.41, 0], [1.8, 0.51, 0.38, 0], [2.0, 0.34, 0.28, 0], [2.18, 0.2, 0.2, 0]], ['#7f869a', '#8b92a6', steel, bright, steel, '#8b92a6'], 12);
    // Surcoat in team colours over the plate, split at the sides.
    for (const k of [1, -1]) { const q = (x: number, y: number, z: number) => [x * k, y, z * k], rows = [[0.38, 0.33, 0.56], [0.8, 0.31, 0.5], [1.14, 0.29, 0.39], [1.5, 0.31, 0.46], [1.86, 0.24, 0.4]]; for (let i = 1; i < rows.length; i++) { const [y0, w0, z0] = rows[i - 1], [y1, w1, z1] = rows[i]; g.quad(q(-w0, y0, z0 - 0.05), q(0, y0, z0 + 0.02), q(0, y1, z1 + 0.02), q(-w1, y1, z1 - 0.05), s.main, 1.02); g.quad(q(0, y0, z0 + 0.02), q(w0, y0, z0 - 0.05), q(w1, y1, z1 - 0.05), q(0, y1, z1 + 0.02), s.main, 0.93); if (i === 1) { g.quad(q(-w0, y0 - 0.07, z0 - 0.04), q(0, y0 - 0.07, z0 + 0.03), q(0, y0, z0 + 0.03), q(-w0, y0, z0 - 0.04), s.trim); g.quad(q(0, y0 - 0.07, z0 + 0.03), q(w0, y0 - 0.07, z0 - 0.04), q(w0, y0, z0 - 0.04), q(0, y0, z0 + 0.03), s.trim, 0.93); } } g.box(0.1, 0.42, 0.04, s.trim, 0, 1.52, k * 0.48); g.box(0.32, 0.1, 0.04, s.trim, 0, 1.58, k * 0.475); }
    g.cyl(0.45, 0.45, 0.11, 12, '#4f362a', 0, 1.12, 0); g.box(0.17, 0.15, 0.06, C.gold, 0, 1.12, 0.45); g.box(0.16, 0.22, 0.14, '#5f4433', -0.38, 1.0, 0.24, [0, -0.7, 0]); g.box(0.09, 0.85, 0.06, '#4a342a', -0.5, 0.78, -0.12, [0.45, 0, 0.12]);
    for (const k of [-1, 1]) { g.lump(0.27, bright, k * 0.58, 1.9, 0, 0.02, 1, 0.82, 0.05); g.cyl(0.25, 0.29, 0.07, 10, s.trim, k * 0.61, 1.8, 0, [0, 0, k * 0.35]); g.cyl(0.22, 0.25, 0.1, 10, steel, k * 0.635, 1.71, 0, [0, 0, k * 0.35]); }
  } else if (role === 'thief') {
    body(g, [[0.7, 0.5, 0.44, 0.09], [0.95, 0.43, 0.37, 0.06], [1.2, 0.35, 0.3, 0.02], [1.55, 0.45, 0.35, 0], [1.8, 0.46, 0.34, 0], [2.14, 0.19, 0.18, 0]], ['#3c3743', '#443e4b', '#4a4452', '#46404e'], 12);
    // Bandolier with knives, a belt of pouches, and a ragged half cape.
    g.box(0.09, 1.0, 0.04, '#6b4d34', 0, 1.56, 0.385, [-0.06, 0, 0.62]); g.box(0.09, 1.0, 0.04, '#6b4d34', 0, 1.56, -0.37, [0.06, 0, -0.62]); for (let i = 0; i < 3; i++) { const t = (i - 1) * 0.2; g.box(0.05, 0.17, 0.03, '#b9c1d2', t * 1.05 - 0.02, 1.52 + t * 1.3 * -1, 0.42, [0, 0, -0.95]); g.box(0.05, 0.1, 0.04, '#2a2228', t * 1.05 + 0.08, 1.59 - t * 1.3, 0.43, [0, 0, -0.95]); }
    g.cyl(0.39, 0.4, 0.1, 12, '#6b4d34', 0, 1.17, 0); g.box(0.13, 0.13, 0.05, C.gold, 0, 1.17, 0.36); for (const [x, z, a] of [[-0.25, 0.29, -0.6], [0.26, 0.28, 0.6], [0.4, -0.02, 1.57]]) g.at(x, 1.05, z, a, () => { g.box(0.17, 0.18, 0.1, '#7d5d40'); g.box(0.18, 0.07, 0.11, '#6b4d34', 0, 0.07, 0.005); });
    for (let i = 0; i < 8; i++) { const a = 2.15 + i * 0.27, b = a + 0.27, p = (t: number, r: number, y: number) => [Math.sin(t) * r, y, Math.cos(t) * r * 0.9], lo = 0.7 + ((i * 3) % 4) * 0.09, lo2 = 0.7 + ((i * 3 + 3) % 4) * 0.09, k = i % 2 ? 0.9 : 1.04; g.quad(p(b, 0.7, lo2), p(a, 0.7, lo), p(a, 0.56, 1.4), p(b, 0.56, 1.4), s.main, k); g.quad(p(b, 0.56, 1.4), p(a, 0.56, 1.4), p(a, 0.4, 2.02), p(b, 0.4, 2.02), s.main, k * 1.05); }
    skin(g, ring(12, 1.9, 0.46, 0.4, 0.06), ring(12, 2.08, 0.4, 0.36, 0.05), s.main, 0.95); skin(g, ring(12, 2.08, 0.4, 0.36, 0.05), ring(12, 2.26, 0.27, 0.27, 0.02), s.main, 1.05); g.loft([[0.2, 1.98, 0.36, 0.09, 0.05], [0.27, 1.7, 0.42, 0.11, 0.04], [0.3, 1.42, 0.42, 0.12, 0.03]], 6, s.main); g.box(0.24, 0.07, 0.08, s.trim, 0.3, 1.44, 0.42);
  } else if (role === 'witch') {
    const v = ['#43346a', '#4b3b74', '#54427f', '#4b3b74', '#54427f'];
    body(g, [[0.06, 0.9, 0.86, 0.13], [0.2, 0.87, 0.83, 0.13], [0.5, 0.7, 0.66, 0.1], [0.9, 0.53, 0.49, 0.07], [1.28, 0.35, 0.3, 0.02], [1.6, 0.43, 0.34, 0], [1.82, 0.43, 0.33, 0], [2.14, 0.18, 0.17, 0]], [s.trim, ...v], 16);
    // Overskirt parted in front, a sash, bottles at the belt and stars on the hem.
    for (let i = 0; i < 10; i++) { const a = 0.55 + i * 0.518, b = a + 0.518, p = (t: number, r: number, y: number) => [Math.sin(t) * r, y, Math.cos(t) * r * 0.95], lo = 0.44 + (i % 2) * 0.1, lo2 = 0.44 + ((i + 1) % 2) * 0.1; g.quad(p(a, 0.8, lo), p(b, 0.8, lo2), p(b, 0.4, 1.27), p(a, 0.4, 1.27), s.dark, i % 2 ? 0.95 : 1.08); }
    g.cyl(0.385, 0.41, 0.17, 14, s.main, 0, 1.27, 0); g.loft([[0.16, 1.24, 0.36, 0.08, 0.04], [0.2, 0.9, 0.5, 0.09, 0.03], [0.22, 0.62, 0.64, 0.1, 0.02]], 5, s.main); for (const [x, c] of [[-0.3, '#5ac8a0'], [-0.18, '#d06a8a']] as const) { g.ball(0.075, c, x, 1.08, 0.4, 1); g.cyl(0.03, 0.03, 0.08, 5, '#d8cba8', x, 1.17, 0.39); }
    for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.35; g.at(Math.sin(a) * 0.8, 0.36, Math.cos(a) * 0.76, a, () => g.box(0.1, 0.1, 0.03, s.trim, 0, 0, 0, [-0.4, 0, 0.785])); }
    skin(g, ring(14, 1.68, 0.62, 0.52, 0.08), ring(14, 1.92, 0.5, 0.43, 0.05), s.main); skin(g, ring(14, 1.92, 0.5, 0.43, 0.05), ring(14, 2.18, 0.26, 0.25, 0.02), s.main, 1.08); g.ball(0.085, C.cyan, 0, 1.92, 0.46, 1); g.cyl(0.11, 0.11, 0.04, 8, C.gold, 0, 1.92, 0.43, [1.4, 0, 0]);
  } else if (role === 'archer') {
    // Leather jerkin over a tunic in team colours, a quiver on the back and a horn at the belt.
    body(g, [[0.62, 0.52, 0.46, 0.08], [0.9, 0.46, 0.4, 0.05], [1.18, 0.38, 0.33, 0.02], [1.55, 0.47, 0.37, 0], [1.8, 0.47, 0.35, 0], [2.14, 0.19, 0.18, 0]], [s.main, s.main, '#7d5c3e', '#8a6645', '#7d5c3e'], 12);
    for (const k of [-1, 1]) g.box(0.07, 0.8, 0.04, '#5f4330', k * 0.12, 1.55, 0.39, [-0.05, 0, k * -0.12]); g.cyl(0.42, 0.42, 0.11, 12, '#4a3222', 0, 1.15, 0); g.box(0.14, 0.14, 0.05, C.gold, 0, 1.15, 0.4); g.box(0.09, 1.05, 0.04, '#5f4330', 0, 1.6, 0.4, [-0.06, 0, -0.62]); g.loft([[0.34, 1.0, 0.24, 0.03], [0.42, 0.9, 0.3, 0.05], [0.44, 0.78, 0.22, 0.07]], 6, '#e6dcc4');
    g.at(-0.14, 1.72, -0.42, 0, () => { g.loft([[0.16, -0.5, 0, 0.1], [0, 0, 0, 0.13], [-0.12, 0.36, 0, 0.14]], 8, '#6b4a30'); for (let i = 0; i < 6; i++) { const x = -0.13 + (i % 3) * 0.08 - 0.06, z = (i > 2 ? 0.06 : -0.05); g.cyl(0.014, 0.014, 0.5, 4, '#c9a878', x - 0.04, 0.56, z, [0, 0, 0.32]); g.box(0.07, 0.16, 0.015, i % 2 ? s.trim : '#f4efe4', x - 0.1, 0.76, z, [0, 0, 0.32]); } });
    skin(g, ring(12, 1.86, 0.44, 0.38, 0.05), ring(12, 2.24, 0.25, 0.25, 0.02), s.main, 0.96);
  } else {
    body(g, [[0.68, 0.53, 0.47, 0.09], [0.9, 0.47, 0.41, 0.06], [1.18, 0.42, 0.36, 0.02], [1.55, 0.5, 0.39, 0.01], [1.8, 0.49, 0.37, 0.01], [2.14, 0.2, 0.19, 0]], ['#d8cbae', '#dfd3b8', '#e6dbc2'], 12);
    // Waistcoat in team colours, open in front, with patches, a belt, a rope and an apron.
    for (let i = 0; i < 12; i++) { const a = 0.36 + i * 0.4633, b = a + 0.4633, p = (t: number, r: number, y: number, d = 0.8) => [Math.sin(t) * r, y, Math.cos(t) * r * d], k = i % 2 ? 0.94 : 1.04; g.quad(p(a, 0.47, 1.16, 0.88), p(b, 0.47, 1.16, 0.88), p(b, 0.55, 1.56), p(a, 0.55, 1.56), s.main, k); g.quad(p(a, 0.55, 1.56), p(b, 0.55, 1.56), p(b, 0.44, 1.94), p(a, 0.44, 1.94), s.main, k * 1.05); }
    for (const k of [-1, 1]) g.loft([[k * 0.17, 1.17, 0.41, 0.03], [k * 0.2, 1.56, 0.445, 0.03], [k * 0.17, 1.94, 0.36, 0.03]], 5, s.trim); for (const y of [1.3, 1.5, 1.7]) g.ball(0.028, '#8a6a42', 0, y, 0.4 + (y === 1.5 ? 0.01 : 0)); g.box(0.16, 0.15, 0.03, s.dark, 0.34, 1.38, 0.32, [0, 0.75, 0.1]);
    g.cyl(0.445, 0.45, 0.1, 12, '#5f4330', 0, 1.14, 0); g.box(0.14, 0.13, 0.05, '#b08a4a', 0, 1.14, 0.41); g.loft([[0, 1.08, 0.42, 0.24, 0.03], [0, 0.8, 0.49, 0.27, 0.03], [0, 0.6, 0.53, 0.25, 0.03]], 6, '#b3966c'); g.box(0.17, 0.15, 0.03, '#8d7350', 0.07, 0.78, 0.53, [-0.12, 0, 0.1]); g.cyl(0.13, 0.13, 0.06, 9, '#c2a676', -0.44, 0.98, 0.1, [0, 0, 1.57]);
    skin(g, ring(10, 1.98, 0.35, 0.31, 0.05), ring(10, 2.17, 0.23, 0.23, 0.02), s.trim, 0.95); g.tri([-0.1, 2.02, 0.34], [0.1, 2.02, 0.34], [0, 1.82, 0.4], s.trim);
  }
  g.at(0, Y, 0, 0, () => {
    const hair = face(g, role); if (role !== 'knight') g.loft([[0, 0.16, -0.1, 0.2, 0.17], [0, 0.32, -0.08, 0.32, 0.26], [0, 0.52, -0.06, 0.335, 0.29], [0, 0.68, -0.04, 0.27, 0.27], [0, 0.77, -0.04, 0.1, 0.12]], 10, hair, undefined, 0.1);
    if (role === 'king') {
      // Combed beard and moustache under a low crown with a velvet cap.
      g.loft([[0, 0.2, 0.17, 0.22, 0.13], [0, 0.06, 0.2, 0.23, 0.15], [0, -0.1, 0.24, 0.15, 0.11], [0, -0.26, 0.26, 0.04, 0.04]], 8, hair, undefined, 0.12); for (const k of [-1, 1]) { g.loft([[0, 0.21, 0.33, 0.035], [k * 0.1, 0.2, 0.33, 0.04], [k * 0.21, 0.15, 0.27, 0.012]], 5, '#92816e'); g.loft([[k * 0.25, 0.42, 0.12, 0.05, 0.08], [k * 0.23, 0.2, 0.16, 0.06, 0.09]], 5, hair); }
      g.cyl(0.36, 0.345, 0.15, 12, C.gold, 0, 0.66, -0.02); g.cyl(0.372, 0.372, 0.035, 12, '#e8bb58', 0, 0.59, -0.02); g.lump(0.31, s.main, 0, 0.76, -0.02, 0.05, 1, 0.75); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283, x = Math.sin(a), z = Math.cos(a); g.at(x * 0.355, 0.72, z * 0.355 - 0.02, a, () => { g.cone(0.085, 0.23, 4, '#e0b04c', 0, 0.09, 0, [0, 0.785, 0]); g.ball(0.032, '#f7e2a4', 0, 0.22, 0); g.ball(0.035, i % 2 ? '#b8323c' : '#e9f1f7', 0, -0.06, 0.02); }); } g.box(0.05, 0.14, 0.05, C.gold, 0, 1.04, -0.02); g.box(0.12, 0.045, 0.05, C.gold, 0, 1.06, -0.02);
    } else if (role === 'knight') {
      g.loft([[0, 0.06, -0.02, 0.3, 0.29], [0, 0.3, 0, 0.35, 0.36], [0, 0.55, -0.01, 0.35, 0.36], [0, 0.76, -0.03, 0.25, 0.27], [0, 0.88, -0.04, 0.07, 0.09]], 12, bright, undefined, 0.04); g.loft([[0, 0.02, 0.2, 0.17, 0.13], [0, 0.22, 0.24, 0.22, 0.17], [0, 0.34, 0.25, 0.22, 0.14]], 8, steel);
      g.box(0.5, 0.055, 0.1, '#15131f', 0, 0.41, 0.33); g.box(0.055, 0.5, 0.07, C.gold, 0, 0.5, 0.36, [-0.06, 0, 0]); for (const k of [-1, 1]) { g.ball(0.06, C.gold, k * 0.35, 0.42, 0.02, 1); for (const y of [0.16, 0.23]) g.box(0.03, 0.03, 0.05, '#15131f', k * 0.1, y, 0.4); } g.cyl(0.32, 0.34, 0.06, 12, '#8b92a6', 0, 0.03, -0.02);
      g.loft([[0, 0.84, 0.1, 0.05, 0.07], [0, 1.04, 0.02, 0.08, 0.13], [0, 1.1, -0.2, 0.09, 0.15], [0, 0.94, -0.42, 0.08, 0.13], [0, 0.66, -0.56, 0.05, 0.09], [0, 0.4, -0.6, 0.015, 0.02]], 7, s.main, undefined, 0.12);
    } else if (role === 'witch') {
      for (const k of [-1, 1]) g.loft([[k * 0.24, 0.5, 0.1, 0.08, 0.12], [k * 0.3, 0.2, 0.12, 0.08, 0.1], [k * 0.29, -0.14, 0.2, 0.07, 0.08], [k * 0.25, -0.42, 0.26, 0.02]], 6, hair, undefined, 0.12); g.loft([[0, 0.4, -0.25, 0.25, 0.1], [0, 0, -0.3, 0.26, 0.1], [0, -0.45, -0.4, 0.14, 0.06]], 7, hair, undefined, 0.12);
      // A bent hat with a wavy brim.
      const n = 16, brim = (r: number, y: number): Ring => Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.283; return [Math.sin(a) * r, y + Math.sin(a * 2 + 0.6) * r * 0.1, Math.cos(a) * r * 0.96 - 0.02]; }); skin(g, brim(0.36, 0.62), brim(0.82, 0.58), s.dark, 0.8); skin(g, brim(0.82, 0.58), brim(0.85, 0.62), s.trim); skin(g, brim(0.85, 0.62), brim(0.36, 0.7), s.dark, 1.1);
      g.loft([[0, 0.64, -0.02, 0.37, 0.36], [0, 0.9, -0.03, 0.27, 0.27], [0.03, 1.2, -0.09, 0.18, 0.18], [0.1, 1.44, -0.22, 0.115, 0.11], [0.2, 1.52, -0.42, 0.06, 0.06], [0.26, 1.44, -0.58, 0.012]], 10, s.main, undefined, 0.07); g.cyl(0.345, 0.375, 0.13, 12, s.trim, 0, 0.74, -0.02); g.box(0.16, 0.16, 0.05, C.gold, 0, 0.74, 0.35, [-0.1, 0, 0]); g.box(0.08, 0.08, 0.06, s.dark, 0, 0.74, 0.355, [-0.1, 0, 0]);
    } else if (role === 'archer') {
      g.loft([[0, 0.12, 0.2, 0.15, 0.08], [0, 0.03, 0.17, 0.12, 0.07]], 7, '#5a3d28', undefined, 0.1);
      // A pointed hood that frames the face.
      g.loft([[0, -0.05, -0.08, 0.3, 0.27], [0, 0.3, -0.12, 0.37, 0.3], [0, 0.62, -0.1, 0.35, 0.32], [0, 0.82, -0.16, 0.2, 0.22], [0, 0.88, -0.42, 0.09, 0.1], [0, 0.74, -0.66, 0.02]], 10, s.main, undefined, 0.07); for (const k of [-1, 1]) g.loft([[k * 0.24, 0.08, 0.2, 0.06, 0.09], [k * 0.31, 0.38, 0.17, 0.06, 0.1], [k * 0.2, 0.68, 0.16, 0.07, 0.09]], 6, s.dark); g.loft([[-0.18, 0.7, 0.17, 0.05], [0, 0.75, 0.2, 0.06], [0.18, 0.7, 0.17, 0.05]], 6, s.dark);
    } else if (role === 'thief') {
      g.loft([[-0.27, 0.4, 0.2, 0.02, 0.05], [-0.14, 0.4, 0.31, 0.02, 0.07], [0, 0.4, 0.345, 0.02, 0.06], [0.14, 0.4, 0.31, 0.02, 0.07], [0.27, 0.4, 0.2, 0.02, 0.05]], 4, '#1b1820'); for (const k of [-1, 1]) g.box(0.07, 0.04, 0.03, '#f1ead8', k * 0.12, 0.4, 0.345, [0, k * 0.3, k * 0.1]); g.box(0.09, 0.05, 0.03, hair, 0, 0.09, 0.27);
      // Hunter's cap with a long feather.
      g.loft([[0, 0.55, -0.02, 0.38, 0.4], [0, 0.7, -0.05, 0.33, 0.35], [0, 0.86, -0.1, 0.2, 0.26], [0, 0.92, -0.16, 0.05, 0.12]], 10, s.dark, undefined, 0.06); g.loft([[0, 0.6, 0.3, 0.32, 0.04], [0, 0.55, 0.52, 0.2, 0.03], [0, 0.5, 0.68, 0.03, 0.02]], 7, s.dark); g.cyl(0.375, 0.39, 0.07, 12, s.trim, 0, 0.62, -0.03); g.loft([[0.33, 0.66, 0, 0.03, 0.02], [0.4, 0.92, -0.14, 0.075, 0.02], [0.4, 1.12, -0.36, 0.08, 0.02], [0.34, 1.16, -0.6, 0.01]], 6, s.trim);
    } else {
      g.loft([[0, 0.16, 0.2, 0.17, 0.09], [0, 0.07, 0.19, 0.16, 0.1], [0, 0, 0.16, 0.07, 0.06]], 7, '#8a5f38', undefined, 0.12); const n = 14, brim = (r: number, y: number): Ring => Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.283; return [Math.sin(a) * r, y - Math.abs(Math.sin(a)) * r * 0.07 + Math.sin(a * 3) * 0.02, Math.cos(a) * r - 0.02]; });
      skin(g, brim(0.34, 0.6), brim(0.76, 0.58), '#b39050', 0.85); skin(g, brim(0.76, 0.58), brim(0.77, 0.62), '#a07e42'); skin(g, brim(0.77, 0.62), brim(0.36, 0.67), '#d0ae68'); g.loft([[0, 0.6, -0.02, 0.38, 0.38], [0, 0.8, -0.02, 0.34, 0.34], [0, 0.95, -0.02, 0.24, 0.24], [0, 0.99, -0.02, 0.08, 0.08]], 11, '#c9a65f', undefined, 0.07); g.cyl(0.375, 0.385, 0.08, 12, s.main, 0, 0.69, -0.02); g.loft([[0.12, 0.17, 0.3, 0.012], [0.3, 0.13, 0.46, 0.01]], 4, '#d9c06a');
    }
  });
  return g.build();
}
/** Bent arm with a hand, from the shoulder. `k` is 1 for the right one, -1 for the left. */
function limb(g: Geo, role: Who, s: Skin, k: number) {
  const [c, low] = { king: [s.main, '#efe8da'], knight: ['#8b92a6', '#aab1c4'], thief: ['#4a4452', '#2f2a36'], witch: ['#54427f', '#4b3b74'], peasant: ['#e6dbc2', C.skin], archer: [s.main, '#6b4a30'] }[role], w = role === 'king' ? 0.165 : role === 'thief' ? 0.125 : 0.145;
  g.loft([[k * -0.03, 0.06, 0, w * 0.9, w], [k * 0.04, -0.18, 0, w * 1.05, w * 1.1], [k * 0.09, -0.44, 0.01, w * 0.85, w * 0.9]], 8, c); if (role === 'peasant') g.cyl(w * 1.08, w * 1.1, 0.1, 8, '#d3c6a8', k * 0.085, -0.4, 0.01);
  if (role === 'witch') g.loft([[k * 0.085, -0.4, 0, w * 0.9, w * 0.9], [k * 0.11, -0.6, 0.14, w * 1.3, w * 1.3], [k * 0.12, -0.72, 0.27, w * 1.8, w * 1.7]], 9, low); else g.loft([[k * 0.09, -0.4, 0, w * 0.88, w * 0.92], [k * 0.12, -0.62, 0.15, w * 0.82, w * 0.84], [k * 0.13, -0.77, 0.3, w * 0.66, w * 0.68]], 8, low);
  if (role === 'knight') { g.ball(0.13, '#c3c9d8', k * 0.1, -0.44, -0.02, 1); g.loft([[k * 0.125, -0.66, 0.2, 0.125, 0.125], [k * 0.13, -0.77, 0.31, 0.15, 0.15]], 8, '#c3c9d8'); } else if (role === 'king') g.loft([[k * 0.125, -0.68, 0.22, 0.155, 0.155], [k * 0.13, -0.77, 0.31, 0.16, 0.16]], 8, s.trim); else if (role === 'thief') for (const t of [0.35, 0.7]) g.cyl(0.115, 0.115, 0.03, 8, '#6b4d34', k * (0.09 + 0.04 * t), -0.42 - 0.34 * t, 0.02 + 0.28 * t, [-0.75, 0, 0]);
  const hand = role === 'knight' ? '#8b92a6' : role === 'thief' ? '#2f2a36' : C.skin; g.loft([[k * 0.13, -0.74, 0.27, 0.07, 0.07], [k * 0.13, -0.8, 0.35, 0.095, 0.1], [k * 0.13, -0.84, 0.43, 0.06, 0.07]], 7, hand); g.loft([[k * 0.05, -0.76, 0.33, 0.035], [k * 0.04, -0.78, 0.43, 0.025]], 5, hand);
}
/** A blade that narrows to a point, with a dark fuller. */
function blade(g: Geo, len: number, w: number, x: number, y: number, z: number) { const q = (u: number, h: number, d: number) => [x + u, y + h, z + d], tip = q(0, len, 0); for (const d of [1, -1]) for (const u of [1, -1]) { const a = q(u * w, 0, 0), b = q(u * w * 0.78, len * 0.82, 0), c = q(0, 0, d * w * 0.32), e = q(0, len * 0.82, d * w * 0.26), k = d * u > 0 ? 1.08 : 0.86; if (d * u > 0) { g.quad(c, a, b, e, '#c6cddc', k); g.tri(e, b, tip, '#dfe5ee', k); } else { g.quad(a, c, e, b, '#c6cddc', k); g.tri(b, e, tip, '#dfe5ee', k); } } }
/** Where the hand holds the tool, seen from the shoulder. */
const GRIP = [0.13, -0.8, 0.36] as const;
/** Right arm with its tool, or just one of them. The shoulder is the origin; a tool alone starts at the grip. */
export function arm(role: Who, s: Skin, what: 'both' | 'limb' | 'tool' = 'both') {
  const g = new Geo(8); if (what !== 'tool') limb(g, role, s, 1); if (what === 'limb') return g.build(); const [gx, gy, gz] = what === 'tool' ? [0, 0, 0] : GRIP;
  g.at(gx, gy, gz, 0, () => {
    if (role === 'king') { g.loft([[0, -0.85, 0, 0.03], [0, -0.75, 0, 0.055], [0, 0.95, 0, 0.045]], 7, C.gold); for (const y of [-0.3, 0.3, 0.85]) g.cyl(0.075, 0.075, 0.07, 8, '#e8bb58', 0, y, 0); g.ball(0.15, s.main, 0, 1.14, 0, 1); for (let i = 0; i < 4; i++) g.at(0, 1.14, 0, i * 1.571, () => g.loft([[0, -0.2, 0, 0.03], [0, -0.05, 0.19, 0.03], [0, 0.1, 0.17, 0.028], [0, 0.22, 0, 0.03]], 5, C.gold)); g.box(0.06, 0.2, 0.06, '#f0cb70', 0, 1.42, 0); g.box(0.16, 0.055, 0.06, '#f0cb70', 0, 1.44, 0); }
    else if (role === 'knight') { blade(g, 1.72, 0.085, 0, 0.12, 0); g.loft([[-0.27, 0.13, 0, 0.03, 0.05], [0, 0.08, 0, 0.045, 0.06], [0.27, 0.13, 0, 0.03, 0.05]], 6, C.gold); g.cyl(0.04, 0.045, 0.3, 7, '#4a342a', 0, -0.09, 0); g.ball(0.075, C.gold, 0, -0.27, 0, 1); }
    else if (role === 'thief') { blade(g, 0.72, 0.055, 0, 0.09, 0.02); g.box(0.2, 0.045, 0.07, C.gold, 0, 0.08, 0.02); g.cyl(0.035, 0.035, 0.2, 6, '#2a2228', 0, -0.03, 0.01); g.ball(0.045, C.gold, 0, -0.14, 0.01); }
    else if (role === 'witch') { const b = '#5a4334'; g.loft([[0.02, -0.86, 0, 0.03], [-0.02, -0.3, 0.02, 0.05], [0.03, 0.4, -0.01, 0.045], [-0.02, 1.0, 0.02, 0.05], [0, 1.42, 0, 0.065]], 7, b, undefined, 0.14); for (let i = 0; i < 4; i++) g.at(0, 1.42, 0, i * 1.571 + 0.4, () => g.loft([[0, -0.03, 0, 0.045], [0, 0.14, 0.17, 0.035], [0, 0.36, 0.17, 0.026], [0, 0.52, 0.05, 0.008]], 5, b, undefined, 0.14)); g.ball(0.145, C.cyan, 0, 1.68, 0, 1, 1.25); g.ball(0.05, '#d06a8a', 0.1, 1.2, 0.04); }
    else if (role === 'archer') { g.cyl(0.016, 0.016, 1.1, 5, '#d2b184', 0, 0, 0.35, [Math.PI / 2, 0, 0]); g.cone(0.04, 0.14, 4, '#c3c9d8', 0, 0, 0.96, [Math.PI / 2, 0, 0]); for (const a of [0, 1.57]) g.box(0.13, 0.015, 0.2, s.trim, 0, 0, -0.14, [0, 0, a]); }
    else { g.loft([[0, -0.86, 0, 0.035], [0, 0.4, 0.02, 0.045], [0, 1.3, 0, 0.04]], 7, '#7a593f', undefined, 0.12); g.cyl(0.055, 0.05, 0.14, 7, '#6d7384', 0, 1.3, 0); g.loft([[-0.2, 1.42, 0, 0.028], [0, 1.36, 0, 0.035], [0.2, 1.42, 0, 0.028]], 5, '#8a90a0'); for (const k of [-1, 0, 1]) g.loft([[k * 0.2, 1.4, 0, 0.028], [k * 0.21, 1.62, 0.05, 0.024], [k * 0.2, 1.9, 0.02, 0.005]], 5, '#a9b0c0'); }
  });
  return g.build();
}
/** Left arm: a shield, a second dagger, or an open hand. */
export function off(role: Who, s: Skin) {
  const g = new Geo(9); limb(g, role, s, -1);
  if (role === 'thief') g.at(-0.13, -0.8, 0.36, 0, () => { blade(g, 0.6, 0.05, 0, -0.68, 0.02); g.box(0.18, 0.045, 0.07, C.gold, 0, -0.09, 0.02); g.cyl(0.033, 0.033, 0.2, 6, '#2a2228', 0, 0.02, 0.01); });
  // A long bow with its string.
  if (role === 'archer') g.at(-0.13, -0.8, 0.42, 0, () => { g.loft([[0, -1.02, -0.3, 0.02], [0, -0.78, -0.12, 0.034], [0, -0.35, 0.05, 0.045], [0, 0, 0.09, 0.05], [0, 0.35, 0.05, 0.045], [0, 0.78, -0.12, 0.034], [0, 1.02, -0.3, 0.02]], 6, '#7a4f2e'); g.cyl(0.055, 0.055, 0.24, 7, '#4a3222', 0, 0, 0.09); g.box(0.012, 2.04, 0.012, '#efe6d2', 0, 0, -0.3); });
  // A heater shield: bent boards, a rim, and the chevron of the house.
  if (role === 'knight') g.at(-0.24, -0.62, 0.36, -0.42, () => {
    const rows = [[0.5, 0.4], [0.2, 0.42], [-0.15, 0.36], [-0.42, 0.22], [-0.62, 0.02]], z = (x: number) => 0.1 - x * x * 0.62; const sheet = (grow: number, dz: number, col: string) => { for (let i = 1; i < rows.length; i++) for (const k of [-1, 1]) { const [y0, w0] = rows[i], [y1, w1] = rows[i - 1], G = (y: number) => y + (y > 0.4 ? grow : y < -0.5 ? -grow * 1.4 : 0), a = [k * (w0 + grow), G(y0), z(w0 + grow) + dz], b = [k * (w1 + grow), G(y1), z(w1 + grow) + dz], c = [0, G(y1), z(0) + dz], d = [0, G(y0), z(0) + dz]; if (k > 0) g.quad(d, a, b, c, col, 1.03); else g.quad(a, d, c, b, col, 0.94); } };
    sheet(0.055, 0, s.trim); sheet(0, 0.035, s.main); sheet(0.03, -0.045, '#5f4433'); for (const k of [-1, 1]) g.box(0.4, 0.1, 0.03, s.trim, k * 0.15, 0.02, 0.125, [0, k * 0.3, k * -0.62]); g.ball(0.07, C.gold, 0, 0.24, 0.15, 1); for (const [x, y] of [[-0.33, 0.42], [0.33, 0.42], [0, -0.5]]) g.ball(0.028, '#f0cb70', x, y, z(x) + 0.06);
  });
  return g.build();
}

const cache = new Map<string, THREE.BufferGeometry>(), rims = [0, 1].map((s) => new THREE.Color(TEAM[s]));
const geo = (k: string, f: () => THREE.BufferGeometry) => { let g = cache.get(k); if (!g) cache.set(k, (g = f())); return g; };
const mats: THREE.Material[] = [0, 1].map((s) => duskify(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { rim: rims[s], alive: true })); mats.push(duskify(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { alive: true }));
/** Drawn only where scenery is in the way, so that nobody is lost behind a tree. */
const ghosts = [0, 1, 2].map((s) => new THREE.MeshBasicMaterial({ color: TEAM[s] ?? '#e8c890', blending: THREE.CustomBlending, blendSrc: THREE.ConstantAlphaFactor, blendDst: THREE.OneMinusConstantAlphaFactor, blendAlpha: 0.32, depthFunc: THREE.GreaterDepth, depthWrite: false, toneMapped: false }));
crowd.setup(mats, ghosts);
/** Call after the skins change. */
export function tintFigures() { for (const s of [0, 1]) { rims[s].set(TEAM[s]).multiplyScalar(0.8); ghosts[s].color.set(TEAM[s]).multiplyScalar(0.8); } crowd.clear(); }

/**
 * A pose is a row of numbers: right arm x, y, z, wrist; left arm x, y, z; and the body: twist, lean, roll, lunge, crouch.
 * A blow runs from wherever the body is to the wind-up, snaps to the strike, holds it for a moment and comes back.
 */
type Pose = readonly number[];
const REST: Pose = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
interface Move { up: Pose; hit: Pose; spin?: boolean }
const CHOP: Move = { up: [-2.7, 0, 0.25, 1.7, -0.8, 0.3, 0, -0.35, -0.2, 0.05, -0.2, 0], hit: [-0.7, 0, -0.15, 2.6, -0.2, 0, -0.3, 0.35, 0.36, -0.05, 0.6, 0.12] };
const SLASH: Move = { up: [-0.25, 0.7, 1.3, 2.3, -0.9, 0.3, 0, -0.75, -0.05, 0.08, -0.15, 0.06], hit: [-0.2, -2.1, 1.25, 2.6, 0.3, 0, -0.4, 0.8, 0.2, -0.1, 0.55, 0.1] };
const BACK: Move = { up: [-0.3, -2.2, 1.2, 2.2, -0.5, 0.2, -0.2, 0.75, 0, -0.06, -0.1, 0.06], hit: [-0.2, 0.35, 1.45, 2.7, -0.7, 0.4, -0.2, -0.6, 0.16, 0.1, 0.5, 0.08] };
const THRUST: Move = { up: [0.55, 0, 0.12, 1.05, -1, 0.2, 0, -0.65, 0.02, 0, -0.3, 0.1], hit: [-1.4, 0, -0.1, 2.95, 0.3, 0, -0.3, 0.55, 0.26, 0, 0.85, 0.16] };
const TWIN: Move = { up: [0.5, 0, 0.35, 1.1, 0.5, 0, -0.35, 0, -0.08, 0, -0.35, 0.22], hit: [-1.5, 0, -0.18, 3, -1.35, 0, 0.18, 0.25, 0.32, 0, 1, 0.2] };
const CAST: Move = { up: [-2.55, 0, 0.1, 2.5, -2.3, 0, -0.45, 0, -0.18, 0, -0.1, -0.06], hit: [-1.15, 0, 0, 2.15, -1.45, 0, -0.1, 0.12, 0.3, 0, 0.2, 0.1] };
const DRAW: Move = { up: [-1.62, 0.55, 0.2, 2.1, -1.5, 0.12, 0.1, 0.75, -0.04, 0, -0.12, 0.06], hit: [-1.2, 1.1, 0.75, 2.2, -1.56, 0.1, 0.06, 0.8, -0.1, 0, -0.05, 0.05] };
const SWEEP: Move = { up: [-0.1, 0.5, 1.35, 2.5, -0.7, 0, -0.5, -1.1, 0.06, 0, -0.1, 0.24], hit: [-0.1, -0.3, 1.5, 2.9, -0.4, 0, -1.2, 0, 0.12, 0, 0.25, 0.16], spin: true };
const MOVES: Record<Who, Move[]> = { king: [CHOP, SLASH, BACK], knight: [CHOP, SLASH, BACK, THRUST], thief: [THRUST, SLASH, BACK], witch: [CAST], peasant: [THRUST, CHOP, THRUST, SLASH], archer: [DRAW] };
/** How each one waits for an opening between two blows. */
const READY: Record<Who, Pose> = {
  king: [-0.75, 0, 0.2, 1.05, -0.35, 0, -0.3, -0.25, 0.04, 0, 0, 0.07], knight: [-0.85, 0, 0.25, 1.3, -0.85, 0.35, 0.05, -0.3, 0.06, 0, 0, 0.1], thief: [-0.9, 0, 0.3, 2.1, -0.9, 0, -0.35, -0.2, 0.14, 0, 0, 0.18],
  witch: [-0.5, 0, 0.15, 0.4, -0.9, 0, -0.5, -0.15, 0, 0, 0, 0.02], peasant: [-0.7, 0, 0.2, 1.9, -0.95, 0, 0.35, -0.35, 0.08, 0, 0, 0.1], archer: [-0.7, 0.2, 0.1, 1.4, -1.1, 0.1, 0.05, 0.5, 0, 0, 0, 0.05],
};
const SNAP = 0.09, HOLD = 0.07, BACK_TO = 0.34, HIP = 1.02;

export class Figure {
  root = new THREE.Group();
  private hull = new THREE.Group(); private hooded = new THREE.Group(); private dress = new THREE.Group();
  private legs: THREE.Object3D[] = []; private hand: THREE.Object3D | null = null; private tool: THREE.Object3D | null = null; private other: THREE.Object3D | null = null; private shown: Who | null = null;
  private phase = Math.random() * 6; private open = 0; private lean = 0; private pose = REST.slice(); private goal = REST.slice(); private turn = Math.floor(Math.random() * 4); private stance = 0;
  heading = 0; moving = 0; mode: Mode = 'idle'; masked = true; role: Role | null = null; fall = -1;
  /** The owner always sees faces; the rival sees only hoods. */
  own = false;
  load: Goods | null = null;
  private sack: THREE.Object3D | null = null; private carries: Goods | null = null;
  private blow: { kind: Blow; move: Move; wind: number; t: number } | null = null; private hurt = 0; private block = 0; private back = new THREE.Vector2(); private topple: [number, number] | null = null; private floor = 0; tint = 0; ring: { size: number; color: THREE.Color } | null = null;
  /** Begins a blow that lands after `wind` seconds. Blows of one person alternate. */
  strike(kind: Blow, wind: number) { const list = MOVES[(this.role as Who) ?? 'knight'] ?? MOVES.knight; this.blow = { kind, move: kind === 'sweep' ? SWEEP : kind === 'stab' ? TWIN : kind === 'magic' ? CAST : list[this.turn++ % list.length], wind: Math.max(0.12, wind), t: 0 }; }
  /** Flashes and staggers away from (fx, fz). A knight who sees it coming takes it on the shield. */
  flinch(fx: number, fz: number, hard: number) {
    this.hurt = 1; const dx = this.root.position.x - fx, dz = this.root.position.z - fz, d = Math.hypot(dx, dz) || 1; this.back.set((dx / d) * hard, (dz / d) * hard);
    if (this.role === 'knight' && !this.blow && Math.sin(this.heading) * dx + Math.cos(this.heading) * dz < 0) { this.block = 0.45; this.back.multiplyScalar(0.5); }
  }
  show() { crowd.people.add(this); }
  hide() { crowd.people.delete(this); }
  readonly side: Side; private skin: Skin;

  constructor(side: Side, skin = WORN[side]) {
    this.side = side; this.skin = skin; const k = skin.name; this.root.rotation.order = 'YXZ';
    this.part(geo(`c${k}`, () => cloak(skin)), this.hooded); this.part(geo(`h${k}`, () => hood(skin)), this.hooded).position.y = 2.12;
    for (const s of [-1, 1]) { const f = this.part(geo('leg', () => leg(null)), this.root); f.position.x = s * 0.2; this.legs.push(f); }
    this.hull.add(this.hooded, this.dress); this.dress.visible = false; this.root.add(this.hull); this.root.scale.setScalar(1.12);
  }
  private part(g: THREE.BufferGeometry, to: THREE.Object3D) { const m = new THREE.Object3D(); m.userData.geo = g; to.add(m); return m; }
  private clothe(role: Who) {
    this.shown = role; this.dress.clear(); const k = `${this.skin.name}${role}`; this.part(geo(`d${k}`, () => costume(role, this.skin)), this.dress);
    this.hand = this.part(geo(`a${k}`, () => arm(role, this.skin, 'limb')), this.dress); this.hand.position.set(0.56, 1.86, 0); this.tool = this.part(geo(`t${k}`, () => arm(role, this.skin, 'tool')), this.hand); this.tool.position.set(...GRIP); this.tool.userData.small = true;
    this.other = this.part(geo(`o${k}`, () => off(role, this.skin)), this.dress); this.other.position.set(-0.56, 1.86, 0);
  }
  /** Farther away, small things are left out: see `Crowd`. */
  /** Moves the pose towards `to`; `k` runs from 0 to 1. */
  /** On a wall nobody is drawn through what stands in front of him. */
  plain = false;
  private blend(from: Pose, to: Pose, k: number) { for (let i = 0; i < 12; i++) this.goal[i] = from[i] + (to[i] - from[i]) * k; }

  update(dt: number) {
    const run = this.moving > 0.4, bare = this.own || !this.masked, role = (this.role === 'ladder' ? 'peasant' : this.role) as Who | null, busy = this.mode === 'fight' && !run, stride = Math.min(1, this.moving / 4);
    this.lean += ((run ? 0.13 : 0) - this.lean) * Math.min(1, dt * 8); this.stance += ((busy ? 1 : 0) - this.stance) * Math.min(1, dt * 7); this.phase += dt * (run ? 5 + Math.min(this.moving, 9) * 0.95 : busy ? 3.4 : 1.7);
    const s = Math.sin(this.phase), c = Math.cos(this.phase), b = this.blow, ready = role && READY[role]; let rate = 13, spin = 0;
    // Between blows: arms swing with the steps, or the guard is up and the weight shifts from foot to foot.
    if (run) { const q = this.goal, a = 0.62 * stride; q.fill(0); q[0] = -s * a - 0.12; q[2] = 0.1; q[3] = 0.45; q[4] = s * a - 0.12; q[6] = -0.1; q[7] = -s * 0.09 * stride; }
    else if (busy && ready) { this.blend(ready, ready, 0); this.goal[0] += s * 0.05; this.goal[4] -= s * 0.05; this.goal[8] += c * 0.02; this.goal[9] += s * 0.025; }
    else { this.goal.fill(0); this.goal[0] = s * 0.035; this.goal[2] = 0.04; this.goal[4] = -s * 0.035; this.goal[6] = -0.04; }
    if (this.mode === 'work') { const w = Math.sin(this.phase * 2.8), u = w > 0 ? w : w * 0.6; this.goal[0] = -1.15 + u * 0.75; this.goal[3] = 1.5 + u * 0.4; this.goal[4] = -1.05 + u * 0.7; this.goal[6] = 0.35; this.goal[7] = 0.12 - u * 0.1; this.goal[8] = 0.14 + Math.max(0, w) * 0.24; this.goal[11] = 0.05; rate = 22; }
    if (this.block > 0) { this.block -= dt; this.goal[4] = -1.45; this.goal[5] = 0.55; this.goal[6] = 0.12; this.goal[7] = 0.35; this.goal[8] = -0.06; this.goal[11] = 0.16; rate = 26; }
    if (b) {
      b.t += dt; const after = b.t - b.wind, rest = busy && ready ? ready : REST;
      if (after < 0) { const k = b.t / b.wind; this.blend(rest, b.move.up, 1 - (1 - k) ** 2.4); rate = 24; }
      else if (after < SNAP) { this.blend(b.move.up, b.move.hit, (after / SNAP) ** 1.6); rate = 70; }
      else { const k = Math.min(1, Math.max(0, (after - SNAP - HOLD) / BACK_TO)); this.blend(b.move.hit, rest, k * k * (3 - 2 * k)); rate = 34; if (k >= 1) this.blow = null; }
      if (b.move.spin && after > 0) { const k = Math.min(1, after / 0.36); spin = (1 - (1 - k) ** 2) * Math.PI * 2; }
    }
    if (this.fall >= 0) { this.blend([-2.1, 0, 0.7, 1.4, -1.8, 0, -0.8, 0, 0, 0, 0, 0], REST, 0); rate = 9; }
    const q = this.pose, ease = Math.min(1, dt * rate); for (let i = 0; i < 12; i++) q[i] += (this.goal[i] - q[i]) * ease;

    this.hurt = Math.max(0, this.hurt - dt * 4.5); this.tint = Math.max(0, this.hurt * 1.4 - 0.4); const jolt = this.hurt * this.hurt;
    // A long robe must not dip into the ground, so its wearer bends and crouches less.
    const robe = !(bare && (role === 'knight' || role === 'thief' || role === 'peasant' || role === 'archer')), low = robe ? q[11] * 0.1 : q[11], bow = robe ? q[8] * 0.45 : q[8];
    this.hull.position.set(0, (run ? Math.abs(c) * 0.085 * stride : s * 0.012) - low + (robe ? Math.abs(bow) * 0.3 : 0), q[10]); this.hull.rotation.set(this.lean + bow - jolt * 0.32, q[7] + spin, q[9] + (run ? s * 0.035 : 0) + jolt * 0.08);
    let d = this.heading - this.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); this.root.rotation.y += d * Math.min(1, dt * 9);

    if (role && bare && this.shown !== role) this.clothe(role);
    this.open += ((bare && role ? 1 : 0) - this.open) * Math.min(1, dt * 9); const o = this.own ? 1 : this.open, face = o > 0.5;
    this.dress.visible = face; this.hooded.visible = !face; const pop = 1 - Math.sin(Math.min(1, Math.max(0, o)) * Math.PI) * 0.35; this.hull.scale.set(pop, 1, pop);
    // Legs swing from the hip; long robes shorten the step. In a fight the feet stand apart and follow the lunge.
    const wide = robe ? 0.36 : 0.62, feet = robe ? 0.35 : 1, shoe = geo(face && role ? `leg${role}` : 'leg', () => leg(face ? role : null));
    for (let i = 0; i < 2; i++) { const f = this.legs[i], k = i ? 1 : -1, a = run ? s * k * wide * stride : (this.stance * (i ? -0.2 : 0.3) + q[10] * (i ? -0.75 : 0.35)) * feet; f.userData.geo = shoe; f.rotation.x = -a; f.rotation.y = this.stance * k * 0.25; f.position.set(k * (0.2 + this.stance * 0.06), Math.max(0, HIP - low - Math.cos(a) * HIP) + (run ? Math.max(0, c * k) * 0.17 * stride : 0), Math.sin(a) * HIP + q[10] * (robe ? 1 : 0.9)); }
    if (this.hand && this.tool && this.other && face) { this.hand.rotation.set(q[0], q[1], q[2]); this.tool.rotation.x = q[3]; this.other.rotation.set(q[4], q[5], q[6]); }

    if (this.load && this.load !== this.carries) { if (this.sack) this.hull.remove(this.sack); this.carries = this.load; const wood = this.load === 'wood'; this.sack = this.part(this.load === 'stone' ? geo('blocks', blocks) : geo(wood ? 'logs' : 'sack', wood ? logs : sack), this.hull); this.sack.position.set(wood ? 0 : 0.1, wood ? 1.9 : 1.55, -0.76); if (wood) this.sack.rotation.y = Math.PI / 2; }
    if (this.role === 'ladder' && !this.sack) { this.sack = this.part(geo('ladder', () => ladderGeo(4.2).build()), this.hull); this.sack.position.set(0.5, 2.15, 0.3); this.sack.rotation.set(1.45, 0, 0); }
    if (this.sack) this.sack.visible = !!this.load || this.role === 'ladder';
    if (this.hurt > 0) { this.root.position.x += this.back.x * this.hurt * 0.5; this.root.position.z += this.back.y * this.hurt * 0.5; }
    // Thrown over in the direction of the blow, in a low arc, then flat on the ground.
    if (this.fall >= 0) {
      if (!this.topple) { const h = this.root.rotation.y, f = this.back.x * Math.sin(h) + this.back.y * Math.cos(h), r = this.back.x * Math.cos(h) - this.back.y * Math.sin(h), l = Math.hypot(f, r); this.topple = l > 0.05 ? [f / l, r / l] : [-1, 0]; this.floor = this.root.position.y; }
      this.fall += dt; const k = Math.min(1, this.fall / 0.6), e = k * k * (2.2 - 1.2 * k), [f, r] = this.topple; this.root.rotation.x = f * e * 1.5; this.root.rotation.z = -r * e * 1.5; const bump = this.fall > 0.6 ? Math.max(0, 1 - (this.fall - 0.6) * 5) * Math.sin((this.fall - 0.6) * 16) * 0.12 : 0;
      this.root.position.x += this.back.x * dt * 3.4 * (1 - k); this.root.position.z += this.back.y * dt * 3.4 * (1 - k); this.root.position.y = this.floor + Math.sin(k * Math.PI) * 0.45 + k * 0.3 + bump - Math.max(0, this.fall - 2) * 1.6;
    }
  }
}
