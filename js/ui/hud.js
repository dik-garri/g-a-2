// In-game HUD: top bar, wave call button, airstrike button. Updated per frame with cheap diffing.
import { $, el, setText, toggleClass } from './dom.js';
import { ICON } from './icons.js';

const RING_R = 15;
const RING_C = 2 * Math.PI * RING_R;

export class Hud {
  /**
   * handlers: { onPause, onSpeed, onAuto, onMenu, onWave, onAirstrike, onCancelAim }
   * tierFn: (wave) => string (endless difficulty tier)
   */
  constructor(root, handlers, tierFn) {
    this.root = root;
    this.h = handlers;
    this.tierFn = tierFn || (() => '');
    this.ringMax = 0;
    this.lastCd = -1;
    root.innerHTML = '';
    root.appendChild(el(`
      <div class="topbar">
        <div class="tb-left">
          <div class="chip chip-credits" title="Кредиты"><span class="ico">${ICON.coin}</span><b class="v-credits">0</b></div>
          <div class="chip chip-hp" title="Прочность базы"><span class="ico">${ICON.shield}</span><b class="v-hp">0</b><small class="v-maxhp"></small></div>
          <div class="chip chip-wave" title="Волна"><span class="lbl">Волна</span><b class="v-wave">0</b><span class="v-tier"></span></div>
        </div>
        <div class="tb-right">
          <button class="tb-btn btn-auto" aria-label="Автоволны"><span class="auto-dot"></span><span>AUTO</span></button>
          <button class="tb-btn btn-speed" aria-label="Скорость"><b class="v-speed">1x</b></button>
          <button class="tb-btn btn-pause" aria-label="Пауза"><span class="ico-pause">${ICON.pause}</span><span class="ico-play">${ICON.play}</span></button>
          <button class="tb-btn btn-menu" aria-label="Меню">${ICON.menu}</button>
        </div>
      </div>`));
    root.appendChild(el(`<div class="paused-badge">${ICON.pause}<span>ПАУЗА</span></div>`));
    root.appendChild(el(`
      <div class="hud-bottom">
        <button class="air-btn" aria-label="Авиаудар">
          <span class="air-sweep"></span>
          <span class="air-ico">${ICON.jet}</span>
          <span class="air-cd"></span>
          <span class="air-lbl">АВИАУДАР</span>
        </button>
        <div class="aim-hint">
          <span class="aim-ico">${ICON.target}</span>
          <span class="aim-text">Коснитесь цели для авиаудара</span>
          <button class="btn btn-sm btn-ghost aim-cancel">Отмена</button>
        </div>
        <button class="wave-btn" aria-label="Вызвать волну">
          <span class="auto-ring">
            <svg viewBox="0 0 36 36"><circle class="ring-bg" cx="18" cy="18" r="${RING_R}"/><circle class="ring-fg" cx="18" cy="18" r="${RING_R}" stroke-dasharray="${RING_C}" stroke-dashoffset="0"/></svg>
            <b class="auto-sec">5</b>
          </span>
          <span class="wave-label">В БОЙ</span>
          <span class="wave-play">${ICON.play}</span>
          <span class="bonus-badge">+10%</span>
        </button>
      </div>`));

    const q = (s) => $(s, root);
    this.n = {
      credits: q('.v-credits'), creditsChip: q('.chip-credits'),
      hp: q('.v-hp'), maxHp: q('.v-maxhp'), hpChip: q('.chip-hp'),
      wave: q('.v-wave'), tier: q('.v-tier'),
      auto: q('.btn-auto'), speed: q('.v-speed'), pause: q('.btn-pause'), badge: q('.paused-badge'),
      air: q('.air-btn'), airCd: q('.air-cd'), aim: q('.aim-hint'),
      wbtn: q('.wave-btn'), wlabel: q('.wave-label'), bonus: q('.bonus-badge'),
      ring: q('.auto-ring'), ringFg: q('.ring-fg'), ringSec: q('.auto-sec'),
      bottom: q('.hud-bottom'),
    };
    q('.btn-auto').onclick = () => this.h.onAuto();
    q('.btn-speed').onclick = () => this.h.onSpeed();
    q('.btn-pause').onclick = () => this.h.onPause();
    q('.btn-menu').onclick = () => this.h.onMenu();
    this.n.wbtn.onclick = () => this.h.onWave();
    this.n.air.onclick = () => this.h.onAirstrike();
    q('.aim-cancel').onclick = (e) => { e.stopPropagation(); this.h.onCancelAim(); };
  }

