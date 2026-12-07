import assert from 'node:assert/strict';
import test from 'node:test';
import { paintShore } from '../src/island-shore.js';

test('shore paths survive camera motion and refresh on a different viewport height', () => {
  let pathCount = 0;
  globalThis.Path2D = class {
    constructor() { pathCount++; }
    moveTo() {}
    lineTo() {}
    quadraticCurveTo() {}
    closePath() {}
    rect() {}
  };
  try {
    const offsets = [];
    const ctx = {
      save() {}, restore() {}, fill() {}, stroke() {}, clip() {},
      translate(...args) { offsets.push(args); },
    };
    const land = [{from: 31, to: 101, y: 0}, {from: 101, to: 290, y: -26}];
    paintShore(ctx, land, 0, 540, 410);
    const initial = pathCount;
    assert.ok(initial > 0);
    paintShore(ctx, [...land], 53.4, 540, 410);
    assert.equal(pathCount, initial);
    assert.deepEqual(offsets[1], [31 - 53.4, 410]);
    paintShore(ctx, land, 53.4, 880, 660);
    assert.equal(pathCount, initial * 2);
  } finally {
    delete globalThis.Path2D;
  }
});
