import * as THREE from 'three';
import { CASTLES, FORESTS, HAMLETS, HOUSES, ROADS } from '../../../shared/map.ts';
import { GROUND, rng } from './geo.ts';

/** The painted ground: soft grass, winding paths and shade under everything that stands on it. */
export const groundTexture: { value: THREE.Texture | null } = { value: null };

export function paintGround(trees: { x: number; z: number; s: number }[]) {
  const K = 12, c = document.createElement('canvas'); c.width = 2 * GROUND.x * K; c.height = (GROUND.n + GROUND.s) * K;
  const x = c.getContext('2d')!, r = rng(21); x.scale(K, K); x.translate(GROUND.x, GROUND.n); x.lineCap = x.lineJoin = 'round';
  const blob = (px: number, pz: number, rad: number, col: string, a: number, sq = 1) => { x.save(); x.translate(px, pz); x.scale(1, sq); const g = x.createRadialGradient(0, 0, 0, 0, 0, rad); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(0.55, `rgba(${col},${a * 0.6})`); g.addColorStop(1, `rgba(${col},0)`); x.fillStyle = g; x.fillRect(-rad, -rad, rad * 2, rad * 2); x.restore(); };
  x.fillStyle = '#4d6a53'; x.fillRect(-GROUND.x, -GROUND.n, 2 * GROUND.x, GROUND.n + GROUND.s);
  for (let i = 0; i < 1500; i++) { const t = r(); blob((r() - 0.5) * 2 * GROUND.x, r() * (GROUND.n + GROUND.s) - GROUND.n, 3 + r() * 9, t < 0.45 ? '104,134,86' : t < 0.8 ? '38,66,66' : '92,92,120', 0.1 + r() * 0.14, 0.55 + r() * 0.4); }
  for (const f of FORESTS) blob(f.x, f.z, f.r * 1.35, '28,54,54', 0.6);
  // Broad flat brush marks, barely visible.
  for (let i = 0; i < 2600; i++) { const px = (r() - 0.5) * 2 * GROUND.x, pz = r() * (GROUND.n + GROUND.s) - GROUND.n, a = r() * 0.8 - 0.4, l = 0.8 + r() * 2.6; x.strokeStyle = r() > 0.5 ? 'rgba(126,156,98,.10)' : 'rgba(30,54,56,.12)'; x.lineWidth = 0.15 + r() * 0.3; x.beginPath(); x.moveTo(px, pz); x.quadraticCurveTo(px + l / 2, pz + a, px + l, pz + a * 0.4); x.stroke(); }

  const trace = (p: { x: number; z: number }[], off = 0, wob = 0) => { x.beginPath(); p.forEach((q, i) => { const n = p[Math.min(p.length - 1, i + 1)], b = p[Math.max(0, i - 1)], L = Math.hypot(n.x - b.x, n.z - b.z) || 1, o = off + (wob ? (r() - 0.5) * wob : 0), px = q.x - ((n.z - b.z) / L) * o, pz = q.z + ((n.x - b.x) / L) * o; if (i) x.lineTo(px, pz); else x.moveTo(px, pz); }); x.stroke(); };
  const roads = (col: string, w: number, off = 0, wob = 0) => { x.strokeStyle = col; x.lineWidth = w; for (const p of ROADS) trace(p, off, wob); };
  x.filter = 'blur(7px)'; roads('rgba(40,40,44,.42)', 5.6); x.filter = 'none';
  const round = (rad: number, col: string) => { x.fillStyle = col; for (const h of HAMLETS) { x.beginPath(); for (let i = 0; i <= 26; i++) { const a = (i / 26) * Math.PI * 2, d = rad * (0.93 + ((i * 7) % 5) * 0.03); x.lineTo(h.x + Math.cos(a) * d, h.z + Math.sin(a) * d * 0.95); } x.fill(); } };
  const yard = (g: number, col: string) => { x.fillStyle = col; for (const q of CASTLES) { x.save(); x.translate(q.x, q.z); x.rotate(-q.rot); x.fillRect(-g, -g, 2 * g, 2 * g); x.restore(); } };
  roads('#705b4c', 4.5, 0, 0.25); round(5.2, '#6b574d'); yard(9.6, '#6f5d54'); roads('#8a7058', 3.9, 0, 0.3); round(4.8, '#8a7058'); yard(9, '#7d6a5c'); roads('#997d62', 3.1, 0, 0.35); round(4.1, '#997d62');
  for (const [o, col, w] of [[-1.1, 'rgba(176,146,116,.38)', 0.34], [0.9, 'rgba(176,146,116,.34)', 0.4], [0.1, 'rgba(160,132,106,.35)', 0.5], [-0.5, 'rgba(92,72,62,.28)', 0.16], [1.4, 'rgba(92,72,62,.26)', 0.16], [-1.55, 'rgba(92,72,62,.22)', 0.14]] as const) roads(col, w, o, 0.3);
  for (let i = 0; i < 260; i++) { const p = ROADS[i % ROADS.length], q = p[Math.floor(r() * p.length)]; blob(q.x + (r() - 0.5) * 2.4, q.z + (r() - 0.5) * 2.4, 0.4 + r() * 1.1, r() > 0.5 ? '184,154,122' : '88,70,62', 0.2, 0.6); }
  for (const q of CASTLES) { x.save(); x.translate(q.x, q.z); x.rotate(-q.rot); for (let i = 0; i < 90; i++) { x.fillStyle = r() > 0.5 ? 'rgba(160,140,122,.2)' : 'rgba(70,60,62,.2)'; x.fillRect((r() - 0.5) * 16, -1 + r() * 9, 0.7 + r() * 0.7, 0.5 + r() * 0.3); } x.restore(); }
  // Shade.
  for (const t of trees) blob(t.x + 0.5, t.z + 0.1, 2.5 * t.s, '18,30,44', 0.5, 0.85);
  for (const h of HOUSES) { x.save(); x.translate(h.x, h.z); x.rotate(-h.rot); x.filter = 'blur(9px)'; x.fillStyle = 'rgba(20,24,40,.55)'; x.fillRect(-h.w / 2 - 0.9, -h.d / 2 - 0.9, h.w + 1.8, h.d + 1.8); x.filter = 'none'; x.restore(); }
  for (const q of CASTLES) { x.save(); x.translate(q.x, q.z); x.rotate(-q.rot); x.filter = 'blur(12px)'; x.strokeStyle = 'rgba(20,24,42,.6)'; x.lineWidth = 3.4; x.beginPath(); x.moveTo(-2.6, 9.7); x.lineTo(-9.7, 9.7); x.lineTo(-9.7, -9.7); x.lineTo(9.7, -9.7); x.lineTo(9.7, 9.7); x.lineTo(2.6, 9.7); x.stroke(); x.fillStyle = 'rgba(20,24,42,.5)'; x.fillRect(-5.2, -9, 10.4, 8.2); x.filter = 'none'; x.restore(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; groundTexture.value = t;
}
