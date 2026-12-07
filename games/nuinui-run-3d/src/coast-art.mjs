import {coastRandom} from './coast-weather.mjs';

export const COAST_CELL_W=384;
export const COAST_CELL_H=256;
export const COAST_ANCHOR=249/COAST_CELL_H;
export const LIGHTHOUSE=4;
export const ISLET=5;
export const CLOUD=6;
export const SHORE_SECTION=8;
export const COAST_WIDTH=5.18;
export const COAST_TILE_METERS=48;

export function drawCoastArt(ctx,image,frame,x,y,width,flip=false,height=width*COAST_CELL_H/COAST_CELL_W) {
  ctx.save();
  ctx.translate(x,y);
  if(flip) ctx.scale(-1,1);
  ctx.drawImage(image,(frame%4)*COAST_CELL_W,Math.floor(frame/4)*COAST_CELL_H,
    COAST_CELL_W,COAST_CELL_H,-width/2,-height*COAST_ANCHOR,width,height);
  ctx.restore();
}

export function shoreline(distance,side) {
  return .24*Math.sin(distance*.21+side*2.2)+.12*Math.sin(distance*.48+side*5);
}

export function shoreDetails(section,side) {
  const seed=section*31+side*17;
  const distance=section*SHORE_SECTION+.55+coastRandom(seed)*6.1;
  const x=4.48+shoreline(distance,side)*.60+coastRandom(seed+1)*.30;
  const type=Math.floor(coastRandom(seed+2)*4);
  const width=.82+coastRandom(seed+3)*.88;
  const flip=coastRandom(seed+4)>.5;
  const main={type,x:x*side,distance,width,flip};
  if(coastRandom(seed+5)<.24) return [];
  if(coastRandom(seed+5)<.52) return [main];
  return [main,{type:2,x:(x-.25)*side,distance:distance+.92,width:.56,flip:!flip}];
}
