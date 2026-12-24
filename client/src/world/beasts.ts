import * as THREE from 'three';
import { FORESTS, H, W, bank, biomeAt, dist, roadDist, solid, type Biome } from '../../../shared/map.ts';
import type { Blow, Goods, Mode, P, Role, Side } from '../../../shared/types.ts';
import { crowd } from './crowd.ts';
import { C, Geo, rng } from './geo.ts';
import { height } from './terrain.ts';

/** Creatures that belong to nobody. `crowd` draws them with its third, neutral material. */
export const WILD = 2 as unknown as Side;
const cache = new Map<string, THREE.BufferGeometry>(), geo = (k: string, f: () => Geo) => { let g = cache.get(k); if (!g) cache.set(k, (g = f().build())); return g; };
const part = (g: THREE.BufferGeometry, to: THREE.Object3D, x = 0, y = 0, z = 0) => { const m = new THREE.Object3D(); m.userData.geo = g; m.position.set(x, y, z); to.add(m); return m; };

type Fur = { fur: string; back: string; belly: string; eye: string };
const COAT: Record<Biome, Fur> = {
  meadow: { fur: '#7d8190', back: '#565a6a', belly: '#c4c4c8', eye: '#ffd24a' }, autumn: { fur: '#8a7a70', back: '#5c4c48', belly: '#cdbfae', eye: '#ffd24a' }, blossom: { fur: '#7d8190', back: '#565a6a', belly: '#c4c4c8', eye: '#ffd24a' },
  snow: { fur: '#e9eef6', back: '#b8c6d8', belly: '#ffffff', eye: '#5ad0ff' }, desert: { fur: '#d9a868', back: '#a87440', belly: '#f0dcb4', eye: '#ff7a3a' }, swamp: { fur: '#5f6e58', back: '#3e4a40', belly: '#93a07c', eye: '#b6ff5a' },
};
const wolfBody = (c: Fur) => { const g = new Geo(5); g.lump(0.5, c.fur, 0, 1.05, 0.42, 0.06, 1, 0.95).lump(0.42, c.fur, 0, 1.0, -0.35, 0.06, 1, 0.9); g.box(0.62, 0.55, 1.1, c.fur, 0, 1.02, 0); g.box(0.4, 0.2, 1.7, c.back, 0, 1.4, 0, [0.06, 0, 0]); for (let i = 0; i < 4; i++) g.cone(0.17, 0.42, 4, c.back, 0, 1.55 - i * 0.05, 0.6 - i * 0.32, [-0.7, 0, 0]); g.box(0.4, 0.2, 1.1, c.belly, 0, 0.72, 0.05); g.cone(0.17, 1.0, 5, c.back, 0, 1.18, -1.18, [-2.1, 0, 0]); g.cone(0.1, 0.35, 5, c.belly, 0, 0.95, -1.62, [-2.1, 0, 0]); return g; };
const wolfHead = (c: Fur) => { const g = new Geo(6); g.lump(0.36, c.fur, 0, 0.1, 0.18, 0.05, 1, 0.95); g.box(0.3, 0.24, 0.5, c.belly, 0, 0, 0.55); g.box(0.24, 0.1, 0.5, c.fur, 0, 0.15, 0.56); g.ball(0.08, '#1d1a24', 0, 0.12, 0.83); for (const k of [-1, 1]) { g.cone(0.13, 0.38, 4, c.back, k * 0.2, 0.5, 0.05, [-0.1, 0, k * -0.12]); g.box(0.09, 0.07, 0.05, c.eye, k * 0.16, 0.2, 0.5); g.cone(0.035, 0.12, 4, '#ffffff', k * 0.09, -0.13, 0.76, [Math.PI, 0, 0]); } return g; };
const paw = (c: Fur) => new Geo(7).box(0.17, 0.72, 0.2, c.fur, 0, -0.34, 0).box(0.2, 0.13, 0.3, c.belly, 0, -0.68, 0.05);

