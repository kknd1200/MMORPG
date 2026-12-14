import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ROSTER } from '../js/data/rebirth-roster.js';
import { MONSTER_EFFECTS, MONSTER_MOVES } from '../js/data/monster-effects.js';
import { fxSheet } from '../js/game/art.js';
import { drawEffect } from '../js/game/effects.js';
import { Game } from '../js/game/game.js';

test('300 monster attacks and 360 active slots resolve to the same art for equivalent moves', () => {
  const byMove = new Map();
  const game = Object.create(Game.prototype);
  const actor = { x: 1, y: 2 }, target = { x: 5, y: 4 };
  let slots = 0;
  assert.equal(Object.keys(MONSTER_MOVES).length, ROSTER.length);
  for (const src of ROSTER) {
    const { id, active, style } = src;
    const projectile = style === 'ranged' ? 'arrow' : style === 'magic' ? 'bolt' : null;
    const def = { rosterId: id, active, projectile };
    const indices = MONSTER_MOVES[id];
    assert.equal(indices.length, 1 + active.length);
    for (const [slot, index] of indices.entries()) {
      const sk = active[slot - 1];
      const name = sk?.name || src.basic;
      if (byMove.has(name)) assert.equal(byMove.get(name), index);
      byMove.set(name, index);
      game.effects = [];
      game.monsterEffect(actor, def, target, sk, '#ffa');
      const hit = game.effects.at(-1);
      assert.equal(hit.key, 'mob' + index);
      const fx = MONSTER_EFFECTS[hit.key];
      assert.ok(fx);
      assert.equal(hit.follow, fx.self ? actor : target);
      if (fx.travel || (projectile && !fx.self)) {
        const flight = game.effects[0];
        assert.equal(flight.type, 'proj');
        assert.ok(MONSTER_EFFECTS[flight.sheet].travel);
        assert.equal(-hit.t, flight.life);
      } else {
        assert.equal(game.effects.length, 1);
      }
      slots++;
    }
  }
  assert.equal(slots, 660);
  assert.equal(byMove.size, 46);
  assert.equal(new Set(byMove.values()).size, Object.keys(MONSTER_EFFECTS).length);
});

test('both monster atlases draw all effects in 8 directions with 8 bounded frames', () => {
  const sizes = new Map();
  for (const [key, fx] of Object.entries(MONSTER_EFFECTS)) {
    const path = fxSheet(key);
    if (!sizes.has(path)) {
      const buf = readFileSync(new URL(`../assets/${path}`, import.meta.url));
      assert.equal(buf.toString('ascii', 8, 16), 'WEBPVP8X');
      sizes.set(path, [buf.readUIntLE(24, 3) + 1, buf.readUIntLE(27, 3) + 1]);
    }
    const [width, height] = sizes.get(path);
    for (let dir = 0; dir < 8; dir++) {
      let visible = 0;
      for (let i = 0; i < 8; i++) {
        const expected = fx.rows[Math.min(dir, 8 - dir)][i];
        let mirrored = false, draws = 0;
        const ctx = {
          scale(x) { mirrored = x < 0; },
          drawImage(im, ...rect) {
            const [x, y, w, h, dx, dy, dw, dh] = rect;
            assert.deepEqual([x,y,w,h], expected.slice(0, 4));
            assert.equal(mirrored, dir > 0 && dir < 4);
            assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && x+w <= width && y+h <= height);
            assert.ok(Number.isFinite(dx + dy) && dw > 0 && dh > 0 && dw <= 123 && dh <= 123);
            draws++;
          },
        };
        const type = i < fx.travel ? 'proj' : 'sheet';
        const life = type === 'proj' ? fx.travel : 8 - fx.travel;
        const t = (type === 'proj' ? i : i - fx.travel) + .5;
        drawEffect(ctx, {}, key, { type, t, life }, (dir - 6) * Math.PI / 4);
        assert.equal(draws, expected ? 1 : 0);
        visible += draws;
      }
      assert.ok(visible > 0, key);
    }
  }
  assert.equal(sizes.size, 2);
});
