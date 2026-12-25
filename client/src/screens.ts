import type { Chair, ClientMsg, GameMode, Level, Look, Realm, ServerMsg, Side, Summary } from '../../shared/types.ts';
import { HAMLETS } from '../../shared/map.ts';
import { btn, el } from './dom.ts';
import { ICON } from './icons.ts';
import { drawValley } from './minimap.ts';
import { EXTRAS, HAIRS, SKINS, TRIMS } from './skins.ts';
import { look } from '../../shared/validate.ts';
import * as T from './text.ts';
import { CORNER, uiOf } from './world/geo.ts';

/** The preview without a server offers solo play only. */
const SOLO = import.meta.env.VITE_SOLO === '1';

export interface Prefs { name: string; music: number; sfx: number; mute: boolean; quality: 'low' | 'medium' | 'high' | 'ultra'; edge: boolean; voices: boolean; look: Look; game: GameMode }
export const loadPrefs = (): Prefs => { const d: Prefs = { name: '', music: 0.6, sfx: 0.7, mute: false, quality: 'medium', edge: true, voices: true, look: { skin: 0, trim: 0, hair: 0, extra: 0, queen: false }, game: 'siege' }; try { const p = { ...d, ...JSON.parse(localStorage.getItem('kaptury') ?? '{}') }; p.look = look(p.look) ?? { ...d.look, skin: p.skin >= 0 && p.skin < 8 ? p.skin : 0 }; return p; } catch { return d; } };
export const savePrefs = (p: Prefs) => { try { localStorage.setItem('kaptury', JSON.stringify(p)); } catch { /* private mode */ } };

export interface Actions { solo(k: 'solo' | 'tutorial'): void; tell(m: ClientMsg): void; host(): void; join(code: string): void; quit(): void; ready(on: boolean): void; surrender(): void; resume(): void; table(): void; prefs(p: Prefs): void; look(l: Look): void; show(on: boolean): void }

/** Full screen views: menu, room, settings, end of match. */
export class Screens {
  root = el('div', { class: 'screens' }); open = ''; private replay = 0;
  private p: Prefs; private a: Actions;
  constructor(parent: HTMLElement, p: Prefs, a: Actions) { this.p = p; this.a = a; parent.append(this.root); }
  close() { this.open = ''; cancelAnimationFrame(this.replay); this.root.replaceChildren(); this.root.className = 'screens'; }
  private show(name: string, cls: string, ...kids: (Node | null)[]) { this.close(); this.open = name; this.root.className = `screens on ${cls}`; this.root.append(...kids.filter((k): k is Node => !!k)); }
  private nameField() { const i = el('input', { id: 'name', maxlength: 16, placeholder: 'np. Karolina', autocomplete: 'nickname', spellcheck: 'false' }); i.value = this.p.name; i.addEventListener('input', () => { this.p.name = i.value.trim(); this.a.prefs(this.p); }); return el('label', { class: 'field', for: 'name' }, el('span', {}, 'Twoje imię'), i); }

