export const ENTRY_SECONDS=1.3;
export const ENTRY_VIEWS=12;
export const ENTRY_APEX=3.1;

export function entryJump(elapsed, apex=ENTRY_APEX, start=0, swayTime=null) {
  const flight=Math.min(1,Math.max(0,elapsed/ENTRY_SECONDS));
  // Hold the cat partly in frame before takeoff and converge on the original apex.
  const arc=flight+start*Math.max(0,1-2*flight)**2;
  const turning=Math.min(1,Math.max(0,(flight-.12)/.77));
  // Ease away from the rear view and let the camera-facing pose read at the apex.
  const turn=turning-.53*Math.sin(4*Math.PI*turning)/(4*Math.PI);
  const settle=Math.min(1,Math.max(0,elapsed/.18));
  const sway=(1-settle*settle*(3-2*settle))*(swayTime===null?0:1);
  const phase=(swayTime??0)*2*Math.PI/2.5;
  return {
    depth:-7.6*(1-arc)**1.42,
    height:4*apex*arc*(1-arc)+.026*sway*Math.sin(phase)**2,
    velocity:4*apex*(1-2*arc)/ENTRY_SECONDS,
    yaw:turn*2*Math.PI,
    roll:.16*Math.sin(turn*2*Math.PI)*Math.sin(Math.PI*flight)+.076*sway*Math.sin(phase),
    frame:Math.round(turn*ENTRY_VIEWS)%ENTRY_VIEWS,
  };
}

export const RESTART_SECONDS=.9;

export function restartJump(elapsed, startHeight) {
  const flight=Math.min(1,Math.max(0,elapsed/RESTART_SECONDS));
  const turn=8+4*flight;
  const rise=2.15;
  return {
    depth:-1.65*(1-flight)**1.3,
    height:startHeight*(1-flight)+4*rise*flight*(1-flight),
    velocity:(-startHeight+4*rise*(1-2*flight))/RESTART_SECONDS,
    yaw:turn/ENTRY_VIEWS*2*Math.PI,
    roll:-.13*Math.sin(Math.PI*flight),
    frame:Math.round(turn)%ENTRY_VIEWS,
  };
}
