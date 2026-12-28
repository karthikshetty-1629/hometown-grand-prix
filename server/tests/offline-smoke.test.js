// Run against the offline service on 127.0.0.1:3173.
const test = require('node:test');
const assert = require('node:assert/strict');

const origin = 'http://127.0.0.1:3173';
const request = (path, body) => fetch(origin + path, {
  redirect: 'error',
  ...(body === undefined ? {} : {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  }),
});

test('offline page serves local assets under a same-origin policy and exposes no live routes', async () => {
  const page = await request('/');
  assert.equal(page.status, 200);
  assert.match(page.headers.get('content-security-policy'), /default-src 'self'/);
  const html = await page.text();
  const cssPath = html.match(/href="(\/assets\/[^"]+\.css)"/)?.[1];
  assert.ok(cssPath);
  const css = await request(cssPath);
  assert.equal(css.status, 200);
  assert.doesNotMatch(await css.text(), /fonts\.googleapis|https?:\/\//);
  const modelRoot = '/models/car-concept/';
  const model = await request(modelRoot + 'CarConcept.gltf');
  assert.equal(model.status, 200);
  const gltf = await model.json();
  for (const asset of [...gltf.buffers, ...gltf.images]) {
    if (!asset.uri) continue;
    assert.match(asset.uri, /^[\w.-]+$/);
    const response = await request(modelRoot + asset.uri);
    assert.equal(response.status, 200);
    await response.body.cancel();
  }
  for (const [path, body] of [['/api/steward', {}], ['/api/live/traffic']]) {
    const response = await request(path, body);
    assert.equal(response.status, 404);
    assert.equal((await response.json()).error, 'Unavailable in offline playtest');
  }
});

test('cached Downtown to SJSU route supports two members and a shared start', async () => {
  const world = await request('/api/world/full');
  assert.equal(world.status, 200);
  assert.match(world.headers.get('content-security-policy'), /default-src 'self'/);
  const map = await world.json();
  assert.ok(map.road_segments.length > 0);
  const market = map.road_segments.filter(s => s.osm_id === 417034059);
  assert.ok(market.length > 0);
  const snapshot = require('../../data-pipeline/map-cache/san-jose-details.json');
  const marketWay = snapshot.elements.find(e => e.type === 'way' && e.id === 417034059);
  for (const segment of market) {
    const from = marketWay.nodes.indexOf(Number(segment.from));
    const to = marketWay.nodes.indexOf(Number(segment.to));
    assert.equal(Math.abs(from - to), 1);
    assert.equal(segment.divider_lane, to > from ? 2 : 3);
  }
  assert.ok(map.road_segments.some(s => s.osm_id === 8940338 && s.lane_markings === 'no'));
  const { projectFootpath } = require('../world/geo');
  for (const [id, expected] of [[596320521, false], [832753630, true], [762193707, false], [1473485875, true]]) {
    const way = snapshot.elements.find(element => element.type === 'way' && element.id === id);
    const projected = projectFootpath({ points: way.geometry }, map.origin);
    const exists = map.footpaths.some(path => path.length === projected.length
      && path.every((point, i) => point.x === projected[i].x && point.z === projected[i].z));
    assert.equal(exists, expected, `linear footpath presence for cached way ${id}`);
  }
  const { nodes } = await (await request('/api/world/roadnetwork')).json();
  const nearest = (lat, lon) => nodes.reduce((best, node) =>
    (node.lat - lat) ** 2 + (node.lon - lon) ** 2 <
    (best.lat - lat) ** 2 + (best.lon - lon) ** 2 ? node : best);
  const route = await request('/api/routes', {
    startNodeId: nearest(37.3337, -121.8907).id,
    endNodeId: nearest(37.3347, -121.8815).id,
  });
  assert.equal(route.status, 201);
  const { chunk_id: trackId } = await route.json();
  const track = await request('/api/tracks/' + trackId);
  assert.equal(track.status, 200);
  const chunk = await track.json();
  const color = '#d5fc51';
  const host = await (await request('/api/rooms', { trackId, name: 'Smoke host', color })).json();
  const room = '/api/rooms/' + host.code;
  const guest = await (await request(room + '/join', { name: 'Smoke guest', color })).json();
  assert.equal(guest.trackId, trackId);
  const { StreetSpace } = await import('../../client/src/streetGeometry.js');
  const { startingPose } = await import('../../client/src/startingGrid.js');
  const space = new StreetSpace(map);
  const a = startingPose(chunk, host, space);
  const b = startingPose(chunk, guest, space);
  assert.ok(Math.hypot(a.x - b.x, a.z - b.z) >= 5.5);
  const sync = async (player, x) => {
    const response = await request(room + '/sync', {
      token: player.token, ready: true, state: { x, z: 0, rot: 0 },
    });
    assert.equal(response.status, 200);
    return response.json();
  };
  assert.equal((await sync(host, 1)).startAt, null);
  const started = await sync(guest, 2);
  assert.ok(started.startAt > started.serverNow);
  const hostView = await sync(host, 1);
  assert.equal(hostView.startAt, started.startAt);
  assert.equal(hostView.players.find(player => player.id === guest.playerId).state.x, 2);
  const { roomPaint } = await import('../../client/src/roomPaint.js');
  assert.equal(roomPaint(hostView.players, host.playerId), color);
  assert.equal(roomPaint(hostView.players, guest.playerId), roomPaint(guest.players, guest.playerId));
  assert.notEqual(roomPaint(hostView.players, guest.playerId), color);
});
