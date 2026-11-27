// «Рубеж обороны» — service worker registration + automatic update detection.
//
// Update flow: GitHub Actions stamps the commit SHA into js/version.js, version.json and sw.js.
// The page compares its baked-in BUILD with ./version.json (always fetched with no-store).
// On mismatch: reload right away when not in a battle, otherwise ask the UI to show a banner.
// The service worker is network-first, so a reload always pulls fresh files when online.

import { BUILD } from './version.js';

const CHECK_INTERVAL = 5 * 60 * 1000;
const RELOAD_KEY = 'rubezh_reload_attempt';
const RETRY_AFTER = 2 * 60 * 1000;   // after a reload that did not help, wait before trying again
const MAX_ATTEMPTS = 3;              // per build, per browser session

let started = false;

function readAttempt() {
  try { return JSON.parse(sessionStorage.getItem(RELOAD_KEY) || 'null'); } catch { return null; }
}
function writeAttempt(v) {
  try {
    if (v) sessionStorage.setItem(RELOAD_KEY, JSON.stringify(v));
    else sessionStorage.removeItem(RELOAD_KEY);
  } catch { /* ignore */ }
}

export function initPWA({ isInGame = () => false, onUpdateAvailable = () => {} } = {}) {
  if (started) return;
  started = true;
  try {
    if (typeof window === 'undefined' || location.protocol === 'file:') return;

    let registration = null;
    const swSupported = 'serviceWorker' in navigator;
    if (swSupported) {
      navigator.serviceWorker
        .register('./sw.js', { scope: './', updateViaCache: 'none' })
        .then((r) => { registration = r; })
        .catch(() => {});
    }

    const devBuild = BUILD === '__BUILD__';
    let notified = false;
    let reloading = false;
    let checking = false;

    const waitForSW = () => {
      if (!swSupported) return Promise.resolve();
      return Promise.race([
        navigator.serviceWorker.ready.catch(() => {}),
        new Promise((r) => setTimeout(r, 3000)),
      ]);
    };

    const makeApply = (remote) => () => {
      if (reloading) return;
      reloading = true;
      const prev = readAttempt();
      const count = prev && prev.build === remote ? prev.count + 1 : 1;
      writeAttempt({ build: remote, count, at: Date.now() });
      // Let a freshly installed SW take control first, then reload (network-first fetches fresh files).
      waitForSW().then(() => location.reload(), () => location.reload());
    };

    async function check() {
      if (checking || reloading) return;
      checking = true;
      try {
        try { if (registration) registration.update().catch(() => {}); } catch { /* ignore */ }
        if (devBuild) return;
        if (navigator.onLine === false) return;
        const res = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        const remote = data && typeof data.build === 'string' ? data.build : '';
        if (!remote || remote === '__BUILD__') return;
        if (remote === BUILD) { writeAttempt(null); return; }

        // Loop guard: we already reloaded for this build and still run old code
        // (e.g. a CDN edge still serves stale files). Back off, give up after a few tries.
        const prev = readAttempt();
        if (prev && prev.build === remote) {
          if (prev.count >= MAX_ATTEMPTS) return;
          if (Date.now() - prev.at < RETRY_AFTER) return;
        }

        const apply = makeApply(remote);
        if (!isInGame()) apply();
        else if (!notified) {
          notified = true;
          try { onUpdateAvailable(apply); } catch { /* ignore */ }
        }
      } catch {
        /* offline or bad JSON — try again later */
      } finally {
        checking = false;
      }
    }

    check();
    setInterval(check, CHECK_INTERVAL);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) check(); });
    window.addEventListener('online', check);
    window.addEventListener('pageshow', (e) => { if (e.persisted) check(); });
  } catch {
    /* PWA features are optional — never break the game */
  }
}
