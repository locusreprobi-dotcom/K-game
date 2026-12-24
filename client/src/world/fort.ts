import * as THREE from 'three';
import { CASTLES, CASTLE_SCALE } from '../../../shared/map.ts';
import type { Side } from '../../../shared/types.ts';
import { WILD, wildGeo, wildPart } from './beasts.ts';
import { crowd } from './crowd.ts';
import { C, Geo, ROOF, WORN, glowMat, rng, solidMat } from './geo.ts';

/** One piece of wall lies along local z, `CFG.wall.len` long. Posts overlap, so that corners close. */
export function wallGeo(side: Side, level: number) {
  const g = new Geo(31 + level), r = rng(8 + level), s = WORN[side];
  if (level === 0) {
    for (let i = 0; i < 9; i++) { const z = -2 + i * 0.5, h = 2.5 + (i % 2) * 0.22 + r() * 0.12, c = ['#8a6343', '#7a553c', '#96704c'][i % 3]; g.cyl(0.25, 0.28, h, 6, c, 0, h / 2, z, [0, 0, (r() - 0.5) * 0.05]); g.cone(0.25, 0.5, 6, '#c79c68', 0, h + 0.23, z); }
    for (const y of [0.8, 1.9]) for (const k of [-1, 1]) g.box(0.14, 0.2, 4.2, C.timberDark, k * 0.27, y, 0); for (const z of [-1.3, 1.3]) g.box(0.1, 1.5, 0.12, '#d9c08c', 0.36, 1.35, z, [0, 0, 0], 0.02);
    g.at(0.42, 1.55, 0, Math.PI / 2, () => { g.cyl(0.42, 0.42, 0.1, 6, s.trim, 0, 0, 0, [Math.PI / 2, 0, 0]); g.cyl(0.33, 0.33, 0.13, 6, s.main, 0, 0, 0, [Math.PI / 2, 0, 0]); });
  } else {
    g.box(1.5, 0.8, 4.3, C.stoneDark, 0, 0.35, 0); g.box(1.15, 3, 4.15, C.stone, 0, 1.6, 0); g.box(1.5, 0.28, 4.3, C.stoneLight, 0, 3.1, 0);
    for (let i = 0; i < 12; i++) g.box(0.1, 0.34, 0.75, r() > 0.5 ? C.stoneLight : '#8a8ea0', (i % 2 ? 1 : -1) * 0.56, 0.95 + r() * 1.8, (r() - 0.5) * 3.4);
    for (const x of [-0.58, 0.58]) for (let i = 0; i < 4; i++) g.box(0.3, 0.7, 0.62, C.stoneLight, x, 3.55, -1.6 + i * 1.07);
    for (const k of [-1, 1]) g.at(k * 0.63, 2.1, 0, (k * Math.PI) / 2, () => { g.box(0.86, 1.4, 0.05, s.trim); g.box(0.7, 1.32, 0.08, s.main, 0, 0.02, 0); g.box(0.26, 0.26, 0.1, s.trim, 0, 0.1, 0.01, [0, 0, 0.785]); });
  }
  return g.ground(0.62, 2);
}
export function trapGeo(side: Side) {
  const g = new Geo(41), s = WORN[side]; g.cyl(1.75, 1.6, 0.1, 9, '#3b2b24', 0, 0.06, 0); for (let i = 0; i < 9; i++) { const a = i * 2.4, d = 0.35 + (i % 3) * 0.42; g.cone(0.13, 0.85, 5, '#d9b27a', Math.cos(a) * d, 0.4, Math.sin(a) * d); } for (let i = 0; i < 11; i++) { const a = i * 0.571; g.lump(0.3, i % 2 ? '#8a7352' : '#a08a62', Math.cos(a) * 1.75, 0.06, Math.sin(a) * 1.75, 0.2, 0, 0.6); }
  for (let i = 0; i < 4; i++) g.box(0.09, 0.07, 3.3, '#7a5a3c', -1 + i * 0.66, 0.34, 0, [0, 0.12 * (i - 1.5), 0]); g.box(0.06, 1.2, 0.06, C.timber, 1.5, 0.6, 1.1); g.tri([1.5, 1.2, 1.1], [1.5, 0.8, 1.1], [2.1, 1, 1.1], s.main); g.tri([1.5, 0.8, 1.1], [1.5, 1.2, 1.1], [2.1, 1, 1.1], s.main); return g;
}

/** A wall or a pit in the valley. Walls sink like a gate when their own people pass. */
export class Piece {
  root = new THREE.Group(); top = 3; tint = 0; ring = null; plain = true; private hull: THREE.Object3D | null = null; private fall = -1; private gate = 0; open = false; private built = 1; readonly crowdSide = WILD;
  readonly owner: Side; readonly kind: 'wall' | 'trap'; get side() { return WILD; } private shown = '';
  constructor(owner: Side, kind: 'wall' | 'trap', x: number, y: number, z: number, rot: number) { this.owner = owner; this.kind = kind; this.root.position.set(x, y - 0.08, z); this.root.rotation.y = rot; this.top = kind === 'wall' ? 3 : 0.5; crowd.people.add(this); }
  set(level: number, built: number, busy: boolean) {
    const key = `${this.kind}${WORN[this.owner].name}${level}`; if (key !== this.shown) { this.shown = key; this.root.clear(); this.hull = wildPart(wildGeo(key, () => (this.kind === 'wall' ? wallGeo(this.owner, level) : trapGeo(this.owner))), this.root); } this.built = busy ? 0.9 : built;
  }
  collapse() { this.fall = 0; }
  update(dt: number) {
    if (this.fall >= 0) { this.fall += dt; this.root.position.y -= dt * 2.6; this.root.rotation.z = this.fall * 0.5; return this.fall < 1.3; }
    this.gate += ((this.open ? 1 : 0) - this.gate) * Math.min(1, dt * 7); if (this.hull) { this.hull.scale.y = 0.12 + 0.88 * this.built; this.hull.position.y = -this.gate * 2.75; } return true;
  }
  dispose() { crowd.people.delete(this); }
}

