import {CELL_HEIGHT,CELL_WIDTH,FOOT_ANCHOR} from './sprite-poses.mjs';

export const REAR_SPRITE_WIDTH=1.77;
export const REAR_SPRITE_HEIGHT=REAR_SPRITE_WIDTH*CELL_HEIGHT/CELL_WIDTH;

export function tailScrollPosition(completed,total) {
  return (1-completed/total)*100;
}

export function openingFraming(progress,width,height,footY,spriteHeight) {
  // Begin on the same 16 × 24 tail band shown at 100%, then track up to the crown.
  const motion=Math.max(0,(progress-.24)/.76);
  const remaining=(1-motion)**2.65;
  const anchorRow=59+(115-59)*remaining;
  const anchorOffset=(FOOT_ANCHOR-anchorRow/CELL_HEIGHT)*spriteHeight;
  const spriteWidth=spriteHeight*CELL_WIDTH/CELL_HEIGHT;
  const scaleX=(width*CELL_WIDTH/(16*spriteWidth))**remaining;
  const scaleY=(height*CELL_HEIGHT/(24*spriteHeight))**remaining;
  const anchorY=footY-anchorOffset;
  const offsetY=(height*.5-anchorY)*remaining**1.45+anchorOffset*(scaleY-1);
  return {scaleX,scaleY,offsetY};
}
