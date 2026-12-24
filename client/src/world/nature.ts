import * as THREE from 'three';
import { CASTLES, FORESTS, H, HAMLETS, HOMES, HOUSES, LAMPS, RUINS, FIELDS, VILLAGE_R, W, bank, dist, onBridge, roadDist } from '../../../shared/map.ts';
import type { Glow } from './buildings.ts';
import { C, Geo, duskify, glowMat, rng, solidMat } from './geo.ts';
import { paintGround } from './ground.ts';
import { GROVE, MEADOWS } from './theme.ts';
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
function oak(seed: number, tone: string, bark = C.timber) {
  const g = new Geo(seed), r = rng(seed), L = (s: number, x: number, y: number, z: number) => g.lump(s, tone, x, y, z, 0.07, 2, 0.88, 0.09, true);
  g.cyl(0.26, 0.46, 2.7, 7, bark, 0, 1.2, 0); g.cyl(0.13, 0.2, 1.7, 5, bark, 0.5, 2.6, 0.1, [0, 0, -0.7]); g.cyl(0.12, 0.18, 1.5, 5, bark, -0.45, 2.6, 0, [0, 0, 0.7]);
  L(1.75, 0, 4.25, 0); L(1.25, 1.35, 3.6, 0.5 + r() * 0.3); L(1.2, -1.3, 3.65, 0.35); L(1.1, 0.2, 3.5, 1.15); L(1.15, 0.5, 5.1, -0.3); L(1.05, -0.65, 5, 0.1); L(1.1, 0.1, 3.7, -1.15);
  return g.build();
}

/** Slim, light and golden. */
function birch(seed: number, tone: string) {
  const g = new Geo(seed), r = rng(seed); g.cyl(0.13, 0.24, 5, 6, '#efe9df', 0, 2.4, 0); for (let i = 0; i < 6; i++) g.box(0.2, 0.09, 0.42, '#3a3436', 0.05, 0.7 + i * 0.62, (r() - 0.5) * 0.2, [0, r() * 6, 0]);
  for (const [s, x, y, z] of [[1.15, 0, 4.1, 0], [1.05, 0.55, 5.1, 0.2], [0.95, -0.5, 5.4, -0.1], [0.85, 0.1, 6.3, 0], [0.7, -0.6, 4.2, 0.6]]) g.lump(s, tone, x, y, z, 0.08, 2, 1.12, 0.1, true);
  return g.build();
}

/** Trees of the ten forests. They fall one by one and slowly grow back. */
export class Woods {
  private trees: { x: number; z: number; forest: number; m: THREE.InstancedMesh; i: number; full: THREE.Matrix4; down: boolean; t: number; dir: number }[] = [];
  private known: number[] = FORESTS.map(() => 0); private moving = new Set<number>();
  add(x: number, z: number, m: THREE.InstancedMesh, i: number) { const forest = FORESTS.findIndex((f) => dist(f, { x, z }) < f.r + 0.1); if (forest >= 0) this.trees.push({ x, z, forest, m, i, full: new THREE.Matrix4().fromArray(m.instanceMatrix.array, i * 16), down: false, t: 1, dir: x * 7 }); }
  reset() { this.trees.forEach((q, i) => { if (q.down) { q.down = false; q.t = 0; this.moving.add(i); } }); this.known.fill(0); }
  /** Matches the number of stumps; the trees nearest to the woodcutters go first. */
  set(forest: number, felled: number, near: { x: number; z: number }[]) {
    while (this.known[forest] < felled) { this.known[forest]++; let b = -1, bd = Infinity; this.trees.forEach((q, i) => { if (q.forest !== forest || q.down) return; const d = near.length ? Math.min(...near.map((p) => dist(p, q))) : i; if (d < bd) { bd = d; b = i; } }); if (b >= 0) { this.trees[b].down = true; this.trees[b].t = 0; this.moving.add(b); } }
    while (this.known[forest] > felled) { this.known[forest]--; const i = this.trees.findIndex((q) => q.forest === forest && q.down); if (i >= 0) { this.trees[i].down = false; this.trees[i].t = 0; this.moving.add(i); } }
  }
  update(dt: number) {
    const m = new THREE.Matrix4(), a = new THREE.Matrix4(), axis = new THREE.Vector3();
    for (const i of this.moving) {
      const q = this.trees[i]; q.t = Math.min(1, q.t + dt / (q.down ? 1.5 : 3)); const p = new THREE.Vector3().setFromMatrixPosition(q.full);
      if (q.down) { const k = Math.min(1, q.t / 0.7), s = q.t > 0.8 ? Math.max(0.0001, (1 - q.t) / 0.2) : 1; m.makeTranslation(p.x, p.y, p.z).multiply(a.makeRotationAxis(axis.set(Math.cos(q.dir), 0, Math.sin(q.dir)), k * k * 1.5)).multiply(a.makeScale(s, s, s)); } else { const s = Math.max(0.0001, q.t); m.makeTranslation(p.x, p.y, p.z).multiply(a.makeScale(s, s, s)); }
      m.multiply(a.makeTranslation(-p.x, -p.y, -p.z)).multiply(q.full); q.m.setMatrixAt(q.i, m); q.m.instanceMatrix.needsUpdate = true; if (q.t >= 1) this.moving.delete(i);
    }
  }
}

