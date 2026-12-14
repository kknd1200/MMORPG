import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import '../js/data/maps.js';
import { MONSTERS } from '../js/data/monsters.js';
import { ROSTER } from '../js/data/rebirth-roster.js';
import { monsterArt } from '../js/data/monster-art.js';
import { drawMonsterSprite, loadSheet, releaseSheet, sheetCellPx, sheetStats } from '../js/game/sprites.js';

test('all directional monster sheets are used by the roster and have whole 128px cells', () => {
  const files = new Set();
  for (const src of ROSTER) {
    const art = monsterArt(src);
    if (art === src.art) continue;
    assert.equal(art.attackMs, src.art.attackMs);
    assert.equal(art.skillMs, src.art.skillMs);
    assert.ok(art.bodyHeight > 0 && art.bodyWidth > 0);
    assert.equal(art.centerX, 64);
    assert.equal(art.footY, 120);
    files.add(art.sheet + '.webp');
  }
  for (const def of Object.values(MONSTERS)) {
    const src = ROSTER.find(r => r.id === def.rosterId);
    assert.deepEqual(def.art, monsterArt(src));
    assert.equal(def.family, src.family);
    assert.equal(def.name, src.name);
  }
  const dir = new URL('../assets/mon15/', import.meta.url);
  assert.deepEqual(files, new Set(readdirSync(dir).filter(f => f.endsWith('.webp')).map(f => 'mon15/' + f)));
  for (const file of files) {
    const data = readFileSync(new URL('../' + file, dir));
    assert.equal(data.toString('ascii', 8, 16), 'WEBPVP8X', file);
    assert.equal(data.readUIntLE(24, 3) + 1, 1920, file);
    assert.ok([1920, 2560].includes(data.readUIntLE(27, 3) + 1), file);
  }
});

test('both atlas layouts draw one intact frame in eight directions, with a fixed foot point', t => {
  const original = globalThis.Image;
  const names = new Set();
  t.after(() => {
    for (const name of names) releaseSheet(name);
    if (original === undefined) delete globalThis.Image;
    else globalThis.Image = original;
  });
  for (const actions of [3, 4]) {
    const name = 'mon15/test' + actions;
    const art = { sheet: name, centerX: 64, footY: 120, bodyHeight: 58 };
    const def = { art, family: 'quadruped', size: 1 };
    globalThis.Image = class {
      set src(url) {
        if (!url) return;
        assert.ok(url.endsWith('/assets/' + name + '.webp'));
        this.width = 1920;
        this.height = actions * 5 * 128;
        this.onload();
      }
    };
    names.add(name);
    loadSheet(name);
    assert.equal(sheetCellPx(def), 128);
    assert.equal(sheetStats().loaded, 1);
    const directions = [[0,1], [1,1], [1,0], [1,-1], [0,-1], [-1,-1], [-1,0], [-1,1]];
    for (const [dir, [x, y]] of directions.entries()) {
      for (let i = 0; i < 15; i++) {
        const phase = (i + 0.25) / 15;
        for (const [action, state, time] of [
          [0, {}, (i + 0.25) / 11.25],
          [1, { hurtTime: 0 }, (i + 0.25) / 22.5],
          [2, { animKind: 'attack', attackAnim: 1 - phase, animDur: 1 }, 0],
          [2, { animKind: 'skill', attackAnim: 1 - phase, animDur: 1 }, 0],
          [actions === 4 ? 3 : 0, { walkWeight: 1, walkPhase: phase * 2 * Math.PI }, 0],
        ]) {
          let calls = 0;
          const ctx = {
            save() {}, restore() {},
            getTransform: () => ({ a: 1.25, d: 1.25, b: 0, c: 0, e: 0, f: 0 }),
            translate(dx, dy) { assert.deepEqual([dx * 1.25, dy * 1.25], [6, 80]); },
            scale(sx, sy) { assert.deepEqual([sx, sy], [x < 0 ? -1 : 1, 1]); },
            drawImage(_img, ...args) {
              const group = Math.min(dir, 8 - dir);
              assert.equal(this.imageSmoothingEnabled, false);
              assert.deepEqual(args, [i * 128, (group * actions + action) * 128, 128, 128, -64, -120, 128, 128]);
              calls++;
            },
          };
          const m = { id: 0, facing: { x, y }, ...state };
          assert.equal(drawMonsterSprite(ctx, 5, 64, m, def, 12, time), 58);
          assert.equal(calls, 1);
        }
      }
    }
    releaseSheet(name);
    assert.equal(sheetStats().loaded, 0);
  }
});
