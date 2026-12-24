import * as THREE from 'three';
import { CASTLES, H, HAMLETS, W } from '../../../shared/map.ts';
import type { HamletView, P, Side } from '../../../shared/types.ts';
import { buildBuildings } from './buildings.ts';
import { Effects } from './effects.ts';
import { C, Geo, TEAM, U, duskify, solidMat } from './geo.ts';
import { buildNature } from './nature.ts';
import { buildTerrain, height, standY } from './terrain.ts';

export type Quality = 'low' | 'medium' | 'high';
const VW = 80, VH = 60;

/** Renderer, light, camera and everything in the valley that is not a player. */
export class Stage {
  renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(30, 1, 2, 700);
  fx: Effects;
  /** Camera goal and smoothed state. */
  goal = { x: 0, z: 0, d: 120 }; cam = { x: 0, z: 0, d: 120 };
  orbit: number | null = null;
  clock = 0;
  private sun = new THREE.DirectionalLight('#ffd6bd', 1.75);
  private vis = new Float32Array(VW * VH); private visTex: THREE.DataTexture; private visGoal = new Float32Array(VW * VH);
  private flags: { cloth: THREE.Mesh; base: THREE.Mesh; mats: THREE.MeshLambertMaterial; y: number }[] = [];
  private quality: Quality = 'medium';
  private ray = new THREE.Raycaster(); private v = new THREE.Vector3();

