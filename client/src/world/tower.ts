import * as THREE from 'three';
import type { Side } from '../../../shared/types.ts';
import { C, Geo, TEAM, WORN, glowMat, rng, solidMat } from './geo.ts';

const mat = solidMat(), glow = glowMat(); mat.side = THREE.DoubleSide;
/** Timber lookout, stone tower, roofed keep: every level is taller and sturdier. */
export function shape(side: Side, level: number) {
  const g = new Geo(60 + level), l = new Geo(1), r = rng(9 + level), s = WORN[side], H = [4.6, 5.6, 6.8, 7.8][level], w = [1.5, 1.7, 1.95, 2.3][level];
  if (level === 0) {
    for (const x of [-1, 1]) for (const z of [-1, 1]) { g.box(0.34, H, 0.34, C.timber, x * w * 0.8, H / 2, z * w * 0.8, [z * 0.05, 0, x * -0.05]); g.cyl(0.42, 0.5, 0.5, 6, C.stone, x * w * 0.92, 0.2, z * w * 0.92); }
    for (let k = 0; k < 4; k++) g.at(0, 0, 0, (k * Math.PI) / 2, () => { for (const m of [-1, 1]) g.box(0.17, 3, 0.15, C.timberDark, 0, 1.9, w * 0.88, [0, 0, m * 0.82]); g.box(w * 1.9, 0.2, 0.2, C.timberDark, 0, 3.1, w * 0.82); });
  } else {
    g.box(w * 2 + 0.7, 1.1, w * 2 + 0.7, C.stoneDark, 0, 0.45, 0); g.box(w * 2, H, w * 2, C.stone, 0, H / 2, 0); g.box(w * 2 + 0.3, 0.28, w * 2 + 0.3, C.stoneLight, 0, H * 0.55, 0);
    for (let i = 0; i < 26; i++) { const a = Math.floor(r() * 4) * 1.5708, o = (r() - 0.5) * (w * 1.6), y = 1.2 + r() * (H - 1.6); g.at(0, 0, 0, a, () => g.box(0.7, 0.34, 0.12, r() > 0.5 ? C.stoneLight : C.stoneDark, o, y, w)); }
    g.box(1, 1.7, 0.16, C.timberDark, 0, 1.4, w + 0.03); for (let k = 0; k < 4; k++) g.at(0, 0, 0, k * 1.5708, () => { g.box(0.24, 0.95, 0.1, '#23202e', 0, H * 0.74, w + 0.02); if (level > 1) l.at(0, 0, 0, k * 1.5708, () => l.box(0.16, 0.7, 0.06, C.glow, 0, H * 0.74, w + 0.06)); });
  }
  // Platform, parapet and banners.
  g.box(w * 2 + 0.9, 0.34, w * 2 + 0.9, level ? C.stoneLight : C.timber, 0, H + 0.1, 0);
  for (let k = 0; k < 4; k++) g.at(0, 0, 0, k * 1.5708, () => {
    if (level) for (const o of [-1, 0, 1]) g.box(0.72, 0.85, 0.36, C.stoneLight, o * (w * 0.92), H + 0.65, w + 0.28); else { g.box(w * 2 + 0.9, 0.18, 0.18, C.timber, 0, H + 0.95, w + 0.36); for (const o of [-1, -0.33, 0.33, 1]) g.box(0.2, 0.85, 0.16, C.timberDark, o * (w + 0.3), H + 0.55, w + 0.36); }
    if (k % 2 === 0) { g.box(0.98, 1.5, 0.06, s.trim, 0, H - 0.75, w + 0.44); g.box(0.8, 1.42, 0.08, s.main, 0, H - 0.73, w + 0.45); g.box(0.3, 0.3, 0.1, s.trim, 0, H - 0.7, w + 0.46, [0, 0, 0.785]); }
  });
  if (level === 0 || level === 2) { for (const x of [-1, 1]) for (const z of [-1, 1]) g.box(0.2, 2.3, 0.2, C.timber, x * w * 0.86, H + 1.4, z * w * 0.86); g.cone(w * 1.85, 1.9, 4, s.roof, 0, H + 3.4, 0, [0, 0.785, 0], 0.08); g.ball(0.2, C.gold, 0, H + 4.45, 0); }
  // The highest one carries a great fire bowl on a swinging arm.
  if (level === 3) { for (const x of [-1, 1]) { g.box(0.34, 2.6, 0.34, C.timber, x * 0.85, H + 1.5, -0.2, [0.25, 0, 0]); g.box(0.34, 2.6, 0.34, C.timber, x * 0.85, H + 1.5, 0.5, [-0.25, 0, 0]); } g.cyl(0.2, 0.2, 2.2, 7, C.gold, 0, H + 2.6, 0.15, [0, 0, Math.PI / 2]); g.box(0.36, 0.36, 5, C.timberDark, 0, H + 3, 0.5, [-0.45, 0, 0]); g.box(1.2, 1.1, 1.1, C.stoneDark, 0, H + 1.7, -1.7); g.cyl(0.85, 0.5, 0.6, 9, '#2a2733', 0, H + 4.25, 2.7); l.lump(0.62, '#ff9a3a', 0, H + 4.7, 2.7, 0.15, 1); l.cone(0.4, 1.1, 5, '#ffd27a', 0, H + 5.3, 2.7); for (const k of [0, 1, 2, 3]) g.at(0, 0, 0, k * 1.5708 + 0.785, () => { g.cyl(0.55, 0.65, 2.6, 7, C.stone, 0, H + 0.6, w * 1.48); g.cone(0.85, 1.4, 7, s.roof, 0, H + 2.6, w * 1.48); }); }
  // Archers.
  for (const [x, z] of level ? [[-0.65, 0.5], [0.65, -0.2]] : [[0, 0.3]]) { g.cyl(0.24, 0.42, 1.1, 8, s.cloak, x, H + 0.85, z); g.lump(0.27, C.skin, x, H + 1.6, z, 0.04, 1); g.cone(0.33, 0.55, 7, s.main, x, H + 1.88, z - 0.04, [-0.15, 0, 0]); g.box(0.06, 1.3, 0.06, C.timber, x + 0.42, H + 1.1, z + 0.36, [0.1, 0, 0.12]); }
  g.box(0.12, 2.6, 0.12, C.timberDark, w * 0.86, H + (level % 2 ? 1.6 : 4.4), 0); for (const f of [0, 1]) { const y = H + (level % 2 ? 2.75 : 5.5), p = [[w * 0.86, y, 0], [w * 0.86, y - 0.8, 0], [w * 0.86 + 1.4, y - 0.4, 0]]; if (f) p.reverse(); g.tri(p[0], p[1], p[2], TEAM[side]); }
  return { body: g.ground(0.62, 2.4).build(), light: l.build(), top: H };
}
const scaffold = () => { const g = new Geo(77); for (const x of [-1, 1]) for (const z of [-1, 1]) g.box(0.16, 5.4, 0.16, '#b08a5c', x * 2.1, 2.7, z * 2.1); for (let y = 1.2; y < 5.4; y += 1.7) for (let k = 0; k < 4; k++) g.at(0, 0, 0, k * 1.5708, () => { g.box(4.4, 0.12, 0.12, '#a07a50', 0, y, 2.1); g.box(4.2, 0.08, 0.7, '#c19a68', 0, y + 0.2, 1.8); }); for (let i = 0; i < 5; i++) g.cyl(0.17, 0.17, 1.9, 6, '#8a6343', -2.9 + (i % 3) * 0.35, 0.2 + Math.floor(i / 3) * 0.3, 2.9, [Math.PI / 2, 0, 0]); return g.build(); };