  show(on) { this.root.hidden = !on; }

  flashHp() {
    const c = this.n.hpChip;
    c.classList.remove('hit'); void c.offsetWidth; c.classList.add('hit');
  }

  pulseCredits(up) {
    const c = this.n.creditsChip;
    const cls = up ? 'gain' : 'spend';
    c.classList.remove('gain', 'spend'); void c.offsetWidth; c.classList.add(cls);
  }

  /** Called every frame. */
  update(game, view, sheetAtBottom) {
    const n = this.n;
    setText(n.credits, game.credits);
    setText(n.hp, Math.max(0, Math.ceil(game.hp)));
    setText(n.maxHp, '/' + game.maxHp);
    toggleClass(n.hpChip, 'low', game.hp > 0 && game.hp <= game.maxHp * 0.3);

    if (game.mode === 'endless') {
      setText(n.wave, game.wave);
      setText(n.tier, '· ' + this.tierFn(Math.max(1, game.wave)));
    } else {
      setText(n.wave, `${game.wave}/${game.totalWaves}`);
      setText(n.tier, '');
    }

    toggleClass(n.auto, 'on', !!game.autoWave);
    setText(n.speed, game.speed + 'x');
    toggleClass(n.speed.parentElement, 'fast', game.speed > 1);
    toggleClass(n.pause, 'paused', !!game.paused);
    toggleClass(n.badge, 'show', !!game.paused);

    // Airstrike
    const a = game.airstrike || { cooldown: 0, ready: false, maxCooldown: 1 };
    const frac = a.ready ? 0 : Math.max(0, Math.min(1, a.cooldown / (a.maxCooldown || 1)));
    const fq = Math.round(frac * 200) / 200;
    if (fq !== this.lastCd) { this.lastCd = fq; n.air.style.setProperty('--cd', fq); }
    toggleClass(n.air, 'ready', !!a.ready);
    toggleClass(n.air, 'aiming', !!view.airstrikeAim);
    setText(n.airCd, a.ready ? '' : Math.ceil(a.cooldown));
    toggleClass(n.aim, 'show', !!view.airstrikeAim);

    // Wave call button
    const ended = game.phase === 'won' || game.phase === 'lost';
    const canCall = !!game.canCallWave && !ended;
    toggleClass(n.wbtn, 'show', canCall && !view.airstrikeAim);
    if (canCall) {
      setText(n.wlabel, game.wave === 0 ? 'В БОЙ' : `ВОЛНА ${game.wave + 1}`);
      toggleClass(n.wbtn, 'first', game.wave === 0);
      toggleClass(n.bonus, 'show', !!game.earlyBonusAvailable);
      const t = game.autoTimer || 0;
      if (t > 0) {
        if (t > this.ringMax + 0.05 || this.ringMax === 0) this.ringMax = t;
        toggleClass(n.ring, 'show', true);
        setText(n.ringSec, Math.ceil(t));
        const off = RING_C * (1 - t / this.ringMax);
        n.ringFg.setAttribute('stroke-dashoffset', off.toFixed(1));
      } else {
        this.ringMax = 0;
        toggleClass(n.ring, 'show', false);
      }
    }
    toggleClass(n.bottom, 'sheet-open', !!sheetAtBottom);
    toggleClass(n.air, 'hidden-by-end', ended);
  }
}
