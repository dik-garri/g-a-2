// Endless mode wave generator. Deterministic: the same n always yields the same wave.

/** HP multiplier for endless wave n (1-based). */
export function endlessHpMult(n) {
  const k = n - 1;
  return 1 + 0.12 * k + 0.004 * k * k;
}

const round2 = (v) => Math.round(v * 100) / 100;

/**
 * @param {number} n 1-based wave number
 * @returns {{groups: Array<{type:string,count:number,interval:number,delay:number,hpMult:number}>}}
 */
export function generateEndlessWave(n) {
  const hpMult = round2(endlessHpMult(n));
  const isBossWave = n % 10 === 0;
  // Every 3rd wave leans to a different unit type so consecutive waves feel different.
  const focus = n % 3; // 0: infantry swarm, 1: vehicles, 2: mixed / air
  const bossFactor = isBossWave ? 0.6 : 1; // escort is thinner on boss waves
  const groups = [];
  const add = (type, count, interval, delay) => {
    count = Math.max(0, Math.round(count * bossFactor));
    if (count > 0) groups.push({ type, count, interval: round2(interval), delay: round2(delay), hpMult });
  };

  // Spawn intervals shrink with n but never below a floor, so pressure grows smoothly.
  const shrink = (base, perWave, floor) => Math.max(floor, base - perWave * n);

  // Infantry: always present, the backbone of each wave.
  add('infantry', 6 + n * 1.1 + (focus === 0 ? 4 : 0), shrink(1.3, 0.03, 0.4), 0);

  // Armoured cars from wave 2.
  if (n >= 2) add('fast', 1 + n * 0.45 + (focus === 1 ? 3 : 0), shrink(1.4, 0.03, 0.5), 4);

  // Helicopters from wave 4.
  if (n >= 4) add('heli', 1 + (n - 4) * 0.3 + (focus === 2 ? 2 : 0), shrink(2.6, 0.04, 1.1), 7);

  // Heavy tanks from wave 6.
  if (n >= 6) add('heavy', 1 + (n - 6) * 0.25 + (focus === 1 ? 1 : 0), shrink(3.6, 0.05, 1.6), 10);

  // A second infantry push late in the wave keeps the early towers busy.
  if (n >= 8) add('infantry', 4 + n * 0.5, shrink(0.9, 0.02, 0.35), 16);

  // Boss every 10th wave; one extra boss every 20 waves.
  if (isBossWave) {
    groups.push({ type: 'boss', count: 1 + Math.floor(n / 20), interval: 8, delay: 6, hpMult });
  }

  return { groups };
}

/** Difficulty tier label for wave n. */
export function endlessTier(n) {
  if (n <= 5) return 'Начальная';
  if (n <= 10) return 'Средняя';
  if (n <= 20) return 'Повышенная';
  if (n <= 30) return 'Высокая';
  if (n <= 45) return 'Очень высокая';
  return 'Экстремальная';
}
