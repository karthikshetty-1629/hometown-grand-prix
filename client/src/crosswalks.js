export function mappedCrosswalks(chunk, space) {
  const crossings = [];
  for (const feature of chunk.map_features ?? []) {
    const tags = feature.tags ?? {};
    if (feature.kind !== 'crossing' || ['no', 'unmarked'].includes(tags.crossing)
      || tags['crossing:markings'] === 'no') continue;
    if (Math.hypot(feature.x - chunk.start.x, feature.z - chunk.start.z) > 900) continue;
    const hit = space.nearest(feature);
    if (!hit || hit.distance > 3 || crossings.some(c => Math.hypot(c.x - hit.x, c.z - hit.z) < 5)) continue;
    const { segment } = hit;
    const dx = segment.b.x - segment.a.x, dz = segment.b.z - segment.a.z;
    const length = Math.hypot(dx, dz);
    if (!length) continue;
    crossings.push({ ...hit, featureId: feature.id, dirX: dx / length, dirZ: dz / length });
  }
  return crossings;
}

export function crosswalkStripes(crossing) {
  const { x, z, dirX, dirZ, segment } = crossing;
  const stripes = [];
  for (let offset = -segment.width_m / 2 + .5; offset < segment.width_m / 2 - .3; offset += 1.1) {
    stripes.push({ x: x + dirZ * offset, z: z - dirX * offset, width: .5, length: 2.4, dirX, dirZ });
  }
  return stripes;
}
