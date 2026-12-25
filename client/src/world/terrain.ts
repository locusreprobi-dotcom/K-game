import * as THREE from 'three';
import { MAP, GRANARIES, ROCKS, BRIDGES, CASTLES, FIELDS, H, HAMLETS, HOMES, HOUSES, ROADS, VILLAGE_R, W, bank, biomeAt, onBridge } from '../../../shared/map.ts';
import { C, GROUND, Geo, U, VIS_GLSL, duskify, rng, solidMat } from './geo.ts';
import { groundTexture } from './ground.ts';
import { LAND } from './theme.ts';

const hash = (i: number, j: number) => { const n = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return n - Math.floor(n); };
function noise(x: number, z: number) {
  const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, a = f * f * (3 - 2 * f), b = g * g * (3 - 2 * g);
  return (hash(i, j) * (1 - a) + hash(i + 1, j) * a) * (1 - b) + (hash(i, j + 1) * (1 - a) + hash(i + 1, j + 1) * a) * b;
}
const smooth = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Uneven columns of rock, like basalt: every cell has its own edge and height. */
function cliff(x: number, z: number) {
  const s = 4.6, i = Math.floor(x / s), j = Math.floor(z / s); let best = 9, id = 0;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const px = (i + a + 0.15 + hash(i + a, j + b) * 0.7) * s, pz = (j + b + 0.15 + hash(j + b, i + a + 7) * 0.7) * s, d = Math.hypot(px - x, pz - z); if (d < best) { best = d; id = hash(i + a + 3, j + b + 11); } }
  return id;
}
/** How far roads and buildings are, on a coarse grid: the land is level around them. */
const LV = 2; let LW = 0, LH = 0, LEVEL = new Float32Array(0);
function settle() {
  LW = Math.ceil((2 * GROUND.x) / LV) + 1; LH = Math.ceil((GROUND.n + GROUND.s) / LV) + 1; LEVEL = new Float32Array(LW * LH).fill(1);
  const press = (x: number, z: number, r0: number, r1: number) => { for (let j = Math.max(0, Math.floor((z - r1 + GROUND.n) / LV)); j <= Math.min(LH - 1, (z + r1 + GROUND.n) / LV); j++) for (let i = Math.max(0, Math.floor((x - r1 + GROUND.x) / LV)); i <= Math.min(LW - 1, (x + r1 + GROUND.x) / LV); i++) { const v = smooth(r0, r1, Math.hypot(i * LV - GROUND.x - x, j * LV - GROUND.n - z)); if (v < LEVEL[j * LW + i]) LEVEL[j * LW + i] = v; } };
  for (const p of ROADS.flat()) press(p.x, p.z, 3, 17); for (const c of CASTLES) press(c.x, c.z, MAP === 'realm' ? 64 : 17, MAP === 'realm' ? 84 : 30); for (const c of GRANARIES) press(c.x, c.z, 8, 16); for (const c of ROCKS) press(c.x, c.z, 8, 15); for (const h of HOMES) press(h.x, h.z, 15, 25); HAMLETS.forEach((h, i) => press(h.x, h.z, VILLAGE_R[i] + 1, VILLAGE_R[i] + 12)); for (const q of FIELDS) press(q.x, q.z, q.r, q.r + 9); for (const h of HOUSES) press(h.x, h.z, 5, 12);
}
function level(x: number, z: number) {
  const u = Math.max(0, Math.min(LW - 1.001, (x + GROUND.x) / LV)), v = Math.max(0, Math.min(LH - 1.001, (z + GROUND.n) / LV)), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, a = j * LW + i;
  return (LEVEL[a] * (1 - f) + LEVEL[a + 1] * f) * (1 - g) + (LEVEL[a + LW] * (1 - f) + LEVEL[a + LW + 1] * f) * g;
}
/** Hills are higher in the snow and flat in the swamp; the change is gradual. */
function rough(x: number, z: number) { let s = 0; for (const [a, b] of [[0, 0], [9, 0], [-9, 0], [0, 9], [0, -9]]) s += LAND[biomeAt({ x: x + a, z: z + b })].hill; return s / 5; }
/** Ground height: rolling land with level roads and yards, rock walls outside the valley. */
export function height(x: number, z: number): number {
  const p = { x, z }, k = level(x, z); let y = 0;
  if (k > 0.01) { const n = noise(x * 0.042 + 5, z * 0.042), m = noise(x * 0.11, z * 0.11 + 9); y = k * rough(x, z) * (Math.max(0, n - 0.32) * 6.4 + (m - 0.5) * 1.3); }
  const ex = Math.max(0, Math.abs(x) - W / 2 + 2), north = Math.max(0, -z - H / 2 + 2), south = Math.max(0, z - H / 2 + 2), out = Math.max(ex * (1 - smooth(20, 90, z) * 0.75), north);
  if (out > 0) { const id = cliff(x, z); y += (out > 0.8 + id * 5 ? 2.6 + id * 3.2 : 0) + (out > 11 + id * 6 ? 3 + id * 3.5 : 0) + smooth(20, 42, out) * 5; }
  y += smooth(0, 12, south) * (0.5 + noise(x * 0.12, z * 0.12) * 1.4);
  const d = bank(p);
  return THREE.MathUtils.lerp(-2.6, y, smooth(-0.6, 0.75 + Math.min(out, 6) * 0.3, d + (hash(Math.floor(x * 0.7), Math.floor(z * 0.7)) - 0.5) * 0.5));
}
/** Height a unit stands at, bridges included. */
export function standY(x: number, z: number): number {
  const b = onBridge({ x, z }, 0.4);
  return b ? Math.max(height(x, z), 0.35 + 1.15 * (1 - (b.l / (b.b.len / 2 + 0.4)) ** 2)) : height(x, z);
}

