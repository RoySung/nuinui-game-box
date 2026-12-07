import {LOOKOUT_HALF_LENGTH,LOOKOUT_HALF_WIDTH,lookoutDeckHeight,lookoutSurface} from './lookout.mjs';
import {course,courseLookouts,FINISH,getLookout} from './coast-course.mjs';
import {courseSpeed,JUMP_SPEED,JUMP_GRAVITY,ramp} from './run-physics.mjs';
export {courseSpeed,STEP} from './run-physics.mjs';

export const RUN_CYCLE_METERS = 2.4;
export const LANE_WIDTH = 2.35;
export const CROUCH_SECONDS = .72;
export const POWER_SECONDS = 6;
export const POWER_WARNING_SECONDS = 1.15;
const HIT_RECOVERY_SECONDS = .85;
const FISH_ACCELERATION_SECONDS = .4;

export function fishSpeedBonus(fish) {
  const firstTier=Math.min(10,fish);
  const secondTier=Math.min(15,Math.max(0,fish-10));
  const thirdTier=Math.min(15,Math.max(0,fish-25));
  return (firstTier*22+secondTier*30+thirdTier*34)/1000;
}

const POWER_RAMP_SECONDS = .38;
const POWER_BRAKE_SECONDS = .68;
export function powerRush(remaining) {
  return ramp((POWER_SECONDS-remaining)/POWER_RAMP_SECONDS)*ramp(remaining/POWER_BRAKE_SECONDS);
}

export function powerHop(remaining) {
  const age=POWER_SECONDS-remaining;
  const t=Math.max(0,Math.min(1,age/.36));
  return .19*Math.sin(t*Math.PI)**2;
}

export const reasons = {
  log:{reason:'撞到漂流木了',hint:'靠近時上滑跳過，或先換道',direction:'↑'},
  net:{reason:'碰到曬網架了',hint:'靠近時下滑，從網下穿過',direction:'↓'},
  tunnel:{reason:'碰到貓隧道了',hint:'靠近洞口時下滑，蹲低鑽過去',direction:'↓'},
  crate:{reason:'撞到木箱了',hint:'換道避開，或用肉泥變身撞開',direction:'↔'},
};

export function newRun() {
  return {distance:0, lane:0, x:0, y:0, vy:0, crouch:0, power:0, ground:0, deckId:null, deckLane:null, jumpBuffer:0, fish:0, fishCollected:0, fishBonus:0, fishBonusStart:0, fishRampRemaining:0, recovery:0, used:new Set(), result:null};
}

export function move(run, action) {
  if (action === 'left' || action === 'right') {
    run.lane = Math.max(-1, Math.min(1, run.lane + (action === 'left' ? -1 : 1)));
  }
  if (action === 'jump') {
    if (run.y===0) run.crouch=0;
    run.jumpBuffer=0.13;
  }
  if (action === 'crouch') {
    if (run.y > 0) run.vy = Math.min(run.vy, -9);
    run.crouch = CROUCH_SECONDS;
    run.jumpBuffer = 0;
  }
}

