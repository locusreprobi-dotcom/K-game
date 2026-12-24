import { CFG } from '../../shared/config.ts';
import { H, HAMLETS, W } from '../../shared/map.ts';
import type { Buyable, P, Role, Snapshot, Trick } from '../../shared/types.ts';
import { btn, el } from './dom.ts';
import type { Game } from './game.ts';
import { ICON } from './icons.ts';
import { drawValley } from './minimap.ts';
import * as T from './text.ts';

const BUY: Buyable[] = ['peasant', 'thief', 'witch', 'knight'], TRICKS: Trick[] = ['boots', 'stone', 'lamp', 'felt'];

/** Everything drawn over the valley during a match. */
export class Hud {
  root = el('div', { class: 'hud' });
  private gold = el('b'); private clock = el('div', { class: 'clock' }); private phase = el('div', { class: 'phase' });
  private hamlets = HAMLETS.map((_, i) => el('i', { class: 'ham', html: ICON.flag, 'data-tip': T.HAMLET[i] }));
  private shop: HTMLButtonElement[] = []; private tricks: HTMLButtonElement[] = []; private unit = el('div', { class: 'panel unit' }); private face = el('i', { class: 'face' }); private who = el('div', { class: 'who' }); private duel = el('div', { class: 'duel' }); private shown = '';
  private goalText = el('p'); private goalIcon = el('i'); private goal!: HTMLButtonElement; private status = el('div', { class: 'status' }); private uiTip = false;
  private cards = el('div', { class: 'cards' }); private cardMap = new Map<number, HTMLButtonElement>(); private toasts = el('div', { class: 'toasts', 'aria-live': 'polite' }); private banner = el('div', { class: 'banner', 'aria-live': 'assertive' });
  private tipBox = el('div', { class: 'tip', role: 'tooltip' }); private boxEl = el('div', { class: 'selbox' }); private labelBox = el('div', { class: 'labels' }); private labelMap = new Map<string, HTMLElement>();
  private map = el('canvas'); private mapBg = document.createElement('canvas'); private mapT; private pings: { p: P; c: string; t: number }[] = []; private note: HTMLElement | null = null; private bannerT = 0;
  private queueBox = el('div', { class: 'queue' });
  tutorial = el('div', { class: 'panel lesson' });
  modal: () => boolean = () => false;
  private game: Game | null = null;

