# Architecture contract — «Рубеж обороны» (Fixed Path Military Tower Defense)

Pure static frontend. **No build step, no npm deps, no frameworks.** Vanilla ES modules (`<script type="module">`), HTML5 Canvas 2D, Web Audio API, localStorage. Hosted on GitHub Pages under a sub-path (`/g-a-2/`) → **all URLs must be relative** (`./js/...`, never `/js/...`).
Target: phones + tablets (touch first), desktop works too. All UI text in **Russian**.
Game design: military fixed-path TD, 8-map campaign (10 waves each) + Endless, hybrid manual/auto waves, 5 towers x 3 levels, 5 enemy types, stars, HQ perks, airstrike ability.

## File ownership (one owner per file — do not edit files you don't own)

| Owner | Files |
|---|---|
| Lead (done) | `js/config.js`, `js/data/towers.js`, `js/data/enemies.js`, `CONTRACT.md` |
| Engine | `js/engine/*.js`, `js/data/endless.js`, `tools/sim.mjs` |
| Maps | `js/data/maps.js` |
| Renderer | `js/render/*.js` |
| UI | `index.html`, `css/style.css`, `js/main.js`, `js/ui/*.js`, `js/storage.js` |
| Audio+PWA | `js/audio.js`, `js/pwa.js`, `js/version.js`, `version.json`, `sw.js`, `manifest.webmanifest`, `icons/*`, `.github/workflows/pages.yml`, `.nojekyll` |

## World

Fixed logical world **1600 × 900** (`WORLD_W/H` in `js/config.js`). All game coordinates are world px. Renderer letterboxes (contain-fit) world into the canvas and exposes `screenToWorld`.

## Map data — `js/data/maps.js`

```js
export const MAPS = [ /* 8 maps, campaign order */ ];
// map:
{
  id: 'training',                 // unique string
  name: 'Учебный полигон',        // Russian
  subtitle: 'Обучение основам',
  theme: 'grass',                 // 'grass'|'desert'|'mountain'|'industrial'|'base'|'coast'|'stronghold'|'scorched'
  path: [[x,y], ...],             // ground waypoints; path[0] may be off-screen (e.g. x=-40) = spawn; last point = HQ/base position
  airPath: [[x,y], ...] | undefined, // helicopter route; if absent → straight line path[0] → last path point
  slots: [[x,y], ...],            // build slot centers
  decor: [ { type, x, y, s=1, r=0 } | { type:'water', points:[[x,y],...] } | { type:'cliff', points:[[x,y],...] } ],
     // decor types: 'rock','tree','pine','bush','palm','building','hangar','crate','barrel','tent','sandbags',
     //              'wreck','crater','container','radar','fence'(x,y,s=length,r=angle),'water','cliff','tank_trap','fuel_tank'
  startCredits: 300,
  waves: [ wave, ... ],           // 10 waves
}
// wave:
{ groups: [ { type: 'infantry', count: 8, interval: 1.5, delay: 0, hpMult: 1 } , ... ] }
//   type = key of ENEMIES; delay = seconds after wave start when this group starts spawning;
//   interval = seconds between units of the group; hpMult optional (default 1).
```

## Endless — `js/data/endless.js`

```js
export function generateEndlessWave(n) // n = 1-based wave number → wave object (same shape as above)
// hp scaling: hpMult = 1 + 0.12*(n-1) + 0.004*(n-1)^2 ; boss every 10th wave (count grows every 20); helis from wave 4; tanks from wave 6
export function endlessTier(n)         // → 'Начальная'|'Средняя'|'Повышенная'|'Высокая'|'Очень высокая'|'Экстремальная' (GDD 3.2 table)
```

## Engine — `js/engine/game.js`

```js
import { Game } from './engine/game.js';
const game = new Game({ map, mode: 'campaign'|'endless', perks: {startCredits:0..3, baseHp:0..3, reward:0..3, upgradeDiscount:0..3}, autoWave: false });
```

