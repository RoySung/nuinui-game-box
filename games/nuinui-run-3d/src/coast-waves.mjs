import {COAST_WIDTH,SHORE_SECTION,shoreline} from './coast-art.mjs';
import {coastRandom} from './coast-weather.mjs';

export const WAVE_SAMPLES=9;

export function shoreWaves(section) {
  return [-1,1].flatMap(side=>[0,1].map(index=>{
    const seed=section*59+side*13+index*7;
    return {
      side,
      distance:section*SHORE_SECTION+index*4+.6+coastRandom(seed)*1.5,
      length:2.3+coastRandom(seed+1)*2.35,
      phase:coastRandom(seed+2),
      period:3.0+coastRandom(seed+3)*1.5,
    };
  }));
}

export function shoreWaveState(wave,time,mist){
  const age=(time/wave.period+wave.phase)%1;
  const advance=age*age*(3-2*age);
  const foam=Math.min(1,age/.32)*Math.min(1,(1-age)/.34);
  return {advance,alpha:foam*(.54-mist*.24)};
}

export function shoreWavePoint(wave,state,t){
  const distance=wave.distance+(t-.5)*wave.length*(.83+state.advance*.28);
  const taper=Math.sin(Math.PI*t);
  const face=(1-state.advance)*(.75+.20*(1-taper));
  const x=wave.side*(COAST_WIDTH+shoreline(distance,wave.side)+.10+face);
  return {x,distance,width:(.035+state.advance*.058)*taper,taper};
}

export function openWaterRipple(section,side,time){
  const seed=section*37+side*11;
  return {
    x:side*(7.3+coastRandom(seed)*5.0+.12*Math.sin(time*.52+seed)),
    distance:section*SHORE_SECTION+2.7+coastRandom(seed+1)*2.8,
    width:.37+coastRandom(seed+2)*.68,
    brightness:.67+.33*Math.sin(time*.42+seed)**2,
  };
}
