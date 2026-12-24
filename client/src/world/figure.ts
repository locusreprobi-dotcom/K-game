import * as THREE from 'three';
import type { Goods, Mode, Role, Side } from '../../../shared/types.ts';
import { C, CLOAK, Geo, TEAM, duskify } from './geo.ts';

/*
 * One cloak, one hood, one set of movements for every role.
 * While the hood is up nothing here depends on who is underneath.
 */
type Ring = number[][];
function ring(n: number, y: number, rx: number, rz: number, fold: number, dz = 0): Ring {
  return Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2 + 0.26, k = 1 + (i % 2 ? -fold : fold); return [Math.sin(a) * rx * k, y, Math.cos(a) * rz * k + dz]; });
}
function skin(g: Geo, a: Ring, b: Ring, color: string, shade = 1) { const n = a.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n; g.quad(a[i], a[j], b[j], b[i], color, shade * (i % 2 ? 0.93 : 1.05)); } }

function cloak(side: Side) {
  const g = new Geo(1), n = 12, c = CLOAK[side], t = TEAM[side];
  const hem = ring(n, 0.12, 0.92, 0.88, 0.09), hem2 = ring(n, 0.32, 0.88, 0.84, 0.08), knee = ring(n, 0.95, 0.72, 0.68, 0.06), waist = ring(n, 1.45, 0.58, 0.52, 0.04), chest = ring(n, 1.85, 0.6, 0.48, 0.02), neck = ring(n, 2.2, 0.27, 0.25, 0);
  skin(g, hem, hem2, t, 1.1); skin(g, hem2, knee, c); skin(g, knee, waist, c, 1.06); skin(g, waist, chest, c, 1.1); skin(g, chest, neck, c, 1.16);
  const m1 = ring(n, 1.58, 0.74, 0.62, 0.05), m2 = ring(n, 1.68, 0.73, 0.61, 0.05), m3 = ring(n, 2.02, 0.5, 0.42, 0.02), m4 = ring(n, 2.26, 0.26, 0.24, 0);
  skin(g, m1, m2, t, 0.75); skin(g, m2, m3, c, 1.2); skin(g, m3, m4, c, 1.26);
  for (const s of [-1, 1]) { g.box(0.3, 0.72, 0.34, c, s * 0.6, 1.32, 0.16, [-0.35, 0, s * 0.18]); g.box(0.32, 0.1, 0.36, '#23202c', s * 0.67, 0.98, 0.29, [-0.35, 0, s * 0.18]); }
  g.box(0.06, 1.35, 0.05, '#1b1926', 0, 0.86, 0.72, [0.23, 0, 0]);
  return g.build();
}
/** Origin at the neck, opening towards +z. */
function hood(side: Side) {
  const g = new Geo(2), c = CLOAK[side], t = TEAM[side];
  const arch = (w: number, top: number, bot: number, z: number, lean = 0): Ring => [[0, top, z + lean], [w * 0.62, top * 0.72, z + lean * 0.7], [w, top * 0.3, z], [w * 0.94, bot * 0.35, z - 0.02], [w * 0.55, bot, z - 0.05], [-w * 0.55, bot, z - 0.05], [-w * 0.94, bot * 0.35, z - 0.02], [-w, top * 0.3, z], [-w * 0.62, top * 0.72, z + lean * 0.7]];
  const up = (r: Ring, y: number) => r.map(([x, b, z]) => [x, b + y, z]);
  const y = 0.32, rim = up(arch(0.44, 0.62, -0.42, 0.4, 0.16), y), rim2 = up(arch(0.485, 0.67, -0.45, 0.34, 0.14), y), mid = up(arch(0.52, 0.66, -0.46, 0.02), y), back = up(arch(0.42, 0.5, -0.4, -0.34), y), inner = up(arch(0.36, 0.5, -0.36, 0.27, 0.08), y);
  const tip = [0, y + 0.52, -0.82], S = (a: Ring, b: Ring, col: string, k = 1) => { for (let i = 0; i < a.length; i++) { const j = (i + 1) % a.length; g.quad(a[i], b[i], b[j], a[j], col, k * (i % 2 ? 0.94 : 1.06)); } };
  S(rim, rim2, t, 1.25); S(rim2, mid, c, 1.22); S(mid, back, c, 1.08);
  for (let i = 0; i < back.length; i++) g.tri(back[i], tip, back[(i + 1) % back.length], c, i % 2 ? 0.9 : 1);
  S(inner, rim, '#15131f'); for (let i = 1; i < inner.length - 1; i++) g.tri(inner[0], inner[i + 1], inner[i], '#07060c');
  return g.build();
}
const foot = () => new Geo(3).box(0.24, 0.18, 0.42, '#2a2028', 0, 0.09, 0.08).build();

