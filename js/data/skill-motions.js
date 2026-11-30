// Dedicated shield sequence: reuse the approved artwork without the overhead sword windup.
export const SHIELD_BASH_MOTION = {
  source:'skill',
  frames:[0,1,1,4,4,5,5,4,1,6,7,0],
  durations:[80,70,80,90,70,70,90,90,80,80,90,110],
  hits:[4],
};
export const SHIELD_BASH_TIMING = { dashStart:.15, impact:.32, pullStart:.39, pullEnd:.72, duration:1 };

export function shieldBashPose(elapsed) {
  const t=SHIELD_BASH_TIMING;
  if (elapsed<t.dashStart) return {lean:.035,squash:.97,lunge:-2};
  if (elapsed<t.impact) return {lean:.10,squash:.96,lunge:4};
  if (elapsed<t.pullStart) return {lean:.055,squash:.95,lunge:2};
  if (elapsed<t.pullEnd) return {lean:-.035,squash:1.02,lunge:-1};
  return {lean:0,squash:1,lunge:0};
}

// Motion-only adaptation of the supplied 8-direction / 8-frame reference.
// Reuse each character's approved pixels; no new identity, gear or mirrored rows.
export const PLAYER_ACTION_SECONDS = .64;
export const PLAYER_IMPACT_SECONDS = .32;
const sequence = (source, frames, lift, reach, lean) => ({
  source, frames, durations: Array(8).fill(80), hits: [4], lift, reach, lean,
});
export const PLAYER_MOTIONS = {
  motion_strike: sequence('normal', [0,1,2,3,4,5,6,7],
    [0,1,1,0,0,1,0,0], [0,-1,-2,-1,3,2,1,0], [0,-.02,-.04,-.02,.05,.03,.01,0]),
  motion_shoot: sequence('normal', [0,1,2,3,4,5,6,7],
    [0,0,0,0,0,0,0,0], [0,-1,-1,-1,1,0,0,0], [0,-.01,-.02,-.02,.02,.01,0,0]),
  motion_invoke: sequence('skill', [0,1,2,3,4,5,6,7],
    [0,1,0,-1,-1,0,0,0], [0,0,-1,-1,1,1,0,0], [0,-.01,-.02,-.02,.02,.01,0,0]),
  motion_leap: sequence('skill', [0,1,2,3,4,5,6,7],
    [0,2,-4,-9,-3,2,1,0], [0,-1,0,1,2,1,0,0], [0,-.02,-.03,-.02,.04,.02,0,0]),
  motion_guard: sequence('skill', [0,1,1,4,4,5,6,7],
    [0,1,2,2,2,1,0,0], [0,-1,0,1,1,0,0,0], [0,-.01,.01,.02,.02,.01,0,0]),
  motion_heal: sequence('skill', [0,1,2,2,2,1,6,7],
    [0,1,2,2,1,0,0,0], [0,0,0,0,0,0,0,0], [0,.01,.02,.02,.01,0,0,0]),
  motion_sweep: sequence('skill', [0,1,2,3,4,5,6,7],
    [0,1,2,1,0,1,0,0], [0,-1,-1,0,2,2,1,0], [0,-.02,-.04,-.02,.05,.03,.01,0]),
};

export function skillMotion(sk) {
  if (sk.id === 'shield_bash') return 'shield_bash';
  if (['heal','restore'].includes(sk.kind)) return 'motion_heal';
  if (['iron_wall','mana_shield','divine_shield'].includes(sk.id)) return 'motion_guard';
  if (['earth_splitter','ground_smash','quake'].includes(sk.id)) return 'motion_leap';
  if (['whirl_slash','spin_cleave','venom_axe'].includes(sk.id)) return 'motion_sweep';
  if (sk.kind === 'buff') return 'motion_invoke';
  if (sk.classId === 'elf') return 'motion_shoot';
  return ['mage','priest'].includes(sk.classId) ? 'motion_invoke' : 'motion_strike';
}

export function playerMotionPose(action, elapsed) {
  const a = PLAYER_MOTIONS[action === 'normal' ? 'motion_strike' : action];
  if (!a) return { lift:0, reach:0, lean:0 };
  // Frame boundaries and transform keys use the same clock. Hold the final pose
  // during recovery; never loop or squash the artwork to fake a body-size change.
  const phase = Math.max(0, Math.min(7, elapsed / .08));
  const i = Math.floor(phase), next = Math.min(7, i+1), w = phase-i;
  const mix = key => a[key][i] * (1-w) + a[key][next] * w;
  return { lift:mix('lift'), reach:mix('reach'), lean:mix('lean') };
}
