import * as THREE from 'three';
import { DENS, PACKS, SHRINES, WONDERS, biomeAt } from '../../../shared/map.ts';
import type { P } from '../../../shared/types.ts';
import type { Glow } from './buildings.ts';
import { crowd } from './crowd.ts';
import { WILD, wildGeo, wildPart } from './beasts.ts';
import { C, Geo, glowMat, rng, solidMat } from './geo.ts';
import { LAND } from './theme.ts';
import { height, standY } from './terrain.ts';

function oak(g: Geo, l: Geo) {
  const r = rng(3); g.cyl(1.7, 2.9, 7, 9, '#6f5240', 0, 3.3, 0, [0, 0, 0], 0.1); for (let i = 0; i < 9; i++) { const a = i * 0.7; g.cyl(0.35, 0.85, 3.4, 6, '#614636', Math.cos(a) * 3, 0.5, Math.sin(a) * 3, [Math.sin(a) * 1.05, 0, -Math.cos(a) * -1.05]); }
  for (let i = 0; i < 6; i++) { const a = i * 1.05 + 0.3; g.cyl(0.3, 0.75, 5, 6, '#6f5240', Math.cos(a) * 2.3, 8, Math.sin(a) * 2.3, [Math.sin(a) * 0.8, 0, -Math.cos(a) * 0.8]); g.lump(2.7 + r() * 0.5, ['#6fa04c', '#5f9146', '#83b058'][i % 3], Math.cos(a) * 4.1, 10.2 + r(), Math.sin(a) * 4.1, 0.09, 2, 0.78, 0.09, true); } g.lump(3.6, '#7bab52', 0, 12.6, 0, 0.09, 2, 0.8, 0.09, true);
  // A door, windows and lanterns: somebody lives here.
  g.at(0, 0, 0, 0, () => { g.box(1.7, 2.6, 0.5, '#4b352e', 0, 1.3, 2.55, [-0.12, 0, 0]); g.box(1.3, 2.2, 0.6, '#a0522d', 0, 1.15, 2.6, [-0.12, 0, 0]); g.ball(0.1, C.gold, 0.4, 1.2, 3); }); for (const [a, y] of [[0.8, 4.4], [-0.9, 5], [2.6, 4]]) l.at(0, 0, 0, a, () => l.cyl(0.42, 0.42, 0.2, 8, '#ffd27a', 0, y, 2.3, [Math.PI / 2, 0, 0], 0));
  for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.2, d = 4 + (i % 3) * 0.7, y = 6.6 + (i % 2) * 0.8; g.box(0.05, 1.7, 0.05, '#3f3a30', Math.cos(a) * d, y + 0.95, Math.sin(a) * d); l.ball(0.3, i % 2 ? '#ffd27a' : '#9dffb8', Math.cos(a) * d, y, Math.sin(a) * d, 1); }
}
function pyramid(g: Geo, l: Geo) {
  for (let i = 0; i < 7; i++) { const w = 9 - i * 1.22; g.box(w, 1.25, w, i % 2 ? '#dcb274' : '#e8c288', 0, 0.55 + i * 1.22, 0, undefined, 0.03); for (let k = 0; k < 4; k++) g.at(0, 0, 0, k * 1.5708, () => { for (let n = 0; n < 4 - i / 2; n++) g.box(0.9, 0.4, 0.1, n % 2 ? '#c99a5c' : '#f0d09c', (n - 1.5) * w * 0.22, 0.6 + i * 1.22, w / 2); }); }
  g.cone(0.95, 1.4, 4, '#ffd23f', 0, 9.3, 0, [0, 0.785, 0], 0.02); for (let i = 0; i < 8; i++) g.box(1.9, 0.34, 0.5, '#f3d9a8', 0, 0.25 + i * 0.42, 5.3 - i * 0.42); g.box(2.2, 2.6, 0.5, '#8a5f38', 0, 4.6, 2.6); l.box(1.4, 2, 0.6, '#ffb03a', 0, 4.4, 2.65, undefined, 0);
  for (const k of [-1, 1]) { g.at(k * 3.4, 0, 6, 0, () => { g.box(1, 0.6, 2.6, '#d9ab6c', 0, 0.3, 0); g.lump(0.6, '#e2b878', 0, 0.95, -0.4, 0.05, 1); g.lump(0.42, '#e2b878', 0, 1.7, 0.6, 0.04, 1); g.box(1, 0.9, 0.3, '#3a78c8', 0, 1.7, 0.4); g.box(0.24, 0.24, 1.4, '#d9ab6c', 0.3, 0.6, 1.3); g.box(0.24, 0.24, 1.4, '#d9ab6c', -0.3, 0.6, 1.3); }); }
}
function hut(g: Geo, l: Geo) {
  // A witch's house on two chicken legs.
  for (const k of [-1, 1]) { g.cyl(0.34, 0.45, 2.4, 6, '#d8962e', k * 1.2, 1.5, 0, [0.12 * k, 0, 0]); for (const a of [-0.6, 0, 0.6]) g.cone(0.22, 1.3, 5, '#e8a83a', k * 1.2 + Math.sin(a) * 0.65, 0.2, 0.55 + Math.cos(a) * 0.4, [Math.PI / 2, 0, -a]); }
  g.box(5, 0.4, 4.4, C.timberDark, 0, 2.85, 0); g.box(4.2, 3, 3.6, '#7a5a48', 0, 4.4, 0); for (let i = 0; i < 9; i++) g.box(0.1, 3, 0.1, '#5a4034', -2 + i * 0.5, 4.4, 1.82); g.cone(4.2, 4.2, 5, '#5b4a86', 0.2, 7.9, 0, [0, 0.4, 0.12], 0.1); g.cone(1.6, 2.6, 5, '#6a58a0', 0.75, 10.2, 0, [0, 0.2, 0.45], 0.1); g.lump(0.9, '#8fbf4a', -1.5, 7, 1.5, 0.2, 1, 0.5);
  g.box(1.1, 2, 0.2, '#3f2c26', -0.8, 3.95, 1.86); l.cyl(0.55, 0.55, 0.2, 7, '#b8ff5a', 1, 4.6, 1.82, [Math.PI / 2, 0, 0], 0); g.box(0.1, 1.1, 0.3, '#3f2c26', 1, 4.6, 1.85); g.box(1.1, 0.1, 0.3, '#3f2c26', 1, 4.6, 1.85); g.cyl(0.4, 0.5, 2.6, 6, C.stoneDark, -1.5, 8.6, -0.6); for (let i = 0; i < 5; i++) g.box(0.9, 0.14, 0.3, C.timber, -0.8, 0.3 + i * 0.5, 4 - i * 0.42);
  g.cyl(1, 0.7, 0.95, 9, '#2a2733', 3.9, 0.75, 2.6); l.cyl(0.86, 0.86, 0.1, 9, '#9dff5a', 3.9, 1.2, 2.6, [0, 0, 0], 0); for (let i = 0; i < 4; i++) l.ball(0.17, '#c4ff8a', 3.9 + Math.cos(i * 2) * 0.5, 1.45 + i * 0.2, 2.6 + Math.sin(i * 2) * 0.4, 1);
}
function ice(g: Geo, l: Geo) {
  const r = rng(6); g.cyl(4.2, 4.6, 0.7, 10, '#dcecfa', 0, 0.2, 0); for (let i = 0; i < 13; i++) { const a = i * 0.483, d = 3.5, h = 3.6 + (i % 3) * 1.7 + r(); g.cone(0.95, h, 5, ['#9adcff', '#c6efff', '#7cc6f2'][i % 3], Math.cos(a) * d, h / 2, Math.sin(a) * d, [Math.sin(a) * 0.1, i, -Math.cos(a) * 0.1], 0.05); } g.cyl(1.7, 2.3, 6, 6, '#bfe8ff', 0, 3, 0, [0, 0, 0], 0.05); g.cone(2.2, 5.4, 6, '#8fd4fb', 0, 8.6, 0, [0, 0, 0], 0.05); for (let i = 0; i < 4; i++) { const a = i * 1.57 + 0.4; g.cyl(0.6, 0.8, 5, 6, '#d6f3ff', Math.cos(a) * 2.4, 3, Math.sin(a) * 2.4); g.cone(0.95, 2.6, 6, '#8fd4fb', Math.cos(a) * 2.4, 6.7, Math.sin(a) * 2.4); }
  l.box(1.3, 2.3, 0.3, '#7ae4ff', 0, 1.6, 2.15, [-0.06, 0, 0], 0); for (let k = 0; k < 6; k++) l.at(0, 0, 0, k * 1.047, () => l.box(0.35, 1, 0.1, '#a8f0ff', 0, 4.4, 1.86, undefined, 0)); l.ball(0.5, '#e8fbff', 0, 11.7, 0, 1);
}
const DRAW = { oak, pyramid, hut, ice };

