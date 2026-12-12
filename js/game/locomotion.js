const TAU = Math.PI * 2;

// One cycle is a full left/right stride. Distance, not frame time, drives the feet.
export function advanceGait(entity, distance, dt, strideLength = 1.8) {
  const validDistance = Number.isFinite(distance) && distance > 0 && distance < 4 && !entity.dead ? distance : 0;
  if (validDistance) entity.walkPhase = ((entity.walkPhase || 0) + validDistance / strideLength * TAU) % TAU;
  const target = validDistance > 0.00001 ? 1 : 0;
  const response = 1 - Math.exp(-Math.max(0, dt) * (target ? 16 : 12));
  entity.walkWeight = (entity.walkWeight || 0) + (target - (entity.walkWeight || 0)) * response;
  if (entity.dead || entity.walkWeight < 0.001) entity.walkWeight = 0;
  const facing = entity.facing || { x: 0, y: 1 };
  const angle = Math.atan2(facing.y, facing.x);
  const previous = entity.visualAngle ?? angle;
  const difference = Math.atan2(Math.sin(angle - previous), Math.cos(angle - previous));
  entity.visualAngle = previous + difference * (1 - Math.exp(-Math.max(0, dt) * 18));
  entity.visualFacing = { x: Math.cos(entity.visualAngle), y: Math.sin(entity.visualAngle) };
  // Renderer passes a projected copy to drawMonsterSprite. Keep the last clear
  // left/right heading here on the actual monster, even while it is offscreen.
  const screenX = entity.visualFacing.x - entity.visualFacing.y;
  if (entity.type && Math.abs(screenX) > 0.18) entity.spriteFacing = Math.sign(screenX);
}

export function footPose(phase, side, turn, weight) {
  const swing = Math.sin(phase + (side < 0 ? Math.PI : 0));
  return {
    stride: weight ? swing * 3.2 * turn * weight : 0,
    lift: Math.pow(Math.max(0, swing), 1.4) * 2.3 * weight,
    lateral: side * (3.6 - turn * 2.6),
  };
}

export function monsterStride(family, size = 1) {
  const base = family === 'spider' ? 1.15 : family === 'quadruped' ? 2.2 : 1.8;
  return base * Math.max(0.65, Math.sqrt(size));
}

// Eight distinct poses per stride, with alternating contact and swing phases.
export function monsterLimbPose(phase, limb, family, weight = 1) {
  const frame = Math.floor(((phase % TAU + TAU) % TAU) / TAU * 8);
  const soft = ['slime', 'serpent', 'plant'].includes(family);
  const offset = soft ? limb * 0.8 : (limb % 2) * Math.PI;
  const swing = Math.sin(frame / 8 * TAU + offset);
  return {
    stride: swing * (soft ? 0.025 : 0.065) * weight,
    lift: Math.max(0, swing) * (soft ? 0.012 : 0.045) * weight,
  };
}

