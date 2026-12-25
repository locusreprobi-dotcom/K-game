import type { GameMode, Level, ServerMsg, Side, Summary } from '../../shared/types.ts';
import { HAMLETS } from '../../shared/map.ts';
import { btn, el } from './dom.ts';
import { ICON } from './icons.ts';
import { drawValley } from './minimap.ts';
import { SKINS } from './skins.ts';
import * as T from './text.ts';
import { uiOf } from './world/geo.ts';

/** The preview without a server offers solo play only. */
const SOLO = import.meta.env.VITE_SOLO === '1';

export interface Prefs { name: string; music: number; sfx: number; mute: boolean; quality: 'low' | 'medium' | 'high' | 'ultra'; edge: boolean; voices: boolean; skin: number; level: Level; game: GameMode }
export const loadPrefs = (): Prefs => { const d: Prefs = { name: '', music: 0.6, sfx: 0.7, mute: false, quality: 'medium', edge: true, voices: true, skin: 0, level: 'even', game: 'siege' }; try { return { ...d, ...JSON.parse(localStorage.getItem('kaptury') ?? '{}') }; } catch { return d; } };
export const savePrefs = (p: Prefs) => { try { localStorage.setItem('kaptury', JSON.stringify(p)); } catch { /* private mode */ } };

export interface Actions { solo(k: 'easy' | 'normal' | 'tutorial'): void; host(): void; join(code: string): void; quit(): void; ready(on: boolean): void; surrender(): void; resume(): void; prefs(p: Prefs): void; skin(n: number): void; level(seat: Side, l: Level): void; game(g: GameMode): void; show(on: boolean): void }

/** Full screen views: menu, room, settings, end of match. */
export class Screens {
  root = el('div', { class: 'screens' }); open = ''; private replay = 0;
  private p: Prefs; private a: Actions;
  constructor(parent: HTMLElement, p: Prefs, a: Actions) { this.p = p; this.a = a; parent.append(this.root); }
  close() { this.open = ''; cancelAnimationFrame(this.replay); this.root.replaceChildren(); this.root.className = 'screens'; }
  private show(name: string, cls: string, ...kids: (Node | null)[]) { this.close(); this.open = name; this.root.className = `screens on ${cls}`; this.root.append(...kids.filter((k): k is Node => !!k)); }
  private nameField() { const i = el('input', { id: 'name', maxlength: 16, placeholder: 'np. Karolina', autocomplete: 'nickname', spellcheck: 'false' }); i.value = this.p.name; i.addEventListener('input', () => { this.p.name = i.value.trim(); this.a.prefs(this.p); }); return el('label', { class: 'field', for: 'name' }, el('span', {}, 'Twoje imię'), i); }