  /** Rows of choices for the clothes; every click shows at once on the figures behind. */
  private wardrobe() {
    const l = this.p.look, set = () => { this.a.prefs(this.p); this.a.look({ ...l }); draw(); }, box = el('div', { class: 'wardrobe' });
    const line = (name: string, ...kids: Node[]) => el('div', { class: 'wear' }, el('span', {}, name), el('div', { class: 'swatches', role: 'radiogroup', 'aria-label': name }, ...kids)), pill = (text: string, on: boolean, go: () => void) => el('button', { type: 'button', role: 'radio', 'aria-checked': String(on), class: `pill ${on ? 'on' : ''}`, onclick: go }, text);
    const dot = (name: string, css: string, on: boolean, go: () => void, cls = '') => el('button', { type: 'button', role: 'radio', 'aria-checked': String(on), 'aria-label': name, title: name, class: `${cls} ${on ? 'on' : ''}`, style: css, onclick: go });
    const draw = () => box.replaceChildren(
      line('Rządzi', pill('Król', !l.queen, () => { l.queen = false; set(); }), pill('Królowa', l.queen, () => { l.queen = true; set(); })),
      line('Kolor', ...SKINS.map((q, i) => dot(q.name, `--a:${q.main};--b:${q.trim};--c:${q.cloak}`, i === l.skin, () => { l.skin = i; set(); }))),
      line('Wykończenie', ...TRIMS.map((c, i) => dot(c ? `Wykończenie ${i}` : 'Jak w stroju', `background:${c || SKINS[l.skin].trim}`, i === l.trim, () => { l.trim = i; set(); }, c ? '' : 'auto'))),
      line('Włosy', ...HAIRS.map((c, i) => dot(['Naturalne', 'Blond', 'Rude', 'Czarne', 'Brązowe', 'Różowe', 'Niebieskie'][i], `background:${c || '#8d7a68'}`, i === l.hair, () => { l.hair = i; set(); }, c ? '' : 'auto'))),
      line('Dodatek', ...EXTRAS.map((n, i) => pill(n, i === l.extra, () => { l.extra = i; set(); }))));
    draw(); return box;
  }
  /** Two games under one roof. Without `pick` the choice is only shown. */
  private modes(now: GameMode, pick?: (g: GameMode) => void) {
    const row = el('div', { class: 'modes', role: 'radiogroup', 'aria-label': 'Tryb gry' }); let at = now;
    const draw = () => row.replaceChildren(...(['siege', 'hoods'] as const).map((g) => el('button', { type: 'button', role: 'radio', 'aria-checked': String(g === at), class: g === at ? 'on' : '', ...(pick ? { onclick: () => { if (g !== at) { at = g; draw(); pick(g); } } } : { disabled: '' }) }, el('i', { html: ICON[g === 'siege' ? 'gate' : 'unknown'] }), el('b', {}, T.MODE[g][0]), el('span', {}, T.MODE[g][1])))); draw(); return row;
  }
  /** Dressing room: the whole team stands in front of the castle. */
  skins(back: () => void) {
    this.a.show(true);
    this.show('skins', 'left', el('div', { class: 'hero dressing' }, el('h2', {}, 'Wygląd postaci'), this.wardrobe(), el('p', { class: 'fine' }, 'To tylko wygląd. Gdy dwie osoby wybiorą ten sam kolor, jedna dostanie inny.'), el('nav', {}, btn('Gotowe', () => { this.a.show(false); this.open = ''; back(); }, 'main'))));
  }
  menu(invite: string | null, note = '') {
    this.show('menu', 'left', el('div', { class: 'hero' }, el('h1', {}, 'Kaptury'), el('p', { class: 'lead' }, 'Oblężenie zamku albo polowanie na ukrytego władcę. Od dwóch do czterech graczy.'), this.nameField(), note ? el('p', { class: 'warnline', role: 'alert' }, note) : null,
      el('nav', {}, SOLO ? null : invite ? btn('Dołącz do gry', () => this.a.join(invite), 'main') : btn('Zagraj z kimś', () => this.a.host(), 'main'), btn('Samouczek Kapturów', () => this.a.solo('tutorial')), btn('Gra z botami', () => this.a.solo('solo'), SOLO ? 'main' : ''), btn('Wygląd postaci', () => this.skins(() => this.menu(invite))), btn('Jak grać', () => this.rules(() => this.menu(invite))), btn('Ustawienia', () => this.settings(() => this.menu(invite))))));
  }
  wait(text: string) { this.show('wait', 'mid', el('div', { class: 'panel sheet small' }, el('h2', {}, text), btn('Wróć do menu', () => this.a.quit()))); }

