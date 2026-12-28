export function laneMarkingLayout(segment) {
  const { lanes, width_m: width, oneway, divider_lane: divider } = segment;
  if (segment.lane_markings === 'no' || !segment.draw_markings || lanes < 2 || divider === null) return [];
  return Array.from({ length: lanes - 1 }, (_, i) => {
    const lane = i + 1;
    const offset = -width / 2 + lane * width / lanes;
    const opposing = !oneway && (divider === undefined ? Math.abs(offset) < .2 : lane === divider);
    return { offset, opposing };
  });
}