### Public state (read-only for other modules)
```
game.map            map object
game.mode           'campaign'|'endless'
game.credits        int
game.hp, game.maxHp int
game.wave           number of waves STARTED so far (0 before first wave). Display "Волна {wave}/{totalWaves}"
game.totalWaves     10 (campaign) | Infinity (endless)
game.phase          'build' (between waves, waiting) | 'wave' (enemies active/spawning) | 'won' | 'lost'
game.paused         bool
game.speed          1 | 2 | 3
game.autoWave       bool
game.autoTimer      seconds left until auto start (0 if none)
game.canCallWave    bool — next wave may be started now (phase build, or current wave(s) finished spawning; never after last wave)
game.earlyBonusAvailable bool — calling now gives +10% early bonus (enemies still alive or auto countdown running)
game.time           seconds of game time
game.enemies        Enemy[]
game.towers         (Tower|null)[] — index = slot index, length = map.slots.length
game.projectiles    Projectile[]
game.effects        Effect[]
game.shake          screen shake magnitude (world px), decays
game.airstrike      { cooldown, ready:bool, maxCooldown }
game.stats          { kills, bossesKilled, creditsEarned, timeSurvived, leaks }
game.pathLength     total ground path length
```

### Methods
```
game.update(realDt)                 // call every frame with real seconds; handles pause, speed (substeps ≤ 1/60), clamps dt ≤ 0.1
game.startNextWave() → bool         // manual / early call
game.setAutoWave(bool)
game.setSpeed(1|2|3); game.setPaused(bool); game.togglePause()
game.buildTower(slot, typeId) → bool
game.upgradeTower(slot) → bool
game.sellTower(slot) → refund int   // 70% of totalSpent
game.upgradeCost(slot) → int|null   // null if max level; includes perk discount
game.sellValue(slot) → int
game.towerStats(slot) → { def, level, dmg, rate, range, pierce, splash?, slow?, multi?, crit?, stun? }
game.canAfford(cost) → bool
game.slotAt(wx, wy) → slotIndex|-1  // nearest slot within SLOT_HIT_RADIUS
game.useAirstrike(wx, wy) → bool
game.stars() → 0..3                 // 3: hp==maxHp, 2: hp>=50% maxHp, 1: otherwise (only meaningful when won)
game.on(event, cb); game.off(event, cb)
```

### Events (`game.on(name, cb(payload))`)
```
'credits' {credits}            'hp' {hp, maxHp}
'wave_start' {wave, early, boss:bool}     'wave_end' {wave, bonus}   // bonus credits granted = 20 + 5*wave
'enemy_spawn' {enemy}          'enemy_killed' {enemy, reward}
'base_damaged' {damage, hp}    'boss_spawn' {enemy}   'boss_killed' {enemy}
'tower_built' {slot, type}     'tower_upgraded' {slot, type, level}   'tower_sold' {slot, type, refund}
'shot' {type}                  // tower fired (type = tower id) — for SFX
'explosion' {x, y, big:bool}   'airstrike' {x, y}
'victory' {stars, stats}       'defeat' {stats}
'error' {reason}               // e.g. 'no_credits'
```

### Entity shapes (renderer reads these)
```
Enemy      { id, type, x, y, angle /*rad, heading*/, hp, maxHp, dist, air, radius,
             slowTimer, slowFactor /*1 = none*/, stunTimer, hitFlash /*0..1 decays*/, anim /*seconds alive*/, boss:bool, phase /*1|2*/, dead }
Tower      { slot, type, level /*1..3*/, x, y, angle /*rad, barrel heading*/, recoil /*0..1 decays*/, cooldown, totalSpent, kills }
Projectile { kind:'bullet'|'shell'|'missile', x, y, angle,
             // shell only: sx, sy, tx, ty, t /*0..1 progress*/  (renderer draws arc height = sin(PI*t)*80)
             // missile: trail: [[x,y], ...] last ≤10 positions
           }
Effect     { kind, x, y, t /*age s*/, life /*s*/, ...extra }  // engine ages & removes; renderer draws by t/life
  kinds: 'muzzle' {angle, tower}   'explosion' {radius}   'hit' {}   'text' {text, color}   'pulse' {radius}
         'beam' {x2, y2}   'smoke' {}   'airstrike' {radius} (life = AIRSTRIKE.delay+0.6; impact at t=delay)
         'build' {}   'upgrade' {}   'baseHit' {}   'death' {enemyType, angle}   'coin' {amount}
```

