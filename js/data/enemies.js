// Enemy definitions.
//   hp, speed (world px/s), armor 0..1, reward (credits), baseDamage (HP removed from base on leak)
//   air: flies along map.airPath (or straight line start→base if absent); only towers with targetsAir hit it
//   radius: hit/visual radius in world px
export const ENEMIES = {
  infantry: { id: 'infantry', name: 'Пехота',          hp: 60,   speed: 55,  armor: 0,    reward: 5,   baseDamage: 1, air: false, radius: 11 },
  fast:     { id: 'fast',     name: 'Бронеавтомобиль', hp: 95,   speed: 115, armor: 0.1,  reward: 10,  baseDamage: 1, air: false, radius: 16 },
  heavy:    { id: 'heavy',    name: 'Тяжёлый танк',    hp: 480,  speed: 34,  armor: 0.5,  reward: 25,  baseDamage: 2, air: false, radius: 22 },
  heli:     { id: 'heli',     name: 'Вертолёт',        hp: 190,  speed: 70,  armor: 0.2,  reward: 20,  baseDamage: 1, air: true,  radius: 20 },
  boss:     {
    id: 'boss', name: 'Танк «Мамонт»', hp: 4200, speed: 24, armor: 0.6, reward: 100, baseDamage: 5, air: false, radius: 32,
    boss: true,
    // Phase 2 below 50% HP: speed x1.35. Every `summonEvery` s spawns `summonCount` infantry at its position (same dist on path).
    phase2At: 0.5, phase2Speed: 1.35, summonEvery: 8, summonCount: 3, summonType: 'infantry',
  },
};

export const ENEMY_ORDER = ['infantry', 'fast', 'heavy', 'heli', 'boss'];
