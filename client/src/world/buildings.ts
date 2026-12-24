import * as THREE from 'three';
import { CASTLES, CASTLE_SCALE, HOMES, HOME_R, HOUSES, LAMPS, RUINS, GATES, FIELDS, HAMLETS, VILLAGE_R, bank, type House } from '../../../shared/map.ts';
import { C, Geo, ROOF, duskify, glowMat, rng, solidMat } from './geo.ts';
import { height } from './terrain.ts';

export interface Glow { x: number; y: number; z: number; r: number; color: string; k: number; lamp?: number }
export interface Built { group: THREE.Group; flames: THREE.Vector3[]; chimneys: THREE.Vector3[]; glows: Glow[]; wheels: THREE.Object3D[]; banners: THREE.Mesh[]; lampHeads: THREE.Mesh[] }

function tower(g: Geo, r: () => number, x: number, z: number, h: number, w: number) {
  g.box(w + 0.7, 1.6, w + 0.7, C.stoneDark, x, 0.8, z); g.box(w + 0.45, 0.3, w + 0.45, C.stoneLight, x, 1.7, z);
  g.box(w, h, w, C.stone, x, h / 2, z);
  g.box(w + 0.35, 0.5, w + 0.35, C.stoneDark, x, h - 0.1, z); g.box(w + 0.8, 1.3, w + 0.8, C.stone, x, h + 0.7, z);
  const W = w + 0.8;
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const o = (i - 1) * (W / 2 - 0.3);
    g.box(0.62, 0.75, 0.42, C.stoneLight, x + o, h + 1.7, z + s * (W / 2 - 0.2)); g.box(0.42, 0.75, 0.62, C.stoneLight, x + s * (W / 2 - 0.2), h + 1.7, z + o);
  }
  for (let y = 2.3; y < h - 0.6; y += 0.95) for (const sx of [-1, 1]) for (const sz of [-1, 1]) if (r() > 0.3) g.box(0.75, 0.5, 0.75, r() > 0.5 ? C.stoneLight : '#878ba0', x + sx * (w / 2 - 0.28), y, z + sz * (w / 2 - 0.28));
  for (let i = 0; i < 6; i++) { const a = Math.floor(r() * 4) * (Math.PI / 2), o = (r() - 0.5) * (w - 1.8), y = 2.4 + r() * (h - 3.4); g.box(0.8, 0.38, 0.12, r() > 0.5 ? C.stoneLight : C.stoneDark, x + Math.sin(a) * (w / 2) + Math.cos(a) * o, y, z + Math.cos(a) * (w / 2) - Math.sin(a) * o, [0, a, 0]); }
  g.box(0.3, 1.1, 0.1, '#23202e', x, h * 0.62, z + w / 2 + 0.02); g.box(0.1, 1.1, 0.3, '#23202e', x + w / 2 + 0.02, h * 0.62, z); g.box(0.1, 1.1, 0.3, '#23202e', x - w / 2 - 0.02, h * 0.62, z);
}

