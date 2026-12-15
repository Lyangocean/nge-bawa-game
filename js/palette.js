// Every colour in the game. Warm daylight, lavender shade, a few toy-bright pops.
export const C = {
  grass: '#6b9c3a', grassHi: '#94bf4f', grassLo: '#4a7a30',
  earth: '#f3d79c', earthLo: '#e6bd7c', mud: '#b98255', mudLo: '#9a6a4a',
  white: '#f6eddc', cream: '#f3dfb4', wallLo: '#d9c3ab',
  green: '#1f7d4c', greenHi: '#3f9f64', greenLo: '#14573a',
  wood: '#a0693a', woodHi: '#c48d52', woodLo: '#6f4428', bamboo: '#cfa850',
  leaf: '#4c8f36', leafHi: '#8cba3f', leafLo: '#2b6636',
  red: '#e2402f', teal: '#1fa092', yellow: '#f8bd26', orange: '#f5822a', pink: '#f7769b', blue: '#3f9ce0', purple: '#8f6cd8',
  iron: '#7d7a8c', ironLo: '#4f4a5c', gold: '#ffc83a', goldLo: '#f09a2e',
  concrete: '#cdbfb2', concreteLo: '#958797',
  water: '#6fd0ee', waterHi: '#d8f6ff',
  skin: ['#e6b08a', '#cf9871', '#eec09f', '#b98261'],
  hair: '#1d1213', hairHi: '#3f2a24',
  lavender: '#b9abf2',
  sole: '#3f4a6b',
};
export const CONFETTI = [C.red, C.yellow, C.teal, C.pink, C.blue, C.orange, C.greenHi, '#ffffff'];
// Which surface detail a colour usually means. A piece can override it with `m`.
const G = (kind, ...cs) => cs.map(c => [c, kind]);
export const SKIN_OF = Object.fromEntries([
  ...G('plaster', C.white, C.cream, C.wallLo), ...G('paint', C.green, C.greenHi, C.red, C.teal, C.yellow, C.orange, C.pink, C.blue, C.purple), ...G('wood', C.wood, C.woodHi, C.woodLo, C.bamboo),
  ...G('leaf', C.leaf, C.leafHi, C.leafLo), ...G('metal', C.iron, C.ironLo, C.gold), ...G('stone', C.concrete), ...G('skin', ...C.skin), ...G('hair', C.hair, C.hairHi), ...G('turf', C.grass, C.grassLo),
]);
