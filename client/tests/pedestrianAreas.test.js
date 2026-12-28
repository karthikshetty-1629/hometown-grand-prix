import test from 'node:test';
import assert from 'node:assert/strict';
import worldData from '../../server/world/worldData.js';

const { isPedestrianAreaBoundary } = worldData;
const polygon = { tags: { highway: 'pedestrian', area: 'yes' }, nodes: [1, 2, 3, 4, 1] };

test('explicit pedestrian polygon is filtered independently of its adjacent sidewalk', () => {
  const sidewalk = { tags: { highway: 'footway', footway: 'sidewalk' }, nodes: [1, 2, 3] };
  assert.deepEqual([polygon, sidewalk].filter(way => !isPedestrianAreaBoundary(way)), [sidewalk]);
});

test('ordinary linear pedestrian ways, footways and paths are retained', () => {
  for (const highway of ['pedestrian', 'footway', 'path']) {
    assert.equal(isPedestrianAreaBoundary({ tags: { highway, area: 'no' }, nodes: [1, 2, 3] }), false);
  }
});

test('missing or ambiguous tags, open ways, and degenerate rings are retained', () => {
  for (const tags of [undefined, {}, { highway: 'pedestrian' }, { area: 'yes' },
    { highway: 'pedestrian', area: 'unknown' }, { highway: 'footway', area: 'yes' }]) {
    assert.equal(isPedestrianAreaBoundary({ ...polygon, tags }), false);
  }
  for (const nodes of [undefined, [1, 2, 3, 4], [1, 2, 1, 1]]) {
    assert.equal(isPedestrianAreaBoundary({ ...polygon, nodes }), false);
  }
});