  private last = '';
  /** The table with four chairs. The host decides who sits where; everybody may change his own row. */
  room(m: Extract<ServerMsg, { m: 'room' }>, solo: boolean) {
    const key = JSON.stringify([m.chairs, m.game, m.seat, m.phase]); if (this.open === 'room' && key === this.last) return; this.last = key;
    const me = m.seat, host = m.chairs.findIndex((c) => c.kind === 'human') === me, url = `${location.href.split(/[?#]/)[0]}?r=${m.code}`, used = m.chairs.filter((c) => c.kind !== 'closed'), open = used.some((c) => c.kind === 'open'), teams = new Set(used.map((c) => c.team)).size, tell = (msg: ClientMsg) => this.a.tell(msg);
    const link = el('input', { readonly: '', 'aria-label': 'Link do pokoju' }); link.value = url; link.addEventListener('focus', () => link.select());
    const copy = btn('Skopiuj link', async () => { try { await navigator.clipboard.writeText(url); } catch { link.focus(); document.execCommand('copy'); } copy.textContent = 'Skopiowano'; setTimeout(() => { copy.textContent = 'Skopiuj link'; }, 1800); }, 'main');
    const pick = (label: string, now: string, all: [string, string][], go: (v: string) => void, on: boolean) => { const s = el('select', { 'aria-label': label, title: label, ...(on ? {} : { disabled: '' }) }); for (const [v, t] of all) s.append(el('option', { value: v }, t)); s.value = now; s.addEventListener('change', () => go(s.value)); return s; };
    const SEATS: [string, string][] = [...(solo ? [] : [['open', 'Wolne dla gracza'] as [string, string]]), ['easy', 'Łatwy bot'], ['normal', 'Normalny bot'], ['closed', 'Zamknięte']];
    const row = (c: Chair, i: number) => {
      const q = SKINS[c.look.skin], own = i === me, off = c.kind === 'closed', state = c.kind === 'open' ? 'czekamy na gracza' : c.kind === 'human' ? (!c.online ? 'rozłączony' : solo ? '' : c.ready ? 'gotowy' : 'jeszcze się przygotowuje') : '';
      return el('div', { class: `chair ${off || c.kind === 'open' ? 'empty' : ''} ${own ? 'own' : ''}` }, el('i', { class: 'dab', style: `--a:${q.main};--b:${q.trim};--c:${q.cloak}` }),
        c.kind === 'human' ? el('div', { class: 'who' }, el('b', {}, c.name, c.look.queen ? el('u', {}, 'królowa') : null), state ? el('span', { class: c.ready ? 'yes' : '' }, state) : null) : pick(`Miejsce ${i + 1}`, c.kind, SEATS, (v) => tell({ m: 'chair', seat: i, kind: v as 'open' }), host),
        off ? el('span') : pick('Drużyna', String(c.team), [0, 1, 2, 3].map((t) => [String(t), `Drużyna ${t + 1}`]), (v) => tell({ m: 'team', seat: i, team: Number(v) }), host || own),
        off ? el('span') : pick('Trudność', c.level, (['light', 'even', 'heavy'] as const).map((l) => [l, T.LEVEL[l]]), (v) => tell({ m: 'level', seat: i, level: v as Level }), host || own));
    };
    /** Common ways to sit down, in one click. */
    const plan = (kinds: (string | null)[], sides: number[]) => () => { kinds.forEach((k, i) => { if (k && i !== me && m.chairs[i].kind !== 'human') tell({ m: 'chair', seat: i, kind: k as 'open' }); }); sides.forEach((t, i) => tell({ m: 'team', seat: i, team: t })); }, free = solo ? 'easy' : 'open';
    const plans = host ? el('div', { class: 'plans' }, btn('1 na 1', plan([null, free, 'closed', 'closed'], [0, 1, 2, 3])), btn(solo ? 'Z botem na 2 boty' : 'Razem na 2 boty', plan([null, solo ? 'normal' : 'open', 'normal', 'normal'], [0, 0, 1, 1])), btn('Każdy na każdego', plan([null, free, 'normal', 'normal'], [0, 1, 2, 3]))) : null;
    const why = open ? 'Na wolne miejsce musi ktoś wejść. Możesz je też zamknąć albo dać botowi.' : used.length < 2 ? 'Potrzeba co najmniej dwóch graczy.' : teams < 2 ? 'Wszyscy są w jednej drużynie. Potrzebne są co najmniej dwie.' : '';
    this.show('room', 'mid', el('div', { class: 'panel sheet table' }, el('h2', {}, 'Kto gra?'), solo ? null : el('div', { class: 'copy' }, link, copy), this.modes(m.game, host ? (g) => { this.p.game = g; this.a.prefs(this.p); tell({ m: 'game', game: g }); } : undefined),
      plans, el('div', { class: 'chairs' }, ...m.chairs.map(row)), el('p', { class: 'fine odds' }, why || (used.length > 2 ? 'Drużyna widzi to samo i wygrywa razem. Kto straci władcę, ogląda dalej.' : 'Jeśli ktoś gra lepiej, ustawcie mu „Trudniej”.')),
      el('div', { class: 'row' }, btn('Wyjdź', () => this.a.quit()), btn('Wygląd postaci', () => this.skins(() => this.a.table())), btn(solo ? 'Graj' : m.chairs[me].ready ? 'Czekam na innych' : 'Gotowe, grajmy', () => this.a.ready(!m.chairs[me].ready), 'main', why ? { disabled: '' } : {}))));
  }