  constructor(canvas: HTMLCanvasElement, gameTime: () => number) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.visTex = new THREE.DataTexture(new Uint8Array(VW * VH), VW, VH, THREE.RedFormat); this.visTex.magFilter = this.visTex.minFilter = THREE.LinearFilter; this.visTex.needsUpdate = true; U.uVis.value = this.visTex;
    const s = this.scene; s.background = new THREE.Color('#2b2250'); s.fog = new THREE.Fog('#4a3a78', 200, 420);
    s.add(new THREE.HemisphereLight('#b4b6e8', '#5d5a7c', 2.15));
    this.sun.castShadow = true; this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.12; s.add(this.sun, this.sun.target);
    const fill = new THREE.DirectionalLight('#8f7ff0', 0.4); fill.position.set(60, 40, -50); s.add(fill);
    s.add(this.sky(), buildTerrain()); this.sun.shadow.radius = 3; this.sun.shadow.intensity = 0.72;
    const b = buildBuildings(); s.add(b.group, buildNature(b.glows));
    this.fx = new Effects(b, b.glows, gameTime); s.add(this.fx.group);
    this.buildFlags(); this.setQuality('medium'); this.resize();
  }
  private sky() {
    const m = new THREE.Mesh(new THREE.SphereGeometry(500, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: 'varying float h; void main() { h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying float h; void main() { vec3 a = vec3(0.30, 0.42, 0.55), b = vec3(0.45, 0.30, 0.56), c = vec3(0.13, 0.09, 0.27); gl_FragColor = vec4(h < 0.12 ? mix(a, b, smoothstep(-0.05, 0.12, h)) : mix(b, c, smoothstep(0.12, 0.6, h)), 1.0); }' }));
    m.frustumCulled = false; return m;
  }
  private buildFlags() {
    HAMLETS.forEach((h) => {
      const y = height(h.x, h.z), g = new Geo(9); g.cyl(1.5, 1.75, 0.35, 9, C.stone, 0, 0.12, 0); g.cyl(1.0, 1.1, 0.3, 9, C.stoneLight, 0, 0.42, 0); g.cyl(0.1, 0.14, 7.2, 6, C.timberDark, 0, 3.9, 0); g.ball(0.26, C.gold, 0, 7.6, 0);
      const pole = new THREE.Mesh(g.build(), solidMat()); pole.position.set(h.x, y, h.z); pole.castShadow = true;
      const geo = new THREE.PlaneGeometry(2.9, 1.7, 7, 2).translate(1.5, 0, 0), mat = duskify(new THREE.MeshLambertMaterial({ color: '#d8cfc0', side: THREE.DoubleSide, flatShading: true }));
      const cloth = new THREE.Mesh(geo, mat); cloth.position.set(h.x, y + 6.4, h.z); cloth.castShadow = true;
      const base = new THREE.Mesh(new THREE.RingGeometry(2.85, 3.05, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#d8cfc0', transparent: true, opacity: 0.45, depthWrite: false, toneMapped: false })); base.position.set(h.x, y + 0.3, h.z); base.renderOrder = 2;
      this.scene.add(pole, cloth, base); this.flags.push({ cloth, base, mats: mat, y: y + 6.4 });
    });
  }
  setHamlets(hs: HamletView[] | null) {
    this.flags.forEach((f, i) => {
      const h = hs?.[i], side: Side | null = h?.flag ? h.flag.side : (h?.owner ?? null), col = side === null ? '#d8cfc0' : TEAM[side];
      f.mats.color.set(col); (f.base.material as THREE.MeshBasicMaterial).color.set(h?.owner != null ? TEAM[h.owner] : '#d8cfc0');
      f.cloth.userData.y = h?.flag ? f.y - 4.4 * (1 - h.flag.k) : f.y;
    });
  }

  /** Recomputes what is lit. Pass null to show the whole valley. */
  setVision(src: { x: number; z: number; r: number }[] | null) {
    U.uFull.value = src ? 0 : 1;
    if (!src) return;
    for (let j = 0; j < VH; j++) for (let i = 0; i < VW; i++) {
      const x = (i + 0.5) * (W / VW) - W / 2, z = (j + 0.5) * (H / VH) - H / 2; let v = 0;
      for (const s of src) { const d = Math.hypot(s.x - x, s.z - z); if (d < s.r) { v = Math.max(v, Math.min(1, (s.r - d) / 3.2)); if (v >= 1) break; } }
      this.visGoal[j * VW + i] = v;
    }
  }

  setQuality(q: Quality) {
    this.quality = q; const size = { low: 0, medium: 2048, high: 4096 }[q];
    this.sun.castShadow = size > 0; if (size) { this.sun.shadow.mapSize.set(size, size); this.sun.shadow.map?.dispose(); this.sun.shadow.map = null; }
    this.fx?.mists.forEach((m) => { m.visible = q !== 'low'; }); this.resize();
  }
  resize() {
    const w = innerWidth, h = innerHeight; this.renderer.setPixelRatio(Math.min(devicePixelRatio, { low: 0.8, medium: 1, high: 2 }[this.quality]));
    this.renderer.setSize(w, h, false); this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
  }

  look(x: number, z: number, d?: number, now = false) { this.goal.x = x; this.goal.z = z; if (d) this.goal.d = d; if (now) Object.assign(this.cam, this.goal); }
  /** Ground point under a pixel. */
  pick(px: number, py: number): P | null {
    this.ray.setFromCamera(new THREE.Vector2((px / innerWidth) * 2 - 1, 1 - (py / innerHeight) * 2), this.camera);
    const { origin: o, direction: d } = this.ray.ray; if (d.y > -0.02) return null;
    let t = -o.y / d.y; for (let i = 0; i < 3; i++) t = (standY(o.x + d.x * t, o.z + d.z * t) - o.y) / d.y;
    return { x: o.x + d.x * t, z: o.z + d.z * t };
  }
  project(x: number, y: number, z: number) { this.v.set(x, y, z).project(this.camera); return { x: ((this.v.x + 1) / 2) * innerWidth, y: ((1 - this.v.y) / 2) * innerHeight, ok: this.v.z < 1 && Math.abs(this.v.x) < 1.1 && Math.abs(this.v.y) < 1.15 }; }
  /** Moves the valley with the cursor, so that the grabbed spot stays under it. */
  dragBy(x0: number, y0: number, x1: number, y1: number) {
    const a = this.pick(x0, y0), b = this.pick(x1, y1); if (!a || !b) return;
    const k = 1 / (1 - Math.max(0, (this.cam.d - 120) / 56) * 0.92 || 1), dx = (a.x - b.x) * Math.min(3, Math.abs(k)), dz = (a.z - b.z) * Math.min(3, Math.abs(k));
    const g = this.goal, c = this.cam; g.x = Math.max(-74, Math.min(74, c.x + dx)); g.z = Math.max(-54, Math.min(56, c.z + dz)); c.x = g.x; c.z = g.z; this.aim();
  }
  zoomAt(px: number, py: number, f: number) {
    const a = this.pick(px, py), d0 = this.goal.d; this.goal.d = Math.max(20, Math.min(184, d0 * f));
    if (a && f < 1) { const k = 1 - this.goal.d / d0; this.goal.x += (a.x - this.goal.x) * k; this.goal.z += (a.z - this.goal.z) * k; }
  }

  /** Places the camera and returns the point it looks at. */
  private aim() {
    const c = this.cam;
    const far = Math.min(1, (c.d - 20) / 110);
    let pitch = 0.6 + 0.3 * far, yaw = 0, x = c.x, z = c.z;
    if (this.orbit !== null) { yaw = Math.sin(this.orbit) * 0.45; pitch = 0.42; }
    // Seen from far away the whole map should fit.
    x *= 1 - Math.max(0, (c.d - 120) / 56) * 0.92; z = z * (1 - Math.max(0, (c.d - 120) / 56) * 0.92) + Math.max(0, (c.d - 120) / 56) * 6;
    this.camera.position.set(x + Math.sin(yaw) * Math.cos(pitch) * c.d, 1 + Math.sin(pitch) * c.d, z + Math.cos(yaw) * Math.cos(pitch) * c.d); this.camera.lookAt(x, 1, z); this.camera.updateMatrixWorld();
    return { x, z };
  }

  update(dt: number) {
    U.uTime.value += dt; this.clock += dt;
    const g = this.goal, c = this.cam, k = 1 - Math.exp(-dt * 9);
    g.x = Math.max(-74, Math.min(74, g.x)); g.z = Math.max(-54, Math.min(56, g.z));
    c.x += (g.x - c.x) * k; c.z += (g.z - c.z) * k; c.d += (g.d - c.d) * k;
    if (this.orbit !== null) this.orbit += dt * 0.025;
    const { x, z } = this.aim();
    const f = this.scene.fog as THREE.Fog; f.near = c.d + 55; f.far = c.d + 270;
    // The shadow box follows the camera and snaps to texels to avoid shimmer.
    const r = Math.min(120, 18 + c.d * 0.62), s = this.sun.shadow.camera; if (Math.abs(s.right - r) > 1) { s.left = s.bottom = -r; s.right = s.top = r; s.near = 10; s.far = 340; s.updateProjectionMatrix(); }
    const snap = (r * 2) / 256, tx = Math.round(x / snap) * snap, tz = Math.round((z - 4) / snap) * snap; this.sun.target.position.set(tx, 0, tz); this.sun.position.set(tx - 92, 88, tz + 46); this.sun.target.updateMatrixWorld();

    const data = this.visTex.image.data as Uint8Array, q = Math.min(1, dt * 4); let changed = false;
    for (let i = 0; i < data.length; i++) { const v = this.vis[i] + (this.visGoal[i] - this.vis[i]) * q; this.vis[i] = v; const b = (v * 255) | 0; if (b !== data[i]) { data[i] = b; changed = true; } }
    if (changed) this.visTex.needsUpdate = true;
    this.flags.forEach((fl, i) => {
      const y = fl.cloth.userData.y ?? fl.y; fl.cloth.position.y += (y - fl.cloth.position.y) * Math.min(1, dt * 7);
      const p = fl.cloth.geometry.attributes.position; for (let n = 0; n < p.count; n++) { const px = p.getX(n); p.setZ(n, Math.sin(px * 1.9 - U.uTime.value * 4 + i) * 0.13 * px); } p.needsUpdate = true;
    });
    this.fx.update(dt, c.d);
  }
  render() { this.renderer.render(this.scene, this.camera); }
}
export const castleOf = (s: Side) => CASTLES[s];
