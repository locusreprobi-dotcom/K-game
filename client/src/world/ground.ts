import * as THREE from 'three';
import { MAP, GRANARIES, ROCKS, ISLE, CASTLES, CASTLE_SCALE, FORESTS, HAMLETS, HOMES, HOME_R, HOUSES, ROADS, RUINS, FIELDS, VILLAGE_R, bank, biomeAt } from '../../../shared/map.ts';
import { GROUND, rng } from './geo.ts';
import { SAND, shore } from './coast.ts';
import { GROVE, LAND } from './theme.ts';

/** The painted ground: soft grass, winding paths and shade under everything that stands on it. */
export const groundTexture: { value: THREE.Texture | null } = { value: null };

export function paintGround(trees: { x: number; z: number; s: number }[]) {
  const AREA = (GROUND.x * (GROUND.n + GROUND.s)) / (232 * 366);
  // As sharp as the graphics card allows.
  const K = Math.min(9, 4096 / (2 * GROUND.x)), c = document.createElement('canvas'); c.width = 2 * GROUND.x * K; c.height = (GROUND.n + GROUND.s) * K;
  const x = c.getContext('2d')!, r = rng(21); x.scale(K, K); x.translate(GROUND.x, GROUND.n); x.lineCap = x.lineJoin = 'round';
  const blob = (px: number, pz: number, rad: number, col: string, a: number, sq = 1) => { x.save(); x.translate(px, pz); x.scale(1, sq); const g = x.createRadialGradient(0, 0, 0, 0, 0, rad); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(0.55, `rgba(${col},${a * 0.6})`); g.addColorStop(1, `rgba(${col},0)`); x.fillStyle = g; x.fillRect(-rad, -rad, rad * 2, rad * 2); x.restore(); };
  // Regions first, on a small canvas: scaling it up softens the borders.
  const lc = document.createElement('canvas'), st = 2.5; lc.width = Math.ceil((2 * GROUND.x) / st); lc.height = Math.ceil((GROUND.n + GROUND.s) / st); const lx = lc.getContext('2d')!;
  for (let j = 0; j < lc.height; j++) for (let i = 0; i < lc.width; i++) { const gx = (i + 0.5) * st - GROUND.x, gz = (j + 0.5) * st - GROUND.n, b = biomeAt({ x: gx, z: gz }), sh = shore(gx, gz); lx.fillStyle = sh < 1 ? '#b59f74' : sh < 8 ? SAND[b] : LAND[b].ground; lx.fillRect(i, j, 1, 1); }
  x.imageSmoothingQuality = 'high'; x.drawImage(lc, -GROUND.x, -GROUND.n, 2 * GROUND.x, GROUND.n + GROUND.s);
  for (let i = 0; i < AREA * 5600; i++) { const px = (r() - 0.5) * 2 * GROUND.x, pz = r() * (GROUND.n + GROUND.s) - GROUND.n, l = LAND[biomeAt({ x: px, z: pz })]; if (shore(px, pz) < 11) continue; blob(px, pz, 2 + r() * 8, l.spots[r() < 0.5 ? 0 : 1], 0.16 + r() * 0.26, 0.5 + r() * 0.45); }
  // Wind ripples on sand, cracks and puddles in the swamp, blue hollows in the snow.
  for (let i = 0; i < AREA * 8000; i++) {
    const px = (r() - 0.5) * 2 * GROUND.x, pz = r() * (GROUND.n + GROUND.s) - GROUND.n, b = biomeAt({ x: px, z: pz }); if (shore(px, pz) < 10) continue;
    if (b === 'desert') { x.strokeStyle = r() > 0.5 ? 'rgba(255,232,180,.4)' : 'rgba(160,112,66,.28)'; x.lineWidth = 0.22; x.beginPath(); x.moveTo(px, pz); x.bezierCurveTo(px + 1.6, pz - 0.7, px + 3, pz + 0.7, px + 4.6, pz); x.stroke(); }
    else if (b === 'swamp' && i % 5 === 0 && bank({ x: px, z: pz }) > 2) { const a = 0.7 + r() * 1.9; x.fillStyle = 'rgba(38,58,60,.75)'; x.beginPath(); x.ellipse(px, pz, a, a * 0.6, r(), 0, 7); x.fill(); x.fillStyle = 'rgba(122,170,160,.35)'; x.beginPath(); x.ellipse(px - a * 0.15, pz - a * 0.12, a * 0.6, a * 0.25, 0, 0, 7); x.fill(); }
    else if (b === 'snow' && i % 2) { x.strokeStyle = r() > 0.5 ? 'rgba(255,255,255,.6)' : 'rgba(150,178,212,.3)'; x.lineWidth = 0.3; x.beginPath(); x.moveTo(px, pz); x.quadraticCurveTo(px + 1.5, pz - 0.5, px + 3, pz + 0.1); x.stroke(); }
  }
  for (const f of FORESTS) { blob(f.x, f.z, f.r * 1.45, GROVE[f.grove].ground, 0.95); blob(f.x, f.z, f.r * 1.1, '40,60,48', f.grove === 'dead' ? 0.4 : 0.2); }
  // Short dabs in every direction. Long flat strokes looked like scratches.
  for (let i = 0; i < AREA * 16000; i++) { const px = (r() - 0.5) * 2 * GROUND.x, pz = r() * (GROUND.n + GROUND.s) - GROUND.n, l = LAND[biomeAt({ x: px, z: pz })]; if (shore(px, pz) < 9) continue; x.fillStyle = `rgba(${l.spots[i % 2]},${0.1 + r() * 0.14})`; x.beginPath(); x.ellipse(px, pz, 0.25 + r() * 0.9, 0.18 + r() * 0.45, r() * 3.14, 0, 7); x.fill(); }

  const trace = (p: { x: number; z: number }[], off = 0, wob = 0) => { x.beginPath(); p.forEach((q, i) => { const n = p[Math.min(p.length - 1, i + 1)], b = p[Math.max(0, i - 1)], L = Math.hypot(n.x - b.x, n.z - b.z) || 1, o = off + (wob ? (r() - 0.5) * wob : 0), px = q.x - ((n.z - b.z) / L) * o, pz = q.z + ((n.x - b.x) / L) * o; if (i) x.lineTo(px, pz); else x.moveTo(px, pz); }); x.stroke(); };
  const roads = (col: string, w: number, off = 0, wob = 0) => { x.strokeStyle = col; x.lineWidth = w; for (const p of ROADS) trace(p, off, wob); };
  // In the open realm people only trod the grass a little; the valley has real roads.
  const trod = MAP === 'realm'; if (trod) { x.filter = 'blur(5px)'; roads('rgba(122,98,66,.2)', 2.6, 0, 0.5); x.filter = 'none'; for (const o of [-0.55, 0.55]) roads('rgba(112,88,60,.13)', 0.4, o, 0.25); } else { x.filter = 'blur(7px)'; roads('rgba(70,64,44,.34)', 6.4); x.filter = 'none'; }
  const round = (rad: number, col: string) => { if (MAP === 'realm') return; x.fillStyle = col; for (const [h, k] of [...HOMES.map((q) => [q, 1.7] as const)]) { x.beginPath(); for (let i = 0; i <= 30; i++) { const a = (i / 30) * Math.PI * 2, d = rad * k * (0.95 + ((i * 7) % 5) * 0.025); x.lineTo(h.x + Math.cos(a) * d, h.z + Math.sin(a) * d * 0.95); } x.fill(); } };
  const yard = (g: number, col: string) => { x.fillStyle = col; for (const q of CASTLES) { if (MAP === 'realm') { x.beginPath(); for (let i = 0; i <= 40; i++) { const a = (i / 40) * Math.PI * 2, d = g * 1.55 * (0.95 + ((i * 7) % 5) * 0.022); x.lineTo(q.x + Math.cos(a) * d, q.z + (q.rot ? -1 : 1) * 0.6 + Math.sin(a) * d); } x.fill(); continue; } x.save(); x.translate(q.x, q.z); x.rotate(-q.rot); x.scale(CASTLE_SCALE, CASTLE_SCALE); x.fillRect(-g, -g, 2 * g, 2 * g); x.restore(); } };
  for (const h of HOMES) { blob(h.x, h.z, HOME_R + 3, '196,190,120', 0.5); }
  // Each village stands on its own trodden ground, so that its edge is plain to see.
  HAMLETS.forEach((h, k) => { const R = VILLAGE_R[k]; const ring = (rad: number, col: string) => { x.fillStyle = col; x.beginPath(); for (let i = 0; i <= 60; i++) { const a = (i / 60) * Math.PI * 2, d = rad * (0.985 + ((i * 7) % 5) * 0.008); x.lineTo(h.x + Math.cos(a) * d, h.z + Math.sin(a) * d); } x.fill(); }; if (k === ISLE) { ring(R - 1.5, '#9a8f5c'); ring(R - 2.4, '#a99a66'); } else { ring(R, '#8d8257'); ring(R - 0.8, '#a59763'); } ring(9.2, '#a78c62'); ring(8.6, '#bda077'); for (let i = 0; i < 240; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 8.3; x.fillStyle = r() > 0.5 ? 'rgba(226,202,160,.5)' : 'rgba(122,100,78,.32)'; x.beginPath(); x.ellipse(h.x + Math.cos(a) * d, h.z + Math.sin(a) * d, 0.34 + r() * 0.3, 0.26 + r() * 0.2, r() * 3, 0, 7); x.fill(); } });
  const solid = (col: string, w: number, off = 0, wob = 0) => { if (!trod) roads(col, w, off, wob); };
  solid('#8a6d4c', 5, 0, 0.25); round(6, '#8a6d4c'); yard(9.6, '#8f7a5e'); solid('#a98760', 4.3, 0, 0.3); round(5.6, '#a98760'); yard(9, '#a08a68'); solid('#c09c70', 3.4, 0, 0.35); round(4.8, '#c09c70');
  // Wheat fields in ploughed rows, and trodden earth around the mines and ruins.
  for (const q of FIELDS) {
    x.save(); x.translate(q.x, q.z); x.rotate(-q.rot); const w = q.w / 2, d = q.d / 2; x.filter = 'blur(6px)'; x.fillStyle = 'rgba(96,72,44,.55)'; x.fillRect(-w - 1.4, -d - 1.4, q.w + 2.8, q.d + 2.8); x.filter = 'none';
    x.fillStyle = '#8f6d44'; x.fillRect(-w - 0.6, -d - 0.6, q.w + 1.2, q.d + 1.2); for (let i = 0; i * 1.25 < q.d; i++) { x.fillStyle = '#b98f50'; x.fillRect(-w, -d + i * 1.25, q.w, 0.72); x.fillStyle = 'rgba(70,46,28,.45)'; x.fillRect(-w, -d + i * 1.25 + 0.78, q.w, 0.34); } x.restore();
  }
  for (const q of RUINS) { blob(q.x, q.z, 10, '170,166,140', 0.8); x.strokeStyle = 'rgba(150,146,134,.7)'; x.lineWidth = 1.2; x.beginPath(); x.arc(q.x, q.z, 3.4, 0, 7); x.stroke(); }
  for (const [o, col, w] of [[-1.1, 'rgba(226,192,142,.4)', 0.34], [0.9, 'rgba(226,192,142,.36)', 0.4], [0.1, 'rgba(214,180,132,.36)', 0.5], [-0.5, 'rgba(120,92,64,.28)', 0.16], [1.4, 'rgba(120,92,64,.26)', 0.16], [-1.55, 'rgba(120,92,64,.22)', 0.14]] as const) solid(col, w, o, 0.3);
  for (let i = 0; i < (trod ? 0 : 420); i++) { const p = ROADS[i % ROADS.length], q = p[Math.floor(r() * p.length)]; blob(q.x + (r() - 0.5) * 2.4, q.z + (r() - 0.5) * 2.4, 0.4 + r() * 1.1, r() > 0.5 ? '232,204,156' : '130,102,72', 0.2, 0.6); }
  for (const q of CASTLES) { x.save(); x.translate(q.x, q.z); x.rotate(-q.rot); x.scale(CASTLE_SCALE, CASTLE_SCALE); for (let i = 0; i < 90; i++) { x.fillStyle = r() > 0.5 ? 'rgba(160,140,122,.2)' : 'rgba(70,60,62,.2)'; x.fillRect((r() - 0.5) * 16, -1 + r() * 9, 0.7 + r() * 0.7, 0.5 + r() * 0.3); } x.restore(); }
  // Shade.
  for (const t of trees) blob(t.x + 0.5, t.z + 0.1, 2.3 * t.s, '34,52,44', 0.42, 0.85);
  for (const h of HOUSES) { x.save(); x.translate(h.x, h.z); x.rotate(-h.rot); x.filter = 'blur(9px)'; x.fillStyle = 'rgba(44,48,46,.45)'; x.fillRect(-h.w / 2 - 0.9, -h.d / 2 - 0.9, h.w + 1.8, h.d + 1.8); x.filter = 'none'; x.restore(); }
  for (const q of CASTLES) { x.save(); x.translate(q.x, q.z); x.rotate(-q.rot); x.scale(CASTLE_SCALE, CASTLE_SCALE); x.filter = 'blur(12px)'; x.strokeStyle = MAP === 'realm' ? 'rgba(0,0,0,0)' : 'rgba(44,46,52,.5)'; x.lineWidth = 3.4; x.beginPath(); x.moveTo(-2.6, 9.7); x.lineTo(-9.7, 9.7); x.lineTo(-9.7, -9.7); x.lineTo(9.7, -9.7); x.lineTo(9.7, 9.7); x.lineTo(2.6, 9.7); x.stroke(); x.fillStyle = 'rgba(44,46,52,.42)'; x.fillRect(-5.2, -9, 10.4, 8.2); x.filter = 'none'; x.restore(); }
  for (const q of ROCKS) blob(q.x, q.z, 10, '168,168,172', 0.85);
  for (const g of GRANARIES) { x.filter = 'blur(9px)'; x.fillStyle = 'rgba(70,58,44,.5)'; x.fillRect(g.x - 5, g.z - 4.6, 10, 9.2); x.filter = 'none'; }
  groundTexture.value?.dispose(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; groundTexture.value = t;
}