const logs = () => { const g = new Geo(9); for (const [x, y] of [[-0.2, 0], [0.2, 0], [0, 0.32]]) { g.cyl(0.19, 0.19, 1.9, 7, '#7a553c', x, y, 0, [Math.PI / 2, 0, 0]); for (const s of [-1, 1]) g.cyl(0.15, 0.15, 0.04, 7, '#dcb98a', x, y, s * 0.96, [Math.PI / 2, 0, 0]); } return g.build(); };
const sack = () => new Geo(9).lump(0.56, '#d8b36a', 0, 0, 0, 0.1, 1, 0.95, 0.06, true).cyl(0.16, 0.24, 0.24, 6, '#b98f4c', 0, 0.55, 0).box(0.1, 0.1, 0.9, '#8a6a42', -0.18, 0.5, 0.45, [0.3, 0, 0]).build();

/** Head and tell-tale gear, seen only once the hood is down. Origin at the neck. */
function person(role: Role, side: Side) {
  const g = new Geo(7), hair = { king: '#8c7a66', knight: '#5a3d2b', thief: '#2a2430', witch: '#b9b4c8', peasant: '#b0793f' }[role];
  g.lump(0.36, C.skin, 0, 0.34, 0.02, 0.05, 1, 1.12, 0.03); g.cyl(0.16, 0.18, 0.2, 6, C.skin, 0, 0.02, 0);
  g.cone(0.075, 0.2, 4, '#c98f6d', 0, 0.32, 0.38, [0.35, 0, 0]);
  for (const s of [-1, 1]) { g.box(0.075, 0.085, 0.04, '#1d1a24', s * 0.13, 0.4, 0.345); g.box(0.15, 0.045, 0.06, hair, s * 0.13, 0.5, 0.35, [0, 0, s * -0.16]); g.ball(0.07, C.skin, s * 0.36, 0.33, 0); }
  g.box(0.16, 0.03, 0.03, '#8d5345', 0, 0.17, 0.335);
  if (role !== 'knight') g.lump(0.385, hair, 0, 0.42, -0.07, 0.07, 1, 1.02);
  if (role === 'king') {
    g.lump(0.24, hair, 0, 0.06, 0.24, 0.12, 0, 1.1); g.cyl(0.41, 0.38, 0.2, 9, C.gold, 0, 0.72, -0.02); for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.283; g.cone(0.085, 0.24, 4, '#ecc155', Math.sin(a) * 0.38, 0.92, Math.cos(a) * 0.38 - 0.02); }
    g.ball(0.07, '#d8323c', 0, 0.73, 0.4); g.cyl(0.46, 0.66, 0.24, 9, '#e9e4da', 0, -0.12, 0);
    g.box(0.09, 1.9, 0.09, C.gold, 0.84, -0.9, 0.42); g.ball(0.17, '#ecc155', 0.84, 0.14, 0.42);
  } else if (role === 'knight') {
    g.cyl(0.4, 0.42, 0.56, 8, C.steel, 0, 0.5, -0.02); g.cone(0.41, 0.3, 8, '#bcc3d4', 0, 0.92, -0.02); g.box(0.62, 0.13, 0.12, '#15131f', 0, 0.42, 0.38); g.box(0.1, 0.62, 0.1, '#c8cedd', 0, 0.44, 0.42); g.box(0.12, 0.34, 0.6, TEAM[side], 0, 1.12, -0.12);
    for (const s of [-1, 1]) g.lump(0.3, C.steel, s * 0.6, -0.36, 0, 0.05, 0, 0.8);
    g.box(0.15, 1.7, 0.05, '#ced5e4', 0.86, -0.38, 0.6, [0.25, 0, 0]); g.box(0.56, 0.1, 0.14, C.gold, 0.86, -1.2, 0.39); g.box(0.1, 0.34, 0.1, C.timber, 0.86, -1.4, 0.34);
  } else if (role === 'witch') {
    g.cyl(0.78, 0.82, 0.07, 10, '#3a2a55', 0, 0.68, -0.02); g.cone(0.42, 0.85, 8, '#4a3570', 0, 1.1, -0.06, [-0.12, 0, 0]); g.cone(0.17, 0.5, 6, '#4a3570', 0, 1.58, -0.28, [-0.8, 0, 0]); g.cyl(0.44, 0.45, 0.12, 8, C.violet, 0, 0.77, -0.02);
    g.box(0.09, 2.7, 0.09, C.timber, 0.86, -0.75, 0.42); g.ball(0.2, C.cyan, 0.86, 0.72, 0.42, 0); for (const s of [-1, 1]) g.box(0.06, 0.4, 0.06, C.timber, 0.86 + s * 0.15, 0.58, 0.42, [0, 0, s * -0.35]);
  } else if (role === 'thief') {
    g.box(0.66, 0.17, 0.1, '#15131f', 0, 0.41, 0.325); for (const s of [-1, 1]) g.box(0.075, 0.06, 0.05, '#f1ead8', s * 0.13, 0.41, 0.365); g.lump(0.3, '#5c2f3c', 0, 0.0, 0.07, 0.08, 1, 0.7);
    for (const s of [-1, 1]) { g.box(0.09, 0.62, 0.04, '#ced5e4', s * 0.82, -0.78, 0.6, [0.9, 0, 0]); g.box(0.24, 0.07, 0.09, C.gold, s * 0.82, -0.97, 0.36, [0.9, 0, 0]); }
  } else {
    g.cyl(0.82, 0.88, 0.07, 10, '#d9b566', 0, 0.66, -0.02); g.cyl(0.36, 0.44, 0.32, 9, '#cda656', 0, 0.82, -0.02); g.cyl(0.45, 0.45, 0.09, 9, '#8f4f3c', 0, 0.71, -0.02);
    g.box(0.09, 2.6, 0.09, C.timber, 0.86, -0.9, 0.42); g.box(0.52, 0.08, 0.08, '#8a90a0', 0.86, 0.4, 0.42); for (const s of [-1, 0, 1]) g.box(0.06, 0.5, 0.06, '#a9b0c2', 0.86 + s * 0.23, 0.66, 0.42);
  }
  return g.build();
}

