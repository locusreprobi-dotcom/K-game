import * as THREE from 'three';
import { HOUSE_OF, HAMLETS, HOMES, HOUSES, OPEN, bank, dist } from '../../../shared/map.ts';
import { blocked } from '../../../shared/path.ts';
import type { P, Side } from '../../../shared/types.ts';
import type { Skin } from '../skins.ts';
import { WILD, wildGeo, wildPart } from './beasts.ts';
import { crowd } from './crowd.ts';
import { Figure, type Task } from './figure.ts';
import { Geo } from './geo.ts';
import { height } from './terrain.ts';

const henBody = (c: string, tail: string) => { const g = new Geo(21); g.loft([[0, 0.34, -0.34, 0.05, 0.1], [0, 0.34, -0.2, 0.16, 0.18], [0, 0.33, 0.02, 0.2, 0.2], [0, 0.38, 0.18, 0.13, 0.17], [0, 0.5, 0.25, 0.08, 0.1]], 8, c, '#f6ecd8'); for (const k of [-1, 0, 1]) g.loft([[k * 0.03, 0.4, -0.28, 0.05, 0.05], [k * 0.08, 0.62, -0.42, 0.04, 0.07], [k * 0.1, 0.72, -0.5, 0.01]], 4, tail); for (const k of [-1, 1]) g.loft([[k * 0.17, 0.38, 0.1, 0.03, 0.08], [k * 0.2, 0.33, -0.08, 0.035, 0.11], [k * 0.16, 0.33, -0.25, 0.01, 0.03]], 5, tail); return g; };
const henHead = (c: string) => { const g = new Geo(22); g.loft([[0, -0.06, -0.02, 0.07, 0.08], [0, 0.06, 0.01, 0.085, 0.09], [0, 0.14, 0.01, 0.05, 0.06]], 7, c); g.cone(0.03, 0.1, 4, '#e8a53a', 0, 0.05, 0.12, [Math.PI / 2, 0, 0]); for (let i = 0; i < 3; i++) g.ball(0.032, '#d8323c', 0, 0.17 - i * 0.012, 0.05 - i * 0.045, 0); g.ball(0.028, '#d8323c', 0, -0.03, 0.09, 0); for (const k of [-1, 1]) g.ball(0.014, '#17141c', k * 0.07, 0.08, 0.05); return g; };
const henLeg = () => { const g = new Geo(23); g.cyl(0.014, 0.014, 0.18, 4, '#e0a040', 0, -0.09, 0); g.box(0.09, 0.015, 0.12, '#e0a040', 0, -0.18, 0.03); return g; };
interface Hen { root: THREE.Group; hull: THREE.Object3D; head: THREE.Object3D; legs: THREE.Object3D[]; home: P; to: P; wait: number; v: number; step: number; peck: number; fear: number; side: typeof WILD; tint: number; ring: null; plain: true }

/** Plain clothes for people of a village that belongs to nobody. */
const HOMESPUN: Skin = { name: 'Samodział', cloak: '#6f6a5c', main: '#8a7a58', dark: '#544a3a', trim: '#d8c8a0', roof: '#7a6a4a', ui: '#e8dcc0', band: 'hem' };
interface Villager { fig: Figure; at: P; stops: { p: P; task: Task | null; face: number }[]; i: number; stay: number; hid: boolean; hamlet: number; pace: number }

/**
 * Hens in the yards, and two people in every village of the realm who sweep, fetch water, chat and go home when swords are drawn.
 * They take no part in the rules, nobody can order or hurt them.
 */
