// Build sheet + tower info sheet. Docked to the bottom or top of the screen, opposite to the selected slot,
// so the slot and its range circle stay visible. Thumb-friendly on phones.
import { TOWERS, TOWER_ORDER } from '../data/towers.js';
import { $, $$, el, setText, toggleClass, armConfirm, starsHTML } from './dom.js';
import { ICON, towerIcon } from './icons.js';

const fmt = (v) => (Math.round(v * 100) / 100).toString().replace('.', ',');

/** Stat chips for a tower level (or engine towerStats result). */
export function statChips(def, s) {
  const chips = [];
  chips.push(['Урон', fmt(s.dmg)]);
  chips.push(['Скор.', fmt(s.rate) + '/с']);
  chips.push(['Дальн.', Math.round(s.range)]);
  if (s.splash) chips.push(['Взрыв', 'R' + Math.round(s.splash)]);
  if (s.slow) chips.push(['Замедл.', Math.round((1 - s.slow.factor) * 100) + '% · ' + fmt(s.slow.duration) + 'с']);
  if (s.stun) chips.push(['Оглуш.', Math.round(s.stun.chance * 100) + '%']);
  if (s.multi) chips.push(['Целей', s.multi]);
  if (s.crit) chips.push(['Крит', Math.round(s.crit.chance * 100) + '% ×' + s.crit.mult]);
  if (s.pierce) chips.push(['Бронепроб.', Math.round(s.pierce * 100) + '%']);
  chips.push(['Цели', def.targetsAir ? (def.targetsGround ? 'Земля+Воздух' : 'Воздух') : 'Земля']);
  return chips.map(([k, v]) => `<span class="sc"><i>${k}</i><b>${v}</b></span>`).join('');
}

export class Sheet {
  /**
   * opts: { getGame, renderer, view, stage (element), onBuild(slot,type), onUpgrade(slot), onSell(slot), onClose() }
   */
  constructor(root, opts) {
    this.root = root;
    this.o = opts;
    this.mode = null; // 'build' | 'info' | null
    this.slot = -1;
    this.atBottom = false;
    this.sig = '';
  }

  get isOpen() { return this.mode !== null; }

  close() {
    if (!this.mode) return;
    this.mode = null;
    this.slot = -1;
    this.sig = '';
    this.root.classList.remove('show');
    this.root.hidden = true;
    this.root.innerHTML = '';
    this.o.view.selectedSlot = -1;
    this.o.view.previewType = null;
    if (this.o.onClose) this.o.onClose();
  }

  _dock(slot) {
    const game = this.o.getGame();
    const [x, y] = game.map.slots[slot];
    let bottom = true;
    try {
      const p = this.o.renderer.worldToScreen(x, y);
      const r = this.o.stage.getBoundingClientRect();
      bottom = (p.y - r.top) < r.height * 0.55;
    } catch { /* default bottom */ }
    this.atBottom = bottom;
    toggleClass(this.root, 'dock-bottom', bottom);
    toggleClass(this.root, 'dock-top', !bottom);
  }

  _show() {
    this.root.hidden = false;
    this.root.classList.remove('show'); void this.root.offsetWidth; this.root.classList.add('show');
    this._measure();
  }

  /** Expose the bottom edge of a top-docked sheet so toasts can sit below it. */
  _measure() {
    if (this.root.hidden || this.atBottom) return;
    const b = Math.round(this.root.getBoundingClientRect().bottom);
    document.documentElement.style.setProperty('--sheet-bottom', b + 'px');
  }

  // ---------------- Build ----------------
  openBuild(slot) {
    this.mode = 'build';
    this.slot = slot;
    this.sig = '';
    this.o.view.selectedSlot = slot;
    this.o.view.previewType = null;
    this._dock(slot);
    const btns = TOWER_ORDER.map((id, i) => {
      const d = TOWERS[id];
      return `<button class="tower-btn" data-type="${id}" style="--tc:${d.color}">
        <span class="tb-key">${i + 1}</span>
        <span class="tb-ico">${towerIcon(d)}</span>
        <span class="tb-name">${d.name}</span>
        <span class="tb-cost">₵${d.cost}</span>
        <span class="tb-confirm">${ICON.up}<span>СТРОИТЬ</span></span>
      </button>`;
    }).join('');
    this.root.innerHTML = `
      <div class="sheet-inner sheet-build">
        <div class="sheet-info">
          <div class="si-title">Позиция для постройки</div>
          <div class="si-role">Выберите орудие. Повторное касание — постройка.</div>
          <div class="si-stats"></div>
        </div>
        <div class="tower-row">${btns}</div>
        <button class="icon-btn sheet-close" aria-label="Закрыть">${ICON.close}</button>
      </div>`;
    $$('.tower-btn', this.root).forEach((b) => {
      b.onclick = (e) => { e.stopPropagation(); this.tapTower(b.dataset.type); };
    });
    $('.sheet-close', this.root).onclick = (e) => { e.stopPropagation(); this.close(); };
    this._show();
    this.refresh(this.o.getGame());
  }

