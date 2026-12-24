import type { EndReason, Role } from '../../shared/types.ts';

/** Every sentence the players read. */
export const ROLE: Record<Role, string> = { king: 'Król', knight: 'Rycerz', thief: 'Szpieg', witch: 'Wiedźma', peasant: 'Chłop', tower: 'Strażnica' };
export const ROLE_ACC: Record<Role, string> = { king: 'króla', knight: 'rycerza', thief: 'szpiega', witch: 'wiedźmę', peasant: 'chłopa', tower: 'strażnicę' };
export const MANY: Record<Role, string> = { king: 'Król', knight: 'Rycerze', thief: 'Szpiedzy', witch: 'Wiedźmy', peasant: 'Chłopi', tower: 'Strażnice' };
export const SKY = { sun: ['Pogodnie', ''], rain: ['Deszcz', 'Deszcz zmywa ślady.'], fog: ['Mgła', 'Mgła: wszyscy widzą na krótszy dystans.'], storm: ['Burza', 'Burza zmywa ślady.'] } as const;
/** The one thing each role is for. */
export const SKILL: Record<Role, string> = {
  king: 'Chroń go. Gdy straci całe życie, przegrywasz.',
  knight: 'Najmocniejszy. Co czwarty cios zmiata wszystkich dookoła.',
  thief: 'Zagląda pod kaptury. Zajętego walką dźga za podwójne obrażenia.',
  witch: 'Zrzuca z daleka ogień na całą grupę, ale sama jest krucha.',
  peasant: 'Kosi zboże i ścina drzewa. Nosi dwa razy więcej niż inni i najszybciej buduje.',
  tower: 'Łucznicy strzelają stąd do wrogów w zasięgu.',
};
export const FIELD = ['Pole pszenicy', 'Żyzne pole'] as const;
export const HAMLET = ['Lipowa Wioska', 'Wyspa', 'Gliniana Wioska', 'Śnieżna Wioska', 'Bagienna Wioska'];
export const DENIED = { food: 'Za mało zboża. Wyślij chłopów na pole.', wood: 'Za mało drewna. Wyślij chłopów do lasu.', limit: 'Masz już osiemnaście postaci.', place: 'Tu nie da się postawić strażnicy. Wybierz wolne miejsce, które widzisz.', towers: 'Masz już sześć strażnic.' };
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
  'Strażnice stawia się za drewno. Łucznicy strzelają z nich sami, można je ulepszać, a rywal może je zburzyć.',
  'Pogoda się zmienia. Mgła skraca wzrok, a deszcz zmywa ślady.',
  'Po 10 minutach fioletowa mgła spycha wszystkich ku wyspie.',
];
export const STEPS = [
  { title: 'Ruch', body: 'Kliknij rycerza lewym przyciskiem, a potem prawym jasny krąg na drodze. Gdy nikt nie jest zaznaczony, prawym przyciskiem przeciągasz mapę. Kółko przybliża.' },
  { title: 'Zboże', body: 'Zaznacz chłopa i kliknij prawym pole pszenicy obok wiatraka. Sam będzie nosił worki pod zamek.' },
  { title: 'Drewno', body: 'Teraz zaznacz chłopa i kliknij prawym pomarańczowy las. Zacznie ścinać drzewa. Wystarczy jedno.' },
  { title: 'Nowy rycerz', body: 'Masz dość zboża i drewna. Kliknij rycerza w prawym dolnym rogu.' },
  { title: 'Wioska', body: 'Wyślij rycerza do wioski za bramą. Gdy postoi w niej kilka sekund, wioska będzie Twoja i zacznie dawać zboże oraz drewno.' },
  { title: 'Strażnica', body: 'Wioski warto bronić. Zaznacz chłopa, wybierz „Strażnica” i kliknij wolne miejsce obok wioski, z dala od drogi. Łucznicy będą strzelać do wrogów.' },
  { title: 'Złote ślady', body: 'Król rywala przechodził obok wioski. Podejdź do mostu i najedź kursorem na złote ślady. Zostawia je tylko król albo ktoś, kto go udaje.' },
  { title: 'Atak', body: 'Ślady prowadzą na wyspę. Zaznacz obu rycerzy i kliknij prawym jedną z postaci w kapturach. W walce kaptur spadnie i zobaczysz, kto to.' },
];
export const time = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