// Eight poses made from the monster's own ready cell. Fill each destination
// pixel once by looking back into the intact silhouette. Independently moving
// rectangles leave cracks whenever a rectangle boundary crosses a paw.
function makeWalkStrip(sheet, def, poseAt) {
  const a = def.art, c = sheet.cell;
  const strip = document.createElement('canvas');
  strip.width = strip.height = c;
  const painter = strip.getContext('2d', { willReadFrequently: true });
  if (!painter) return null;
  painter.drawImage(sheet.src, 3 * c, a.row * c, c, c, 0, 0, c, c);
  const rgba = painter.getImageData(0, 0, c, c).data;
  const source = new Uint32Array(rgba.buffer);
  let x0 = c, y0 = c, x1 = -1, y1 = -1;
  for (let i = 0; i < source.length; i++) {
    if (!rgba[i * 4 + 3]) continue;
    const x = i % c, y = Math.floor(i / c);
    x0 = Math.min(x0, x); x1 = Math.max(x1, x);
    y0 = Math.min(y0, y); y1 = Math.max(y1, y);
  }
  if (y1 < y0) return null;
  const body = a.bodyHeight * c / 384;
  const pad = Math.ceil(body * 0.07) + 1;
  const w = x1 - x0 + 1 + 2 * pad, h = y1 - y0 + 1 + 2;
  x0 -= pad;
  y0--;
  strip.width = w * 8; strip.height = h;
  const output = painter.createImageData(w, h);
  const pixels = new Uint32Array(output.data.buffer);
  const footOffsets = new Int16Array(8);
  const leg = Math.max(2, body * (def.family === 'spider' ? 0.28 : 0.36));
  const hip = Math.max(y0, Math.floor(y1 - leg));
  const center = a.centerX * c / 384;
  // Smoothly blend the front and back supports over the middle of the body.
  // The transition is wider than the largest travel to prevent foldover.
  const half = Math.max(2 * pad, a.bodyWidth * c / 384 * 0.18);
  const side = Float32Array.from({ length: w }, (_, i) => Math.max(-1, Math.min(1, (x0 + i - center) / half)));
  // Keep the full upper silhouette unchanged across the cycle.
  for (let y = y0 + 1; y <= hip; y++) {
    const start = y * c + x0 + pad;
    pixels.set(source.subarray(start, start + w - 2 * pad), (y - y0) * w + pad);
  }
  const bottom = (data, width) => {
    for (let i = data.length - 1; i >= 3; i -= 4) {
      if (data[i] >= 128) return Math.floor(i / (4 * width));
    }
    return 0;
  };
  const floor = bottom(rgba, c) - y0;
  for (let frame = 0; frame < 8; frame++) {
    const phase = (frame + 0.1) * TAU / 8;
    // Mid-swing is the highest point, a quarter stride after extension.
    const travel = body * poseAt(phase + TAU / 4).stride;
    const lift = body * (poseAt(phase).lift - poseAt(phase + TAU / 2).lift);
    for (let y = hip + 1; y <= y1 + 1; y++) {
      const t = Math.max(0, Math.min(1, (y - hip) / leg));
      const blend = t * t * (3 - 2 * t);
      const row = (y - y0) * w;
      for (let i = 0; i < w; i++) {
        const sx = x0 + i + Math.round(travel * blend * side[i]);
        const sy = y + Math.round(Math.max(0, -lift * side[i]) * blend);
        pixels[row + i] = sx >= 0 && sx < c && sy >= 0 && sy < c ? source[sy * c + sx] : 0;
      }
    }
    // The original stance can have one paw drawn several pixels below the
    // other. Match its contact line when weight transfers to the higher paw.
    footOffsets[frame] = floor - bottom(output.data, w);
    painter.putImageData(output, frame * w, 0);
  }
  return { strip, x0, y0, w, h, footOffsets };
}

// Cache once per atlas row, not per monster. Released with the area sheet.
export function drawGroundedWalk(ctx, sheet, def, phase, scale, poseAt) {
  if (typeof document === 'undefined') return false;
  const a = def.art;
  const walks = sheet.walks ??= new Map();
  if (!walks.has(a.row)) {
    try {
      walks.set(a.row, makeWalkStrip(sheet, def, poseAt));
    } catch (err) {
      // Cross-origin canvases can be drawable but forbid pixel readback.
      if (err.name !== 'SecurityError') throw err;
      walks.set(a.row, null);
    }
  }
  const cached = walks.get(a.row);
  if (!cached) return false;
  const { strip, x0, y0, w, h, footOffsets } = cached;
  const frame = Math.floor(((phase % TAU + TAU) % TAU) / TAU * 8) % 8;
  const size = 384 * scale / sheet.cell;
  ctx.drawImage(strip, frame * w, 0, w, h, x0 * size - a.centerX * scale,
    (y0 + footOffsets[frame]) * size - a.footY * scale, w * size, h * size);
  return true;
}