  /** First tap previews, second tap on the same tower builds. */
  tapTower(type) {
    if (this.mode !== 'build') return;
    if (this.o.view.previewType === type) {
      this.o.onBuild(this.slot, type);
      return;
    }
    this.preview(type);
  }

  preview(type) {
    const d = TOWERS[type];
    if (!d) return;
    this.o.view.previewType = type;
    $$('.tower-btn', this.root).forEach((b) => toggleClass(b, 'sel', b.dataset.type === type));
    const info = $('.sheet-info', this.root);
    info.innerHTML = `
      <div class="si-title"><span class="si-name">${d.full}</span> <span class="si-cost">₵${d.cost}</span></div>
      <div class="si-role">${d.role}</div>
      <div class="si-stats">${statChips(d, d.levels[0])}</div>`;
    toggleClass(this.root, 'has-preview', true);
    this._measure();
  }

  // ---------------- Info ----------------
  openInfo(slot) {
    this.mode = 'info';
    this.slot = slot;
    this.sig = '';
    this.o.view.selectedSlot = slot;
    this.o.view.previewType = null;
    this._dock(slot);
    this.root.innerHTML = '';
    this._renderInfo();
    this._show();
  }

  _renderInfo() {
    const game = this.o.getGame();
    const t = game.towers[this.slot];
    if (!t) { this.close(); return; }
    const d = TOWERS[t.type];
    let s;
    try { s = game.towerStats(this.slot); } catch { s = null; }
    if (!s) s = d.levels[t.level - 1];
    const upCost = game.upgradeCost(this.slot);
    const next = upCost != null ? d.levels[t.level] : null;
    const sell = game.sellValue(this.slot);
    let nextHTML = '';
    if (next) {
      const cur = d.levels[t.level - 1];
      const deltas = [];
      if (next.dmg !== cur.dmg) deltas.push(`урон ${fmt(next.dmg)}`);
      if (next.range !== cur.range) deltas.push(`дальн. ${next.range}`);
      if (next.rate !== cur.rate) deltas.push(`${fmt(next.rate)}/с`);
      nextHTML = `<small class="up-desc">${next.desc}${deltas.length ? ' · ' + deltas.join(', ') : ''}</small>`;
    }
    this.root.innerHTML = `
      <div class="sheet-inner sheet-info-tower" style="--tc:${d.color}">
        <div class="ti-head">
          <span class="ti-ico">${towerIcon(d)}</span>
          <div class="ti-title">
            <div class="ti-name">${d.full}</div>
            <div class="ti-lvl">${starsHTML(t.level)}<span class="ti-kills">${ICON.skull}<b class="v-kills">${t.kills || 0}</b></span></div>
          </div>
        </div>
        <div class="si-stats ti-stats">${statChips(d, s)}</div>
        <div class="ti-actions">
          <button class="btn btn-primary btn-up" ${next ? '' : 'disabled'}>
            <span class="bu-main">${ICON.up}<span>${next ? 'Улучшить' : 'Макс. уровень'}</span>${next ? `<b class="bu-cost">₵${upCost}</b>` : ''}</span>
            ${nextHTML}
          </button>
          <button class="btn btn-danger btn-sell"><span class="bu-main">${ICON.sell}<span>Продать</span><b>+${sell}₵</b></span></button>
        </div>
        <button class="icon-btn sheet-close" aria-label="Закрыть">${ICON.close}</button>
      </div>`;
    this.sig = `${t.type}|${t.level}|${upCost}|${sell}`;
    const up = $('.btn-up', this.root);
    up.onclick = (e) => { e.stopPropagation(); if (next) this.o.onUpgrade(this.slot); };
    armConfirm($('.btn-sell', this.root), `<span class="bu-main">${ICON.sell}<span>Точно? +${sell}₵</span></span>`,
      () => this.o.onSell(this.slot));
    $('.sheet-close', this.root).onclick = (e) => { e.stopPropagation(); this.close(); };
    this._measure();
    this.kills = $('.v-kills', this.root);
    this.upBtn = up;
    this.upCost = upCost;
  }

  /** Per-frame refresh: affordability + live values. */
  refresh(game) {
    if (!this.mode || !game) return;
    if (this.mode === 'build') {
      if (game.towers[this.slot]) { this.close(); return; }
      const c = game.credits;
      if (this.sig !== String(c)) {
        this.sig = String(c);
        $$('.tower-btn', this.root).forEach((b) => toggleClass(b, 'poor', c < TOWERS[b.dataset.type].cost));
      }
    } else {
      const t = game.towers[this.slot];
      if (!t) { this.close(); return; }
      const sig = `${t.type}|${t.level}|${game.upgradeCost(this.slot)}|${game.sellValue(this.slot)}`;
      if (sig !== this.sig) this._renderInfo();
      if (this.kills) setText(this.kills, t.kills || 0);
      if (this.upBtn && this.upCost != null) toggleClass(this.upBtn, 'poor', !game.canAfford(this.upCost));
    }
  }
}