const cache = new Map<string, THREE.BufferGeometry>();
const geo = (k: string, f: () => THREE.BufferGeometry) => { let g = cache.get(k); if (!g) cache.set(k, (g = f())); return g; };
const mats = [0, 1].map((s) => duskify(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }), { rim: TEAM[s] }));
/** Drawn only where scenery is in the way, so that nobody is lost behind a tree. */
const ghosts = [0, 1].map((s) => new THREE.MeshBasicMaterial({ color: new THREE.Color(TEAM[s]).multiplyScalar(0.16), blending: THREE.AdditiveBlending, depthFunc: THREE.GreaterDepth, depthWrite: false }));

export class Figure {
  root = new THREE.Group();
  private body = new THREE.Group();
  private neck = new THREE.Group();
  private hoodMesh: THREE.Mesh;
  private head: THREE.Mesh | null = null;
  private feet: THREE.Mesh[] = [];
  private phase = Math.random() * 6;
  private open = 0;
  private lean = 0;
  heading = 0;
  moving = 0;
  mode: Mode = 'idle';
  masked = true;
  role: Role | null = null;
  fall = -1;
  /** The owner always sees faces; the rival sees only hoods. */
  own = false;
  load: Goods | null = null;
  private sack: THREE.Mesh | null = null; private carries: Goods | null = null;
  /** Set on every blow; the body lunges. */
  swing = 0;
  readonly side: Side;

