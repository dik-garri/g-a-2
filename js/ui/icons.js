// Inline SVG icons (no external assets → works offline).
const svg = (body, vb = '0 0 24 24') =>
  `<svg viewBox="${vb}" aria-hidden="true" focusable="false">${body}</svg>`;

export const ICON = {
  coin: svg('<circle cx="12" cy="12" r="9.5" fill="#e0b84a" stroke="#7a5d14" stroke-width="1.6"/><circle cx="12" cy="12" r="6.3" fill="none" stroke="#9c7a20" stroke-width="1.2"/><path d="M14.6 9.2a3.4 3.4 0 1 0 0 5.6" fill="none" stroke="#5c430c" stroke-width="2" stroke-linecap="round"/>'),
  shield: svg('<path d="M12 2.5 4 5.5v6c0 5 3.4 8.6 8 10 4.6-1.4 8-5 8-10v-6z" fill="#7d9a52" stroke="#2c3a1a" stroke-width="1.5"/><path d="M12 6.5v11M8 10.5h8" stroke="#e6edd6" stroke-width="2.2" stroke-linecap="round"/>'),
  wave: svg('<path d="M4 18 9 6l3 7 2-4 6 9z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/>'),
  pause: svg('<rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor"/>'),
  play: svg('<path d="M7 4.5v15l12-7.5z" fill="currentColor"/>'),
  menu: svg('<path d="M4 6.5h16M4 12h16M4 17.5h16" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>'),
  close: svg('<path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>'),
  back: svg('<path d="M15 5 8 12l7 7" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/>'),
  lock: svg('<rect x="5" y="10.5" width="14" height="10" rx="1.5" fill="currentColor"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" fill="none" stroke="currentColor" stroke-width="2.2"/>'),
  star: svg('<path d="m12 2.8 2.8 5.9 6.4.8-4.7 4.4 1.2 6.4L12 17.2l-5.7 3.1 1.2-6.4-4.7-4.4 6.4-.8z" fill="currentColor"/>'),
  skull: svg('<path d="M12 3c-4.4 0-8 3.2-8 7.4 0 2.4 1.2 4.4 3 5.7V19h2.5v-2h1.5v2h2v-2h1.5v2H17v-2.9c1.8-1.3 3-3.3 3-5.7C20 6.2 16.4 3 12 3z" fill="currentColor"/><circle cx="8.8" cy="11" r="2" fill="#1b1f14"/><circle cx="15.2" cy="11" r="2" fill="#1b1f14"/>'),
  clock: svg('<circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M12 7v5.5l3.5 2" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'),
  target: svg('<circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="currentColor"/><path d="M12 1.5v4M12 18.5v4M1.5 12h4M18.5 12h4" stroke="currentColor" stroke-width="2"/>'),
  jet: svg('<path d="M12 1.8c.9 0 1.5 1.4 1.5 3.4v4.3l7.5 4.6v2.1l-7.5-2.2v4.4l2.3 1.8v1.7L12 21l-3.8 1v-1.7l2.3-1.8V14l-7.5 2.2v-2.1l7.5-4.6V5.2c0-2 .6-3.4 1.5-3.4z" fill="currentColor"/>'),
  sound: svg('<path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>'),
  gear: svg('<path d="M12 8.2a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>'),
  medal: svg('<path d="M7 2.5h10l-3 7h-4z" fill="currentColor" opacity=".7"/><circle cx="12" cy="15" r="6" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="m12 11.6 1.1 2.2 2.4.3-1.8 1.6.5 2.4-2.2-1.2-2.2 1.2.5-2.4-1.8-1.6 2.4-.3z" fill="currentColor"/>'),
  hq: svg('<path d="M3 20.5h18M5 20.5V10l7-5 7 5v10.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><path d="M10 20.5v-5h4v5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 5V1.8l3.5 1.2L12 4.2" fill="currentColor"/>'),
  infinity: svg('<path d="M6.6 8.2C3.9 8.2 2.5 10.1 2.5 12s1.4 3.8 4.1 3.8c3.9 0 6.9-7.6 10.8-7.6 2.7 0 4.1 1.9 4.1 3.8s-1.4 3.8-4.1 3.8c-3.9 0-6.9-7.6-10.8-7.6z" fill="none" stroke="currentColor" stroke-width="2.4"/>'),
  map: svg('<path d="m3 6 6-2.5 6 2.5 6-2.5v14.5L15 20.5 9 18l-6 2.5z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"/><path d="M9 3.5V18M15 6v14.5" stroke="currentColor" stroke-width="2"/>'),
  rotate: svg('<rect x="15" y="20" width="22" height="36" rx="3.5" fill="none" stroke="currentColor" stroke-width="3"/><rect x="26" y="34" width="36" height="22" rx="3.5" fill="currentColor" opacity=".9"/><path d="M41 14a16 16 0 0 1 14 14" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/><path d="m50 27 5 2 2-5" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>', '0 0 72 72'),
  refresh: svg('<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M19.5 3.5v4.5H15" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>'),
  sell: svg('<path d="M4 12h12M11 7l5 5-5 5" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M20 4v16" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>'),
  up: svg('<path d="M12 4 4.5 12H9v8h6v-8h4.5z" fill="currentColor"/>'),
};

