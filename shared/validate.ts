import type { ClientMsg, Order } from './types.ts';

const num = (v: unknown, m = 200): v is number => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= m;
const ids = (v: unknown): v is number[] => Array.isArray(v) && v.length > 0 && v.length <= 12 && v.every((n) => Number.isInteger(n) && n > 0);
const name = (v: unknown) => (typeof v === 'string' ? v.replace(/[\p{C}<>]/gu, '').trim().slice(0, 16) : '');

function order(o: any): Order | null {
  if (!o || typeof o !== 'object') return null;
  switch (o.t) {
    case 'move': return ids(o.ids) && num(o.x) && num(o.z) ? { t: 'move', ids: o.ids, x: o.x, z: o.z } : null;
    case 'attack': return ids(o.ids) && typeof o.target === 'string' && o.target.length < 20 ? { t: 'attack', ids: o.ids, target: o.target } : null;
    case 'flag': return ids(o.ids) && [0, 1, 2].includes(o.hamlet) ? { t: 'flag', ids: o.ids, hamlet: o.hamlet } : null;
    case 'gather': return ids(o.ids) && [0, 1, 2, 3].includes(o.site) ? { t: 'gather', ids: o.ids, site: o.site } : null;
    case 'stop': return ids(o.ids) ? { t: 'stop', ids: o.ids } : null;
    case 'buy': return ['peasant', 'thief', 'witch', 'knight'].includes(o.role) ? { t: 'buy', role: o.role } : null;
    case 'trick': return ids([o.id]) && ['boots', 'stone', 'lamp', 'felt'].includes(o.trick)
      ? { t: 'trick', id: o.id, trick: o.trick, ...(num(o.x) && num(o.z) ? { x: o.x, z: o.z } : {}) } : null;
  }
  return null;
}

/** Turns untrusted text into a known message, or null. */
export function parse(text: string): ClientMsg | null {
  if (text.length > 1000) return null;
  let v: any;
  try { v = JSON.parse(text); } catch { return null; }
  switch (v?.m) {
    case 'create': return { m: 'create', name: name(v.name) };
    case 'join': return typeof v.code === 'string' && /^[a-z0-9]{4,16}$/.test(v.code)
      ? { m: 'join', code: v.code, name: name(v.name), ...(typeof v.token === 'string' && v.token.length < 64 ? { token: v.token } : {}) } : null;
    case 'ready': return { m: 'ready', on: v.on === true };
    case 'order': { const o = order(v.o); return o && { m: 'order', o }; }
    case 'surrender': return { m: 'surrender' };
    case 'leave': return { m: 'leave' };
  }
  return null;
}