export function buildTerrain(): THREE.Object3D {
  settle(); const group = new THREE.Group(), r = rng(3), step = MAP === 'realm' ? 1.5 : 1.25;
  const X = GROUND.x, N = GROUND.n, S = GROUND.s;
  const nx = Math.round((2 * X) / step), nz = Math.round((N + S) / step);
  const px = new Float32Array((nx + 1) * (nz + 1)), py = new Float32Array(px.length), pz = new Float32Array(px.length);
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const k = j * (nx + 1) + i, x = -X + i * step + (r() - 0.5) * 0.55, z = -N + j * step + (r() - 0.5) * 0.55;
    px[k] = x; pz[k] = z; py[k] = height(x, z);
  }
  const col = (h: string) => new THREE.Color(h), rock = ['#a08c86', '#8d7b7c', '#786a72', '#b39d90'].map(col), soil = ['#a07a58', '#8c6a4e', '#785a46', '#b38c66'].map(col);
  // Chunks, so that whatever is off screen costs nothing.
  const chunk = 34, chunks = new Map<string, { p: number[]; c: number[]; k: number[] }>(), out = new THREE.Color();
  const tints = new Map(Object.entries(LAND).map(([n, l]) => [n, new THREE.Color(l.cliff)])), tint = (x: number, z: number) => tints.get(biomeAt({ x, z }))!;
  const face = (a: number, b: number, c: number) => {
    const x = (px[a] + px[b] + px[c]) / 3, z = (pz[a] + pz[b] + pz[c]) / 3, slope = Math.max(py[a], py[b], py[c]) - Math.min(py[a], py[b], py[c]), d = bank({ x, z });
    const river = d < 1.5 && d > -4, k = slope > (river ? 0.42 : Math.abs(x) < W / 2 - 4 && Math.abs(z) < H / 2 - 4 ? 9 : 1.1) || d < -0.3 ? 1 : 0;
    out.copy((river && Math.abs(x) < W / 2 ? soil : rock)[Math.floor(r() * 4)]).multiply(tint(x, z)).multiplyScalar(0.94 + r() * 0.12);
    const key = `${Math.floor((x + 500) / chunk)},${Math.floor((z + 500) / chunk)}`;
    let q = chunks.get(key); if (!q) chunks.set(key, (q = { p: [], c: [], k: [] }));
    for (const n of [a, b, c]) { q.p.push(px[n], py[n], pz[n]); q.c.push(out.r, out.g, out.b); q.k.push(k); }
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
    if ((i + j) % 2) { face(a, c, b); face(b, c, d); } else { face(a, c, d); face(a, d, b); }
  }
  const mat = duskify(new THREE.MeshLambertMaterial({ vertexColors: true }), { ground: groundTexture });
  for (const q of chunks.values()) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(q.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(q.c, 3)); g.setAttribute('aRock', new THREE.Float32BufferAttribute(q.k, 1)); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.matrixAutoUpdate = false; group.add(m);
  }
  group.add(water(), bridges());
  return group;
}