function castle(out: Built, side: number) {
  const { x, z, rot } = CASTLES[side], g = new Geo(20 + side), l = new Geo(1), r = rng(5), team = ROOF[side], root = new THREE.Group();
  root.position.set(x, 0, z); root.rotation.y = rot; root.scale.setScalar(CASTLE_SCALE); root.updateMatrixWorld();
  const T = 9.7, corners: [number, number][] = [[-T, -T], [T, -T], [-T, T], [T, T]];
  for (const [a, b] of corners) tower(g, r, a, b, b < 0 ? 8.6 : 7.4, 4);
  const wall = (cx: number, cz: number, len: number, along: 'x' | 'z') => {
    const sx = along === 'x' ? len : 1.5, sz = along === 'x' ? 1.5 : len;
    g.box(sx, 5, sz, C.stone, cx, 2.5, cz); g.box(sx + 0.3, 1.2, sz + 0.3, C.stoneDark, cx, 0.6, cz); g.box(sx, 0.3, sz + 0.25, C.stoneLight, cx, 5.05, cz);
    for (let o = -len / 2 + 0.6; o < len / 2; o += 1.45) for (const s of [-1, 1]) g.box(along === 'x' ? 0.75 : 0.4, 0.7, along === 'x' ? 0.4 : 0.75, C.stoneLight, cx + (along === 'x' ? o : s * 0.55), 5.5, cz + (along === 'x' ? s * 0.55 : o));
    for (let i = 0; i < len; i++) { const o = (r() - 0.5) * (len - 1), y = 1.6 + r() * 3, s = r() > 0.5 ? 1 : -1; g.box(along === 'x' ? 0.9 : 0.1, 0.4, along === 'x' ? 0.1 : 0.9, r() > 0.5 ? C.stoneLight : C.stoneDark, cx + (along === 'x' ? o : s * 0.77), y, cz + (along === 'x' ? s * 0.77 : o)); }
  };
  wall(0, -T, 15.6, 'x'); wall(-T, 0, 15.6, 'z'); wall(T, 0, 15.6, 'z'); wall(-5.2, T, 5.4, 'x'); wall(5.2, T, 5.4, 'x');
  // Gatehouse with a raised portcullis.
  for (const s of [-1, 1]) { g.box(1.3, 7, 2.6, C.stone, s * 2.65, 3.5, T); g.box(1.5, 0.4, 2.8, C.stoneLight, s * 2.65, 7.1, T); }
  g.box(6.6, 1.9, 2.4, C.stone, 0, 6, T); g.box(7, 0.4, 2.8, C.stoneLight, 0, 7.1, T);
  for (let i = -2; i <= 2; i++) for (const s of [-1, 1]) g.box(0.75, 0.75, 0.4, C.stoneLight, i * 1.45, 7.6, T + s * 1.1);
  for (const s of [-1, 1]) g.box(1, 0.5, 2.3, C.stoneDark, s * 1.7, 4.95, T, [0, 0, s * -0.7]);
  for (let i = -2; i <= 2; i++) g.box(0.14, 1.1, 0.14, C.timberDark, i * 0.75, 4.7, T); g.box(3.9, 0.14, 0.16, C.timberDark, 0, 4.55, T);
  // Keep.
  g.box(9, 7.4, 6.8, C.stone, 0, 3.7, -5.2); g.box(9.5, 1.3, 7.3, C.stoneDark, 0, 0.65, -5.2); g.box(9.4, 0.35, 7.2, C.stoneLight, 0, 7.45, -5.2);
  const roof = new THREE.CylinderGeometry(0.01, 6.6, 4.6, 4).rotateY(Math.PI / 4); roof.scale(1.08, 1, 0.84); g.add(roof, team, 0, 9.8, -5.2, [0, 0, 0], 0.1);
  g.cyl(1.7, 1.9, 13, 7, C.stone, -3.8, 6.5, -7.2); g.cyl(2.1, 1.8, 0.9, 7, C.stoneLight, -3.8, 13, -7.2); g.cone(2.5, 4, 7, team, -3.8, 15.4, -7.2, [0, 0, 0], 0.1); g.ball(0.28, C.gold, -3.8, 17.5, -7.2);
  g.box(1.9, 2.9, 0.2, C.timberDark, 0, 1.6, -1.75); g.box(2.4, 0.35, 0.35, C.stoneLight, 0, 3.2, -1.7);
  for (const s of [-1, 1]) { l.box(0.85, 1.3, 0.12, C.glow, s * 2.8, 4.7, -1.76, undefined, 0); g.box(1.15, 0.2, 0.25, C.timber, s * 2.8, 3.98, -1.72); g.box(0.1, 1.3, 0.2, C.timber, s * 2.8, 4.7, -1.72); }
  l.box(0.12, 1.1, 0.75, C.glow, 4.55, 4.7, -5.2, undefined, 0); l.box(0.6, 0.9, 0.12, C.glow, 0, 5.6, -1.76, undefined, 0);
  // Yard: crates, barrels, well.
  for (const [a, b] of [[-6.8, 5], [-6.2, 6.4], [6.9, -1]]) { g.box(1.1, 1.1, 1.1, C.timber, a, 0.55, b, [0, r(), 0]); g.box(1.2, 0.12, 1.2, C.timberDark, a, 0.8, b); }
  for (const [a, b] of [[6.9, 6.3], [5.9, 6.9]]) { g.cyl(0.5, 0.5, 1.2, 8, C.timber, a, 0.6, b); g.cyl(0.54, 0.54, 0.12, 8, C.stoneDark, a, 0.9, b); }
  // Banners and flags.
  const bg = new Geo(3);
  const banner = (px: number, pz: number, ry: number, y: number) => g.at(px, y, pz, ry, () => {
    g.box(1.9, 0.14, 0.14, C.timberDark, 0, 0.1, 0.1);
    for (const s of [-1, 1]) g.box(0.2, 0.2, 0.2, C.gold, s * 0.95, 0.1, 0.1);
    g.quad([-0.8, 0, 0.08], [-0.8, -2.5, 0.08], [0.8, -2.5, 0.08], [0.8, 0, 0.08], C.gold); g.tri([-0.8, -2.5, 0.08], [0, -3.2, 0.08], [0.8, -2.5, 0.08], C.gold);
    g.quad([-0.66, 0, 0.12], [-0.66, -2.42, 0.12], [0.66, -2.42, 0.12], [0.66, 0, 0.12], team); g.tri([-0.66, -2.42, 0.12], [0, -2.98, 0.12], [0.66, -2.42, 0.12], team);
  });
  for (const [a, b] of corners) {
    const h = b < 0 ? 8.6 : 7.4;
    banner(a, b + 2.03, 0, h - 1.2); banner(a + 2.03, b, Math.PI / 2, h - 1.2); banner(a - 2.03, b, -Math.PI / 2, h - 1.2); banner(a, b - 2.03, Math.PI, h - 1.2);
    g.cyl(0.09, 0.11, 4.4, 5, C.timberDark, a, h + 3.2, b); g.ball(0.2, C.gold, a, h + 5.5, b);
    bg.at(a, h + 4.6, b, 0, () => { const n = 5; for (let i = 0; i < n; i++) { const x0 = (i / n) * 2.8, x1 = ((i + 1) / n) * 2.8, y0 = 0.7 - i * 0.05, y1 = 0.65 - i * 0.05; if (i < n - 1) for (const f of [0, 1]) { const p = [[x0, y0, 0], [x0, -y0 + 0.1, 0], [x1, -y1 + 0.1, 0], [x1, y1, 0]]; if (f) p.reverse(); bg.quad(p[0], p[1], p[2], p[3], team, 1 - i * 0.03); } else for (const f of [0, 1]) { const m = [x0, 0.05, 0]; const up = [[x0, y0, 0], m, [x1, y1, 0]], dn = [m, [x0, -y0 + 0.1, 0], [x1, -y1 + 0.1, 0]]; if (f) { up.reverse(); dn.reverse(); } bg.tri(up[0], up[1], up[2], team); bg.tri(dn[0], dn[1], dn[2], team, 0.95); } } });
  }
  const torch = (px: number, py: number, pz: number, ground = true) => {
    g.cyl(0.32, 0.18, 0.45, 6, '#2a2733', px, py, pz); g.box(0.12, 0.9, 0.12, '#2a2733', px, py - 0.5, pz);
    const p = new THREE.Vector3(px, py + 0.25, pz).applyMatrix4(root.matrixWorld); out.flames.push(p);
    if (ground) out.glows.push({ x: p.x, y: 0, z: p.z, r: 4.6, color: '#ff9a4a', k: 0.55 });
  };
  torch(-3.6, 3.4, T + 1.5); torch(3.6, 3.4, T + 1.5); torch(-1.9, 3, -1.4); torch(1.9, 3, -1.4); torch(-T, 9.9, T, false); torch(T, 9.9, -T, false);
  const mesh = new THREE.Mesh(g.ground(0.6, 4.5).build(), solidMat()); mesh.castShadow = mesh.receiveShadow = true;
  const flags = new THREE.Mesh(bg.build(), solidMat()); flags.castShadow = true; out.banners.push(flags);
  root.add(mesh, flags, new THREE.Mesh(l.build(), glowMat())); out.group.add(root);
}

