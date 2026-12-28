import test from 'node:test';
import assert from 'node:assert/strict';
import { StreetSpace } from '../src/streetGeometry.js';
import { chooseStartingGrid, resetCarAtStart, startClearance, startingPose } from '../src/startingGrid.js';
import { crosswalkStripes, mappedCrosswalks } from '../src/crosswalks.js';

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

test('solo and tandem starts clear the same painted crossing and junction; free drive stays put', () => {
  const [chunk, space] = street([p(0, 0), p(0, 70)], 7);
  chunk.intersections = [{ ...p(0, 0), width_m: 7 }];
  chunk.map_features = [{ ...p(0, 0), id: 1, kind: 'crossing', tags: { crossing: 'marked' } }];
  const crossings = mappedCrosswalks(chunk, space);
  assert.ok(crosswalkStripes(crossings[0]).length > 0);
  const clear = startClearance(chunk, space);
  assert.equal(clear(chunk.start), false);
  const solo = startingPose(chunk, null, space);
  const [rear, front] = chooseStartingGrid(chunk, space);
  assert.ok([solo, rear, front].every(clear));
  assert.deepEqual(solo, rear);
  assert.ok(front.z - rear.z >= 5.5);
  assert.equal(startingPose(chunk, null, space, 'drive'), chunk.start);
});

test('blocked, wrong-way, gated and finish-adjacent routes keep the original solo start', () => {
  for (const reason of ['blocked', 'wrong-way', 'gated', 'finish-adjacent']) {
    const finish = reason === 'finish-adjacent' ? 12 : 70;
    const [chunk] = street([p(0, 0), p(0, finish)], 7);
    chunk.intersections = [{ ...p(0, 0), width_m: reason === 'blocked' ? 110 : 7 }];
    if (reason === 'wrong-way') Object.assign(chunk.road_segments[0], { oneway: true, travel: -1 });
    if (reason === 'gated') chunk.checkpoints.unshift(p(0, 4));
    assert.equal(startingPose(chunk, null, new StreetSpace(chunk)), chunk.start, reason);
  }
});

test('reset leaves the car untouched when the assigned slot is occupied', () => {
  const car = { position: { set() { assert.fail('an occupied reset moved the car'); } }, heading: 1, speed: 10 };
  const spawn = { x: 0, z: 20, dirX: 0, dirZ: 1 };
  assert.equal(resetCarAtStart(car, spawn, [p(0, 24)], []), false);
  assert.equal(resetCarAtStart(car, spawn, [], [p(2, 20)]), false);
  assert.equal(car.speed, 10);
  assert.equal(car.heading, 1);
  car.position.set = (...args) => assert.deepEqual(args, [0, 0, 20]);
  assert.equal(resetCarAtStart(car, spawn, [p(0, 26)], [p(4, 20)]), true);
  assert.equal(car.heading, 0);
  assert.equal(car.speed, 0);
});