type Hide = { skin: string; dark: string; light: string; moss: string; eye: string };
const HIDE: Record<Biome, Hide> = {
  meadow: { skin: '#8b8f86', dark: '#62665f', light: '#aeb2a6', moss: '#7fa04c', eye: '#ffb02e' }, autumn: { skin: '#94806e', dark: '#665548', light: '#b8a48e', moss: '#c0803a', eye: '#ffb02e' }, blossom: { skin: '#8b8f86', dark: '#62665f', light: '#aeb2a6', moss: '#e09ab8', eye: '#ffb02e' },
  snow: { skin: '#cfe0f2', dark: '#8fb0d4', light: '#f6fbff', moss: '#ffffff', eye: '#39b8ff' }, desert: { skin: '#d8a866', dark: '#a87642', light: '#efcf98', moss: '#c98a4a', eye: '#ff5a2e' }, swamp: { skin: '#6f8464', dark: '#48583f', light: '#94a87e', moss: '#a4c653', eye: '#d6ff4a' },
};
const trollBody = (c: Hide) => { const g = new Geo(11); g.lump(1.35, c.skin, 0, 3.1, 0, 0.12, 2, 0.95, 0.08, true); g.lump(1.05, c.skin, 0, 2.05, 0.05, 0.1, 1, 0.8); g.lump(0.75, c.light, 0, 2.55, 0.72, 0.08, 1, 1.05); for (const k of [-1, 1]) { g.lump(0.7, c.dark, k * 1.25, 3.75, -0.1, 0.16, 1, 0.85); g.lump(0.34, c.moss, k * 1.3, 4.25, -0.15, 0.2, 1, 0.6); } for (let i = 0; i < 5; i++) g.cone(0.3 - i * 0.02, 0.85, 5, i % 2 ? c.dark : c.light, (i % 2 ? 0.25 : -0.2), 4.15 - i * 0.55, -1.05 - (i === 2 ? 0.2 : 0), [-0.9 - i * 0.12, 0, 0]); g.cyl(1.02, 1.15, 0.55, 9, '#6a4c3e', 0, 1.62, 0.02); for (let i = 0; i < 8; i++) { const a = i * 0.785; g.box(0.42, 0.6, 0.1, i % 2 ? '#7d5a44' : '#5c4234', Math.sin(a) * 1.08, 1.3, Math.cos(a) * 1.08, [0, a, 0]); } g.ball(0.24, '#f0e6d2', 0, 1.62, 1.1, 1); return g; };
const trollHead = (c: Hide) => { const g = new Geo(12); g.lump(0.74, c.skin, 0, 0.3, 0.1, 0.08, 1, 0.92); g.box(1.12, 0.26, 0.42, c.dark, 0, 0.55, 0.52, [0.12, 0, 0]); g.box(0.9, 0.42, 0.5, c.light, 0, -0.1, 0.5); g.cone(0.17, 0.42, 5, c.dark, 0, 0.3, 0.86, [0.5, 0, 0]); for (const k of [-1, 1]) { g.box(0.2, 0.13, 0.1, c.eye, k * 0.3, 0.4, 0.74); g.cone(0.11, 0.46, 5, '#fff6e0', k * 0.32, 0.18, 0.74); g.cone(0.2, 0.75, 5, '#efe4cc', k * 0.62, 0.78, 0, [0, 0, k * -0.75]); g.cone(0.16, 0.5, 4, c.skin, k * 0.82, 0.3, 0, [0, 0, k * -1.5]); } g.lump(0.4, c.moss, 0, 0.82, -0.1, 0.2, 1, 0.5); return g; };
const trollArm = (c: Hide, club: boolean) => { const g = new Geo(13); g.lump(0.45, c.skin, 0, -0.55, 0, 0.1, 1, 1.5); g.lump(0.5, c.dark, 0.05, -1.55, 0.2, 0.12, 1, 1.35); g.lump(0.4, c.skin, 0.05, -2.2, 0.35, 0.1, 1, 0.85); if (club) { g.cyl(0.42, 0.16, 3, 7, C.timber, 0.05, -2.1, 1.7, [Math.PI / 2 - 0.15, 0, 0]); for (let i = 0; i < 7; i++) { const a = i * 0.9; g.cone(0.11, 0.42, 4, '#d8dce6', 0.05 + Math.cos(a) * 0.45, -1.92 + Math.sin(a) * 0.45, 2.3 + (i % 3) * 0.3, [0, 0, a - 1.57]); } } return g; };
const trollLeg = (c: Hide) => new Geo(14).lump(0.48, c.skin, 0, -0.45, 0, 0.1, 1, 1.4).lump(0.5, c.dark, 0, -1.15, 0.16, 0.12, 1, 0.65);

