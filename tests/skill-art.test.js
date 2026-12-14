import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SKILLS, BASIC_FX } from '../js/data/skills.js';
import { PASSIVES } from '../js/data/passives.js';
import { BASIC_FRAMES } from '../js/data/basic-frames.js';
import { SKILL_SHEETS } from '../js/data/skill-art.js';
import { fxDuration, fxIcon, fxIconPosition, fxSheet, url } from '../js/game/art.js';
import { drawEffect } from '../js/game/effects.js';
import { Game } from '../js/game/game.js';
import { Renderer } from '../js/game/render.js';
import { PLAYER_IMPACT_SECONDS } from '../js/data/skill-motions.js';

function dimensions(path) {
  const buf = readFileSync(new URL(`../assets/${path}`, import.meta.url));
  assert.equal(buf.toString('ascii', 8, 12), 'WEBP');
  if (buf.toString('ascii', 12, 16) === 'VP8L') {
    const size = buf.readUInt32LE(21);
    return [(size & 16383) + 1, ((size >>> 14) & 16383) + 1];
  }
  assert.equal(buf.toString('ascii', 12, 16), 'VP8X');
  return [buf.readUIntLE(24, 3) + 1, buf.readUIntLE(27, 3) + 1];
}

test('all 40 actives and 20 passives have distinct cells within the HUD atlas', () => {
  assert.deepEqual(dimensions(fxIcon()), [16 * 32, 13 * 32]);
  const css = readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');
  assert.match(css, /\.icon\.skill-art\s*\{[^}]*background-size:\s*1600% 1300%/);
  const keys = [...Object.values(SKILLS).map(sk => sk.fx.sheet), ...Object.keys(PASSIVES)];
  const cells = new Set();
  for (const key of keys) {
    const pos = fxIconPosition(key);
    const [cx, cy] = pos.split(' ').map(parseFloat);
    assert.ok(cx >= 0 && cx <= 100 && cy >= 0 && cy <= 100, key);
    cells.add(pos);
  }
  assert.equal(cells.size, 60);
});

const sample = (key, type, progress, angle = 0, overrides = {}) => {
  const life = fxDuration(key);
  let rect = null;
  const ctx = {
    translate() {},
    rotate(a) { assert.ok(Number.isFinite(a)); },
    scale() {},
    drawImage(image, ...args) {
      assert.equal(args.length, 8);
      assert.ok(args.every(Number.isFinite), key);
      rect = args.slice(0, 4);
    },
  };
  drawEffect(ctx, {}, key, { type, t: progress * life, life, ...overrides }, angle);
  return rect;
};

test('every skill and projectile uses the actual WebP grid, including partial last rows', () => {
  const flights = new Set(Object.values(SKILLS).map(sk => sk.proj).filter(Boolean));
  const skills = Object.values(SKILLS).map(sk => sk.fx.sheet);
  assert.equal(new Set(skills.map(fxSheet)).size, 40);
  for (const key of [...skills, ...flights, 'knight_dash', 'level_up']) {
    const { w, h, cols, count } = SKILL_SHEETS[key];
    assert.deepEqual(dimensions(fxSheet(key)), [w * cols, h * Math.ceil(count / cols)], key);
    const type = flights.has(key) ? 'proj' : 'sheet';
    assert.equal(sample(key, type, -0.01), null);
    for (let i = 0; i < count; i++) {
      const expected = [(i % cols) * w, Math.floor(i / cols) * h, w, h];
      assert.deepEqual(sample(key, type, (i + 0.5) / count), expected, key);
    }
    assert.deepEqual(sample(key, type, 1), sample(key, type, 0, 0, { reverse: true }));
  }
  assert.deepEqual(sample('knight_a1', 'sheet', 0, 0, { startFrame: 4 }), [416, 0, 104, 87]);
});

test('all five basic attacks use eight directions and split flight from hit frames', () => {
  assert.equal(Object.keys(BASIC_FX).length, 5);
  for (const { sheet: key, proj } of Object.values(BASIC_FX)) {
    const [width, height] = dimensions(fxSheet(key));
    const { rows, ranged } = BASIC_FRAMES[key];
    assert.equal(ranged, !!proj);
    if (ranged) assert.equal(proj, key);
    assert.equal(rows.length, 8);
    rows.forEach((row, dir) => {
      assert.equal(row.length, 15);
      assert.ok(row[8]);
      const angle = (dir - 6) * Math.PI / 4;
      row.forEach((rect, i) => {
        const flying = ranged && i < 8;
        const k = !ranged ? (i + 0.5) / 15 : flying ? (i + 0.5) / 8 : (i - 8 + 0.5) / 7;
        const source = sample(key, flying ? 'proj' : 'sheet', k, angle);
        assert.deepEqual(source, rect?.slice(0, 4) || null, `${key} row ${dir} frame ${i}`);
        if (!source) return;
        const [x, y, w, h] = source;
        assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= width && y + h <= height);
      });
    });
  }
});

test('a party preloads class sheets and an elemental arrow keeps its shaft over the trail', () => {
  const previous = globalThis.Image;
  const loaded = new Set();
  globalThis.Image = class {
    set src(path) { this.path = path; loaded.add(path); this.onload(); }
  };
  try {
    const game = Object.create(Game.prototype);
    for (const classId of Object.keys(BASIC_FX)) {
      game.preloadUnit({ char: { classId }, ent: { isMerc: classId !== 'knight' } });
    }
    for (const key of [...Object.keys(BASIC_FRAMES), ...Object.keys(SKILL_SHEETS)]) {
      if (key !== 'level_up') assert.ok(loaded.has(url(fxSheet(key))), key);
    }
    const drawn = [];
    const ctx = { save() {}, restore() {}, rotate() {}, translate() {}, drawImage(im) { drawn.push(im.path); } };
    const renderer = Object.assign(Object.create(Renderer.prototype), { ctx, ox: 0, oy: 0 });
    const sheet = SKILLS.venom_arrow.proj;
    renderer.drawEffects({ effects: [{ type: 'proj', t: .15, life: .3, x0: 1, y0: 1, x1: 5, y1: 1, sheet }] });
    assert.deepEqual(drawn, [url(fxSheet(sheet)), url(fxSheet('flight_arrow_steel'))]);
  } finally {
    if (previous === undefined) delete globalThis.Image;
    else globalThis.Image = previous;
  }
});

test('a dash leaves a stationary trail and keeps the separate impact on the combat clock', () => {
  const game = Object.assign(Object.create(Game.prototype), {
    effects: [], world: { blocked: () => false }, hasAttackLine: () => true, derived: () => ({ attack: 1 }),
    face() {}, spend() {}, floatText() {}, clearPath() {}, skillHit() {},
  });
  const target = { x: 5, y: 1 };
  const unit = { ent: { x: 1, y: 1 }, char: { stats: { str: 1 } } };
  game.castTargetSkill(SKILLS.charge_strike, target, unit);
  const [trail, impact] = game.effects;
  unit.ent.x++;
  assert.deepEqual(trail.attackOrigin, { x: 1, y: 1 });
  assert.deepEqual(trail.follow, { x: 4, y: 1 });
  assert.equal(trail.key, 'knight_dash');
  assert.equal(impact.key, SKILLS.charge_strike.fx.sheet);
  assert.equal(impact.follow, target);
  assert.equal(impact.t, -PLAYER_IMPACT_SECONDS);
  assert.equal(impact.life, fxDuration(impact.key));
});
