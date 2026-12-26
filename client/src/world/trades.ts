import { FIELDS, FORESTS, HOMES, dist, inSite } from '../../../shared/map.ts';
import type { P, TowerView } from '../../../shared/types.ts';
import type { Figure, Task, Tool } from './figure.ts';
import { look } from './fort.ts';
import type { Woods } from './nature.ts';

/** What somebody does, where exactly he stands for it, and which way he turns. */
export interface Duty { task: Task | null; at: P | null; face: number | null; tree: number; key: string }
export interface Hand { fig: Figure; x: number; z: number; /** Where the rules see him. */ px: number; pz: number; id: number; duty: Duty | null }
const TOOL: Partial<Record<Task, Tool>> = { chop: 'axe', saw: 'axe', scythe: 'scythe', mine: 'pick', build: 'hammer', pickup: 'none', reach: 'none' };
const to = (a: P, b: P) => Math.atan2(b.x - a.x, b.z - a.z), NONE: Duty = { task: null, at: null, face: null, tree: -1, key: '' };

/**
 * The rules only know that somebody works at a place. This finds a tree, a rock or a row for him, so that people do things
 * to the world instead of waving tools in the air. Looks alone: nothing here goes back to the rules.
 */
export function duty(h: Hand, all: Iterable<Hand>, keeps: Iterable<{ v: TowerView }>, woods: Woods, siege: boolean, time: number): Duty {
  const f = h.fig, me = { x: h.px, z: h.pz }, side = f.side; if (f.role !== 'peasant' || (f.masked && !f.own)) return NONE;
  if (f.mode === 'work') {
    let own: TowerView | null = null, od = 9; for (const { v } of keeps) if (v.side === side && v.kind !== 'wall' && v.kind !== 'gate' && v.kind !== 'trap') { const d = dist(v, me) - (v.kind === 'farm' ? 3 : 0); if (d < od) { od = d; own = v; } }
    const wood = FORESTS.findIndex((q) => dist(q, me) < q.r + 1.5);
    if (own && (own.built < 1 || own.hp < 0.97) && siege) return { task: 'build', at: null, face: to(me, own), tree: -1, key: 'build' };
    if (wood >= 0 && !(own && dist(own, me) < 5)) {
      if (h.duty?.task === 'chop' && woods.stands(h.duty.tree)) return h.duty;
      const taken = new Set<number>(); for (const q of all) if (q !== h && q.duty?.task === 'chop') taken.add(q.duty.tree); const i = woods.near(me, taken), t = woods.at(i); if (!t || dist(t, me) > 9) return { task: 'chop', at: null, face: null, tree: -1, key: 'air' };
      const a = to(t, { x: h.x, z: h.z }); return { task: 'chop', at: { x: t.x + Math.sin(a) * 1.75, z: t.z + Math.cos(a) * 1.75 }, face: a + Math.PI, tree: i, key: `t${i}` };
    }
    if (own?.kind === 'hut') return { task: 'saw', at: { x: own.x - 0.15, z: own.z + 3.95 }, face: Math.PI, tree: -1, key: 'saw' };
    if (own?.kind === 'quarry') { let slot = 0; for (const q of all) if (q !== h && q.duty?.key === `m0${own.key}` && h.duty?.key !== `m0${own.key}`) slot = 1; return { task: 'mine', at: { x: own.x + (slot ? -0.35 : 1.75), z: own.z - 0.55 }, face: Math.PI + (slot ? 0.1 : -0.1), tree: -1, key: `m${slot}${own.key}` }; }
    // The miller is busy with sacks by the door, the baker with his oven.
    if (own?.kind === 'mill') return { task: 'pickup', at: { x: own.x - 1.6, z: own.z + 2.1 }, face: Math.PI + 0.5, tree: -1, key: 'mill' };
    if (own?.kind === 'bakery') return { task: 'reach', at: { x: own.x + 2.35, z: own.z + 1.55 }, face: Math.PI, tree: -1, key: 'oven' };
    if (own?.kind === 'farm') {
      const v = look('farm', own.x, own.z), x = Math.max(-4.3, Math.min(4.3, me.x - own.x)), row = Math.max(0, Math.min(4, Math.round((me.z - own.z + 1.06) / 1.28))), z = -1.06 + row * 1.28;
      if (v === 2) { const k = Math.max(0, Math.min(4, Math.round((x + 4.4) / 2.2))), i = Math.max(0, Math.min(1, Math.round((z - 0.6) / 2.6))); return { task: 'reach', at: { x: own.x - 4.4 + k * 2.2, z: own.z - 1 + i * 2.6 + (k % 2) * 0.3 + 1.2 }, face: Math.PI, tree: -1, key: `f${k}${i}` }; }
      // People stand between two rows. Mowers go along them; pickers turn to the row behind the furrow and bend down to it.
      const inner = Math.abs(x) > 2.6 ? (x > 0 ? -1 : 1) : h.id % 2 ? 1 : -1; return { task: v === 0 ? 'scythe' : 'pickup', at: { x: own.x + x, z: own.z + z }, face: v === 0 ? (inner * Math.PI) / 2 : row < 2 ? inner * 0.5 : Math.PI + inner * 0.5, tree: -1, key: 'row' };
    }
    const q = FIELDS.find((w) => inSite(w, me, 1)); if (q) return { task: 'scythe', at: null, face: q.rot + (h.id % 2 ? Math.PI / 2 : -Math.PI / 2), tree: -1, key: 'field' };
    return { task: siege ? 'build' : null, at: null, face: null, tree: -1, key: '' };
  }
  // Evenings at the fire: some sit, some warm their hands, some tell stories.
  if (siege && f.mode === 'idle') {
    const fire = { x: HOMES[side].x, z: HOMES[side].z + 3 }, d = dist(me, fire); if (d < 9) {
      const mood = (h.id * 7 + Math.floor((time + h.id * 3.7) / 17)) % 5; if (d > 2 && d < 4.4 && mood < 2) return { task: mood ? 'warm' : 'sit', at: null, face: to(me, fire), tree: -1, key: 'fire' }; if (mood === 2 && d < 6) return { task: 'sit', at: null, face: to(me, fire), tree: -1, key: 'fire' };
      if (mood === 3) { let mate: Hand | null = null, bd = 3.4; for (const q of all) if (q !== h && q.fig.side === side && q.fig.mode === 'idle') { const k = Math.hypot(q.x - h.x, q.z - h.z); if (k > 0.3 && k < bd) { bd = k; mate = q; } } if (mate) return { task: 'talk', at: null, face: to(h, mate), tree: -1, key: 'talk' }; }
      return { ...NONE, face: to(me, fire) };
    }
  }
  return NONE;
}
/** The tool that goes with a duty; it stays in hand on the way until there is something else to do. */
export const toolOf = (t: Task | null) => (t ? TOOL[t] : undefined);
