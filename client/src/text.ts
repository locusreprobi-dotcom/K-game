import type { EndReason, Role } from '../../shared/types.ts';

/** Every sentence the players read. */
export const ROLE: Record<Role, string> = { king: 'Król', knight: 'Rycerz', thief: 'Szpieg', witch: 'Wiedźma', peasant: 'Chłop', tower: 'Strażnica' };
export const ROLE_ACC: Record<Role, string> = { king: 'króla', knight: 'rycerza', thief: 'szpiega', witch: 'wiedźmę', peasant: 'chłopa', tower: 'strażnicę' };
export const MANY: Record<Role, string> = { king: 'Król', knight: 'Rycerze', thief: 'Szpiedzy', witch: 'Wiedźmy', peasant: 'Chłopi', tower: 'Strażnice' };
export const SKY = { sun: 'Pogodnie', rain: 'Deszcz zmywa ślady', fog: 'Mgła: widać bliżej', storm: 'Burza zmywa ślady' } as const;
/** The one thing each role is for. */
export const SKILL: Record<Role, string> = {
  king: 'Gdy zginie, przegrywasz.', knight: 'Zmiata wszystkich dookoła.', thief: 'Zagląda pod kaptury i dźga zajętych walką.', witch: 'Zrzuca ogień na całą grupę.', peasant: 'Zbiera i buduje.', tower: 'Strzela do wrogów w zasięgu.',
};
export const HAMLET = ['Lipowa Wioska', 'Wyspa', 'Gliniana Wioska', 'Śnieżna Wioska', 'Bagienna Wioska'];
export const DENIED = { food: 'Za mało zboża', wood: 'Za mało drewna', limit: 'Masz już 18 postaci', place: 'Tu nie można budować', towers: 'Masz już 6 strażnic' };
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
  'Chłopi zbierają zboże i drewno, a Ty najmujesz za nie ludzi.', 'Wioskę zajmuje postać, która postoi w niej 8 sekund bez wroga.', 'Król ze strażą traci połowę życia od ciosu.', 'Kaptur spada w walce i przy szpiegu.', 'Król zostawia złote ślady.',
  'Mgła skraca wzrok, a deszcz zmywa ślady.', 'Po 10 minutach dolina zamyka się wokół wyspy.',
];
export const STEPS = [
  { title: 'Ruch', body: 'Kliknij rycerza, a potem prawym przyciskiem jasny krąg.' },
  { title: 'Zboże', body: 'Kliknij chłopa, a potem prawym pole.' },
  { title: 'Drewno', body: 'Teraz wyślij go do pomarańczowego lasu.' },
  { title: 'Nowy rycerz', body: 'Najmij rycerza: ostatni portret w prawym dolnym rogu.' },
  { title: 'Wioska', body: 'Wyślij rycerza do wioski i poczekaj, aż flaga będzie Twoja.' },
  { title: 'Strażnica', body: 'Kliknij chłopa, ikonę wieży na dole i miejsce w kręgu.' },
  { title: 'Złote ślady', body: 'Zostawia je król. Wyślij rycerza w krąg i najedź na ślady kursorem.' },
  { title: 'Atak', body: 'Zaznacz obu rycerzy ramką i kliknij prawym kogoś na wyspie.' },
];
export const time = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