  settings(back: () => void) {
    const slide = (label: string, key: 'music' | 'sfx') => { const i = el('input', { type: 'range', min: 0, max: 1, step: 0.05 }); i.value = String(this.p[key]); i.addEventListener('input', () => { this.p[key] = Number(i.value); this.a.prefs(this.p); }); return el('label', { class: 'line' }, el('span', {}, label), i); };
    const check = (label: string, key: 'mute' | 'edge' | 'voices') => { const i = el('input', { type: 'checkbox' }); i.checked = this.p[key]; i.addEventListener('change', () => { this.p[key] = i.checked; this.a.prefs(this.p); }); return el('label', { class: 'line' }, el('span', {}, label), i); };
    const q = el('select'); for (const [v, t] of [['low', 'Niska'], ['medium', 'Średnia'], ['high', 'Wysoka'], ['ultra', 'Ultra']]) q.append(el('option', { value: v }, t)); q.value = this.p.quality; q.addEventListener('change', () => { this.p.quality = q.value as Prefs['quality']; this.a.prefs(this.p); });
    this.show('settings', 'mid', el('div', { class: 'panel sheet' }, el('h2', {}, 'Ustawienia'), slide('Muzyka', 'music'), slide('Efekty dźwiękowe', 'sfx'), check('Głosy postaci i zwierząt', 'voices'), check('Wycisz wszystko', 'mute'), el('label', { class: 'line' }, el('span', {}, 'Jakość obrazu'), q), check('Przesuwanie widoku krawędzią ekranu', 'edge'), el('div', { class: 'row' }, btn('Gotowe', back, 'main'))));
  }
  pause(solo: boolean, out = false) { this.show('pause', 'mid', el('div', { class: 'panel sheet small' }, el('h2', {}, solo ? 'Pauza' : 'Menu'), solo || out ? null : el('p', {}, 'Inni grają dalej, więc nie zwlekaj.'), el('nav', {}, btn('Wróć do gry', () => this.a.resume(), 'main'), btn('Jak grać', () => this.rules(() => this.pause(solo, out))), btn('Ustawienia', () => this.settings(() => this.pause(solo, out))), btn(solo || out ? 'Zakończ i wróć do menu' : 'Poddaj partię', () => (solo || out ? this.a.quit() : this.a.surrender()))))); }

