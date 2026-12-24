import type { EndReason, Role, Trick } from '../../shared/types.ts';

/** Every sentence the players read. */
export const ROLE: Record<Role, string> = { king: 'Król', knight: 'Rycerz', thief: 'Złodziej', witch: 'Wiedźma', peasant: 'Chłop' };
export const ROLE_ACC: Record<Role, string> = { king: 'króla', knight: 'rycerza', thief: 'złodzieja', witch: 'wiedźmę', peasant: 'chłopa' };
/** The one thing each role is for. */
export const SKILL: Record<Role, string> = {
  king: 'Tylko on przejmuje wioski. Gdy rywal go pojmie, przegrywasz.',
  knight: 'Najszybciej pojmuje króla. Zostawia głębokie ślady.',
  thief: 'Zabiera złoto pokonanym. W lesie płoszy ptaki.',
  witch: 'Widzi ślady z daleka i wyczuwa zasadzki. Gasi latarnie.',
  peasant: 'Zbiera dwa razy więcej złota. Ginie w walce, ale zrywa kaptur.',
};
export const WINS: Record<Role, Role[]> = { king: [], knight: ['thief', 'peasant'], thief: ['witch', 'peasant'], witch: ['knight', 'peasant'], peasant: [] };
export const LOSES: Record<Role, Role[]> = { king: ['knight', 'thief', 'witch'], knight: ['witch'], thief: ['knight'], witch: ['thief'], peasant: ['knight', 'thief', 'witch'] };
export const SITE = { field: ['Pole pszenicy', 'Bezpieczne, blisko domu'], mine: ['Złota żyła', 'Bogata, ale każdy ma do niej blisko'] } as const;
export const TRICK: Record<Trick, { name: string; about: string }> = {
  boots: { name: 'Ciężkie buty', about: 'Przez minutę zostawia głębokie ślady. Rywal pomyśli: rycerz.' },
  stone: { name: 'Kamień', about: 'Kliknij pobliski las, a zerwą się ptaki. Rywal pomyśli: złodziej.' },
  lamp: { name: 'Zgaś latarnię', about: 'Gasi latarnię obok. Rywal pomyśli: wiedźma.' },
  felt: { name: 'Filcowe owijki', about: 'Przez minutę nie zostawia żadnych zdradliwych tropów.' },
};
export const HAMLET = ['Niebieska wioska', 'Wyspa', 'Czerwona wioska'];
export const DENIED = { gold: 'Za mało złota.', limit: 'Masz już dwanaście postaci.', range: 'Za daleko, podejdź bliżej.', busy: 'Ta postać właśnie walczy.', castle: 'Na placu przed własnym zamkiem nikogo nie można zaatakować, dopóki nie nadejdzie mgła.' };
export const REASON: Record<EndReason, [string, string]> = {
  king: ['Król rywala wpadł w Twoje ręce.', 'Rywal pojmał Twojego króla.'],
  zone: ['Król rywala zgubił się we mgle.', 'Twój król zgubił się we mgle.'],
  hamlets: ['Czas minął, a Ty masz więcej wiosek.', 'Czas minął, a rywal ma więcej wiosek.'],
  gold: ['Czas minął, a Twój skarbiec zebrał więcej.', 'Czas minął, a skarbiec rywala zebrał więcej.'],
  left: ['Rywal opuścił grę.', 'Opuszczono grę.'],
  surrender: ['Rywal się poddał.', 'Poddałeś partię.'],
  draw: ['Nikt nie okazał się sprytniejszy.', 'Nikt nie okazał się sprytniejszy.'],
};
export const STEPS = [
  { title: 'Ruch', body: 'Kliknij rycerza lewym przyciskiem, a potem prawym jasny krąg przy wiosce. Gdy nikt nie jest zaznaczony, prawym przyciskiem przeciągasz mapę. Kółko przybliża.' },
  { title: 'Złoto', body: 'Zaznacz chłopa i kliknij prawym pole pszenicy obok wiatraka. Będzie sam nosił worki pod zamek. Za złoto najmujesz ludzi.' },
  { title: 'Wioska', body: 'Zaznacz króla i kliknij prawym flagę w wiosce. Tylko król naprawdę ją przejmie, a wioska stale daje złoto. Inni mogą tylko udawać.' },
  { title: 'Tropy', body: 'Ktoś przechodził obok wioski. Najedź kursorem na głębokie ślady. Takie zostawia rycerz, albo ktoś, kto go udaje.' },
  { title: 'Podstęp', body: 'Teraz Ty oszukaj rywala. Zaznacz chłopa i kup mu ciężkie buty (klawisz 1). Przez minutę będzie zostawiał ślady rycerza.' },
  { title: 'Polowanie', body: 'Na wyspie czekają dwie postacie, a jedna z nich to król. Zaznacz rycerza i kliknij prawym jedną z nich. Jeśli to król, wygrywasz.' },
];
export const time = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