export function buildNature(glows: Glow[]): { group: THREE.Group; woods: Woods } {
  const woods = new Woods(), stumps: { x: number; z: number; s: number }[] = [];
  const group = new THREE.Group(), r = rng(77), dummy = new THREE.Object3D();
  const free = (x: number, z: number, pad = 0) => {
    const p = { x, z };
    return bank(p) > 1.4 + pad && roadDist(p) > 3.4 + pad && !onBridge(p, 2) && CASTLES.every((c) => dist(c, p) > 19 + pad) && HOMES.every((h) => dist(h, p) > 16 + pad) && HOUSES.every((h) => dist(h, p) > 7 + pad) && HAMLETS.every((h, i) => dist(h, p) > VILLAGE_R[i] + 2.5 + pad) && LAMPS.every((l) => dist(l, p) > 1.8) && FIELDS.every((q) => dist(q, p) > q.r + 3.5 + pad) && RUINS.every((q) => dist(q, p) > 10 + pad);
  };
  const spots: { x: number; z: number; kind: number }[] = [], any = (a: number[]) => a[Math.floor(r() * a.length)];
  const far = (x: number, z: number, d: number) => spots.every((s) => (s.x - x) ** 2 + (s.z - z) ** 2 > d * d);
  for (const f of FORESTS) for (let i = 0; i < f.r * f.r * 0.8; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * f.r, x = f.x + Math.cos(a) * d, z = f.z + Math.sin(a) * d; if (Math.abs(x) < 106 && Math.abs(z) < 79 && free(x, z) && far(x, z, 3.3)) spots.push({ x, z, kind: any(GROVE[f.grove].trees) }); }
  // Elsewhere: small clumps with open grass between them.
  for (let i = 0; i < 70; i++) {
    const cx = (r() - 0.5) * (W - 10), cz = (r() - 0.5) * (H - 10); if (!free(cx, cz, 3) || !far(cx, cz, 13) || MEADOWS.some((m) => dist(m, { x: cx, z: cz }) < m.r)) continue;
    const near = FORESTS.slice().sort((a, b) => dist(a, { x: cx, z: cz }) - dist(b, { x: cx, z: cz }))[0], pal = r() < 0.65 ? GROVE[near.grove].trees : [0, 3, 4];
    for (let k = 0; k < 1 + Math.floor(r() * 4); k++) { const x = cx + (r() - 0.5) * 8, z = cz + (r() - 0.5) * 8; if (free(x, z, 1) && far(x, z, 3.2)) spots.push({ x, z, kind: any(pal) }); }
  }
  for (let i = 0; i < 560; i++) { const x = (r() - 0.5) * (W + 80), z = -H / 2 - 40 + r() * (H + 66); if ((Math.abs(x) > W / 2 - 2 || Math.abs(z) > H / 2 - 2) && bank({ x, z }) > 2 && far(x, z, 5) && Math.sin(x * 0.12) + Math.cos(z * 0.15 + x * 0.05) > -0.4) spots.push({ x, z, kind: any(z > 40 ? [6, 7, 3, 4] : x > 40 ? [8, 4, 5, 0] : [0, 1, 2, 3]) }); }

  paintGround(spots.map((p) => ({ x: p.x, z: p.z, s: 1 })));
  const leafMat = duskify(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { sway: 0.014 });
  const place = (geo: THREE.BufferGeometry, mat: THREE.Material, list: { x: number; z: number; s: number; y?: number }[], shadow = true, trees = false) => {
    // Split by area for culling.
    const cells = new Map<string, typeof list>();
    for (const p of list) { const k = `${Math.floor((p.x + 200) / 70)},${Math.floor((p.z + 200) / 70)}`; if (!cells.has(k)) cells.set(k, []); cells.get(k)!.push(p); }
    for (const c of cells.values()) {
      const m = new THREE.InstancedMesh(geo, mat, c.length), tint = new THREE.Color();
      c.forEach((p, i) => { dummy.position.set(p.x, (p.y ?? height(p.x, p.z)) - 0.12, p.z); dummy.rotation.set(0, r() * 6.283, 0); dummy.scale.set(p.s, p.s * (0.92 + r() * 0.2), p.s); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); m.setColorAt(i, tint.setScalar(0.86 + r() * 0.28)); });
      m.castShadow = shadow; m.receiveShadow = true; m.computeBoundingSphere(); group.add(m); if (trees) c.forEach((p, i) => woods.add(p.x, p.z, m, i));
    }
  };
  const kinds = [pine(1, 6.4), pine(2, 7.4), pine(3, 5.6), oak(4, '#75994f'), oak(5, '#5f9152'), oak(6, '#8da557'), oak(12, '#cf9048'), oak(13, '#bd6f42'), birch(14, '#e0bf4a'), birch(15, '#c8c455'), oak(16, '#eaa3c0', '#6b4a46'), oak(17, '#f3c3d4', '#6b4a46')], lists: { x: number; z: number; s: number }[][] = kinds.map(() => []);
  for (const p of spots) lists[p.kind].push({ x: p.x, z: p.z, s: 0.95 + r() * 0.42 });
  kinds.forEach((g, i) => { if (lists[i].length) place(g, leafMat, lists[i], true, true); });
  for (const p of spots) if (FORESTS.some((f) => dist(f, p) < f.r)) stumps.push({ x: p.x, z: p.z, s: 1 });

  const scatter = (n: number, ok: (x: number, z: number) => boolean, s: () => number) => { const o: { x: number; z: number; s: number }[] = []; for (let i = 0; i < n * 6 && o.length < n; i++) { const x = (r() - 0.5) * (W + 8), z = (r() - 0.5) * (H + 6); if (ok(x, z)) o.push({ x, z, s: s() }); } return o; };
  const mat = solidMat();
  place(new Geo(81).cyl(0.4, 0.52, 0.55, 7, C.timberDark, 0, 0.25, 0).cyl(0.36, 0.36, 0.05, 7, '#d8b283', 0, 0.54, 0).build(), mat, stumps, false);
  for (let k = 0; k < 4; k++) { const g = new Geo(30 + k); g.lump(0.85, k % 2 ? '#a3988f' : '#b0a89c', 0, 0.25, 0, 0.2, 1, 0.72, 0.08, true); if (k > 1) g.lump(0.45, C.stone, 0.9, 0.1, 0.3, 0.25, 0, 0.8); place(g.build(), mat, scatter(34, (x, z) => bank({ x, z }) > -0.4 && roadDist({ x, z }) > 2 && free(x, z, -1.2), () => 0.5 + r() * r() * 1.6)); }
  const bush = new Geo(50).lump(0.85, '#6f9a4e', 0, 0.45, 0, 0.1, 2, 0.8, 0.08, true).lump(0.6, '#80a857', 0.8, 0.3, 0.2, 0.1, 2, 0.8, 0.08, true).build(); place(bush, leafMat, scatter(120, (x, z) => free(x, z, -0.6), () => 0.6 + r() * 0.7));
  const tuft = new Geo(51); for (let i = 0; i < 5; i++) { const a = i * 1.26, x = Math.cos(a) * 0.16, z = Math.sin(a) * 0.16; tuft.tri([x - 0.07, 0, z], [x + 0.07, 0, z], [x * 2.6, 0.62 + (i % 2) * 0.2, z * 2.6], i % 2 ? '#a3b85c' : '#86a552'); }
  place(tuft.build(), leafMat, scatter(2300, (x, z) => bank({ x, z }) > 1.1 && roadDist({ x, z }) > 2.6 && HAMLETS.every((h, i) => dist(h, { x, z }) > VILLAGE_R[i] - 6) && CASTLES.every((c) => dist(c, { x, z }) > 14) && FIELDS.every((q) => dist(q, { x, z }) > q.r + 1), () => 0.7 + r() * 0.8), false);
  const reed = new Geo(52); for (let i = 0; i < 6; i++) { const x = (r() - 0.5) * 0.9, z = (r() - 0.5) * 0.7, h = 1.2 + r() * 0.8; reed.box(0.05, h, 0.05, '#6f8560', x, h / 2, z, [(r() - 0.5) * 0.25, 0, (r() - 0.5) * 0.25]); if (i % 2) reed.cyl(0.08, 0.08, 0.4, 5, C.timber, x, h, z); }
  place(reed.build(), leafMat, scatter(80, (x, z) => { const d = bank({ x, z }); return d > -0.6 && d < 0.7 && !onBridge({ x, z }, 2.5); }, () => 0.8 + r() * 0.5));

  // Flowers in the meadows and ripe wheat in the fields.
  const petal = (col: string, seed: number) => { const g = new Geo(seed); for (let i = 0; i < 4; i++) { const x = (r() - 0.5) * 0.9, z = (r() - 0.5) * 0.9, h = 0.35 + r() * 0.3; g.box(0.03, h, 0.03, '#7f9d4c', x, h / 2, z); g.cone(0.13, 0.14, 5, col, x, h + 0.03, z, [Math.PI, r(), 0], 0.15); g.ball(0.045, '#ffe9a8', x, h + 0.1, z); } return g.build(); };
  const beds = new Map<string, { x: number; z: number; s: number }[]>(); for (const m of MEADOWS) for (let i = 0; i < m.r * m.r * 0.75; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * m.r, x = m.x + Math.cos(a) * d, z = m.z + Math.sin(a) * d; if (Math.abs(x) > 105 || Math.abs(z) > 78 || roadDist({ x, z }) < 2.7 || bank({ x, z }) < 1.2 || HOUSES.some((h) => dist(h, { x, z }) < 5) || HAMLETS.some((h, i) => dist(h, { x, z }) < VILLAGE_R[i] + 1)) continue; const c = m.flowers[Math.sin(x * 0.7 + z * 0.4) > 0.1 ? 0 : 1]; if (!beds.has(c)) beds.set(c, []); beds.get(c)!.push({ x, z, s: 0.95 + r() * 0.6 }); }
  let n = 70; for (const [c, list] of beds) place(petal(c, n++), leafMat, list, false);
  const wheat = new Geo(80); for (let i = 0; i < 9; i++) { const x = (r() - 0.5) * 1.05, z = (r() - 0.5) * 0.5, h = 1.0 + r() * 0.35; wheat.box(0.04, h, 0.04, '#c9a04a', x, h / 2, z, [(r() - 0.5) * 0.16, 0, (r() - 0.5) * 0.16]); wheat.box(0.11, 0.34, 0.11, i % 2 ? '#f0cf72' : '#e2b954', x, h + 0.1, z); }
  const rows: { x: number; z: number; s: number }[] = []; for (const q of FIELDS) for (let i = -9; i <= 9; i++) for (let j = -5; j <= 5; j++) { const x = q.x + i * 0.95 + (r() - 0.5) * 0.3, z = q.z + j * 1.7 + i * 0.1; if (dist(q, { x, z }) < q.r - 0.4 && r() > 0.12) rows.push({ x, z, s: 0.9 + r() * 0.25 }); }
  place(wheat.build(), leafMat, rows, false);

  // Glowing mushrooms, mostly in forests.
  const caps = new Geo(60), stems = new Geo(61); let count = 0;
  for (let i = 0; i < 900 && count < 38; i++) {
    const f = FORESTS[Math.floor(r() * FORESTS.length)], a = r() * 6.283, d = f.r * (0.55 + r() * 0.55), x = f.x + Math.cos(a) * d, z = f.z + Math.sin(a) * d;
    if (!free(x, z, -0.8) || Math.abs(x) > 104 || Math.abs(z) > 77 || f.grove === 'autumn' || !far(x, z, 1.3)) continue;
    count++; const cyan = r() > 0.42, col = cyan ? C.cyan : C.violet, y = height(x, z);
    for (let k = 0; k < 3; k++) { const s = k ? 0.5 + r() * 0.35 : 1.35, ox = k ? (r() - 0.5) * 1.6 : 0, oz = k ? (r() - 0.5) * 1.3 : 0; stems.cyl(0.09 * s, 0.14 * s, 0.75 * s, 5, '#cfd8dc', x + ox, y + 0.35 * s, z + oz); caps.cone(0.52 * s, 0.42 * s, 7, col, x + ox, y + 0.85 * s, z + oz, [0, r(), 0], 0.14); caps.cyl(0.52 * s, 0.36 * s, 0.09, 7, col, x + ox, y + 0.62 * s, z + oz); }
    glows.push({ x, y: 0, z, r: 3.6, color: col, k: 0.5 });
  }
  const cm = new THREE.Mesh(caps.build(), glowMat()); (cm.material as THREE.MeshBasicMaterial).color.setScalar(0.92); group.add(cm, new THREE.Mesh(stems.build(), mat));
  return { group, woods };
}
