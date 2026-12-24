import type { EndReason, Role, Trick } from '../../shared/types.ts';

/** Every sentence the players read. */
export const ROLE: Record<Role, string> = { king: 'Król', knight: 'Rycerz', thief: 'Złodziej', witch: 'Wiedźma', peasant: 'Chłop' };
export const ROLE_ACC: Record<Role, string> = { king: 'króla', knight: 'rycerza', thief: 'złodzieja', witch: 'wiedźmę', peasant: 'chłopa' };
export const RISK: Record<Role, string> = {
  king: 'Nie walczy. Trzymaj go z dala od obcych.',
  knight: 'Pokona złodzieja i chłopa, przegra z wiedźmą.',
  thief: 'Pokona wiedźmę i chłopa, przegra z rycerzem.',
  witch: 'Pokona rycerza i chłopa, przegra ze złodziejem.',
  peasant: 'Zginie, ale zdemaskuje cel. Króla nie pojmie.',
};
export const ABOUT: Record<Role, string> = {
  king: 'Jako jedyny przejmuje wioski. Zostawia zwykłe ślady.',
  knight: 'Bije złodzieja i chłopa. Zostawia głębokie ślady.',
  thief: 'Bije wiedźmę i chłopa. Płoszy ptaki w lesie.',
  witch: 'Bije rycerza i chłopa. Gasi mijane latarnie.',
  peasant: 'Tani. Udaje, kogo zechcesz, i demaskuje własnym kosztem.',
};
export const TRICK: Record<Trick, { name: string; about: string }> = {
  boots: { name: 'Ciężkie buty', about: 'Przez minutę zostawia głębokie ślady, jak rycerz.' },
  stone: { name: 'Kamień', about: 'Kliknij las w pobliżu, a spłoszysz ptaki, jak złodziej.' },
  lamp: { name: 'Zgaś latarnię', about: 'Gasi latarnię obok, jak wiedźma.' },
  felt: { name: 'Filcowe owijki', about: 'Przez minutę nie zdradza swojej roli żadnym tropem.' },
};
export const HAMLET = ['Wioska pod niebieskim zamkiem', 'Wioska na wyspie', 'Wioska pod czerwonym zamkiem'];
export const DENIED = { gold: 'Za mało złota.', limit: 'Masz już dziesięć postaci.', range: 'Za daleko, podejdź bliżej.', busy: 'Ta postać właśnie walczy.', castle: 'We własnym zamku nikogo nie można zaatakować, dopóki nie nadejdzie mgła.' };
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
  { title: 'Ruch', body: 'Zaznacz rycerza lewym przyciskiem myszy, a potem kliknij prawym w jasny krąg. Kółkiem przybliżasz, a mapę przesuwasz klawiszami WSAD albo prawym przyciskiem, gdy nikt nie jest zaznaczony.' },
  { title: 'Tropy', body: 'Ktoś tędy przechodził. Najedź kursorem na głębokie ślady przy wiosce. Takie zostawia tylko rycerz, albo ktoś, kto go udaje.' },
  { title: 'Podstęp', body: 'Zaznacz chłopa i kup mu ciężkie buty (klawisz 1), a potem gdzieś go wyślij. Od teraz zostawia ślady rycerza.' },
  { title: 'Wioska', body: 'Zaznacz króla i kliknij prawym flagę w wiosce. Tylko król naprawdę ją przejmie, ale każdy może udawać. Trwa to osiem sekund.' },
  { title: 'Polowanie', body: 'Na wyspie stoją dwie postacie i jedna z nich to król. Zaatakuj prawym przyciskiem. Chłop zginie, ale zdemaskuje cel, a rycerz potrafi króla pojmać.' },
];
export const time = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