function water() {
  const g0 = new THREE.PlaneGeometry(2 * GROUND.x, GROUND.n + GROUND.s, GROUND.x, (GROUND.n + GROUND.s) / 2).rotateX(-Math.PI / 2).toNonIndexed(), p = g0.attributes.position;
  // Keep only triangles near the river.
  const pos: number[] = [], bk: number[] = [];
  for (let i = 0; i < p.count; i += 3) {
    const t = [0, 1, 2].map((k) => ({ x: p.getX(i + k), z: p.getZ(i + k) + (GROUND.s - GROUND.n) / 2 })), d = t.map(bank);
    if (Math.min(...d) > 2.6) continue;
    t.forEach((q, k) => { pos.push(q.x, 0, q.z); bk.push(d[k]); });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aBank', new THREE.Float32BufferAttribute(bk, 1));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: U, blending: THREE.NoBlending,
    vertexShader: /* glsl */ `attribute float aBank; varying float vB; varying vec3 vW; uniform float uTime;
      void main() { vec3 q = position; float u = 0.8 * q.x - 0.6 * q.z, v = 0.6 * q.x + 0.8 * q.z;
        q.y = -1.25 + sin(u * 0.35 + uTime * 0.9) * 0.05; vB = aBank; vW = q; gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.0); }`,
    fragmentShader: /* glsl */ `varying float vB; varying vec3 vW; ${VIS_GLSL}
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
      void main() { float u = 0.8 * vW.x - 0.6 * vW.z, v = 0.6 * vW.x + 0.8 * vW.z, t = uTime * 0.55;
        // Teal near the shallows, violet where the sky is reflected.
        vec3 teal = mix(vec3(0.075, 0.235, 0.245), vec3(0.035, 0.125, 0.16), uDusk), blue = mix(vec3(0.075, 0.175, 0.265), vec3(0.045, 0.085, 0.165), uDusk), viol = mix(vec3(0.165, 0.215, 0.30), vec3(0.12, 0.085, 0.195), uDusk);
        float w = noise(vec2(u * 0.07 - t * 0.1, v * 0.16));
        vec3 c = mix(blue, viol, smoothstep(-30.0, 75.0, u + (w - 0.5) * 60.0)); c = mix(c, teal, smoothstep(0.45, 0.8, noise(vec2(u * 0.11 - t * 0.15, v * 0.2 + 7.0))) * 0.7);
        float n = noise(vec2(u * 0.16 - t * 0.5, v * 0.75 + noise(vec2(u * 0.12 - t * 0.3, v * 0.3)) * 2.6));
        c *= 0.86 + 0.32 * n; c = mix(c, mix(vec3(0.40, 0.54, 0.55), vec3(0.17, 0.27, 0.35), uDusk), smoothstep(0.70, 0.78, n) * 0.24);
        // Long flowing lines.
        float l = abs(fract(v * 0.42 + noise(vec2(u * 0.1 - t * 0.35, v * 0.25)) * 1.5) - 0.5); c += vec3(0.16, 0.24, 0.31) * smoothstep(0.035, 0.0, l) * smoothstep(0.45, 0.8, noise(vec2(u * 0.2 - t * 0.9, v * 0.6 + 3.0)));
        float shore = -0.22 + sin(u * 0.9 + uTime * 0.8) * 0.1 + noise(vec2(u, v) * 0.8) * 0.25;
        c = mix(c, c * 0.72, smoothstep(-1.6, -0.5, vB)); c += vec3(0.15, 0.23, 0.28) * smoothstep(shore - 0.12, shore, vB) * 0.6;
        // Zero alpha tells the last pass where to draw reflections.
        gl_FragColor = vec4(dusk(c, vW), uPlain);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  m.frustumCulled = false;
  return m;
}

function bridges() {
  const g = new Geo(8);
  for (const b of BRIDGES) g.at(b.x, 0, b.z, b.rot, () => {
    const n = 15, L = b.len + 0.8, y = (l: number) => 0.28 + 1.15 * (1 - (l / (L / 2)) ** 2);
    for (let i = 0; i < n; i++) {
      const l = -L / 2 + (L * (i + 0.5)) / n, tilt = Math.atan((-2 * 1.15 * l) / (L / 2) ** 2);
      g.box(b.w, 0.2, L / n - 0.07, C.timber, 0, y(l), l, [-tilt, 0, 0], 0.12);
    }
    for (const s of [-1, 1]) {
      for (let i = 0; i <= 6; i++) { const l = -L / 2 + 0.3 + ((L - 0.6) * i) / 6; g.box(0.26, 1.35, 0.26, C.timberDark, s * (b.w / 2 - 0.1), y(l) + 0.6, l); }
      for (let i = 0; i < 6; i++) {
        const a = -L / 2 + 0.3 + ((L - 0.6) * i) / 6, c = a + (L - 0.6) / 6, t = Math.atan2(y(c) - y(a), c - a);
        for (const h of [1.12, 0.62]) g.box(0.16, 0.17, (c - a) * 1.06, C.timber, s * (b.w / 2 - 0.1), (y(a) + y(c)) / 2 + h, (a + c) / 2, [-t, 0, 0]);
      }
      for (const l of [-3.2, 3.2]) g.box(0.42, 3.4, 0.42, C.timberDark, s * (b.w / 2 - 0.4), -0.9, l);
    }
  });
  const m = new THREE.Mesh(g.build(), solidMat()); m.castShadow = m.receiveShadow = true;
  return m;
}