// Tower icons: stylised top-down turrets on a plate, coloured by tower colour.
const plate = (c) => `<rect x="7" y="7" width="34" height="34" rx="6" fill="#2a3120" stroke="${c}" stroke-width="2.5"/>`;
export const TOWER_ICON = {
  mg: (c) => svg(`${plate(c)}<rect x="20.5" y="4" width="3" height="20" rx="1" fill="#d9dcc6"/><rect x="25" y="4" width="3" height="20" rx="1" fill="#d9dcc6"/><circle cx="24" cy="27" r="9" fill="${c}" stroke="#151a10" stroke-width="2"/><rect x="20" y="24" width="8" height="5" rx="1" fill="#151a10" opacity=".5"/>`, '0 0 48 48'),
  artillery: (c) => svg(`${plate(c)}<rect x="20" y="2" width="8" height="24" rx="2" fill="#d9dcc6"/><rect x="18.5" y="2" width="11" height="5" rx="1.5" fill="#a5a890"/><path d="M12 30a12 9 0 0 1 24 0v6H12z" fill="${c}" stroke="#151a10" stroke-width="2"/>`, '0 0 48 48'),
  missile: (c) => svg(`${plate(c)}<rect x="12" y="14" width="24" height="22" rx="3" fill="${c}" stroke="#151a10" stroke-width="2"/><g fill="#d9dcc6"><path d="M17 6l2.5 4v12h-5V10z"/><path d="M24 4l2.5 4v14h-5V8z"/><path d="M31 6l2.5 4v12h-5V10z"/></g><g fill="#c8502e"><rect x="14.5" y="10" width="5" height="2"/><rect x="21.5" y="8" width="5" height="2"/><rect x="28.5" y="10" width="5" height="2"/></g>`, '0 0 48 48'),
  emp: (c) => svg(`${plate(c)}<circle cx="24" cy="24" r="15" fill="none" stroke="${c}" stroke-width="1.6" opacity=".55"/><circle cx="24" cy="24" r="10.5" fill="none" stroke="${c}" stroke-width="2" opacity=".85"/><circle cx="24" cy="24" r="6" fill="${c}" stroke="#151a10" stroke-width="2"/><circle cx="24" cy="24" r="2.2" fill="#e8fbff"/>`, '0 0 48 48'),
  sniper: (c) => svg(`${plate(c)}<rect x="22.5" y="1" width="3" height="27" rx="1" fill="#d9dcc6"/><rect x="21" y="1" width="6" height="3" rx="1" fill="#a5a890"/><rect x="26.5" y="18" width="4" height="7" rx="1" fill="#151a10"/><path d="M15 29l9-7 9 7-3 8H18z" fill="${c}" stroke="#151a10" stroke-width="2"/>`, '0 0 48 48'),
};

export function towerIcon(def) {
  const f = TOWER_ICON[def.id];
  return f ? f(def.color || '#8fae5a') : '';
}
