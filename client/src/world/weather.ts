import type { Weather } from '../../../shared/types.ts';
import { U } from './geo.ts';

/** Weather is light, haze and sound. Nothing falls from the sky: it only got in the way of the game. */
export class Sky {
  /** Called when it thunders. */
  onThunder: (() => void) | null = null; private next = 6;
  update(dt: number, w: Weather) {
    const to = (v: { value: number }, goal: number) => { v.value += (goal - v.value) * Math.min(1, dt * 0.6); }; to(U.uWet, w === 'rain' || w === 'storm' ? 1 : 0); to(U.uGloom, w === 'sun' ? 0 : w === 'fog' ? 0.45 : w === 'rain' ? 0.5 : 0.7);
    if (w === 'storm' && (this.next -= dt) <= 0) { this.next = 14 + Math.random() * 14; this.onThunder?.(); }
  }
}
