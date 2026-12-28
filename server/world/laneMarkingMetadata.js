function count(value) {
  return /^\d{1,2}$/.test(value ?? '') ? Number(value) : null;
}

function laneMarkingMetadata({ tags = {}, wayForward, ambiguousWay, oneway }) {
  const lane_markings = ['yes', 'no'].includes(tags.lane_markings) ? tags.lane_markings : undefined;
  const ambiguous = { lane_markings, divider_lane: null };
  const shared = tags['lanes:both_ways'];
  if (ambiguousWay || (shared !== undefined && count(shared) !== 0)
    || tags['turn:lanes:both_ways'] !== undefined
    || tags.centre_turn_lane === 'yes' || tags.center_turn_lane === 'yes'
    || Object.keys(tags).some(key => /^(?:oneway|lanes(?::forward|:backward|:both_ways)?):conditional$/.test(key))) {
    return ambiguous;
  }
  if (tags.oneway !== undefined && !['yes', '1', 'true', '-1', 'no', '0', 'false'].includes(tags.oneway)) {
    return ambiguous;
  }
  const hasForward = tags['lanes:forward'] !== undefined;
  const hasBackward = tags['lanes:backward'] !== undefined;
  if (!hasForward && !hasBackward) return { lane_markings };

  const total = count(tags.lanes);
  const forward = count(tags['lanes:forward']);
  const backward = count(tags['lanes:backward']);
  if (oneway) {
    // An omitted opposite-direction count is acceptable on a known one-way.
    const reverse = tags.oneway === '-1';
    const along = reverse ? backward : forward;
    const against = reverse ? forward : backward;
    const hasAgainst = reverse ? hasForward : hasBackward;
    return total > 0 && along === total && (!hasAgainst || against === 0)
      ? { lane_markings } : ambiguous;
  }
  if (typeof wayForward !== 'boolean' || !(forward > 0 && backward > 0) || forward + backward !== total) {
    return ambiguous;
  }
  // Renderer offsets increase from left to right in the segment's A→B frame.
  // The divider follows the lanes carrying traffic toward A, which use its left side.
  return { lane_markings, divider_lane: wayForward ? backward : forward };
}

module.exports = { laneMarkingMetadata };
