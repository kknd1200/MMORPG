import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ITEMS, SHOPS } from '../js/data/items.js';
import { CLASSES } from '../js/data/classes.js';
import { REBIRTH_ITEM_SOURCE } from '../js/data/rebirth-item-source.js';
import { ITEM_ICON_ATLAS } from '../js/data/item-icons.js';
import { equipmentArt } from '../js/game/equipment-art.js';
import { itemIcon } from '../js/ui/item-icons.js';

const { path, width, height, cell } = ITEM_ICON_ATLAS;

test('the pixelated UI grid fits the WebP atlas', () => {
  const image = fs.readFileSync(new URL(`../assets/${path}`, import.meta.url));
  assert.equal(image.toString('ascii', 8, 16), 'WEBPVP8X');
  assert.equal(image.readUIntLE(24, 3) + 1, width);
  assert.equal(image.readUIntLE(27, 3) + 1, height);
  const css = fs.readFileSync(new URL('../css/style.css', import.meta.url), 'utf8');
  const rule = css.match(/\.icon\.item-art\s*\{([^}]+)\}/)[1];
  assert.ok(rule.includes(`background-size: ${100 * width / cell}% ${100 * height / cell}%`));
  assert.match(rule, /image-rendering:\s*pixelated/);
});

test('all 780 items use populated catalog cells in both the UI and equipment renderer', () => {
  const cells = new Set(REBIRTH_ITEM_SOURCE.map(row => row.xy.join(',')));
  assert.equal(Object.keys(ITEMS).length, 780);
  for (const row of REBIRTH_ITEM_SOURCE) assert.deepEqual(ITEMS[row.id].atlas, row.xy);
  for (const [id, item] of Object.entries(ITEMS)) {
    assert.ok(item.atlas && cells.has(item.atlas.join(',')), id);
    const [x, y] = item.atlas;
    const html = itemIcon(id);
    assert.match(html, /class="icon item-art"/);
    assert.ok(html.includes(item.name) && html.includes(path), id);
    assert.ok(html.includes(`background-position:${x / (width - cell) * 100}% ${y / (height - cell) * 100}%`), id);
    assert.deepEqual(equipmentArt(item), { ...ITEM_ICON_ATLAS, xy: item.atlas });
  }
  for (const ids of Object.values(SHOPS)) for (const id of ids) assert.ok(ITEMS[id]?.atlas, id);
  for (const cls of Object.values(CLASSES)) {
    for (const id of Object.values(cls.startEquipment)) assert.ok(ITEMS[id]?.atlas, id);
  }
  assert.match(itemIcon('missing'), /class="icon blank"/);
});

test('legacy potions and scrolls retain their source slots and extra equipment uses tiered art', () => {
  assert.deepEqual(ITEMS.red_potion.atlas, [576, 1408]);
  assert.deepEqual(ITEMS.orange_potion.atlas, [896, 1408]);
  assert.deepEqual(ITEMS.blue_potion.atlas, [704, 1408]);
  assert.deepEqual(ITEMS.weapon_enchant_scroll.atlas, [1600, 640]);
  assert.deepEqual(ITEMS.armor_enchant_scroll.atlas, [1664, 640]);
  const distinct = ids => new Set(ids.map(id => ITEMS[id].atlas.join(','))).size;
  assert.equal(distinct(['weapon','armor','accessory'].map(k => k + '_dismantle_stone')), 3);
  assert.equal(distinct(Array.from({length:9}, (_, i) => 'orb_' + i)), 5);
  assert.equal(distinct(Array.from({length:9}, (_, i) => 'hornbow_' + i)), 9);
});