  /** A row of colours; the choice counts from the next match on. */
  private colours(done?: () => void) {
    const row = el('div', { class: 'swatches', role: 'radiogroup', 'aria-label': 'Strój' }, ...SKINS.map((q, i) => el('button', { type: 'button', role: 'radio', 'aria-checked': String(i === this.p.skin), 'aria-label': q.name, title: q.name, class: i === this.p.skin ? 'on' : '', style: `--a:${q.main};--b:${q.trim};--c:${q.cloak}`, onclick: () => { this.p.skin = i; this.a.prefs(this.p); this.a.skin(i); [...row.children].forEach((c, k) => { c.classList.toggle('on', k === i); c.setAttribute('aria-checked', String(k === i)); }); done?.(); } })));
    return row;
  }
  /** Easier, even or harder. Without `pick` the choice is only shown. */
  private levels(now: Level, who: string, pick?: (l: Level) => void) {
    const all = ['light', 'even', 'heavy'] as const, row = el('div', { class: 'levels', role: 'radiogroup', 'aria-label': `Trudność: ${who}` }); let at = now;
    const draw = () => row.replaceChildren(...all.map((l) => el('button', { type: 'button', role: 'radio', 'aria-checked': String(l === at), class: `${l}${l === at ? ' on' : ''}`, title: T.LEVEL_INFO[l], ...(pick ? { onclick: () => { if (l !== at) { at = l; draw(); pick(l); } } } : { disabled: '' }) }, T.LEVEL[l])));
    draw(); return row;
  }
  /** Two games under one roof. Without `pick` the choice is only shown. */
  private modes(now: GameMode, pick?: (g: GameMode) => void) {
    const row = el('div', { class: 'modes', role: 'radiogroup', 'aria-label': 'Tryb gry' }); let at = now;
    const draw = () => row.replaceChildren(...(['siege', 'hoods'] as const).map((g) => el('button', { type: 'button', role: 'radio', 'aria-checked': String(g === at), class: g === at ? 'on' : '', ...(pick ? { onclick: () => { if (g !== at) { at = g; draw(); pick(g); } } } : { disabled: '' }) }, el('i', { html: ICON[g === 'siege' ? 'gate' : 'unknown'] }), el('b', {}, T.MODE[g][0]), el('span', {}, T.MODE[g][1])))); draw(); return row;
  }
  /** Dressing room: the whole team stands in front of the castle. */
  skins(back: () => void) {
    const name = el('p', { class: 'lead' }, SKINS[this.p.skin].name); this.a.show(true);
    this.show('skins', 'left', el('div', { class: 'hero' }, el('h2', {}, 'Wybierz strój'), name, this.colours(() => { name.textContent = SKINS[this.p.skin].name; }), el('p', { class: 'fine' }, 'Strój zmienia tylko wygląd. Gdy oboje wybierzecie ten sam, druga osoba dostanie inny.'), el('nav', {}, btn('Gotowe', () => { this.a.show(false); back(); }, 'main'))));
  }
  menu(invite: string | null, note = '') {
    this.show('menu', 'left', el('div', { class: 'hero' }, el('h1', {}, 'Kaptury'), el('p', { class: 'lead' }, 'Dwie gry w jednej: oblężenie zamku albo polowanie na ukrytego króla.'), this.nameField(), note ? el('p', { class: 'warnline', role: 'alert' }, note) : null,
      el('nav', {}, SOLO ? null : invite ? btn('Dołącz do pojedynku', () => this.a.join(invite), 'main') : btn('Zagraj z kimś', () => this.a.host(), 'main'), btn('Samouczek Kapturów', () => this.a.solo('tutorial')), btn('Trening z botem', () => this.bot(invite), SOLO ? 'main' : ''), btn(`Strój: ${SKINS[this.p.skin].name}`, () => this.skins(() => this.menu(invite))), btn('Jak grać', () => this.rules(() => this.menu(invite))), btn('Ustawienia', () => this.settings(() => this.menu(invite))))));
  }
  private bot(invite: string | null) { const say = (l: Level) => T.LEVEL_INFO[l][0].toUpperCase() + T.LEVEL_INFO[l].slice(1), info = el('p', { class: 'fine' }, say(this.p.level)); this.show('bot', 'left', el('div', { class: 'hero' }, el('h2', {}, 'Trening z botem'), this.modes(this.p.game, (g) => { this.p.game = g; this.a.prefs(this.p); this.bot(invite); }), el('div', { class: 'field' }, el('span', {}, 'Tobie ma być'), this.levels(this.p.level, 'ty', (l) => { this.p.level = l; this.a.prefs(this.p); info.textContent = say(l); })), info, el('nav', {}, btn('Łatwy bot', () => this.a.solo('easy'), 'main'), btn('Normalny bot', () => this.a.solo('normal'), 'main'), btn('Wróć', () => this.menu(invite)))), this.brief(this.p.game)); }
  /** The whole game in three pictures. */
  private brief(game: GameMode) {
    const card = (icon: keyof typeof ICON, text: string) => el('div', { class: 'bcard' }, el('i', { html: ICON[icon] }), el('b', {}, text));
    return el('div', { class: 'brief' }, el('div', { class: 'bcards' }, ...(game === 'siege' ? [card('wall', 'Zbuduj zamek'), card('flag', 'Zajmij wioski'), card('ram', 'Skrusz mury')] : [card('food', 'Zbieraj'), card('tower', 'Broń wiosek'), card('unknown', 'Znajdź króla')])));
  }
  wait(text: string) { this.show('wait', 'mid', el('div', { class: 'panel sheet small' }, el('h2', {}, text), btn('Wróć do menu', () => this.a.quit()))); }