  rules(back: () => void, game: GameMode = this.p.game) {
    const siege = game === 'siege';
    const r = (k: 'king' | 'knight' | 'thief' | 'witch' | 'peasant' | 'ram' | 'archer' | 'ladder') => el('li', {}, el('i', { html: ICON[k] }), el('b', {}, T.ROLE[k]), el('span', {}, (siege && T.SIEGE_SKILL[k]) || T.SKILL[k]));
    this.show('rules', 'mid', el('div', { class: 'panel sheet wide' }, el('h2', {}, 'Jak grać'), this.modes(game, (g) => this.rules(back, g)),
      el('p', {}, 'Wygrywa drużyna, której władca zostanie ostatni.'), el('ul', { class: 'roles' }, r('king'), r('knight'), r('thief'), r('witch'), siege ? r('archer') : null, r('peasant'), siege ? r('ram') : null, siege ? r('ladder') : null),
      el('div', { class: 'cols' }, el('div', {}, el('h3', {}, 'Zasady'), el('ul', {}, ...(siege ? T.SIEGE_RULES : T.RULES).map((t) => el('li', {}, t)))),
        el('div', {}, el('h3', {}, 'Sterowanie'), el('ul', { class: 'keys' }, ...([['Lewy', 'zaznacz, przeciągnij, by objąć kilka postaci'], ['Prawy', 'idź, zbieraj albo zaatakuj'], ['Prawy na króla', 'strzeż króla'], ['Dwuklik', 'zaznacz wszystkich tego rodzaju'], ['Shift 1–9', 'zapamiętaj grupę, sama cyfra ją przywołuje'], ['Q', 'zaznacz wojowników'], ['R', 'odwrót z walki pod zamek'], ['F', 'znajdź bezczynnego chłopa'], ...(siege ? ([['Prawy na swój mur', 'wejdź na górę'], ['G', 'strzeż króla'], ['L O P', 'chata drwala, farma, kamieniołom'], ['I U', 'chata dla ludzi, koszary'], ['N J B M', 'mur, brama, baszta, wilczy dół'], ['Prawy albo Esc', 'przestań budować'], ['Delete', 'rozbierz zaznaczony budynek'], ['H', 'pokaż wieżę']] as const) : ([['Z C G V', 'zboże, drzewa, straż, złote ślady'], ['B N M', 'strażnica, mur, wilczy dół'], ['H', 'zamek i jego rozbudowa']] as const)), ['F3', 'okno debugowania'], ['Prawy, przeciągnij', 'przesuń mapę'], ['Krawędź ekranu', 'przesuń mapę, tak samo WSAD'], ['Kółko', 'przybliż'], ['Tab', 'następna postać'], ['K', 'pokaż króla'], ['E', 'zaznacz wszystkich'], ['X', 'stój'], ['Spacja', 'pokaż ostatnie zdarzenie']] as const).map(([k, t]) => el('li', {}, el('kbd', {}, k), el('span', {}, t)))))), el('div', { class: 'row' }, btn('Rozumiem', back, 'main'))));
  }

  lessonDone() { this.show('done', 'mid', el('div', { class: 'panel sheet small' }, el('h2', {}, 'Król pokonany'), el('p', {}, 'Znasz już wszystko, czego potrzeba. Reszta wyjdzie w grze.'), el('nav', {}, btn('Zagraj z botem', () => this.a.solo('solo'), 'main'), btn('Wróć do menu', () => this.a.quit())))); }

