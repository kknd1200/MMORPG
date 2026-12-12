import test from 'node:test';
import assert from 'node:assert/strict';
import { advanceGait } from '../js/game/locomotion.js';
import { drawQuadrupedFrame } from '../js/game/quadruped-motion.js';

test('projected heading does not flicker while crossing the vertical dead zone', () => {
  const monster = { type: 'f1/GEAR-01-04', facing: { x: 0, y: 1 } };
  advanceGait(monster, 0, 1);
  assert.equal(monster.spriteFacing, -1);
  for (const dx of [0.01, -0.04, 0.02, -0.01]) {
    monster.facing = { x: 0.7 + dx, y: 0.7 };
    advanceGait(monster, 0.1, 1);
    assert.equal({ ...monster }.spriteFacing, -1);
  }
  monster.facing = { x: 1, y: 0 };
  advanceGait(monster, 0.1, 1);
  assert.equal(monster.spriteFacing, 1);
});

const cell = 96;
const def = { family: 'quadruped', art: { row: 3, centerX: 192, footY: 344, bodyHeight: 160, bodyWidth: 200 } };
const ctx = (drawImage) => ({ drawImage, save() {}, restore() {}, scale() {} });
const state = frame => ({ walkPhase: (frame + .1) * Math.PI / 4, walkWeight: 1 });

test('a solid paw stays connected and grounded through all eight cached frames', t => {
  // Simulate overlapping paws. The former four-slice method opened two gaps.
  const data = new Uint8ClampedArray(cell * cell * 4);
  for (let y = 46; y < 86; y++) {
    for (let x = 23; x < 73; x++) {
      if (x >= 48 && y >= 84) continue; // higher rear foot
      data[(y * cell + x) * 4 + 3] = 255;
    }
  }
  const frames = [];
  let reads = 0;
  const painter = {
    drawImage(_src, sx, sy) { assert.equal(sx, 3 * cell); assert.equal(sy, 3 * cell); },
    getImageData() { reads++; return { data }; },
    createImageData(w, h) { return { data: new Uint8ClampedArray(w * h * 4) }; },
    putImageData(image) { frames.push(image.data.slice()); },
  };
  const original = globalThis.document;
  t.after(() => { if (original === undefined) delete globalThis.document; else globalThis.document = original; });
  globalThis.document = { createElement: () => ({ getContext: () => painter }) };
  const sheet = { cell, src: {} };
  const calls = [];
  const context = ctx((...args) => calls.push(args));
  for (let i = 0; i < 8; i++) drawQuadrupedFrame(context, sheet, def, state(i), 0, 40);
  assert.equal(reads, 1);
  assert.equal(calls.length, 8);
  assert.equal(frames.length, 8);
  const stances = new Set();
  calls.forEach(([, sx, , w, h, , top], i) => {
    assert.equal(sx, i * w);
    const pixels = frames[i];
    let bottom = -1;
    const widths = [];
    for (let y = 0; y < h; y++) {
      let first = -1, last = -1, count = 0;
      for (let x = 0; x < w; x++) {
        if (!pixels[(y * w + x) * 4 + 3]) continue;
        if (first < 0) first = x;
        last = x;
        bottom = y;
        count++;
      }
      if (!count) continue;
      assert.equal(last - first + 1, count, 'no transparent cuts inside the paw');
      widths.push(count);
    }
    assert.equal(top + bottom, -1, 'standing contact row remains fixed');
    stances.add(widths.join(','));
  });
  assert.ok(stances.size >= 4, 'movement is visible');
});

test('without image readback the whole ready cell remains visible', () => {
  const sheet = { cell, src: {} };
  const calls = [];
  drawQuadrupedFrame(ctx((...args) => calls.push(args)), sheet, def, state(2), 0, 40);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0].slice(0, 5), [sheet.src, 3 * cell, 3 * cell, cell, cell]);
});