/** Great landmarks, stone circles of the two shrines and the caves of beasts. */
export class Wonders {
  group = new THREE.Group(); private stones: { mats: THREE.MeshBasicMaterial; light: THREE.Mesh; k: number }[] = []; private chests = new Map<string, { root: THREE.Group; lid: THREE.Object3D; plain: true; side: typeof WILD; tint: number; ring: null; t: number; open: boolean }>(); private t = 0;
  constructor(glows: Glow[]) {
    const mat = solidMat(), glow = glowMat(); mat.side = THREE.DoubleSide;
    for (const q of WONDERS) { const g = new Geo(17), l = new Geo(1), y = height(q.x, q.z), rot = q.x < 0 ? 0.25 : -0.25, k = { oak: 0.74, pyramid: 0.95, hut: 1, ice: 0.95 }[q.kind]; g.at(q.x, y - 0.25, q.z, rot, () => l.at(q.x, y - 0.25, q.z, rot, () => DRAW[q.kind](g, l), k), k); const m = new THREE.Mesh(g.build(), mat); m.castShadow = m.receiveShadow = true; this.group.add(m, new THREE.Mesh(l.build(), glow)); glows.push({ x: q.x, y: 0, z: q.z + 5, r: 6, color: { oak: '#ffd27a', pyramid: '#ffb03a', hut: '#9dff5a', ice: '#7ae4ff' }[q.kind], k: 0.4 }); }
    for (const p of SHRINES) {
      const g = new Geo(23), l = new Geo(2); for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.39, x = p.x + Math.cos(a) * 7.6, z = p.z + Math.sin(a) * 7.6, y = height(x, z), h = 1.9 + (i % 2) * 0.6; g.at(x, y, z, -a, () => { g.box(0.85, h, 1.1, i % 2 ? '#b0aca6' : '#c2bcb0', 0, h / 2 - 0.1, 0, [0, 0, 0.05]); g.box(1.05, 0.3, 1.3, '#cfc9bc', 0, h, 0); }); l.at(x, y, z, -a, () => { l.box(0.06, 0.75, 0.3, '#ffffff', -0.45, h * 0.55, 0, undefined, 0); l.box(0.06, 0.2, 0.75, '#ffffff', -0.45, h * 0.55, 0, undefined, 0); }); }
      const m = new THREE.Mesh(g.build(), mat), mats = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), light = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 7.2, 5, 40, 1, true).translate(0, 2.5, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uK: { value: 0 } }, vertexShader: 'varying float h; void main() { h = position.y / 5.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying float h; uniform float uK; void main() { gl_FragColor = vec4(vec3(1.0, 0.82, 0.42) * pow(clamp(1.0 - h, 0.0, 1.0), 2.2) * uK, 1.0); }' })); light.position.set(p.x, height(p.x, p.z), p.z); m.castShadow = true; this.group.add(m, new THREE.Mesh(l.build(), mats), light); this.stones.push({ mats, light, k: 0 });
    }
    // Bones and rocks around a den.
    for (const [list, big] of [[PACKS, false], [DENS, true]] as const) for (const p of list) { const g = new Geo(29), r = rng(Math.round(p.x + p.z * 3 + 500)), rock = `#${new THREE.Color(LAND[biomeAt(p)].rock).multiply(new THREE.Color('#a89d98')).getHexString()}`, R = big ? 6.5 : 4.8; for (let i = 0; i < 9; i++) { const a = 0.9 + i * 0.52, x = p.x + Math.cos(a - 3.4) * R, z = p.z + Math.sin(a - 3.4) * R; g.lump(1 + r() * (big ? 1.3 : 0.6), rock, x, height(x, z) + 0.3, z, 0.22, 1, 0.9, 0.1, true); } for (let i = 0; i < (big ? 9 : 5); i++) { const x = p.x + (r() - 0.5) * R * 1.3, z = p.z + (r() - 0.5) * R * 1.3, y = height(x, z); g.box(0.12, 0.12, 1, '#f0e8d4', x, y + 0.12, z, [0, r() * 6, 0]); for (const e of [-1, 1]) g.ball(0.1, '#f0e8d4', x + e * 0.02, y + 0.12, z); if (i % 3 === 0) g.lump(0.3, '#f0e8d4', x + 0.5, y + 0.2, z, 0.05, 1, 0.9); } const m = new THREE.Mesh(g.build(), mat); m.castShadow = m.receiveShadow = true; this.group.add(m); }
  }
  /** Shrines shine when they are ready, and brighter while someone prays. */
  shine(s: { rest: number; k: number }[]) { s.forEach((q, i) => { this.stones[i].k = q.rest > 0 ? 0 : 0.35 + q.k * 0.9; }); }
  setChests(list: P[]) {
    const seen = new Set<string>();
    for (const p of list) { const key = `${p.x},${p.z}`; seen.add(key); if (this.chests.has(key)) continue; const root = new THREE.Group(); root.position.set(p.x, standY(p.x, p.z), p.z); root.rotation.y = p.x; wildPart(wildGeo('box', () => chestGeo(false)), root); const lid = wildPart(wildGeo('lid', () => chestGeo(true)), root, 0, 0.95, -0.55); const c = { root, lid, plain: true as const, side: WILD, tint: 0, ring: null, t: 0, open: false }; crowd.people.add(c); this.chests.set(key, c); }
    return seen;
  }
  /** Removes chests that are gone. `opened` lifts the lid first. */
  drop(key: string, opened: boolean) { const c = this.chests.get(key); if (!c) return; if (opened) { c.open = true; c.t = 0; } else { crowd.people.delete(c); this.chests.delete(key); } }
  chestKeys() { return [...this.chests].filter(([, c]) => !c.open).map(([k]) => k); }
  clear() { for (const c of this.chests.values()) crowd.people.delete(c); this.chests.clear(); this.shine(SHRINES.map(() => ({ rest: 0, k: 0 }))); }
  update(dt: number) {
    this.t += dt; for (const q of this.stones) { const u = (q.light.material as THREE.ShaderMaterial).uniforms.uK, v = q.k * (0.85 + 0.15 * Math.sin(this.t * 2)); u.value += (v - u.value) * Math.min(1, dt * 3); q.light.visible = u.value > 0.01; q.mats.color.setRGB(0.4 + u.value * 1.1, 0.4 + u.value * 0.9, 0.42 + u.value * 0.35); }
    for (const [k, c] of this.chests) { c.t += dt; if (c.open) { c.lid.rotation.x = -Math.min(1, c.t * 5) * 1.9; if (c.t > 1.6) c.root.scale.setScalar(Math.max(0.01, 1 - (c.t - 1.6) * 3)); if (c.t > 1.95) { crowd.people.delete(c); this.chests.delete(k); } } else { c.lid.rotation.x = -0.08 - Math.max(0, Math.sin(this.t * 2.4 + c.root.position.x)) * 0.12; const s = 1.15 * Math.min(1, c.t * 3); c.root.scale.setScalar(Math.max(0.01, s)); } }
  }
}
export function chestGeo(lid: boolean) {
  const g = new Geo(lid ? 34 : 33);
  if (!lid) { g.box(1.7, 0.95, 1.1, '#9a5f34', 0, 0.48, 0); for (const x of [-0.72, 0, 0.72]) g.box(0.16, 0.99, 1.16, C.gold, x, 0.49, 0); g.box(1.76, 0.12, 1.16, C.gold, 0, 0.08, 0); g.box(1.5, 0.1, 0.9, '#ffd84a', 0, 0.93, 0); for (let i = 0; i < 9; i++) g.ball(0.13, i % 3 ? '#ffe27a' : '#ff6a7a', -0.6 + (i % 5) * 0.3, 1, -0.25 + (i % 3) * 0.25, 1); }
  else { g.cyl(0.56, 0.56, 1.72, 8, '#b0713e', 0, 0, 0.55, [0, 0, Math.PI / 2]); for (const x of [-0.72, 0, 0.72]) g.cyl(0.6, 0.6, 0.16, 8, C.gold, x, 0, 0.55, [0, 0, Math.PI / 2]); g.box(0.32, 0.38, 0.14, '#ffe27a', 0, 0.02, 1.14); }
  return g;
}
