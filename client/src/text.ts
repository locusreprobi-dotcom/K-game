import type { Boon, EndReason, Role } from '../../shared/types.ts';

/** Every sentence the players read. */
export const ROLE: Record<Role, string> = { king: 'Król', knight: 'Rycerz', thief: 'Szpieg', witch: 'Wiedźma', peasant: 'Chłop', tower: 'Strażnica', wall: 'Mur', trap: 'Wilczy dół', wolf: 'Dziki zwierz', troll: 'Troll' };
export const ROLE_ACC: Record<Role, string> = { king: 'króla', knight: 'rycerza', thief: 'szpiega', witch: 'wiedźmę', peasant: 'chłopa', tower: 'strażnicę', wall: 'mur', trap: 'wilczy dół', wolf: 'wilka', troll: 'trolla' };
export const MANY: Record<Role, string> = { king: 'Król', knight: 'Rycerze', thief: 'Szpiedzy', witch: 'Wiedźmy', peasant: 'Chłopi', tower: 'Strażnice', wall: 'Mury', trap: 'Wilcze doły', wolf: 'Wilki', troll: 'Trolle' };
export const SKY = { sun: 'Pogodnie', rain: 'Deszcz zmywa ślady', fog: 'Mgła: widać bliżej', storm: 'Burza zmywa ślady' } as const;
/** The one thing each role is for. */
export const SKILL: Record<Role, string> = {
  king: 'Gdy zginie, przegrywasz.', knight: 'Zmiata wszystkich dookoła.', thief: 'Zagląda pod kaptury i dźga zajętych walką.', witch: 'Zrzuca ogień na całą grupę.', peasant: 'Zbiera i buduje.', tower: 'Strzela do wrogów w zasięgu.', wall: 'Przepuszcza tylko swoich.', trap: 'Rywal go nie widzi.', wolf: 'Pilnuje leża. ', troll: 'Bije mocno, ale strzeże skarbu. ',
};
export const HAMLET = ['Lipowa Wioska', 'Wyspa', 'Gliniana Wioska', 'Śnieżna Wioska', 'Bagienna Wioska', 'Lodowy Przysiółek', 'Olchowy Przysiółek'];
export const DENIED = { food: 'Za mało zboża', wood: 'Za mało drewna', limit: 'Brak miejsca. Rozbuduj zamek', place: 'Tu nie można budować', many: 'Więcej już nie można' };
export const BOON: Record<Boon, [string, string]> = { might: ['Dar siły', 'Twoi ludzie biją mocniej'], swift: ['Dar szybkości', 'Twoi ludzie biegną szybciej'], sight: ['Dar wzroku', 'Widzisz wszystkich w dolinie'] };
export const BOON_COLOR: Record<Boon, string> = { might: '#ff8a5c', swift: '#7fe0ff', sight: '#ffe27a' };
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
  'Mgła skraca wzrok, a deszcz zmywa ślady.', 'Skrzynie, leża zwierząt i kamienne kręgi kryją nagrody.', 'Mur przepuszcza swoich, a wilczego dołu rywal nie widzi.', 'Po 10 minutach dolina zamyka się wokół wyspy.',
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

export const LEVEL = { light: 'Łatwiej', even: 'Równo', heavy: 'Trudniej' } as const;
export const LEVEL_INFO = { light: 'szybciej zbierasz, mocniej bijesz, więcej wytrzymujesz i masz większy zapas na start.', even: 'zwykłe zasady, bez ułatwień i utrudnień.', heavy: 'wolniej zbierasz, słabiej bijesz i mniej wytrzymujesz.' } as const;
