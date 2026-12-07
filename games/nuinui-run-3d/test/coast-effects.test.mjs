import assert from 'node:assert/strict';
import test from 'node:test';
import {coastEffects,renderCoastEffect} from '../src/coast-effects.mjs';

test('all game sounds render with headroom and smooth endpoints at common sample rates',()=>{
  for (const rate of [44100,48000]) {
    const events=['jump','bounce','tuna','crash','finish','treat','smash','boostWarning','boostEnd'];
    for (const event of events) {
      const samples=renderCoastEffect(event,rate);
      const peak=samples.reduce((max,value)=>Math.max(max,Math.abs(value)),0);
      assert.ok(peak>.02 && peak<.3,event);
      assert.equal(samples[0],0);
      assert.ok(Math.abs(samples.at(-1))<.001,event);
    }
    assert.notDeepEqual(renderCoastEffect('tuna',rate,0),renderCoastEffect('tuna',rate,1));
  }
});

test('pickup variations use cached buffers and never loop',()=>{
  const sources=[];
  let buffers=0;
  const play=coastEffects({
    sampleRate:48000,
    destination:{},
    createBuffer(){
      buffers++;
      return {copyToChannel(){}};
    },
    createBufferSource(){
      return {connect(){},start(){sources.push(this);}};
    },
  });
  for (let i=0;i<5;i++) play('tuna');
  assert.equal(buffers,4);
  assert.equal(sources.length,5);
  assert.equal(sources[0].buffer,sources[4].buffer);
  assert.ok(sources.every(source=>!source.loop));
});
