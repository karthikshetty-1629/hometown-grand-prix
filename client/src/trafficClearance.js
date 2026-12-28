export function racerFootprint({ x, z, rot }) {
  const yaw = rot * Math.PI / 180;
  return { x, z, dx: Math.sin(yaw), dz: Math.cos(yaw) };
}

// Treat the ambient car's straight movement as one swept rectangle. Test
// both cars' axes so a perpendicular racer at a crossing can block the move.
export function trafficOverlapsRacer(origin, dx, dz, distance, racer) {
  const x = racer.x - origin.x - dx * distance / 2;
  const z = racer.z - origin.z - dz * distance / 2;
  if (Math.abs(x) > 6 + distance / 2 || Math.abs(z) > 6 + distance / 2) return false;

  const along = Math.abs(dx * racer.dx + dz * racer.dz);
  const across = Math.abs(dx * racer.dz - dz * racer.dx);
  const length = 2.35 + distance / 2;
  const width = 1.12;
  const racerLength = 2.35;
  const racerWidth = 1.43;
  return Math.abs(x * dx + z * dz) < length + racerLength * along + racerWidth * across
    && Math.abs(x * dz - z * dx) < width + racerLength * across + racerWidth * along
    && Math.abs(x * racer.dx + z * racer.dz) < racerLength + length * along + width * across
    && Math.abs(x * racer.dz - z * racer.dx) < racerWidth + length * across + width * along;
}
