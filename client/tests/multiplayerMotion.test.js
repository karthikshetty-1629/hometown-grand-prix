import test from 'node:test';
import assert from 'node:assert/strict';
import { sampleRemoteMotion, updateRemoteMotion } from '../src/multiplayerMotion.js';

test('remote cars interpolate between network updates', () => {
  let motion = updateRemoteMotion(null, { x: 0, z: 0, rot: 0 }, 0);
  motion = updateRemoteMotion(motion, { x: 18, z: 9, rot: 90 }, 10, 180);
  assert.deepEqual(sampleRemoteMotion(motion, 100), { x: 9, z: 4.5, rot: 45 });
  assert.deepEqual(sampleRemoteMotion(motion, 250), { x: 18, z: 9, rot: 90 });
});

test('rotation takes the shortest path across north', () => {
  let motion = updateRemoteMotion(null, { x: 0, z: 0, rot: 350 }, 0);
  motion = updateRemoteMotion(motion, { x: 1, z: 0, rot: 10 }, 10, 100);
  assert.equal(sampleRemoteMotion(motion, 60).rot, 360);
});

test('large corrections snap instead of crossing the map', () => {
  let motion = updateRemoteMotion(null, { x: 0, z: 0, rot: 0 }, 0);
  motion = updateRemoteMotion(motion, { x: 100, z: 0, rot: 180 }, 10);
  assert.deepEqual(sampleRemoteMotion(motion, 10), { x: 100, z: 0, rot: 180 });
});
