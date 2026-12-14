import { ITEMS } from '../data/items.js';
import { ITEM_ICON_ATLAS } from '../data/item-icons.js';
import { url } from '../game/art.js';
const esc = value => String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

// Shared by inventory, equipment, shops and item hotbar slots.
export function itemIcon(id) {
  const item = ITEMS[id];
  if (!item?.atlas) return '<span class="icon blank" aria-label="빈 아이템 칸"></span>';
  const [x, y] = item.atlas;
  const { path, width, height, cell } = ITEM_ICON_ATLAS;
  const position = `${x / (width - cell) * 100}% ${y / (height - cell) * 100}%`;
  return `<span class="icon item-art" role="img" aria-label="${esc(item.name)}" style="background-image:url('${url(path)}');background-position:${position}"></span>`;
}