/** Wolf or troll. Has the same handles as `Figure`, so that a match treats both alike. */
export class Beast {
  root = new THREE.Group(); private hull = new THREE.Group(); private head: THREE.Object3D; private legs: THREE.Object3D[] = []; private arms: THREE.Object3D[] = [];
  heading = 0; moving = 0; mode: Mode = 'idle'; masked = false; fall = -1; own = false; load: Goods | null = null; tint = 0; ring: { size: number; color: THREE.Color } | null = null; readonly side = WILD; readonly big: boolean;
  role: Role | null; private phase = Math.random() * 6; private blow: { wind: number; t: number } | null = null; private hurt = 0; private back = new THREE.Vector2();
  constructor(role: 'wolf' | 'troll', at: P) {
    this.role = role; this.big = role === 'troll'; const b = biomeAt(at); this.root.add(this.hull);
    if (this.big) {
      const c = HIDE[b]; part(geo(`tb${b}`, () => trollBody(c)), this.hull); this.head = part(geo(`th${b}`, () => trollHead(c)), this.hull, 0, 4.25, 0.55);
      for (const k of [-1, 1]) { this.arms.push(part(geo(`ta${b}${k}`, () => trollArm(c, k > 0)), this.hull, k * 1.45, 3.75, 0.1)); this.legs.push(part(geo(`tl${b}`, () => trollLeg(c)), this.root, k * 0.62, 1.45, 0)); } this.root.scale.setScalar(1.2);
    } else {
      const c = COAT[b]; part(geo(`wb${b}`, () => wolfBody(c)), this.hull); this.head = part(geo(`wh${b}`, () => wolfHead(c)), this.hull, 0, 1.42, 0.75);
      for (const [x, z] of [[-0.24, 0.52], [0.24, 0.52], [-0.24, -0.5], [0.24, -0.5]]) this.legs.push(part(geo(`wl${b}`, () => paw(c)), this.root, x, 0.76, z)); this.root.scale.setScalar(1.35);
    }
  }
  show() { crowd.people.add(this); }
  hide() { crowd.people.delete(this); }
  strike(_: Blow, wind: number) { this.blow = { wind: Math.max(0.12, wind), t: 0 }; }
  flinch(fx: number, fz: number, hard: number) { this.hurt = 1; const dx = this.root.position.x - fx, dz = this.root.position.z - fz, d = Math.hypot(dx, dz) || 1; this.back.set((dx / d) * hard, (dz / d) * hard); }
  update(dt: number) {
    const run = this.moving > 0.4 ? 1 : 0, pace = this.big ? 6 : 15; this.phase += dt * (run ? pace : 1.8); const s = Math.sin(this.phase), b = this.blow; let up = 0, out = 0;
    if (b) { b.t += dt; const k = b.t / b.wind; if (k < 1) up = 1 - (1 - k) ** 2; else { const a = Math.min(1, (b.t - b.wind) / 0.1), z = Math.max(0, 1 - (b.t - b.wind) / 0.45); up = 1 - a * 1.7 * (z > 0 ? 1 : 0); out = a * z; if (z <= 0) { this.blow = null; up = 0; } } }
    this.hurt = Math.max(0, this.hurt - dt * 4.5); this.tint = Math.max(0, this.hurt * 1.4 - 0.4);
    let d = this.heading - this.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); this.root.rotation.y += d * Math.min(1, dt * (this.big ? 5 : 9));
    if (this.big) {
      this.hull.position.y = run ? Math.abs(s) * 0.14 : s * 0.05; this.hull.rotation.set(run * 0.1 + out * 0.35 - Math.max(0, up) * 0.22, 0, run ? s * 0.07 : 0); this.head.rotation.x = -this.hull.rotation.x * 0.7;
      this.legs.forEach((l, i) => { l.rotation.x = run ? s * (i ? 0.5 : -0.5) : 0; }); this.arms.forEach((a, i) => { a.rotation.x = b ? -2.4 * Math.max(0, up) + 0.5 * Math.max(0, -up) : run ? s * (i ? -0.45 : 0.45) : 0.08 + s * 0.05; a.rotation.z = (i ? 1 : -1) * 0.16; });
    } else {
      this.hull.position.set(0, run ? Math.abs(s) * 0.18 : s * 0.02, out * 0.8 - Math.max(0, up) * 0.3); this.hull.rotation.x = run ? s * 0.12 : -out * 0.25; this.head.rotation.x = b ? -0.5 * Math.max(0, up) + out * 0.5 : run ? -s * 0.1 : s * 0.12; this.legs.forEach((l, i) => { l.rotation.x = run ? Math.sin(this.phase + (i < 2 ? 0 : 2.2)) * 0.85 : 0; });
    }
    if (this.hurt > 0) { this.root.position.x += this.back.x * this.hurt * 0.4; this.root.position.z += this.back.y * this.hurt * 0.4; }
    if (this.fall >= 0) { this.fall += dt; const k = Math.min(1, this.fall / (this.big ? 0.9 : 0.5)); this.root.rotation.z = k * k * 1.5; this.hull.position.y = Math.sin(k * Math.PI) * 0.5; }
  }
}

