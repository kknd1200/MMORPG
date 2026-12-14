import { REBIRTH_ITEM_SOURCE } from './rebirth-item-source.js';

export const ITEM_ICON_ATLAS = { path:'items/rebirth-items.webp', width:2048, height:1472, cell:64 };

// 기존 저장 데이터의 ID와 능력치는 유지하고 도감의 그림만 연결합니다.
const cells = new Map(REBIRTH_ITEM_SOURCE.map(item => [item.name, item.xy]));
export const iconFor = name => cells.get(name);
export const LEGACY_ITEM_ICONS = {
  red_potion: '하급 회복 물약',
  orange_potion: '중급 회복 물약',
  blue_potion: '하급 비전 물약',
  courage_potion: '하급 격노 물약',
  return_scroll: '바랜 주문서',
  weapon_enchant_scroll: '삼베 두루마리',
  armor_enchant_scroll: '면포 두루마리',
  accessory_enchant_scroll: '비단 두루마리',
  weapon_dismantle_stone: '홍옥 원석',
  armor_dismantle_stone: '청옥 원석',
  accessory_dismantle_stone: '자수정 원석',
  training_sword: '구리 검',
  long_sword: '철 장검',
  steel_blade: '강철 대검',
  training_bow: '구리 장궁',
  long_bow: '참나무 장궁',
  elven_bow: '세계수 장궁',
  training_staff: '구리 지팡이',
  oak_staff: '참나무 지팡이',
  arcane_staff: '별빛나무 지팡이',
  training_mace: '초보자의 마도서',
  iron_mace: '견습 마도서',
  holy_mace: '성운 마도서',
  training_axe: '구리 전투도끼',
  battle_axe: '강철 전투도끼',
  war_axe: '단련된 대도끼',
  cloth_armor: '삼베 로브',
  leather_armor: '거친 가죽 조끼',
  chain_mail: '철 흉갑',
};
