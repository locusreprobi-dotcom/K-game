import * as THREE from 'three';
import type { Skin } from '../skins.ts';
import type { Blow, Goods, Mode, Role, Side } from '../../../shared/types.ts';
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
function cloak(s: Skin) {
  const g = new Geo(1), n = 12, c = s.cloak;
  body(g, [[0.12, 0.92, 0.88, 0.09], [0.3, 0.88, 0.84, 0.08], [0.95, 0.72, 0.68, 0.06], [1.45, 0.58, 0.52, 0.04], [1.85, 0.6, 0.48, 0.02], [2.2, 0.27, 0.25, 0]], [s.trim, c], n);
  skin(g, ring(n, 1.5, 0.77, 0.65, 0.06), ring(n, 1.6, 0.75, 0.63, 0.05), s.trim); skin(g, ring(n, 1.6, 0.75, 0.63, 0.05), ring(n, 2.02, 0.5, 0.42, 0.02), s.main, 1.02); skin(g, ring(n, 2.02, 0.5, 0.42, 0.02), ring(n, 2.26, 0.26, 0.24, 0), s.main, 1.1);
  for (const k of [-1, 1]) { g.box(0.3, 0.72, 0.34, c, k * 0.6, 1.32, 0.16, [-0.35, 0, k * 0.18]); g.box(0.34, 0.1, 0.38, s.trim, k * 0.66, 1.02, 0.27, [-0.35, 0, k * 0.18]); }
  g.box(0.06, 1.25, 0.05, s.dark, 0, 0.84, 0.72, [0.23, 0, 0]); g.ball(0.11, s.trim, 0, 1.98, 0.47); band(g, s); return g.build();
}
/** Origin at the neck, opening towards +z. */
function hood(s: Skin) {
  const g = new Geo(2), c = s.cloak;
  const arch = (w: number, top: number, bot: number, z: number, lean = 0): Ring => [[0, top, z + lean], [w * 0.62, top * 0.72, z + lean * 0.7], [w, top * 0.3, z], [w * 0.94, bot * 0.35, z - 0.02], [w * 0.55, bot, z - 0.05], [-w * 0.55, bot, z - 0.05], [-w * 0.94, bot * 0.35, z - 0.02], [-w, top * 0.3, z], [-w * 0.62, top * 0.72, z + lean * 0.7]];
  const up = (r: Ring, y: number) => r.map(([x, b, z]) => [x, b + y, z]);
  const y = 0.32, rim = up(arch(0.44, 0.62, -0.42, 0.4, 0.16), y), rim2 = up(arch(0.485, 0.67, -0.45, 0.34, 0.14), y), mid = up(arch(0.52, 0.66, -0.46, 0.02), y), back = up(arch(0.42, 0.5, -0.4, -0.34), y), inner = up(arch(0.36, 0.5, -0.36, 0.27, 0.08), y);
  const tip = [0, y + 0.52, -0.82], S = (a: Ring, b: Ring, col: string, k = 1) => { for (let i = 0; i < a.length; i++) { const j = (i + 1) % a.length; g.quad(a[i], b[i], b[j], a[j], col, k * (i % 2 ? 0.94 : 1.06)); } };
  S(rim, rim2, s.trim, 1.1); S(rim2, mid, c, 1.22); S(mid, back, c, 1.08);
  for (let i = 0; i < back.length; i++) g.tri(back[i], tip, back[(i + 1) % back.length], c, i % 2 ? 0.9 : 1);
  S(inner, rim, '#15131f'); for (let i = 1; i < inner.length - 1; i++) g.tri(inner[0], inner[i + 1], inner[i], '#07060c');
  for (const k of [-1, 1]) g.ball(0.045, '#ffe9b0', k * 0.13, 0.36, 0.3); return g.build();
}
const logs = () => { const g = new Geo(9); for (const [x, y] of [[-0.2, 0], [0.2, 0], [0, 0.32]]) { g.cyl(0.19, 0.19, 1.9, 7, '#7a553c', x, y, 0, [Math.PI / 2, 0, 0]); for (const s of [-1, 1]) g.cyl(0.15, 0.15, 0.04, 7, '#dcb98a', x, y, s * 0.96, [Math.PI / 2, 0, 0]); } return g.build(); };
const sack = () => new Geo(9).lump(0.56, '#d8b36a', 0, 0, 0, 0.1, 1, 0.95, 0.06, true).cyl(0.16, 0.24, 0.24, 6, '#b98f4c', 0, 0.55, 0).box(0.1, 0.1, 0.9, '#8a6a42', -0.18, 0.5, 0.45, [0.3, 0, 0]).build();
type Who = Exclude<Role, 'tower'>;
/** Boot and trouser leg; under a cloak only the dark boot shows. */
function leg(role: Who | null) {
  const g = new Geo(3), [boot, cloth] = { king: ['#4a2f2a', '#efe6d6'], knight: ['#8b92a6', '#a9b0c2'], thief: ['#2a2530', '#37323e'], witch: ['#2a2036', '#3a2a4a'], peasant: ['#5a4030', '#8a7154'], none: ['#2a2028', '#2a2028'] }[role ?? 'none'];
  g.box(0.26, 0.2, 0.46, boot, 0, 0.1, 0.08); if (role) { g.cyl(0.15, 0.14, 0.42, 7, boot, 0, 0.38, 0); g.cyl(0.18, 0.15, 0.5, 7, cloth, 0, 0.78, 0); } return g.build();
}

