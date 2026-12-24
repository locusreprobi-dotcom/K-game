import type { Biome, Grove } from '../../../shared/map.ts';
/** Tree kinds of `nature.ts` by grove, and the look of every region. */
export const GROVE: Record<Grove, { ground: string; trees: number[] }> = {
  oak: { ground: '84,116,62', trees: [3, 4, 5] }, autumn: { ground: '150,104,54', trees: [6, 7, 6, 9] }, birch: { ground: '150,140,70', trees: [8, 9] }, blossom: { ground: '140,120,120', trees: [10, 11] },
  snow: { ground: '190,204,220', trees: [12, 13, 0] }, palm: { ground: '176,140,84', trees: [14] }, dead: { ground: '62,74,58', trees: [16, 17] },
};
export interface Land { ground: string; spots: [string, string]; tuft: string; tufts: number; trees: number[]; clumps: number; bush: string | null; rock: string; cliff: string; flowers: string[]; hill: number }
export const LAND: Record<Biome, Land> = {
  meadow: { ground: '#7c9553', spots: ['168,180,104', '88,120,78'], tuft: '#a3b86c', tufts: 1, trees: [3, 4, 5, 8], clumps: 1, bush: '#7fae55', rock: '#cfc8bc', cliff: '#ffffff', flowers: ['#f2d45c', '#fff3e0'], hill: 1 },
  autumn: { ground: '#a8904e', spots: ['206,160,82', '136,112,66'], tuft: '#d0a64c', tufts: 0.9, trees: [6, 7, 9], clumps: 1, bush: '#c8803a', rock: '#c9b8a4', cliff: '#ffe9d0', flowers: ['#e8685a', '#f6a35c'], hill: 1.1 },
  blossom: { ground: '#86a35c', spots: ['190,190,120', '110,142,92'], tuft: '#a4c46c', tufts: 1, trees: [10, 11, 10, 3], clumps: 0.9, bush: '#d38bab', rock: '#d6ccc8', cliff: '#ffffff', flowers: ['#f3b6d2', '#fff3e0'], hill: 0.7 },
  snow: { ground: '#dfe7ef', spots: ['246,250,255', '178,196,218'], tuft: '#b9c8c8', tufts: 0.22, trees: [12, 13], clumps: 1, bush: null, rock: '#e6edf5', cliff: '#dcebff', flowers: [], hill: 1.45 },
  desert: { ground: '#dcb77a', spots: ['238,206,146', '194,146,92'], tuft: '#c9b060', tufts: 0.2, trees: [15, 15, 15, 14], clumps: 0.6, bush: null, rock: '#e8b890', cliff: '#ffcf9c', flowers: [], hill: 1.25 },
  swamp: { ground: '#5f7050', spots: ['92,112,70', '48,62,54'], tuft: '#7f9450', tufts: 0.9, trees: [16, 17, 17], clumps: 1, bush: '#5c7d4c', rock: '#a9b0a0', cliff: '#c4ccc0', flowers: ['#a98be8', '#8fe0c8'], hill: 0.35 },
};