  room(m: Extract<ServerMsg, { m: 'room' }>) {
    const me = m.side, foe = 1 - me, url = `${location.href.split(/[?#]/)[0]}?r=${m.code}`, full = !!m.names[foe];
    const link = el('input', { readonly: '', 'aria-label': 'Link do pokoju' }); link.value = url; link.addEventListener('focus', () => link.select());
    const copy = btn('Skopiuj link', async () => { try { await navigator.clipboard.writeText(url); } catch { link.focus(); document.execCommand('copy'); } copy.textContent = 'Skopiowano'; setTimeout(() => { copy.textContent = 'Skopiuj link'; }, 1800); }, 'main');
    const seat = (i: number) => el('div', { class: `seat ${i ? 'red' : 'blue'}` }, el('i', { html: ICON.unknown, class: m.names[i] ? '' : 'empty' }), el('b', {}, m.names[i] || 'Wolne miejsce'), el('span', {}, !m.names[i] ? 'czekamy' : !m.online[i] ? 'rozłączony' : m.ready[i] ? 'gotowy' : 'jeszcze się przygotowuje'), this.levels(m.levels[i], m.names[i] || 'drugi gracz', me === 0 || i === me ? (l) => this.a.level(i as Side, l) : undefined));
    this.show('room', 'mid', el('div', { class: 'panel sheet' }, el('h2', {}, full ? 'Zaraz zaczynamy' : 'Zaproś rywala'), full ? null : el('p', {}, 'Wyślij ten link drugiej osobie. Wystarczy, że otworzy go w przeglądarce.'), full ? null : el('div', { class: 'copy' }, link, copy), this.modes(m.game, me === 0 ? (g) => { this.p.game = g; this.a.prefs(this.p); this.a.game(g); } : undefined), el('div', { class: 'seats' }, seat(0), el('span', { class: 'vs' }, 'kontra'), seat(1)), el('p', { class: 'fine odds' }, m.levels[0] === m.levels[1] ? 'Macie równe szanse. Jeśli ktoś gra lepiej, ustawcie mu „Trudniej”, a drugiej osobie „Łatwiej”.' : `${T.LEVEL[m.levels[me]]} dla ciebie: ${T.LEVEL_INFO[m.levels[me]]}`), el('div', { class: 'line' }, el('span', {}, 'Twój strój'), this.colours()), this.brief(m.game),
      el('div', { class: 'row' }, btn('Wyjdź', () => this.a.quit()), full ? btn(m.ready[me] ? 'Czekam na rywala' : 'Gotowe, grajmy', () => this.a.ready(!m.ready[me]), 'main') : null)));
  }

