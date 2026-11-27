// Visual themes for map terrain.
//   ground       base ground colour
//   patches      [light, dark] large soft blotches
//   speck        [light, dark] fine noise
//   road         road surface; roadEdge = shoulder/edge; roadDetail: 'tracks'|'dashed'|'gravel'|'cracks'
//   center       centre-line colour for dashed roads
//   extra        theme-specific ground details
//   foliage      [dark, mid, light] for trees/bushes
export const THEMES = {
  grass: {
    ground: '#5f7d3b', patches: ['#7a9a4a', '#4b6630'], speck: ['#8fae5a', '#3e5426'],
    road: '#9c8558', roadEdge: '#6f5d3c', roadDetail: 'tracks', extra: 'tufts',
    foliage: ['#2f4a1d', '#46682a', '#6b8f3d'], letterbox: '#1f2716',
  },
  desert: {
    ground: '#d4b87a', patches: ['#e2cb96', '#bfa066'], speck: ['#eedcae', '#a88c58'],
    road: '#a98c5c', roadEdge: '#7f6741', roadDetail: 'tracks', extra: 'dunes',
    foliage: ['#4f5a2a', '#6b7838', '#8c9a4c'], letterbox: '#231f14',
  },
  mountain: {
    ground: '#7d7766', patches: ['#948d79', '#625d4f'], speck: ['#a8a18c', '#4f4a3f'],
    road: '#8f8676', roadEdge: '#5e574b', roadDetail: 'gravel', extra: 'pebbles',
    foliage: ['#24361f', '#35502b', '#4f6d3a'], letterbox: '#1c1d18',
  },
  industrial: {
    ground: '#666861', patches: ['#777972', '#53554f'], speck: ['#8a8c84', '#41433e'],
    road: '#3d3f3c', roadEdge: '#2a2b29', roadDetail: 'dashed', center: '#e0b84a', extra: 'slabs',
    foliage: ['#2e3f23', '#41582f', '#5c7740'], letterbox: '#1a1c19',
  },
  base: {
    ground: '#6d7651', patches: ['#808a5f', '#5a6243'], speck: ['#939d70', '#4a5137'],
    road: '#4a4c46', roadEdge: '#33352f', roadDetail: 'dashed', center: '#e8e4d0', extra: 'grid',
    foliage: ['#2f4a1d', '#46682a', '#6b8f3d'], letterbox: '#1e2316',
  },
  coast: {
    ground: '#a9a171', patches: ['#c2b98a', '#8a8a58'], speck: ['#d4cc9c', '#76764a'],
    road: '#c7b07c', roadEdge: '#9b8556', roadDetail: 'tracks', extra: 'tufts',
    foliage: ['#33501f', '#4d722c', '#73983f'], letterbox: '#1b2420',
  },
  stronghold: {
    ground: '#5d5c43', patches: ['#706e50', '#4a4934'], speck: ['#85825f', '#3a3928'],
    road: '#7a6a4b', roadEdge: '#4e4330', roadDetail: 'tracks', extra: 'trenches',
    foliage: ['#2b3b1b', '#3e5426', '#58703a'], letterbox: '#1b1c12',
  },
  scorched: {
    ground: '#4b4038', patches: ['#5e5045', '#2f2824'], speck: ['#6f6052', '#221d1a'],
    road: '#3b3632', roadEdge: '#1e1b19', roadDetail: 'cracks', extra: 'ash',
    foliage: ['#2a241e', '#3b322a', '#4d4237'], letterbox: '#171412',
  },
};

export function getTheme(name) {
  return THEMES[name] || THEMES.grass;
}