  end(s: Summary, side: Side, realms: Realm[], bot: boolean) {
    const won = s.winner === s.teams[side], all = realms.map((_, q) => q as Side), list = [side, ...all.filter((q) => q !== side).sort((a, b) => Number(s.teams[b] === s.teams[side]) - Number(s.teams[a] === s.teams[side]))], name = (q: Side) => `${realms[q].name || (q === side ? 'Ty' : 'Rywal')}${s.winner === s.teams[q] && realms.length > 2 ? ' 🏆' : ''}`;
    const c = el('canvas'), bg = document.createElement('canvas'), { X, Z } = drawValley(bg, 720); c.width = bg.width; c.height = bg.height;
    const team = (q: Side) => el('div', { class: `team ${CORNER[q]}` }, el('b', {}, name(q)), el('div', { class: 'ulist' }, ...s.units.filter((u) => u.side === q).map((u) => el('i', { class: u.lostAt === null ? '' : 'lost', title: `${T.ROLE[u.role]}${u.lostAt === null ? '' : `, stracony w ${T.time(u.lostAt)}`}`, html: ICON[u.role] }))), el('span', {}, `Zebrane dobra: ${s.earned[q]}. Pokonani rywale: ${s.kills[q]}. Zajęte wioski: ${s.captures.filter((t) => t.side === q).length}.`));
    this.show('end', 'mid', el('div', { class: `panel sheet wide end ${s.winner === null ? '' : won ? 'won' : 'lost'}` }, el('h2', {}, s.winner === null ? 'Remis' : won ? 'Zwycięstwo' : 'Porażka'), el('p', { class: 'lead' }, `${T.REASON[s.reason][won || s.winner === null ? 0 : 1]} Partia trwała ${T.time(s.time)}.`),
      el('div', { class: 'cols' }, el('div', {}, el('h3', {}, 'Trasy władców'), c), el('div', { class: 'side' }, ...list.map(team))),
      el('div', { class: 'row' }, btn('Wróć do menu', () => this.a.quit()), btn('Zmień graczy', () => { this.open = ''; this.a.table(); }), btn('Rewanż', () => { this.a.ready(true); }, 'main', { id: 'again' }), bot ? null : el('span', { class: 'hint', id: 'again-hint' }, 'Po rewanżu zmieniają się miejsca na mapie.'))));
    const x = c.getContext('2d')!, n = Math.max(...s.paths.map((p) => p.length)), col = [0, 1, 2, 3].map(uiOf), t0 = performance.now(), len = Math.min(14000, 5000 + n * 14);
    const draw = () => {
      const k = Math.min(1, ((performance.now() - t0) % (len + 3500)) / len), at = k * (n - 1), time = at * 2; x.drawImage(bg, 0, 0);
      HAMLETS.forEach((h, i) => { const o = s.captures.filter((q) => q.hamlet === i && q.time <= time).pop(); x.fillStyle = o ? col[o.side] : '#e8dfd0'; x.strokeStyle = '#17142a'; x.lineWidth = 3; x.beginPath(); x.arc(X(h.x), Z(h.z), 10, 0, 7); x.fill(); x.stroke(); });
      s.paths.forEach((p, q) => { const m = Math.min(p.length - 1, Math.floor(at)); if (m < 0) return; x.strokeStyle = col[q]; x.lineWidth = 3.5; x.globalAlpha = 0.85; x.lineJoin = 'round'; x.beginPath(); for (let i = 0; i <= m; i++) x.lineTo(X(p[i].x), Z(p[i].z)); x.stroke(); x.globalAlpha = 1; x.fillStyle = '#ffd15c'; x.strokeStyle = col[q]; x.lineWidth = 4; x.beginPath(); x.arc(X(p[m].x), Z(p[m].z), 9, 0, 7); x.fill(); x.stroke(); });
      for (const t of s.crowns) if (t.time <= time && time - t.time < 25) { x.strokeStyle = col[t.side]; x.setLineDash([5, 5]); x.lineWidth = 2.5; x.beginPath(); x.arc(X(t.x), Z(t.z), 16, 0, 7); x.stroke(); x.setLineDash([]); }
      x.fillStyle = 'rgba(20,16,38,.8)'; x.fillRect(12, 12, 74, 32); x.fillStyle = '#fff'; x.font = '600 18px "Plus Jakarta Sans Variable", sans-serif'; x.fillText(T.time(time), 24, 34);
      this.replay = requestAnimationFrame(draw);
    };
    draw();
  }
  /** Updates the end screen when someone asks for a rematch. */
  rematch(m: Extract<ServerMsg, { m: 'room' }>) {
    const b = document.getElementById('again') as HTMLButtonElement | null, h = document.getElementById('again-hint'); if (!b) return; const me = m.chairs[m.seat];
    if (m.chairs.some((c) => c.kind === 'open' || (c.kind === 'human' && !c.online))) { b.disabled = true; if (h) h.textContent = 'Ktoś wyszedł. Kliknij „Zmień graczy”, żeby usiąść od nowa.'; return; }
    b.disabled = me.ready; b.textContent = me.ready ? 'Czekam na innych' : 'Rewanż'; const eager = m.chairs.filter((c, i) => i !== m.seat && c.kind === 'human' && c.ready).map((c) => c.name); if (h && eager.length) h.textContent = `Gotowi na rewanż: ${eager.join(', ')}.`;
  }
}
