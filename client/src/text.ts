import type { EndReason, Role } from '../../shared/types.ts';

/** Every sentence the players read. */
export const ROLE: Record<Role, string> = { king: 'Król', knight: 'Rycerz', thief: 'Szpieg', witch: 'Wiedźma', peasant: 'Chłop' };
export const ROLE_ACC: Record<Role, string> = { king: 'króla', knight: 'rycerza', thief: 'szpiega', witch: 'wiedźmę', peasant: 'chłopa' };
/** The one thing each role is for. */
export const SKILL: Record<Role, string> = {
  king: 'Chroń go. Gdy straci całe życie, przegrywasz.',
  knight: 'Najsilniejszy w walce i najtrudniejszy do pokonania.',
  thief: 'Z bliska zagląda pod kaptur i zdradza, kto się w nim kryje.',
  witch: 'Razi magią z daleka, ale sama jest krucha.',
  peasant: 'Kosi zboże i ścina drzewa. Nosi dwa razy więcej niż inni.',
};
export const FIELD = ['Pole pszenicy', 'Żyzne pole'] as const;
export const HAMLET = ['Niebieska wioska', 'Wyspa', 'Czerwona wioska'];
export const DENIED = { food: 'Za mało zboża. Wyślij chłopów na pole.', wood: 'Za mało drewna. Wyślij chłopów do lasu.', limit: 'Masz już czternaście postaci.' };
export const REASON: Record<EndReason, [string, string]> = {
  king: ['Król rywala został pokonany.', 'Twój król został pokonany.'],
  zone: ['Król rywala zgubił się we mgle.', 'Twój król zgubił się we mgle.'],
  hamlets: ['Czas minął, a Ty masz więcej wiosek.', 'Czas minął, a rywal ma więcej wiosek.'],
  goods: ['Czas minął, a Ty masz większe zbiory.', 'Czas minął, a rywal ma większe zbiory.'],
  left: ['Rywal opuścił grę.', 'Opuszczono grę.'],
  surrender: ['Rywal się poddał.', 'Partia poddana.'],
  draw: ['Nikt nie okazał się sprytniejszy.', 'Nikt nie okazał się sprytniejszy.'],
};
export const RULES = [
  'Chłopi koszą zboże i ścinają drzewa. Za zboże i drewno najmujesz ludzi.',
  'Wojownicy, którzy stoją bez rozkazu, sami atakują wrogów w pobliżu.',
  'Król z wojownikiem u boku traci tylko połowę życia od każdego ciosu.',
  'Wrogowie noszą jednakowe kaptury. Kaptur spada w walce albo gdy podejdzie Twój szpieg.',
  'Król zostawia złote ślady. Widać je tam, gdzie nikt Twój nie patrzył.',
  'Wioskę zajmuje każdy, kto postoi w niej 8 sekund bez wroga. Daje zboże i drewno.',
  'Łucznicy z zamku strzelają do wrogów, a ranni leczą się przed bramą.',
  'Po 10 minutach mgła spycha wszystkich ku wyspie.',
];
export const STEPS = [
  { title: 'Ruch', body: 'Kliknij rycerza lewym przyciskiem, a potem prawym jasny krąg na drodze. Gdy nikt nie jest zaznaczony, prawym przyciskiem przeciągasz mapę. Kółko przybliża.' },
  { title: 'Zboże', body: 'Zaznacz chłopa i kliknij prawym pole pszenicy obok wiatraka. Sam będzie nosił worki pod zamek.' },
  { title: 'Drewno', body: 'Teraz zaznacz chłopa i kliknij prawym pomarańczowy las. Zacznie ścinać drzewa. Wystarczy jedno.' },
  { title: 'Nowy rycerz', body: 'Masz dość zboża i drewna. Kliknij rycerza w prawym dolnym rogu.' },
  { title: 'Wioska', body: 'Wyślij rycerza do wioski za bramą. Gdy postoi w niej kilka sekund, wioska będzie Twoja i zacznie dawać zboże oraz drewno.' },
  { title: 'Złote ślady', body: 'Król rywala przechodził obok wioski. Podejdź do mostu i najedź kursorem na złote ślady. Zostawia je tylko król albo ktoś, kto go udaje.' },
  { title: 'Atak', body: 'Ślady prowadzą na wyspę. Zaznacz obu rycerzy i kliknij prawym jedną z postaci w kapturach. W walce kaptur spadnie i zobaczysz, kto to.' },
];
export const time = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
