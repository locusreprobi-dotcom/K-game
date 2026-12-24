import { CFG } from '../../shared/config.ts';
import { FIELDS, H, HAMLETS, W } from '../../shared/map.ts';
import type { Buyable, P, Snapshot } from '../../shared/types.ts';
import { btn, el } from './dom.ts';
import type { Game } from './game.ts';
import { ICON } from './icons.ts';
import { drawValley } from './minimap.ts';
import * as T from './text.ts';

const BUY: Buyable[] = ['peasant', 'thief', 'witch', 'knight'];
const QUICK = [
  ['food', 'Koś zboże', 'Idzie na najbliższe pole i nosi zboże do domu. Każdy może pracować, ale chłop nosi dwa razy więcej.'], ['wood', 'Ścinaj drzewa', 'Idzie do najbliższego lasu i nosi drewno do domu.'],
  ['guard', 'Strzeż króla', 'Chodzi za królem i atakuje każdego, kto się zbliży. Król z obstawą traci połowę życia od ciosu.'], ['crown', 'Złote ślady', 'Przez minutę zostawia złote ślady, takie jak król. Rywal pójdzie za niewłaściwą osobą.'],
] as const;

/** Everything drawn over the valley during a match. */
export class Hud {
  root = el('div', { class: 'hud' });
  private food = el('b'); private wood = el('b'); private clock = el('div', { class: 'clock' }); private phase = el('div', { class: 'phase' });
  private hamlets = HAMLETS.map((_, i) => el('i', { class: 'ham', html: ICON.flag, 'data-tip': T.HAMLET[i] }));
  private shop: HTMLButtonElement[] = []; private quick: HTMLButtonElement[] = []; private unit = el('div', { class: 'panel unit' }); private face = el('i', { class: 'face' }); private who = el('div', { class: 'who' }); private life = el('div', { class: 'life' }, el('b')); private shown = '';
  private goalText = el('p'); private goalIcon = el('i'); private goal!: HTMLButtonElement; private status = el('div', { class: 'status' }); private uiTip = false;
  private cards = el('div', { class: 'cards' }); private cardMap = new Map<number, HTMLButtonElement>(); private toasts = el('div', { class: 'toasts', 'aria-live': 'polite' }); private banner = el('div', { class: 'banner', 'aria-live': 'assertive' });
  private tipBox = el('div', { class: 'tip', role: 'tooltip' }); private boxEl = el('div', { class: 'selbox' }); private labelBox = el('div', { class: 'labels' }); private labelMap = new Map<string, HTMLElement>();
  private map = el('canvas'); private mapBg = document.createElement('canvas'); private mapT; private pings: { p: P; c: string; t: number }[] = []; private bannerT = 0;
  private queueBox = el('div', { class: 'queue' });
  tutorial = el('div', { class: 'panel lesson' });
  modal: () => boolean = () => false;
  private game: Game | null = null;

