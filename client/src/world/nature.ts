import * as THREE from 'three';
import { CASTLES, DENS, PACKS, WONDERS, FORESTS, H, HAMLETS, HOMES, HOUSES, LAMPS, RUINS, FIELDS, VILLAGE_R, W, bank, biomeAt, dist, inSite, onBridge, roadDist } from '../../../shared/map.ts';
import type { Glow } from './buildings.ts';
import { C, Geo, duskify, glowMat, rng, solidMat } from './geo.ts';
import { paintGround } from './ground.ts';
import { GROVE, LAND } from './theme.ts';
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

/** Fir under heavy snow. */
function firn(seed: number, tall: number) {
  const g = new Geo(seed), r = rng(seed); g.cyl(0.24, 0.38, 1.6, 6, C.timberDark, 0, 0.7, 0);
  for (let t = 0; t < 4; t++) { const y = 1.5 + t * tall * 0.2, R = 2.1 * (1 - t * 0.21); g.cone(R, tall * 0.32, 8, ['#3d6a66', '#47766f', '#528279', '#5d8e84'][t], 0, y, 0, [0, r() * 3, 0], 0.08); g.cone(R * 0.8, tall * 0.23, 8, t % 2 ? '#f4f8fd' : '#e4edf7', (r() - 0.5) * 0.12, y + tall * 0.075, (r() - 0.5) * 0.12, [0, r() * 3, 0], 0.03); } return g.build();
}
function palm(seed: number) {
  const g = new Geo(seed), r = rng(seed); let x = 0, y = 0; for (let i = 0; i < 6; i++) { g.cyl(0.24 - i * 0.015, 0.3 - i * 0.015, 1, 6, i % 2 ? '#a07a50' : '#8d6a45', x, y + 0.45, 0, [0, 0, -0.09 * i * 0.5]); x += 0.05 * i; y += 0.88; }
  for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283 + r() * 0.3, c = Math.cos(a), s = Math.sin(a), n = [-s, 0, c]; let p = [x, y, 0], w = 0.12; for (let k = 1; k < 5; k++) { const d = k * 0.72, q = [x + c * d, y + 0.55 * Math.sin(k * 0.95) - k * k * 0.075, s * d], v = [0.42, 0.46, 0.32, 0.02][k - 1], col = ['#7fa04a', '#6f9444', '#86a94e'][i % 3]; g.quad([p[0] + n[0] * w, p[1], p[2] + n[2] * w], [p[0] - n[0] * w, p[1], p[2] - n[2] * w], [q[0] - n[0] * v, q[1], q[2] - n[2] * v], [q[0] + n[0] * v, q[1], q[2] + n[2] * v], col, 1 - k * 0.05); p = q; w = v; } }
  for (let i = 0; i < 3; i++) g.ball(0.2, '#8a5a34', x + Math.cos(i * 2.1) * 0.3, y - 0.2, Math.sin(i * 2.1) * 0.3); return g.build();
}
function cactus(seed: number) { const g = new Geo(seed), c = '#6f9a55'; g.cyl(0.36, 0.42, 3, 8, c, 0, 1.5, 0); g.ball(0.36, '#7dab60', 0, 3, 0, 1); for (const [s, y, h] of [[1, 1.4, 1.1], [-1, 1.9, 0.8]]) { g.cyl(0.22, 0.22, 0.8, 7, c, s * 0.6, y, 0, [0, 0, 1.57]); g.cyl(0.23, 0.23, h, 7, c, s * 0.95, y + h / 2, 0); g.ball(0.23, '#7dab60', s * 0.95, y + h, 0, 1); } g.cone(0.16, 0.2, 5, '#f07aa8', 0, 3.42, 0); return g.build(); }
function deadTree(seed: number) { const g = new Geo(seed), r = rng(seed), b = '#5c5148'; g.cyl(0.22, 0.5, 3.4, 6, b, 0, 1.6, 0, [0.05, 0, 0.06]); for (let i = 0; i < 7; i++) { const a = r() * 6.28, y = 2.1 + r() * 1.5, l = 1.1 + r() * 1.2; g.at(0, y, 0, a, () => g.cyl(0.04, 0.13, l, 5, b, 0, l * 0.36, l * 0.36, [0.8, 0, 0])); } for (let i = 0; i < 3; i++) g.lump(0.3, '#7d9a58', (r() - 0.5) * 1.4, 2.6 + r(), (r() - 0.5) * 1.4, 0.2, 1, 0.5); return g.build(); }
function willow(seed: number) { const g = new Geo(seed), r = rng(seed); g.cyl(0.3, 0.6, 2.8, 7, '#5d4e42', 0, 1.3, 0); g.lump(1.7, '#6b8a52', 0, 3.9, 0, 0.1, 2, 0.75, 0.1, true); for (let i = 0; i < 15; i++) { const a = (i / 15) * 6.283, d = 1.35 + r() * 0.5, h = 1.6 + r() * 1.3; g.box(0.5, h, 0.12, i % 2 ? '#5f8049' : '#769658', Math.cos(a) * d, 3.7 - h / 2, Math.sin(a) * d, [0, Math.PI / 2 - a, 0], 0.12); } return g.build(); }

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
    return bank(p) > 1.4 + pad && roadDist(p) > 3.4 + pad && !onBridge(p, 2) && CASTLES.every((c) => dist(c, p) > 19 + pad) && HOMES.every((h) => dist(h, p) > 16 + pad) && HOUSES.every((h) => dist(h, p) > 7 + pad) && HAMLETS.every((h, i) => dist(h, p) > VILLAGE_R[i] + 2.5 + pad) && LAMPS.every((l) => dist(l, p) > 1.8) && FIELDS.every((q) => !inSite(q, p, 4 + pad)) && RUINS.every((q) => dist(q, p) > 10 + pad) && WONDERS.every((q) => dist(q, p) > 10 + pad) && DENS.every((q) => dist(q, p) > 8 + pad) && PACKS.every((q) => dist(q, p) > 6.5 + pad);
  };
  const spots: { x: number; z: number; kind: number }[] = [], any = (a: number[]) => a[Math.floor(r() * a.length)];
  const far = (x: number, z: number, d: number) => spots.every((s) => (s.x - x) ** 2 + (s.z - z) ** 2 > d * d);
  for (const f of FORESTS) for (let i = 0; i < f.r * f.r * 0.8; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * f.r, x = f.x + Math.cos(a) * d, z = f.z + Math.sin(a) * d; if (Math.abs(x) < W / 2 - 2 && Math.abs(z) < H / 2 - 2 && free(x, z) && far(x, z, 3.3)) spots.push({ x, z, kind: any(GROVE[f.grove].trees) }); }
  // Elsewhere: small clumps with open grass between them.
  for (let i = 0; i < 230; i++) {
    const cx = (r() - 0.5) * (W - 10), cz = (r() - 0.5) * (H - 10), l = LAND[biomeAt({ x: cx, z: cz })]; if (r() > l.clumps || !free(cx, cz, 2) || !far(cx, cz, 11)) continue;
    for (let k = 0; k < 1 + Math.floor(r() * 4); k++) { const x = cx + (r() - 0.5) * 8, z = cz + (r() - 0.5) * 8; if (free(x, z, 1) && far(x, z, 3.2)) spots.push({ x, z, kind: any(l.trees) }); }
  }
  for (let i = 0; i < 900; i++) { const x = (r() - 0.5) * (W + 80), z = -H / 2 - 40 + r() * (H + 66); if ((Math.abs(x) > W / 2 - 2 || Math.abs(z) > H / 2 - 2) && bank({ x, z }) > 2 && far(x, z, 5) && Math.sin(x * 0.12) + Math.cos(z * 0.15 + x * 0.05) > -0.4) spots.push({ x, z, kind: any(LAND[biomeAt({ x, z })].trees) }); }

  paintGround(spots.map((p) => ({ x: p.x, z: p.z, s: 1 })));
  const leafMat = duskify(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { sway: 0.014 });
  const place = (geo: THREE.BufferGeometry, mat: THREE.Material, list: { x: number; z: number; s: number; y?: number; c?: string; rot?: number }[], shadow = true, trees = false) => {
    // Split by area for culling.
    const cells = new Map<string, typeof list>();
    for (const p of list) { const k = `${Math.floor((p.x + 200) / 70)},${Math.floor((p.z + 200) / 70)}`; if (!cells.has(k)) cells.set(k, []); cells.get(k)!.push(p); }
    for (const c of cells.values()) {
      const m = new THREE.InstancedMesh(geo, mat, c.length), tint = new THREE.Color();
      c.forEach((p, i) => { dummy.position.set(p.x, (p.y ?? height(p.x, p.z)) - 0.12, p.z); dummy.rotation.set(0, p.rot ?? r() * 6.283, 0); dummy.scale.set(p.s, p.s * (0.92 + r() * 0.2), p.s); dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix); m.setColorAt(i, tint.set(p.c ?? '#ffffff').multiplyScalar(0.86 + r() * 0.28)); });
      m.castShadow = shadow; m.receiveShadow = true; m.computeBoundingSphere(); group.add(m); if (trees) c.forEach((p, i) => woods.add(p.x, p.z, m, i));
    }
  };
  const kinds = [pine(1, 6.4), pine(2, 7.4), pine(3, 5.6), oak(4, '#75994f'), oak(5, '#5f9152'), oak(6, '#8da557'), oak(12, '#cf9048'), oak(13, '#bd6f42'), birch(14, '#e0bf4a'), birch(15, '#c8c455'), oak(16, '#eaa3c0', '#6b4a46'), oak(17, '#f3c3d4', '#6b4a46'), firn(18, 6.6), firn(19, 5.2), palm(20), cactus(21), deadTree(22), willow(23)], lists: { x: number; z: number; s: number }[][] = kinds.map(() => []);
  for (const p of spots) lists[p.kind].push({ x: p.x, z: p.z, s: 0.95 + r() * 0.42 });
  kinds.forEach((g, i) => { if (lists[i].length) place(g, leafMat, lists[i], true, true); });
  for (const p of spots) if (FORESTS.some((f) => dist(f, p) < f.r)) stumps.push({ x: p.x, z: p.z, s: 1 });

  const scatter = (n: number, ok: (x: number, z: number) => boolean, s: () => number, c?: (x: number, z: number) => string) => { const o: { x: number; z: number; s: number; c?: string }[] = []; for (let i = 0; i < n * 6 && o.length < n; i++) { const x = (r() - 0.5) * (W + 8), z = (r() - 0.5) * (H + 6); if (ok(x, z)) o.push({ x, z, s: s(), ...(c ? { c: c(x, z) } : {}) }); } return o; };
  const mat = solidMat();
  place(new Geo(81).cyl(0.4, 0.52, 0.55, 7, C.timberDark, 0, 0.25, 0).cyl(0.36, 0.36, 0.05, 7, '#d8b283', 0, 0.54, 0).build(), mat, stumps, false);
  for (let k = 0; k < 4; k++) { const g = new Geo(30 + k); g.lump(0.85, k % 2 ? '#c2b8ae' : '#cfc7bb', 0, 0.25, 0, 0.2, 1, 0.72, 0.08, true); if (k > 1) g.lump(0.45, '#b4b0b4', 0.9, 0.1, 0.3, 0.25, 0, 0.8); place(g.build(), mat, scatter(62, (x, z) => bank({ x, z }) > -0.4 && roadDist({ x, z }) > 2 && free(x, z, -1.2), () => 0.5 + r() * r() * 1.8, (x, z) => LAND[biomeAt({ x, z })].rock)); }
  const bush = new Geo(50).lump(0.85, '#e4e8dc', 0, 0.45, 0, 0.1, 2, 0.8, 0.08, true).lump(0.6, '#ffffff', 0.8, 0.3, 0.2, 0.1, 2, 0.8, 0.08, true).build(); place(bush, leafMat, scatter(210, (x, z) => LAND[biomeAt({ x, z })].bush !== null && free(x, z, -0.6), () => 0.6 + r() * 0.7, (x, z) => LAND[biomeAt({ x, z })].bush!));
  const tuft = new Geo(51); for (let i = 0; i < 7; i++) { const a = i * 0.9, x = Math.cos(a) * 0.17, z = Math.sin(a) * 0.17, h = 0.55 + (i % 3) * 0.2; tuft.tri([x - 0.075, 0, z], [x + 0.075, 0, z], [x * 2.9, h, z * 2.9], i % 2 ? '#ffffff' : '#cfd6c4'); }
  // Thick in some places, sparse in others.
  place(tuft.build(), leafMat, scatter(9500, (x, z) => { const l = LAND[biomeAt({ x, z })], p = { x, z }, wave = Math.sin(x * 0.13 + 1) + Math.sin(z * 0.17) + Math.sin((x + z) * 0.07); return r() < l.tufts * (wave > 0 ? 1 : 0.35) && bank(p) > 1.1 && roadDist(p) > 2.6 && HAMLETS.every((h, i) => dist(h, p) > VILLAGE_R[i] - 6) && CASTLES.every((c) => dist(c, p) > 14) && FIELDS.every((q) => !inSite(q, p, 1)); }, () => 0.7 + r() * 0.9, (x, z) => LAND[biomeAt({ x, z })].tuft), false);
  const reed = new Geo(52); for (let i = 0; i < 6; i++) { const x = (r() - 0.5) * 0.9, z = (r() - 0.5) * 0.7, h = 1.2 + r() * 0.8; reed.box(0.05, h, 0.05, '#6f8560', x, h / 2, z, [(r() - 0.5) * 0.25, 0, (r() - 0.5) * 0.25]); if (i % 2) reed.cyl(0.08, 0.08, 0.4, 5, C.timber, x, h, z); }
  place(reed.build(), leafMat, scatter(150, (x, z) => { const d = bank({ x, z }); return d > -0.6 && d < 0.7 && !onBridge({ x, z }, 2.5); }, () => 0.8 + r() * 0.5));

  // Flowers in the meadows and ripe wheat in the fields.
  const petal = (col: string, seed: number) => { const g = new Geo(seed); for (let i = 0; i < 4; i++) { const x = (r() - 0.5) * 0.9, z = (r() - 0.5) * 0.9, h = 0.35 + r() * 0.3; g.box(0.03, h, 0.03, '#7f9d4c', x, h / 2, z); g.cone(0.13, 0.14, 5, col, x, h + 0.03, z, [Math.PI, r(), 0], 0.15); g.ball(0.045, '#ffe9a8', x, h + 0.1, z); } return g.build(); };
  const beds = new Map<string, { x: number; z: number; s: number }[]>();
  for (let i = 0; i < 3600; i++) { const x = (r() - 0.5) * (W - 8), z = (r() - 0.5) * (H - 8), p = { x, z }, l = LAND[biomeAt(p)]; if (!l.flowers.length || Math.sin(x * 0.11 + 2) * Math.cos(z * 0.13) + Math.sin((x - z) * 0.05) < 0.35 || roadDist(p) < 2.7 || bank(p) < 1.2 || HOUSES.some((h) => dist(h, p) < 5) || HAMLETS.some((h, k) => dist(h, p) < VILLAGE_R[k] + 1) || FIELDS.some((q) => inSite(q, p, 1))) continue; const c = l.flowers[Math.sin(x * 0.7 + z * 0.4) > 0.1 ? 0 : 1]; if (!beds.has(c)) beds.set(c, []); beds.get(c)!.push({ x, z, s: 0.95 + r() * 0.6 }); }
  let n = 70; for (const [c, list] of beds) place(petal(c, n++), leafMat, list, false);
  const wheat = new Geo(80); for (let i = 0; i < 9; i++) { const x = (r() - 0.5) * 1.05, z = (r() - 0.5) * 0.5, h = 1.0 + r() * 0.35; wheat.box(0.04, h, 0.04, '#c9a04a', x, h / 2, z, [(r() - 0.5) * 0.16, 0, (r() - 0.5) * 0.16]); wheat.box(0.11, 0.34, 0.11, i % 2 ? '#f0cf72' : '#e2b954', x, h + 0.1, z); }
  const rows: { x: number; z: number; s: number; rot: number }[] = []; for (const q of FIELDS) { const s = Math.sin(q.rot), k = Math.cos(q.rot); for (let i = 0; i * 1.0 < q.w - 0.6; i++) for (let j = 0; j * 1.25 < q.d - 0.4; j++) { if (r() < 0.06) continue; const a = -q.w / 2 + 0.6 + i, b = -q.d / 2 + 0.36 + j * 1.25; rows.push({ x: q.x + a * k + b * s, z: q.z - a * s + b * k, s: 0.92 + r() * 0.24, rot: q.rot }); } }
  place(wheat.build(), leafMat, rows, false);

  // Glowing mushrooms, mostly in forests.
  const caps = new Geo(60), stems = new Geo(61); let count = 0;
  for (let i = 0; i < 1200 && count < 44; i++) {
    const f = FORESTS[Math.floor(r() * FORESTS.length)], a = r() * 6.283, d = f.r * (0.55 + r() * 0.55), x = f.x + Math.cos(a) * d, z = f.z + Math.sin(a) * d;
    if (!free(x, z, -0.8) || Math.abs(x) > W / 2 - 4 || Math.abs(z) > H / 2 - 4 || f.grove === 'autumn' || f.grove === 'palm' || f.grove === 'snow' || !far(x, z, 1.3)) continue;
    count++; const cyan = r() > 0.42, col = cyan ? C.cyan : C.violet, y = height(x, z);
    for (let k = 0; k < 3; k++) { const s = k ? 0.5 + r() * 0.35 : 1.35, ox = k ? (r() - 0.5) * 1.6 : 0, oz = k ? (r() - 0.5) * 1.3 : 0; stems.cyl(0.09 * s, 0.14 * s, 0.75 * s, 5, '#cfd8dc', x + ox, y + 0.35 * s, z + oz); caps.cone(0.52 * s, 0.42 * s, 7, col, x + ox, y + 0.85 * s, z + oz, [0, r(), 0], 0.14); caps.cyl(0.52 * s, 0.36 * s, 0.09, 7, col, x + ox, y + 0.62 * s, z + oz); }
    glows.push({ x, y: 0, z, r: 3.6, color: col, k: 0.5 });
  }
  // One curiosity after another: giant mushrooms, ice crystals, bones, pumpkins.
  for (let i = 0; i < 1500; i++) {
    const x = (r() - 0.5) * (W - 14), z = (r() - 0.5) * (H - 14), b = biomeAt({ x, z }); if (r() > 0.16 || !free(x, z, 1) || !far(x, z, 4)) continue; const y = height(x, z);
    if (b === 'swamp') { const h = 2 + r() * 2.6, c = r() > 0.5 ? '#c65a6a' : '#7e8f5e'; stems.cyl(0.22, 0.42, h, 7, '#d9d2bd', x, y + h / 2, z); stems.cone(1.7, 1.2, 9, c, x, y + h + 0.4, z, [0, r(), 0], 0.1); stems.cyl(1.7, 1.2, 0.16, 9, '#efe6cf', x, y + h - 0.18, z); for (let k = 0; k < 5; k++) stems.ball(0.17, '#fff3da', x + Math.cos(k * 1.3) * 0.85, y + h + 0.42, z + Math.sin(k * 1.3) * 0.85); spots.push({ x, z, kind: 0 }); }
    else if (b === 'snow') { for (let k = 0; k < 4; k++) caps.cone(0.34 + r() * 0.2, 1.5 + r() * 1.8, 5, k % 2 ? '#a8e4ff' : '#cdf2ff', x + (r() - 0.5) * 1.4, y + 0.7, z + (r() - 0.5) * 1.4, [(r() - 0.5) * 0.7, 0, (r() - 0.5) * 0.7], 0.1); glows.push({ x, y: 0, z, r: 3.4, color: '#8fdcff', k: 0.35 }); spots.push({ x, z, kind: 0 }); }
    else if (b === 'desert' && r() > 0.5) { stems.at(x, y, z, r() * 6, () => { for (let k = 0; k < 6; k++) for (const s of [-1, 1]) stems.box(0.12, 1.3 - k * 0.1, 0.14, '#f0e6d2', s * (0.62 - k * 0.05), 0.55, k * 0.62, [0, 0, s * 0.42]); stems.box(0.2, 0.2, 4.2, '#e6dac2', 0, 1.1, 1.4); stems.lump(0.6, '#f0e6d2', 0, 0.8, -1.1, 0.1, 1, 0.8); }); spots.push({ x, z, kind: 0 }); }
    else if (b === 'autumn' && r() > 0.6) { for (let k = 0; k < 4; k++) { const a = x + (r() - 0.5) * 2.4, c = z + (r() - 0.5) * 2.4, s = 0.35 + r() * 0.3; stems.ball(s, '#e8842e', a, y + s * 0.7, c, 1, 0.8); stems.box(0.08, 0.2, 0.08, '#5f7a3c', a, y + s * 1.5, c); } spots.push({ x, z, kind: 0 }); }
  }
  const cm = new THREE.Mesh(caps.build(), glowMat()); (cm.material as THREE.MeshBasicMaterial).color.setScalar(0.92); group.add(cm, new THREE.Mesh(stems.build(), mat));
  return { group, woods };
}