/** A tapering windmill tower. */
function windmill(g: Geo, l: Geo, h: House) {
  const y = height(h.x, h.z) - 0.1;
  g.at(h.x, y, h.z, h.rot, () => l.at(h.x, y, h.z, h.rot, () => {
    g.cyl(2.9, 3.2, 1.6, 8, C.stone, 0, 0.7, 0); g.cyl(2, 2.8, 6.6, 8, C.plaster, 0, 4.7, 0, [0, 0, 0], 0.04); for (const k of [2.6, 5, 7.6]) g.cyl(2.75 - k * 0.09, 2.8 - k * 0.09, 0.22, 8, C.timber, 0, k, 0);
    g.cone(2.6, 2.5, 8, C.tile, 0, 9.3, 0); g.box(0.4, 0.4, 2.4, C.timberDark, 0, 8.6, 1.6); g.box(1.3, 2.1, 0.3, '#6f4437', 0, 1.9, 2.75); l.box(0.8, 0.9, 0.12, C.glow, 0, 5.6, 2.42, [-0.12, 0, 0], 0); g.box(0.1, 0.9, 0.2, C.timberDark, 0, 5.6, 2.45);
  }));
}

function house(out: Built, g: Geo, l: Geo, h: House, i: number) {
  if (h.mill === 'wind') windmill(g, l, h); else cottage(out, g, l, h, i);
  mill(out, h);
}
function cottage(out: Built, g: Geo, l: Geo, h: House, i: number) {
  const r = rng(90 + (i % 11)), y0 = height(h.x, h.z) - 0.1, wall = 3.1, over = 0.75, rise = h.d * 0.62, roofCol = h.kind === 1 || h.kind === 3 ? C.tile : C.thatch;
  g.at(h.x, y0, h.z, h.rot, () => l.at(h.x, y0, h.z, h.rot, () => {
    const w = h.w / 2, d = h.d / 2;
    g.box(h.w + 0.35, 1.1, h.d + 0.35, C.stone, 0, 0.3, 0); for (let k = 0; k < 9; k++) g.box(0.9, 0.36, 0.1, k % 2 ? C.stoneLight : C.stoneDark, (r() - 0.5) * (h.w - 1), 0.25 + r() * 0.4, (k % 2 ? 1 : -1) * (d + 0.2));
    g.box(h.w, wall, h.d, C.plaster, 0, 0.8 + wall / 2, 0, undefined, 0.03);
    const top = 0.8 + wall;
    for (const sx of [-1, 1]) { g.tri(sx > 0 ? [w, top, d] : [-w, top, -d], sx > 0 ? [w, top, -d] : [-w, top, d], [sx * w, top + rise, 0], C.plaster); for (const s of [-1, 0, 1]) { g.box(0.28, wall, 0.28, C.timber, sx * w, 0.8 + wall / 2, s * (d - 0.05)); } g.box(0.26, 0.26, h.d, C.timber, sx * w, top, 0); g.box(0.24, 1.9, 0.2, C.timber, sx * w, 2.4, d * 0.5, [0.55, 0, 0]); g.box(0.24, 1.9, 0.2, C.timber, sx * w, 2.4, -d * 0.5, [-0.55, 0, 0]); g.box(0.24, rise, 0.24, C.timber, sx * (w + 0.02), top + rise / 2, 0); }
    for (const s of [-1, 1]) { g.box(h.w, 0.28, 0.24, C.timber, 0, top - 0.1, s * d); g.box(h.w, 0.22, 0.2, C.timber, 0, 0.95, s * d); for (const x of [-0.28, 0.3]) g.box(0.24, wall, 0.24, C.timber, x * h.w, 0.8 + wall / 2, s * d); }
    // Door and windows.
    g.box(1.35, 2.2, 0.16, '#6f4437', -w * 0.55, 1.75, d + 0.06); g.box(1.65, 0.2, 0.3, C.timberDark, -w * 0.55, 2.95, d + 0.1); g.box(1.8, 0.35, 0.9, C.stoneLight, -w * 0.55, 0.35, d + 0.55);
    const win = (x: number, y: number, z: number, ry: number) => g.at(x, y, z, ry, () => l.at(x, y, z, ry, () => { l.box(1.15, 1.15, 0.1, r() > 0.5 ? '#ffc266' : '#ffd58a', 0, 0, 0.05, undefined, 0); for (const s of [-1, 1]) { g.box(0.16, 1.35, 0.22, C.timberDark, s * 0.64, 0, 0.08); g.box(1.45, 0.16, 0.22, C.timberDark, 0, s * 0.64, 0.08); } g.box(0.09, 1.15, 0.18, C.timberDark, 0, 0, 0.08); g.box(1.15, 0.09, 0.18, C.timberDark, 0, 0, 0.08); }));
    win(w * 0.18, 2.35, d, 0); win(w * 0.68, 2.35, d, 0); win(w * 0.3, 2.35, -d, Math.PI); win(w, 2.35, 0.75, Math.PI / 2); win(-w, 2.35, 0, -Math.PI / 2);
    // Shingled roof: overlapping rows.
    const rows = 7, len = Math.hypot(d + over, rise + over * 0.6), a = Math.atan2(rise + over * 0.6, d + over);
    for (const s of [-1, 1]) for (let k = 0; k < rows; k++) {
      const t = (k + 0.5) / rows, y = top + rise + 0.12 - t * (rise + over * 0.6), z = s * t * (d + over), cols = 9, shade = ['#b0905e', C.thatch, '#a08153'];
      for (let c = 0; c < cols; c++) { const cw = (h.w + 1.3) / cols; g.box(cw - 0.02, 0.24, len / rows + 0.26 + r() * 0.16, roofCol === C.thatch ? shade[Math.floor(r() * 3)] : ['#74564a', '#806153', '#664a40'][Math.floor(r() * 3)], -(h.w + 1.3) / 2 + (c + 0.5) * cw, y + 0.06, z, [s * a - s * 0.07, 0, 0], 0.06); }
    }
    g.box(h.w + 1.5, 0.34, 0.5, C.timber, 0, top + rise + 0.26, 0);
    // Dormer.
    if (h.kind !== 2) g.at(w * 0.05, top + rise * 0.36, d * 0.62, 0, () => { g.box(1.5, 1.4, 1.4, C.plaster, 0, 0.3, 0); for (const s of [-1, 1]) g.box(1.35, 0.18, 2, C.tile, s * 0.52, 1.3, 0.15, [0, 0, -s * 0.72]); l.at(w * 0.05, top + rise * 0.36, d * 0.62, 0, () => l.box(0.7, 0.75, 0.1, C.glow, 0, 0.35, 0.7, undefined, 0)); g.box(0.08, 0.75, 0.16, C.timberDark, 0, 0.35, 0.74); g.box(0.95, 0.14, 0.16, C.timberDark, 0, -0.08, 0.74); });
    // Chimney.
    const cx = w * 0.6, ch = top + rise + 0.7; g.box(0.95, 2.6, 0.95, C.stone, cx, ch - 0.9, -d * 0.3); g.box(1.25, 0.28, 1.25, C.stoneLight, cx, ch + 0.4, -d * 0.3); g.box(1.1, 0.22, 1.1, C.stoneDark, cx, ch + 0.05, -d * 0.3);
    out.chimneys.push(local(h, cx, y0 + ch + 0.7, -d * 0.3));
  }));
  const front = local(h, h.w * 0.15, 0, h.d / 2 + 2.2); out.glows.push({ x: front.x, y: 0, z: front.z, r: 4, color: '#ff9c50', k: 0.42 });
}
function mill(out: Built, h: House) {
  const y0 = height(h.x, h.z) - 0.1;
  if (h.mill === 'wind') {
    const sails = new Geo(5); for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); sails.box(0.2, 5.4, 0.16, C.timberDark, s * 2.7, c * 2.7, 0, [0, 0, -a]); for (let j = 0; j < 5; j++) { const d = 1.5 + j * 0.85; sails.box(1.25, 0.74, 0.06, j % 2 ? '#efe6d2' : '#e2d6bd', s * d + c * 0.68, c * d - s * 0.68, 0, [0, 0, -a]); } } sails.cyl(0.35, 0.35, 0.7, 7, C.timberDark, 0, 0, -0.1, [Math.PI / 2, 0, 0]);
    const m = new THREE.Mesh(sails.build(), solidMat()), p = local(h, 0, y0 + 8.6, h.d / 2 + 0.75); m.castShadow = true; m.userData.wind = true; const hub = new THREE.Group(); hub.position.copy(p); hub.rotation.y = h.rot; hub.add(m); out.group.add(hub); out.wheels.push(m);
  }
  if (h.mill === 'water') {
    const wheel = new Geo(4), R = 2.7;
    for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2; wheel.box(0.95, 0.85, 0.12, C.timber, 0, Math.sin(a) * R, Math.cos(a) * R, [-a, 0, 0]); for (const s of [-1, 1]) { wheel.box(0.14, 0.24, 1.75, C.timberDark, s * 0.45, Math.sin(a) * (R - 0.35), Math.cos(a) * (R - 0.35), [-a + Math.PI / 2, 0, 0]); if (k < 5) wheel.box(0.1, 0.16, R * 1.9, C.timberDark, s * 0.45, 0, 0, [-a, 0, 0]); } }
    wheel.cyl(0.25, 0.25, 2, 6, C.timberDark, 0, 0, 0, [0, 0, Math.PI / 2]);
    const m = new THREE.Mesh(wheel.build(), solidMat()), p = local(h, 0, 0, -h.d / 2 - 1.0); m.castShadow = true;
    const hub = new THREE.Group(); hub.position.set(p.x, y0 + 1.7, p.z); hub.rotation.y = h.rot + Math.PI / 2; hub.add(m); out.group.add(hub); out.wheels.push(m);
  }
}
function local(h: House, x: number, y: number, z: number) { const s = Math.sin(h.rot), k = Math.cos(h.rot); return new THREE.Vector3(h.x + x * k + z * s, y, h.z - x * s + z * k); }

