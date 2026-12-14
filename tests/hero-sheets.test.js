import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { heroSprite, heroFrame, drawHeroSheet, preloadHeroArt, preloadHeroActions } from '../js/game/hero-sheets.js';
import { charFiles } from '../js/game/chars.js';
import { CHARS, CHAR_ANGLES, IDLE_CARDS, PORTRAITS } from '../js/data/chars.js';
import { CLASSES } from '../js/data/classes.js';
import { paintAvatars } from '../js/ui/portraits.js';

// Read dimensions from the real lossless WebPs. No canvas or codec required in Node.
const loaded = [];
globalThis.Image = class {
  set src(url) {
    const data = fs.readFileSync(new URL(url));
    assert.equal(data.toString('ascii', 12, 16), 'VP8L');
    const size = data.readUInt32LE(21);
    this.width = 1 + (size & 16383);
    this.height = 1 + ((size >>> 14) & 16383);
    this.url = url;
    loaded.push(url);
    queueMicrotask(() => this.onload());
  }
};

const context = () => ({
  calls: [], save(){}, restore(){}, translate(){}, rotate(){},
  setTransform(){}, beginPath(){}, ellipse(){}, fill(){},
  drawImage(image, sx, sy, sw, sh, ...dest) {
    assert.equal(this.imageSmoothingEnabled, false);
    assert.ok(sx >= 0 && sy >= 0 && sw > 0 && sh > 0);
    assert.ok(sx + sw <= image.width && sy + sh <= image.height, image.url);
    this.calls.push([image, sx, sy, sw, sh, ...dest]);
  },
});

test('login, selection, recruitment and HUD use the right class and gender without loading motion sheets', async () => {
  await preloadHeroArt();
  const face = { knight: 20, mage: 4, priest: 16, warrior: 8, elf: 0 };
  const cards = new Set();
  for (const classId of Object.keys(CLASSES)) for (const gender of ['female', 'male']) {
    const key = heroSprite({ classId, gender });
    assert.equal(CHARS[key].gender, gender);
    assert.equal(CHARS[key].classId, classId);
    for (const portrait of ['card', 'login', 'hud', 'tab', 'frame']) {
      const ctx = context();
      const canvas = { dataset: { class: classId, gender, portrait }, getContext: () => ctx };
      paintAvatars({ querySelectorAll: () => [canvas] });
      const [sheet, sx, sy, sw, sh] = ctx.calls[0];
      assert.equal(sy, 0);
      if (portrait === 'card' || portrait === 'login') {
        assert.ok(sheet.url.endsWith(IDLE_CARDS));
        assert.deepEqual([sx, sw, sh], [CHARS[key].card * 128, 128, 128]);
        cards.add(sx);
      } else {
        assert.ok(sheet.url.endsWith(PORTRAITS));
        assert.deepEqual([sx, sw, sh], [(face[classId] + (gender === 'male' ? 1 : 0)) * 96, 96, 96]);
      }
    }
  }
  assert.equal(cards.size, 10);
  assert.equal(loaded.length, 2);
  assert.equal(heroSprite({ classId: 'elf' }), 'archer_male');
  assert.equal(heroSprite({ classId: 'mage' }), 'mage_male');
});

test('ten bodies use 15 distinct cells in each direction for idle, walking, attacks and generic casts', async () => {
  const groups = [0, 5, 6, 7, 4, 3, 2, 1];
  for (const [key, ch] of Object.entries(CHARS)) {
    await preloadHeroActions(ch);
    const cells = new Set();
    for (const [dir, angle] of CHAR_ANGLES.entries()) for (let i = 0; i < 15; i++) {
      const facing = { x: Math.cos(angle), y: Math.sin(angle) };
      const q = (i + .5) / 15;
      const phases = [{ time: q * 1.336 }, { moving: true, walk: q * Math.PI * 2 }, { attack: 1 - q }, { cast: 1 - q }];
      for (const [clip, phase] of phases.entries()) {
        const state = { ...ch, facing, ...phase };
        const ctx = context();
        assert.equal(drawHeroSheet(ctx, 0, 0, state), true);
        const frame = heroFrame(state);
        assert.deepEqual([frame.row, frame.clip, frame.column], [groups[dir], clip, i]);
        const [sheet, sx, sy, sw, sh, dx, dy, dw, dh] = ctx.calls[0];
        assert.ok(sheet.url.endsWith(charFiles(key)[0]));
        assert.ok(dx < 0 && dy < 0 && -dx <= dw && -dy <= dh);
        assert.deepEqual([dw, dh], [sw, sh]);
        cells.add(sx + ',' + sy);
      }
    }
    assert.equal(cells.size, 8 * 15 * 4, key);
  }
});

test('death holds the first idle frame and ignores locomotion, attack and spell clocks', async () => {
  const body = { classId: 'mage', gender: 'female', facing: { x: 0, y: 1 }, scale: 2 };
  await preloadHeroActions(body);
  const dead = context(), idle = context();
  drawHeroSheet(dead, 0, 0, { ...body, dead: true, moving: true, walk: .9, time: .7, cast: .1, attack: .6, castSkillId: 'ice_lance' });
  drawHeroSheet(idle, 0, 0, body);
  assert.deepEqual(dead.calls, idle.calls);
  const [, , , w, h, , , dw, dh] = dead.calls[0];
  assert.deepEqual([dw, dh], [w * 2, h * 2]);
  assert.equal(drawHeroSheet(context(), 0, 0, { classId: 'npc' }), false);
});

test('a full party stays loaded, and changing members releases older sheets without losing the UI', async () => {
  const party = Object.values(CHARS).slice(0, 4);
  for (const ch of party) await preloadHeroActions(ch);
  const before = loaded.length;
  const first = context();
  drawHeroSheet(first, 0, 0, party[0]);
  await preloadHeroActions({ classId: 'priest' });
  assert.equal(loaded.length, before + 2);
  await preloadHeroActions(party[0]);
  await preloadHeroArt();
  assert.equal(loaded.length, before + 2);
  const gone = context();
  drawHeroSheet(gone, 0, 0, party[1]);
  assert.ok(gone.calls[0][0].url.endsWith(IDLE_CARDS));
  await preloadHeroActions(party[1]);
  assert.equal(loaded.length, before + 4);
  const ready = context();
  drawHeroSheet(ready, 0, 0, party[1]);
  assert.ok(ready.calls[0][0].url.endsWith(party[1].file + '.webp'));
});

test('specific skill sheets stay inside 4096px and all packed frames preserve the authored foot origin', async () => {
  for (const ch of Object.values(CHARS)) {
    await preloadHeroActions(ch);
    for (const castSkillId of CLASSES[ch.classId].skills) {
      const anchors = new Set();
      for (const angle of CHAR_ANGLES) for (let i = 0; i < 15; i++) {
        const ctx = context();
        drawHeroSheet(ctx, 0, 0, {
          ...ch, facing: { x: Math.cos(angle), y: Math.sin(angle) },
          castSkillId, cast: 1 - (i + .5) / 15,
        });
        const [sheet, , , w, h, x, y] = ctx.calls[0];
        assert.ok(sheet.url.endsWith(ch.file + '_s.webp'));
        assert.ok(sheet.width <= 4096 && sheet.height <= 4096);
        assert.ok(-x > 0 && -x < w && -y > 0 && -y < h);
        anchors.add([x,y].join());
      }
      assert.equal(anchors.size, 1);
    }
  }
});
