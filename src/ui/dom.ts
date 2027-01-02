/** Small helpers for building the interface. */
/** Put in front of an option that is not ready yet: it is shown grey and cannot be picked. */
export const SOON = '\u0001';
export function h<K extends keyof HTMLElementTagNameMap>(t: K, c = '', txt?: string): HTMLElementTagNameMap[K] { const e = document.createElement(t); if (c) e.className = c; if (txt !== undefined) e.textContent = txt; return e; }
export const esc = (s: string) => s.replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
export const btn = (t: string, f: () => void, c = 'btn') => { const b = h('button', c, t); b.onclick = f; return b; };
/** Shows rows a page at a time, with as many on each page as fit the box. Nothing in the game scrolls. The box must be on screen already. */
export function paged(box: HTMLElement, rows: HTMLElement[], at = 0, turned?: (p: number) => void, cls = '') {
  const L = h('div', 'pgs ' + cls), bar = h('div', 'pgr'), a = h('button', '', '‹'), b = h('button', '', '›'), dots = h('span'); a.ariaLabel = 'Previous page'; b.ariaLabel = 'Next page'; bar.append(a, dots, b); box.replaceChildren(L); L.append(...rows); if (!rows.length || L.scrollHeight <= L.clientHeight + 1) return;
  box.append(bar); const H = L.clientHeight, P = [0]; let top = rows[0].offsetTop; rows.forEach((r, i) => { if (i > P[P.length - 1] && r.offsetTop + r.offsetHeight - top > H + 1) { P.push(i); top = r.offsetTop; } });
  let p = Math.min(at, P.length - 1), wait = 0; const show = () => { L.replaceChildren(...rows.slice(P[p], P[p + 1])); a.disabled = !p; b.disabled = p === P.length - 1; if (P.length < 9) dots.replaceChildren(...P.map((_, i) => h('i', i === p ? 'on' : ''))); else dots.textContent = `${p + 1} of ${P.length}`; dots.ariaLabel = `Page ${p + 1} of ${P.length}`; turned?.(p); }, go = (d: number) => { const n = Math.max(0, Math.min(P.length - 1, p + d)); if (n !== p) { p = n; show(); } };
  a.onclick = () => go(-1); b.onclick = () => go(1); box.onwheel = e => { const t = performance.now(); if (t < wait || Math.abs(e.deltaY) < 4) return; wait = t + 220; go(Math.sign(e.deltaY)); }; show();
}
/** Gives a scrolling element its own bar: a rail with a handle that can be dragged, clicked beside or used with the wheel. It shows only when there is more to see. */
export function rail(view: HTMLElement, host: HTMLElement, moved?: (y: number) => void) {
  const r = h('div', 'rail'), k = h('i'); r.append(k); r.hidden = true; r.ariaHidden = 'true'; host.append(r); const span = () => view.scrollHeight - view.clientHeight, size = () => Math.max(46, r.clientHeight * view.clientHeight / view.scrollHeight), room = () => r.clientHeight - size();
  let t = 0; const draw = () => { const S = span(); r.hidden = S < 3; if (r.hidden) return; r.style.top = view.offsetTop + 6 + 'px'; r.style.height = view.clientHeight - 12 + 'px'; k.style.height = size() + 'px'; k.style.transform = `translateY(${view.scrollTop / S * room()}px)`; host.classList.toggle('lower', view.scrollTop < S - 4); };
  view.addEventListener('scroll', () => { draw(); moved?.(view.scrollTop); r.classList.add('go'); clearTimeout(t); t = window.setTimeout(() => r.classList.remove('go'), 700); }, { passive: true });
  r.onpointerdown = e => { e.preventDefault(); e.stopPropagation(); r.setPointerCapture(e.pointerId); const b = k.getBoundingClientRect(), z = r.getBoundingClientRect(), f = z.height / r.clientHeight || 1, off = e.clientY >= b.top && e.clientY <= b.bottom ? e.clientY - b.top : b.height / 2, to = (y: number) => { view.scrollTop = (y - z.top - off) / f / room() * span(); }; to(e.clientY); r.classList.add('drag'); r.onpointermove = q => to(q.clientY); r.onpointerup = r.onpointercancel = () => { r.classList.remove('drag'); r.onpointermove = r.onpointerup = r.onpointercancel = null; }; };
  r.onwheel = e => { view.scrollTop += e.deltaY; }; const o = new ResizeObserver(draw); o.observe(view); for (const c of view.children) o.observe(c); draw(); return draw;
}
/** A row of choices where one is on. */
export function seg(v: string, O: [string, string][], f: (v: string) => void) { const s = h('div', 'seg'); for (const [k, n] of O) { const b = h('button', k === v ? 'on' : '', n); b.type = 'button'; b.setAttribute('aria-pressed', String(k === v)); b.onclick = e => { e.preventDefault(); for (const q of s.children) { q.className = q === b ? 'on' : ''; q.setAttribute('aria-pressed', String(q === b)); } f(k); }; s.append(b); } return s; }
export const miles = (m: number) => m < 300 ? `${Math.round(m * 3.281 / 10) * 10} ft` : `${(m / 1609).toFixed(1)} mi`;