/** Fences, a cart, barrels and a lean-to, mirrored for both sides. */
function props(out: Built, g: Geo, part: number) {
  const s = part ? -1 : 1, turn = part ? Math.PI : 0, put = (x: number, z: number, ry: number, fn: () => void) => g.at(x * s, height(x * s, z * s), z * s, ry + turn, fn);
  const fence = (pts: [number, number][]) => { for (let i = 1; i < pts.length; i++) { const [ax, az] = pts[i - 1], [bx, bz] = pts[i], L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.round(L / 1.7)), a = Math.atan2(bx - ax, bz - az); for (let k = 0; k <= n; k++) put(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n, a, () => { g.box(0.2, 1.25, 0.2, C.timberDark, 0, 0.55, 0); if (k < n) for (const y of [0.45, 0.88]) g.box(0.1, 0.14, L / n + 0.1, C.timber, 0, y, L / n / 2, [(k % 2 ? 1 : -1) * 0.03, 0, 0]); }); } };
  for (const q of FIELDS.slice(0, 2)) { const e = (u: number, v: number): [number, number] => { const s = Math.sin(q.rot), k = Math.cos(q.rot), a = u * (q.w / 2 + 1.3), b = v * (q.d / 2 + 1.3); return [q.x + a * k + b * s, q.z - a * s + b * k]; }; fence([e(0.3, -1), e(-1, -1), e(-1, 1), e(0.3, 1)]); }
  const barrel = (x: number, z: number) => put(x, z, x, () => { g.cyl(0.42, 0.42, 1.05, 8, C.timber, 0, 0.5, 0); g.cyl(0.46, 0.46, 0.1, 8, C.stoneDark, 0, 0.3, 0); g.cyl(0.46, 0.46, 0.1, 8, C.stoneDark, 0, 0.78, 0); });
  barrel(-34.8, -67.6); barrel(-34, -68.6); barrel(-57.6, -66.8); barrel(24.4, -72); barrel(9.6, -5.6); barrel(-81, -78); barrel(-80.2, -77);
  // Woodshed.
  put(-33.6, -57.2, 1.1, () => { for (const x of [-1.3, 1.3]) for (const z of [-0.9, 0.9]) g.box(0.18, 1.9, 0.18, C.timberDark, x, 0.9, z); for (let i = 0; i < 6; i++) g.box(0.58, 0.14, 2.6, C.timber, -1.5 + i * 0.6, 2.05 - i * 0.05, 0, [0, 0, -0.08], 0.12); for (let i = 0; i < 7; i++) g.cyl(0.2, 0.2, 1.5, 6, i % 2 ? '#a07a58' : C.timber, -0.9 + (i % 4) * 0.45, 0.25 + Math.floor(i / 4) * 0.36, 0, [Math.PI / 2, 0, 0]); });
  const cart = (cx: number, cz: number, a: number, sack: string) => put(cx, cz, a, () => { g.box(1.8, 0.14, 3, C.timber, 0, 0.95, 0); for (const x of [-0.9, 0.9]) { g.box(0.12, 0.6, 3, C.timber, x, 1.3, 0); for (const z of [-0.85, 0.85]) { g.cyl(0.62, 0.62, 0.14, 10, C.timberDark, x * 1.2, 0.6, z, [0, 0, Math.PI / 2]); g.cyl(0.42, 0.42, 0.16, 10, C.timber, x * 1.2, 0.6, z, [0, 0, Math.PI / 2]); } g.box(0.12, 0.12, 2.2, C.timberDark, x * 0.55, 0.85, 2.4, [0.12, 0, 0]); } g.box(1.8, 0.6, 0.12, C.timber, 0, 1.3, -1.45); for (const [x, y, z] of [[-0.4, 1.35, -0.8], [0.4, 1.4, -0.6], [-0.3, 1.38, 0.2], [0.42, 1.36, 0.4], [0, 1.85, -0.3]]) g.lump(0.46, sack, x, y, z, 0.1, 1, 0.75); });
  cart(-107.6, -42.6, 0.3, '#d9b45c'); cart(16.2, -60, 1.1, '#e0b13e');
  // Haystacks beside the field.
  for (const [hx, hz, k] of [[-131, -20, 1], [-128.2, -18.6, 0.8], [-115, -20.5, 0.9], [-9.4, -62, 0.8]]) put(hx, hz, hx, () => { g.cyl(1.0 * k, 1.35 * k, 1.5 * k, 9, '#d9b45c', 0, 0.7 * k, 0); g.cone(1.15 * k, 1.1 * k, 9, '#e6c878', 0, 1.95 * k, 0); });
  // The village well.
  put(-38.6, -58.6, 0.4, () => { g.cyl(1.25, 1.35, 1.1, 9, C.stone, 0, 0.5, 0); g.cyl(1.4, 1.4, 0.22, 9, C.stoneLight, 0, 1.1, 0); g.cyl(0.95, 0.95, 0.06, 9, '#27415c', 0, 1.2, 0); for (const x of [-1.1, 1.1]) g.box(0.18, 2.3, 0.18, C.timberDark, x, 2.1, 0); for (const s of [-1, 1]) g.box(3, 0.14, 1.3, C.tile, 0, 3.4, s * 0.5, [s * 0.65, 0, 0]); });
  // Standing stones.
  const u = RUINS[part]; for (let i = 0; i < 8; i++) { const a = ((i + 0.22) / 8) * Math.PI * 2, x = u.x + Math.cos(a) * 6, z = u.z + Math.sin(a) * 6, tall = [3.6, 2.2, 4, 3.2, 1.3, 3.8, 2.8, 4.2][i]; g.at(x, height(x, z) - 0.2, z, -a, () => { g.box(1, tall, 1.6, i % 2 ? C.stoneLight : C.stone, 0, tall / 2, 0, [0, 0, (i % 3 - 1) * 0.07], 0.08); if (i === 2 || i === 7) g.box(1.1, 0.6, 5.2, C.stoneLight, 0, tall + 0.2, 1.6, [0.05, 0, 0], 0.08); }); }
  g.lump(1.1, C.stoneLight, u.x, height(u.x, u.z) + 0.35, u.z, 0.12, 1, 0.6);
  // Pennants around the safe green.
  const h = HOMES[part]; for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + 0.3, x = h.x + Math.cos(a) * HOME_R, z = h.z + Math.sin(a) * HOME_R; g.at(x, height(x, z), z, 0.3, () => { g.cyl(0.07, 0.09, 2.5, 5, C.timberDark, 0, 1.2, 0); g.ball(0.13, C.gold, 0, 2.5, 0); g.tri([0.05, 2.35, 0], [0.05, 1.65, 0], [1.05, 2, 0], ROOF[part]); g.tri([0.05, 1.65, 0], [0.05, 2.35, 0], [1.05, 2, 0], ROOF[part]); }); }
}

