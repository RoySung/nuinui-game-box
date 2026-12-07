import test from 'node:test';
import assert from 'node:assert/strict';
import {entryJump,ENTRY_SECONDS,ENTRY_VIEWS} from '../src/entry-jump.mjs';

test('the entry jump shows every angle before landing facing down the track',()=>{
  const views=new Set();
  for(let step=0;step<=120;step++) {
    views.add(entryJump(ENTRY_SECONDS*step/120).frame);
  }
  assert.deepEqual([...views],Array.from({length:ENTRY_VIEWS},(_,index)=>index));
  const apex=entryJump(ENTRY_SECONDS/2);
  assert.equal(apex.frame,ENTRY_VIEWS/2);
  assert.equal(apex.height,3.1);
  assert.equal(apex.velocity,0);
  assert.equal(entryJump(ENTRY_SECONDS/2,3.6).height,3.6);
  const landing=entryJump(ENTRY_SECONDS);
  assert.equal(landing.yaw,2*Math.PI);
  assert.equal(landing.height,0);
  assert.equal(Math.abs(landing.depth),0);
  assert.equal(landing.frame,0);
});

test('the poised pose advances forward to the same apex and landing',()=>{
  for(const start of [.085,.195]) {
    const poised=entryJump(0,undefined,start);
    assert.ok(poised.height>0 && poised.depth>entryJump(0).depth);
    assert.equal(poised.frame,0);
    const firstStep=entryJump(.016,undefined,start);
    assert.ok(firstStep.height>poised.height && firstStep.depth>poised.depth);
    assert.deepEqual(entryJump(ENTRY_SECONDS/2,undefined,start),entryJump(ENTRY_SECONDS/2));
    assert.deepEqual(entryJump(ENTRY_SECONDS,undefined,start),entryJump(ENTRY_SECONDS));
  }
});

test('the opening head sway alternates and fades away as the cat takes off',()=>{
  const rise=entryJump(0,undefined,.085,.625);
  const fall=entryJump(0,undefined,.085,1.875);
  assert.ok(rise.roll>0 && fall.roll<0);
  assert.equal(rise.height,fall.height);
  assert.ok(entryJump(.035,undefined,.085,.625).roll<rise.roll);
  assert.deepEqual(entryJump(.18,undefined,.085,.625),entryJump(.18,undefined,.085));
});
