import * as THREE from 'three';
import type { Side } from '../../../shared/types.ts';

/** Beasts, scenery and villagers belong to nobody. The number leaves room for every side. */
export const WILD = 4 as unknown as Side;
const CAP = 460;
/**
 * Draws everybody at once. A figure is a skeleton of plain objects; each frame the visible parts are sorted into
 * instanced meshes by shape, so forty people cost about as many draw calls as three did before.
 */
class Crowd {
  group = new THREE.Group();
  readonly people = new Set<{ root: THREE.Object3D; side: Side; tint: number; ring: { size: number; color: THREE.Color; on?: boolean } | null; plain?: boolean }>();
  private sets = new Map<string, { m: THREE.InstancedMesh; ghost: THREE.InstancedMesh | null; n: number; tints: Float32Array; dirty: boolean }>(); private mats: THREE.Material[] = []; private ghosts: THREE.Material[] = [];
  private rings = new THREE.InstancedMesh(new THREE.RingGeometry(0.98, 1.2, 28).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ transparent: true, opacity: 0.8, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 }), CAP);
  private c = new THREE.Color(); private m = new THREE.Matrix4();
  setup(mats: THREE.Material[], ghosts: THREE.Material[]) { this.mats = mats; this.ghosts = ghosts; this.rings.frustumCulled = false; this.rings.renderOrder = 2; this.rings.count = 0; this.group.add(this.rings); }
  /** Forgets shapes of skins that nobody wears any more. */
  clear() { for (const q of this.sets.values()) { this.group.remove(q.m); q.m.dispose(); if (q.ghost) { this.group.remove(q.ghost); q.ghost.dispose(); } } this.sets.clear(); }
  private set(geo: THREE.BufferGeometry, side: Side, plain = false) {
    const key = `${geo.uuid}${side}${plain ? 'p' : ''}`; let q = this.sets.get(key); if (q) return q;
    const m = new THREE.InstancedMesh(geo, this.mats[side], CAP), ghost = plain ? null : new THREE.InstancedMesh(geo, this.ghosts[side], CAP); m.frustumCulled = false; m.castShadow = true; m.receiveShadow = plain; m.renderOrder = plain ? 0 : 3; if (ghost) { ghost.frustumCulled = false; ghost.renderOrder = 1; ghost.instanceMatrix = m.instanceMatrix; }
    m.setColorAt(0, this.c.set('#ffffff')); this.group.add(m); if (ghost) this.group.add(ghost); this.sets.set(key, (q = { m, ghost, n: 0, tints: new Float32Array(CAP).fill(-1), dirty: true })); return q;
  }
  private frustum = new THREE.Frustum(); private ball = new THREE.Sphere();
  /** People far outside the picture cost nothing; the margin leaves room for their shadows. */
  draw(cam: THREE.Camera, d = 0) {
    const tiny = d > 210; // from up there nobody can tell a sword from a stick, and nobody hides behind a tree
    this.frustum.setFromProjectionMatrix(this.m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    for (const q of this.sets.values()) { q.n = 0; q.dirty = false; } let rings = 0;
    for (const p of this.people) {
      if (!p.root.visible) continue; this.ball.center.copy(p.root.position); this.ball.radius = 11; if (!this.frustum.intersectsSphere(this.ball)) continue;
      p.root.updateMatrixWorld(true); const t = p.tint; this.c.setRGB(1 + t * 0.5, 1 - t * 0.35, 1 - t * 0.4);
      const visit = (o: THREE.Object3D) => { if (!o.visible || (tiny && o.userData.small)) return; const g = o.userData.geo as THREE.BufferGeometry | undefined; if (g) { const q = this.set(g, p.side, p.plain); if (q.n < CAP) { const i = q.n++, tone = q.m.instanceColor!.array; o.matrixWorld.toArray(q.m.instanceMatrix.array, i * 16); if (q.tints[i] !== t) { q.tints[i] = t; tone[i * 3] = this.c.r; tone[i * 3 + 1] = this.c.g; tone[i * 3 + 2] = this.c.b; q.dirty = true; } } } for (const k of o.children) visit(k); }; visit(p.root);
      if (p.ring?.on && rings < CAP) { const e = p.root.position; this.m.makeScale(p.ring.size, 1, p.ring.size).setPosition(e.x, e.y + 0.14, e.z); this.rings.setMatrixAt(rings, this.m); this.rings.setColorAt(rings, p.ring.color); rings++; }
    }
    for (const q of this.sets.values()) { q.m.visible = q.n > 0; q.m.count = q.n; if (q.ghost) { q.ghost.visible = q.n > 0 && !tiny; q.ghost.count = q.n; } if (q.n) { const c = q.m.instanceColor!; q.m.instanceMatrix.clearUpdateRanges(); q.m.instanceMatrix.addUpdateRange(0, q.n * 16); q.m.instanceMatrix.needsUpdate = true; if (q.dirty) { c.clearUpdateRanges(); c.addUpdateRange(0, q.n * 3); c.needsUpdate = true; } } }
    this.rings.count = rings; this.rings.instanceMatrix.needsUpdate = true; if (this.rings.instanceColor) this.rings.instanceColor.needsUpdate = true;
  }
}
export const crowd = new Crowd();
