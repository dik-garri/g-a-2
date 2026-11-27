// Menu screens: main menu, campaign / endless map select, HQ perks, records, settings.
import { PERKS, AUTO_WAVE_DELAY } from '../config.js';
import {
  getSave, availableStars, totalStars, isMapUnlocked, isEndlessAvailable,
  buyPerk, resetPerks, updateSettings, resetProgress,
} from '../storage.js';
import { $, $$, el, fmtTime, fmtNum, starsHTML } from './dom.js';
import { ICON } from './icons.js';
import { toast, confirmDialog } from './overlays.js';

let ctx = null; // { maps, renderer, audio, startLevel(index, mode), applyAudio(), version, onScreen(name) }
const thumbCache = new Map();

export function initScreens(context) { ctx = context; }

function root() { return $('#screen'); }

function mount(name, html) {
  const r = root();
  r.hidden = false;
  r.dataset.screen = name;
  r.innerHTML = '';
  const node = el(`<div class="scr scr-${name}">${html}</div>`);
  r.appendChild(node);
  r.scrollTop = 0;
  const back = $('.scr-back', node);
  if (back) back.onclick = () => showMainMenu();
  if (ctx.onScreen) ctx.onScreen(name);
  return node;
}

export function hideScreens() {
  const r = root();
  r.hidden = true;
  r.innerHTML = '';
  r.dataset.screen = '';
}

export function currentScreen() { const r = root(); return r.hidden ? null : r.dataset.screen; }

const header = (title, extra = '') => `
  <header class="scr-head">
    <button class="icon-btn scr-back" aria-label="Назад">${ICON.back}</button>
    <h2 class="scr-title">${title}</h2>
    <div class="scr-extra">${extra}</div>
  </header>`;

// ---------------- Thumbnails ----------------
function thumbFor(map) {
  if (thumbCache.has(map.id)) return thumbCache.get(map.id);
  const c = document.createElement('canvas');
  c.width = 320; c.height = 180;
  try { ctx.renderer.drawThumbnail(map, c); } catch (e) { console.warn('thumbnail failed', e); }
  thumbCache.set(map.id, c);
  return c;
}
function mountThumbs(node) {
  $$('canvas[data-map]', node).forEach((cv) => {
    const map = ctx.maps[+cv.dataset.map];
    const src = thumbFor(map);
    const g = cv.getContext('2d');
    g.drawImage(src, 0, 0, cv.width, cv.height);
  });
}

// ---------------- Main menu ----------------
export function showMainMenu() {
  const avail = availableStars();
  const total = totalStars();
  const maxStars = ctx.maps.length * 3;
  const node = mount('main', `
    <div class="mm-wrap">
      <div class="mm-brand">
        <div class="mm-chevrons"><i></i><i></i><i></i></div>
        <h1 class="mm-title"><span>РУБЕЖ</span><span>ОБОРОНЫ</span></h1>
        <div class="mm-tag">Build your defense. Control the battlefield. Survive every wave.</div>
        <div class="mm-tag-ru">Построй оборону. Контролируй поле боя. Выдержи каждую волну.</div>
      </div>
      <nav class="mm-nav">
        <button class="btn btn-primary btn-lg" data-go="campaign">${ICON.map}<span>Кампания</span><small class="btn-meta">★ ${total}/${maxStars}</small></button>
        <button class="btn btn-lg" data-go="endless">${ICON.infinity}<span>Бесконечный режим</span></button>
        <button class="btn btn-lg" data-go="hq">${ICON.hq}<span>Штаб</span>${avail > 0 ? `<small class="btn-badge">★ ${avail}</small>` : ''}</button>
        <div class="mm-row">
          <button class="btn" data-go="records">${ICON.medal}<span>Рекорды</span></button>
          <button class="btn" data-go="settings">${ICON.gear}<span>Настройки</span></button>
        </div>
      </nav>
    </div>
    <div class="mm-ver">сборка ${ctx.version}</div>`);
  const go = { campaign: showCampaign, endless: showEndless, hq: showHQ, records: showRecords, settings: showSettings };
  $$('[data-go]', node).forEach((b) => { b.onclick = () => go[b.dataset.go](); });
}

// ---------------- Campaign ----------------
export function showCampaign() {
  const save = getSave();
  const cards = ctx.maps.map((m, i) => {
    const unlocked = isMapUnlocked(ctx.maps, i);
    const p = save.progress[m.id];
    const stars = p ? p.stars : 0;
    return `
      <button class="map-card ${unlocked ? '' : 'locked'} ${p && p.completed ? 'done' : ''}" data-i="${i}">
        <div class="mc-thumb">
          <canvas width="320" height="180" data-map="${i}"></canvas>
          <span class="mc-num">${String(i + 1).padStart(2, '0')}</span>
          ${unlocked ? '' : `<span class="mc-lock">${ICON.lock}</span>`}
        </div>
        <div class="mc-body">
          <div class="mc-name">${m.name}</div>
          <div class="mc-sub">${m.subtitle || ''}</div>
          <div class="mc-stars">${starsHTML(stars)}</div>
        </div>
      </button>`;
  }).join('');
  const node = mount('campaign', `
    ${header('Кампания', `<span class="pill-stars">★ ${totalStars()}/${ctx.maps.length * 3}</span>`)}
    <div class="map-grid">${cards}</div>`);
  mountThumbs(node);
  $$('.map-card', node).forEach((c) => {
    c.onclick = () => {
      const i = +c.dataset.i;
      if (!isMapUnlocked(ctx.maps, i)) {
        toast('Сначала пройдите предыдущую операцию', 'warn');
        ctx.audio.play('error');
        return;
      }
      ctx.startLevel(i, 'campaign');
    };
  });
}