  settings(back: () => void) {
    const slide = (label: string, key: 'music' | 'sfx') => { const i = el('input', { type: 'range', min: 0, max: 1, step: 0.05 }); i.value = String(this.p[key]); i.addEventListener('input', () => { this.p[key] = Number(i.value); this.a.prefs(this.p); }); return el('label', { class: 'line' }, el('span', {}, label), i); };
    const check = (label: string, key: 'mute' | 'edge' | 'voices') => { const i = el('input', { type: 'checkbox' }); i.checked = this.p[key]; i.addEventListener('change', () => { this.p[key] = i.checked; this.a.prefs(this.p); }); return el('label', { class: 'line' }, el('span', {}, label), i); };
    const q = el('select'); for (const [v, t] of [['low', 'Niska'], ['medium', 'Średnia'], ['high', 'Wysoka'], ['ultra', 'Ultra']]) q.append(el('option', { value: v }, t)); q.value = this.p.quality; q.addEventListener('change', () => { this.p.quality = q.value as Prefs['quality']; this.a.prefs(this.p); });
    this.show('settings', 'mid', el('div', { class: 'panel sheet' }, el('h2', {}, 'Ustawienia'), slide('Muzyka', 'music'), slide('Efekty dźwiękowe', 'sfx'), check('Głosy postaci i zwierząt', 'voices'), check('Wycisz wszystko', 'mute'), el('label', { class: 'line' }, el('span', {}, 'Jakość obrazu'), q), check('Przesuwanie widoku krawędzią ekranu', 'edge'), el('div', { class: 'row' }, btn('Gotowe', back, 'main'))));
  }
  pause(solo: boolean) { this.show('pause', 'mid', el('div', { class: 'panel sheet small' }, el('h2', {}, solo ? 'Pauza' : 'Menu'), solo ? null : el('p', {}, 'Rywal gra dalej, więc nie zwlekaj.'), el('nav', {}, btn('Wróć do gry', () => this.a.resume(), 'main'), btn('Jak grać', () => this.rules(() => this.pause(solo))), btn('Ustawienia', () => this.settings(() => this.pause(solo))), btn(solo ? 'Zakończ i wróć do menu' : 'Poddaj partię', () => (solo ? this.a.quit() : this.a.surrender()))))); }

  rules(back: () => void, game: GameMode = this.p.game) {
    const siege = game === 'siege';
    const r = (k: 'king' | 'knight' | 'thief' | 'witch' | 'peasant' | 'ram' | 'archer' | 'ladder') => el('li', {}, el('i', { html: ICON[k] }), el('b', {}, T.ROLE[k]), el('span', {}, (siege && T.SIEGE_SKILL[k]) || T.SKILL[k]));
    this.show('rules', 'mid', el('div', { class: 'panel sheet wide' }, el('h2', {}, 'Jak grać'), this.modes(game, (g) => this.rules(back, g)),
      el('p', {}, 'Wygrywa ten, kto pierwszy pokona króla rywala.'), el('ul', { class: 'roles' }, r('king'), r('knight'), r('thief'), r('witch'), siege ? r('archer') : null, r('peasant'), siege ? r('ram') : null, siege ? r('ladder') : null),
      el('div', { class: 'cols' }, el('div', {}, el('h3', {}, 'Zasady'), el('ul', {}, ...(siege ? T.SIEGE_RULES : T.RULES).map((t) => el('li', {}, t)))),
        el('div', {}, el('h3', {}, 'Sterowanie'), el('ul', { class: 'keys' }, ...([['Lewy', 'zaznacz, przeciągnij, by objąć kilka postaci'], ['Prawy', 'idź, zbieraj albo zaatakuj'], ['Prawy na króla', 'strzeż króla'], ['Dwuklik', 'zaznacz wszystkich tego rodzaju'], ['Shift 1–9', 'zapamiętaj grupę, sama cyfra ją przywołuje'], ['Q', 'zaznacz wojowników'], ['R', 'odwrót z walki pod zamek'], ['F', 'znajdź bezczynnego chłopa'], ...(siege ? ([['Prawy na swój mur', 'wejdź na górę'], ['G', 'strzeż króla'], ['L O P', 'chata drwala, farma, kamieniołom'], ['I U', 'chata dla ludzi, koszary'], ['N J B M', 'mur, brama, baszta, wilczy dół'], ['Prawy albo Esc', 'przestań budować'], ['Delete', 'rozbierz zaznaczony budynek'], ['H', 'pokaż wieżę']] as const) : ([['Z C G V', 'zboże, drzewa, straż, złote ślady'], ['B N M', 'strażnica, mur, wilczy dół'], ['H', 'zamek i jego rozbudowa']] as const)), ['F3', 'okno debugowania'], ['Prawy, przeciągnij', 'przesuń mapę'], ['Krawędź ekranu', 'przesuń mapę, tak samo WSAD'], ['Kółko', 'przybliż'], ['Tab', 'następna postać'], ['K', 'pokaż króla'], ['E', 'zaznacz wszystkich'], ['X', 'stój'], ['Spacja', 'pokaż ostatnie zdarzenie']] as const).map(([k, t]) => el('li', {}, el('kbd', {}, k), el('span', {}, t)))))), el('div', { class: 'row' }, btn('Rozumiem', back, 'main'))));
  }

