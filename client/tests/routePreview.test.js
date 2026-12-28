import test from 'node:test';
import assert from 'node:assert/strict';
import { createRoutePreview } from '../src/routePreview.js';

function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
const route = (startNodeId, endNodeId) => ({ startNodeId, endNodeId, pathIds: [startNodeId, endNodeId], length_m: 50 });

test('late successes and errors cannot replace the latest preview even when returning to the same pair', async () => {
  const requests = [deferred(), deferred(), deferred()];
  const preview = createRoutePreview(() => requests.shift().promise);
  const [first, second, third] = requests;
  const a = preview.select('A', 'B');
  const b = preview.select('B', 'A');
  const c = preview.select('A', 'B');
  assert.equal(preview.state.status, 'pending');
  first.resolve(route('A', 'B'));
  await a;
  assert.equal(preview.state.status, 'pending');
  third.resolve(route('A', 'B'));
  await c;
  second.reject(new Error('No route'));
  await b;
  assert.equal(preview.readyFor('A', 'B'), true);
  assert.equal(preview.readyFor('B', 'A'), false);
});

test('reset clears pending previews and planner errors never enable launch', async () => {
  const request = deferred();
  const preview = createRoutePreview(() => request.promise);
  const pending = preview.select('A', 'B');
  await preview.select(undefined, undefined);
  request.resolve(route('A', 'B'));
  await pending;
  assert.equal(preview.state.status, 'empty');
  await assert.rejects(preview.launch('A', 'B', assert.fail, assert.fail), /valid preview/);

  for (const message of ['No route exists', 'Route is too short']) {
    const denied = createRoutePreview(async () => { throw new Error(message); });
    await denied.select('A', 'B');
    assert.deepEqual(denied.state, { status: 'error', message });
    await assert.rejects(denied.launch('A', 'B', assert.fail), /valid preview/);
  }
  const wrongPair = createRoutePreview(async () => route('B', 'A'));
  await wrongPair.select('A', 'B');
  assert.equal(wrongPair.state.status, 'error');
});

test('solo and hosting submit the validated ordered pair, and hosting uses its created track', async () => {
  const preview = createRoutePreview(async pair => route(pair.startNodeId, pair.endNodeId));
  const track = { chunk_id: 'test-track' };
  let trackRequests = 0, roomRequests = 0;
  const createTrack = async pair => {
    trackRequests++;
    assert.deepEqual(pair, { startNodeId: 'A', endNodeId: 'B' });
    return track;
  };
  const createRoom = async trackId => {
    roomRequests++;
    assert.equal(trackId, track.chunk_id);
    return { trackId };
  };
  await preview.select('A', 'B');
  await assert.rejects(preview.launch('B', 'A', createTrack, createRoom), /valid preview/);
  assert.deepEqual(await preview.launch('A', 'B', createTrack), track);
  assert.equal(roomRequests, 0);
  assert.deepEqual(await preview.launch('A', 'B', createTrack, createRoom), { trackId: track.chunk_id });
  assert.deepEqual([trackRequests, roomRequests], [2, 1]);
});

test('a pending track response cannot create a room after selection changes', async () => {
  const preview = createRoutePreview(async pair => route(pair.startNodeId, pair.endNodeId));
  await preview.select('A', 'B');
  const track = deferred();
  const launch = preview.launch('A', 'B', () => track.promise, assert.fail);
  await preview.select('A', 'C');
  track.resolve({ chunk_id: 'old-track' });
  await assert.rejects(launch, /selected route changed/);
});
