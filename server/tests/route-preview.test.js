const { test } = require('node:test');
const assert = require('node:assert/strict');
const createRouter = require('../routes/customTrack');
const storage = require('../storage/localStorage');
const { loadWorldData } = require('../world/worldData');
const { latlonToLocalMeters, round2 } = require('../world/geo');
const { planRoute } = require('../world/routePlanner');

function invoke(handler, request) {
  const response = { code: 200 };
  const res = {
    status(code) { response.code = code; return this; },
    set(name, value) { response[name] = value; return this; },
    json(body) { response.body = body; return this; },
  };
  return handler(request, res, error => { throw error; }).then(() => response);
}

test('cached preview and creation agree for the preset and both directions of the audited one-way routes', async t => {
  const graph = await loadWorldData();
  let writes = 0, refreshes = 0, chunk;
  t.mock.method(storage, 'saveFile', async (category, _name, contents) => {
    assert.equal(category, 'chunks');
    writes++;
    chunk = JSON.parse(contents);
  });
  const router = createRouter(() => { refreshes++; });
  const handler = path => router.stack.find(layer => layer.route.path === path).route.stack[0].handle;
  const preview = handler('/preview'), create = handler('/');
  const cases = [
    ['7010406774', '7161537242', 1468, 28411123],
    ['7161537242', '7010406774', 1446, 1078136770],
    ['3678413972', '9273506333', 545, 1005094807],
    ['9273506333', '3678413972', 36, 1005094804],
    ['4908153793', '4908153796', 32, 848321825],
    ['5519449564', '5519449557', 134, 595701749],
    ['5519449557', '5519449564', 111, 595701749],
    ['12530164454', '12530164478', 120, 1354031346],
    ['12530164478', '12530164454', 120, 1354031346],
  ];
  for (const [startNodeId, endNodeId, length_m, expectedWay] of cases) {
    const pair = { startNodeId, endNodeId };
    const before = [writes, refreshes];
    const result = await invoke(preview, { query: pair });
    assert.deepEqual([writes, refreshes], before);
    assert.equal(result.code, 200);
    assert.equal(result['Cache-Control'], 'no-store');
    const { pathIds } = result.body;
    assert.deepEqual(result.body, { ...pair, pathIds, length_m });
    assert.equal(pathIds[0], startNodeId);
    assert.equal(pathIds.at(-1), endNodeId);
    const edges = pathIds.slice(1).map((id, i) => graph.adjacency.get(pathIds[i]).find(edge => edge.to === id));
    assert.ok(edges.every(Boolean));
    assert.ok(edges.some(edge => edge.osm_id === expectedWay));

    const launched = await invoke(create, { body: pair });
    assert.equal(launched.code, 201);
    assert.equal(launched.body.length_m, length_m);
    assert.deepEqual(chunk.navigation_path.map(({ x, z }) => [x, z]), pathIds.map(id => {
      const node = graph.nodesById.get(id);
      return latlonToLocalMeters(node.lat, node.lon, chunk.origin.lat, chunk.origin.lon).map(round2);
    }));
  }
  assert.equal(writes, cases.length);
  assert.equal(refreshes, cases.length);
});

test('preview and creation reject invalid pairs without creating a chunk or refreshing traffic', async t => {
  t.mock.method(storage, 'saveFile', async () => assert.fail('unexpected storage write'));
  const router = createRouter(() => assert.fail('unexpected refresh'));
  const handler = path => router.stack.find(layer => layer.route.path === path).route.stack[0].handle;
  for (const [startNodeId, endNodeId, message] of [
    ['4908153796', '4908153793', /no route/i],
    ['7010406774', '7010406774', /different points/i],
    ['unknown', '7010406774', /unknown road node/i],
    ['7010406774', undefined, /choose a start and finish/i],
    ['7010406774', '65590604', /too short/i],
  ]) {
    const pair = { startNodeId, endNodeId };
    const result = await invoke(handler('/preview'), { query: pair });
    const launched = await invoke(handler('/'), { body: pair });
    assert.equal(result.code, 400);
    assert.equal(launched.code, 400);
    assert.match(result.body.error, message);
    assert.deepEqual(launched.body, result.body);
  }
});

test('the shared planner rejects just below 30 m and accepts exactly 30 m before rounding', () => {
  for (const distance of [29.999, 30, 30.001]) {
    const graph = {
      nodesById: new Map([['A', { lat: 0, lon: 0 }], ['B', { lat: distance / 6371000 * 180 / Math.PI, lon: 0 }]]),
      adjacency: new Map([['A', [{ to: 'B', distance }]]]),
    };
    const route = planRoute(graph, 'A', 'B');
    if (distance < 30) assert.match(route.error, /too short/i);
    else assert.deepEqual(route.pathIds, ['A', 'B']);
  }
});
