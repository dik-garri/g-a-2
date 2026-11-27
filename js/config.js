// Global constants shared by every module.
export const WORLD_W = 1600;
export const WORLD_H = 900;

export const BASE_HP = 20;
export const START_CREDITS = 300;
export const SELL_REFUND = 0.7;
export const AUTO_WAVE_DELAY = 5;        // seconds between waves in Auto mode
export const FIRST_WAVE_AUTO_DELAY = 15; // seconds before wave 1 in Auto mode
export const EARLY_CALL_BONUS = 0.10;    // +10% kill reward for a wave called early
export const SLOT_RADIUS = 34;           // visual radius of a build slot (world px)
export const SLOT_HIT_RADIUS = 60;       // tap tolerance (world px)
export const PATH_WIDTH = 56;            // road width (world px)

export const AIRSTRIKE = { damage: 220, radius: 120, cooldown: 45, delay: 1.2, hitsAir: false };

// Permanent HQ perks (bought with stars). level 0..3
export const PERKS = {
  startCredits:    { name: 'Бюджет операции', desc: '+5% стартовых кредитов', perLevel: 0.05, cost: [2, 4, 6] },
  baseHp:          { name: 'Укрепление базы', desc: '+1 HP базы',             perLevel: 1,    cost: [2, 4, 6] },
  reward:          { name: 'Трофеи',          desc: '+5% награды за врагов',  perLevel: 0.05, cost: [3, 5, 7] },
  upgradeDiscount: { name: 'Логистика',       desc: '−5% стоимости улучшений', perLevel: 0.05, cost: [3, 5, 7] },
};
