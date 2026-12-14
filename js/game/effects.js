import { BASIC_FRAMES } from '../data/basic-frames.js';
import { SKILL_SHEETS } from '../data/skill-art.js';
import { MONSTER_EFFECTS } from '../data/monster-effects.js';

const phase = (progress, count) => Math.min(count - 1, Math.floor(progress * count));

// 기준점은 지상 효과라면 대상의 발, 투사체라면 현재 비행 위치다.
// 월드 좌표를 투영한 뒤의 화면 각도를 받는다.
export function drawEffect(ctx, image, key, fx, angle) {
  if (!image || fx.t < 0 || fx.life <= 0) return;
  const progress = fx.t / fx.life;
  const flying = fx.type === 'proj';
  const basic = BASIC_FRAMES[key];
  const size = fx.scale || 1;
  const monster = MONSTER_EFFECTS[key];
  if (monster) {
    // 오른쪽 세 방향만 저장되어 있어 왼쪽의 대응하는 세 방향만 반전한다.
    const direction = (Math.round(angle * 4 / Math.PI) + 6) % 8;
    const row = Math.min(direction, 8 - direction);
    const frame = flying ? phase(progress, monster.travel)
      : monster.travel + phase(progress, 8 - monster.travel);
    const rect = monster.rows[row][frame];
    if (!rect) return;
    const [x, y, w, h, dx, dy] = rect;
    const scale = monster.scale * size;
    if (direction > 0 && direction < 4) ctx.scale(-1, 1);
    ctx.drawImage(image, x, y, w, h, Math.round(dx * scale), Math.round(dy * scale) - (fx.z || 0),
      Math.round(w * scale), Math.round(h * scale));
    return;
  }
  if (basic) {
    // 원거리 일반공격은 0~7에서 발사하고 8부터 피격 지점에서만 재생한다.
    const dir = (Math.round(angle * 4 / Math.PI) + 6) % 8;
    const frame = flying ? phase(progress, 8)
      : basic.ranged ? 8 + phase(progress, 7) : phase(progress, 15);
    const rect = basic.rows[dir][frame];
    if (!rect) return;
    const [x, y, w, h, dx, dy] = rect;
    ctx.drawImage(image, x, y, w, h, Math.round(dx * size), Math.round(dy * size) - (fx.z || 0),
      Math.round(w * size), Math.round(h * size));
    return;
  }

  const sheet = SKILL_SHEETS[key];
  if (!sheet) return;
  const { w, h, cols, count, x, y } = sheet;
  const first = Math.min(fx.startFrame || 0, count - 1);
  const step = phase(progress, count - first);
  const frame = fx.reverse ? count - 1 - step : first + step;
  const scale = (flying ? 72 : 96 * size) / Math.max(w, h);

  const dash = key === 'knight_dash';
  if (dash) ctx.translate(0, -(fx.z || 0));
  if (flying || dash) ctx.rotate(angle);
  else if (fx.flip) ctx.scale(-1, 1);
  // 지면에 닿는 그림은 바닥을 고정하고, 공중의 섬광은 지정된 높이를 지킨다.
  const top = flying || dash ? -y * scale : Math.min(-y * scale, -h * scale / 2 - (fx.z || 0));
  ctx.drawImage(image, (frame % cols) * w, Math.floor(frame / cols) * h, w, h,
    Math.round(-x * scale), Math.round(top), Math.round(w * scale), Math.round(h * scale));
}
