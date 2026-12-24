import * as THREE from 'three';
import { CFG } from '../../shared/config.ts';
import { CASTLES, FORESTS, HAMLETS, HOMES, FIELDS, SITES, VILLAGE_R, bank, dist, inCastle, onBridge, roadDist } from '../../shared/map.ts';
import type { Buyable, Foe, GameEvent, MyUnit, Order, P, Role, Side, Snapshot, Summary } from '../../shared/types.ts';
import type { Music } from './music.ts';
import type { Sfx, Surface } from './sfx.ts';
import * as T from './text.ts';
import type { Hud } from './hud.ts';
import { Figure } from './world/figure.ts';
import type { Stage } from './world/stage.ts';
import { U } from './world/geo.ts';
import { standY } from './world/terrain.ts';

interface Actor { fig: Figure; buf: { t: number; x: number; z: number }[]; gone: number; ring: THREE.Mesh; mine: MyUnit | null; foe: Foe | null; step: number; chop: number; x: number; z: number }
const RING = new THREE.RingGeometry(0.98, 1.2, 28).rotateX(-Math.PI / 2);
const DELAY = 0.14;
/** What to do next, in one sentence, with a place to look at. */
export interface Advice { icon: 'king' | 'food' | 'wood' | 'flag' | 'eye' | 'knight' | 'peasant' | 'shield'; text: string; at: P | null; pick?: number[]; urgent?: boolean }
export const FIGHTERS: Role[] = ['knight', 'thief', 'witch'];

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
  onHoverPrint: ((king: boolean) => void) | null = null;
  private actors = new Map<string, Actor>(); private dying: Actor[] = [];
  private clock = 0; private side: Side; private alarm = 0; private chase = 0; private lastEvent: P | null = null; private keys = new Set<string>();
  private mouse = { x: innerWidth / 2, y: innerHeight / 2, in: false }; private drag: { x: number; y: number; on: boolean } | null = null; private pan: { x: number; y: number } | null = null;
  private marker: THREE.Mesh; private ended: { t: number; at: P | null } | null = null; private off = new AbortController(); 
  private stage: Stage; private hud: Hud; private sfx: Sfx; private music: Music; private send: (o: Order) => void;
  edgePan = true;

  constructor(side: Side, stage: Stage, hud: Hud, sfx: Sfx, music: Music, send: (o: Order) => void) {
    this.side = side; this.stage = stage; this.hud = hud; this.sfx = sfx; this.music = music; this.send = send;
    stage.fx.clear(); stage.woods.reset(); stage.fx.setFoe((1 - side) as Side); stage.orbit = null; stage.look(HOMES[side].x * 0.97, HOMES[side].z * 0.97, 74, false); stage.setTime(0.12);
    this.marker = new THREE.Mesh(new THREE.RingGeometry(1.7, 2.1, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd58a', transparent: true, depthTest: false, toneMapped: false })); this.marker.visible = false; this.marker.renderOrder = 9; stage.scene.add(this.marker);
    this.listen();
  }
  dispose() { this.off.abort(); this.endPan(); for (const a of [...this.actors.values(), ...this.dying]) this.remove(a); this.stage.scene.remove(this.marker); U.uZone.value = 999; this.stage.setVision(null); this.stage.setHamlets(null); }
  private remove(a: Actor) { this.stage.scene.remove(a.fig.root, a.ring); }
  mark(p: P | null) { this.marker.visible = !!p; if (p) this.marker.position.set(p.x, standY(p.x, p.z) + 0.3, p.z); }

  // ---------- snapshots ----------
  /** Where the rival king was last known to be. */
  kingSeen: { at: P; time: number; name: string } | null = null; private pops: { x: number; z: number; t: number; el: string; kind: string }[] = []; private kingHurt = -99; private crownAt: { at: P; time: number } | null = null; private dayAt = -9;
  receive(s: Snapshot) {
    if (s.time - this.dayAt > 1) { this.dayAt = s.time; this.stage.setTime(0.12 + 0.88 * Math.min(1, s.time / 900) ** 1.4); }
    if (!this.snap) { this.clock = s.time - DELAY; }
    this.snap = s;
    const seen = new Set<string>();
    const put = (key: string, side: Side, u: { x: number; z: number; mode: MyUnit['mode']; masked: boolean }, role: Role | null) => {
      seen.add(key);
      let a = this.actors.get(key);
      if (!a) {
        const ring = new THREE.Mesh(RING, new THREE.MeshBasicMaterial({ color: side ? '#ff6a70' : '#6fa3ff', transparent: true, opacity: 0.5, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -8 })); ring.renderOrder = 2;
        a = { fig: new Figure(side), buf: [], gone: 0, ring, mine: null, foe: null, step: 0, chop: 0, x: u.x, z: u.z }; a.fig.root.position.set(u.x, standY(u.x, u.z), u.z); a.fig.heading = Math.atan2(-u.x, -u.z); a.fig.root.rotation.y = a.fig.heading;
        this.actors.set(key, a); this.stage.scene.add(a.fig.root, ring);
      }
      if (a.fig.masked && !u.masked) this.sfx.hood();
      a.buf.push({ t: s.time, x: u.x, z: u.z }); if (a.buf.length > 8) a.buf.shift();
      a.fig.mode = u.mode; a.fig.masked = u.masked; if (role) a.fig.role = role;
      return a;
    };
    for (const u of s.units) { const a = put(`m${u.id}`, s.side, u, u.role); a.mine = u; a.fig.own = true; a.fig.load = u.load; }
    for (const f of s.foes) { const a = put(`f${f.id}`, (1 - s.side) as Side, f, f.role ?? null); a.foe = f; a.fig.load = f.load; }
    for (const [k, a] of this.actors) if (!seen.has(k)) {
      this.actors.delete(k); const id = a.mine?.id; if (id !== undefined) this.selected.delete(id);
      const fell = !!a.mine || s.events.some((e) => e.e === 'slain' && !e.mine && dist(e, a) < 3); if (fell) a.fig.fall = 0; this.dying.push(a);
    }
    for (const [i, n] of s.forests) this.stage.woods.set(i, n, [...s.units, ...s.foes].filter((u) => u.mode === 'work' || u.load === 'wood').filter((u) => dist(u, FORESTS[i]) < FORESTS[i].r + 4));
    for (const q of s.prints) if (q.king && q.age < 50 && (!this.crownAt || s.time - q.age > this.crownAt.time)) { if (!this.crownAt || s.time - this.crownAt.time > 45) { this.hud.toast('Złote ślady! Tędy szedł król rywala albo ktoś, kto go udaje.', 'good'); this.hud.ping(q, '#ffd15c'); } this.crownAt = { at: { x: q.x, z: q.z }, time: s.time - q.age }; }
    this.stage.fx.addPrints(s.prints);
    this.stage.setHamlets(s.hamlets);
    U.uZone.value = s.zone ?? 999;
    const src: { x: number; z: number; r: number }[] = s.units.map((u) => ({ x: u.x, z: u.z, r: CFG.visionUnit })); src.push({ ...HOMES[s.side], r: CFG.visionHome }); s.hamlets.forEach((h, i) => { if (h.owner === s.side) src.push({ ...HAMLETS[i], r: CFG.visionHamlet }); }); this.stage.setVision(src);
    for (const e of s.events) this.event(e);
    if (s.foes.length || s.prints.length) this.alarm = s.time + 10;
    const kf = s.foes.find((f) => f.role === 'king'); if (kf) this.kingSeen = { at: { x: kf.x, z: kf.z }, time: s.time, name: 'w polu widzenia' };
    this.music.setTension(s.time < this.chase ? 2 : s.time < this.alarm ? 1 : 0, s.zone !== null);
    this.hud.update(s, this);
  }

  private near(p: P) { return Math.max(0, 1 - Math.hypot(p.x - this.stage.cam.x, p.z - this.stage.cam.z) / (40 + this.stage.cam.d * 0.7)) * Math.max(0.35, 1 - this.stage.cam.d / 260); }
  private event(e: GameEvent) {
    const fx = this.stage.fx, h = this.hud;
    if ('x' in e) this.lastEvent = { x: e.x, z: e.z };
    switch (e.e) {
      case 'hit': {
        const own = this.actorNear(e.fx, e.fz); if (own) { own.fig.swing = 1; own.fig.heading = Math.atan2(e.x - e.fx, e.z - e.fz); }
        if (e.kind === 'blade') { fx.burst(e.x, e.z, e.king ? '#ffd15c' : '#ffe2a8', 5, 3); this.sfx.hit(this.near(e)); } else { fx.shot(e.fx, e.fz, e.x, e.z, e.kind === 'magic', e.kind === 'arrow'); this.sfx.shot(this.near(e), e.kind === 'magic'); }
        this.chase = this.snap!.time + 7; break;
      }
      case 'slain': fx.burst(e.x, e.z, '#ffe2a8', 14); this.sfx.fall(0.4 + this.near(e) * 0.6); h.toast(e.mine ? `${T.ROLE[e.role]} ginie w walce.` : `Pokonujesz ${T.ROLE_ACC[e.role]} rywala.`, e.mine ? 'bad' : 'good'); break;
      case 'found': this.sfx.found(); h.big('To król rywala!', 'Zaatakuj go, zanim zniknie'); h.ping(e, '#ffd15c'); break;
      case 'alarm': if (e.king) { this.kingHurt = this.snap!.time; this.sfx.found(); h.big('Twój król jest atakowany!', 'Wyślij mu pomoc'); } else h.toast('Twoi ludzie walczą.', 'bad'); h.ping(e, '#ff6a70'); break;
      case 'gain': this.pops.push({ x: e.x, z: e.z, t: performance.now(), el: `+${e.n}`, kind: e.kind }); if (e.loot) { this.sfx.coin(); h.toast(`Zdobycz: ${e.n} ${e.kind === 'food' ? 'zboża' : 'drewna'}.`, 'good'); } break;
      case 'tree': fx.flock(e.x, e.z, 4); this.sfx.tree(this.near(e)); break;
      case 'raid': h.toast(`${T.HAMLET[e.hamlet]}: rywal zajmuje Twoją wioskę!`, 'bad'); h.ping(HAMLETS[e.hamlet], '#ff6a70'); this.lastEvent = HAMLETS[e.hamlet]; break;
      case 'captured': this.sfx.flag(e.side === this.side); this.lastEvent = HAMLETS[e.hamlet]; fx.pulse(HAMLETS[e.hamlet].x, HAMLETS[e.hamlet].z, 2, 12, 1.4, e.side ? '#ff6a70' : '#6fa3ff'); h.ping(HAMLETS[e.hamlet], '#ffd15c'); h.toast(e.side === this.side ? `${T.HAMLET[e.hamlet]} jest Twoja.` : `${T.HAMLET[e.hamlet]} należy teraz do rywala.`, e.side === this.side ? 'good' : 'bad'); break;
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
    if (f.mode === 'work' && (a.chop += dt) > 1.1) { a.chop = 0; if (FORESTS.some((q) => dist(q, a) < q.r + 1)) this.sfx.chop(this.near(a)); }
    a.step += sp * dt; if (a.step > 2.1) { a.step = 0; this.sfx.step(this.near(a) * (this.stage.cam.d < 95 ? 1 : 0), surface(a)); }
    const sel = !!a.mine && this.selected.has(a.mine.id), m = a.ring.material as THREE.MeshBasicMaterial; a.ring.position.set(x, y + 0.14, z); a.ring.scale.setScalar(sel ? 1.18 + Math.sin(performance.now() / 260) * 0.05 : 1); m.color.set(sel ? '#fff0c4' : f.side ? '#ff6a70' : '#6fa3ff'); m.opacity = sel || a === this.hot ? 1 : a.mine ? 0.7 : 0.6; if (a === this.hot && !sel) a.ring.scale.setScalar(1.25);
  }
  /** The single most useful thing to do now. */
  advice(): Advice {
    const s = this.snap!, us = s.units, king = us.find((u) => u.role === 'king'), n = (...r: Role[]) => us.filter((u) => r.includes(u.role)), ids = (q: MyUnit[]) => q.map((u) => u.id), own = s.side ? 2 : 0, men = n(...FIGHTERS), foe = s.foes.find((f) => f.role === 'king'), wood = FIELDS.length + (s.side ? 6 : 1);
    if (king && s.time - this.kingHurt < 6) return { icon: 'king', text: 'Twój król jest atakowany! Kliknij tu i wyślij mu pomoc.', at: king, pick: ids(men), urgent: true };
    const force = foe ? men.filter((u) => dist(u, foe) < 40).length : 0, against = foe ? s.foes.filter((f) => f.role !== 'peasant' && f.mode !== 'work' && dist(f, foe) < 14).length + (dist(foe, HOMES[1 - s.side]) < CFG.towerRange ? 3 : 0) : 0;
    if (foe && force > against) return { icon: 'king', text: 'Widzisz króla rywala i masz przewagę. Atakuj!', at: foe, pick: ids(men.filter((u) => dist(u, foe) < 60)), urgent: true };
    if (foe) return { icon: 'eye', text: 'To król rywala, ale ma silną obronę. Wróć tu większą grupą.', at: foe };
    if (s.zone !== null && king && Math.hypot(king.x, king.z) > s.zone - 14) return { icon: 'king', text: 'Mgła dogania króla. Prowadź go ku wyspie.', at: king, pick: [king.id], urgent: true };
    const hands = n('peasant'), idle = hands.filter((u) => u.site === null && u.mode === 'idle'), onWood = hands.filter((u) => u.site !== null && u.site >= FIELDS.length).length;
    if (idle.length && s.zone === null) { const w = onWood === 0 && hands.length > idle.length; return { icon: w ? 'wood' : 'food', text: w ? 'Wyślij chłopa po drewno: kliknij prawym las.' : 'Chłopi czekają na pracę. Kliknij prawym pole pszenicy.', at: SITES[w ? wood : own], pick: ids(w ? idle : idle.slice(0, Math.max(1, idle.length - 1))) }; }
    if (!onWood && hands.length > 1 && s.zone === null) return { icon: 'wood', text: 'Nikt nie ścina drzew. Wyślij jednego chłopa do lasu.', at: SITES[wood], pick: ids(hands.slice(0, 1)) };
    if (s.hamlets[own].owner !== s.side) return { icon: 'flag', text: 'Zajmij wioskę obok zamku. Wystarczy w niej postać.', at: HAMLETS[own], pick: ids(men.filter((u) => !u.guard)) };
    if (king && !men.some((u) => u.guard)) return { icon: 'shield', text: 'Król nie ma straży. Zaznacz rycerza i kliknij króla prawym.', at: king, pick: ids(n('knight').slice(0, 1)) };
    if (hands.length < 4 && s.zone === null && s.stock.food >= CFG.cost.peasant.food) return { icon: 'peasant', text: 'Najmij jeszcze chłopa. Więcej rąk to więcej zboża i drewna.', at: null };
    if (this.crownAt && s.time - this.crownAt.time < 40 && men.length > 3) return { icon: 'eye', text: 'Podążaj za złotymi śladami. Na ich końcu może być król.', at: this.crownAt.at, pick: ids(men.filter((u) => !u.guard)) };
    if (us.length + s.queue.length < CFG.maxUnits && s.stock.food >= CFG.cost.knight.food && s.stock.wood >= CFG.cost.knight.wood) return { icon: 'knight', text: 'Stać Cię na rycerza. Najmij go w prawym dolnym rogu.', at: null };
    if (s.hamlets[1].owner !== s.side) return { icon: 'flag', text: 'Zajmij wyspę. Idź grupą, rywal też jej chce.', at: HAMLETS[1], pick: ids(men.filter((u) => !u.guard)) };
    if (men.length < 6) return { icon: 'knight', text: 'Zbieraj na kolejnych wojowników. Do ataku na zamek weź co najmniej sześciu.', at: null };
    return { icon: 'eye', text: 'Zbierz wojowników i szukaj króla rywala. Szpieg z bliska zagląda pod kaptury.', at: SITES[own ? 0 : 2], pick: ids(men.filter((u) => !u.guard)) };
  }
  follow(a: Advice) { if (a.at) this.stage.look(a.at.x, a.at.z, Math.min(this.stage.goal.d, 90)); if (a.pick?.length) { this.selected = new Set(a.pick); this.refresh(); } }
  /** Named places and passing numbers, drawn over the valley. */
  places() {
    const s = this.snap; if (!s) return []; const now = performance.now(), out: { key: string; x: number; y: number; cls: string; icon: keyof typeof import('./icons.ts').ICON | null; text: string }[] = [];
    const add = (key: string, p: P, y: number, cls: string, icon: (typeof out)[0]['icon'], text: string) => { const q = this.stage.project(p.x, y, p.z); if (q.ok) out.push({ key, x: q.x, y: q.y, cls, icon, text }); };
    if (this.stage.cam.d > 40) { HAMLETS.forEach((h, i) => { const q = s.hamlets[i], o = q.flag ? q.flag.side : q.owner; add(`h${i}`, h, 11, `place ${o === null ? '' : o ? 'red' : 'blue'}`, 'flag', q.flag ? `${T.HAMLET[i]}: ${q.flag.paused ? 'walka' : `${Math.round(q.flag.k * 100)}%`}` : T.HAMLET[i]); }); FIELDS.forEach((q, i) => add(`s${i}`, q, 5, 'place food', 'food', T.FIELD[q.rich ? 1 : 0])); }
    if (this.kingSeen && s.time - this.kingSeen.time < 60) add('k', this.kingSeen.at, 15, 'place seen', 'king', `Król rywala, ${Math.round(s.time - this.kingSeen.time)} s temu`);
    this.pops = this.pops.filter((p) => now - p.t < 1500); this.pops.forEach((p) => add(`p${p.t}${p.x}`, p, 5 + (now - p.t) / 450, `pop ${p.kind}`, p.kind as 'food' | 'wood', p.el));
    return out;
  }
  /** Icons and health bars that float above heads. Rivals show a hood until they are recognised. */
  labels() {
    const out: { key: string; x: number; y: number; role: Role | 'unknown'; cls: string; hp: number | null; sub: string }[] = [], foe = this.side ? 'blue' : 'red';
    for (const [key, a] of this.actors) {
      const p = this.stage.project(a.x, a.fig.root.position.y + 4.3, a.z); if (!p.ok) continue; const m = a.mine;
      if (m) out.push({ key, x: p.x, y: p.y, role: m.role, cls: `mine ${this.selected.has(m.id) ? 'sel' : ''} ${m.outside > 0 ? 'warn' : ''} ${m.shield ? 'shield' : ''}`, hp: m.hp < 1 || this.selected.has(m.id) ? m.hp : null, sub: m.outside > 0 ? `mgła ${Math.ceil(CFG.zoneGrace - m.outside)} s` : m.hidden ? 'w zasadzce' : m.role === 'king' && !m.masked ? 'rozpoznany!' : '' });
      else if (a.foe) out.push({ key, x: p.x, y: p.y, role: a.foe.role ?? 'unknown', cls: `foe ${foe}`, hp: a.foe.hp !== undefined && a.foe.hp < 1 ? a.foe.hp : null, sub: '' });
    }
    return out;
  }
  private actorNear(x: number, z: number) { for (const a of this.actors.values()) if (Math.hypot(a.x - x, a.z - z) < 1.6) return a; return null; }

  // ---------- input ----------
  private listen() {
    const o = { signal: this.off.signal }, el = this.stage.renderer.domElement;
    el.addEventListener('contextmenu', (e) => e.preventDefault(), o);
    el.addEventListener('pointerdown', (e) => {
      if (this.ended) return;
      if (e.button === 1 || (e.button === 2 && !this.selected.size)) { e.preventDefault(); this.pan = { x: e.clientX, y: e.clientY }; el.setPointerCapture(e.pointerId); document.body.classList.add('panning'); return; }
      if (e.button === 0) { this.drag = { x: e.clientX, y: e.clientY, on: false }; el.setPointerCapture(e.pointerId); }
      if (e.button === 2) this.command(e.clientX, e.clientY);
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
      else if (!e.shiftKey) this.selected.clear();
      this.refresh();
    }, o);
    el.addEventListener('wheel', (e) => { e.preventDefault(); this.stage.zoomAt(e.clientX, e.clientY, Math.exp(Math.max(-120, Math.min(120, e.deltaY)) * 0.0016)); }, { ...o, passive: false });
    document.addEventListener('pointerleave', () => { this.mouse.in = false; }, o); addEventListener('pointercancel', () => this.endPan(), o); addEventListener('blur', () => { this.endPan(); this.keys.clear(); this.mouse.in = false; }, o);
    addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement || this.ended || this.hud.modal()) return;
      this.keys.add(e.code);
      if (/^Digit[1-4]$/.test(e.code)) this.quick((['food', 'wood', 'guard', 'crown'] as const)[Number(e.code[5]) - 1]);
      else if (e.code === 'Tab') { e.preventDefault(); this.cycle(e.shiftKey ? -1 : 1); }
      else if (e.code === 'Space') { e.preventDefault(); if (this.lastEvent) this.stage.look(this.lastEvent.x, this.lastEvent.z); }
      else if (e.code === 'KeyK') { const k = this.snap?.units.find((u) => u.role === 'king'); if (k) this.focus(k.id); }
      else if (e.code === 'KeyX' && this.selected.size) this.send({ t: 'stop', ids: [...this.selected] });
      else if (e.code === 'KeyE') { this.selected = new Set(this.snap?.units.map((u) => u.id)); this.refresh(); }
    }, o);
    addEventListener('keyup', (e) => this.keys.delete(e.code), o);
  }
  private endPan() { this.pan = null; document.body.classList.remove('panning'); }
  cancel() { if (this.selected.size) { this.selected.clear(); this.refresh(); return true; } return false; }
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
    let best: Actor | null = null, bd = Infinity; const r = Math.max(26, 2100 / this.stage.cam.d);
    for (const a of this.actors.values()) { const p = this.stage.project(a.x, a.fig.root.position.y + 1.5, a.z), d = Math.hypot(p.x - px, (p.y - py) * 0.75); if (p.ok && d < r && d < bd) { bd = d; best = a; } }
    return best;
  }
  private command(px: number, py: number) {
    const ids = [...this.selected]; if (!ids.length) return;
    const a = this.actorAt(px, py), p = this.stage.pick(px, py);
    if (a?.foe) {
      const men = ids.filter((id) => this.unit(id)?.role !== 'king'); // the king joins only when sent alone
      this.send({ t: 'attack', ids: men.length ? men : ids, target: a.foe.id }); this.stage.fx.pulse(a.x, a.z, 2.4, 1.2, 0.5, '#ff8080'); this.sfx.order(); return;
    }
    const men = ids.filter((id) => this.unit(id)?.role !== 'king');
    if (a?.mine?.role === 'king' && men.length) { this.send({ t: 'guard', ids: men }); this.stage.fx.pulse(a.x, a.z, 1, 4, 0.6, '#ffd15c'); this.sfx.order(); return; }
    if (!p) return;
    const w = SITES.findIndex((q) => dist(q, p) < q.r + 1);
    if (w >= 0) { this.send({ t: 'gather', ids, site: w }); this.stage.fx.pulse(SITES[w].x, SITES[w].z, 2, SITES[w].r + 1, 0.6, '#ffd35c'); }
    else { this.send({ t: 'move', ids, x: p.x, z: p.z }); this.stage.fx.pulse(p.x, p.z, 0.4, 1.7, 0.5, '#fff0c4'); }
    this.sfx.order();
  }
  private unit(id: number) { return this.snap?.units.find((u) => u.id === id); }
  /** One-click orders for everyone selected. */
  quick(what: 'food' | 'wood' | 'guard' | 'crown') {
    const us = this.snap?.units.filter((u) => this.selected.has(u.id)) ?? []; if (!us.length) { this.hud.toast('Najpierw zaznacz postać.'); this.sfx.no(); return; }
    if (what === 'crown') { const u = us.find((q) => q.role !== 'king' && !q.crown); if (!u) return; if (this.snap!.stock.wood < CFG.crownCost) { this.hud.toast(T.DENIED.wood); this.sfx.no(); return; } this.send({ t: 'crown', id: u.id }); this.sfx.trick(); return; }
    if (what === 'guard') { const ids = us.filter((u) => u.role !== 'king').map((u) => u.id); if (ids.length) { this.send({ t: 'guard', ids }); this.sfx.order(); } return; }
    const i = SITES.map((q, k) => ({ q, k })).filter(({ q, k }) => (what === 'food') === (k < FIELDS.length) && !q.rich).sort((a, b) => dist(a.q, us[0]) - dist(b.q, us[0]))[0].k;
    this.send({ t: 'gather', ids: us.map((u) => u.id), site: i }); this.stage.fx.pulse(SITES[i].x, SITES[i].z, 2, SITES[i].r + 1, 0.6, '#ffd35c'); this.sfx.order();
  }
  buy(role: Buyable) { this.send({ t: 'buy', role }); this.sfx.buy(); }
  lookAt(x: number, z: number) { this.stage.look(x, z); }
  /** Corners of the visible ground, for the small map. */
  viewBox(): P[] { return [[0, 0], [innerWidth, 0], [innerWidth, innerHeight], [0, innerHeight]].map(([x, y]) => this.stage.pick(x, y) ?? { x: 0, z: -60 }); }
  primary(): MyUnit | null { return this.snap?.units.find((u) => this.selected.has(u.id)) ?? null; }
  private hoverAt = 0; private hot: Actor | null = null;
  /** Explains what is under the cursor and what a right click would do. */
  private hover() {
    if (performance.now() - this.hoverAt < 60) return; this.hoverAt = performance.now(); this.hot = null;
    if (!this.mouse.in || this.hud.modal() || this.drag?.on || this.pan) return this.hud.tip(null);
    if (document.elementFromPoint(this.mouse.x, this.mouse.y) !== this.stage.renderer.domElement) return this.hud.tip(null);
    const a = this.actorAt(this.mouse.x, this.mouse.y), u = this.primary(), act = (t: string) => (u ? `<em>Prawy przycisk: ${t}</em>` : ''), m = this.mouse; this.hot = a;
    if (a?.mine) return this.hud.tip(`<b>${T.ROLE[a.mine.role]}</b>${T.SKILL[a.mine.role]}${a.mine.role === 'king' && u && u.role !== 'king' ? act('strzeż króla') : ''}`, m);
    if (a?.foe) {
      const r = a.foe.role;
      return this.hud.tip((r ? `<b>${T.ROLE[r]} rywala</b>${r === 'king' ? 'Pokonaj go, a wygrasz partię.' : T.SKILL[r]}` : `<b>Wróg w kapturze</b>${a.foe.load || a.foe.mode === 'work' ? 'Pracuje. To chłop, a może król w przebraniu?' : 'Zaatakuj albo podejdź szpiegiem, a dowiesz się, kto to.'}`) + act('zaatakuj'), m);
    }
    const p = this.stage.pick(m.x, m.y); if (!p) return this.hud.tip(null);
    const t = this.stage.fx.printNear(p.x, p.z), s = this.snap!;
    if (t) { this.onHoverPrint?.(t.p.king); return this.hud.tip(`<b>${t.p.king ? 'Złote ślady' : 'Ślady rywala'}</b>${t.p.king ? 'Szedł tędy król rywala albo ktoś, kto go udaje.' : 'Szedł tędy ktoś od rywala, ale nie król.'} Około ${Math.max(5, Math.round(t.age / 5) * 5)} s temu.`, m); }
    const w = SITES.findIndex((q) => dist(q, p) < q.r + 1);
    if (w >= 0) { const q = SITES[w], n = CFG.load * CFG.peasantLoad * (q.rich ? 2 : 1), food = w < FIELDS.length, f = s.forests.find(([i]) => i === w - FIELDS.length); return this.hud.tip(`<b>${food ? T.FIELD[q.rich ? 1 : 0] : 'Las'}</b>${food ? `Chłop przynosi stąd ${n} zboża.` : `Chłop przynosi stąd ${n} drewna. ${f && f[1] >= CFG.trees ? 'Teraz wycięty, odrasta.' : 'Kto stoi tu bez ruchu, jest niewidoczny.'}`}${act(food ? 'koś zboże' : 'ścinaj drzewa')}`, m); }
    const h = HAMLETS.findIndex((q, i) => dist(q, p) < (i === 1 ? CFG.captureRadius : VILLAGE_R[i]));
    if (h >= 0) { const mine = s.hamlets[h].owner === this.side; return this.hud.tip(`<b>${T.HAMLET[h]}</b>${mine ? 'Twoja. Daje zboże i drewno, a chłopi mogą tu oddawać zbiory.' : 'Postój przy fladze 8 sekund bez wroga, a wioska będzie Twoja.'}${mine ? '' : act('wejdź')}`, m); }
    if (dist(HOMES[this.side], p) < 6) return this.hud.tip('<b>Plac przed zamkiem</b>Tu trafiają zbiory i leczą się ranni. Łucznicy strzelają do wrogów.', m);
    this.hud.tip(null);
  }
}
