import {LANE_WIDTH} from './run.mjs';

export const STRIDE = 1.68;
const stance = .48;
const cycleOffsets = [0,.19,.52,.69];
const clamp = (value, min, max) => Math.max(min, Math.min(max,value));
const mix = (a,b,t) => a+(b-a)*t;
const smooth = t => t*t*(3-2*t);

export function kittenMotion() {
  return {crouch:0,lean:0,rear:0,tail:0,puff:0,landing:0,air:0};
}

export function sampleKitten(motion, run, delta, time, playing) {
  const air = run.y>.045 || run.vy>.15;
  const phase = playing ? run.distance / STRIDE : 0;
  const damp = (value,target,rate) => mix(value,target,1-Math.exp(-delta*rate));
  motion.crouch = damp(motion.crouch,Number(run.crouch>0 && !air),37);
  motion.lean = damp(motion.lean,clamp((run.x-(run.deckLane??run.lane)*LANE_WIDTH)*.27,-.25,.25),17);
  motion.rear = damp(motion.rear, clamp((run.x-(run.deckLane??run.lane)*LANE_WIDTH)*.23,-.24,.24),9);
  motion.tail = damp(motion.tail, clamp((run.x-(run.deckLane??run.lane)*LANE_WIDTH)*.45,-.45,.45),5);
  motion.puff = damp(motion.puff,Number(run.power>0),8);
  if (motion.air && !air && playing) motion.landing = .085;
  motion.air = air;
  motion.landing *= Math.exp(-delta*13);
  const wave = Math.sin(phase*2*Math.PI);
  const rise = playing && !air ? (.023-.022*Math.cos(phase*4*Math.PI))*(1-motion.crouch*.7) : .012*Math.sin(time*2.2);
  const height = rise-motion.crouch*.24-motion.landing;
  const pitch = air ? clamp(run.vy*.034,-.24,.27) : wave*.045-motion.crouch*.095;
  const strideFeet = cycleOffsets.map((offset,index)=>{
    const u = ((phase+offset)%1+1)%1;
    const hind = index>=2;
    const base = (hind?.43:-.51)+(hind?0:-.105*motion.crouch);
    const span = STRIDE*stance;
    const swing = (u-stance)/(1-stance);
    // During stance the paw moves backward at exactly the world's forward speed.
    const z = !playing ? base : base + (u<stance ? u*STRIDE-span/2 : mix(span/2,-span/2,smooth(swing)));
    const lift = !playing || u<stance ? 0 : Math.sin(swing*Math.PI)**1.4*(hind?.165:.18);
    const airReach = clamp(run.vy*.055,-.43,.43);
    return {
      x:(index%2?1:-1)*(hind?.305:.275),
      y:air ? (hind?.215:.235)+Math.max(0,hind ? -airReach : airReach)*.22 : lift*(1-motion.crouch*.62),
      z:air ? base+(hind?.10:-.12)+airReach*(hind?1:-1) : z,
    };
  });
  return {height,pitch,feet:strideFeet,phase,lean:motion.lean,crouch:motion.crouch,puff:motion.puff,tail:motion.tail,rear:motion.rear,air};
}