  constructor(side: Side) {
    this.side = side;
    const part = (g: THREE.BufferGeometry, to: THREE.Object3D) => {
      const m = new THREE.Mesh(g, mats[side]); m.castShadow = true; m.renderOrder = 3; to.add(m);
      const x = new THREE.Mesh(g, ghosts[side]); x.renderOrder = 1; m.add(x); return m;
    };
    part(geo(`c${side}`, () => cloak(side)), this.body);
    this.neck.position.y = 2.12; this.body.add(this.neck);
    this.hoodMesh = part(geo(`h${side}`, () => hood(side)), this.neck);
    for (const s of [-1, 1]) { const f = part(geo('f', foot), this.root); f.position.x = s * 0.24; this.feet.push(f); }
    this.root.add(this.body); this.root.scale.setScalar(1.12);
  }

  update(dt: number) {
    const run = this.mode === 'fight', speed = run ? 13 : 9.5, target = this.moving > 0.4 ? 1 : 0;
    this.lean += ((target * (run ? 0.34 : 0.12)) - this.lean) * Math.min(1, dt * 8);
    this.phase += dt * (target ? speed : 1.7);
    this.swing = Math.max(0, this.swing - dt * 3.2);
    const s = Math.sin(this.phase), c = Math.cos(this.phase);
    this.body.position.y = target ? Math.abs(s) * 0.09 : s * 0.02;
    this.body.rotation.set(this.lean + (this.mode === 'fight' ? Math.max(0, this.swing) * 0.5 : 0), 0, target ? c * 0.045 : 0);
    this.feet.forEach((f, i) => { const k = i ? 1 : -1; f.position.z = target ? s * k * 0.38 : 0.05; f.position.y = target ? Math.max(0, c * k) * 0.2 : 0; });
    let d = this.heading - this.root.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); this.root.rotation.y += d * Math.min(1, dt * 9);

    const open = this.own || !this.masked, want = open ? 1 : 0;
    this.open += (want - this.open) * Math.min(1, dt * 7);
    if (this.role && open && !this.head) { this.head = new THREE.Mesh(geo(`p${this.role}${this.side}`, () => person(this.role!, this.side)), mats[this.side]); this.head.castShadow = true; this.head.renderOrder = 3; this.neck.add(this.head); }
    if (this.head) { this.head.visible = this.open > 0.12; this.head.scale.setScalar(Math.min(1, 0.6 + this.open * 0.4)); if (!open && this.open < 0.05) { this.neck.remove(this.head); this.head = null; } }
    const o = this.open; this.hoodMesh.rotation.x = -1.75 * o; this.hoodMesh.position.set(0, -0.12 * o, -0.2 * o); this.hoodMesh.scale.set(1, 1 - 0.25 * o, 1 - 0.35 * o);
    if (this.load && this.load !== this.carries) { if (this.sack) this.body.remove(this.sack); this.carries = this.load; const wood = this.load === 'wood'; this.sack = new THREE.Mesh(geo(wood ? 'logs' : 'sack', wood ? logs : sack), mats[this.side]); this.sack.castShadow = true; this.sack.renderOrder = 3; this.sack.position.set(wood ? 0 : 0.1, wood ? 1.9 : 1.55, -0.72); if (wood) this.sack.rotation.y = Math.PI / 2; this.body.add(this.sack); }
    if (this.sack) this.sack.visible = !!this.load;
    if (this.mode === 'work') { const w = Math.max(0, Math.sin(this.phase * 2.6)); this.body.rotation.x = 0.18 + w * 0.4; }
    if (this.fall >= 0) { this.fall += dt; const k = Math.min(1, this.fall / 0.9); this.root.rotation.z = k * k * 1.45; this.root.position.y -= dt * 0.25; }
  }
}
