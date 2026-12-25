import * as THREE from 'three';
import { GRANARIES, HOMES, HOUSES, PACKS, biomeAt } from '../../../shared/map.ts';
import type { Blow, Goods, Mode, Role, Side } from '../../../shared/types.ts';
import { WILD, wildGeo, wildPart } from './beasts.ts';
import { house, type Built } from './buildings.ts';
import { crowd } from './crowd.ts';
import { C, Geo, ROOF, WORN, glowMat, rng, solidMat } from './geo.ts';
import { cloth, door, flag, gable, hip, masonry, pane, slit } from './parts.ts';
import { height } from './terrain.ts';
import { LAND } from './theme.ts';

/* Buildings of the stronghold mode. Everything faces +z unless said otherwise. */

/** A gate takes the place of one piece of wall, so it lies along z and people pass along x. The door leaf is separate. */
export function gateGeo(side: Side, level: number) {
  const g = new Geo(33 + level), r = rng(3 + level), s = WORN[side], stone = level > 0, main = stone ? C.stone : C.timber, dark = stone ? C.stoneDark : C.timberDark;
  for (const k of [-1, 1]) {
    g.box(1.9, 4.9, 0.8, main, 0, 2.45, k * 1.68); g.box(2.3, 0.7, 1, dark, 0, 0.35, k * 1.68); if (stone) for (let y = 0.95, i = 0; y < 4.6; y += 0.5, i++) for (const f of [-1, 1]) g.box(0.14, 0.42, i % 2 ? 0.76 : 0.5, r() > 0.5 ? C.stoneLight : '#8d90a0', f * 0.98, y, k * 1.68, undefined, 0.08);
    else for (let i = 0; i < 5; i++) for (const f of [-1, 1]) g.cyl(0.2, 0.2, 4.9, 6, ['#8a6343', '#7a553c'][i % 2], f * 0.95, 2.45, k * (1.4 + i * 0.16));
  }
  g.box(2.1, 0.7, 4.2, main, 0, 4.45, 0); g.box(2.4, 0.22, 4.4, stone ? C.stoneLight : '#7d5a45', 0, 4.9, 0);
  for (const f of [-1, 1]) for (let i = 0; i < 4; i++) g.box(0.26, stone ? 0.66 : 0.8, 0.62, stone ? C.stoneLight : '#8a6343', f * 1.05, 5.35, -1.55 + i * 1.03, undefined, 0.07);
  for (const x of [-0.8, 0.8]) for (const z of [-1.7, 1.7]) g.box(0.16, 2, 0.16, C.timberDark, x, 5.95, z); g.at(0, 0, 0, Math.PI / 2, () => gable(g, r, 1.7, 0.75, 6.9, 0.95, [s.roof, s.roof], false));
  for (const f of [-1, 1]) g.at(f * 1.12, 4.35, 0, (f * Math.PI) / 2, () => cloth(g, s, 1.1, 1.5)); return g.ground(0.62, 2.2);
}
export const leafGeo = (level: number) => { const g = new Geo(34); for (let i = 0; i < 7; i++) g.box(0.24, 3.9, 0.36, i % 2 ? '#7a553c' : '#8a6343', 0, 2, -1.14 + i * 0.38, undefined, 0.08); for (const y of [0.7, 2, 3.3]) g.box(0.34, 0.22, 2.7, level ? '#4a4d5a' : C.timberDark, 0, y, 0); for (const y of [0.7, 2, 3.3]) for (const z of [-1, -0.35, 0.35, 1]) g.ball(0.07, '#c3c9d8', 0.2, y, z).ball(0.07, '#c3c9d8', -0.2, y, z); return g; };