const HAIR: Record<Who, string> = { king: '#8c7a66', knight: '#5a3d2b', thief: '#2a2430', witch: '#b9b4c8', peasant: '#b0793f' };
/** Costume without the right arm. Feet at zero, neck at 2.12. */
function costume(role: Who, s: Skin) {
  const g = new Geo(7), hair = HAIR[role], Y = 2.12, sleeve = (c: string, cuff: string, w = 0.15) => { g.cyl(w, w * 1.05, 0.55, 7, c, -0.6, 1.62, 0.02, [0.1, 0, -0.32]); g.cyl(w * 0.95, w * 0.85, 0.42, 7, cuff, -0.68, 1.22, 0.14, [-0.55, 0, -0.05]); g.ball(0.115, C.skin, -0.69, 1.03, 0.27); };
  if (role === 'king') {
    body(g, [[0.3, 0.62, 0.58, 0.07], [0.42, 0.6, 0.56, 0.06], [1.2, 0.42, 0.37, 0.03], [1.75, 0.53, 0.4, 0.02], [2.12, 0.22, 0.2, 0]], [s.trim, s.main]);
    // Cape with an ermine collar.
    for (let i = 0; i < 7; i++) { const a = Math.PI + (i - 3) * 0.33, b = a + 0.33, p = (t: number, r: number, y: number) => [Math.sin(t) * r, y, Math.cos(t) * r]; g.quad(p(b, 0.98, 0.14), p(a, 0.98, 0.14), p(a, 0.5, 1.95), p(b, 0.5, 1.95), s.dark, i % 2 ? 0.9 : 1.1); g.quad(p(a, 0.9, 0.16), p(b, 0.9, 0.16), p(b, 0.46, 1.93), p(a, 0.46, 1.93), s.trim, 0.8); g.quad(p(b, 1, 0.12), p(a, 1, 0.12), p(a, 0.95, 0.34), p(b, 0.95, 0.34), '#f3efe6'); }
    skin(g, ring(12, 1.72, 0.72, 0.6, 0.05), ring(12, 2.1, 0.36, 0.33, 0.03), '#f3efe6'); for (let i = 0; i < 9; i++) { const a = i * 0.7; g.box(0.05, 0.12, 0.05, '#2a2530', Math.sin(a) * 0.62, 1.84, Math.cos(a) * 0.52); }
    g.cyl(0.46, 0.46, 0.13, 12, s.trim, 0, 1.2, 0); g.ball(0.1, '#d8323c', 0, 1.2, 0.44); g.box(0.12, 1.2, 0.05, s.trim, 0, 0.8, 0.5, [0.2, 0, 0]); sleeve(s.main, '#f3efe6', 0.17);
  } else if (role === 'knight') {
    body(g, [[0.72, 0.5, 0.42, 0.04], [1.15, 0.42, 0.35, 0], [1.55, 0.54, 0.42, 0], [1.88, 0.5, 0.36, 0], [2.14, 0.24, 0.22, 0]], ['#8f96aa', C.steel, '#bcc3d4', '#a9b0c2'], 10);
    // Tabard in team colours, front and back.
    for (const k of [1, -1]) { g.box(0.62, 1.05, 0.07, s.main, 0, 1.46, k * 0.41, [k * -0.06, 0, 0]); g.box(0.6, 0.62, 0.07, s.main, 0, 0.7, k * 0.47, [k * -0.08, 0, 0]); g.box(0.62, 0.08, 0.08, s.trim, 0, 0.42, k * 0.49, [k * -0.08, 0, 0]); g.box(0.12, 1.0, 0.09, s.trim, 0, 1.46, k * 0.415, [k * -0.06, 0, 0]); }
    g.cyl(0.47, 0.47, 0.13, 10, '#5a3d2b', 0, 1.1, 0); g.box(0.2, 0.17, 0.08, C.gold, 0, 1.1, 0.46);
    for (const k of [-1, 1]) { g.lump(0.29, '#c8cedd', k * 0.6, 1.9, 0, 0.03, 1, 0.8); g.cyl(0.27, 0.31, 0.08, 9, s.trim, k * 0.62, 1.78, 0, [0, 0, k * 0.3]); } sleeve('#9aa1b5', C.steel, 0.16);
    // Shield with a chevron.
    g.at(-0.84, 1.28, 0.3, -0.5, () => { g.cyl(0.52, 0.52, 0.1, 6, s.trim, 0, 0, 0, [Math.PI / 2, 0, 0]); g.cyl(0.44, 0.44, 0.13, 6, s.main, 0, 0, 0.01, [Math.PI / 2, 0, 0]); for (const k of [-1, 1]) g.box(0.4, 0.12, 0.05, s.trim, k * 0.15, 0.02, 0.09, [0, 0, k * -0.75]); g.ball(0.09, C.gold, 0, 0.14, 0.1); });
  } else if (role === 'thief') {
    body(g, [[0.78, 0.46, 0.4, 0.07], [1.2, 0.36, 0.31, 0.02], [1.72, 0.48, 0.36, 0], [2.12, 0.21, 0.2, 0]], ['#4a4250', '#4f4756', '#443c4a'], 10);
    for (const k of [-1, 1]) g.box(0.1, 1.05, 0.05, '#7a5a3c', 0, 1.55, k * 0.37, [k * -0.06, 0, k * 0.6]); g.cyl(0.4, 0.4, 0.12, 10, '#7a5a3c', 0, 1.18, 0); for (const x of [-0.24, 0.02, 0.28]) g.box(0.17, 0.2, 0.12, '#8d6a46', x, 1.08, 0.36);
    // Short cape over one shoulder, and a wide scarf.
    for (let i = 0; i < 5; i++) { const a = 2.5 + i * 0.36, b = a + 0.36, p = (t: number, r: number, y: number) => [Math.sin(t) * r, y, Math.cos(t) * r * 0.9]; const lo = 0.75 + Math.abs(i - 2) * 0.12; for (const f of [0, 1]) { const q = [p(b, 0.72, lo), p(a, 0.72, lo), p(a, 0.42, 1.98), p(b, 0.42, 1.98)]; if (f) q.reverse(); g.quad(q[0], q[1], q[2], q[3], s.main, i % 2 ? 0.88 : 1.05); } }
    g.cyl(0.3, 0.4, 0.3, 9, s.main, 0, 2.08, 0.02, [0.08, 0, 0], 0.1); g.box(0.2, 0.62, 0.08, s.main, 0.24, 1.72, 0.41, [0.1, 0, -0.15]); g.box(0.2, 0.08, 0.09, s.trim, 0.29, 1.45, 0.45, [0.1, 0, -0.15]); sleeve('#4a4250', '#2a2530', 0.13);
    g.box(0.07, 0.6, 0.04, '#ced5e4', -0.76, 0.86, 0.46, [0.9, 0, 0]); g.box(0.2, 0.06, 0.08, C.gold, -0.76, 1.03, 0.25, [0.9, 0, 0]);
  } else if (role === 'witch') {
    body(g, [[0.1, 0.86, 0.82, 0.12], [0.24, 0.82, 0.78, 0.11], [0.85, 0.56, 0.52, 0.07], [1.28, 0.36, 0.31, 0.02], [1.75, 0.46, 0.35, 0], [2.12, 0.2, 0.19, 0]], [s.trim, '#4d3b78', '#57438a', '#614c98', '#57438a']);
    g.cyl(0.4, 0.42, 0.2, 11, s.main, 0, 1.27, 0); g.box(0.2, 0.75, 0.06, s.main, 0.16, 0.88, 0.46, [-0.28, 0, 0.1]); for (let i = 0; i < 7; i++) { const a = i * 0.9 + 0.3; g.at(Math.sin(a) * 0.72, 0.5, Math.cos(a) * 0.68, a, () => g.box(0.12, 0.12, 0.04, s.trim, 0, 0, 0, [-0.35, 0, 0.785])); }
    skin(g, ring(11, 1.72, 0.62, 0.52, 0.07), ring(11, 2.1, 0.3, 0.28, 0.02), s.main); g.ball(0.1, C.cyan, 0, 1.9, 0.45); g.cyl(0.13, 0.17, 0.5, 7, '#57438a', -0.58, 1.64, 0.02, [0.1, 0, -0.3]); g.cyl(0.13, 0.28, 0.46, 8, '#4d3b78', -0.66, 1.26, 0.12, [-0.45, 0, -0.05]); g.ball(0.11, C.skin, -0.68, 1.02, 0.25);
  } else {
    body(g, [[0.72, 0.52, 0.46, 0.07], [1.18, 0.42, 0.37, 0.03], [1.72, 0.52, 0.41, 0.02], [2.1, 0.22, 0.2, 0]], ['#e9dcc0', '#f1e6cd', '#f1e6cd'], 11);
    // Waistcoat in team colours, open at the front, with an apron.
    for (const k of [-1, 1]) { g.box(0.3, 0.86, 0.1, s.main, k * 0.3, 1.52, 0.37, [-0.05, k * 0.4, 0]); g.box(0.14, 0.86, 0.6, s.main, k * 0.49, 1.5, 0); g.box(0.05, 0.86, 0.12, s.trim, k * 0.16, 1.52, 0.42, [-0.05, k * 0.4, 0]); } g.box(0.84, 0.86, 0.1, s.main, 0, 1.52, -0.39);
    g.cyl(0.45, 0.45, 0.12, 11, '#6f4c34', 0, 1.14, 0); g.box(0.5, 0.52, 0.06, '#c9a878', 0, 0.84, 0.46, [-0.1, 0, 0]); g.box(0.2, 0.17, 0.05, s.dark, 0.08, 0.82, 0.5, [-0.1, 0, 0.1]); g.cyl(0.26, 0.33, 0.14, 9, s.main, 0, 2.06, 0.02); sleeve('#f1e6cd', C.skin, 0.15);
  }
  g.at(0, Y, 0, 0, () => {
    g.lump(0.36, C.skin, 0, 0.34, 0.02, 0.05, 1, 1.12, 0.03); g.cyl(0.16, 0.18, 0.2, 6, C.skin, 0, 0.02, 0); g.cone(0.075, 0.2, 4, '#c98f6d', 0, 0.32, 0.38, [0.35, 0, 0]);
    for (const k of [-1, 1]) { g.box(0.095, 0.105, 0.04, '#ffffff', k * 0.13, 0.4, 0.34); g.box(0.055, 0.085, 0.05, '#1d1a24', k * 0.125, 0.4, 0.35); g.box(0.15, 0.045, 0.06, hair, k * 0.13, 0.51, 0.35, [0, 0, k * -0.16]); g.ball(0.07, C.skin, k * 0.36, 0.33, 0); g.ball(0.05, '#e59a80', k * 0.21, 0.27, 0.32); }
    g.box(0.16, 0.03, 0.03, '#8d5345', 0, 0.17, 0.335); if (role !== 'knight') g.lump(0.385, hair, 0, 0.42, -0.07, 0.07, 1, 1.02);
    if (role === 'king') { g.lump(0.24, hair, 0, 0.06, 0.24, 0.12, 1, 1.1); g.cyl(0.41, 0.38, 0.2, 10, C.gold, 0, 0.72, -0.02); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; g.cone(0.095, 0.3, 4, '#ffd766', Math.sin(a) * 0.38, 0.94, Math.cos(a) * 0.38 - 0.02); g.ball(0.05, i % 2 ? s.main : '#ffffff', Math.sin(a) * 0.42, 0.72, Math.cos(a) * 0.42 - 0.02); } g.lump(0.3, s.main, 0, 0.82, -0.02, 0.05, 1, 0.7); }
    else if (role === 'knight') { g.cyl(0.4, 0.42, 0.56, 9, '#c8cedd', 0, 0.5, -0.02); g.cone(0.41, 0.3, 9, '#d6dbe8', 0, 0.92, -0.02); g.box(0.62, 0.11, 0.12, '#15131f', 0, 0.42, 0.37); g.box(0.09, 0.62, 0.1, C.gold, 0, 0.44, 0.41); g.cyl(0.43, 0.43, 0.07, 9, C.gold, 0, 0.7, -0.02); for (let i = 0; i < 5; i++) g.lump(0.19 - i * 0.02, s.main, 0, 1.12 - i * 0.12 * i * 0.35, -0.02 - i * 0.2, 0.08, 1, 1.05); }
    else if (role === 'witch') { g.cyl(0.8, 0.84, 0.07, 12, s.dark, 0, 0.68, -0.02); g.cone(0.44, 0.9, 9, s.main, 0, 1.12, -0.06, [-0.12, 0, 0]); g.cone(0.18, 0.55, 7, s.main, 0, 1.62, -0.3, [-0.8, 0, 0]); g.cyl(0.46, 0.47, 0.14, 9, s.trim, 0, 0.78, -0.02); g.box(0.2, 0.2, 0.06, C.gold, 0, 0.78, 0.44); for (const k of [-1, 1]) g.box(0.13, 0.7, 0.16, hair, k * 0.34, 0.12, 0.05, [0, 0, k * 0.08]); }
    else if (role === 'thief') { g.box(0.66, 0.17, 0.1, '#15131f', 0, 0.41, 0.325); for (const k of [-1, 1]) g.box(0.085, 0.06, 0.05, '#f1ead8', k * 0.13, 0.41, 0.365); g.cyl(0.3, 0.42, 0.24, 9, s.dark, 0, 0.7, -0.05, [-0.1, 0, 0]); g.cone(0.12, 0.7, 4, s.trim, 0.32, 0.92, -0.2, [-0.7, 0, -0.35]); g.cyl(0.5, 0.52, 0.06, 10, s.dark, 0, 0.62, 0.02, [0.06, 0, 0]); }
    else { g.cyl(0.8, 0.86, 0.07, 12, '#e6c474', 0, 0.66, -0.02); g.cyl(0.36, 0.44, 0.32, 10, '#d9b566', 0, 0.82, -0.02); g.cyl(0.45, 0.45, 0.1, 10, s.main, 0, 0.72, -0.02); g.box(0.05, 0.3, 0.03, '#86a552', 0.4, 0.92, 0.1, [0, 0, -0.3]); }
  });
  return g.build();
}
/** Right arm with its tool. The shoulder is the origin. */
function arm(role: Who, s: Skin) {
  const g = new Geo(8), c = { king: s.main, knight: '#9aa1b5', thief: '#4a4250', witch: '#57438a', peasant: '#f1e6cd' }[role];
  g.cyl(0.155, 0.16, 0.55, 7, c, 0.05, -0.26, 0.02, [0.1, 0, 0.18]); g.cyl(0.14, 0.13, 0.44, 7, role === 'peasant' ? C.skin : role === 'knight' ? C.steel : c, 0.12, -0.62, 0.16, [-0.7, 0, 0]); g.ball(0.12, role === 'knight' ? C.steel : C.skin, 0.13, -0.8, 0.33);
  g.at(0.13, -0.8, 0.36, 0, () => {
    if (role === 'king') { g.box(0.09, 2, 0.09, C.gold, 0, 0.1, 0); g.ball(0.2, '#ffd766', 0, 1.18, 0, 1); g.ball(0.11, s.main, 0, 1.42, 0); }
    else if (role === 'knight') { g.box(0.16, 1.75, 0.05, '#dfe5f0', 0, 0.95, 0.1, [0.12, 0, 0]); g.box(0.05, 1.7, 0.07, '#ffffff', 0, 0.95, 0.1, [0.12, 0, 0]); g.box(0.56, 0.1, 0.14, C.gold, 0, 0.08, 0); g.box(0.1, 0.3, 0.1, C.timber, 0, -0.1, 0); g.ball(0.09, s.main, 0, -0.28, 0); }
    else if (role === 'thief') { g.box(0.08, 0.72, 0.04, '#dfe5f0', 0, 0.4, 0.06, [0.15, 0, 0]); g.box(0.24, 0.07, 0.09, C.gold, 0, 0.02, 0); }
    else if (role === 'witch') { g.box(0.09, 2.5, 0.09, C.timber, 0, 0.35, 0); for (const k of [-1, 1]) g.box(0.06, 0.42, 0.06, C.timber, k * 0.16, 1.62, 0, [0, 0, k * -0.35]); g.ball(0.21, C.cyan, 0, 1.78, 0, 1); }
    else { g.box(0.09, 2.4, 0.09, C.timber, 0, 0.3, 0); g.box(0.52, 0.08, 0.08, '#8a90a0', 0, 1.5, 0); for (const k of [-1, 0, 1]) g.box(0.06, 0.5, 0.06, '#c2c9d8', k * 0.23, 1.76, 0); }
  });
  return g.build();
}