/** What every level adds to a castle: roofs and hoardings, then an outer ring, then the golden spire. */
export function buildForts(): { group: THREE.Group; tiers: THREE.Group[][] } {
  const group = new THREE.Group(), mat = solidMat(), glow = glowMat(), T = 9.7;
  const tiers = [0, 1].map((side) => {
    const q = CASTLES[side], root = new THREE.Group(), team = ROOF[side]; root.position.set(q.x, 0, q.z); root.rotation.y = q.rot; root.scale.setScalar(CASTLE_SCALE); group.add(root); const corners: [number, number, number][] = [[-T, -T, 8.6], [T, -T, 8.6], [-T, T, 7.4], [T, T, 7.4]];
    return [0, 1, 2].map((lv) => {
      const g = new Geo(70 + lv), l = new Geo(1);
      if (lv === 0) {
        for (const [x, z, h] of corners) { for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(0.24, 1.9, 0.24, C.timber, x + a * 2, h + 2.4, z + b * 2); g.cone(4.1, 3.3, 4, team, x, h + 4.9, z, [0, 0.785, 0], 0.08); g.box(5.6, 0.24, 5.6, C.timberDark, x, h + 3.3, z); g.ball(0.32, C.gold, x, h + 6.6, z, 1); }
        for (const s of [-1, 1]) { g.box(1.9, 0.9, 14.6, C.timber, s * (T + 0.4), 5.9, 0); for (let i = -3; i <= 3; i++) g.box(0.2, 1.4, 0.2, C.timberDark, s * (T + 1.3), 4.9, i * 2.1, [0, 0, s * 0.6]); }
      } else if (lv === 1) {
        // Round towers beside the gate and between the corners.
        for (const [x, z] of [[-6, T + 2.6], [6, T + 2.6], [-T - 2.4, 0], [T + 2.4, 0], [0, -T - 2.2]]) { g.cyl(2.1, 2.5, 7.8, 9, C.stone, x, 3.9, z); g.cyl(2.7, 2.6, 1.1, 9, C.stoneDark, x, 0.5, z); g.cyl(2.65, 2.2, 0.9, 9, C.stoneLight, x, 8, z); for (let i = 0; i < 8; i++) { const a = i * 0.785; g.box(0.62, 0.75, 0.5, C.stoneLight, x + Math.sin(a) * 2.35, 8.8, z + Math.cos(a) * 2.35, [0, a, 0]); } for (let i = 0; i < 3; i++) { const a = i * 2.1; g.box(0.26, 1.1, 0.16, '#23202e', x + Math.sin(a) * 2.22, 5.2, z + Math.cos(a) * 2.22, [0, a, 0]); } g.cyl(0.12, 0.12, 2, 6, C.timber, x, 9.3, z); g.cone(0.55, 0.5, 6, '#2a2733', x, 10.2, z, [Math.PI, 0, 0]); l.cone(0.42, 1.1, 5, '#ffa23a', x, 10.9, z); }
        for (let i = 0; i < 12; i++) { const k = i % 4, o = (Math.floor(i / 4) - 1) * 4.4; if (k === 0 && Math.abs(o) < 1) continue; const [x, z] = [[o, T + 1], [T + 1, o], [o, -T - 1], [-T - 1, o]][k]; g.box(1.1, 3.4, 1.1, C.stoneDark, x, 1.6, z, [k % 2 ? 0 : (k ? 0.18 : -0.18), 0, k % 2 ? (k === 1 ? 0.18 : -0.18) : 0]); }
      } else {
        // The spire over the keep, seen from everywhere.
        g.box(5.2, 7.5, 5.2, C.stone, 1.3, 11.4, -5.2); g.box(5.9, 0.5, 5.9, C.stoneLight, 1.3, 15.1, -5.2); g.box(5.6, 0.4, 5.6, C.stoneDark, 1.3, 11, -5.2); for (let k = 0; k < 4; k++) g.at(1.3, 0, -5.2, k * 1.5708, () => { for (const o of [-1, 0, 1]) g.box(0.8, 0.95, 0.45, C.stoneLight, o * 2.2, 15.8, 2.75); l.box(0.8, 1.7, 0.1, C.glow, 0, 12.9, 2.62, undefined, 0); g.box(1.15, 0.22, 0.25, C.gold, 0, 11.9, 2.65); g.quad([-0.8, 14.7, 2.72], [-0.8, 14.7, 2.72], [0.8, 14.7, 2.72], [0.8, 14.7, 2.72], team); });
        g.cone(3.6, 6.2, 8, team, 1.3, 19.1, -5.2, [0, 0.39, 0], 0.08); g.cyl(3.7, 3.7, 0.28, 8, C.gold, 1.3, 16.15, -5.2, [0, 0.39, 0]); g.ball(0.6, '#ffd766', 1.3, 22.5, -5.2, 1); g.cone(0.22, 1.8, 6, '#ffe48c', 1.3, 23.7, -5.2); for (let i = 0; i < 8; i++) { const a = i * 0.785; g.cone(0.2, 0.75, 4, '#ffdf7a', 1.3 + Math.sin(a) * 0.72, 22.95, -5.2 + Math.cos(a) * 0.72); }
      }
      const t = new THREE.Group(), m = new THREE.Mesh(g.build(), mat); m.castShadow = m.receiveShadow = true; t.add(m, new THREE.Mesh(l.build(), glow)); t.visible = false; root.add(t); return t;
    });
  });
  return { group, tiers };
}
