export function createFrameLoop({ advance, draw, isActive, request, cancel }) {
  let pending = null;
  let lastTime;
  let dirty = false;
  let suspended = false;

  function wake() {
    if (!suspended && pending === null && (dirty || isActive())) pending = request(frame);
  }

  function frame(timestamp) {
    pending = null;
    const delta = lastTime === undefined ? 0 : Math.min(.05, (timestamp - lastTime) / 1000);
    lastTime = timestamp;
    const changed = advance(delta);
    if (dirty || changed) {
      dirty = false;
      draw();
    }
    if (!isActive()) lastTime = undefined;
    wake();
  }

  return {
    wake,
    invalidate() {
      dirty = true;
      wake();
    },
    setSuspended(value) {
      suspended = value;
      lastTime = undefined;
      if (value && pending !== null) {
        cancel(pending);
        pending = null;
      }
      wake();
    },
  };
}