  constructor(parent: HTMLElement, openMenu: () => void) {
    this.mapT = drawValley(this.mapBg, 440); this.map.width = this.mapBg.width; this.map.height = this.mapBg.height;
    BUY.forEach((r) => { const b = el('button', { type: 'button', class: 'buy', 'data-tip': T.SKILL[r], onclick: () => this.game?.buy(r) }, el('i', { html: ICON[r] }), el('span', {}, T.ROLE[r]), el('em', {}, String(CFG.cost[r]))); this.shop.push(b); });
    TRICKS.forEach((t, i) => { const b = el('button', { type: 'button', class: 'trick', 'data-tip': T.TRICK[t].about, onclick: () => this.game?.trick(t) }, el('kbd', {}, String(i + 1)), el('i', { html: ICON[t] }), el('span', {}, T.TRICK[t].name), el('em', {}, String(CFG.tricks[t]))); this.tricks.push(b); });
    this.unit.append(this.face, el('div', { class: 'about' }, this.who, this.duel), el('div', { class: 'fakes' }, el('span', {}, 'Podrzuć fałszywy trop'), el('div', { class: 'trow' }, ...this.tricks)));
    this.goal = el('button', { type: 'button', class: 'panel goal', onclick: () => { if (this.game) this.game.follow(this.game.advice()); } }, el('b', {}, 'Cel: pojmij króla rywala'), el('div', { class: 'step' }, this.goalIcon, this.goalText), this.status);
    this.map.addEventListener('pointerdown', (e) => { const go = (q: PointerEvent) => { const r = this.map.getBoundingClientRect(); this.game?.lookAt(((q.clientX - r.left) / r.width) * W - W / 2, ((q.clientY - r.top) / r.height) * H - H / 2); }; go(e); this.map.setPointerCapture(e.pointerId); this.map.onpointermove = go; this.map.onpointerup = () => { this.map.onpointermove = null; }; });
    this.root.append(this.labelBox, this.boxEl,
      this.goal,
      el('div', { class: 'panel top' }, el('div', { class: 'purse', 'data-tip': 'Złoto na najmowanie ludzi i podstępy. Zbierają je chłopi, dokładają się wioski.' }, el('i', { html: ICON.gold }), this.gold), el('div', { class: 'when' }, this.clock, this.phase), el('div', { class: 'hams' }, ...this.hamlets)),
      btn('', openMenu, 'icon menu', { 'aria-label': 'Menu', html: ICON.menu }),
      el('div', { class: 'panel map' }, this.map), el('div', { class: 'bottom' }, this.unit, this.cards),
      el('div', { class: 'panel shop' }, this.queueBox, el('div', { class: 'srow' }, ...this.shop)), this.toasts, this.banner, this.tutorial, this.tipBox);
    parent.append(this.root); this.show(false);
    // Hints on buttons stay for as long as the pointer rests on them.
    this.root.addEventListener('pointerover', (e) => { const t = (e.target as HTMLElement).closest?.<HTMLElement>('[data-tip]'); if (!t) return; this.uiTip = true; const r = t.getBoundingClientRect(); this.tipBox.textContent = t.dataset.tip!; this.tipBox.classList.add('on'); const b = this.tipBox.getBoundingClientRect(), up = r.top > innerHeight / 2; this.put(r.left + r.width / 2 - b.width / 2, up ? r.top - b.height - 10 : r.bottom + 10); });
    this.root.addEventListener('pointerout', (e) => { const t = (e.target as HTMLElement).closest?.('[data-tip]'), to = e.relatedTarget as Element | null; if (t && !t.contains(to)) { this.uiTip = false; this.tipBox.classList.remove('on'); } });
  }
  show(on: boolean) { this.root.hidden = !on; }
  bind(g: Game | null) { this.game = g; this.cardMap.forEach((c) => c.remove()); this.cardMap.clear(); this.labelMap.forEach((c) => c.remove()); this.labelMap.clear(); this.placeMap.forEach((c) => c.remove()); this.placeMap.clear(); this.toasts.replaceChildren(); this.banner.className = 'banner'; this.tutorial.hidden = true; this.closeNote(); this.uiTip = false; this.tip(null); this.pings = []; this.shown = ''; }

