import * as THREE from 'three';
import { CASTLES, FORESTS, H, HAMLETS, HOUSES, LAMPS, W, bank, dist, onBridge, roadDist } from '../../../shared/map.ts';
import type { Glow } from './buildings.ts';
import { C, Geo, duskify, glowMat, rng, solidMat } from './geo.ts';
import { paintGround } from './ground.ts';
import { height } from './terrain.ts';

function pine(seed: number, tall: number) {
  const g = new Geo(seed), r = rng(seed), tiers = 5, n = 9;
  g.cyl(0.22, 0.36, 1.7, 6, C.timberDark, 0, 0.7, 0);
  for (let t = 0; t < tiers; t++) {
    const f = t / (tiers - 1), y = 1.15 + f * tall * 0.66, h = tall * (0.36 - f * 0.03), R = 2.15 * (1 - f * 0.72), tip = [0, y + h, 0], off = r() * 6, col = ['#2d554f', '#335e55', '#3a695b', '#427462', '#4d806a'][t];
    const p = Array.from({ length: 2 * n }, (_, k) => { const a = off + (k / (2 * n)) * Math.PI * 2, q = k % 2 ? 0.8 : 1 + r() * 0.12; return [Math.cos(a) * R * q, y + (k % 2 ? 0.16 : -0.16 - r() * 0.12), Math.sin(a) * R * q]; });
    for (let i = 0; i < 2 * n; i++) { const a = p[i], b = p[(i + 1) % (2 * n)], m = [tip, a, b].map(([x, , z]) => [x * 0.55, 0, z * 0.55]), k = 0.86 + r() * 0.24, ya = y + h * 0.42; const ua = [m[1][0], ya, m[1][2]], ub = [m[2][0], ya, m[2][2]]; g.tri(tip, ub, ua, col, k * 1.16); g.quad(ua, ub, b, a, col, k * 0.94); g.tri(a, b, [0, y + 0.45, 0], '#1d3a3c'); }
  }
  return g.build();
}
function oak(seed: number, tone: string) {
  const g = new Geo(seed), r = rng(seed), L = (s: number, x: number, y: number, z: number) => g.lump(s, tone, x, y, z, 0.07, 2, 0.88, 0.09, true);
  g.cyl(0.26, 0.46, 2.7, 7, C.timber, 0, 1.2, 0); g.cyl(0.13, 0.2, 1.7, 5, C.timber, 0.5, 2.6, 0.1, [0, 0, -0.7]); g.cyl(0.12, 0.18, 1.5, 5, C.timber, -0.45, 2.6, 0, [0, 0, 0.7]);
  L(1.75, 0, 4.25, 0); L(1.25, 1.35, 3.6, 0.5 + r() * 0.3); L(1.2, -1.3, 3.65, 0.35); L(1.1, 0.2, 3.5, 1.15); L(1.15, 0.5, 5.1, -0.3); L(1.05, -0.65, 5, 0.1); L(1.1, 0.1, 3.7, -1.15);
  return g.build();
}

