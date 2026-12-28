// Resolve a single through-way approach from cached topology. The result is
// an ambient simulation edge, not a lane or a real-world movement authority.
function signalApproach(feature, physicalAdjacency, segmentFor) {
  const tags = feature.tags ?? {};
  const direction = tags['traffic_signals:direction'];
  if (tags.highway !== 'traffic_signals' || !['forward', 'backward'].includes(direction)
    || (tags.direction !== undefined && tags.direction !== direction)
    || tags.crossing_ref === 'pedestrian_scramble') return undefined;

  const node = String(feature.id);
  const edges = physicalAdjacency.get(node) ?? [];
  // Two neighbors on one way are needed to distinguish a through-way
  // approach from a junction, clipped endpoint, or detached control.
  if (edges.length !== 2 || edges[0].osm_id == null || edges[0].osm_id !== edges[1].osm_id
    || edges.some(edge => edge.ambiguousWay || typeof edge.wayForward !== 'boolean')
    || edges[0].wayForward === edges[1].wayForward) return undefined;
  const incoming = edges.find(edge => edge.wayForward === (direction === 'backward'));
  const wayTags = incoming.tags ?? {};
  if (wayTags.junction === 'roundabout'
    || Object.keys(wayTags).some(key => /^(?:oneway|access|vehicle|motor_vehicle|motorcar):/.test(key))
    || (wayTags.oneway !== undefined && !['yes', '1', 'true', '-1', 'no', '0', 'false'].includes(wayTags.oneway))
    || ['access', 'vehicle', 'motor_vehicle', 'motorcar'].some(key =>
      wayTags[key] !== undefined && !['yes', 'permissive', 'designated'].includes(wayTags[key]))
    || (incoming.oneway && incoming.travel !== -1)) return undefined;

  const segment = segmentFor(node, incoming.to);
  if (!segment || segment.osm_id !== incoming.osm_id
    || Math.hypot(segment.a.x - segment.b.x, segment.a.z - segment.b.z) < .2) return undefined;
  const sign = segment.from === incoming.to && segment.to === node ? 1
    : segment.from === node && segment.to === incoming.to ? -1 : 0;
  if (!sign || (segment.oneway && segment.travel !== sign)) return undefined;
  return `${segment.id}:${sign}`;
}

module.exports = { signalApproach };