  update(s: Snapshot, g: Game) {
    this.gold.textContent = String(s.gold);
    this.clock.textContent = T.time(s.time);
    this.phase.textContent = s.zone !== null ? (s.time >= CFG.allUnmasked ? 'bez kapturów' : 'dolina się zamyka') : `mgła za ${T.time(Math.max(0, CFG.zoneStart - s.time))}`;
    const tip = g.advice(), text = tip.text; if (this.goalText.textContent !== text) { this.goalText.textContent = text; this.goalIcon.innerHTML = ICON[tip.icon]; this.goal.classList.remove('new'); void this.goal.offsetWidth; this.goal.classList.add('new'); } this.goal.classList.toggle('urgent', !!tip.urgent); this.goal.hidden = !this.tutorial.hidden;
    const work = s.units.filter((q) => q.site !== null).length, mine = s.hamlets.filter((h) => h.owner === s.side).length, st = `Zbierają złoto: ${work}. Wioski: ${mine} z 3.`; if (this.status.textContent !== st) this.status.textContent = st;
    s.hamlets.forEach((h, i) => { const e = this.hamlets[i]; e.className = `ham ${h.owner === null ? '' : h.owner ? 'red' : 'blue'} ${h.owner === s.side ? 'mine' : ''} ${h.flag ? 'busy' : ''}`; e.dataset.tip = `${T.HAMLET[i]}: ${h.owner === null ? 'niczyja' : h.owner === s.side ? 'Twoja' : 'rywala'}.`; });
    const full = s.units.length + s.queue.length >= CFG.maxUnits;
    BUY.forEach((r, i) => { this.shop[i].disabled = full || s.gold < CFG.cost[r]; });
    this.queueBox.textContent = s.queue.length ? `Nadchodzi: ${s.queue.map((q) => `${T.ROLE[q.role].toLowerCase()} (${Math.ceil(q.left)} s)`).join(', ')}` : full ? 'Komplet dwunastu postaci' : 'Najmij';
    const u = g.primary(); this.unit.classList.toggle('on', !!u);
    if (u) {
      const key = `${u.role}${g.selected.size}${g.aiming}`;
      if (key !== this.shown) {
        this.shown = key; this.face.innerHTML = ICON[u.role]; this.face.className = `face ${u.role}`;
        this.who.replaceChildren(el('b', {}, T.ROLE[u.role] + (g.selected.size > 1 ? ` i ${g.selected.size - 1} ${g.selected.size === 2 ? 'osoba' : g.selected.size < 6 ? 'osoby' : 'osób'}` : '')), el('span', {}, g.aiming ? 'Kliknij las w pobliżu postaci.' : T.SKILL[u.role]));
        const row = (label: string, rs: Role[], cls: string) => (rs.length ? el('div', { class: cls }, el('span', {}, label), ...rs.map((r) => el('i', { html: ICON[r], 'data-tip': T.ROLE[r] }))) : null);
        this.duel.replaceChildren(...[row('Pokona', T.WINS[u.role], 'wins'), row('Przegra z', T.LOSES[u.role], 'loses')].filter((q): q is HTMLDivElement => !!q));
      }
      TRICKS.forEach((t, i) => { const left = t === 'boots' ? u.boots : t === 'felt' ? u.felt : 0; this.tricks[i].disabled = s.gold < CFG.tricks[t] || u.mode === 'lock'; this.tricks[i].classList.toggle('on', left > 0 || g.aiming === t); this.tricks[i].querySelector('em')!.textContent = left > 0 ? `${left} s` : String(CFG.tricks[t]); });
    }
    const seen = new Set<number>();
    for (const v of s.units) {
      seen.add(v.id); let c = this.cardMap.get(v.id);
      if (!c) { c = el('button', { type: 'button', class: 'card', 'aria-label': T.ROLE[v.role], 'data-tip': `${T.ROLE[v.role]}. ${T.SKILL[v.role]}`, html: ICON[v.role] }) as HTMLButtonElement; c.addEventListener('click', (e) => { if (e.shiftKey) { if (g.selected.has(v.id)) g.selected.delete(v.id); else g.selected.add(v.id); g.refresh(); } else g.focus(v.id); }); this.cardMap.set(v.id, c); this.cards.append(c); }
      c.className = `card ${v.role === 'king' ? 'king' : ''} ${g.selected.has(v.id) ? 'sel' : ''} ${!v.masked ? 'bare' : ''} ${v.seen ? 'seen' : ''} ${v.mode === 'lock' ? 'fight' : ''} ${v.role === 'peasant' && v.site === null && v.mode === 'idle' && s.zone === null ? 'idle' : ''}`;
    }
    for (const [id, c] of this.cardMap) if (!seen.has(id)) { c.remove(); this.cardMap.delete(id); }
    this.drawMap(s, g);
  }
  private drawMap(s: Snapshot, g: Game) {
    const x = this.map.getContext('2d')!, { X, Z, k } = this.mapT, now = performance.now(); x.drawImage(this.mapBg, 0, 0);
    if (s.zone !== null) { x.fillStyle = 'rgba(70,25,115,.68)'; x.beginPath(); x.rect(0, 0, this.map.width, this.map.height); x.moveTo(X(0) + s.zone * k, Z(0)); x.arc(X(0), Z(0), s.zone * k, 0, 7, true); x.fill('evenodd'); }
    HAMLETS.forEach((h, i) => { const o = s.hamlets[i].owner; x.fillStyle = o === null ? '#e8dfd0' : o ? '#ff5a62' : '#5b95ff'; x.strokeStyle = '#17142a'; x.lineWidth = 3; x.beginPath(); x.arc(X(h.x), Z(h.z), 9, 0, 7); x.fill(); x.stroke(); });
    const dot = (p: P, c: string, r: number, line = '#17142a') => { x.fillStyle = c; x.strokeStyle = line; x.lineWidth = 2; x.beginPath(); x.arc(X(p.x), Z(p.z), r, 0, 7); x.fill(); x.stroke(); };
    for (const f of s.foes) dot(f, s.side ? '#5b95ff' : '#ff5a62', 6, '#fff');
    for (const u of s.units) dot(u, u.role === 'king' ? '#ffd15c' : s.side ? '#ff8b90' : '#8db6ff', u.role === 'king' ? 7 : 5.500, g.selected.has(u.id) ? '#fff' : '#17142a');
    this.pings = this.pings.filter((q) => now - q.t < 2600); for (const q of this.pings) { const a = ((now - q.t) % 870) / 870; x.strokeStyle = q.c; x.globalAlpha = 1 - a; x.lineWidth = 3; x.beginPath(); x.arc(X(q.p.x), Z(q.p.z), 5 + a * 26, 0, 7); x.stroke(); x.globalAlpha = 1; }
    if (g.kingSeen && s.time - g.kingSeen.time < 60) { const q = g.kingSeen.at; x.strokeStyle = '#ffd15c'; x.lineWidth = 4; x.beginPath(); x.arc(X(q.x), Z(q.z), 15 + Math.sin(now / 200) * 3, 0, 7); x.stroke(); }
    const v = g.viewBox(); x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = 2; x.beginPath(); v.forEach((p, i) => (i ? x.lineTo(X(p.x), Z(p.z)) : x.moveTo(X(p.x), Z(p.z)))); x.closePath(); x.stroke();
  }
  ping(p: P, c: string) { this.pings.push({ p, c, t: performance.now() }); }

