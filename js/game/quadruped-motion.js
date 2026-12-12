import { drawGroundedWalk } from './locomotion.js';

// Retarget the supplied south-facing lion's eight-step walk and nine-step
// crouch / rear / paw-strike / recovery onto each monster's existing artwork.
// These are motion controls, not replacement lion artwork or new directions.
const TAU = Math.PI * 2;
export const QUADRUPED_ATTACK_SECONDS = 0.72;
export const QUADRUPED_SKILL_SECONDS = 0.9;
export const QUADRUPED_IMPACT = 5 / 9;
const WALK = [0, 0.72, 1, 0.65, 0, -0.72, -1, -0.65];
// Existing atlas columns: ready, anticipation, extended strike, recovery.
const ATTACK = [
  { col: 3, crouch: 0, rear: 0, reach: 0 },
  { col: 3, crouch: 0.06, rear: 0, reach: -0.02 },
  { col: 0, crouch: 0.1, rear: 0, reach: -0.03 },
  { col: 0, crouch: 0.03, rear: 0.06, reach: 0 },
  { col: 1, crouch: 0, rear: 0.14, reach: 0.04 },
  { col: 1, crouch: 0, rear: 0.08, reach: 0.15 },
  { col: 2, crouch: 0.05, rear: 0, reach: 0.08 },
  { col: 2, crouch: 0.02, rear: 0, reach: 0.03 },
  { col: 3, crouch: 0, rear: 0, reach: 0 },
];
const frameAt = (phase) => Math.floor(((phase % TAU + TAU) % TAU) / TAU * 8) % 8;

export function quadrupedWalkPose(phase, weight = 1) {
  const frame = frameAt(phase);
  // Source art faces left. Front far/near, hind far/near: diagonal support.
  const legs = [0, 4, 4, 0].map(offset => {
    const swing = WALK[(frame + offset) % 8] * weight;
    return { stride: swing * 0.065, lift: Math.max(0, swing) * 0.055 };
  });
  return { frame, legs, bob: [0, .012, .018, .01, 0, .012, .018, .01][frame] * weight };
}

export function quadrupedAttackPose(progress, skill = false) {
  const p = Math.max(0, Math.min(1, progress));
  const frame = Math.min(8, Math.floor(p * 9));
  const pose = ATTACK[frame];
  return { ...pose, frame, col: pose.col + (skill ? 4 : 0) };
}

const pawPose = phase => quadrupedWalkPose(phase).legs[0];

export function drawQuadrupedFrame(ctx, sheet, def, m, progress, bodyPx) {
  const a = def.art, c = sheet.cell, s = bodyPx / a.bodyHeight;
  const attacking = m.attackAnim > 0 && !m.dead;
  const attack = attacking ? quadrupedAttackPose(progress, m.animKind === 'skill') : null;
  const weight = m.dead || attacking ? 0 : (m.walkWeight ?? (m.moving ? 1 : 0));
  const phase = m.walkPhase || 0;
  const col = attack?.col ?? 3;
  ctx.save();
  // Keep the attack sequence intact. Walking compresses about the foot line
  // instead of raising every paw off the ground at once.
  if (attack) {
    ctx.translate(-attack.reach * bodyPx, 0);
    ctx.rotate(attack.rear * .65);
    ctx.scale(1 + attack.crouch * .25, 1 - attack.crouch);
  } else if (weight > 0) {
    const { bob } = quadrupedWalkPose(phase, weight);
    ctx.scale(1 + bob * .5, 1 - bob);
  }
  if (weight < 0.1 || !drawGroundedWalk(ctx, sheet, def, phase, s, pawPose)) {
    ctx.drawImage(sheet.src, col * c, a.row * c, c, c, -a.centerX * s, -a.footY * s, 384 * s, 384 * s);
  }
  ctx.restore();
  return bodyPx * (1 + (attack?.rear || 0));
}
