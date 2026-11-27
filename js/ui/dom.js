// Tiny DOM helpers shared by UI modules.

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

/** Create a single element from an HTML string. */
export function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}

/** Set textContent only when changed (cheap per-frame HUD updates). */
export function setText(node, value) {
  const v = String(value);
  if (node._txt !== v) { node._txt = v; node.textContent = v; }
}

export function toggleClass(node, cls, on) {
  const has = node.classList.contains(cls);
  if (on && !has) node.classList.add(cls);
  else if (!on && has) node.classList.remove(cls);
}

export function fmtTime(sec) {
  sec = Math.max(0, Math.floor(sec || 0));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  const mm = String(m).padStart(h ? 2 : 1, '0');
  const ss = String(s).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

export function fmtNum(n) {
  return Math.round(n || 0).toLocaleString('ru-RU');
}

export function starsHTML(n, max = 3, cls = '') {
  let s = '';
  for (let i = 0; i < max; i++) s += `<span class="st ${i < n ? 'on' : 'off'} ${cls}">★</span>`;
  return `<span class="stars">${s}</span>`;
}

/**
 * "Press twice to confirm" behaviour for destructive buttons.
 * First tap arms the button (adds .armed + swaps label), second tap within `ms` runs `fn`.
 */
export function armConfirm(btn, armedLabelHTML, fn, ms = 2500) {
  let timer = 0;
  let original = null;
  const disarm = () => {
    clearTimeout(timer);
    timer = 0;
    if (original !== null) { btn.innerHTML = original; original = null; }
    btn.classList.remove('armed');
  };
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    if (btn.classList.contains('armed')) { disarm(); fn(); return; }
    original = btn.innerHTML;
    btn.innerHTML = armedLabelHTML;
    btn.classList.add('armed');
    timer = setTimeout(disarm, ms);
  });
  return disarm;
}