// ---------- harmless animals ----------
const leg4 = (g: Geo, x: number, z: number, h: number, w: number, c: string) => { for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(w, h, w, c, a * x, h / 2, b * z); };
const KIND: Record<string, { make: () => Geo; pace: number; hop: number; s: number }> = {
  sheep: { make: () => { const g = new Geo(1); leg4(g, 0.25, 0.4, 0.6, 0.12, '#3b3436'); g.lump(0.62, '#fbf5e8', 0, 0.95, 0, 0.1, 2, 0.85).lump(0.45, '#f1e9da', 0, 1.05, -0.45, 0.12, 1); g.box(0.3, 0.36, 0.42, '#3b3436', 0, 1.2, 0.75); g.lump(0.22, '#fbf5e8', 0, 1.44, 0.65, 0.1, 1); for (const k of [-1, 1]) g.box(0.24, 0.08, 0.12, '#3b3436', k * 0.24, 1.28, 0.7); return g; }, pace: 1.3, hop: 0.08, s: 1 },
  deer: { make: () => { const g = new Geo(2); leg4(g, 0.22, 0.52, 1.1, 0.11, '#8a5a34'); g.lump(0.46, '#b87a45', 0, 1.42, 0.3, 0.05, 1).lump(0.44, '#b87a45', 0, 1.4, -0.35, 0.05, 1); g.box(0.6, 0.55, 0.9, '#b87a45', 0, 1.4, 0); for (let i = 0; i < 6; i++) g.box(0.1, 0.05, 0.1, '#f3dfc0', (i % 2 ? 1 : -1) * 0.17, 1.76, -0.5 + i * 0.16); g.cyl(0.16, 0.24, 0.9, 6, '#b87a45', 0, 1.95, 0.62, [0.45, 0, 0]); g.box(0.28, 0.3, 0.56, '#a86c3a', 0, 2.38, 0.95); g.ball(0.07, '#1d1a24', 0, 2.38, 1.25); g.ball(0.14, '#fff3e0', 0, 1.6, -0.84); for (const k of [-1, 1]) { g.box(0.06, 0.75, 0.06, '#e6d3b0', k * 0.22, 2.85, 0.75, [0, 0, k * -0.35]); g.box(0.05, 0.4, 0.05, '#e6d3b0', k * 0.42, 2.95, 0.85, [0.6, 0, k * -0.7]); } return g; }, pace: 3, hop: 0.28, s: 1.05 },
  fox: { make: () => { const g = new Geo(3); leg4(g, 0.15, 0.32, 0.45, 0.1, '#2e2429'); g.lump(0.34, '#e07a34', 0, 0.66, 0.2, 0.05, 1).lump(0.3, '#e07a34', 0, 0.64, -0.22, 0.05, 1); g.cone(0.23, 0.95, 6, '#e07a34', 0, 0.72, -0.85, [-1.8, 0, 0]); g.ball(0.17, '#fff6ea', 0, 0.8, -1.3); g.lump(0.25, '#e07a34', 0, 0.98, 0.55, 0.04, 1); g.cone(0.13, 0.34, 5, '#fff6ea', 0, 0.92, 0.86, [Math.PI / 2, 0, 0]); for (const k of [-1, 1]) g.cone(0.1, 0.3, 4, '#c25f22', k * 0.15, 1.27, 0.5); return g; }, pace: 3.2, hop: 0.12, s: 1 },
  boar: { make: () => { const g = new Geo(4); leg4(g, 0.24, 0.4, 0.45, 0.14, '#3a2c2a'); g.lump(0.62, '#6d4c3c', 0, 0.92, 0, 0.07, 1, 0.85); g.lump(0.42, '#7a5644', 0, 0.9, 0.55, 0.06, 1); g.cyl(0.16, 0.22, 0.4, 7, '#a87664', 0, 0.8, 0.98, [Math.PI / 2, 0, 0]); for (let i = 0; i < 5; i++) g.cone(0.09, 0.36, 4, '#3a2c2a', 0, 1.42, 0.4 - i * 0.22, [-0.4, 0, 0]); for (const k of [-1, 1]) g.cone(0.05, 0.28, 4, '#fff6e0', k * 0.2, 0.86, 0.95); return g; }, pace: 1.8, hop: 0.07, s: 1 },
  penguin: { make: () => { const g = new Geo(5); g.lump(0.42, '#2b3244', 0, 0.7, 0, 0.03, 2, 1.45); g.lump(0.34, '#ffffff', 0, 0.62, 0.15, 0.03, 2, 1.4); g.lump(0.27, '#2b3244', 0, 1.38, 0, 0.03, 1); g.cone(0.08, 0.26, 4, '#ffa52e', 0, 1.36, 0.34, [Math.PI / 2, 0, 0]); for (const k of [-1, 1]) { g.box(0.09, 0.6, 0.26, '#2b3244', k * 0.44, 0.75, 0, [0, 0, k * 0.3]); g.box(0.2, 0.08, 0.32, '#ffa52e', k * 0.16, 0.05, 0.1); g.box(0.06, 0.07, 0.04, '#ffffff', k * 0.12, 1.45, 0.24); } return g; }, pace: 0.9, hop: 0.1, s: 1.1 },
  camel: { make: () => { const g = new Geo(6); leg4(g, 0.3, 0.72, 1.4, 0.17, '#b98a52'); g.lump(0.66, '#d9a868', 0, 1.8, 0.35, 0.05, 1, 0.85).lump(0.66, '#d9a868', 0, 1.8, -0.4, 0.05, 1, 0.85); for (const z of [-0.42, 0.38]) g.lump(0.42, '#c08a4c', 0, 2.42, z, 0.06, 1, 1.1); g.cyl(0.2, 0.28, 1.3, 7, '#d9a868', 0, 2.25, 1.15, [0.6, 0, 0]); g.box(0.34, 0.36, 0.72, '#c99658', 0, 2.95, 1.6); g.box(0.95, 0.1, 0.5, '#c8323c', 0, 2.2, 0, [0, 0, 0]); for (const k of [-1, 1]) g.box(0.06, 0.6, 0.5, '#c8323c', k * 0.66, 1.9, 0); return g; }, pace: 1.1, hop: 0.05, s: 1.1 },
  frog: { make: () => { const g = new Geo(7); g.lump(0.42, '#74c04a', 0, 0.36, 0, 0.05, 1, 0.75); g.lump(0.3, '#d8f0a0', 0, 0.26, 0.2, 0.04, 1, 0.7); for (const k of [-1, 1]) { g.ball(0.13, '#8fda5c', k * 0.2, 0.68, 0.2, 1); g.ball(0.07, '#1d1a24', k * 0.2, 0.7, 0.31); g.lump(0.22, '#5fa23c', k * 0.42, 0.2, -0.15, 0.05, 1, 0.8); } return g; }, pace: 2, hop: 0.6, s: 1.15 },
  rabbit: { make: () => { const g = new Geo(8); g.lump(0.32, '#cbb49a', 0, 0.38, -0.05, 0.04, 1).lump(0.22, '#d8c4ab', 0, 0.68, 0.24, 0.03, 1); g.ball(0.12, '#ffffff', 0, 0.42, -0.38); for (const k of [-1, 1]) g.box(0.09, 0.46, 0.06, '#cbb49a', k * 0.09, 1.02, 0.18, [-0.15, 0, k * -0.1]); return g; }, pace: 3.2, hop: 0.45, s: 1.1 },
};
const LIVES: Record<Biome, string[]> = { meadow: ['sheep', 'deer', 'rabbit'], autumn: ['boar', 'fox', 'deer'], blossom: ['rabbit', 'deer', 'sheep'], snow: ['penguin', 'penguin', 'fox'], desert: ['camel', 'camel'], swamp: ['frog', 'frog', 'boar'] };
/** Small herds that graze, wander and run from people who come close. They have no part in the rules. */
export class Fauna {
  private all: { root: THREE.Group; hull: THREE.Object3D; k: (typeof KIND)[string]; home: P; to: P; wait: number; t: number; v: number; scare: number }[] = [];
  constructor() {
    const r = rng(404), homes: P[] = [];
    for (let i = 0; i < 900 && homes.length < 19; i++) {
      const p = { x: (r() - 0.5) * (W - 24), z: (r() - 0.5) * (H - 24) }; if (!open(p) || homes.some((q) => dist(q, p) < 34)) continue; homes.push(p); const list = LIVES[biomeAt(p)], kind = list[Math.floor(r() * list.length)], k = KIND[kind];
      for (let n = 0; n < (kind === 'fox' || kind === 'boar' ? 1 : 2 + Math.floor(r() * 2)); n++) { const root = new THREE.Group(), hull = part(geo(`a${kind}`, k.make), root), x = p.x + (r() - 0.5) * 7, z = p.z + (r() - 0.5) * 7; root.position.set(x, height(x, z), z); root.rotation.y = r() * 6.28; root.scale.setScalar(k.s * (0.88 + r() * 0.26)); crowd.people.add({ root, side: WILD, tint: 0, ring: null, plain: true }); this.all.push({ root, hull, k, home: p, to: { x, z }, wait: r() * 6, t: r() * 9, v: 0, scare: 0 }); }
    }
  }
  update(dt: number, folk: Iterable<P>, view: { x: number; z: number; d: number }) {
    const near = [...folk];
    for (const a of this.all) {
      const p = a.root.position; a.root.visible = Math.hypot(p.x - view.x, p.z - view.z) < 45 + view.d * 0.9; if (!a.root.visible) continue; a.t += dt;
      const f = near.find((q) => (q.x - p.x) ** 2 + (q.z - p.z) ** 2 < 45); if (f && a.scare <= 0) { const d = Math.hypot(p.x - f.x, p.z - f.z) || 1; for (const turn of [0, 0.8, -0.8, 1.6, -1.6]) { const g = Math.atan2(p.x - f.x, p.z - f.z) + turn, q = { x: p.x + Math.sin(g) * 12, z: p.z + Math.cos(g) * 12 }; if (open(q)) { a.to = q; a.scare = 1.2 + d * 0.05; a.wait = 0; break; } } }
      a.scare -= dt; const d = Math.hypot(a.to.x - p.x, a.to.z - p.z);
      if (d < 0.3) { a.v = 0; if ((a.wait -= dt) <= 0) { const g = Math.random() * 6.28, q = { x: a.home.x + Math.cos(g) * 7 * Math.random(), z: a.home.z + Math.sin(g) * 7 * Math.random() }; if (open(q)) a.to = q; a.wait = 2 + Math.random() * 7; } }
      else { a.v += ((a.scare > 0 ? a.k.pace * 2.6 + 2 : a.k.pace) - a.v) * Math.min(1, dt * 4); const m = Math.min(d, a.v * dt); p.x += ((a.to.x - p.x) / d) * m; p.z += ((a.to.z - p.z) / d) * m; let e = Math.atan2(a.to.x - p.x, a.to.z - p.z) - a.root.rotation.y; e = Math.atan2(Math.sin(e), Math.cos(e)); a.root.rotation.y += e * Math.min(1, dt * 7); p.y = height(p.x, p.z); }
      const w = a.v > 0.2 ? Math.abs(Math.sin(a.t * (3 + a.v))) : 0; a.hull.position.y = w * a.k.hop; a.hull.rotation.x = a.v > 0.2 ? Math.sin(a.t * (3 + a.v)) * 0.07 : Math.max(0, Math.sin(a.t * 0.7)) * 0.12;
    }
  }
}
const open = (p: P) => !solid(p) && bank(p) > 2.5 && roadDist(p) > 3 && Math.abs(p.x) < W / 2 - 4 && Math.abs(p.z) < H / 2 - 4 && FORESTS.every((f) => dist(f, p) > f.r + 1);
export { geo as wildGeo, part as wildPart };
