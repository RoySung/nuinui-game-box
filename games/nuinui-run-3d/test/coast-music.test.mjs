import assert from 'node:assert/strict';
import {setImmediate} from 'node:timers/promises';
import test from 'node:test';
import {coastMusic} from '../src/coast-music.mjs';

function mockAudio() {
  const sources=[];
  const volumes=[];
  const audio={
    currentTime:0,
    createBufferSource() {
      const source={
        connect(node){return node;},
        addEventListener(){},
        start(time,offset){this.startAt={time,offset};},
        stop(time){this.stopAt=time;},
      };
      sources.push(source);
      return source;
    },
    createGain() {
      const node={
        connect(){},
        gain:{setTargetAtTime(level){volumes.push(level);}},
      };
      return node;
    },
  };
  return {audio,sources,volumes};
}

test('the soundtrack keeps one loop and resumes where it paused',async ()=>{
  const {audio,sources,volumes}=mockAudio();
  const setLevel=coastMusic(audio,async()=>({duration:36}));
  setLevel(.25);
  await setImmediate();
  assert.equal(sources.length,1);
  assert.equal(sources[0].loop,true);
  assert.deepEqual(sources[0].startAt,{time:0,offset:0});
  setLevel(.36);
  assert.deepEqual(volumes,[.25,.36]);
  assert.equal(sources.length,1);

  audio.currentTime=40;
  setLevel(0);
  assert.equal(volumes.at(-1),0);
  assert.ok(sources[0].stopAt>40);

  audio.currentTime=45;
  setLevel(.36);
  assert.equal(sources.length,2);
  assert.deepEqual(sources[1].startAt,{time:45,offset:4});
});

test('muting while the soundtrack loads prevents it from starting',async ()=>{
  const {audio,sources}=mockAudio();
  let finishDownload,loadCount=0;
  const setLevel=coastMusic(audio,()=>{
    loadCount++;
    return new Promise(resolve=>{finishDownload=resolve;});
  });
  setLevel(.25);
  setLevel(.36);
  setLevel(0);
  finishDownload({duration:36});
  await setImmediate();
  assert.equal(loadCount,1);
  assert.equal(sources.length,0);

  setLevel(.36);
  assert.equal(loadCount,1);
  assert.equal(sources.length,1);
});

test('a finished boost resets its loop while a pause keeps its position',async ()=>{
  const {audio,sources}=mockAudio();
  const setLevel=coastMusic(audio,async()=>({duration:6}));
  setLevel(.29);
  await setImmediate();
  audio.currentTime=2;
  setLevel(0);
  audio.currentTime=4;
  setLevel(.29);
  assert.equal(sources[1].startAt.offset,2);
  audio.currentTime=6;
  setLevel(0,true);
  audio.currentTime=7;
  setLevel(.29);
  assert.equal(sources[2].startAt.offset,0);
});

test('the boost has a single warning phase and brings back the coast music before it ends',async ()=>{
  const {boostStage,boostMix}=await import('../src/boost-audio.mjs');
  const {POWER_SECONDS,POWER_WARNING_SECONDS,STEP}=await import('../src/run.mjs');
  const stages=[];
  for(let power=POWER_SECONDS;power>-STEP;power-=STEP) {
    const stage=boostStage(power);
    if(stages.at(-1)!==stage) stages.push(stage);
  }
  assert.deepEqual(stages,['rush','warning','return','coast']);
  assert.equal(boostStage(POWER_WARNING_SECONDS),'warning');
  assert.ok(boostMix.return[0]>boostMix.warning[0]);
});
