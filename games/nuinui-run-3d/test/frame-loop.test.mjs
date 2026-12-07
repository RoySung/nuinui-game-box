import assert from 'node:assert/strict';
import test from 'node:test';
import {frameLoop} from '../src/frame-loop.mjs';

function simulate(onDraw = ()=>{}) {
  const queued = new Map();
  const frames = [];
  let id=0;
  const loop = frameLoop(time=>{
    frames.push(time);
    onDraw(loop);
  }, callback=>{
    queued.set(++id,callback);
    return id;
  }, handle=>queued.delete(handle));
  function flush(time) {
    for (const [handle,callback] of [...queued]) {
      queued.delete(handle);
      callback(time);
    }
  }
  return {loop,queued,frames,flush};
}

test('a paused screen redraws once when invalidated and resumes a single loop',()=>{
  const {loop,queued,frames,flush} = simulate();
  loop.setAnimating(true);
  flush(0);
  assert.equal(queued.size,1);
  loop.setAnimating(false);
  loop.invalidate();
  flush(16);
  assert.equal(queued.size,0);
  loop.invalidate();
  loop.invalidate();
  flush(32);
  assert.equal(queued.size,0);
  loop.setAnimating(true);
  loop.setAnimating(true);
  flush(48);
  assert.deepEqual(frames,[0,16,32,48]);
  assert.equal(queued.size,1);
});

test('finishing inside a frame leaves no queued redraw',()=>{
  const {loop,queued,frames,flush} = simulate(active=>{
    active.setAnimating(false);
    active.invalidate();
  });
  loop.setAnimating(true);
  flush(0);
  assert.equal(queued.size,0);
  assert.deepEqual(frames,[0]);
});

test('presentation suspends while unavailable and redraws on restoration',()=>{
  const {loop,queued,frames,flush} = simulate();
  loop.setAnimating(true);
  loop.setAvailable(false);
  loop.setAnimating(false);
  loop.invalidate();
  assert.equal(queued.size,0);
  flush(0);
  loop.setAvailable(true);
  flush(16);
  assert.deepEqual(frames,[16]);
  assert.equal(queued.size,0);
});