  labels(g: Game) {
    const seen = new Set<string>();
    for (const l of g.labels()) {
      seen.add(l.key); let e = this.labelMap.get(l.key); if (!e) { e = el('div', { class: 'label' }, el('i'), el('span')); this.labelMap.set(l.key, e); this.labelBox.append(e); }
      const cls = `label ${l.mine ? 'mine' : 'note'} ${l.role} ${l.sel ? 'sel' : ''} ${l.warn ? 'warn' : ''}`; if (e.className !== cls) e.className = cls;
      if (e.dataset.r !== l.role) { e.dataset.r = l.role; e.firstElementChild!.innerHTML = ICON[l.role]; } if (e.lastElementChild!.textContent !== l.sub) e.lastElementChild!.textContent = l.sub;
      e.style.transform = `translate(${l.x.toFixed(1)}px,${l.y.toFixed(1)}px)`;
    }
    for (const [k, e] of this.labelMap) if (!seen.has(k)) { e.remove(); this.labelMap.delete(k); }
  }
  /** Names of places, gold counters and the rival king's last trace. */
  private placeMap = new Map<string, HTMLElement>();
  places(g: Game) {
    const seen = new Set<string>();
    for (const l of g.places()) {
      if (l.y < 96 || l.x < 80 || l.x > innerWidth - 80 || (l.y > innerHeight - 220 && (l.x < 340 || l.x > innerWidth - 420))) continue; // never under the panels
      seen.add(l.key); let e = this.placeMap.get(l.key); if (!e) { e = el('div', {}, l.icon ? el('i', { html: ICON[l.icon] }) : null, el('span')); this.placeMap.set(l.key, e); this.labelBox.prepend(e); }
      if (e.className !== l.cls) e.className = l.cls; if (e.lastElementChild!.textContent !== l.text) e.lastElementChild!.textContent = l.text; e.style.transform = `translate(${l.x.toFixed(1)}px,${l.y.toFixed(1)}px) translate(-50%,-50%)`;
    }
    for (const [k, e] of this.placeMap) if (!seen.has(k)) { e.remove(); this.placeMap.delete(k); }
  }
  toast(text: string, kind = '') { const last = this.toasts.lastElementChild; if (last?.textContent === text) return; const t = el('div', { class: `toast ${kind}` }, text); this.toasts.append(t); while (this.toasts.children.length > 4) this.toasts.firstElementChild!.remove(); setTimeout(() => t.classList.add('out'), 4600); setTimeout(() => t.remove(), 5100); }
  big(title: string, sub: string) { this.banner.replaceChildren(el('strong', {}, title), el('span', {}, sub)); this.banner.className = 'banner on'; clearTimeout(this.bannerT); this.bannerT = window.setTimeout(() => { this.banner.className = 'banner'; }, 3000); }
  box(x0: number, y0: number, x1: number, y1: number) { const s = this.boxEl.style; this.boxEl.hidden = x0 === x1 && y0 === y1; s.left = `${Math.min(x0, x1)}px`; s.top = `${Math.min(y0, y1)}px`; s.width = `${Math.abs(x1 - x0)}px`; s.height = `${Math.abs(y1 - y0)}px`; }
  private tipOff = 0;
  /** Hint about the valley itself. `html` holds only our own fixed sentences. */
  tip(html: string | null, m?: { x: number; y: number }) {
    if (this.uiTip) return;
    if (!html || !m) { if (!this.tipOff) this.tipOff = window.setTimeout(() => { this.tipOff = 0; if (!this.uiTip) this.tipBox.classList.remove('on'); }, 160); return; }
    clearTimeout(this.tipOff); this.tipOff = 0; if (this.tipBox.dataset.h !== html) { this.tipBox.dataset.h = html; this.tipBox.innerHTML = html; } else if (!this.tipBox.firstElementChild) this.tipBox.innerHTML = html;
    this.tipBox.classList.add('on'); const r = this.tipBox.getBoundingClientRect(); this.put(m.x + 20 + r.width > innerWidth ? m.x - r.width - 14 : m.x + 20, m.y + 22 + r.height > innerHeight ? m.y - r.height - 12 : m.y + 22);
  }
  private put(x: number, y: number) { const r = this.tipBox.getBoundingClientRect(); this.tipBox.style.left = `${Math.max(8, Math.min(innerWidth - r.width - 8, x))}px`; this.tipBox.style.top = `${Math.max(8, Math.min(innerHeight - r.height - 8, y))}px`; }
  openNote(x: number, y: number, pick: (r: Role | 'unknown' | null) => void) {
    this.closeNote(); const all: (Role | 'unknown')[] = ['king', 'knight', 'thief', 'witch', 'peasant', 'unknown'];
    this.note = el('div', { class: 'panel note', style: `left:${Math.min(innerWidth - 270, Math.max(10, x - 125))}px;top:${Math.max(10, y - 96)}px` }, el('div', { class: 'who' }, 'Kto to może być?'), el('div', { class: 'nrow' }, ...all.map((r) => el('button', { type: 'button', 'aria-label': r === 'unknown' ? 'Usuń notatkę' : T.ROLE[r], title: r === 'unknown' ? 'Usuń notatkę' : T.ROLE[r], html: ICON[r], onclick: () => { pick(r === 'unknown' ? null : r); this.closeNote(); } }))));
    this.root.append(this.note);
  }
  closeNote() { this.note?.remove(); this.note = null; }
}
