import test from 'node:test';
import assert from 'node:assert/strict';
import { CityLife } from '../src/cityLife.js';
import { racerFootprint, trafficOverlapsRacer } from '../src/trafficClearance.js';

test('traffic sweep detects a perpendicular racer but clears the adjacent lane', () => {
  const origin = { x: 0, z: 0 };
  const crossing = racerFootprint({ x: 0, z: 8, rot: 90 });
  assert.equal(trafficOverlapsRacer(origin, 0, 1, 0, crossing), false);
  assert.equal(trafficOverlapsRacer(origin, 0, 1, 5, crossing), true);
  const adjacent = racerFootprint({ x: 3, z: 8, rot: 0 });
  assert.equal(trafficOverlapsRacer(origin, 0, 1, 10, adjacent), false);
});

function trafficScene() {
  const position = { x: 0, z: 0, set(x, _y, z) { this.x = x; this.z = z; } };
  const edge = { a: { x: 0, z: 0 }, b: { x: 0, z: 25 }, dx: 0, dz: 1, len: 25, segment: { speed_limit_kmh: 50 } };
  const root = { position, rotation: { y: 0 }, enabled: true,
    isEnabled() { return this.enabled; }, setEnabled(value) { this.enabled = value; } };
  const life = Object.create(CityLife.prototype);
  const car = { root, edge, speed: 9, cruise: 9 };
  Object.assign(life, {
    cars: [car], people: [], clock: 0, sequence: 0,
    edges: [
      { ...edge, a: { x: 100, z: 0 } },
      { ...edge, a: { x: 110, z: 0 } },
      { ...edge, a: { x: 160, z: 0 } },
    ],
    chunk: { streetSpace: { inBuilding: p => p.x === 100 } },
  });
  return { life, car, position };
}

test('ambient traffic stops before a stationary remote racer and resumes after it clears', () => {
  const { life, car, position } = trafficScene();
  const local = { x: -10, z: 0, rot: 0, speedMps: 0 };
  const remote = { x: 0, z: 4.1, rot: 90 };
  life.update(.1, local, assert.fail, [remote]);
  assert.equal(position.z, 0);
  assert.equal(car.speed, 0);
  life.update(.1, local, assert.fail, [{ ...remote, x: 10 }]);
  assert.ok(position.z > 0);
});

test('traffic already intersecting a stationary racer relocates clear of both racers', () => {
  const { life, car, position } = trafficScene();
  life.update(.1, { x: 0, z: 0, rot: 0, speedMps: 0 }, assert.fail, [{ x: 110, z: 0, rot: 0 }]);
  assert.equal(position.x, 160);
  assert.equal(car.speed, 0);
});

test('a failed respawn waits, rechecks the current racer positions, and recovers when clear', () => {
  const { life, car, position } = trafficScene();
  life.edges = life.edges.filter(edge => edge.a.x === 110);
  const local = { x: 0, z: 0, rot: 0, speedMps: 0 };
  const blockingRemote = { x: 110, z: 0, rot: 0 };
  const respawn = life.respawn;
  let attempts = 0;
  life.respawn = function (...args) {
    attempts++;
    return respawn.apply(this, args);
  };

  assert.equal(life.update(.1, local, assert.fail, [blockingRemote]).traffic, 0);
  assert.equal(attempts, 1);
  assert.equal(car.root.isEnabled(), false);
  life.update(1, local, assert.fail, []);
  assert.equal(attempts, 1);
  assert.equal(life.update(1.1, local, assert.fail, [blockingRemote]).traffic, 0);
  assert.equal(attempts, 2);
  assert.equal(position.x, 0);

  const result = life.update(2.1, local, assert.fail, [{ ...blockingRemote, x: 140 }]);
  assert.equal(attempts, 3);
  assert.equal(result.traffic, 1);
  assert.equal(position.x, 110);
  assert.equal(position.z, 0);
  assert.equal(car.speed, 0);
  assert.equal(car.retryRespawnAt, undefined);
});
