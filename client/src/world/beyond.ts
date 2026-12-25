import * as THREE from 'three';
import { bank, biomeAt, type Biome } from '../../../shared/map.ts';
import { GROUND, Geo, duskify, rng } from './geo.ts';
import { height } from './terrain.ts';
import { LAND } from './theme.ts';

const hash = (i: number, j: number) => { const n = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return n - Math.floor(n); };
function noise(x: number, z: number) { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g); return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b; }
const smooth = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** How far the painted land reaches, and how far the country around it goes on. */
const REACH = 620, LEAF: Record<Biome, [string, string, boolean]> = { meadow: ['#4f7a48', '#5f8a4c', false], autumn: ['#b5713a', '#c99442', false], blossom: ['#c98ba4', '#6d9152', false], snow: ['#5f8480', '#dfe8f0', true], desert: ['#8f9450', '#a99a58', false], swamp: ['#4c6246', '#5c7050', true], heath: ['#4c7058', '#6c7a5e', true] };

/** Metres outside the drawn land, negative inside. */
const outside = (x: number, z: number) => { const dx = Math.max(Math.abs(x) - GROUND.x, 0), dz = Math.max(z - GROUND.s, -GROUND.n - z, 0); return dx || dz ? Math.hypot(dx, dz) : Math.max(Math.abs(x) - GROUND.x, z - GROUND.s, -GROUND.n - z); };
/** Rolling country that rises to mountains. The south stays low, because the camera looks from there. */
function rise(x: number, z: number): number {
  const d = outside(x, z), cx = Math.max(-GROUND.x + 1, Math.min(GROUND.x - 1, x)), cz = Math.max(-GROUND.n + 1, Math.min(GROUND.s - 1, z)), edge = height(cx, cz); if (d <= 0) return edge - 3;
  const south = smooth(-60, 160, z), hill = noise(x * 0.014 + 3, z * 0.014 + 8) * 26 + noise(x * 0.04, z * 0.04) * 8, ridge = 1 - Math.abs(noise(x * 0.0085 + 40, z * 0.0085 + 11) * 2 - 1), peak = smooth(110, 330, d) * (ridge ** 2 * 135 + 25);
  const y = edge + (hill + peak - edge) * smooth(0, 60, d) * (1 - south * 0.72), b = bank({ x, z }) - 4; return y + (-4 - y) * (1 - smooth(0, 34, b));
}
/** What lies past the cliffs: hills, woods, the river going on, and mountains on the horizon. Nobody can go there. */
export function buildBeyond(): THREE.Group {
  const group = new THREE.Group(), r = rng(99), step = 9, n = Math.ceil((REACH * 2) / step), at = (i: number) => -REACH + i * step, pos: number[] = [], col: number[] = [], c = new THREE.Color(), rock = new THREE.Color('#8d8690'), snow = new THREE.Color('#eef3f9'), water = new THREE.Color('#4f8fb4'), tones = new Map(Object.entries(LAND).map(([k, l]) => [k, new THREE.Color(l.ground).multiplyScalar(0.92)]));
  const px = new Float32Array((n + 1) ** 2), py = new Float32Array(px.length), pz = new Float32Array(px.length); for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const k = j * (n + 1) + i; px[k] = at(i) + (r() - 0.5) * 4; pz[k] = at(j) + (r() - 0.5) * 4; py[k] = rise(px[k], pz[k]); }
  const face = (a: number, b: number, d: number) => {
    const x = (px[a] + px[b] + px[d]) / 3, z = (pz[a] + pz[b] + pz[d]) / 3, y = (py[a] + py[b] + py[d]) / 3; if (outside(x, z) < -10 || Math.hypot(x, z) > REACH) return; const steep = Math.max(py[a], py[b], py[d]) - Math.min(py[a], py[b], py[d]), land = biomeAt({ x, z });
    if (bank({ x, z }) < 2) c.copy(water); else { c.copy(tones.get(land)!); c.lerp(rock, Math.max(smooth(4, 9, steep) * 0.75, smooth(40, 80, y) * 0.8)); if (y > 84 + hash(a, b) * 18) c.copy(snow); c.multiplyScalar(0.93 + hash(b, d) * 0.14); }
    for (const k of [a, b, d]) { pos.push(px[k], py[k], pz[k]); col.push(c.r, c.g, c.b); }
  };
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, d = a + n + 1, e = d + 1; if ((i + j) % 2) { face(a, d, b); face(b, d, e); } else { face(a, d, e); face(a, e, b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); const mat = duskify(new THREE.MeshLambertMaterial({ vertexColors: true })), m = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; group.add(m);
  // Woods of simple trees, thick near the cliffs and thinner farther away.
  const kinds = [new Geo(1).cone(2.1, 4.6, 6, '#ffffff', 0, 3.2, 0).cone(1.5, 3.4, 6, '#ffffff', 0, 5.6, 0), new Geo(2).lump(2.4, '#ffffff', 0, 3.4, 0, 0.16, 1, 0.9, 0.05, true).cyl(0.3, 0.4, 2, 5, '#6a5040', 0, 1, 0)].map((q) => q.build()), list: [THREE.Matrix4[], THREE.Color[]][] = [[[], []], [[], []]], o = new THREE.Object3D();
  for (let i = 0; i < 9000 && list[0][0].length + list[1][0].length < 2300; i++) { const a = r() * 6.283, d = 215 + r() * 260, x = Math.cos(a) * d * 1.25, z = Math.sin(a) * d, q = outside(x, z); if (q < 3 || q > 190 || bank({ x, z }) < 10 || noise(x * 0.03 + 9, z * 0.03) < 0.42) continue; const land = biomeAt({ x, z }), l = LEAF[land]; if (land === 'desert' && r() > 0.25) continue; const y = rise(x, z); if (y > 62) continue; const s = 0.9 + r() * 0.8; o.position.set(x, y - 0.6, z); o.rotation.y = r() * 6; o.scale.set(s, s * (0.9 + r() * 0.3), s); o.updateMatrix(); const k = l[2] ? 0 : 1; list[k][0].push(o.matrix.clone()); list[k][1].push(new THREE.Color(l[r() > 0.5 ? 0 : 1]).multiplyScalar(0.85 + r() * 0.25)); }
  list.forEach(([ms, cs], k) => { const t = new THREE.InstancedMesh(kinds[k], mat, Math.max(1, ms.length)); t.count = ms.length; ms.forEach((q, i) => { t.setMatrixAt(i, q); t.setColorAt(i, cs[i]); }); t.frustumCulled = false; group.add(t); });
  return group;
}
