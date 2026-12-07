import {CROUCH_SECONDS,LANE_WIDTH,POWER_SECONDS,RUN_CYCLE_METERS,powerHop} from './run.mjs';

export const CELL_WIDTH = 192;
export const CELL_HEIGHT = 240;
export const ATLAS_COLUMNS = 10;
export const FOOT_ANCHOR = 201 / CELL_HEIGHT;
export const TUNA = 60;
export const TREAT = 61;
export const ATLAS_FRAMES = 74;
export const REAR_IDLE_FRAME = 48;

const RUN_FRAMES = 24;
const JUMP_START = REAR_IDLE_FRAME;
const JUMP_END = 56;
const CROUCH_HOLD = 57;
const CROUCH_ENTER = [70,71,62,63,64,65];
const CROUCH_RISE = [66,67,68,69,72,73];
const CROUCH_TRANSITION_TIME = .126;
const BANK_LEFT = 58;
const BANK_RIGHT = 59;
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));

export function spritePose(run,time,playing) {
  const phase=playing ? run.distance/RUN_CYCLE_METERS : .25;
  const cycle=Math.floor(phase*RUN_FRAMES+.5)%RUN_FRAMES;
  const laneError=(run.deckLane??run.lane)*LANE_WIDTH-run.x;
  const airborne=run.y>.037 || run.vy>.15;
  const crouching=!airborne && run.crouch>0;
  const powered=run.power>0;
  const hop=playing && powered && !airborne && !crouching ? powerHop(run.power) : 0;
  const changingLanes=Math.abs(laneError)>.54;
  let frame=cycle;
  if (airborne) {
    const jumpProgress=clamp((7.4-run.vy)/14.8,0,1);
    frame=JUMP_START+Math.round(jumpProgress*(JUMP_END-JUMP_START));
  } else if (crouching) {
    const enterFrame=Math.floor((CROUCH_SECONDS-run.crouch)/CROUCH_TRANSITION_TIME*CROUCH_ENTER.length);
    frame=CROUCH_ENTER[Math.max(0,enterFrame)] ?? CROUCH_HOLD;
  }
  else if (powered) frame=RUN_FRAMES+cycle;
  else if (changingLanes) frame=laneError<0 ? BANK_LEFT : BANK_RIGHT;
  const steps=phase*2;
  const stepAge=steps-Math.floor(steps);
  const dust=playing && run.distance>.14 && !airborne && !crouching && hop<.07 && stepAge<.56
    ? {side:Math.floor(steps)%2 ? 1:-1,age:stepAge/.56}
    : null;
  return {
    frame,dust,airborne,crouching,
    lift:airborne || crouching ? 0 : playing ? hop+(powered?.024:.009)*(1-Math.cos(phase*Math.PI*4)) : Math.sin(time*2.3)*.012,
    tilt:airborne ? clamp(laneError*.038,-.06,.06) : crouching ? 0 : clamp(laneError*.042,-.08,.08),
    energized:powered && POWER_SECONDS-run.power<.36,
  };
}

export function createSpriteAnimator() {
  let lastTime,wasAirborne,wasCrouching,landedAt,risingAt,tilt;
  function reset(){
    lastTime=null;
    landedAt=-Infinity;
    risingAt=-Infinity;
    wasAirborne=false;
    wasCrouching=false;
    tilt=0;
  }
  reset();
  function sample(run,time,playing){
    const pose=spritePose(run,time,playing);
    if (playing && !pose.airborne && wasAirborne) landedAt=time;
    if (pose.airborne || pose.crouching || !playing) risingAt=-Infinity;
    else if (wasCrouching) risingAt=time;
    wasAirborne=pose.airborne;
    wasCrouching=pose.crouching;
    const risingTime=time-risingAt;
    const rising=risingTime<CROUCH_TRANSITION_TIME;
    if(rising) {
      pose.frame=CROUCH_RISE[Math.floor(risingTime/CROUCH_TRANSITION_TIME*CROUCH_RISE.length)];
      pose.dust=null;
      pose.lift=0;
      pose.tilt=0;
    }
    const delta=lastTime===null?0:clamp(time-lastTime,0,.12);
    lastTime=time;
    tilt+=(pose.tilt-tilt)*(1-Math.exp(-delta*22));
    const decay=clamp((time-landedAt)/.11,0,1);
    const squash=playing && !pose.airborne && !pose.crouching && !rising ? .09*Math.sin(decay*Math.PI) : 0;
    return {...pose,tilt:pose.crouching?0:tilt,heightScale:1-squash+(pose.energized?pose.lift*.13:0)};
  }
  return {sample,reset};
}

export function drawAtlas(ctx,atlas,frame,x,y,w,h,columns=ATLAS_COLUMNS) {
  ctx.drawImage(atlas,(frame%columns)*CELL_WIDTH,Math.floor(frame/columns)*CELL_HEIGHT,CELL_WIDTH,CELL_HEIGHT,x,y,w,h);
}