const cache = new Map<string, THREE.BufferGeometry>(), rims = [0, 1].map((s) => new THREE.Color(TEAM[s]));
const geo = (k: string, f: () => THREE.BufferGeometry) => { let g = cache.get(k); if (!g) cache.set(k, (g = f())); return g; };
const mats = [0, 1].map((s) => duskify(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { rim: rims[s] }));
/** Drawn only where scenery is in the way, so that nobody is lost behind a tree. */
const ghosts = [0, 1].map((s) => new THREE.MeshBasicMaterial({ color: new THREE.Color(TEAM[s]).multiplyScalar(0.16), blending: THREE.AdditiveBlending, depthFunc: THREE.GreaterDepth, depthWrite: false }));
const FLASH = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.1, 1.9), side: THREE.DoubleSide });
/** Call after the skins change. */
export function tintFigures() { for (const s of [0, 1]) { rims[s].set(TEAM[s]).multiplyScalar(0.8); ghosts[s].color.set(TEAM[s]).multiplyScalar(0.2); } }

export class Figure {
  root = new THREE.Group();
  private hull = new THREE.Group(); private hooded = new THREE.Group(); private dress = new THREE.Group();
  private legs: THREE.Mesh[] = []; private hand: THREE.Mesh | null = null; private shown: Who | null = null;
  private phase = Math.random() * 6; private open = 0; private lean = 0;
  heading = 0; moving = 0; mode: Mode = 'idle'; masked = true; role: Role | null = null; fall = -1;
  /** The owner always sees faces; the rival sees only hoods. */
  own = false;
  load: Goods | null = null;
  private sack: THREE.Mesh | null = null; private carries: Goods | null = null;
  private blow: { kind: Blow; wind: number; t: number } | null = null; private hurt = 0; private back = new THREE.Vector2(); private white = false;
  /** Begins a blow that lands after `wind` seconds. */
  strike(kind: Blow, wind: number) { this.blow = { kind, wind: Math.max(0.12, wind), t: 0 }; }
  /** Flashes and staggers away from (fx, fz). */
  flinch(fx: number, fz: number, hard: number) { this.hurt = 1; const dx = this.root.position.x - fx, dz = this.root.position.z - fz, d = Math.hypot(dx, dz) || 1; this.back.set((dx / d) * hard, (dz / d) * hard); }
  private blink(on: boolean) { if (on === this.white) return; this.white = on; this.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.renderOrder === 3) m.material = on ? FLASH : mats[this.side]; }); }
  readonly side: Side; private skin: Skin;

  constructor(side: Side, skin = WORN[side]) {
    this.side = side; this.skin = skin; const k = skin.name;
    this.part(geo(`c${k}`, () => cloak(skin)), this.hooded); this.part(geo(`h${k}`, () => hood(skin)), this.hooded).position.y = 2.12;
    for (const s of [-1, 1]) { const f = this.part(geo('leg', () => leg(null)), this.root); f.position.x = s * 0.22; this.legs.push(f); }
    this.hull.add(this.hooded, this.dress); this.dress.visible = false; this.root.add(this.hull); this.root.scale.setScalar(1.12);
  }
  private part(g: THREE.BufferGeometry, to: THREE.Object3D) { const m = new THREE.Mesh(g, mats[this.side]); m.castShadow = true; m.renderOrder = 3; to.add(m); const x = new THREE.Mesh(g, ghosts[this.side]); x.renderOrder = 1; m.add(x); return m; }
  private clothe(role: Who) {
    this.shown = role; this.dress.clear(); const k = `${this.skin.name}${role}`; this.part(geo(`d${k}`, () => costume(role, this.skin)), this.dress);
    this.hand = this.part(geo(`a${k}`, () => arm(role, this.skin)), this.dress); this.hand.position.set(0.56, 1.86, 0);
  }

  update(dt: number) {
    const run = this.mode === 'fight', target = this.moving > 0.4 ? 1 : 0;
    this.lean += (target * 0.13 - this.lean) * Math.min(1, dt * 8); this.phase += dt * (target ? (run ? 13 : 10.5) : 1.7);
    const s = Math.sin(this.phase), c = Math.cos(this.phase), b = this.blow;
    // Raise slowly, strike in a blink, recover. `up` lifts the arm, `out` throws the weight forward.
    let up = 0, out = 0, spin = 0; if (b) { b.t += dt; const k = b.t / b.wind; if (k < 1) { up = 1 - (1 - k) ** 2; out = -0.35 * up; } else { const a = (b.t - b.wind) / 0.1, z = Math.max(0, 1 - (b.t - b.wind) / 0.42); up = a < 1 ? 1 - a * 1.9 : -0.9 * z; out = a < 1 ? a : z; if (b.kind === 'sweep') spin = Math.min(1, (b.t - b.wind) / 0.32) * Math.PI * 2; if (z <= 0) this.blow = null; } }
    this.hurt = Math.max(0, this.hurt - dt * 4.5); this.blink(this.hurt > 0.62);
    this.hull.position.y = target ? Math.abs(s) * 0.09 : s * 0.02; this.hull.rotation.set(this.lean + out * 0.3 - this.hurt * 0.3, 0, target ? c * 0.045 : 0); this.hull.rotation.y = spin; this.hull.position.z = out * (b?.kind === 'magic' ? 0.1 : 0.55);
    let d = this.heading - this.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); this.root.rotation.y += d * Math.min(1, dt * 9);

    const bare = this.own || !this.masked, role = this.role as Who | null;
    if (role && bare && this.shown !== role) this.clothe(role);
    this.open += ((bare && role ? 1 : 0) - this.open) * Math.min(1, dt * 9); const o = this.own ? 1 : this.open, face = o > 0.5;
    this.dress.visible = face; this.hooded.visible = !face; const pop = 1 - Math.sin(Math.min(1, Math.max(0, o)) * Math.PI) * 0.35; this.hull.scale.set(pop, 1, pop);
    this.legs.forEach((f, i) => { const k = i ? 1 : -1, g = geo(face && role ? `leg${role}` : 'leg', () => leg(face ? role : null)); if (f.geometry !== g) { f.geometry = g; (f.children[0] as THREE.Mesh).geometry = g; } f.position.z = target ? s * k * 0.36 : 0.05; f.position.y = target ? Math.max(0, c * k) * 0.18 : 0; f.rotation.x = target ? -s * k * 0.25 : 0; });
    if (this.hand) { const w = this.mode === 'work' ? Math.sin(this.phase * 2.8) : 0; this.hand.rotation.z = b?.kind === 'sweep' ? -1.2 : 0; this.hand.rotation.x = b ? (b.kind === 'sweep' ? -1.3 : b.kind === 'stab' ? -1.5 + up * 0.7 : -2.5 * Math.max(0, up) + 0.55 * Math.max(0, -up)) : this.mode === 'work' ? -0.9 + w * 0.75 : target ? s * 0.35 : s * 0.04; }

    if (this.load && this.load !== this.carries) { if (this.sack) this.hull.remove(this.sack); this.carries = this.load; const wood = this.load === 'wood'; this.sack = new THREE.Mesh(geo(wood ? 'logs' : 'sack', wood ? logs : sack), mats[this.side]); this.sack.castShadow = true; this.sack.renderOrder = 3; this.sack.position.set(wood ? 0 : 0.1, wood ? 1.9 : 1.55, -0.76); if (wood) this.sack.rotation.y = Math.PI / 2; this.hull.add(this.sack); }
    if (this.sack) this.sack.visible = !!this.load;
    if (this.mode === 'work') this.hull.rotation.x = 0.14 + Math.max(0, Math.sin(this.phase * 2.8)) * 0.3;
    if (this.hurt > 0) { this.root.position.x += this.back.x * this.hurt * 0.5; this.root.position.z += this.back.y * this.hurt * 0.5; }
    // Thrown back in a low arc, then flat on the ground.
    if (this.fall >= 0) { this.fall += dt; const k = Math.min(1, this.fall / 0.55); this.root.rotation.x = -k * 1.5; this.root.position.x += this.back.x * dt * 3.4 * (1 - k); this.root.position.z += this.back.y * dt * 3.4 * (1 - k); this.hull.position.y = Math.sin(k * Math.PI) * 0.9 + k * 0.25; }
  }
}
