import type { Grove } from '../../../shared/map.ts';
/** What makes one part of the valley look different from the next. */
export const GROVE: Record<Grove, { ground: string; trees: number[]; bush: string }> = {
  pine: { ground: '46,78,62', trees: [0, 1, 2], bush: '#4b7a57' }, oak: { ground: '84,116,62', trees: [3, 4, 5], bush: '#5c8a55' },
  autumn: { ground: '150,104,54', trees: [6, 7], bush: '#b0793f' }, birch: { ground: '150,140,70', trees: [8, 9], bush: '#a8a052' }, blossom: { ground: '140,120,120', trees: [10, 11], bush: '#c98aa8' },
};
/** Open meadows: a splash of flowers each. Mirrored for fairness in open space, not in colour. */
export const MEADOWS: { x: number; z: number; r: number; tint: string; flowers: string[] }[] = [
  { x: -52, z: -62, r: 13, tint: '150,160,80', flowers: ['#f2d45c', '#fff3c4'] }, { x: -34, z: -18, r: 11, tint: '120,140,90', flowers: ['#e8685a', '#f6a35c'] }, { x: -92, z: -36, r: 10, tint: '140,150,90', flowers: ['#fff3e0', '#f2d45c'] },
  { x: -62, z: 60, r: 15, tint: '130,110,150', flowers: ['#a98be8', '#c9a6f2'] }, { x: 58, z: -10, r: 13, tint: '170,160,80', flowers: ['#f2d45c', '#e8685a'] }, { x: 64, z: 22, r: 12, tint: '150,140,80', flowers: ['#fff3e0', '#f6a35c'] },
  { x: 52, z: 64, r: 13, tint: '130,112,150', flowers: ['#a98be8', '#f3b6d2'] }, { x: 34, z: 20, r: 10, tint: '130,150,90', flowers: ['#f2d45c', '#fff3c4'] }, { x: 92, z: 34, r: 10, tint: '160,120,80', flowers: ['#e8685a', '#fff3e0'] }, { x: 4, z: 52, r: 11, tint: '150,160,90', flowers: ['#f3b6d2', '#fff3e0'] }, { x: 84, z: -66, r: 12, tint: '140,150,90', flowers: ['#a98be8', '#f2d45c'] },
];