  lessonDone() { this.show('done', 'mid', el('div', { class: 'panel sheet small' }, el('h2', {}, 'Król pokonany'), el('p', {}, 'Znasz już wszystko, czego potrzeba. Reszta wyjdzie w grze.'), el('nav', {}, btn('Zagraj z łatwym botem', () => this.a.solo('easy'), 'main'), btn('Wróć do menu', () => this.a.quit())))); }

  end(s: Summary, side: Side, names: [string, string], bot: boolean) {
    const won = s.winner === side, name = (q: Side) => names[q === side ? 0 : 1] || (q === side ? 'Ty' : 'Rywal');
    const c = el('canvas'), bg = document.createElement('canvas'), { X, Z } = drawValley(bg, 720); c.width = bg.width; c.height = bg.height;
    const team = (q: Side) => el('div', { class: `team ${q ? 'red' : 'blue'}` }, el('b', {}, name(q)), el('div', { class: 'ulist' }, ...s.units.filter((u) => u.side === q).map((u) => el('i', { class: u.lostAt === null ? '' : 'lost', title: `${T.ROLE[u.role]}${u.lostAt === null ? '' : `, stracony w ${T.time(u.lostAt)}`}`, html: ICON[u.role] }))), el('span', {}, `Zebrane dobra: ${s.earned[q]}. Pokonani rywale: ${s.kills[q]}. Zajęte wioski: ${s.captures.filter((t) => t.side === q).length}.`));
    this.show('end', 'mid', el('div', { class: `panel sheet wide end ${s.winner === null ? '' : won ? 'won' : 'lost'}` }, el('h2', {}, s.winner === null ? 'Remis' : won ? 'Zwycięstwo' : 'Porażka'), el('p', { class: 'lead' }, `${T.REASON[s.reason][won || s.winner === null ? 0 : 1]} Partia trwała ${T.time(s.time)}.`),
      el('div', { class: 'cols' }, el('div', {}, el('h3', {}, 'Trasy obu królów'), c), el('div', { class: 'side' }, team(side), team((1 - side) as Side))),
      el('div', { class: 'row' }, btn('Wróć do menu', () => this.a.quit()), btn('Rewanż', () => { this.a.ready(true); }, 'main', { id: 'again' }), bot ? null : el('span', { class: 'hint', id: 'again-hint' }, 'Po rewanżu zamieniacie się stronami.'))));
    const x = c.getContext('2d')!, n = Math.max(s.paths[0].length, s.paths[1].length), col = [uiOf(0), uiOf(1)], t0 = performance.now(), len = Math.min(14000, 5000 + n * 14);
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
    const b = document.getElementById('again') as HTMLButtonElement | null, h = document.getElementById('again-hint'); if (!b) return; const me = m.side, foe = 1 - me;
    if (!m.names[foe] || !m.online[foe]) { b.disabled = true; if (h) h.textContent = 'Rywal wyszedł z pokoju.'; return; }
    b.disabled = m.ready[me]; b.textContent = m.ready[me] ? 'Czekam na rywala' : 'Rewanż'; if (h && m.ready[foe]) h.textContent = `${m.names[foe]} chce rewanżu.`;
  }
}
