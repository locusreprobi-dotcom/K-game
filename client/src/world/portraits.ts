import * as THREE from 'three';
import type { Side } from '../../../shared/types.ts';
import type { Skin } from '../skins.ts';
import { cloak, costume, arm, hood, logs } from './figure.ts';
import { Geo, WORN } from './geo.ts';
import { shape } from './tower.ts';

/*
 * Every coloured icon of the interface is a small render of a real model, so an icon looks like the thing it stands for,
 * and people wear the chosen skin.
 */
const PX = 128;
type Shot = { parts: { g: THREE.BufferGeometry; at?: [number, number, number] }[]; y: number; r: number; yaw?: number; pitch?: number };
const one = (g: Geo, y: number, r: number, yaw = 0.45, pitch = 0.2): Shot => ({ parts: [{ g: g.build() }], y, r, yaw, pitch });
const ROLES = { king: [2.72, 0.86], knight: [2.72, 0.84], thief: [2.6, 0.74], witch: [2.86, 1.08], peasant: [2.56, 0.9] } as const;

function people(s: Skin): Record<string, Shot> {
  const out: Record<string, Shot> = { unknown: { parts: [{ g: cloak(s) }, { g: hood(s), at: [0, 2.12, 0] }], y: 2.38, r: 0.88, yaw: 0.35, pitch: 0.05 } };
  for (const [k, [y, r]] of Object.entries(ROLES)) out[k] = { parts: [{ g: costume(k as keyof typeof ROLES, s) }, ...(k === 'knight' || k === 'peasant' ? [] : [{ g: arm(k as keyof typeof ROLES, s), at: [0.56, 1.86, 0] as [number, number, number] }])], y, r, yaw: 0.42, pitch: 0.06 };
  return out;
}
function cloud(g: Geo, c: string) { g.lump(0.62, c, -0.45, 0.5, 0, 0.05, 2, 0.85, 0.03).lump(0.8, c, 0.25, 0.66, 0, 0.05, 2, 0.85, 0.03).lump(0.5, c, 0.95, 0.45, 0, 0.05, 2, 0.85, 0.03); }
function things(side: Side): Record<string, Shot> {
  const s = WORN[side], out: Record<string, Shot> = {};
  { const g = new Geo(5); for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.17, z = (i % 3 - 1) * 0.16, L = 1.25 + (i % 2) * 0.16, x = Math.sin(a), y = Math.cos(a); g.box(0.06, 2, 0.06, '#c9a24a', x * 0.35, y * 0.35 - 0.35, z, [0, 0, -a]); for (let k = 0; k < 5; k++) for (const s of [-1, 1]) g.ball(0.12, k % 2 ? '#ffd45a' : '#f2b431', x * (L - 0.45 + k * 0.17) + y * s * 0.09, y * (L - 0.45 + k * 0.17) - x * s * 0.09 - 0.25, z, 0, 1.45); } g.cyl(0.36, 0.36, 0.2, 9, '#8a5a34', 0, -0.52, 0); out.food = one(g, 0, 1.36, 0.15, 0.05); }
  out.wood = { parts: [{ g: logs() }], y: 0.12, r: 0.86, yaw: 0.75, pitch: 0.42 };
  { const t = shape(side, 1); out.tower = { parts: [{ g: t.body }], y: 4.5, r: 4.9, yaw: 0.6, pitch: 0.3 }; const k = shape(side, 2); out.up = { parts: [{ g: k.body }], y: 6, r: 6.4, yaw: 0.6, pitch: 0.3 }; }
  { const g = new Geo(6); g.cyl(1, 1, 0.16, 6, s.trim, 0, 0, 0, [Math.PI / 2, 0, 0]); g.cone(1, 0.95, 6, s.trim, 0, -0.98, 0, [Math.PI, 0, 0]); g.cyl(0.84, 0.84, 0.24, 6, s.main, 0, 0.02, 0.02, [Math.PI / 2, 0, 0]); g.cyl(0.46, 0.42, 0.22, 10, '#ffcf4d', 0, -0.12, 0.3); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; g.cone(0.13, 0.42, 4, '#ffdf7a', Math.sin(a) * 0.42, 0.14, 0.3 + Math.cos(a) * 0.42); } out.shield = one(g, -0.2, 1.22, 0.25, 0.1); }
  { const g = new Geo(7); for (const [x, y, z] of [[-0.45, 0, 0.75], [0.35, 0, 0.1], [-0.35, 0, -0.65]]) { g.box(0.42, 0.12, 0.6, '#ffc93c', x, y, z); g.ball(0.21, '#ffd95e', x, y, z + 0.33, 1, 0.35); g.ball(0.19, '#ffb928', x, y, z - 0.33, 1, 0.4); } g.cyl(0.42, 0.38, 0.24, 10, '#ffcf4d', 0.5, 1.12, -0.5); for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283; g.cone(0.11, 0.36, 4, '#ffe48c', 0.5 + Math.sin(a) * 0.4, 1.38, -0.5 + Math.cos(a) * 0.4); } out.crown = one(g, 0.45, 1.3, 0.35, 0.7); }
  { const g = new Geo(8); g.ball(0.62, '#ffd23f', 0, 0, 0, 2, 1, 0.03); for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283; g.cone(0.17, 0.5, 4, '#ffb020', Math.sin(a) * 0.98, Math.cos(a) * 0.98, 0, [0, 0, -a]); } out.sun = one(g, 0, 1.3, 0, 0); }
  { const g = new Geo(9); cloud(g, '#dbe6f2'); for (let i = 0; i < 5; i++) g.cone(0.13, 0.5, 5, '#4aa8ff', -0.6 + i * 0.36, -0.42 - (i % 2) * 0.28, 0.2); out.rain = one(g, 0.2, 1.22, 0, 0.05); }
  { const g = new Geo(10); cloud(g, '#8f9bb0'); g.tri([0.35, 0, 0.7], [-0.25, -0.62, 0.7], [0.15, -0.55, 0.7], '#ffd23f'); g.tri([0.1, -0.42, 0.72], [0.5, -0.5, 0.72], [-0.1, -1.15, 0.72], '#ffd23f'); g.tri([0.15, -0.55, 0.7], [-0.25, -0.62, 0.7], [0.35, 0, 0.7], '#ffd23f'); g.tri([-0.1, -1.15, 0.72], [0.5, -0.5, 0.72], [0.1, -0.42, 0.72], '#ffd23f'); out.storm = one(g, 0.12, 1.24, 0, 0.05); }
  { const g = new Geo(11); for (let i = 0; i < 4; i++) g.box(1.9 - (i % 2) * 0.5, 0.24, 0.24, i % 2 ? '#a9bccd' : '#e2ebf3', (i % 2 ? -0.2 : 0.12), 0.66 - i * 0.44, 0); out.fog = one(g, 0, 1.25, 0.2, 0.05); }
  { const g = new Geo(12); g.box(0.12, 2.4, 0.12, '#7a553c', -0.7, 0, 0); g.ball(0.16, '#ffcf4d', -0.7, 1.26, 0, 1); for (let i = 0; i < 4; i++) g.box(0.4, 0.95 - i * 0.03, 0.09, '#f4efe4', -0.42 + i * 0.39, 0.62 + Math.sin(i * 1.2) * 0.07, Math.sin(i * 1.3) * 0.12, [0, Math.cos(i * 1.3) * 0.3, 0]); out.flag = one(g, 0.05, 1.3, 0.15, 0.05); }
  { const g = new Geo(13); for (const k of [-1, 1]) g.at(0, 0, k * 0.08, 0, () => { g.box(0.24, 1.9, 0.07, '#e4ebf6', k * 0.12, 0.25, 0, [0, 0, k * 0.72]); g.box(0.62, 0.14, 0.16, '#e0a92e', k * -0.5, -0.48, 0, [0, 0, k * 0.72]); g.box(0.14, 0.42, 0.14, '#6f4c34', k * -0.68, -0.68, 0, [0, 0, k * 0.72]); }); out.fight = one(g, 0.1, 1.12, 0, 0.05); }
  { const g = new Geo(14); g.lump(0.95, '#f7f4ec', 0, 0, 0, 0.02, 2, 0.62, 0.02); g.ball(0.42, '#3a86d8', 0, 0, 0.62, 2, 1, 0.03); g.ball(0.2, '#141225', 0, 0, 0.95, 1); g.ball(0.08, '#ffffff', 0.12, 0.13, 1.1, 1); out.eye = one(g, 0, 1.08, 0.1, 0.02); }
  return out;
}

