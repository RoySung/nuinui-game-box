export const LOOKOUT_HEIGHT=1.57;
export const LOOKOUT_HALF_LENGTH=5.75;
export const LOOKOUT_LANDING=1.75;
export const LOOKOUT_HALF_WIDTH=1.06;
export const BOWL_RADIUS=.94;
export const BOWL_DEPTH=.64;

export function lookoutDeckHeight(offset) {
  const distance=Math.abs(offset);
  if(distance<LOOKOUT_LANDING) return LOOKOUT_HEIGHT;
  const t=Math.max(0,(LOOKOUT_HALF_LENGTH-distance)/(LOOKOUT_HALF_LENGTH-LOOKOUT_LANDING));
  return LOOKOUT_HEIGHT*t*t*(3-2*t);
}

export function lookoutSurface(offset,lateral=0) {
  const radiusSquared=(offset*offset+lateral*lateral)/(BOWL_RADIUS*BOWL_RADIUS);
  return radiusSquared<1 ? LOOKOUT_HEIGHT-BOWL_DEPTH*(1-radiusSquared)**2 : lookoutDeckHeight(offset);
}