// ---------------- Endless ----------------
export function showEndless() {
  const save = getSave();
  const avail = ctx.maps.map((m, i) => i).filter((i) => isEndlessAvailable(ctx.maps, i));
  const lockedCount = ctx.maps.length - avail.length;
  const cards = avail.map((i) => {
    const m = ctx.maps[i];
    const e = save.endless[m.id];
    return `
      <button class="map-card endless" data-i="${i}">
        <div class="mc-thumb">
          <canvas width="320" height="180" data-map="${i}"></canvas>
          <span class="mc-num">${ICON.infinity}</span>
        </div>
        <div class="mc-body">
          <div class="mc-name">${m.name}</div>
          <div class="mc-best">${e && e.bestWave ? `Рекорд: <b>волна ${e.bestWave}</b> · ${fmtTime(e.bestTime)}` : '<span class="muted">Рекорда пока нет</span>'}</div>
        </div>
      </button>`;
  }).join('');
  const node = mount('endless', `
    ${header('Бесконечный режим', `<span class="pill-stars">Рекорд: ${getSave().records.maxWave || 0}</span>`)}
    <p class="scr-note">Волны без конца — с каждой всё сильнее. Босс каждые 10 волн.${lockedCount ? ` Пройдите карты кампании, чтобы открыть ещё ${lockedCount}.` : ''}</p>
    <div class="map-grid">${cards}</div>`);
  mountThumbs(node);
  $$('.map-card', node).forEach((c) => { c.onclick = () => ctx.startLevel(+c.dataset.i, 'endless'); });
}

// ---------------- HQ ----------------
function perkEffect(key, lvl) {
  const p = PERKS[key];
  if (key === 'baseHp') return `+${lvl * p.perLevel} HP`;
  const pct = Math.round(lvl * p.perLevel * 100);
  return key === 'upgradeDiscount' ? `−${pct}%` : `+${pct}%`;
}

export function showHQ() {
  const save = getSave();
  const avail = availableStars();
  const total = totalStars();
  const cards = Object.entries(PERKS).map(([key, p]) => {
    const lvl = save.perks[key] || 0;
    const max = p.cost.length;
    const next = lvl < max ? p.cost[lvl] : null;
    const pips = Array.from({ length: max }, (_, i) => `<i class="${i < lvl ? 'on' : ''}"></i>`).join('');
    return `
      <div class="perk panel">
        <div class="perk-head">
          <div class="perk-name">${p.name}</div>
          <div class="perk-pips">${pips}</div>
        </div>
        <div class="perk-desc">${p.desc} за уровень</div>
        <div class="perk-now">Сейчас: <b>${lvl ? perkEffect(key, lvl) : 'нет'}</b>${next != null ? ` → ${perkEffect(key, lvl + 1)}` : ''}</div>
        <button class="btn btn-primary perk-buy" data-k="${key}" ${next == null || avail < next ? 'disabled' : ''}>
          ${next == null ? 'Максимум' : `Улучшить · <b>★ ${next}</b>`}
        </button>
      </div>`;
  }).join('');
  const spent = total - avail;
  const node = mount('hq', `
    ${header('Штаб', `<span class="pill-stars big">★ ${avail}</span>`)}
    <p class="scr-note">Звёзды за операции кампании тратятся на постоянные улучшения. Всего заработано: ★ ${total}, вложено: ★ ${spent}.</p>
    <div class="perk-grid">${cards}</div>
    <div class="scr-foot"><button class="btn btn-ghost" id="perk-reset" ${spent ? '' : 'disabled'}>${ICON.refresh}<span>Сбросить и вернуть звёзды</span></button></div>`);
  $$('.perk-buy', node).forEach((b) => {
    b.onclick = () => {
      if (buyPerk(b.dataset.k)) { ctx.audio.play('upgrade'); showHQ(); }
      else { ctx.audio.play('error'); toast('Недостаточно звёзд', 'warn'); }
    };
  });
  $('#perk-reset', node).onclick = async () => {
    const ok = await confirmDialog({ title: 'Сброс улучшений', text: `Все улучшения штаба будут сброшены, ★ ${spent} вернутся в резерв.`, okText: 'Сбросить', danger: false });
    if (ok) { resetPerks(); ctx.audio.play('sell'); showHQ(); }
  };
}

