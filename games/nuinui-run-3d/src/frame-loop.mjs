export function frameLoop(draw, request = requestAnimationFrame, cancel = cancelAnimationFrame) {
  let pending=null, animating=false, available=true;

  function invalidate() {
    if (available && pending===null) pending=request(frame);
  }

  function frame(time) {
    draw(time);
    pending=null;
    if (animating) invalidate();
  }

  function setAnimating(value) {
    animating=value;
    if (animating) invalidate();
  }

  function setAvailable(value) {
    if (available===value) return;
    available=value;
    if (available) {
      invalidate();
    } else if (pending!==null) {
      cancel(pending);
      pending=null;
    }
  }

  return {invalidate,setAnimating,setAvailable};
}