export class Life {
  private hens: Hen[] = []; private folk: Villager[] = [];
  constructor() {
    if (!OPEN) return;
    const flock = (c: P, n: number) => { for (let i = 0; i < n; i++) {
      const white = i % 3 === 1, c1 = white ? '#efe6d4' : i % 3 ? '#b5733a' : '#8a5230', c2 = white ? '#d8ccb4' : '#5a3524', k = `hen${i % 3}`, root = new THREE.Group(), hull = new THREE.Object3D(), a = i * 2.1, p = { x: c.x + Math.cos(a) * 2, z: c.z + Math.sin(a) * 2 }; wildPart(wildGeo(`${k}b`, () => henBody(c1, c2)), hull); const head = wildPart(wildGeo(`${k}h`, () => henHead(c1)), hull, 0, 0.56, 0.27), legs = [-1, 1].map((s) => wildPart(wildGeo('henl', henLeg), hull, s * 0.08, 0.2, 0)); root.add(hull); root.scale.setScalar(1.35); root.position.set(p.x, height(p.x, p.z), p.z); root.rotation.y = a * 3;
      const h: Hen = { root, hull, head, legs, home: { ...c }, to: { ...p }, wait: Math.random() * 4, v: 0, step: 0, peck: Math.random() * 6, fear: 0, side: WILD, tint: 0, ring: null, plain: true }; crowd.people.add(h); this.hens.push(h);
    } };
    HAMLETS.forEach((h, i) => { const a = 1.1 + i; flock({ x: h.x + Math.cos(a) * 5.5, z: h.z + Math.sin(a) * 5.5 }, 3); }); HOMES.forEach((h) => flock({ x: h.x + 12, z: h.z + 4 }, 4));
    HAMLETS.forEach((h, k) => { for (let i = 0; i < 2; i++) {
      const own = HOUSES.filter((_, q) => HOUSE_OF[q] === k), home = own[(i * 2) % own.length], door = { x: home.x + Math.sin(home.rot) * 4.2, z: home.z + Math.cos(home.rot) * 4.2 }, ring = (deg: number, r: number) => { const a = (deg * Math.PI) / 180 + (k % 2) * 0.1; return { x: h.x + Math.cos(a) * r, z: h.z + Math.sin(a) * r }; }, face = (p: P, q: P) => Math.atan2(q.x - p.x, q.z - p.z);
      const well = ring(85, 10.1), square = ring(i ? 200 : 20, 3.2), mate = ring(i ? 20 : 200, 1.1), stops = [{ p: door, task: null, face: home.rot }, { p: square, task: 'sweep' as const, face: i ? 1 : 4 }, { p: well, task: 'pickup' as const, face: face(well, ring(85, 12.6)) }, { p: mate, task: 'talk' as const, face: face(mate, h) }, { p: ring(i ? 175 : 265, 9.8), task: 'pickup' as const, face: face(ring(i ? 175 : 265, 9.8), ring(i ? 175 : 265, 12.6)) }].filter((s) => !blocked(s.p) && bank(s.p) > 1);
      const fig = new Figure(WILD as unknown as Side, HOMESPUN); fig.role = 'peasant'; fig.own = true; fig.masked = false; fig.kind = (k + i * 2 + 1) % 4; fig.trade = 'none'; const v: Villager = { fig, at: { ...stops[0].p }, stops, i: Math.floor(Math.random() * stops.length), stay: 0, hid: false, hamlet: k, pace: 2 + i * 0.4 }; v.at = { ...stops[v.i].p }; fig.root.position.set(v.at.x, height(v.at.x, v.at.z), v.at.z); fig.show(); this.folk.push(v);
    } });
  }
  dispose() { for (const h of this.hens) crowd.people.delete(h); for (const v of this.folk) v.fig.hide(); }
  /** `danger` tells whether swords are drawn near a village. */
  update(dt: number, people: Iterable<P>, view: { x: number; z: number; d: number }, danger: (hamlet: number) => boolean) {
    const range = 40 + view.d * 0.9, close = view.d < 170, seen = (p: P) => close && Math.hypot(p.x - view.x, p.z - view.z) < range; let near: P[] | null = null;
    for (const h of this.hens) {
      const p = h.root.position; h.root.visible = view.d < 110 && seen(p); if (!h.root.visible) continue; near ??= [...people]; const f = near.find((q) => Math.abs(q.x - p.x) < 2.2 && Math.abs(q.z - p.z) < 2.2);
      if (f && h.fear <= 0) { const a = Math.atan2(p.x - f.x, p.z - f.z) + (Math.random() - 0.5) * 1.4, q = { x: p.x + Math.sin(a) * 4, z: p.z + Math.cos(a) * 4 }; if (!blocked(q) && dist(q, h.home) < 14) { h.to = q; h.fear = 1.3; } } h.fear = Math.max(0, h.fear - dt);
      const dx = h.to.x - p.x, dz = h.to.z - p.z, d = Math.hypot(dx, dz), want = d < 0.15 ? 0 : h.fear > 0 ? 4.6 : 0.9; h.v += (want - h.v) * Math.min(1, dt * 8);
      if (d > 0.15) { let e = Math.atan2(dx, dz) - h.root.rotation.y; e = Math.atan2(Math.sin(e), Math.cos(e)); h.root.rotation.y += e * Math.min(1, dt * 9); const m = Math.min(d, h.v * dt); p.x += (dx / d) * m; p.z += (dz / d) * m; h.step += m * 9; } else if ((h.wait -= dt) < 0) { const a = Math.random() * 6.28, r = Math.random() * 4.5, q = { x: h.home.x + Math.cos(a) * r, z: h.home.z + Math.sin(a) * r }; if (!blocked(q)) h.to = q; h.wait = 1.5 + Math.random() * 5; }
      p.y = height(p.x, p.z); h.peck += dt; const on = Math.min(1, h.v), eat = on < 0.2 && Math.sin(h.peck * 0.9) > 0 ? Math.max(0, Math.sin(h.peck * 7)) : 0; h.hull.rotation.x = eat * 0.55; h.head.rotation.x = eat * 0.8; h.head.position.z = 0.27 + Math.sin(h.step * 2) * 0.05 * on; h.legs.forEach((l, i) => { l.rotation.x = Math.sin(h.step + i * Math.PI) * 0.7 * on - eat * 0.55; }); h.hull.position.y = h.fear > 0 ? Math.abs(Math.sin(h.step)) * 0.1 : 0;
    }
    // Keep hens from stacking on the same spot.
    for (let i = 0; i < this.hens.length; i++) {
      const a = this.hens[i]; if (!a.root.visible) continue;
      for (let j = i + 1; j < this.hens.length; j++) {
        const b = this.hens[j]; if (!b.root.visible) continue;
        const dx = a.root.position.x - b.root.position.x, dz = a.root.position.z - b.root.position.z;
        if (Math.abs(dx) > 0.75 || Math.abs(dz) > 0.75) continue;
        const d = Math.hypot(dx, dz) || 0.01;
        if (d < 0.75) {
          const push = Math.min((0.75 - d) * 0.5, dt * 1.4), nx = dx / d, nz = dz / d;
          a.root.position.x += nx * push; a.root.position.z += nz * push; a.root.position.y = height(a.root.position.x, a.root.position.z);
          b.root.position.x -= nx * push; b.root.position.z -= nz * push; b.root.position.y = height(b.root.position.x, b.root.position.z);
        }
      }
    }
    for (const v of this.folk) {
      const f = v.fig, risk = danger(v.hamlet), home = v.stops[0], s = risk ? home : v.stops[v.i], dx = s.p.x - v.at.x, dz = s.p.z - v.at.z, d = Math.hypot(dx, dz), sp = d > 0.1 ? Math.min(risk ? 5.5 : v.pace, d * 3 + 0.5) : 0;
      if (d > 0.1) { const m = Math.min(d, sp * dt); v.at.x += (dx / d) * m; v.at.z += (dz / d) * m; f.heading = Math.atan2(dx, dz); v.stay = 5 + Math.random() * 11; f.task = null; if (v.hid && !risk) v.hid = false; }
      else { f.heading = s.face; f.task = risk ? null : s.task; if (risk || (v.i === 0 && v.stay > 1)) v.hid = true; else v.hid = false; if (!risk && (v.stay -= dt) < 0) v.i = (v.i + 1 + Math.floor(Math.random() * (v.stops.length - 1))) % v.stops.length; }
      f.moving = sp; f.root.visible = seen(v.at) && !v.hid; if (!f.root.visible) continue; f.root.position.set(v.at.x, height(v.at.x, v.at.z), v.at.z); f.update(dt);
    }
  }
}
