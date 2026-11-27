// In-game modal panels: pause menu and victory / defeat results.
import { $, fmtTime, fmtNum, armConfirm } from './dom.js';
import { ICON } from './icons.js';
import { openModal } from './overlays.js';
import { audioSettingsHTML, bindAudioSettings } from './screens.js';

/** opts: { title, onResume, onRestart, onExit } */
export function showPause(opts) {
  return openModal((p, close) => {
    p.innerHTML = `
      <h2 class="panel-title">${ICON.pause}<span>Пауза</span></h2>
      <div class="pause-sub">${opts.title || ''}</div>
      <div class="pause-btns">
        <button class="btn btn-primary btn-lg" data-act="resume">${ICON.play}<span>Продолжить</span></button>
        <button class="btn" data-act="restart">${ICON.refresh}<span>Заново</span></button>
        <button class="btn" data-act="exit">${ICON.back}<span>Выйти в меню</span></button>
      </div>
      <div class="pause-audio">
        <div class="pause-audio-h">${ICON.sound}<span>Звук</span></div>
        ${audioSettingsHTML()}
      </div>`;
    bindAudioSettings(p);
    $('[data-act=resume]', p).onclick = () => close();
    armConfirm($('[data-act=restart]', p), `${ICON.refresh}<span>Начать заново?</span>`, () => opts.onRestart());
    armConfirm($('[data-act=exit]', p), `${ICON.back}<span>Выйти? Прогресс боя потерян</span>`, () => opts.onExit());
  }, { dismissible: true, cls: 'modal-pause', onClose: () => opts.onResume() });
}

/**
 * opts: { won, stars, stats, mode, wave, mapName, newBest, hasNext, onNext, onRetry, onMenu }
 */
export function showResult(opts) {
  const st = opts.stats || {};
  const endless = opts.mode === 'endless';
  let title, sub, cls;
  if (opts.won) { title = 'Победа'; sub = 'Рубеж удержан'; cls = 'res-win'; }
  else if (endless) { title = 'Оборона прорвана'; sub = `Продержались до волны ${opts.wave}`; cls = 'res-endless'; }
  else { title = 'Поражение'; sub = 'База уничтожена'; cls = 'res-lose'; }

  const stars = opts.won
    ? `<div class="res-stars">${[0, 1, 2].map((i) => `<span class="rs ${i < opts.stars ? 'on' : ''}" style="--d:${0.35 + i * 0.35}s">${ICON.star}</span>`).join('')}</div>`
    : '';
  const best = endless && opts.newBest
    ? `<div class="res-best">${ICON.medal}<span>Новый рекорд карты!</span></div>` : '';
  const stat = (label, value, icon) => `<div class="res-stat"><span class="rs-ico">${icon}</span><b>${value}</b><span>${label}</span></div>`;

  return openModal((p) => {
    p.innerHTML = `
      <div class="res-head ${cls}">
        <div class="res-stripes"></div>
        <h2 class="res-title">${title}</h2>
        <div class="res-sub">${opts.mapName} · ${sub}</div>
      </div>
      ${stars}${best}
      <div class="res-stats">
        ${endless ? stat('Волна', opts.wave, ICON.wave) : ''}
        ${stat('Уничтожено', fmtNum(st.kills), ICON.target)}
        ${stat('Время', fmtTime(st.timeSurvived), ICON.clock)}
        ${stat('Прорывы', fmtNum(st.leaks), ICON.shield)}
        ${stat('Заработано', fmtNum(st.creditsEarned) + '₵', ICON.coin)}
      </div>
      <div class="btn-row res-btns">
        <button class="btn" data-act="menu">${ICON.menu}<span>Меню</span></button>
        <button class="btn ${opts.won && opts.hasNext ? '' : 'btn-primary'}" data-act="retry">${ICON.refresh}<span>Повторить</span></button>
        ${opts.won && opts.hasNext ? `<button class="btn btn-primary" data-act="next"><span>Далее</span>${ICON.play}</button>` : ''}
      </div>`;
    $('[data-act=menu]', p).onclick = () => opts.onMenu();
    $('[data-act=retry]', p).onclick = () => opts.onRetry();
    const nx = $('[data-act=next]', p);
    if (nx) nx.onclick = () => opts.onNext();
  }, { dismissible: false, cls: 'modal-result' });
}
