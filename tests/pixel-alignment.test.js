import test from 'node:test';
import assert from 'node:assert/strict';
import { drawChar, snapAnchor } from '../js/game/chars.js';
import { loadImages } from '../js/game/art.js';
import { drawMonsterSprite, loadSheet, releaseSheet } from '../js/game/sprites.js';

test('the foot anchor lands on the nearest backing pixel even after pan and zoom', () => {
  for (const scale of [1, 1.25, 1.5, 2, 3]) {
    for (const sign of [1, -1]) {
      const t = { a: sign * scale, b: 0, c: 0, d: scale, e: 0.4, f: -1.75 };
      const ctx = { getTransform: () => t };
      for (let i = -5; i <= 5; i++) {
        const x = i + 0.35, y = 70 + i;
        const [u, v] = snapAnchor(ctx, x, y);
        assert.ok(Math.abs(u * t.a + t.e - Math.round(x * t.a + t.e)) < 1e-8);
        assert.ok(Math.abs(v * t.d + t.f - Math.round(y * t.d + t.f)) < 1e-8);
      }
    }
  }
  assert.deepEqual(snapAnchor({}, 5.4, 2.6), [5, 3]);
  assert.deepEqual(snapAnchor({ getTransform: () => ({ b: 1 }) }, 5.4, 2.6), [5.4, 2.6]);
});

test('live attacks and shield bash are aligned after the lunge without stretching or rotating the pose', async () => {
  globalThis.Image = class {
    set src(url) { this.height = 1280; queueMicrotask(() => this.onload()); }
  };
  await loadImages(['chars/knight/normal.webp', 'chars/knight/skill.webp']);
  const anchors = [];
  let draws = 0;
  const ctx = {
    save() {}, restore() {},
    getTransform: () => ({ a: 1.25, d: 1.25, b: 0, c: 0, e: 0, f: 0 }),
    translate(x, y) {
      assert.ok(Number.isInteger(x * 1.25) && Number.isInteger(y * 1.25));
      anchors.push(x);
    },
    drawImage(...args) { assert.deepEqual(args.slice(-2), [160, 160]); draws++; }
  };
  for (const name of ['normal', 'motion_invoke', 'shield_bash']) {
    for (const t of [0, .12, .24, .36, .48]) {
      assert.ok(drawChar(ctx, 48.2, 76.3, { sprite: 'knight', facing: { x: 1, y: 0 }, act: { name, t } }));
    }
  }
  assert.equal(draws, 15);
  assert.equal(anchors.length, draws);
  assert.ok(new Set(anchors).size > 1);
});

test('monsters use the same physical pixel grid as players at fractional scale', t => {
  const original = globalThis.Image;
  globalThis.Image = class {
    set src(url) { if (url) { this.width = 3072; this.onload(); } }
  };
  const sheet = 'pixel-grid-test';
  t.after(() => {
    releaseSheet(sheet);
    if (original === undefined) delete globalThis.Image;
    else globalThis.Image = original;
  });
  loadSheet(sheet);
  const def = { family: 'quadruped', size: 1, art: { sheet, row: 0, bodyHeight: 160, centerX: 192, footY: 340 } };
  const anchors = [];
  const ctx = {
    save() {}, restore() {}, scale() {},
    getTransform: () => ({ a: 1.25, d: 1.25, b: 0, c: 0, e: 0, f: 0 }),
    translate(x, y) { anchors.push([x * 1.25, y * 1.25]); },
    drawImage() { assert.equal(this.imageSmoothingEnabled, false); }
  };
  for (let x = 0; x < 5; x++) {
    drawMonsterSprite(ctx, x, 64, { facing: { x: -1, y: 0 } }, def, 14, 0);
  }
  assert.deepEqual(anchors, [[0, 80], [1, 80], [3, 80], [4, 80], [5, 80]]);
});