export function advance(run, dt, onEvent = () => {}) {
  if (run.result) return;
  const lastGround=run.ground;
  const lastX=run.x;
  const targetFishBonus=fishSpeedBonus(run.fish);
  run.fishRampRemaining=Math.max(0,run.fishRampRemaining-dt);
  const acceleration=1-run.fishRampRemaining/FISH_ACCELERATION_SECONDS;
  run.fishBonus=run.fishBonusStart+(targetFishBonus-run.fishBonusStart)*acceleration;
  const pace=1+run.fishBonus;
  // Scale jump time with the fish bonus so the same jump still spans the same stretch of track.
  const jumpStep=dt*pace;
  run.distance += courseSpeed(run.distance) * (1+.36*powerRush(run.power)) * jumpStep;
  run.recovery=Math.max(0,run.recovery-dt);
  let deck = getLookout(run.deckId);
  if (deck && run.distance>=deck.distance+LOOKOUT_HALF_LENGTH) deck=null;
  const targetLane=deck?.lane ?? run.lane;
  run.x += (targetLane * LANE_WIDTH - run.x) * Math.min(1, 12 * dt);
  if(!deck){
    for(const lookout of courseLookouts){
      const offset=run.distance-lookout.distance;
      if(Math.abs(offset)>=LOOKOUT_HALF_LENGTH) continue;
      const center=lookout.lane*LANE_WIDTH;
      const lateral=run.x-center;
      const clearance=LOOKOUT_HALF_WIDTH+.31;
      if(Math.abs(lateral)>=clearance) continue;
      const onEntry=offset+LOOKOUT_HALF_LENGTH<.95;
      const above=lastGround+run.y>=lookoutDeckHeight(offset);
      if(Math.abs(lateral)<=LOOKOUT_HALF_WIDTH-.10 && (onEntry || above)){
        deck=lookout;
        break;
      }
      // The raised sides deflect a low approach. Keep the requested lane for the exit.
      if(!onEntry && !above){
        const side=Math.sign(lastX-center)||Math.sign(run.lane-lookout.lane)||1;
        run.x=center+side*clearance;
      }
    }
  }
  run.deckId=deck?.id ?? null;
  run.deckLane=deck?.lane ?? null;
  run.ground=deck?lookoutSurface(run.distance-deck.distance,run.x-deck.lane*LANE_WIDTH):0;
  run.power = Math.max(0, run.power - dt);
  run.crouch = Math.max(0, run.crouch - dt);
  const jumping=run.jumpBuffer>0 && run.y===0 && run.crouch===0;
  if (jumping) {
    run.vy = JUMP_SPEED;
    run.jumpBuffer = 0;
    onEvent('jump');
  }
  run.jumpBuffer = Math.max(0, run.jumpBuffer - dt);
  if (run.y > 0 || run.vy > 0) {
    run.vy -= JUMP_GRAVITY * jumpStep;
    const fromGround=jumping?run.ground:lastGround;
    run.y = Math.max(0, fromGround+run.y+run.vy*jumpStep-run.ground);
    if (!run.y) run.vy = 0;
  }
  for (const item of course) {
    const depth = item.distance - run.distance;
    if (depth > 1.1) break;
    if (depth < -1.1 || run.used.has(item.id) || item.type==='lookout') continue;
    const side = Math.abs(item.lane * LANE_WIDTH - run.x);
    if (item.type === 'tuna' || item.type === 'treat') {
      if (side > .65 || Math.abs(depth) > .55 || (item.deckId && run.deckId!==item.deckId)) continue;
      if (item.airLift === undefined) {
        if (run.y > 1.35) continue;
      } else if (run.y < .35 || Math.abs(depth) > .38 || Math.abs(run.ground+run.y-item.airLift) > .26) {
        continue;
      }
      if (item.type === 'tuna') {
        if (run.fish < 40) {
          run.fishBonusStart=run.fishBonus;
          run.fishRampRemaining=FISH_ACCELERATION_SECONDS;
        }
        run.fish++;
        run.fishCollected++;
      } else run.power = POWER_SECONDS;
      run.used.add(item.id);
      onEvent(item.type, item);
      continue;
    }
    const halfDepth = item.type === 'tunnel' ? .94 : .65;
    if (Math.abs(depth) > halfDepth || side > .87) continue;
    if (item.type === 'mushroom') {
      if (run.y > 0.45) continue;
      run.used.add(item.id);
      run.vy = 9.5;
      run.crouch = 0;
      onEvent('bounce',item);
    } else if (run.power > 0) {
      run.used.add(item.id);
      onEvent('smash',item);
    } else if ((item.type === 'log' && run.y < 0.34) ||
               ((item.type === 'net' || item.type === 'tunnel') && (run.crouch === 0 || run.y > 0.06)) ||
               (item.type === 'crate' && run.y < 1.15)) {
      if (run.recovery>0) continue;
      if (run.fish>0) {
        const lost=run.fish;
        run.fish=0;
        run.fishBonus=0;
        run.fishBonusStart=0;
        run.fishRampRemaining=0;
        run.recovery=HIT_RECOVERY_SECONDS;
        onEvent('spill',item,lost);
      } else {
        run.result=item.type;
        onEvent('crash',item);
      }
      return;
    }
  }
  if (run.distance >= FINISH) run.result = 'finish';
}