## Renderer — `js/render/renderer.js`

```js
import { Renderer } from './render/renderer.js';
const r = new Renderer(canvas);   // handles devicePixelRatio
r.resize();                        // call on window resize (reads canvas.clientWidth/clientHeight)
r.setMap(map);                     // pre-renders static background (terrain, road, decor, slots base) to offscreen canvas
r.render(game, view);              // full frame
r.screenToWorld(clientX, clientY) → {x, y}   // clientX/Y relative to viewport (uses canvas.getBoundingClientRect)
r.worldToScreen(x, y) → {x, y}               // CSS px relative to viewport (for positioning DOM popups)
r.drawThumbnail(map, canvas2d)     // small static preview for map select screen
// view:
{ selectedSlot: -1, previewType: null /*tower id being considered for selectedSlot → draw ghost + range*/,
  airstrikeAim: false, pointer: {x,y}|null /*world*/ }
```

## Audio — `js/audio.js`

```js
import { audio } from './audio.js';
audio.unlock();                    // call on first user gesture (resumes AudioContext)
audio.play(name)                   // names: 'mg','artillery','missile','emp','sniper','explosion','explosion_big','hit',
                                   // 'kill','kill_vehicle','build','upgrade','sell','wave_start','wave_clear','base_hit',
                                   // 'boss','victory','defeat','click','error','airstrike','coin'
audio.setMusic('menu'|'build'|'wave'|'boss'|null)
audio.setVolumes({ music: 0..1, sfx: 0..1 }); audio.setEnabled({ music: bool, sfx: bool })
```
All sounds synthesized with Web Audio (no audio files). Must throttle (e.g. max ~12 'mg' per second).

## PWA

- `js/version.js`: `export const BUILD = '__BUILD__';` — replaced with commit SHA by GitHub Actions on deploy.
- `version.json`: `{"build":"__BUILD__"}` — same replacement.
- `sw.js`: contains `const BUILD = '__BUILD__'`. Strategy: **network-first** for all same-origin GET (`fetch(req, {cache:'no-cache'})`), cache fallback for offline; precache app shell on install; `skipWaiting()` + `clients.claim()`; delete old caches on activate.
- `js/pwa.js`: `export function initPWA({ isInGame: () => bool, onUpdateAvailable: (applyFn) => void })` — registers SW, checks `version.json` (`cache:'no-store'`) on load, every 5 min and on `visibilitychange`; if build differs from `BUILD` → reload immediately when not in game, otherwise call `onUpdateAvailable(apply)` (UI shows banner «Доступна новая версия»). When `BUILD === '__BUILD__'` (local dev) skip version checks.

## Storage — `js/storage.js` (UI owner)

localStorage key `rubezh_save_v1`, wrapped in try/catch:
```
{ progress: { [mapId]: { completed: bool, stars: 0..3, bestHp } },
  endless:  { [mapId]: { bestWave, bestTime } },
  records:  { maxWave, totalKills, maxSurvival, bossesKilled },
  settings: { music: 0.5, sfx: 0.8, musicOn: true, sfxOn: true, autoWave: false, speed: 1 },
  perks:    { startCredits:0, baseHp:0, reward:0, upgradeDiscount:0 } }
```
Stars total (sum over maps) minus spent perk costs = available stars for HQ perks.
Map i (i>0) unlocked when map i-1 completed. Endless available on any completed map + map 1 always.
