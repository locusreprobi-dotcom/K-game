import type { Look } from '../../shared/types.ts';
import { tr } from './lang.ts';

/** Clothes and colours a player can choose. Looks only: every skin plays the same. */
export interface Skin { name: string; cloak: string; main: string; dark: string; trim: string; roof: string; ui: string; band: 'hem' | 'stripes' | 'diamonds' | 'patches'; hair?: string; extra?: number; queen?: boolean }
export const SKINS: Skin[] = [
  { name: tr('Szafir'), cloak: '#3a5a9c', main: '#2f6fe0', dark: '#23345e', trim: '#e2b64e', roof: '#34609f', ui: '#5b95ff', band: 'hem' },
  { name: tr('Szkarłat'), cloak: '#a33f48', main: '#d8323c', dark: '#5a1f2a', trim: '#f0d9b0', roof: '#b0463f', ui: '#ff5f67', band: 'stripes' },
  { name: tr('Szmaragd'), cloak: '#2f7a56', main: '#23a566', dark: '#1c4635', trim: '#f2e3a4', roof: '#2f8060', ui: '#3fce8a', band: 'diamonds' },
  { name: tr('Bursztyn'), cloak: '#c07a2c', main: '#f09a2e', dark: '#6b3f1c', trim: '#6b2f22', roof: '#c9822f', ui: '#ffb14a', band: 'patches' },
  { name: tr('Ametyst'), cloak: '#6b4a9c', main: '#9457dd', dark: '#38275c', trim: '#a8f0e4', roof: '#7a55b0', ui: '#b98aff', band: 'diamonds' },
  { name: tr('Szron'), cloak: '#c9d6e2', main: '#eef4fa', dark: '#6c8299', trim: '#4fb3d9', roof: '#b9cbdc', ui: '#dcebf7', band: 'hem' },
  { name: tr('Onyks'), cloak: '#34333f', main: '#4a4858', dark: '#1d1c26', trim: '#f0b93a', roof: '#3e3c4a', ui: '#f0b93a', band: 'stripes' },
  { name: tr('Malina'), cloak: '#b84a82', main: '#ec5fa4', dark: '#662548', trim: '#ffe6ef', roof: '#c25a8e', ui: '#ff86bf', band: 'patches' },
];

/** What a player may choose on top of the colour. The first of each leaves things as they are. */
export const TRIMS = ['', '#f0b93a', '#f7f3ea', '#35c9c0', '#ff8fc0'];
export const HAIRS = ['', '#e8c25c', '#c2562a', '#2a2228', '#7a4a2c', '#e87fb0', '#5aa7e0'];
export const EXTRAS = [tr('Bez dodatku'), tr('Kwiatek'), tr('Wianek'), tr('Kokarda'), tr('Szalik'), tr('Kocie uszy')];
/** The skin of a player, dressed the way he likes it. The name tells looks apart, because models are kept by name. */
export function dress(l: Look): Skin {
  const s = SKINS[l.skin], trim = TRIMS[l.trim] || s.trim; return { ...s, trim, hair: HAIRS[l.hair] || undefined, extra: l.extra, queen: l.queen, name: `${s.name}${l.trim}${l.hair}${l.extra}${l.queen ? 'q' : ''}` };
}
/** Nobody's castle. */
export const PLAIN: Skin = { name: 'Nikt', cloak: '#6f6a5c', main: '#8d8a86', dark: '#4a4744', trim: '#cfc8bc', roof: '#8a8580', ui: '#cfc8bc', band: 'hem' };
