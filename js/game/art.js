// 그림 파일 캐시 (캐릭터 · 스킬 이펙트 · 아이콘)
import { BASIC_FRAMES } from '../data/basic-frames.js';
import { SKILL_SHEETS, PASSIVE_ICONS } from '../data/skill-art.js';
import { MONSTER_EFFECTS } from '../data/monster-effects.js';

const BASE = new URL('../../assets/', import.meta.url);
const cache = new Map();

/** 불러온 그림 (아직이면 null, 이때 불러오기 시작) */
function entry(path) {
  let e = cache.get(path);
  if (!e) {
    const im = new Image();
    e = { im, ok: false, failed: false };
    e.ready = new Promise(resolve => {
      im.onload = () => { e.ok = true; resolve(true); };
      im.onerror = () => { e.failed = true; resolve(false); console.error(`Image failed: ${path}`); };
    });
    cache.set(path, e);
    im.src = new URL(path, BASE).href;
  }
  return e;
}
export function img(path) {
  const e = entry(path);
  return e.ok ? e.im : null;
}
export function loadImages(paths) {
  return Promise.all([...new Set(paths)].map(path => entry(path).ready));
}
export function releaseImage(path) { cache.delete(path); }

export function url(path) { return new URL(path, BASE).href; }

export function preload(paths) { for (const p of paths) img(p); }

// ---------------------------------------------------------------- 스킬 이펙트
export const fxSheet = key => (BASIC_FRAMES[key] || SKILL_SHEETS[key] || MONSTER_EFFECTS[key])?.file;
export const fxIcon = () => 'fx12/icons.webp';
export const statusIcon = (key) => `ui/${key}.webp`;

// 32px 아이콘 16열 × 13행. 배경 위치의 100%는 마지막 칸을 뜻한다.
export function fxIconPosition(key) {
  const sheet = SKILL_SHEETS[key];
  const [col, row] = PASSIVE_ICONS[key] || [sheet?.col, sheet?.row];
  return col == null ? null : `${100 * col / 15}% ${100 * row / 12}%`;
}

// 전투의 타격 시점 이후에 표시할 시간. 투사체 이동 시간은 전투 코드가 결정한다.
export function fxDuration(key) {
  const basic = BASIC_FRAMES[key];
  if (basic) return basic.ranged ? 0.28 : 0.5;
  return Math.max(0.36, Math.min(1.25, (SKILL_SHEETS[key]?.count || 15) / 25));
}
