// Toasts, banners, modal dialogs, rotate hint and update banner.
import { $, el } from './dom.js';
import { ICON } from './icons.js';

// ---------- Toasts ----------
export function toast(text, kind = 'info', ms = 2000) {
  const box = $('#toasts');
  if (!box) return;
  // Collapse identical consecutive toasts (e.g. spamming "no credits").
  const last = box.lastElementChild;
  if (last && last._text === text && !last.classList.contains('out')) {
    clearTimeout(last._timer);
    last.classList.remove('bump'); void last.offsetWidth; last.classList.add('bump');
    last._timer = setTimeout(() => dismiss(last), ms);
    return;
  }
  const t = el(`<div class="toast toast-${kind}" role="status"></div>`);
  t.textContent = text;
  t._text = text;
  box.appendChild(t);
  while (box.children.length > 3) box.firstElementChild.remove();
  t._timer = setTimeout(() => dismiss(t), ms);
}
export function clearToasts() {
  const box = $('#toasts');
  if (box) Array.from(box.children).forEach((t) => { clearTimeout(t._timer); dismiss(t); });
}
function dismiss(t) {
  t.classList.add('out');
  setTimeout(() => t.remove(), 300);
}

// ---------- Big center banners (wave start / boss) ----------
export function banner(title, sub = '', kind = 'wave', ms = 1700) {
  const layer = $('#banners');
  if (!layer) return;
  layer.innerHTML = '';
  const b = el(`<div class="banner banner-${kind}"><div class="banner-stripe"></div><div class="banner-body"><div class="banner-title"></div><div class="banner-sub"></div></div><div class="banner-stripe"></div></div>`);
  b.querySelector('.banner-title').textContent = title;
  b.querySelector('.banner-sub').textContent = sub;
  if (!sub) b.querySelector('.banner-sub').remove();
  b.style.setProperty('--dur', ms + 'ms');
  layer.appendChild(b);
  setTimeout(() => b.remove(), ms + 50);
}

// ---------- Modal ----------
let modalClose = null;
/**
 * Open a modal panel. `build(panel, close)` fills the panel.
 * opts: { dismissible: bool (tap backdrop / Esc closes), onClose, cls }
 */
export function openModal(build, opts = {}) {
  closeModal(true);
  const root = $('#modal');
  root.innerHTML = '';
  const panel = el(`<div class="modal-panel panel ${opts.cls || ''}" role="dialog" aria-modal="true"></div>`);
  root.appendChild(panel);
  root.hidden = false;
  root.classList.remove('show'); void root.offsetWidth; root.classList.add('show');
  const close = () => closeModal();
  modalClose = () => { if (opts.onClose) opts.onClose(); };
  root.onclick = (e) => { if (opts.dismissible && e.target === root) close(); };
  root._dismissible = !!opts.dismissible;
  build(panel, close);
  return close;
}
export function closeModal(silent = false) {
  const root = $('#modal');
  if (!root || root.hidden) return;
  root.hidden = true;
  root.innerHTML = '';
  root.onclick = null;
  const cb = modalClose;
  modalClose = null;
  if (!silent && cb) cb();
}
export function isModalOpen() { const r = $('#modal'); return !!r && !r.hidden; }
export function isModalDismissible() { const r = $('#modal'); return !!r && !r.hidden && r._dismissible; }

export function confirmDialog({ title, text, okText = 'Подтвердить', cancelText = 'Отмена', danger = true }) {
  return new Promise((resolve) => {
    let result = false;
    openModal((p, close) => {
      p.innerHTML = `
        <h2 class="panel-title">${title}</h2>
        <p class="modal-text"></p>
        <div class="btn-row">
          <button class="btn btn-ghost" data-act="no">${cancelText}</button>
          <button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-act="yes">${okText}</button>
        </div>`;
      p.querySelector('.modal-text').textContent = text;
      p.querySelector('[data-act=no]').onclick = () => close();
      p.querySelector('[data-act=yes]').onclick = () => { result = true; close(); };
    }, { dismissible: true, cls: 'modal-small', onClose: () => resolve(result) });
  });
}

// ---------- Rotate hint ----------
let rotateDismissed = false;
export function initRotateHint() {
  const r = $('#rotate');
  r.innerHTML = `
    <div class="rotate-box">
      <div class="rotate-icon">${ICON.rotate}</div>
      <div class="rotate-title">Поверните устройство горизонтально</div>
      <div class="rotate-sub">Игра рассчитана на альбомную ориентацию</div>
      <button class="btn btn-ghost" id="rotate-skip">Играть так</button>
    </div>`;
  $('#rotate-skip').onclick = () => { rotateDismissed = true; updateRotateHint(); };
  updateRotateHint();
}
export function updateRotateHint() {
  const r = $('#rotate');
  if (!r) return;
  const w = window.innerWidth, h = window.innerHeight;
  const sw = (window.screen && window.screen.width) || w;
  const sh = (window.screen && window.screen.height) || h;
  const phone = Math.min(sw, sh) < 600;
  const portrait = h > w;
  r.hidden = rotateDismissed || !(phone && portrait);
}

// ---------- Update banner ----------
export function showUpdateBanner(apply) {
  const b = $('#update');
  if (!b) return;
  b.innerHTML = `
    <span class="update-ico">${ICON.refresh}</span>
    <span class="update-text">Доступна новая версия</span>
    <button class="btn btn-sm btn-primary" id="update-apply">Обновить</button>
    <button class="icon-btn icon-btn-sm" id="update-close" aria-label="Скрыть">${ICON.close}</button>`;
  b.hidden = false;
  $('#update-apply').onclick = () => { try { apply(); } catch { location.reload(); } };
  $('#update-close').onclick = () => { b.hidden = true; };
}
