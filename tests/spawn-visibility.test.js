import test from 'node:test';
import assert from 'node:assert/strict';
import { MAPS, START_MAP } from '../js/data/maps.js';
import { World } from '../js/game/world.js';
import { HW, HH, propSprite } from '../js/game/terrain.js';

test('the starter village spawn is reachable and clear of foreground buildings', (t) => {
  const world = new World(MAPS[START_MAP]);
  const { x, y } = world.spawn;
  assert.equal(world.blocked(x, y, 0.3), false);
  assert.equal(world.portalAt(x, y), null);
  for (const spot of Object.values(world.spots)) assert.ok(world.reachable(spot));
  for (const npc of world.npcs) assert.ok(Math.hypot(x - npc.x, y - npc.y) > 1);

  // Use the real building bounds and isometric anchors without a browser canvas.
  const ctx = new Proxy({}, { get: () => () => ctx });
  const prior = globalThis.document;
  globalThis.document = { createElement: () => ({ getContext: () => ctx }) };
  t.after(() => {
    if (prior === undefined) delete globalThis.document;
    else globalThis.document = prior;
  });
  for (const prop of world.props) {
    const dx = prop.x0 + prop.w / 2 - x, dy = prop.y0 + prop.h / 2 - y;
    if (dx + dy <= 0) continue;
    const s = propSprite(prop);
    const left = (dx - dy) * HW - s.ax, top = (dx + dy) * HH - s.ay;
    assert.ok(left >= 32 || left + s.w <= -32 || top >= 6 || top + s.h <= -72,
      `${prop.kind} overlaps the starter character`);
  }
});
