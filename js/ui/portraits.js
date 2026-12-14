import { CLASS_ORDER, CLASSES } from '../data/classes.js';
import { CHARS, HERO_CELL, IDLE_CARDS, PORTRAITS, heroSprite } from '../data/chars.js';
import { img } from '../game/art.js';

export const PORTRAIT_LAYOUT = Object.freeze({
  card: { width: 44, height: 64, scale: .75, footY: 58 },
  login: { width: 96, height: 132, scale: 1.5, footY: 115 },
  hud: { width: 62, height: 62 },
  frame: { width: 36, height: 36 },
  tab: { width: 26, height: 26 },
});

/** 캐릭터 한 명의 초상화 캔버스 (그리기는 paintAvatars) */
export function avatarMarkup(ch, layout = 'card', cls = '') {
  const eq = ch.equipment || {};
  return `<canvas class="avatar ${cls}" data-portrait="${layout}" data-class="${ch.classId}" data-gender="${ch.gender || 'male'}" data-level="${ch.level || 1}" data-weapon="${eq.weapon || ''}" data-ranged="${eq.ranged || ''}" data-shield="${eq.shield || ''}" data-armor="${eq.armor || ''}" role="img" aria-label=""></canvas>`;
}

export function loginRosterMarkup() {
  return CLASS_ORDER.map((id) => {
    const cls = CLASSES[id];
    return `<figure class="login-class">${avatarMarkup({classId:id,equipment:cls.startEquipment},'login')}<figcaption>${cls.name}</figcaption></figure>`;
  }).join('');
}

export function paintAvatars(root) {
  for (const cv of root.querySelectorAll('canvas.avatar')) {
    const info = CHARS[heroSprite({ classId: cv.dataset.class, gender: cv.dataset.gender })];
    if (!info) continue;
    const { width, height, scale, footY } = PORTRAIT_LAYOUT[cv.dataset.portrait] || PORTRAIT_LAYOUT.card;
    const dpr = globalThis.devicePixelRatio || 1;
    cv.width = Math.round(width * dpr);
    cv.height = Math.round(height * dpr);
    const ctx = cv.getContext('2d');
    ctx.imageSmoothingEnabled = false;

    // HUD와 용병 목록은 전용 얼굴 그림을 사용한다.
    const face = !scale && img(PORTRAITS);
    if (face) {
      ctx.drawImage(face, info.portrait * 96, 0, 96, 96, 0, 0, cv.width, cv.height);
      continue;
    }

    // 로그인과 선택창은 대기 첫 프레임만 사용해 직업별 전체 시트가 로드되지 않는다.
    const sheet = img(IDLE_CARDS);
    if (!sheet) continue;
    const size = HERO_CELL * (scale || width / 80);
    const foot = footY ?? height * .94;
    ctx.setTransform(cv.width / width, 0, 0, cv.height / height, 0, 0);
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(width / 2, foot, size / 8, size / 32, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.drawImage(sheet, info.card * HERO_CELL, 0, HERO_CELL, HERO_CELL,
      (width - size) / 2, foot - size * 120 / HERO_CELL, size, size);
  }
}
