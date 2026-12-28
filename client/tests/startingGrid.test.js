import test from 'node:test';
import assert from 'node:assert/strict';
import { StreetSpace } from '../src/streetGeometry.js';
import { chooseStartingGrid, startingPose } from '../src/startingGrid.js';

const p = (x, z) => ({ x, z });
function street(path, width = 5, buildings = []) {
  const chunk = {
    start: { x: 0.5, z: 0, dirX: 0, dirZ: 1 },
    navigation_path: path,
    checkpoints: [path.at(-1)],
    road_segments: path.slice(1).map((b, i) => ({ a: path[i], b, width_m: width })),
    buildings,
  };
  return [chunk, new StreetSpace(chunk)];
}

test('narrow road uses two longitudinal slots with stable membership and solo keeps its spawn', () => {
  const [chunk, space] = street([p(0, 0), p(0, 40)]);
  const players = [{ id: 'host' }, { id: 'guest' }];
  const host = startingPose(chunk, { players: players.slice(0, 1), playerId: 'host' }, space);
  const guest = startingPose(chunk, { players, playerId: 'guest' }, space);
  assert.deepEqual(host, startingPose(chunk, { players, playerId: 'host' }, space));
  assert.equal(host.x, guest.x);
  assert.ok(guest.z - host.z >= 5.5);
  assert.equal(guest.dirZ, 1);
  assert.equal(startingPose(chunk, null, space), chunk.start);
});

test('turning grid slots face along their own directed street segments', () => {
  const [chunk, space] = street([p(0, 0), p(0, 6), p(40, 6)]);
  const [rear, front] = chooseStartingGrid(chunk, space);
  assert.equal(rear.dirZ, 1);
  assert.equal(front.dirX, 1);
  assert.ok(Math.hypot(front.x - rear.x, front.z - rear.z) >= 5.5);
});

test('short, too narrow, or blocked starts never fall back to overlapping slots', () => {
  assert.equal(chooseStartingGrid(...street([p(0, 0), p(0, 12)])), null);
  assert.equal(chooseStartingGrid(...street([p(0, 0), p(0, 40)], 2)), null);
  const building = { footprint: [p(-2, 0), p(2, 0), p(2, 30), p(-2, 30)] };
  assert.equal(chooseStartingGrid(...street([p(0, 0), p(0, 40)], 5, [building])), null);
});
