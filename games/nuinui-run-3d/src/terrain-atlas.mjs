const frames = {
  pine:[12, 6, 280, 292, .28],
  smallPine:[310, 15, 292, 273, .81],
  cottage:[614, 42, 292, 220],
  boat:[6, 331, 292, 249],
  rock:[310, 382, 292, 147],
  lighthouse:[677, 310, 166, 292],
};

export function terrainSprite(kind,distance) {
  return frames[kind==='pine' && Math.floor(distance/5)%2 ? 'smallPine' : kind];
}