export function barracksGeo(side: Side) {
  const g = new Geo(51), r = rng(14), s = WORN[side], W = 9.4, D = 5.4, H = 3.7;
  g.at(-0.8, 0, -0.7, 0, () => {
    g.box(W + 0.5, 1, D + 0.5, C.stoneDark, 0, 0.4, 0); g.box(W, H, D, C.stone, 0, 0.7 + H / 2, 0); masonry(g, r, W + 0.05, D + 0.05, 1, H + 0.5, 30); g.box(W + 0.2, 0.26, D + 0.2, C.timber, 0, H + 0.65, 0);
    for (const k of [-1, 1]) g.at(0, 0, 0, (k * Math.PI) / 2, () => { g.tri([-D / 2, H + 0.7, W / 2], [D / 2, H + 0.7, W / 2], [0, H + 3.1, W / 2], C.plaster); g.box(0.2, 2.2, 0.16, C.timber, 0, H + 1.7, W / 2 + 0.05); for (const o of [-1, 1]) g.box(0.17, 2.1, 0.15, C.timber, o * 1.1, H + 1.4, W / 2 + 0.05, [0, 0, o * -0.8]); });
    gable(g, r, W / 2, D / 2, H + 0.7, 2.4, [s.roof, s.roof, s.roof], false); g.at(0, 0.55, D / 2 + 0.05, 0, () => door(g, 2, 2.7, '#6a4234')); for (let i = 0; i < 2; i++) g.box(3 + i * 0.4, 0.24, 0.6, C.stoneLight, 0, 0.42 - i * 0.24, D / 2 + 0.6 + i * 0.5);
    for (const x of [-3.3, 3.3]) { g.at(0, 0, 0, 0, () => slit(g, g, x, 2.7, D / 2 + 0.02, 0.7, 1.2)); g.at(0, 0, 0, Math.PI, () => slit(g, g, x, 2.7, D / 2 + 0.02, 0.7, 1.2)); } for (const x of [-1.75, 1.75]) g.at(x, 4.1, D / 2 + 0.12, 0, () => cloth(g, s, 1, 1.9)); g.at(W / 2 + 0.05, 3.6, 0, Math.PI / 2, () => cloth(g, s, 1.3, 1.9));
  });
  // Training ground: a rack of spears, shields and two straw men.
  g.at(-3.4, 0, 3.1, 0, () => { for (const x of [-1.1, 1.1]) g.box(0.15, 1.3, 0.15, C.timberDark, x, 0.65, 0); g.box(2.5, 0.12, 0.12, C.timber, 0, 1.15, 0); for (let i = 0; i < 6; i++) { g.cyl(0.04, 0.04, 2.4, 5, '#8a6b4c', -0.95 + i * 0.38, 1.15, 0.16, [-0.13, 0, 0]); g.cone(0.09, 0.36, 4, '#d3d9e6', -0.95 + i * 0.38, 2.45, 0, [-0.13, 0, 0]); } });
  for (const [x, z, a] of [[4.7, 1.9, -0.5], [4.9, -1.4, -0.9]] as const) g.at(x, 0, z, a, () => { g.box(0.14, 2.1, 0.14, C.timberDark, 0, 1, 0); g.box(1.5, 0.13, 0.13, C.timberDark, 0, 1.45, 0); g.loft([[0, 0.65, 0, 0.28, 0.22], [0, 1.2, 0, 0.36, 0.28], [0, 1.6, 0, 0.26, 0.2]], 7, '#d2b06a'); g.ball(0.24, '#dcbf7e', 0, 1.95, 0, 1); g.cyl(0.4, 0.4, 0.1, 10, s.main, -0.7, 1.35, 0.14, [Math.PI / 2, 0, 0]); });
  g.at(1.6, 0, 3.2, 0.2, () => { for (let i = 0; i < 3; i++) { g.cyl(0.5, 0.5, 0.1, 12, i % 2 ? s.trim : s.main, i * 0.72 - 0.7, 0.55, 0, [Math.PI / 2 - 0.3, 0, 0]); g.ball(0.12, C.gold, i * 0.72 - 0.7, 0.57, 0.1); } }); g.at(5.1, 0, 3.2, 0, () => flag(g, 5.4, s.main, s.trim, 2.2)); return g.ground(0.62, 2.6);
}
export function cottageGeo(side: Side) {
  const g = new Geo(52), r = rng(15), s = WORN[side], w = 2.75, d = 2.1, top = 3.5;
  g.at(-0.4, 0, -0.9, 0, () => {
    g.box(w * 2 + 0.4, 0.9, d * 2 + 0.4, C.stoneDark, 0, 0.35, 0); g.box(w * 2, 2.9, d * 2, '#cbc2b4', 0, 2.1, 0, undefined, 0.02);
    for (const k of [-1, 1]) { g.at(0, 0, 0, (k * Math.PI) / 2, () => { g.tri([-d, top, w], [d, top, w], [0, top + 2.1, w], '#cbc2b4'); for (const o of [-1, 0, 1]) g.box(0.18, 2.8, 0.14, C.timber, o * (d - 0.1), 2.1, w + 0.04); g.box(d * 2, 0.22, 0.18, C.timber, 0, top, w + 0.04); }); g.at(0, 0, 0, k > 0 ? 0 : Math.PI, () => { for (const o of [-1, -0.15, 1]) g.box(0.18, 2.8, 0.14, C.timber, o * (w - 0.1), 2.1, d + 0.04); g.box(w * 2, 0.22, 0.18, C.timber, 0, top - 0.06, d + 0.04); }); }
    gable(g, r, w, d, top, 2.1, ['#b0905e', '#a88858', '#9c7e50'], true); g.at(-w * 0.56, 0.6, d + 0.05, 0, () => door(g, 1.1, 2.1, s.cloak)); g.at(w * 0.42, 2.25, d + 0.04, 0, () => pane(g, g, r, s.cloak)); g.at(w + 0.04, 2.25, 0, Math.PI / 2, () => pane(g, g, r, s.cloak)); g.box(0.75, 2.6, 0.75, C.stone, w * 0.55, top + 1.7, -0.7); g.box(1, 0.2, 1, C.stoneLight, w * 0.55, top + 3, -0.7); g.at(-w * 0.56, 3.3, d + 0.12, 0, () => cloth(g, s, 0.6, 0.8));
  });
  // A vegetable patch behind a low fence.
  for (let i = 0; i < 3; i++) { g.box(4.2, 0.16, 0.6, '#6f5138', 0.7, 0.05, 2 + i * 0.72); for (let k = 0; k < 6; k++) g.lump(0.2, i === 1 ? '#d9853a' : i ? '#7fa04c' : '#9ac05a', -1.1 + k * 0.72, 0.22, 2 + i * 0.72, 0.15, 1, 0.8); }
  for (let i = 0; i < 9; i++) { g.box(0.14, 0.9, 0.14, C.timberDark, -3.5 + i * 0.87, 0.42, 3.75); if (i < 8) for (const y of [0.35, 0.7]) g.box(0.86, 0.1, 0.07, C.timber, -3.06 + i * 0.87, y, 3.75); } g.at(3.1, 0, 0.6, 0, () => { for (let k = 0; k < 9; k++) g.cyl(0.15, 0.15, 1.1, 6, k % 2 ? '#a07a58' : '#8a6448', 0, 0.18 + Math.floor(k / 3) * 0.28, (k % 3) * 0.31, [0, 0, Math.PI / 2]); });
  return g.ground(0.62, 2.4);
}
/** A woodcutter's hut: an open saw shed, stacked logs and a block with an axe. */
export function hutGeo(side: Side) {
  const g = new Geo(55), r = rng(19), s = WORN[side];
  g.at(-0.9, 0, -1, 0, () => {
    for (let k = 0; k < 4; k++) g.at(0, 0, 0, k * 1.5708, () => { for (let i = 0; i < 6; i++) if (k !== 0 || i < 1 || i > 3) g.cyl(0.21, 0.21, 4.3, 7, i % 2 ? '#8a6343' : '#79563c', 0, 0.35 + i * 0.4, 1.95, [0, 0, Math.PI / 2]); });
    for (const x of [-1, 1]) g.box(0.24, 2.5, 0.24, C.timberDark, x * 0.95, 1.25, 2.02); g.box(1.7, 1.5, 0.08, '#2a1d18', 0, 1.1, 1.82); for (const k of [-1, 1]) g.at(0, 0, 0, (k * Math.PI) / 2, () => { for (let i = 0; i < 4; i++) g.cyl(0.18, 0.18, 3.4 - i * 0.95, 6, '#79563c', 0, 2.7 + i * 0.36, 1.95, [0, 0, Math.PI / 2]); });
    gable(g, r, 2.15, 2.1, 2.55, 1.7, ['#7a5a42', '#86654a', '#6d4f3a'], false); g.at(0, 2.4, 2.35, 0, () => cloth(g, s, 0.75, 0.9));
  });
  g.at(2.5, 0, -1.4, 0, () => { for (let y = 0; y < 3; y++) for (let i = 0; i < 4 - y; i++) { const x = (i - (3 - y) / 2) * 0.56; g.cyl(0.27, 0.27, 3, 8, (i + y) % 2 ? '#8a6343' : '#7a553c', x, 0.28 + y * 0.48, 0, [Math.PI / 2, 0, 0]); for (const f of [-1, 1]) g.cyl(0.21, 0.21, 0.05, 8, '#dcb98a', x, 0.28 + y * 0.48, f * 1.51, [Math.PI / 2, 0, 0]); } });
  // Sawhorse with a half-cut trunk, then planks and the chopping block.
  g.at(-1.2, 0, 2.5, 0.15, () => { for (const x of [-0.9, 0.9]) for (const k of [-1, 1]) g.box(0.12, 1.3, 0.12, C.timberDark, x, 0.55, k * 0.25, [k * 0.5, 0, 0]); g.cyl(0.24, 0.24, 2.9, 8, '#96704c', 0, 1, 0, [0, 0, Math.PI / 2]); g.box(0.05, 0.5, 1.5, '#c3c9d8', 0.4, 1.25, 0, [0.25, 0, 0]); for (const k of [-1, 1]) g.box(0.12, 0.3, 0.12, '#6a4c3e', 0.4, 1.4 - k * 0.18, k * 0.75); });
  g.at(1.9, 0, 2.3, 0.3, () => { for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) g.box(2, 0.1, 0.34, (i + k) % 2 ? '#d2a878' : '#c2966a', 0, 0.08 + i * 0.12, (k - 1) * 0.38); }); g.cyl(0.42, 0.48, 0.6, 9, '#7a553c', 3.4, 0.3, 1.4); g.cyl(0.38, 0.38, 0.05, 9, '#dcb98a', 3.4, 0.62, 1.4); g.box(0.07, 1, 0.07, '#8a6b4c', 3.5, 1.05, 1.4, [0, 0, -0.5]); g.box(0.34, 0.22, 0.07, '#c3c9d8', 3.28, 0.7, 1.4, [0, 0, -0.5]); return g.ground(0.62, 2);
}
/** A field with rows of wheat behind a fence, and a small barn in the corner. */
export function farmGeo(side: Side) {
  const g = new Geo(56), r = rng(20), s = WORN[side]; g.box(11.2, 0.1, 8, '#8f6d44', 0, 0.02, 1.5); for (let i = 0; i < 6; i++) g.box(10.8, 0.14, 0.66, '#b98f50', 0, 0.06, -1.7 + i * 1.28);
  for (let i = 0; i < 6; i++) for (let k = 0; k < 21; k++) { if (r() < 0.05) continue; const x = -5.2 + k * 0.52, z = -1.7 + i * 1.28 + (r() - 0.5) * 0.2, h = 0.85 + r() * 0.35; for (const o of [-0.13, 0.13]) { g.box(0.05, h, 0.05, '#c9a04a', x + o, h / 2, z, [(r() - 0.5) * 0.2, 0, o]); g.box(0.12, 0.34, 0.12, k % 2 ? '#f0cf72' : '#e2b954', x + o * 1.7, h + 0.06, z, [0, 0.6, 0]); } }
  for (const k of [-1, 1]) for (let i = 0; i < 6; i++) { g.box(0.16, 1.05, 0.16, C.timberDark, k * 5.75, 0.5, -2.2 + i * 1.55); if (i < 5) for (const y of [0.4, 0.78]) g.box(0.08, 0.11, 1.55, C.timber, k * 5.75, y, -1.42 + i * 1.55); } for (let i = 0; i < 8; i++) { if (i === 3) continue; for (const y of [0.4, 0.78]) g.box(1.42, 0.11, 0.08, C.timber, -5 + i * 1.44, y, 5.6); } for (let i = 0; i < 9; i++) g.box(0.16, 1.05, 0.16, C.timberDark, -5.7 + i * 1.43, 0.5, 5.6);
  g.at(-3, 0, -4, 0, () => { for (let k = 0; k < 4; k++) g.at(0, 0, 0, k * 1.5708, () => { const w = k % 2 ? 2.8 : 4.4, d = k % 2 ? 2.2 : 1.4; for (let i = 0; i < w / 0.5 - 0.1; i++) g.box(0.48, 2.3, 0.14, i % 2 ? '#a34e3c' : '#93442f', -w / 2 + 0.25 + i * 0.5, 1.2, d, undefined, 0.07); }); for (const k of [-1, 1]) g.at(0, 0, 0, (k * Math.PI) / 2, () => g.tri([-1.4, 2.35, 2.2], [1.4, 2.35, 2.2], [0, 3.75, 2.2], '#93442f')); gable(g, r, 2.2, 1.4, 2.35, 1.4, ['#b0905e', '#a88858', '#9c7e50'], true); g.box(1.5, 1.8, 0.08, '#e8dcc4', 0, 1, 1.5); for (const k of [-1, 1]) g.box(0.12, 2.1, 0.05, '#93442f', 0, 1, 1.56, [0, 0, k * 0.68]); g.at(0, 3, 1.75, 0, () => cloth(g, s, 0.6, 0.75)); });
  for (const [x, z, q] of [[1.2, -4.2, 1], [2.9, -3.9, 0.8]] as const) { g.cyl(0.95 * q, 1.2 * q, 1.4 * q, 9, '#d9b45c', x, 0.7 * q, z); g.cone(1.05 * q, 1 * q, 9, '#e6c878', x, 1.85 * q, z); } g.at(4.5, 0, -3.8, 0.4, () => { g.box(0.13, 2.3, 0.13, C.timberDark, 0, 1.1, 0); g.box(1.7, 0.12, 0.12, C.timberDark, 0, 1.6, 0); g.loft([[0, 0.8, 0, 0.3, 0.22], [0, 1.7, 0, 0.36, 0.26]], 7, s.main); g.ball(0.26, '#e6c878', 0, 2.05, 0, 1); g.cone(0.5, 0.5, 8, '#c9a45c', 0, 2.4, 0); }); return g;
}
/** A stone pit with a wooden crane. */
export function quarryGeo(side: Side) {
  const g = new Geo(57), r = rng(21), s = WORN[side], tone = ['#a8abb8', '#8f93a2', '#bcbec9', '#7c8090']; g.cyl(3.7, 3.9, 0.12, 11, '#8f897f', 0, 0.03, 0);
  for (const [x, z, h, w] of [[-2.2, -2.6, 2.3, 1.7], [-0.4, -3, 3, 1.9], [1.5, -2.7, 2.1, 1.6], [-3.1, -1, 1.5, 1.4], [2.9, -1.4, 1.3, 1.3]] as const) { g.box(w, h, w * 0.95, tone[Math.floor(r() * 4)], x, h / 2, z, [0, (r() - 0.5) * 0.4, 0], 0.07); g.box(w * 0.8, 0.35, w * 0.8, '#c9cbd4', x + 0.1, h + 0.12, z, [0, r(), 0], 0.06); }
  for (let y = 0; y < 2; y++) for (let i = 0; i < 3 - y; i++) for (let k = 0; k < 2; k++) g.box(0.82, 0.6, 0.72, tone[(i + k + y) % 3], 1.5 + i * 0.88 + y * 0.44, 0.35 + y * 0.62, 1.7 + k * 0.78, undefined, 0.06);
  g.at(-1.3, 0, 0.6, -0.5, () => { for (const k of [-1, 1]) { g.box(0.22, 4.4, 0.22, C.timber, k * 0.7, 2.1, 0, [0, 0, k * 0.16]); g.box(0.18, 3.6, 0.18, C.timberDark, k * 0.5, 1.8, -1, [0.55, 0, 0]); } g.box(1.7, 0.2, 0.2, C.timberDark, 0, 1.3, 0); g.box(0.26, 0.26, 4.4, C.timber, 0, 4.3, 0.9, [-0.24, 0, 0]); g.cyl(0.4, 0.4, 0.18, 10, C.timberDark, 0, 4.85, 2.9, [0, 0, Math.PI / 2]); g.box(0.06, 2.5, 0.06, '#c0a67c', 0, 3.5, 3.1); g.box(0.9, 0.7, 0.8, '#b4b7c3', 0, 1.95, 3.1); for (const q of [-0.3, 0.3]) g.box(0.06, 0.8, 0.86, '#c0a67c', q, 1.95, 3.1); g.at(0, 3.9, 0.15, 0, () => cloth(g, s, 0.7, 0.9)); });
  for (let i = 0; i < 12; i++) g.lump(0.16 + r() * 0.22, tone[i % 4], (r() - 0.5) * 6.4, 0.1, (r() - 0.2) * 3.6, 0.25, 0, 0.7); g.at(3.2, 0, 0.4, 0.6, () => { g.box(1, 0.5, 1.5, C.timber, 0, 0.7, 0); g.cyl(0.36, 0.36, 0.14, 10, C.timberDark, 0, 0.36, 0.95, [0, 0, Math.PI / 2]); for (const k of [-1, 1]) g.box(0.08, 0.08, 1.3, C.timberDark, k * 0.4, 0.75, -1.2); g.lump(0.35, tone[0], -0.1, 1, 0.1, 0.2, 0).lump(0.28, tone[2], 0.2, 1, -0.3, 0.2, 0); }); return g.ground(0.66, 1.8);
}
/** Raised on stone feet against mice, open in front, full of wheat and timber. */
export function granaryGeo(roof: string, team: { main: string; trim: string } | null) {
  const g = new Geo(53), r = rng(16); for (const x of [-3.1, -1, 1, 3.1]) for (const z of [-2.6, 0, 2.6]) { g.cyl(0.3, 0.42, 0.9, 7, C.stone, x, 0.4, z); g.cyl(0.55, 0.55, 0.14, 8, C.stoneLight, x, 0.9, z); }
  g.box(7.6, 0.26, 6.6, '#7d5a45', 0, 1.08, 0); for (let i = 0; i < 10; i++) g.box(0.72, 0.06, 6.7, i % 2 ? '#8a6550' : '#74503c', -3.4 + i * 0.755, 1.24, 0);
  for (const k of [-1, 1]) g.at(0, 0, 0, (k * Math.PI) / 2, () => { for (let i = 0; i < 8; i++) g.box(0.76, 2.9, 0.16, i % 2 ? '#94704f' : '#866244', -2.75 + i * 0.785, 2.7, 3.55, undefined, 0.07); g.box(6.6, 0.24, 0.24, C.timber, 0, 4.1, 3.55); for (const o of [-1, 1]) g.box(0.16, 3.5, 0.12, C.timberDark, 0, 2.7, 3.66, [0, 0, o * 0.95]); }); for (let i = 0; i < 9; i++) g.box(0.8, 2.9, 0.16, i % 2 ? '#94704f' : '#866244', -3.2 + i * 0.8, 2.7, -3.1, undefined, 0.07);
  for (const x of [-3.5, -1.2, 1.2, 3.5]) g.box(0.32, 3, 0.32, C.timber, x, 2.7, 3.1); g.box(7.5, 0.34, 0.34, C.timber, 0, 4.25, 3.1); hip(g, 0, 4.35, 0, 9.2, 8.2, 3, roof);
  g.lump(1.7, '#e6bd58', -2.1, 1.7, 0.3, 0.1, 2, 0.75); g.lump(1.2, '#f0cb6c', -1.2, 1.6, 1.4, 0.1, 1, 0.7); for (let i = 0; i < 12; i++) g.cyl(0.2, 0.2, 2.6, 7, i % 2 ? '#a07a58' : '#8a6343', 1.5 + (i % 4) * 0.43, 1.45 + Math.floor(i / 4) * 0.36, 0.8, [Math.PI / 2, 0, 0]);
  for (const [x, z] of [[-3.1, 4], [-2.3, 4.2], [-2.7, 3.6], [3.2, 4]] as const) { g.loft([[x, 0, z, 0.34], [x, 0.45, z, 0.4], [x, 0.85, z, 0.24], [x, 1, z, 0.14]], 8, '#d8c9a4'); g.cyl(0.16, 0.2, 0.12, 6, '#b29a6a', x, 0.92, z); } for (let i = 0; i < 4; i++) g.box(2, 0.22, 0.5, '#7d5a45', 0, 0.95 - i * 0.25, 3.6 + i * 0.42); if (team) g.at(3.5, 4.4, 3.1, 0, () => flag(g, 3.4, team.main, team.trim)); void r; return g.ground(0.62, 2.4);
}
/** A cave under heaped rocks, with bones in front of it. The mouth faces the camera. */
export function lairGeo(rock: string) {
  const g = new Geo(54), r = rng(18), dark = `#${new THREE.Color(rock).multiplyScalar(0.62).getHexString()}`, mid = `#${new THREE.Color(rock).multiplyScalar(0.82).getHexString()}`;
  g.lump(3.2, mid, 0, 1, -0.9, 0.2, 2, 0.85, 0.1, true); for (const [x, y, z, s] of [[-2.7, 0.9, 0.6, 1.7], [2.8, 0.8, 0.5, 1.8], [-1.9, 2.6, -0.4, 1.5], [1.8, 2.7, -0.6, 1.6], [0, 3.3, -0.3, 1.5], [-3.4, 0.3, -1.6, 1.3], [3.5, 0.3, -1.7, 1.2], [0.2, 0.9, -3.3, 1.8]] as const) g.lump(s, r() > 0.5 ? rock : mid, x, y, z, 0.24, 1, 0.9, 0.1, true);
  g.at(0, 0, 2.0, 0, () => { g.loft([[0, 1.05, -1.6, 1.4, 1.25], [0, 1.1, 0.35, 1.5, 1.35]], 10, '#15111a'); g.lump(0.9, dark, 0, 2.7, 0.1, 0.2, 1, 0.6); for (let i = 0; i < 5; i++) g.cone(0.16 + r() * 0.1, 0.6 + r() * 0.4, 5, rock, -1 + i * 0.5, 2.25 - Math.abs(i - 2) * 0.12, 0.45, [Math.PI, 0, 0]); }); for (const x of [-0.45, 0.45]) g.ball(0.11, '#ffcf4a', x, 1.25, 2.4, 1);
  for (let i = 0; i < 7; i++) { const x = (r() - 0.5) * 5, z = 3.2 + r() * 1.4; g.at(x, 0.12, z, r() * 6, () => { g.cyl(0.06, 0.06, 1, 5, '#efe6d2', 0, 0, 0, [Math.PI / 2, 0, 0]); for (const k of [-1, 1]) g.ball(0.12, '#f6efdf', 0, 0, k * 0.5); }); } g.at(1.5, 0.3, 3.5, 0.5, () => { g.lump(0.36, '#f2ead8', 0, 0, 0, 0.05, 1, 0.9); for (const k of [-1, 1]) g.ball(0.1, '#2a2026', k * 0.14, 0.05, 0.3); }); return g.ground(0.7, 2);
}
const rubble = (seed: number, tones: string[]) => { const g = new Geo(seed), r = rng(seed); for (let i = 0; i < 22; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 3.1; g.lump(0.25 + r() * 0.5, tones[i % tones.length], Math.cos(a) * d, 0.1, Math.sin(a) * d * 0.85, 0.25, 1, 0.65); } for (let i = 0; i < 6; i++) g.box(0.2, 0.2, 2 + r() * 1.6, i % 2 ? '#3f302a' : '#54402f', (r() - 0.5) * 4, 0.35 + r() * 0.4, (r() - 0.5) * 3, [(r() - 0.5) * 0.6, r() * 3, 0]); return g; };