/** Low wall, gate arches and bunting: one village, one whole. Cloth wears the colour of the owner. */
export function buildVillages(): { group: THREE.Group; cloth: THREE.MeshLambertMaterial[] } {
  const group = new THREE.Group(), cloth: THREE.MeshLambertMaterial[] = [];
  HAMLETS.forEach((h, k) => {
    const g = new Geo(70 + k), c = new Geo(1), r = rng(12 + k), R = VILLAGE_R[k], W = '#ffffff';
    const both = (a: number[], b: number[], d: number[], f = 1) => { c.tri(a, b, d, W, f); c.tri(a, d, b, W, f * 0.92); };
    const n = Math.round((R * 6.283) / 1.5);
    if (k !== 1) for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2, x = h.x + Math.cos(a) * R, z = h.z + Math.sin(a) * R; if (GATES.some((q) => Math.hypot(q.x - x, q.z - z) < 3.3)) continue;
      g.at(x, height(x, z), z, Math.PI / 2 - a, () => { g.box(1.62, 1.1 + r() * 0.22, 0.75, r() > 0.5 ? C.stone : '#8b8e9b', 0, 0.45, 0, undefined, 0.08); g.box(1.66, 0.2, 0.95, C.stoneLight, 0, 1.08, 0, [0, 0, (r() - 0.5) * 0.08], 0.08); if (i % 4 === 0) { g.box(0.16, 2.6, 0.16, C.timberDark, 0, 2.1, 0); g.ball(0.17, C.gold, 0, 3.5, 0); both([0.08, 3.3, 0], [0.08, 2.4, 0], [1.25, 2.85, 0]); } });
    }
    for (const q of GATES.filter((v) => v.hamlet === k)) g.at(q.x, height(q.x, q.z), q.z, q.rot, () => c.at(q.x, height(q.x, q.z), q.z, q.rot, () => {
      for (const s of [-1, 1]) { g.box(1.2, 1.5, 1.2, C.stone, s * 3.1, 0.6, 0, undefined, 0.08); g.box(0.45, 5, 0.45, C.timber, s * 3.1, 2.9, 0); g.box(0.24, 1.7, 0.24, C.timberDark, s * 2.5, 4.5, 0, [0, 0, s * 0.75]); }
      g.box(7.6, 0.42, 0.5, C.timber, 0, 5.3, 0); for (const s of [-1, 1]) g.box(7.9, 0.16, 1.1, C.tile, 0, 5.85, s * 0.42, [s * 0.6, 0, 0]);
      for (const s of [-1, 1]) for (const f of [0.32, -0.32]) { const x = s * 1.7; both([x - 0.75, 5.1, f], [x - 0.75, 3.5, f], [x + 0.75, 5.1, f]); both([x + 0.75, 5.1, f], [x - 0.75, 3.5, f], [x + 0.75, 3.5, f], 0.96); both([x - 0.75, 3.5, f], [x, 2.9, f], [x + 0.75, 3.5, f], 0.94); }
    }));
    // Strings of pennants from the flagpole to short posts around the square.
    const y0 = height(h.x, h.z); for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.52, x = h.x + Math.cos(a) * 8.4, z = h.z + Math.sin(a) * 8.4; if (bank({ x, z }) < 1.5 || GATES.some((q) => q.hamlet === k && Math.abs(Math.atan2(Math.sin(a - Math.atan2(q.z - h.z, q.x - h.x)), Math.cos(a - Math.atan2(q.z - h.z, q.x - h.x)))) < 0.32)) continue; const y1 = height(x, z);
      g.at(x, y1, z, 0, () => { g.box(0.2, 3.9, 0.2, C.timberDark, 0, 1.9, 0); g.ball(0.18, C.gold, 0, 3.95, 0); });
      const m = 9, at = (t: number) => [h.x + (x - h.x) * t, y0 + 5.6 + (y1 + 3.7 - y0 - 5.6) * t - Math.sin(t * Math.PI) * 0.9, h.z + (z - h.z) * t];
      for (let j = 0; j < m; j++) { const p = at((j + 0.1) / m), q = at((j + 0.72) / m), o = at((j + 0.41) / m); both(p, [o[0], o[1] - 0.62, o[2]], q, j % 2 ? 0.8 : 1.05); }
    }
    const wall = new THREE.Mesh(g.ground(0.66, 1.6).build(), solidMat()); wall.castShadow = wall.receiveShadow = true;
    const mat = duskify(new THREE.MeshLambertMaterial({ vertexColors: true, color: '#e6dcc8', side: THREE.DoubleSide })); cloth.push(mat); const m = new THREE.Mesh(c.build(), mat); m.castShadow = true; group.add(wall, m);
  });
  return { group, cloth };
}

