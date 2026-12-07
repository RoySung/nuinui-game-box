export const sectionKinds = ['stones', 'bridge', 'mushroom'];
export const bridgeLife = .21;
export const springVelocity = -765;

const layouts = {
  stones: {
    length: 780,
    ground: [[0, 435, 0], [720, 780, 0]],
    pieces: [[466, 537, 34, 'reef'], [568, 680, 13, 'reef']],
  },
  bridge: {
    length: 535,
    ground: [[0, 312, 0], [501, 535, 0]],
    pieces: [[312, 346, 0, 'deck'], [346, 467, 0, 'cracked'], [467, 501, 0, 'deck']],
  },
  mushroom: {
    length: 780,
    ground: [[0, 408, 0], [408, 700, -116], [700, 780, 0]],
    pieces: [[234, 380, -43, 'spring']],
  },
};

// Positions are relative to the start so the same playable sections can recur.
export function islandSection(kind, x) {
  const layout = layouts[kind];
  const platforms = [...layout.ground, ...layout.pieces].map(([a, b, y, feature]) => ({
    from: x + a, to: x + b, y, feature,
  }));
  return {
    platforms, end: x + layout.length,
  };
}

export function isIslandLand(platform) {
  return !platform.wood && !platform.feature;
}

export function capCurve(localX, radius) {
  return 20 * (Math.min(1, Math.abs(localX) / radius) ** 3);
}

export function islandSurface(platform, x) {
  if (platform.feature !== 'spring') return platform.y;
  const radius = (platform.to - platform.from) / 2;
  return platform.y + capCurve(x - platform.from - radius, radius);
}