/** Houses of the villages and lairs of beasts, in the order of `standing()` from the rules. */
export class Stands {
  group = new THREE.Group(); private all: { whole: THREE.Group; ruin: THREE.Mesh; smoke: THREE.Vector3[]; high: number[]; down: boolean; t: number; hp: number }[] = [];
  constructor(out: Built) {
    const mat = solidMat(), glow = glowMat(), add = (x: number, z: number, body: THREE.BufferGeometry, light: THREE.BufferGeometry | null, smoke: THREE.Vector3[], tones: string[], i: number) => {
      const whole = new THREE.Group(), m = new THREE.Mesh(body, mat), ruin = new THREE.Mesh(rubble(90 + i, tones).build(), mat); m.castShadow = m.receiveShadow = ruin.castShadow = ruin.receiveShadow = true; whole.add(m); if (light) whole.add(new THREE.Mesh(light, glow)); ruin.position.set(x, height(x, z), z); ruin.visible = false; this.group.add(whole, ruin); this.all.push({ whole, ruin, smoke, high: smoke.map((p) => p.y), down: false, t: 9, hp: 1 });
    };
    HOUSES.forEach((h, i) => { const g = new Geo(40 + i), l = new Geo(2), own: Built = { ...out, chimneys: [], glows: [] }; house(own, g, l, h, i); out.chimneys.push(...own.chimneys); add(h.x, h.z, g.ground(0.62, 2.6).build(), l.build(), own.chimneys, [C.stone, C.stoneDark, '#8a6a50'], i); });
    PACKS.forEach((p, i) => { const g = new Geo(1), rock = LAND[biomeAt(p)].rock; void g; const b = lairGeo(rock).build(); b.translate(p.x, height(p.x, p.z) - 0.1, p.z); add(p.x, p.z, b, null, [], [rock, C.stoneDark], 40 + i); });
    // The fire where people without work meet.
    HOMES.forEach((p, i) => { const g = new Geo(58), l = new Geo(3), z = p.z + (i ? -3 : 3), y = height(p.x, z); g.at(p.x, y, z, 0, () => { for (let k = 0; k < 9; k++) g.lump(0.3, k % 2 ? C.stone : C.stoneLight, Math.cos(k * 0.698) * 1.05, 0.12, Math.sin(k * 0.698) * 1.05, 0.2, 1, 0.75); g.cyl(0.95, 0.95, 0.06, 10, '#2f2724', 0, 0.05, 0); for (let k = 0; k < 5; k++) g.at(0, 0.3, 0, k * 1.257, () => g.cyl(0.13, 0.13, 1.5, 6, '#5f4433', 0, 0.1, 0.25, [Math.PI / 2 - 0.5, 0, 0])); for (const a of [0.5, 2.6, 4.4]) g.at(Math.cos(a) * 2.6, 0.26, Math.sin(a) * 2.6, -a, () => g.cyl(0.26, 0.26, 1.7, 7, '#7a553c', 0, 0, 0, [Math.PI / 2, 0, 0])); }); void l; const m = new THREE.Mesh(g.build(), mat); m.castShadow = m.receiveShadow = true; this.group.add(m); out.flames.push(new THREE.Vector3(p.x, y + 0.35, z)); out.glows.push({ x: p.x, y: 0, z, r: 5.5, color: '#ff9a4a', k: 0.6 }); });
    GRANARIES.forEach((p, i) => { const g = granaryGeo(ROOF[i], null).build(); g.rotateY(i ? Math.PI : 0); g.translate(p.x, height(p.x, p.z), p.z); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; this.group.add(m); });
  }
  hp(i: number) { return this.all[i]?.hp ?? 1; }
  /** Sets the health of one of them; returns true when it has just fallen. */
  set(i: number, hp: number) { const q = this.all[i]; if (!q) return false; q.hp = hp; if (hp > 0 || q.down) return false; q.down = true; q.t = 0; for (const p of q.smoke) p.y = -60; return true; }
  reset() { for (const q of this.all) { q.down = false; q.hp = 1; q.t = 9; q.whole.visible = true; q.ruin.visible = false; q.whole.position.set(0, 0, 0); q.smoke.forEach((p, k) => { p.y = q.high[k]; }); } }
  update(dt: number) { for (const q of this.all) { if (!q.down || q.t > 2) continue; q.t += dt; const k = Math.min(1, q.t / 1.1); q.whole.position.y = -7.5 * k * k; q.whole.position.x = Math.sin(q.t * 40) * 0.08 * (1 - k); q.ruin.visible = q.t > 0.35; q.ruin.scale.y = Math.min(1, Math.max(0.01, (q.t - 0.35) * 2)); if (k >= 1) q.whole.visible = false; } }
}