let kit: { scene: THREE.Scene; cam: THREE.OrthographicCamera; rt: THREE.WebGLRenderTarget; mat: THREE.Material } | null = null;
function shoot(r: THREE.WebGLRenderer, q: Shot): string {
  if (!kit) {
    const scene = new THREE.Scene(), key = new THREE.DirectionalLight('#fff2dc', 3), fill = new THREE.DirectionalLight('#a9c4ff', 1.1); key.position.set(3, 5, 6); fill.position.set(-5, 1, 3); scene.add(new THREE.HemisphereLight('#ffffff', '#8a80a8', 2), key, fill);
    kit = { scene, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 80), rt: new THREE.WebGLRenderTarget(PX, PX, { samples: 4 }), mat: new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }) };
  }
  const { scene, cam, rt, mat } = kit, ms = q.parts.map(({ g, at }) => { const m = new THREE.Mesh(g, mat); if (at) m.position.set(...at); scene.add(m); return m; }), yaw = q.yaw ?? 0.45, pitch = q.pitch ?? 0.1;
  cam.left = cam.bottom = -q.r; cam.right = cam.top = q.r; cam.position.set(Math.sin(yaw) * Math.cos(pitch) * 30, q.y + Math.sin(pitch) * 30, Math.cos(yaw) * Math.cos(pitch) * 30); cam.lookAt(0, q.y, 0); cam.updateProjectionMatrix();
  const was = r.getRenderTarget(), old = new THREE.Color(), alpha = r.getClearAlpha(); r.getClearColor(old); r.setRenderTarget(rt); r.setClearColor(0, 0); r.clear(); r.render(scene, cam);
  const px = new Uint8Array(PX * PX * 4); r.readRenderTargetPixels(rt, 0, 0, PX, PX, px); r.setRenderTarget(was); r.setClearColor(old, alpha); for (const m of ms) { scene.remove(m); m.geometry.dispose(); }
  const a = document.createElement('canvas'), b = document.createElement('canvas'); a.width = a.height = b.width = b.height = PX; const x = a.getContext('2d')!, im = x.createImageData(PX, PX);
  for (let j = 0; j < PX; j++) for (let i = 0; i < PX; i++) { const f = ((PX - 1 - j) * PX + i) * 4, t = (j * PX + i) * 4, al = px[f + 3]; for (let k = 0; k < 3; k++) im.data[t + k] = Math.min(255, 262 * (px[f + k] / Math.max(1, al)) ** 0.4545); im.data[t + 3] = al; }
  x.putImageData(im, 0, 0);
  // A dark rim keeps the picture readable on any background.
  const y = b.getContext('2d')!; for (let i = 0; i < 16; i++) y.drawImage(a, Math.cos(i * 0.3927) * 4.5, Math.sin(i * 0.3927) * 4.5); y.globalCompositeOperation = 'source-in'; y.fillStyle = '#17112b'; y.fillRect(0, 0, PX, PX); y.globalCompositeOperation = 'source-over'; y.drawImage(a, 0, 0); return b.toDataURL('image/png');
}
const made = new Map<string, string>(); let sheet: HTMLStyleElement | null = null;
/** Draws the icons for both sides. `mine` is the side that the plain classes refer to. */
export function drawIcons(r: THREE.WebGLRenderer, mine: Side) {
  const css: string[] = [], rule = (sel: string, k: string, url: string) => css.push(`${sel}.ic.${k}{background-image:url(${url})}`), get = (key: string, q: () => Shot) => { let u = made.get(key); if (!u) made.set(key, (u = shoot(r, q()))); return u; };
  for (const side of [0, 1] as Side[]) { const s = WORN[side], all = people(s); for (const k of Object.keys(all)) { const u = get(`${s.name}${k}`, () => all[k]); if (side === mine) rule('', k, u); rule(side === mine ? '.ours ' : '.foe ', k, u); rule(side ? '.red ' : '.blue ', k, u); } }
  const s = WORN[mine], t = things(mine); for (const k of Object.keys(t)) rule('', k, get(['tower', 'up', 'shield'].includes(k) ? `${s.name}${k}` : k, () => t[k])); { const f = things((1 - mine) as Side); rule('.foe ', 'tower', get(`${WORN[1 - mine].name}tower`, () => f.tower)); }
  if (!sheet) document.head.append((sheet = document.createElement('style'))); sheet.textContent = css.join('\n');
}
