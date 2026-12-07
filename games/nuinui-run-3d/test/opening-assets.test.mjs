import assert from 'node:assert/strict';
import test from 'node:test';
import {stat} from 'node:fs/promises';
import {loadOpeningAssets} from '../src/opening-assets.mjs';

test('opening waits for foreground decoding and reserves the last step for the first frame',async t=>{
  const originalImage=globalThis.Image;
  t.after(()=>{globalThis.Image=originalImage;});
  globalThis.Image=class {
    naturalWidth=128;
    decode(){return stat(new URL(this.src));}
  };
  let finishForeground;
  const foreground={naturalWidth:128,decode:()=>new Promise(resolve=>{finishForeground=resolve;})};
  const progress=[];
  const pending=loadOpeningAssets([foreground],(...step)=>progress.push(step));
  assert.deepEqual(progress,[[0,10]]);
  let ready=false;
  pending.then(()=>{ready=true;});
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(ready,false);
  finishForeground();
  const assets=await pending;
  assert.equal(Object.keys(assets).length,8);
  assert.deepEqual(progress,Array.from({length:10},(_,index)=>[index,10]));

  await assert.rejects(loadOpeningAssets([{naturalWidth:0,decode:async()=>{}}],()=>{}),/no pixels/);
});
