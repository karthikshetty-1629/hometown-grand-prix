import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import storage from '../../server/storage/localStorage.js';
import world from '../../server/world/worldData.js';
import mapBuilder from '../../server/world/fullMapBuilder.js';
import planner from '../../server/world/routePlanner.js';
import { directedLanes } from '../src/streetGeometry.js';

test('explicit one-way tags override junction defaults in routing and ambient lanes', async t => {
  // Read the synthetic snapshot through the same ingestion and projection
  // path as the installed map, without touching the actual cache.
  const cases = [
    { tags: { junction: 'roundabout', oneway: 'no' }, directions: [true, true] },
    { tags: { junction: 'roundabout', oneway: '0' }, directions: [true, true] },
    { tags: { junction: 'roundabout', oneway: 'false' }, directions: [true, true] },
    { tags: { junction: 'roundabout', oneway: '-1' }, directions: [false, true] },
    { tags: { junction: 'roundabout' }, directions: [true, false] },
    { tags: { junction: 'roundabout', oneway: 'unknown' }, directions: [true, false] },
    { tags: { junction: 'circular' }, directions: [true, true] },
    { tags: { junction: 'circular', oneway: 'yes' }, directions: [true, false] },
    { tags: { oneway: '1' }, directions: [true, false] },
    { tags: { oneway: 'true' }, directions: [true, false] },
    { tags: {}, directions: [true, true] },
  ];
  const elements = cases.map(({ tags }, i) => ({
    type: 'way', id: 100 + i, nodes: [2 * i + 1, 2 * i + 2],
    geometry: [{ lat: 37.333, lon: -121.89 + i * .001 }, { lat: 37.334, lon: -121.89 + i * .001 }],
    tags: { highway: 'residential', ...tags },
  }));
  t.mock.method(fs, 'readFile', async file => {
    assert.ok(file.endsWith('/data-pipeline/map-cache/san-jose-details.json'));
    return JSON.stringify({ elements });
  });
  t.mock.method(storage, 'readFile', async () => '[]');

  const graph = await world.loadWorldData();
  const { road_segments } = await mapBuilder.getFullMapPayload();
  const lanes = directedLanes(road_segments);
  for (const [i, { tags, directions }] of cases.entries()) {
    const [a, b] = elements[i].nodes.map(String);
    for (const [j, [from, to]] of [[a, b], [b, a]].entries()) {
      const label = `${JSON.stringify(tags)} ${from} → ${to}`;
      const plan = planner.planRoute(graph, from, to);
      assert.equal(!!plan.pathIds, directions[j], label);
      assert.equal(lanes.some(lane => lane.from === from && lane.to === to), directions[j], label);
    }
  }
});