export function buildNature(glows: Glow[]): THREE.Group {
  const group = new THREE.Group(), r = rng(77), dummy = new THREE.Object3D();
  const free = (x: number, z: number, pad = 0) => {
    const p = { x, z };
    return bank(p) > 1.2 + pad && roadDist(p) > 2.6 + pad && !onBridge(p, 2) && CASTLES.every((c) => dist(c, p) > 16.5 + pad) && HOUSES.every((h) => dist(h, p) > 5.6 + pad) && HAMLETS.every((h) => dist(h, p) > 5.5 + pad) && LAMPS.every((l) => dist(l, p) > 1.6);
  };
  const spots: { x: number; z: number; forest: boolean; out: boolean }[] = [];
  const far = (x: number, z: number, d: number) => spots.every((s) => (s.x - x) ** 2 + (s.z - z) ** 2 > d * d);
  for (const f of FORESTS) for (let i = 0; i < f.r * f.r * 0.9; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * f.r, x = f.x + Math.cos(a) * d, z = f.z + Math.sin(a) * d; if (Math.abs(x) < 78 && Math.abs(z) < 58 && free(x, z) && far(x, z, 2.9)) spots.push({ x, z, forest: true, out: false }); }
  for (let i = 0; i < 260; i++) { const x = (r() - 0.5) * (W - 4), z = (r() - 0.5) * (H - 4); if (free(x, z, 1.5) && far(x, z, 5.5)) spots.push({ x, z, forest: false, out: false }); }
  for (let i = 0; i < 620; i++) { const x = (r() - 0.5) * (W + 74), z = -H / 2 - 34 + r() * (H + 56); if ((Math.abs(x) > W / 2 - 2 || Math.abs(z) > H / 2 - 2) && bank({ x, z }) > 2 && far(x, z, 4.2)) spots.push({ x, z, forest: false, out: true }); }

  paintGround(spots.map((p) => ({ x: p.x, z: p.z, s: 1 })));
  const leafMat = duskify(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { sway: 0.014 });
  const place = (geo: THREE.BufferGeometry, mat: THREE.Material, list: { x: number; z: number; s: number; y?: number }[], shadow = true) => {
    // Split by area for culling.
    const cells = new Map<string, typeof list>();
    for (const p of list) { const k = `${Math.floor((p.x + 200) / 70)},${Math.floor((p.z + 200) / 70)}`; if (!cells.has(k)) cells.set(k, []); cells.get(k)!.push(p); }
    for (const c of cells.values()) {
      const m = new THREE.InstancedMesh(geo, mat, c.length), tint = new THREE.Color();
      c.forEach((p, i) => { dummy.position.set(p.x, (p.y ?? height(p.x, p.z)) - 0.12, p.z); dummy.rotation.set(0, r() * 6.283, 0); dummy.scale.set(p.s, p.s * (0.92 + r() * 0.2), p.s); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); m.setColorAt(i, tint.setScalar(0.86 + r() * 0.28)); });
      m.castShadow = shadow; m.receiveShadow = true; m.computeBoundingSphere(); group.add(m);
    }
  };
  const kinds = [pine(1, 6.4), pine(2, 7.4), pine(3, 5.6), oak(4, C.leaf), oak(5, '#416f58'), oak(6, '#5a865b')], lists: { x: number; z: number; s: number }[][] = kinds.map(() => []);
  for (const p of spots) { const coarse = Math.sin(p.x * 0.09 + 2) + Math.cos(p.z * 0.11), piney = r() < (coarse > 0 ? 0.8 : 0.35); lists[(piney ? 0 : 3) + Math.floor(r() * 3)].push({ x: p.x, z: p.z, s: (p.out ? 1 : 0.94) + r() * 0.4 }); }
  kinds.forEach((g, i) => place(g, leafMat, lists[i]));

  const scatter = (n: number, ok: (x: number, z: number) => boolean, s: () => number) => { const o: { x: number; z: number; s: number }[] = []; for (let i = 0; i < n * 6 && o.length < n; i++) { const x = (r() - 0.5) * (W + 8), z = (r() - 0.5) * (H + 6); if (ok(x, z)) o.push({ x, z, s: s() }); } return o; };
  const mat = solidMat();
  for (let k = 0; k < 4; k++) { const g = new Geo(30 + k); g.lump(0.85, k % 2 ? '#6f7180' : '#7c808d', 0, 0.25, 0, 0.2, 1, 0.72, 0.08, true); if (k > 1) g.lump(0.45, C.stone, 0.9, 0.1, 0.3, 0.25, 0, 0.8); place(g.build(), mat, scatter(46, (x, z) => bank({ x, z }) > -0.4 && roadDist({ x, z }) > 2 && CASTLES.every((c) => dist(c, { x, z }) > 14) && HOUSES.every((h) => dist(h, { x, z }) > 5), () => 0.5 + r() * r() * 1.6)); }
  const bush = new Geo(50).lump(0.85, '#4b7a57', 0, 0.45, 0, 0.1, 2, 0.8, 0.08, true).lump(0.6, '#558560', 0.8, 0.3, 0.2, 0.1, 2, 0.8, 0.08, true).build(); place(bush, leafMat, scatter(120, (x, z) => free(x, z, -0.6), () => 0.6 + r() * 0.7));
  const tuft = new Geo(51); for (let i = 0; i < 5; i++) { const a = i * 1.26, x = Math.cos(a) * 0.16, z = Math.sin(a) * 0.16; tuft.tri([x - 0.07, 0, z], [x + 0.07, 0, z], [x * 2.6, 0.62 + (i % 2) * 0.2, z * 2.6], i % 2 ? '#6b8f5e' : '#557a55'); }
  place(tuft.build(), leafMat, scatter(1500, (x, z) => bank({ x, z }) > 1.1 && roadDist({ x, z }) > 1.9 && CASTLES.every((c) => dist(c, { x, z }) > 12), () => 0.7 + r() * 0.8), false);
  const reed = new Geo(52); for (let i = 0; i < 6; i++) { const x = (r() - 0.5) * 0.9, z = (r() - 0.5) * 0.7, h = 1.2 + r() * 0.8; reed.box(0.05, h, 0.05, '#6f8560', x, h / 2, z, [(r() - 0.5) * 0.25, 0, (r() - 0.5) * 0.25]); if (i % 2) reed.cyl(0.08, 0.08, 0.4, 5, C.timber, x, h, z); }
  place(reed.build(), leafMat, scatter(80, (x, z) => { const d = bank({ x, z }); return d > -0.6 && d < 0.7 && !onBridge({ x, z }, 2.5); }, () => 0.8 + r() * 0.5));

  // Glowing mushrooms, mostly in forests.
  const caps = new Geo(60), stems = new Geo(61); let count = 0;
  for (let i = 0; i < 900 && count < 38; i++) {
    const f = FORESTS[Math.floor(r() * FORESTS.length)], a = r() * 6.283, d = f.r * (0.55 + r() * 0.55), x = f.x + Math.cos(a) * d, z = f.z + Math.sin(a) * d;
    if (!free(x, z, -0.8) || Math.abs(x) > 77 || Math.abs(z) > 57 || !far(x, z, 1.3)) continue;
    count++; const cyan = r() > 0.42, col = cyan ? C.cyan : C.violet, y = height(x, z);
    for (let k = 0; k < 3; k++) { const s = k ? 0.5 + r() * 0.35 : 1.35, ox = k ? (r() - 0.5) * 1.6 : 0, oz = k ? (r() - 0.5) * 1.3 : 0; stems.cyl(0.09 * s, 0.14 * s, 0.75 * s, 5, '#cfd8dc', x + ox, y + 0.35 * s, z + oz); caps.cone(0.52 * s, 0.42 * s, 7, col, x + ox, y + 0.85 * s, z + oz, [0, r(), 0], 0.14); caps.cyl(0.52 * s, 0.36 * s, 0.09, 7, col, x + ox, y + 0.62 * s, z + oz); }
    glows.push({ x, y: 0, z, r: 3.6, color: col, k: 0.5 });
  }
  const cm = new THREE.Mesh(caps.build(), glowMat()); (cm.material as THREE.MeshBasicMaterial).color.setScalar(0.92); group.add(cm, new THREE.Mesh(stems.build(), mat));
  return group;
}