// ---------------- Records ----------------
export function showRecords() {
  const save = getSave();
  const r = save.records;
  const rows = ctx.maps.map((m, i) => {
    const p = save.progress[m.id];
    const e = save.endless[m.id];
    return `<tr>
      <td class="rt-num">${i + 1}</td>
      <td class="rt-name">${m.name}</td>
      <td>${p && p.completed ? starsHTML(p.stars) : '<span class="muted">—</span>'}</td>
      <td>${e && e.bestWave ? `${e.bestWave} <small class="muted">${fmtTime(e.bestTime)}</small>` : '<span class="muted">—</span>'}</td>
    </tr>`;
  }).join('');
  mount('records', `
    ${header('Рекорды')}
    <div class="rec-tiles">
      <div class="rec-tile panel"><span class="rt-ico">${ICON.wave}</span><b>${r.maxWave || 0}</b><span>Макс. волна</span></div>
      <div class="rec-tile panel"><span class="rt-ico">${ICON.target}</span><b>${fmtNum(r.totalKills)}</b><span>Всего уничтожено</span></div>
      <div class="rec-tile panel"><span class="rt-ico">${ICON.clock}</span><b>${fmtTime(r.maxSurvival)}</b><span>Макс. время выживания</span></div>
      <div class="rec-tile panel"><span class="rt-ico">${ICON.skull}</span><b>${fmtNum(r.bossesKilled)}</b><span>Боссов уничтожено</span></div>
    </div>
    <div class="panel rec-table-wrap">
      <table class="rec-table">
        <thead><tr><th>#</th><th>Карта</th><th>Кампания</th><th>Бесконечный</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`);
}

// ---------------- Settings ----------------
export function audioSettingsHTML() {
  const s = getSave().settings;
  const row = (label, onKey, volKey) => `
    <div class="set-row">
      <span class="set-lbl">${label}</span>
      <button class="switch ${s[onKey] ? 'on' : ''}" data-k="${onKey}" role="switch" aria-checked="${s[onKey]}" aria-label="${label}"><i></i></button>
      <input class="slider" type="range" min="0" max="100" step="5" value="${Math.round(s[volKey] * 100)}" data-k="${volKey}" aria-label="Громкость: ${label}">
    </div>`;
  return row('Музыка', 'musicOn', 'music') + row('Звуки', 'sfxOn', 'sfx');
}

export function bindAudioSettings(node) {
  $$('.switch[data-k]', node).forEach((b) => {
    b.addEventListener('click', () => {
      const k = b.dataset.k;
      const v = !getSave().settings[k];
      updateSettings({ [k]: v });
      b.classList.toggle('on', v);
      b.setAttribute('aria-checked', String(v));
      ctx.applyAudio();
    });
  });
  $$('.slider[data-k]', node).forEach((inp) => {
    const paint = () => inp.style.setProperty('--val', inp.value + '%');
    paint();
    inp.addEventListener('input', () => {
      paint();
      updateSettings({ [inp.dataset.k]: inp.value / 100 });
      ctx.applyAudio();
    });
    inp.addEventListener('change', () => { if (inp.dataset.k === 'sfx') ctx.audio.play('coin'); });
  });
}

export function showSettings() {
  const s = getSave().settings;
  const node = mount('settings', `
    ${header('Настройки')}
    <div class="panel set-panel">
      <h3 class="set-h">Звук</h3>
      ${audioSettingsHTML()}
      <h3 class="set-h">Игра</h3>
      <div class="set-row">
        <span class="set-lbl">Автоволны по умолчанию<small>Следующая волна стартует сама через ${AUTO_WAVE_DELAY} с</small></span>
        <button class="switch ${s.autoWave ? 'on' : ''}" data-k2="autoWave" role="switch" aria-checked="${s.autoWave}" aria-label="Автоволны"><i></i></button>
      </div>
      <h3 class="set-h">Данные</h3>
      <div class="set-row">
        <span class="set-lbl">Прогресс<small>Звёзды, открытые карты, рекорды и улучшения</small></span>
        <button class="btn btn-danger btn-sm" id="reset-progress">Сбросить</button>
      </div>
      <div class="set-ver">Рубеж обороны · сборка <b>${ctx.version}</b></div>
    </div>`);
  bindAudioSettings(node);
  const auto = $('[data-k2=autoWave]', node);
  auto.onclick = () => {
    const v = !getSave().settings.autoWave;
    updateSettings({ autoWave: v });
    auto.classList.toggle('on', v);
    auto.setAttribute('aria-checked', String(v));
  };
  $('#reset-progress', node).onclick = async () => {
    const ok = await confirmDialog({
      title: 'Сбросить прогресс?',
      text: 'Будут удалены все звёзды, открытые карты, рекорды и улучшения штаба. Действие нельзя отменить.',
      okText: 'Сбросить всё',
    });
    if (ok) { resetProgress(); toast('Прогресс сброшен'); showSettings(); }
  };
}
