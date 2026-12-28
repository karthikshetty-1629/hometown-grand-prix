// A synthetic brake request for one incoming ambient edge, with the existing
// approach window. Neither lamp color nor this distance defines a stop line.
export function signalRequestsBrake(signal, edge, position) {
  if (!signal.approachEdge || signal.approachEdge !== edge.key
    || !signal.approachPoint || !['red', 'yellow'].includes(signal.phase)) return false;
  const dx = signal.approachPoint.x - position.x;
  const dz = signal.approachPoint.z - position.z;
  const ahead = dx * edge.dx + dz * edge.dz;
  return ahead > 3 && ahead < 16
    && Math.abs(dx * edge.dz - dz * edge.dx) < edge.segment.width_m / 2 + 2;
}
