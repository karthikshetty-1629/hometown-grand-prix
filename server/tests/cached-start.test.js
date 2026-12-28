const { test } = require('node:test');
const assert = require('node:assert/strict');
const storage = require('../storage/localStorage');
const routeRouter = require('../routes/customTrack');
const { loadWorldData } = require('../world/worldData');
const { getFullMapPayload } = require('../world/fullMapBuilder');

test('cached preset builds clear solo and tandem starts without a listener or storage writes', async t => {
  const map = await getFullMapPayload();
  const { nodesById } = await loadWorldData();
  const nearest = (lat, lon) => [...nodesById.values()].reduce((best, node) =>
    (node.lat - lat) ** 2 + (node.lon - lon) ** 2 < (best.lat - lat) ** 2 + (best.lon - lon) ** 2 ? node : best);
  let track;
  t.mock.method(storage, 'saveFile', async (category, _filename, data) => {
    assert.equal(category, 'chunks');
    track = JSON.parse(data);
  });
  const route = routeRouter().stack[0].route.stack[0].handle;
  await route({ body: {
    startNodeId: nearest(37.3337, -121.8907).id,
    endNodeId: nearest(37.3347, -121.8815).id,
  } }, { status(code) { assert.equal(code, 201); return this; }, json() {} });
  assert.ok(track);

  const { StreetSpace } = await import('../../client/src/streetGeometry.js');
  const { chooseStartingGrid, startClearance, startingPose } = await import('../../client/src/startingGrid.js');
  const chunk = { ...map, ...track };
  const space = new StreetSpace(chunk);
  const crossing = map.map_features.find(f => f.id === 4883015231);
  assert.ok(crossing);
  assert.equal(startClearance({ ...chunk, intersections: [], map_features: [crossing] }, space)(track.start), false);
  const clear = startClearance(chunk, space);
  const solo = startingPose(chunk, null, space);
  const [rear, front] = chooseStartingGrid(chunk, space);
  assert.notDeepEqual(solo, track.start);
  assert.deepEqual(solo, rear);
  assert.ok([solo, rear, front].every(pose => clear(pose) && space.onRoad(pose)));
  assert.ok(Math.hypot(front.x - rear.x, front.z - rear.z) >= 5.5);
  assert.ok([rear, front].every(pose => pose.dirZ < 0 && Math.hypot(pose.x - track.start.x, pose.z - track.start.z) < 55));
});
