import * as THREE from 'three';
import { CFG } from '../../shared/config.ts';
import { CASTLES, FORESTS, HAMLETS, LAMPS, bank, dist, inCastle, onBridge, roadDist } from '../../shared/map.ts';
import type { Buyable, Foe, GameEvent, MyUnit, Order, P, Role, Side, Snapshot, Summary, Trick } from '../../shared/types.ts';
import type { Music } from './music.ts';
import type { Sfx, Surface } from './sfx.ts';
import * as T from './text.ts';
import type { Hud } from './hud.ts';
import { Figure } from './world/figure.ts';
import type { Stage } from './world/stage.ts';
import { U } from './world/geo.ts';
import { standY } from './world/terrain.ts';

interface Actor { fig: Figure; buf: { t: number; x: number; z: number }[]; gone: number; ring: THREE.Mesh; mine: MyUnit | null; foe: Foe | null; step: number; x: number; z: number }
const RING = new THREE.RingGeometry(0.98, 1.2, 28).rotateX(-Math.PI / 2);
const DELAY = 0.14;

const surface = (p: P): Surface => (onBridge(p) ? 'wood' : inCastle(0, p) || inCastle(1, p) ? 'stone' : roadDist(p) < 2 ? 'dirt' : bank(p) < 1.6 ? 'mud' : 'grass');
/** What a listener at this point would hear, from 0 to 1. */
export function soundscape(p: P, zoom: number) {
  const near = Math.max(0.25, 1 - Math.max(0, zoom - 30) / 130), fall = (d: number, r: number) => Math.max(0, 1 - Math.max(0, d) / r);
  return { forest: 0.35 + 0.65 * near * Math.max(...FORESTS.map((f) => fall(dist(f, p) - f.r, 14))), water: near * fall(bank(p), 26), castle: near * Math.max(...CASTLES.map((c) => fall(dist(c, p) - 12, 18))), wind: Math.min(1, Math.max(0, zoom - 70) / 90) };
}

/** One match on the client: draws snapshots and turns clicks into orders. */
export class Game {
  snap: Snapshot | null = null;
  selected = new Set<number>();
  notes = new Map<string, Role | 'unknown'>();
  aiming: Trick | null = null;
  onHoverPrint: ((deep: boolean) => void) | null = null;
  private actors = new Map<string, Actor>(); private dying: Actor[] = [];
  private clock = 0; private side: Side; private alarm = 0; private chase = 0; private lastEvent: P | null = null; private keys = new Set<string>();
  private mouse = { x: innerWidth / 2, y: innerHeight / 2, in: false }; private drag: { x: number; y: number; on: boolean } | null = null; private pan: { x: number; y: number } | null = null;
  private marker: THREE.Mesh; private ended: { t: number; at: P | null } | null = null; private off = new AbortController(); private goldWas = 0;
  private stage: Stage; private hud: Hud; private sfx: Sfx; private music: Music; private send: (o: Order) => void;
  edgePan = true;

