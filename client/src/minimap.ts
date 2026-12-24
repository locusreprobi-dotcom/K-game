import { CASTLES, FORESTS, H, HAMLETS, HOUSES, ROADS, W, bank, onBridge } from '../../shared/map.ts';

/** Paints the static valley, for the small map and the end screen. */
export function drawValley(c: HTMLCanvasElement, w: number) {
  c.width = w; c.height = Math.round((w * H) / W); const x = c.getContext('2d')!, k = w / W, X = (v: number) => (v + W / 2) * k, Z = (v: number) => (v + H / 2) * k;
  x.fillStyle = '#33483f'; x.fillRect(0, 0, c.width, c.height);
  x.fillStyle = '#263b36'; for (const f of FORESTS) { x.beginPath(); x.arc(X(f.x), Z(f.z), f.r * k, 0, 7); x.fill(); }
  const img = x.getImageData(0, 0, c.width, c.height); for (let j = 0; j < c.height; j++) for (let i = 0; i < c.width; i++) { const p = { x: i / k - W / 2, z: j / k - H / 2 }; if (bank(p) < 0) { const n = (j * c.width + i) * 4, b = onBridge(p); img.data.set(b ? [122, 88, 74, 255] : [72, 98, 150, 255], n); } } x.putImageData(img, 0, 0);
  x.strokeStyle = '#8a6f55'; x.lineWidth = 2.4 * k; x.lineJoin = 'round'; for (const r of ROADS) { x.beginPath(); r.forEach((p, i) => { const over = bank(p) < 1.5; if (i && !over) x.lineTo(X(p.x), Z(p.z)); else x.moveTo(X(p.x), Z(p.z)); }); x.stroke(); }
  x.fillStyle = '#b08a5a'; for (const h of HOUSES) { x.save(); x.translate(X(h.x), Z(h.z)); x.rotate(-h.rot); x.fillRect((-h.w / 2) * k, (-h.d / 2) * k, h.w * k, h.d * k); x.restore(); }
  CASTLES.forEach((q, i) => { x.save(); x.translate(X(q.x), Z(q.z)); x.rotate(-q.rot); x.fillStyle = '#8b8ba0'; x.fillRect(-10 * k, -10 * k, 20 * k, 20 * k); x.fillStyle = i ? '#d8323c' : '#2f6fe0'; x.fillRect(-5 * k, -8.500 * k, 10 * k, 7 * k); x.restore(); });
  return { X, Z, k };
}
export const HAMLET_AT = HAMLETS;