  constructor(parent: HTMLElement, openMenu: () => void) {
    this.mapT = drawValley(this.mapBg, 440); this.map.width = this.mapBg.width; this.map.height = this.mapBg.height;
    BUY.forEach((r) => { const b = el('button', { type: 'button', class: 'buy', 'data-tip': T.SKILL[r], onclick: () => this.game?.buy(r) }, el('i', { html: ICON[r] }), el('span', {}, T.ROLE[r]), el('em', {}, el('u', { html: ICON.food }), String(CFG.cost[r].food), ...(CFG.cost[r].wood ? [el('u', { class: 'w', html: ICON.wood }), String(CFG.cost[r].wood)] : []))); this.shop.push(b); });
    QUICK.forEach(([k, name, about], i) => { const b = el('button', { type: 'button', class: 'trick', 'data-tip': about, onclick: () => this.game?.quick(k) }, el('kbd', {}, String(i + 1)), el('i', { html: ICON[k === 'guard' ? 'shield' : k] }), el('span', {}, name), el('em', {}, ...(k === 'crown' ? [el('u', { class: 'w', html: ICON.wood }), String(CFG.crownCost)] : []))); this.quick.push(b); });
    this.unit.append(this.face, el('div', { class: 'about' }, this.who, this.life), el('div', { class: 'fakes' }, el('span', {}, 'Rozkazy'), el('div', { class: 'trow' }, ...this.quick)));
    this.goal = el('button', { type: 'button', class: 'panel goal', onclick: () => { if (this.game) this.game.follow(this.game.advice()); } }, el('b', {}, 'Cel: pokonaj króla rywala'), el('div', { class: 'step' }, this.goalIcon, this.goalText), this.status);
    this.map.addEventListener('pointerdown', (e) => { const go = (q: PointerEvent) => { const r = this.map.getBoundingClientRect(); this.game?.lookAt(((q.clientX - r.left) / r.width) * W - W / 2, ((q.clientY - r.top) / r.height) * H - H / 2); }; go(e); this.map.setPointerCapture(e.pointerId); this.map.onpointermove = go; this.map.onpointerup = () => { this.map.onpointermove = null; }; });
    this.root.append(this.labelBox, this.boxEl,
      this.goal,
      el('div', { class: 'panel top' }, el('div', { class: 'purse', 'data-tip': 'Zboże. Chłopi koszą je na polach, dokładają się wioski.' }, el('i', { html: ICON.food }), this.food), el('div', { class: 'purse w', 'data-tip': 'Drewno. Chłopi ścinają drzewa w lasach, dokładają się wioski.' }, el('i', { html: ICON.wood }), this.wood), el('div', { class: 'when' }, this.clock, this.phase), el('div', { class: 'hams' }, ...this.hamlets)),
      btn('', openMenu, 'icon menu', { 'aria-label': 'Menu', html: ICON.menu }),
      el('div', { class: 'panel map' }, this.map), el('div', { class: 'bottom' }, this.unit, this.cards),
      el('div', { class: 'panel shop' }, this.queueBox, el('div', { class: 'srow' }, ...this.shop)), this.toasts, this.banner, this.tutorial, this.tipBox);
    parent.append(this.root); this.show(false);
    // Hints on buttons stay for as long as the pointer rests on them.
    this.root.addEventListener('pointerover', (e) => { const t = (e.target as HTMLElement).closest?.<HTMLElement>('[data-tip]'); if (!t) return; this.uiTip = true; const r = t.getBoundingClientRect(); this.tipBox.textContent = t.dataset.tip!; this.tipBox.classList.add('on'); const b = this.tipBox.getBoundingClientRect(), up = r.top > innerHeight / 2; this.put(r.left + r.width / 2 - b.width / 2, up ? r.top - b.height - 10 : r.bottom + 10); });
    this.root.addEventListener('pointerout', (e) => { const t = (e.target as HTMLElement).closest?.('[data-tip]'), to = e.relatedTarget as Element | null; if (t && !t.contains(to)) { this.uiTip = false; this.tipBox.classList.remove('on'); } });
  }
  show(on: boolean) { this.root.hidden = !on; }
  bind(g: Game | null) { this.game = g; this.cardMap.forEach((c) => c.remove()); this.cardMap.clear(); this.labelMap.forEach((c) => c.remove()); this.labelMap.clear(); this.placeMap.forEach((c) => c.remove()); this.placeMap.clear(); this.toasts.replaceChildren(); this.banner.className = 'banner'; this.tutorial.hidden = true; this.uiTip = false; this.tip(null); this.pings = []; this.shown = ''; }