export function buildBuildings(): Built {
  const out: Built = { group: new THREE.Group(), flames: [], chimneys: [], glows: [], wheels: [], banners: [], lampHeads: [] };
  castle(out, 0); castle(out, 1);
  for (let part = 0; part < 2; part++) {
    const g = new Geo(40 + part), l = new Geo(2);
    HOUSES.slice(part * 11, part * 11 + 11).forEach((h, i) => house(out, g, l, h, i));
    props(out, g, part);
    const m = new THREE.Mesh(g.ground(0.62, 2.6).build(), solidMat()); m.castShadow = m.receiveShadow = true; out.group.add(m, new THREE.Mesh(l.build(), glowMat()));
  }
  // Lamps: post and lantern. Heads are separate so that they can go out.
  const post = new Geo(6);
  LAMPS.forEach((p, i) => {
    const y = height(p.x, p.z);
    post.at(p.x, y, p.z, i * 1.3, () => { post.box(0.24, 3.5, 0.24, C.timberDark, 0, 1.75, 0); post.box(1.2, 0.18, 0.18, C.timberDark, 0.45, 3.35, 0); post.box(0.7, 0.14, 0.14, C.timberDark, 0.3, 2.95, 0, [0, 0, 0.8]); post.box(0.62, 0.12, 0.62, '#2a2733', 0.95, 3.05, 0); post.box(0.5, 0.1, 0.5, '#2a2733', 0.95, 2.35, 0); });
    const h = new THREE.Mesh(new Geo(i).box(0.42, 0.6, 0.42, '#ffcf7d', 0, 0, 0, undefined, 0).build(), glowMat());
    h.position.set(p.x + Math.cos(i * 1.3) * 0.95, y + 2.7, p.z - Math.sin(i * 1.3) * 0.95); out.group.add(h); out.lampHeads.push(h);
    out.glows.push({ x: h.position.x, y: 0, z: h.position.z, r: 4.2, color: '#ffae58', k: 0.6, lamp: i });
  });
  const pm = new THREE.Mesh(post.build(), solidMat()); pm.castShadow = true; out.group.add(pm);
  return out;
}
