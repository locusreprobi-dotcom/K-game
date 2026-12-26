import { dist } from '../../shared/map.ts';
import type { P, Role, Snapshot } from '../../shared/types.ts';

const soldier = (r?: Role) => r === undefined || (r !== 'peasant' && r !== 'wolf' && r !== 'troll' && r !== 'dog');
/**
 * Decides how tense the music is: 0 calm, 1 trouble ahead, 2 battle.
 * A battle is three against three for a few seconds, or people striking the own king. Beasts, a stray arrow or a rival
 * passing by change nothing.
 */
export class Tension {
  private heat = 0; private last = 0; private on = false; private wary = 0;
  read(s: Snapshot, home: P, kingHurt: number): 0 | 1 | 2 {
    const dt = Math.min(1, Math.max(0, s.time - this.last)); this.last = s.time; const foes = s.foes.filter((f) => soldier(f.role)), ours = s.units.filter((u) => u.mode === 'fight' && soldier(u.role)), king = s.units.find((u) => u.role === 'king');
    const at = ours.length >= 3 ? ours[0] : null, big = !!at && ours.filter((u) => dist(u, at) < 30).length >= 3 && foes.filter((f) => f.mode === 'fight' && dist(f, at) < 34).length >= 3;
    const royal = !!king && s.time - kingHurt < 5 && foes.some((f) => f.mode === 'fight' && dist(f, king) < 18);
    this.heat = Math.max(0, Math.min(9, this.heat + (big || royal ? dt * (royal ? 2 : 1) : -dt))); if (this.heat >= 3) this.on = true; else if (this.heat === 0) this.on = false;
    // Drums only when a whole troop comes close to the own home or king.
    if (foes.filter((f) => dist(f, home) < 75 || (king && dist(f, king) < 40)).length >= 4) this.wary = s.time + 8; return this.on ? 2 : s.time < this.wary ? 1 : 0;
  }
}