const ramBody = (side: Side) => {
  const g = new Geo(61), s = WORN[side], r = rng(9); for (const x of [-1.05, 1.05]) { g.box(0.26, 0.3, 4.6, C.timber, x, 0.95, 0); for (const z of [-1.8, 0, 1.8]) g.box(0.2, 1.7, 0.2, C.timberDark, x, 1.8, z); g.box(0.22, 0.22, 4.4, C.timber, x, 2.6, 0); } for (const z of [-1.9, 1.9]) g.box(2.3, 0.24, 0.24, C.timber, 0, 0.95, z);
  // A steep roof of wet hides over the crew.
  for (const k of [-1, 1]) for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) { const t = j / 3, x = k * (0.12 + t * 1.45), y = 3.95 - t * 1.6; g.box(0.62, 0.12, 0.98, [s.cloak, '#7a5a42', '#8d6a4e', s.cloak, '#6b4d3a'][(i + j * 2) % 5], x + k * 0.2, y - 0.2, -1.9 + i * 0.95, [0, 0, k * -0.83], 0.08); } g.box(0.26, 0.26, 4.9, C.timberDark, 0, 3.98, 0); g.cone(0.2, 0.6, 5, C.gold, 0, 4.1, 2.5, [Math.PI / 2, 0, 0]);
  for (const f of [-1, 1]) g.at(0, 3.5, f * 2.42, f > 0 ? 0 : Math.PI, () => cloth(g, s, 0.8, 0.9)); for (const z of [-1.5, 1.5]) for (const x of [-0.3, 0.3]) g.box(0.05, 1.7, 0.05, '#c0a67c', x, 2.7, z * 0.75, [0, 0, x * 0.4]); void r; return g;
};
const ramLog = () => { const g = new Geo(62); g.loft([[0, 1.75, -2.5, 0.3], [0, 1.75, 0, 0.36], [0, 1.75, 2.6, 0.34]], 9, '#8a6343', undefined, 0.1); for (const z of [-1.1, 0, 1.1, 2.2]) g.cyl(0.4, 0.4, 0.16, 9, '#4a4d5a', 0, 1.75, z, [Math.PI / 2, 0, 0]); g.loft([[0, 1.75, 2.5, 0.42], [0, 1.77, 3, 0.4], [0, 1.72, 3.4, 0.2]], 8, '#8a90a2'); for (const k of [-1, 1]) g.loft([[k * 0.3, 1.95, 2.8, 0.13], [k * 0.62, 2, 2.6, 0.12], [k * 0.72, 1.75, 2.85, 0.09], [k * 0.6, 1.6, 3.05, 0.04]], 6, '#c3c9d8'); return g; };
const wheel = () => { const g = new Geo(63); g.cyl(0.62, 0.62, 0.2, 12, C.timberDark, 0, 0, 0, [0, 0, Math.PI / 2]); g.cyl(0.44, 0.44, 0.24, 12, C.timber, 0, 0, 0, [0, 0, Math.PI / 2]); for (let i = 0; i < 3; i++) g.box(0.28, 1.1, 0.12, '#4a4d5a', 0, 0, 0, [i * 1.047, 0, 0]); g.ball(0.16, '#4a4d5a', 0, 0, 0); return g; };
/** Battering ram. Has the same handles as `Figure`, so that a match treats both alike. */
export class Ram {
  root = new THREE.Group(); private hull = new THREE.Group(); private log: THREE.Object3D; private wheels: THREE.Object3D[] = [];
  heading = 0; moving = 0; mode: Mode = 'idle'; masked = false; fall = -1; own = false; load: Goods | null = null; tint = 0; ring: { size: number; color: THREE.Color } | null = null; readonly side: Side = WILD; role: Role | null = 'ram';
  private blow: { wind: number; t: number } | null = null; private hurt = 0; private floor = 0; private t = 0;
  constructor(owner: Side) { const n = WORN[owner].name; this.root.rotation.order = 'YXZ'; this.root.add(this.hull); wildPart(wildGeo(`rb${n}`, () => ramBody(owner)), this.hull); this.log = wildPart(wildGeo('rl', ramLog), this.hull); for (const x of [-1.35, 1.35]) for (const z of [-1.5, 1.5]) this.wheels.push(wildPart(wildGeo('rw', wheel), this.root, x, 0.62, z)); }
  show() { crowd.people.add(this); }
  hide() { crowd.people.delete(this); }
  strike(_: Blow, wind: number) { this.blow = { wind: Math.max(0.2, wind), t: 0 }; }
  flinch() { this.hurt = 1; }
  update(dt: number) {
    this.t += dt; let d = this.heading - this.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); this.root.rotation.y += d * Math.min(1, dt * 3.5); this.hurt = Math.max(0, this.hurt - dt * 4); this.tint = Math.max(0, this.hurt - 0.4); for (const w of this.wheels) w.rotation.x += (this.moving * dt) / 0.62; this.hull.position.y = this.moving > 0.4 ? Math.abs(Math.sin(this.t * 7)) * 0.05 : 0;
    let z = Math.sin(this.t * 1.3) * 0.05; const b = this.blow; if (b) { b.t += dt; const a = b.t - b.wind; z = a < 0 ? -1.15 * Math.sin((b.t / b.wind) * 1.57) : a < 0.12 ? -1.15 + (a / 0.12) * 2.3 : 1.15 * Math.max(0, 1 - (a - 0.12) / 0.7); if (a > 0.85) this.blow = null; } this.log.position.z = z; this.hull.rotation.x = this.hurt * 0.03;
    if (this.fall >= 0) { if (!this.fall) this.floor = this.root.position.y; this.fall += dt; this.hull.rotation.z = Math.min(0.5, this.fall); this.root.position.y = this.floor - Math.max(0, this.fall - 0.5) * 1.6; }
  }
}
