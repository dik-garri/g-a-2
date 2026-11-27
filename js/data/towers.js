// Tower definitions. Balance lives here; engine reads it, never hardcodes numbers.
// Per level fields:
//   dmg       damage per hit
//   rate      shots per second
//   range     world px
//   pierce    0..1, fraction of enemy armor ignored
//   splash    (optional) explosion radius, world px — damages all GROUND enemies in radius (falloff 100%→50% at edge)
//   slow      (optional) { factor, duration } — speed multiplier while slowed
//   stun      (optional) { chance, duration }
//   multi     (optional) number of simultaneous targets
//   crit      (optional) { chance, mult }
//   upgradeCost  cost to upgrade TO this level (level 1 uses `cost`)
// Damage formula: effective = dmg * (1 - armor * (1 - pierce))

export const TOWERS = {
  mg: {
    id: 'mg',
    name: 'Пулемёт',
    full: 'Пулемётная турель',
    role: 'Против пехоты и вертолётов',
    cost: 80,
    targetsGround: true,
    targetsAir: true,
    targeting: 'first',
    attack: 'bullet',          // fast projectile, 1400 px/s
    color: '#8fae5a',
    levels: [
      { dmg: 8,  rate: 6,  range: 150, pierce: 0,   desc: 'Базовая турель' },
      { dmg: 10, rate: 8,  range: 165, pierce: 0.1, upgradeCost: 70,  desc: 'Повышенная скорострельность' },
      { dmg: 13, rate: 10, range: 185, pierce: 0.45, upgradeCost: 130, desc: 'Бронебойные пули + система наведения' },
    ],
  },
  artillery: {
    id: 'artillery',
    name: 'Артиллерия',
    full: 'Тяжёлая артиллерия',
    role: 'Урон по площади, только наземные',
    cost: 120,
    targetsGround: true,
    targetsAir: false,
    targeting: 'first',
    attack: 'shell',           // ballistic arc, flight time 0.7s, splash on landing at target's position at fire time + lead
    color: '#b59a5b',
    levels: [
      { dmg: 40, rate: 0.6, range: 170, pierce: 0.3, splash: 60, desc: 'Фугасные снаряды' },
      { dmg: 60, rate: 0.6, range: 180, pierce: 0.35, splash: 75, upgradeCost: 100, desc: 'Увеличенный радиус взрыва' },
      { dmg: 95, rate: 0.7, range: 195, pierce: 0.4, splash: 95, upgradeCost: 180, desc: 'Тяжёлые снаряды' },
    ],
  },
  missile: {
    id: 'missile',
    name: 'Ракеты',
    full: 'Ракетная установка',
    role: 'Против брони и авиации',
    cost: 150,
    targetsGround: true,
    targetsAir: true,
    targeting: 'strongest',
    attack: 'missile',         // homing projectile, 520 px/s, retargets if target dies
    color: '#7f9bb0',
    levels: [
      { dmg: 70,  rate: 0.8, range: 220, pierce: 0.8, desc: 'Управляемые ракеты' },
      { dmg: 100, rate: 0.9, range: 240, pierce: 0.9, upgradeCost: 120, desc: 'Бронепробитие' },
      { dmg: 115, rate: 1.0, range: 260, pierce: 0.9, multi: 3, upgradeCost: 220, desc: 'Залп по 3 целям' },
    ],
  },
  emp: {
    id: 'emp',
    name: 'ЭМИ',
    full: 'ЭМИ-излучатель',
    role: 'Замедляет всех в радиусе',
    cost: 100,
    targetsGround: true,
    targetsAir: true,
    targeting: 'area',         // pulse hits every enemy in range (fires only if ≥1 enemy in range)
    attack: 'pulse',
    color: '#5ab0c8',
    levels: [
      { dmg: 4,  rate: 1, range: 140, pierce: 1, slow: { factor: 0.5,  duration: 1.5 }, desc: 'Замедление' },
      { dmg: 8,  rate: 1, range: 150, pierce: 1, slow: { factor: 0.45, duration: 2.5 }, upgradeCost: 90, desc: 'ЭМИ-импульс' },
      { dmg: 14, rate: 1, range: 170, pierce: 1, slow: { factor: 0.35, duration: 3 }, stun: { chance: 0.15, duration: 0.6 }, upgradeCost: 150, desc: 'Широкое подавление + оглушение' },
    ],
  },
  sniper: {
    id: 'sniper',
    name: 'Снайпер',
    full: 'Снайперская позиция',
    role: 'Огромный урон, только наземные',
    cost: 160,
    targetsGround: true,
    targetsAir: false,
    targeting: 'strongest',
    attack: 'instant',         // hitscan + 'beam' tracer effect
    color: '#a07a5a',
    levels: [
      { dmg: 160, rate: 0.35, range: 320, pierce: 0.9, desc: 'Точное наведение' },
      { dmg: 240, rate: 0.4,  range: 350, pierce: 0.9, upgradeCost: 140, desc: 'Критический урон' },
      { dmg: 320, rate: 0.45, range: 380, pierce: 1,   crit: { chance: 0.25, mult: 3 }, upgradeCost: 240, desc: 'Продвинутая баллистика (крит x3)' },
    ],
  },
};

export const TOWER_ORDER = ['mg', 'artillery', 'missile', 'emp', 'sniper'];
