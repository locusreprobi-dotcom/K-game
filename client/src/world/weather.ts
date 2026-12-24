import * as THREE from 'three';
import type { Biome } from '../../../shared/map.ts';
import type { Weather } from '../../../shared/types.ts';
import { U } from './geo.ts';

/** Particles fill a box around the camera and wrap, so a few thousand cover the whole valley. */
const BOX = 84, TALL = 34;
const WRAP = /* glsl */ `uniform float uTime, uFall, uDrift, uSway; uniform vec3 uAt; vec3 flake(vec3 q, float s) { vec3 p = q; p.y = mod(q.y - uTime * uFall * (0.7 + s * 0.6), ${TALL}.0); p.x += uTime * uDrift + sin(uTime * (0.6 + s) + s * 40.0) * uSway; p.z += cos(uTime * (0.5 + s) + s * 23.0) * uSway; p.xz = mod(p.xz - uAt.xz, ${BOX}.0) - ${BOX / 2}.0 + uAt.xz; return p; }`;
/** Always in the air: petals, spores, dust or snow, depending on the region. */
const AIR: Record<Biome, { color: string; size: number; fall: number; drift: number; sway: number; much: number }> = {
  meadow: { color: '#fff6c8', size: 0.13, fall: 0.25, drift: 0.7, sway: 1.4, much: 0.16 }, autumn: { color: '#f0a040', size: 0.26, fall: 1.5, drift: 1.4, sway: 1.5, much: 0.3 }, blossom: { color: '#ffc4dc', size: 0.23, fall: 1.1, drift: 1, sway: 1.5, much: 0.42 },
  snow: { color: '#ffffff', size: 0.2, fall: 2.6, drift: 0.8, sway: 0.7, much: 0.75 }, desert: { color: '#f4d59a', size: 0.12, fall: 0.35, drift: 7, sway: 0.7, much: 0.55 }, swamp: { color: '#a8f0b8', size: 0.17, fall: -0.4, drift: 0.2, sway: 1.8, much: 0.32 },
};
const N = 2600, R = 1500;

export class Sky {
  group = new THREE.Group(); private air: THREE.Points; private rain: THREE.LineSegments; private land: Biome = 'meadow'; private seen = 0; private wet = 0; private flash = 0; private next = 6;
  /** Called when lightning strikes. */
  onThunder: (() => void) | null = null; private at = { value: new THREE.Vector3() };
  constructor() {
    const p = new Float32Array(N * 3), s = new Float32Array(N); for (let i = 0; i < N; i++) { p.set([Math.random() * BOX, Math.random() * TALL, Math.random() * BOX], i * 3); s[i] = Math.random(); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('aS', new THREE.BufferAttribute(s, 1));
    this.air = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: U.uTime, uAt: this.at, uFall: { value: 1 }, uDrift: { value: 1 }, uSway: { value: 1 }, uColor: { value: new THREE.Color() }, uSize: { value: 0.2 }, uShow: { value: 0 }, uPx: { value: 900 } },
      vertexShader: `attribute float aS; uniform float uSize, uPx; ${WRAP} void main() { vec4 v = viewMatrix * vec4(flake(position, aS), 1.0); gl_Position = projectionMatrix * v; gl_PointSize = clamp(uPx * uSize * (0.6 + aS * 0.8) * 1.9 / -v.z, 1.2, 16.0); }`,
      fragmentShader: `uniform vec3 uColor; uniform float uShow; void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(uColor, smoothstep(0.5, 0.18, d) * uShow); }` }));
    const l = new Float32Array(R * 6), e = new Float32Array(R * 2), t = new Float32Array(R * 2); for (let i = 0; i < R; i++) { const a = [Math.random() * BOX, Math.random() * TALL, Math.random() * BOX], k = Math.random(); l.set([...a, ...a], i * 6); e.set([0, 1], i * 2); t.set([k, k], i * 2); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.BufferAttribute(l, 3)); q.setAttribute('aEnd', new THREE.BufferAttribute(e, 1)); q.setAttribute('aS', new THREE.BufferAttribute(t, 1));
    this.rain = new THREE.LineSegments(q, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uTime: U.uTime, uAt: this.at, uFall: { value: 46 }, uDrift: { value: 5 }, uSway: { value: 0 }, uShow: { value: 0 } },
      vertexShader: `attribute float aEnd, aS; ${WRAP} void main() { vec3 p = flake(position, aS); p.y += aEnd * 1.5; p.x -= aEnd * 0.16; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`, fragmentShader: `uniform float uShow; void main() { gl_FragColor = vec4(0.78, 0.88, 1.0, uShow); }` }));
    this.air.frustumCulled = this.rain.frustumCulled = false; this.air.renderOrder = 8; this.rain.renderOrder = 8; this.group.add(this.air, this.rain);
  }
  /** Returns how strongly lightning lights the valley right now. */
  update(dt: number, x: number, z: number, land: Biome, w: Weather, fine: boolean): number {
    this.at.value.set(x, 0, z); const u = (this.air.material as THREE.ShaderMaterial).uniforms, bad = w === 'rain' || w === 'storm', cold = this.land === 'snow', dry = this.land === 'desert';
    if (land !== this.land) { this.seen -= dt * 2.5; if (this.seen <= 0) { this.land = land; this.seen = 0; } } else this.seen = Math.min(1, this.seen + dt * 1.4);
    const a = AIR[this.land]; u.uColor.value.set(a.color); u.uSize.value = a.size; u.uFall.value = a.fall; u.uDrift.value = a.drift; u.uSway.value = a.sway; const heavy = bad && (cold || dry) ? 2 : 1;
    this.air.geometry.setDrawRange(0, Math.floor(N * Math.min(1, a.much * heavy) * (fine ? 1 : 0.4))); u.uShow.value = this.seen * (heavy > 1 ? 0.95 : 0.75);
    this.wet += ((bad ? 1 : 0) - this.wet) * Math.min(1, dt * 0.6); (this.rain.material as THREE.ShaderMaterial).uniforms.uShow.value = this.wet * this.seen * (cold || dry ? 0 : 0.4); this.rain.visible = this.wet > 0.02; this.rain.geometry.setDrawRange(0, 2 * Math.floor(R * (fine ? 1 : 0.5) * (w === 'storm' ? 1 : 0.65)));
    U.uWet.value = this.wet; U.uGloom.value += ((w === 'sun' ? 0 : w === 'fog' ? 0.55 : w === 'rain' ? 0.75 : 1) - U.uGloom.value) * Math.min(1, dt * 0.6);
    this.flash = Math.max(0, this.flash - dt * 3.2); if (w === 'storm' && (this.next -= dt) <= 0) { this.next = 7 + Math.random() * 11; this.flash = 1; this.onThunder?.(); } return this.flash * this.flash;
  }
}
