import { drawChar, charFrame, useCharFiles } from './chars.js';
import { heroSprite, actionDur, HERO_DIRECTIONS, dirIndex, IDLE_CARDS, PORTRAITS } from '../data/chars.js';
import { loadImages } from './art.js';

export { heroSprite };
export const directionRow = facing => HERO_DIRECTIONS[dirIndex(facing)];

function heroState(state) {
  const sprite = heroSprite(state);
  const casting = state.cast > 0;
  const remaining = casting ? state.cast : state.attack;
  let act = null;
  if (!state.dead && remaining > 0) {
    const name = casting ? state.castAction || 'skill' : state.classId === 'elf' ? 'motion_shoot' : 'normal';
    act = {
      name,
      t: (1 - Math.min(1, remaining)) * actionDur(sprite, name),
      casting,
      skillId: casting ? state.castSkillId : null,
    };
  }
  return { ...state, sprite, act };
}

export function heroFrame(state) {
  return charFrame(heroState(state));
}

export function preloadHeroArt() {
  return loadImages([IDLE_CARDS, PORTRAITS]);
}

export function preloadHeroActions(state) {
  const key = heroSprite(state);
  return key ? loadImages(useCharFiles(key)) : Promise.resolve();
}

export function drawHeroSheet(ctx, x, y, state) {
  const body = heroState(state);
  if (!body.sprite) return false;
  // Keep NPC rendering separate even if a character sheet is still loading.
  drawChar(ctx, x, y, body);
  return true;
}