  constructor(side: Side, stage: Stage, hud: Hud, sfx: Sfx, music: Music, send: (o: Order) => void) {
    this.side = side; this.stage = stage; this.hud = hud; this.sfx = sfx; this.music = music; this.send = send;
    stage.fx.clear(); stage.orbit = null; stage.look(CASTLES[side].x * 0.8, CASTLES[side].z * 0.8 + 2, 58, false);
    this.marker = new THREE.Mesh(new THREE.RingGeometry(1.7, 2.1, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd58a', transparent: true, depthTest: false, toneMapped: false })); this.marker.visible = false; this.marker.renderOrder = 9; stage.scene.add(this.marker);
    this.listen();
  }
  dispose() { this.off.abort(); this.endPan(); for (const a of [...this.actors.values(), ...this.dying]) this.remove(a); this.stage.scene.remove(this.marker); U.uZone.value = 999; this.stage.setVision(null); this.stage.setHamlets(null); }
  private remove(a: Actor) { this.stage.scene.remove(a.fig.root, a.ring); }
  mark(p: P | null) { this.marker.visible = !!p; if (p) this.marker.position.set(p.x, standY(p.x, p.z) + 0.3, p.z); }

  // ---------- snapshots ----------
  receive(s: Snapshot) {
    if (!this.snap) { this.clock = s.time - DELAY; this.goldWas = s.gold; }
    this.snap = s;
    const seen = new Set<string>();
    const put = (key: string, side: Side, u: { x: number; z: number; mode: MyUnit['mode']; masked: boolean }, role: Role | null) => {
      seen.add(key);
      let a = this.actors.get(key);
      if (!a) {
        const ring = new THREE.Mesh(RING, new THREE.MeshBasicMaterial({ color: side ? '#ff6a70' : '#6fa3ff', transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 })); ring.renderOrder = 2;
        a = { fig: new Figure(side), buf: [], gone: 0, ring, mine: null, foe: null, step: 0, x: u.x, z: u.z }; a.fig.root.position.set(u.x, standY(u.x, u.z), u.z); a.fig.heading = Math.atan2(-u.x, -u.z); a.fig.root.rotation.y = a.fig.heading;
        this.actors.set(key, a); this.stage.scene.add(a.fig.root, ring);
      }
      if (a.fig.masked && !u.masked) this.sfx.hood();
      a.buf.push({ t: s.time, x: u.x, z: u.z }); if (a.buf.length > 8) a.buf.shift();
      a.fig.mode = u.mode; a.fig.masked = u.masked; if (role) a.fig.role = role;
      return a;
    };
    for (const u of s.units) put(`m${u.id}`, s.side, u, u.role).mine = u;
    for (const f of s.foes) put(`f${f.id}`, (1 - s.side) as Side, f, f.role ?? null).foe = f;
    for (const [k, a] of this.actors) if (!seen.has(k)) {
      this.actors.delete(k); const id = a.mine?.id; if (id !== undefined) this.selected.delete(id); if (a.foe) this.notes.delete(a.foe.id);
      const fell = !!a.mine || s.events.some((e) => e.e === 'fight' && dist(e, a) < 5 && e.result !== 'lost'); if (fell) a.fig.fall = 0; this.dying.push(a);
    }
    for (const [i, on] of s.lamps) this.stage.fx.setLamp(i, on);
    this.stage.fx.addPrints(s.prints);
    this.stage.setHamlets(s.hamlets);
    U.uZone.value = s.zone ?? 999;
    const src: { x: number; z: number; r: number }[] = s.units.map((u) => ({ x: u.x, z: u.z, r: CFG.visionUnit })); src.push({ ...CASTLES[s.side], r: CFG.visionCastle }); s.hamlets.forEach((h, i) => { if (h.owner === s.side) src.push({ ...HAMLETS[i], r: CFG.visionHamlet }); }); this.stage.setVision(src);
    for (const e of s.events) this.event(e);
    if (s.foes.length || s.prints.some((p) => !p.own)) this.alarm = s.time + 10;
    if (s.gold > this.goldWas + 8) this.sfx.coin(); this.goldWas = s.gold;
    this.music.setTension(s.time < this.chase ? 2 : s.time < this.alarm ? 1 : 0, s.zone !== null);
    this.hud.update(s, this);
  }

  private near(p: P) { return Math.max(0, 1 - Math.hypot(p.x - this.stage.cam.x, p.z - this.stage.cam.z) / (40 + this.stage.cam.d * 0.7)) * Math.max(0.35, 1 - this.stage.cam.d / 260); }
  private event(e: GameEvent) {
    const fx = this.stage.fx, h = this.hud;
    if ('x' in e) this.lastEvent = { x: e.x, z: e.z };
    switch (e.e) {
      case 'birds': fx.flock(e.x, e.z); this.sfx.birds(0.35 + this.near(e) * 0.65); this.alarm = this.snap!.time + 8; h.ping(e, '#d9d4ea'); break;
      case 'lamp': this.sfx.lamp(0.3 + this.near(e)); break;
      case 'lock': fx.pulse(e.x, e.z, 1, 5, 0.9, e.king ? '#ffd15c' : '#ffffff'); this.sfx.lock(e.king); this.chase = this.snap!.time + 9; h.ping(e, '#ffd15c'); if (e.king) h.big(this.snap!.units.some((u) => u.role === 'king' && dist(u, e) < 0.5) ? 'Chwytają Twojego króla!' : 'Masz króla rywala!', 'Trzy sekundy na ratunek'); break;
      case 'fight': {
        fx.burst(e.x, e.z, '#ffe2a8'); this.sfx.clash(); const me = T.ROLE[e.role], foe = T.ROLE_ACC[e.foeRole];
        h.toast(e.result === 'won' ? `${me} pokonuje ${foe}.` : e.result === 'lost' ? `${me} przegrywa. To był ${T.ROLE[e.foeRole].toLowerCase()}.` : e.result === 'scout' ? `Chłop zdemaskował ${foe} i poległ.` : `${me} trafia na równego sobie. Obaj znikają.`.replace('Wiedźma trafia na równego sobie. Obaj znikają', 'Wiedźma trafia na równą sobie. Obie znikają'), e.result === 'won' ? 'good' : 'bad'); break;
      }
      case 'saved': h.toast('Król uratowany w ostatniej chwili!', 'good'); break;
      case 'captured': this.sfx.flag(e.side === this.side); this.lastEvent = HAMLETS[e.hamlet]; fx.pulse(HAMLETS[e.hamlet].x, HAMLETS[e.hamlet].z, 2, 12, 1.4, e.side ? '#ff6a70' : '#6fa3ff'); h.ping(HAMLETS[e.hamlet], '#ffd15c'); h.toast(e.side === this.side ? `${T.HAMLET[e.hamlet]} jest Twoja.` : `${T.HAMLET[e.hamlet]}: rywal wciągnął flagę. Jego król tam był!`, e.side === this.side ? 'good' : 'bad'); break;
      case 'fake': this.sfx.fake(); h.toast(`${T.HAMLET[e.hamlet]}: flaga opadła. To był podstęp.`); break;
      case 'spawn': this.sfx.spawn(); h.toast(`${T.ROLE[e.role]} wychodzi z zamku.`); break;
      case 'zone': if (e.stage === 'unmask') this.sfx.unhood(); else this.sfx.horn(); if (e.stage === 'warn') h.big('Nadciąga mgła', 'Za pół minuty dolina zacznie się zamykać'); if (e.stage === 'start') h.big('Dolina się zamyka', 'Kieruj wszystkich ku wyspie'); if (e.stage === 'unmask') h.big('Kaptury opadają', 'Od teraz nikt się nie ukryje'); break;
      case 'zoneLoss': h.toast(`${T.ROLE[e.role]} ginie we mgle.`, 'bad'); break;
      case 'denied': this.sfx.no(); h.toast(T.DENIED[e.why]); break;
    }
  }

  /** Final moment: the camera flies to the losing king. */
  finish(sum: Summary) {
    const loser = sum.winner === null ? null : ((1 - sum.winner) as Side), path = loser === null ? null : sum.paths[loser], at = path?.[path.length - 1] ?? null;
    this.ended = { t: 0, at }; this.selected.clear(); this.stage.setVision(null);
    if (at && (sum.reason === 'king' || sum.reason === 'zone')) { this.stage.look(at.x, at.z, 26); this.stage.fx.burst(at.x, at.z, '#ffd15c', 34, 8); }
  }

  // ---------- frame ----------
  update(dt: number) {
    const s = this.snap; if (!s) return;
    this.clock += dt; const want = s.time - DELAY; this.clock += (want - this.clock) * Math.min(1, dt * 3); if (Math.abs(want - this.clock) > 0.7) this.clock = want;
    this.steer(dt);
    for (const a of this.actors.values()) this.animate(a, dt);
    this.dying = this.dying.filter((a) => { a.gone += dt; a.fig.update(dt); a.ring.visible = false; const slow = a.fig.fall >= 0; if (!slow || a.gone > 1.1) a.fig.root.scale.multiplyScalar(Math.max(0.01, 1 - dt * 9)); if (a.gone > (slow ? 1.6 : 0.45)) { this.remove(a); return false; } return true; });
    if (this.marker.visible) this.marker.scale.setScalar(1 + Math.sin(performance.now() / 220) * 0.12);
    this.hover();
  }
  private animate(a: Actor, dt: number) {
    const b = a.buf, t = this.clock; let i = b.length - 1; while (i > 0 && b[i - 1].t > t) i--;
    const q = b[i], p = b[Math.max(0, i - 1)], k = q.t > p.t ? Math.max(0, Math.min(1, (t - p.t) / (q.t - p.t))) : 1, x = p.x + (q.x - p.x) * k, z = p.z + (q.z - p.z) * k, f = a.fig;
    const vx = x - a.x, vz = z - a.z, sp = Math.hypot(vx, vz) / Math.max(dt, 0.001); f.moving += (sp - f.moving) * Math.min(1, dt * 12); if (sp > 0.6) f.heading = Math.atan2(vx, vz);
    a.x = x; a.z = z; const y = standY(x, z); f.root.position.set(x, y, z); f.update(dt);
    a.step += sp * dt; if (a.step > 2.1) { a.step = 0; this.sfx.step(this.near(a) * (this.stage.cam.d < 95 ? 1 : 0), surface(a)); }
    const sel = !!a.mine && this.selected.has(a.mine.id), m = a.ring.material as THREE.MeshBasicMaterial; a.ring.position.set(x, y + 0.14, z); a.ring.scale.setScalar(sel ? 1.18 + Math.sin(performance.now() / 260) * 0.05 : 1); m.color.set(sel ? '#fff0c4' : f.side ? '#ff6a70' : '#6fa3ff'); m.opacity = sel ? 1 : a.mine ? 0.55 : 0.4;
  }
  /** Icons and notes that float above heads. */
  labels() {
    const out: { key: string; x: number; y: number; role: Role | 'unknown'; mine: boolean; sel: boolean; sub: string; warn: boolean }[] = [];
    for (const [key, a] of this.actors) {
      const n = a.foe ? this.notes.get(a.foe.id) : undefined; if (a.foe && !n) continue;
      const p = this.stage.project(a.x, a.fig.root.position.y + 4.3, a.z); if (!p.ok) continue;
      out.push({ key, x: p.x, y: p.y, role: a.mine ? a.mine.role : n!, mine: !!a.mine, sel: !!a.mine && this.selected.has(a.mine.id), sub: a.mine ? (a.mine.outside > 0 ? `mgła ${Math.ceil(CFG.zoneGrace - a.mine.outside)} s` : a.mine.hidden ? 'w zasadzce' : a.mine.mode === 'flag' ? 'przy fladze' : '') : '', warn: !!a.mine && (a.mine.seen || a.mine.outside > 0) });
    }
    return out;
  }

  // ---------- input ----------
  private listen() {
    const o = { signal: this.off.signal }, el = this.stage.renderer.domElement;
    el.addEventListener('contextmenu', (e) => e.preventDefault(), o);
    el.addEventListener('pointerdown', (e) => {
      this.hud.closeNote(); if (this.ended) return;
      if (e.button === 1 || (e.button === 2 && !this.aiming && !this.selected.size)) { e.preventDefault(); this.pan = { x: e.clientX, y: e.clientY }; el.setPointerCapture(e.pointerId); document.body.classList.add('panning'); return; }
      if (e.button === 0) { if (this.aiming) { this.aim(e.clientX, e.clientY); return; } this.drag = { x: e.clientX, y: e.clientY, on: false }; el.setPointerCapture(e.pointerId); }
      if (e.button === 2) { if (this.aiming) { this.setAim(null); return; } this.command(e.clientX, e.clientY); }
    }, o);
    addEventListener('pointermove', (e) => {
      this.mouse = { x: e.clientX, y: e.clientY, in: true };
      if (this.pan) { this.stage.dragBy(this.pan.x, this.pan.y, e.clientX, e.clientY); this.pan = { x: e.clientX, y: e.clientY }; }
      if (this.drag) { if (!this.drag.on && Math.hypot(e.clientX - this.drag.x, e.clientY - this.drag.y) > 6) this.drag.on = true; if (this.drag.on) this.hud.box(this.drag.x, this.drag.y, e.clientX, e.clientY); }
    }, o);
    addEventListener('pointerup', (e) => {
      if (this.pan && (e.button === 1 || e.button === 2)) this.endPan();
      if (e.button !== 0 || !this.drag) return;
      const d = this.drag; this.drag = null; this.hud.box(0, 0, 0, 0);
      if (d.on) { const x0 = Math.min(d.x, e.clientX), x1 = Math.max(d.x, e.clientX), y0 = Math.min(d.y, e.clientY), y1 = Math.max(d.y, e.clientY); if (!e.shiftKey) this.selected.clear(); for (const a of this.actors.values()) if (a.mine) { const p = this.stage.project(a.x, a.fig.root.position.y + 1.4, a.z); if (p.x > x0 && p.x < x1 && p.y > y0 && p.y < y1) this.selected.add(a.mine.id); } this.refresh(); return; }
      const a = this.actorAt(e.clientX, e.clientY);
      if (a?.mine) { if (!e.shiftKey) this.selected.clear(); if (e.shiftKey && this.selected.has(a.mine.id)) this.selected.delete(a.mine.id); else this.selected.add(a.mine.id); this.sfx.click(); }
      else if (a?.foe && !a.foe.role) { const id = a.foe.id; this.hud.openNote(e.clientX, e.clientY, (r) => { if (r) this.notes.set(id, r); else this.notes.delete(id); }); }
      else if (!e.shiftKey) this.selected.clear();
      this.refresh();
    }, o);
    el.addEventListener('wheel', (e) => { e.preventDefault(); this.stage.zoomAt(e.clientX, e.clientY, Math.exp(Math.max(-120, Math.min(120, e.deltaY)) * 0.0016)); }, { ...o, passive: false });
    document.addEventListener('pointerleave', () => { this.mouse.in = false; }, o); addEventListener('pointercancel', () => this.endPan(), o); addEventListener('blur', () => { this.endPan(); this.keys.clear(); this.mouse.in = false; }, o);
    addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement || this.ended || this.hud.modal()) return;
      this.keys.add(e.code); const ks: Trick[] = ['boots', 'stone', 'lamp', 'felt'];
      if (/^Digit[1-4]$/.test(e.code)) this.trick(ks[Number(e.code[5]) - 1]);
      else if (e.code === 'Tab') { e.preventDefault(); this.cycle(e.shiftKey ? -1 : 1); }
      else if (e.code === 'Space') { e.preventDefault(); if (this.lastEvent) this.stage.look(this.lastEvent.x, this.lastEvent.z); }
      else if (e.code === 'KeyK') { const k = this.snap?.units.find((u) => u.role === 'king'); if (k) this.focus(k.id); }
      else if (e.code === 'KeyX' && this.selected.size) this.send({ t: 'stop', ids: [...this.selected] });
      else if (e.code === 'KeyE') { this.selected = new Set(this.snap?.units.map((u) => u.id)); this.refresh(); }
    }, o);
    addEventListener('keyup', (e) => this.keys.delete(e.code), o);
  }
  private endPan() { this.pan = null; document.body.classList.remove('panning'); }
  cancel() { if (this.aiming) { this.setAim(null); return true; } if (this.selected.size) { this.selected.clear(); this.refresh(); return true; } return false; }
  refresh() { if (this.snap) this.hud.update(this.snap, this); }
  private cycle(d: number) { const us = this.snap?.units ?? []; if (!us.length) return; const i = us.findIndex((u) => this.selected.has(u.id)); this.focus(us[(i + d + us.length) % us.length].id); }
  focus(id: number) { const u = this.snap?.units.find((q) => q.id === id); if (!u) return; this.selected = new Set([id]); this.stage.look(u.x, u.z, Math.min(this.stage.goal.d, 70)); this.refresh(); }
  private steer(dt: number) {
    if (this.ended || this.hud.modal()) return;
    let x = 0, z = 0; const k = this.keys, m = this.mouse, e = 5;
    if (k.has('KeyA') || k.has('ArrowLeft')) x--; if (k.has('KeyD') || k.has('ArrowRight')) x++; if (k.has('KeyW') || k.has('ArrowUp')) z--; if (k.has('KeyS') || k.has('ArrowDown')) z++;
    if (this.edgePan && m.in && !this.drag && !this.pan && document.hasFocus()) { if (m.x < e) x--; if (m.x > innerWidth - e) x++; if (m.y < e) z--; if (m.y > innerHeight - e) z++; }
    const v = dt * (14 + this.stage.cam.d * 0.55); this.stage.goal.x += x * v; this.stage.goal.z += z * v;
  }
  private actorAt(px: number, py: number): Actor | null {
    let best: Actor | null = null, bd = Infinity; const r = Math.max(20, 1400 / this.stage.cam.d);
    for (const a of this.actors.values()) { const p = this.stage.project(a.x, a.fig.root.position.y + 1.5, a.z), d = Math.hypot(p.x - px, (p.y - py) * 0.75); if (p.ok && d < r && d < bd) { bd = d; best = a; } }
    return best;
  }
  private command(px: number, py: number) {
    const ids = [...this.selected]; if (!ids.length) return;
    const a = this.actorAt(px, py), p = this.stage.pick(px, py);
    if (a?.foe) {
      const f = ids.filter((id) => this.snap!.units.find((u) => u.id === id)?.role !== 'king');
      if (!f.length) { this.sfx.no(); this.hud.toast('Król nie walczy. Wyślij kogoś innego.'); return; }
      this.send({ t: 'attack', ids: f, target: a.foe.id }); this.stage.fx.pulse(a.x, a.z, 2.4, 1.2, 0.5, '#ff8080'); this.sfx.order(); return;
    }
    if (!p) return;
    const h = HAMLETS.findIndex((q) => dist(q, p) < 3.4);
    if (h >= 0 && this.snap!.hamlets[h].owner !== this.side) {
      const king = this.snap!.units.find((u) => u.role === 'king' && ids.includes(u.id));
      this.send({ t: 'flag', ids: king ? [king.id, ...ids.filter((i) => i !== king.id)] : ids, hamlet: h }); this.stage.fx.pulse(HAMLETS[h].x, HAMLETS[h].z, 1, 3.6, 0.6, '#ffd58a');
    } else { this.send({ t: 'move', ids, x: p.x, z: p.z }); this.stage.fx.pulse(p.x, p.z, 0.4, 1.7, 0.5, '#fff0c4'); }
    this.sfx.order();
  }
  buy(role: Buyable) { this.send({ t: 'buy', role }); this.sfx.buy(); }
  lookAt(x: number, z: number) { this.stage.look(x, z); }
  /** Corners of the visible ground, for the small map. */
  viewBox(): P[] { return [[0, 0], [innerWidth, 0], [innerWidth, innerHeight], [0, innerHeight]].map(([x, y]) => this.stage.pick(x, y) ?? { x: 0, z: -60 }); }
  primary(): MyUnit | null { return this.snap?.units.find((u) => this.selected.has(u.id)) ?? null; }
  trick(t: Trick) {
    const u = this.primary(); if (!u) { this.hud.toast('Najpierw zaznacz postać.'); this.sfx.no(); return; }
    if (this.snap!.gold < CFG.tricks[t]) { this.hud.toast(T.DENIED.gold); this.sfx.no(); return; }
    if (t === 'stone') { this.setAim(this.aiming ? null : 'stone'); return; }
    this.send({ t: 'trick', id: u.id, trick: t }); this.sfx.trick();
  }
  private setAim(t: Trick | null) { this.aiming = t; document.body.classList.toggle('aiming', !!t); this.refresh(); }
  private aim(px: number, py: number) { const u = this.primary(), p = this.stage.pick(px, py); this.setAim(null); if (u && p) { this.send({ t: 'trick', id: u.id, trick: 'stone', x: p.x, z: p.z }); this.sfx.throwStone(); } }
  private hoverAt = 0;
  private hover() {
    if (performance.now() - this.hoverAt < 90) return; this.hoverAt = performance.now();
    if (!this.mouse.in || this.hud.modal() || this.drag?.on) { this.hud.tip(null); return; }
    const top = document.elementFromPoint(this.mouse.x, this.mouse.y); if (top !== this.stage.renderer.domElement) { this.hud.tip(null); return; }
    const a = this.actorAt(this.mouse.x, this.mouse.y), u = this.primary();
    if (a?.mine) return this.hud.tip(`<b>${T.ROLE[a.mine.role]}</b>${T.ABOUT[a.mine.role]}`, this.mouse);
    if (a?.foe) return this.hud.tip(a.foe.role ? `<b>${T.ROLE[a.foe.role]}</b>Bez kaptura. ${u && u.role !== 'king' ? `Twój ${T.ROLE[u.role].toLowerCase()}: ${T.RISK[u.role].toLowerCase()}`.replace('Twój wiedźma', 'Twoja wiedźma') : ''}` : `<b>Kto to?</b>${u ? `${T.ROLE[u.role]}: ${T.RISK[u.role].toLowerCase()}` : 'Kliknij, aby zapisać swój domysł.'}`, this.mouse);
    const p = this.stage.pick(this.mouse.x, this.mouse.y); if (!p) return this.hud.tip(null);
    const t = this.stage.fx.printNear(p.x, p.z);
    if (t) { this.onHoverPrint?.(t.p.deep); return this.hud.tip(`<b>${t.p.deep ? 'Głębokie ślady' : 'Zwykłe ślady'}</b>Sprzed około ${Math.max(5, Math.round(t.age / 5) * 5)} s.`, this.mouse); }
    const h = HAMLETS.findIndex((q) => dist(q, p) < 3.4); if (h >= 0) return this.hud.tip(`<b>${T.HAMLET[h]}</b>${this.snap!.hamlets[h].owner === this.side ? 'Twoja. Daje 20 złota na minutę.' : 'Kliknij prawym, aby wciągnąć flagę. Naprawdę przejmie ją tylko król.'}`, this.mouse);
    const l = LAMPS.findIndex((q) => dist(q, p) < 1.5); if (l >= 0) return this.hud.tip('<b>Latarnia</b>Gaśnie, gdy obok przechodzi wiedźma.', this.mouse);
    this.hud.tip(null);
  }
}
