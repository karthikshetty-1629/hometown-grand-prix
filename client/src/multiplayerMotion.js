const DEFAULT_WINDOW_MS = 180;
const TELEPORT_DISTANCE_M = 35;

const clamp01 = value => Math.max(0, Math.min(1, value));
const shortestAngle = (from, to) => ((to - from + 540) % 360) - 180;

export function sampleRemoteMotion(motion, now) {
  if (!motion) return null;
  const t = clamp01((now - motion.startedAt) / motion.duration);
  return {
    x: motion.from.x + (motion.to.x - motion.from.x) * t,
    z: motion.from.z + (motion.to.z - motion.from.z) * t,
    rot: motion.from.rot + shortestAngle(motion.from.rot, motion.to.rot) * t,
  };
}

export function updateRemoteMotion(motion, state, now, duration = DEFAULT_WINDOW_MS) {
  if (!motion) return { from: state, to: state, startedAt: now, duration: 1 };
  const current = sampleRemoteMotion(motion, now);
  const distance = Math.hypot(state.x - current.x, state.z - current.z);
  if (distance > TELEPORT_DISTANCE_M) return { from: state, to: state, startedAt: now, duration: 1 };
  return { from: current, to: state, startedAt: now, duration };
}
