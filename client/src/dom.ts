type Child = Node | string | null | undefined | false;
/** Tiny element helper. Text is always inserted as text. */
export function el<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, unknown> = {}, ...kids: Child[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'html') e.innerHTML = v as string; else if (k.startsWith('on')) e.addEventListener(k.slice(2), v as EventListener);
    else if (k === 'class') e.className = v as string; else if (v === false || v == null) continue; else e.setAttribute(k, String(v));
  }
  for (const c of kids) if (c) e.append(c);
  return e;
}
export const btn = (label: string, on: () => void, cls = '', props: Record<string, unknown> = {}) => el('button', { type: 'button', class: `btn ${cls}`, onclick: on, ...props }, label);
