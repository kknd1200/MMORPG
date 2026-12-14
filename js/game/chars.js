import { shieldBashPose, playerMotionPose, SHIELD_BASH_TIMING } from '../data/skill-motions.js';
import { img, releaseImage } from './art.js';
import { HERO_LAYOUT } from '../data/hero-layout.js';
import { MAX_MERCS } from '../systems/party.js';
import { CHARS, HERO_CELL, HERO_FRAMES, HERO_DIRECTIONS, IDLE_CARDS, CHAR_ANGLES, dirIndex, actionDur } from '../data/chars.js';

export const CHAR_SCALE = 1;
export const CHAR_BODY_PX = 67;
const TAU = Math.PI * 2;
const IDLE_PERIOD = 1.336;

export const hasChar = (key) => !!CHARS[key];
// Snap the final foot point in the canvas backing store. Rounding in CSS
// pixels changes which pixels are doubled as a sprite crosses a 1.25x screen.
export function snapAnchor(ctx, x, y) {
  const t = ctx.getTransform?.();
  if (!t) return [Math.round(x), Math.round(y)];
  if (t.b || t.c || !t.a || !t.d) return [x, y];
  return [(Math.round(x * t.a + t.e) - t.e) / t.a,
          (Math.round(y * t.d + t.f) - t.f) / t.d];
}

export function charFiles(key) {
  if (!hasChar(key)) return [];
  const path = 'chars15/' + CHARS[key].file;
  return [path + '.webp', path + '_s.webp'];
}

// Keep at most a party's worth of decoded motion sheets. The two small
// shared UI atlases remain available across logins and character switches.
const active = new Map();
export function useCharFiles(key) {
  const paths = active.get(key) || charFiles(key);
  active.delete(key);
  active.set(key, paths);
  if (active.size > MAX_MERCS + 1) {
    const oldest = active.keys().next().value;
    active.get(oldest).forEach(releaseImage);
    active.delete(oldest);
  }
  return paths;
}

function loopColumn(phase) {
  return Math.min(HERO_FRAMES - 1, Math.floor((phase - Math.floor(phase)) * HERO_FRAMES));
}

function actionColumn(sprite, act) {
  const duration = actionDur(sprite, act.name);
  if (!duration) return 0;
  // The bash collides earlier than a standard cast. Its contact frame still
  // lines up with damage, then the remaining frames cover the pull/recovery.
  const impact = act.name === 'shield_bash' ? SHIELD_BASH_TIMING.impact : duration / 2;
  const phase = act.t < impact ? act.t / (2 * impact)
    : .5 + (act.t - impact) / (2 * (duration - impact));
  return Math.max(0, Math.min(HERO_FRAMES - 1, Math.floor(phase * HERO_FRAMES)));
}

/** Logical clip and frame. Movement follows distance, combat follows its own clock. */
export function charFrame(s) {
  const row = HERO_DIRECTIONS[dirIndex(s.facing)];
  if (s.dead) return { row, clip: 0, column: 0 };
  const act = s.act;
  if (act) {
    const skill = CHARS[s.sprite]?.skills[act.skillId || act.name];
    const casting = act.casting ?? (skill != null || act.name === 'skill' || CHARS[s.sprite]?.actions[act.name]?.source === 'skill');
    return { row, clip: casting ? 3 : 2, skill, column: actionColumn(s.sprite, act) };
  }
  return s.moving
    ? { row, clip: 1, column: loopColumn((s.walk || 0) / TAU) }
    : { row, clip: 0, column: loopColumn((s.time || 0) / IDLE_PERIOD) };
}

function frameImage(key, frame) {
  const [base, extra] = useCharFiles(key);
  const skill = frame.skill != null && img(extra);
  const sheet = skill || img(base);
  if (!sheet) {
    const card = img(IDLE_CARDS);
    return card ? [card, CHARS[key].card * HERO_CELL, 0, HERO_CELL, HERO_CELL, 64, 120] : null;
  }
  // Clips have different transparent margins. Each uses a fixed foot origin
  // for all 120 poses, including long weapons and raised-arm spell frames.
  const clips = HERO_LAYOUT[CHARS[key].file + (skill ? '_s' : '')];
  const [top, columns, w, h, ox, oy] = clips[skill ? frame.skill : frame.clip];
  const index = frame.row * HERO_FRAMES + frame.column;
  return [sheet, index % columns * w, top + Math.floor(index / columns) * h, w, h, ox, oy];
}

export function drawChar(ctx, x, y, s) {
  if (!hasChar(s.sprite)) return false;
  const frame = frameImage(s.sprite, charFrame(s));
  if (!frame) return false;
  const [sheet, sx, sy, w, h, ox, oy] = frame;
  const dir = dirIndex(s.facing);
  const act = s.act && !s.dead ? s.act : null;
  const sc = CHAR_SCALE * (s.scale || 1);
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  if (act) {
    // Keep the authored attack silhouette intact. Move its center of mass
    // instead of resampling a tilted or squashed pixel grid every tick.
    const bash = act.name === 'shield_bash';
    const pose = bash ? shieldBashPose(act.t) : playerMotionPose(act.name, act.t);
    const reach = bash ? pose.lunge : pose.reach;
    const angle = CHAR_ANGLES[dir];
    x += Math.cos(angle) * (reach + pose.lean * CHAR_BODY_PX / 2) * sc;
    y += (Math.sin(angle) * reach * .45 + (pose.lift || 0)) * sc;
  }
  ctx.translate(...snapAnchor(ctx, x, y));
  if (s.dead) {
    ctx.globalAlpha *= 0.7;
    ctx.translate(0, -6);
    ctx.rotate(-Math.PI / 2);
    ctx.translate(18, 0);
  }
  const draw = () => ctx.drawImage(sheet, sx, sy, w, h, -ox * sc, -oy * sc, w * sc, h * sc);
  draw();
  if (s.hurt > 0) {
    // 맞았을 때 밝게 번쩍 (filter 를 쓰지 않아 가벼움)
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.min(1, s.hurt) * 0.7;
    draw();
  }
  ctx.restore();
  return true;
}