  update(s: Snapshot, g: Game) {
    this.food.textContent = String(s.stock.food); this.wood.textContent = String(s.stock.wood);
    this.clock.textContent = T.time(s.time);
    this.phase.textContent = s.zone !== null ? (s.time >= CFG.allUnmasked ? 'bez kapturów' : 'dolina się zamyka') : `mgła za ${T.time(Math.max(0, CFG.zoneStart - s.time))}`;
    const tip = g.advice(), text = tip.text; if (this.goalText.textContent !== text) { this.goalText.textContent = text; this.goalIcon.innerHTML = ICON[tip.icon]; this.goal.classList.remove('new'); void this.goal.offsetWidth; this.goal.classList.add('new'); } this.goal.classList.toggle('urgent', !!tip.urgent); this.goal.hidden = !this.tutorial.hidden;
    const onWood = s.units.filter((q) => q.site !== null && q.site >= FIELDS.length).length, onFood = s.units.filter((q) => q.site !== null).length - onWood, mine = s.hamlets.filter((h) => h.owner === s.side).length, st = `Przy zbożu: ${onFood}. Przy drewnie: ${onWood}. Wioski: ${mine} z 3.`; if (this.status.textContent !== st) this.status.textContent = st;
    s.hamlets.forEach((h, i) => { const e = this.hamlets[i]; e.className = `ham ${h.owner === null ? '' : h.owner ? 'red' : 'blue'} ${h.owner === s.side ? 'mine' : ''} ${h.flag ? 'busy' : ''}`; e.dataset.tip = `${T.HAMLET[i]}: ${h.owner === null ? 'niczyja' : h.owner === s.side ? 'Twoja' : 'rywala'}.`; });
    const full = s.units.length + s.queue.length >= CFG.maxUnits;
    BUY.forEach((r, i) => { this.shop[i].disabled = full || s.stock.food < CFG.cost[r].food || s.stock.wood < CFG.cost[r].wood; });
    this.queueBox.textContent = s.queue.length ? `Nadchodzi: ${s.queue.map((q) => `${T.ROLE[q.role].toLowerCase()} (${Math.ceil(q.left)} s)`).join(', ')}` : full ? 'Komplet czternastu postaci' : 'Najmij';
    const u = g.primary(); this.unit.classList.toggle('on', !!u);
    if (u) {
      const us = s.units.filter((q) => g.selected.has(q.id)), key = `${u.role}${us.length}`;
      if (key !== this.shown) {
        this.shown = key; this.face.innerHTML = ICON[u.role]; this.face.className = `face ${u.role}`;
        this.who.replaceChildren(el('b', {}, us.length > 1 ? `Zaznaczone postacie: ${us.length}` : T.ROLE[u.role]), el('span', {}, us.length > 1 ? 'Prawy przycisk wydaje rozkaz całej grupie.' : T.SKILL[u.role]));
      }
      const hp = us.reduce((a, q) => a + q.hp, 0) / us.length; (this.life.firstElementChild as HTMLElement).style.width = `${hp * 100}%`; this.life.className = `life ${hp < 0.35 ? 'low' : ''}`;
      const only = us.every((q) => q.role === 'king'), on = { food: us.every((q) => q.site !== null && q.site < FIELDS.length), wood: us.every((q) => q.site !== null && q.site >= FIELDS.length), guard: us.every((q) => q.guard), crown: u.crown > 0 };
      QUICK.forEach(([k], i) => { const b = this.quick[i]; b.disabled = (k === 'guard' || k === 'crown') && only || (k === 'crown' && s.stock.wood < CFG.crownCost && !u.crown); b.classList.toggle('on', on[k]); if (k === 'crown') b.classList.toggle('run', u.crown > 0); b.dataset.left = u.crown > 0 ? `${u.crown} s` : ''; });
    }
    const seen = new Set<number>();
    for (const v of s.units) {
      seen.add(v.id); let c = this.cardMap.get(v.id);
      if (!c) { c = el('button', { type: 'button', class: 'card', 'aria-label': T.ROLE[v.role], 'data-tip': `${T.ROLE[v.role]}. ${T.SKILL[v.role]}`, html: `${ICON[v.role]}<s><b></b></s>` }) as HTMLButtonElement; c.addEventListener('click', (e) => { if (e.shiftKey) { if (g.selected.has(v.id)) g.selected.delete(v.id); else g.selected.add(v.id); g.refresh(); } else g.focus(v.id); }); this.cardMap.set(v.id, c); this.cards.append(c); }
      c.className = `card ${v.role === 'king' ? 'king' : ''} ${g.selected.has(v.id) ? 'sel' : ''} ${!v.masked ? 'bare' : ''} ${v.seen ? 'seen' : ''} ${v.mode === 'fight' ? 'fight' : ''} ${v.guard ? 'guard' : ''} ${v.role === 'peasant' && v.site === null && v.mode === 'idle' && s.zone === null ? 'idle' : ''}`;
    }
    for (const v of s.units) (this.cardMap.get(v.id)!.querySelector('s b') as HTMLElement).style.width = `${v.hp * 100}%`;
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
      seen.add(l.key); let e = this.labelMap.get(l.key); if (!e) { e = el('div', { class: 'label' }, el('i'), el('s', {}, el('b')), el('span')); this.labelMap.set(l.key, e); this.labelBox.append(e); }
      const cls = `label ${l.cls} ${l.role} ${l.hp === null ? '' : l.hp < 0.35 ? 'hp low' : 'hp'}`; if (l.hp !== null) (e.children[1].firstElementChild as HTMLElement).style.width = `${l.hp * 100}%`; if (e.className !== cls) e.className = cls;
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
}
