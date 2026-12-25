import { EN } from './en.ts';

export type Lang = 'pl' | 'en';
/** Polish unless the player chose English. Read once: a change of language reloads the page. */
export const LANG: Lang = (() => { try { return JSON.parse(localStorage.getItem('kaptury') ?? '{}').lang === 'en' ? 'en' : 'pl'; } catch { return 'pl'; } })();

/** A Polish sentence in the player's language. Names in braces are filled in afterwards. */
export function tr(pl: string, fill?: Record<string, string | number>): string {
  const s = LANG === 'en' ? EN[pl] ?? pl : pl; return fill ? s.replace(/\{(\w+)\}/g, (m, k: string) => String(fill[k] ?? m)) : s;
}
/** The same for every sentence of a table. */
export function table<const T>(v: T): T {
  if (typeof v === 'string') return tr(v) as T; if (Array.isArray(v)) return v.map((q) => table(q)) as T;
  return v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, q]) => [k, table(q)])) as T : v;
}
