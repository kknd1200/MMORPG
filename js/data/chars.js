import { SHIELD_BASH_MOTION, PLAYER_MOTIONS } from './skill-motions.js';
import { CLASSES } from './classes.js';

// 원본 15프레임 그림은 남, 남동, 동, 북동, 북, 남서, 서, 북서 순서.
export const HERO_CELL = 128;
export const HERO_FRAMES = 15;
export const HERO_DIRECTIONS = [0, 5, 6, 7, 4, 3, 2, 1];
export const IDLE_CARDS = 'chars15/idle-cards.webp';
export const PORTRAITS = 'chars12/portraits.webp';

// 기존 캐릭터 키(남, 여), 시트 이름, 선택창 첫 칸, 여성 얼굴 칸, 직업 스킬 순서별 동작 번호.
const APPEARANCES = {
  knight:  [['knight', 'knight_female'],   'shield_knight', 0, 20, [0, 6, 3, 5, 2, 4, 1, 7]],
  elf:     [['archer_male', 'archer'],     'archer',        2,  0, [2, 1, 5, 0, 4, 7, 3, 6]],
  mage:    [['mage_male', 'mage'],         'fire_mage',     4,  4, [0, 3, 1, 5, 6, 4, 2, 7]],
  priest:  [['priest', 'priest_female'],   'priest',        6, 16, [0, 4, 6, 2, 1, 5, 7, 3]],
  warrior: [['warrior', 'warrior_female'], 'greatsword',    8,  8, [3, 0, 7, 4, 5, 2, 1, 6]],
};

export function heroSprite(state) {
  return APPEARANCES[state.classId]?.[0]?.[state.gender === 'female' ? 1 : 0] || null;
}

export const CHARS = {};
for (const [classId, [keys, name, card, portrait, slots]] of Object.entries(APPEARANCES)) {
  const skills = Object.fromEntries(CLASSES[classId].skills.map((id, i) => [id, slots[i]]));
  const actions = { normal: PLAYER_MOTIONS.motion_strike, skill: PLAYER_MOTIONS.motion_invoke, ...PLAYER_MOTIONS };
  if (classId === 'knight') actions.shield_bash = SHIELD_BASH_MOTION;
  keys.forEach((key, i) => {
    const gender = i === 1 ? 'female' : 'male';
    CHARS[key] = {
      classId, gender, file: name + '_' + gender, card: card + i,
      portrait: portrait + 1 - i, skills, actions,
    };
  });
}

// tools/rig/compile-fixed-walk.mjs 에서 예전 시트를 복원할 때만 사용.
export const CHAR_CELL = 160;
export const CHAR_ORIGIN = [80, 109];
export const CHAR_DIRS = ["south", "south-west", "west", "north-west", "north", "north-east", "east", "south-east"];
// 화면 각도 (y 아래가 +): 남 = 90°
export const CHAR_ANGLES = [Math.PI / 2, Math.PI * 3 / 4, Math.PI, -Math.PI * 3 / 4, -Math.PI / 2, -Math.PI / 4, 0, Math.PI / 4];

/** 화면 방향 벡터 → 방향 번호 (0~7) */
export function dirIndex(f) {
  if (!f || (!f.x && !f.y)) return 0;
  const a = Math.atan2(f.y, f.x);
  let best = 0, bd = 9;
  CHAR_ANGLES.forEach((b, i) => { const d = Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))); if (d < bd) { bd = d; best = i; } });
  return best;
}

/** 동작 전체 길이(초) */
export function actionDur(key, action) {
  const a = CHARS[key]?.actions[action];
  return a ? a.durations.reduce((s, x) => s + x, 0) / 1000 : 0;
}

/** 동작 시작부터 n번째 타격(발사) 프레임까지 걸리는 시간(초) */
export function hitTimes(key, action) {
  const a = CHARS[key]?.actions[action];
  if (!a) return [];
  return a.hits.map((f) => a.durations.slice(0, f).reduce((s, x) => s + x, 0) / 1000);
}

/** 경과 시간(초) → 전투 동작 단계. 15프레임 그림 재생은 게임에서 별도 처리 */
export function frameAt(key, action, t) {
  const a = CHARS[key]?.actions[action];
  if (!a) return 0;
  let s = 0;
  for (let i = 0; i < a.durations.length; i++) { s += a.durations[i] / 1000; if (t < s) return a.frames?.[i] ?? i; }
  return a.frames?.at(-1) ?? a.durations.length - 1;
}