let frame: THREE.BufferGeometry | null = null;
export class Tower {
  root = new THREE.Group(); private walls = new THREE.Group(); private poles = new THREE.Mesh((frame ??= scaffold()), mat); private level = -1; private fall = -1; top = 5;
  readonly side: Side;
  constructor(side: Side, x: number, y: number, z: number) { this.side = side; this.root.position.set(x, y - 0.1, z); this.root.rotation.y = side ? Math.PI : 0; this.poles.castShadow = true; this.root.add(this.walls, this.poles); }
  set(level: number, built: number, busy: boolean) {
    if (level !== this.level) { this.level = level; for (const c of this.walls.children) (c as THREE.Mesh).geometry.dispose(); this.walls.clear(); const q = shape(this.side, level), m = new THREE.Mesh(q.body, mat); m.castShadow = m.receiveShadow = true; this.walls.add(m, new THREE.Mesh(q.light, glow)); this.top = q.top; }
    this.walls.scale.y = 0.06 + 0.94 * built; this.poles.visible = built < 1 || busy;
  }
  collapse() { this.fall = 0; }
  /** False once the ruin has sunk out of sight. */
  update(dt: number) { if (this.fall < 0) return true; this.fall += dt; this.walls.rotation.z = this.fall * this.fall * 0.5; this.root.position.y -= dt * 4.5; return this.fall < 1.8; }
  dispose() { for (const c of this.walls.children) (c as THREE.Mesh).geometry.dispose(); }
}
