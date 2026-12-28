import test from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine, Scene, Vector3 } from '@babylonjs/core';
import { CameraRig } from '../src/cameraRig.js';
import { GROUND_SURFACE_Y, ROAD_SURFACE_Y } from '../src/sceneDimensions.js';

test('overhead camera separates modeled road and terrain depths on a 16-bit buffer', t => {
  const engine = new NullEngine();
  t.after(() => engine.dispose());
  t.mock.method(CameraRig.prototype, '_bindViewSwitch', () => {});
  const rig = new CameraRig(new Scene(engine));
  const car = Vector3.Zero();
  rig.update(.1, car, 0);
  assert.equal(rig.camera.minZ, .1);
  const baseline = rig.camera.getProjectionMatrix().clone();

  rig.modeIndex = 1;
  rig.update(.1, car, 0);
  assert.equal(rig.mode, 'drone');
  const overhead = rig.camera.getProjectionMatrix().clone();
  const encode = (z, projection) => Math.round(
    (Vector3.TransformCoordinates(new Vector3(0, 0, z), projection).z + 1) / 2 * 65535
  );
  // Test the same center ray for both projections. The nominal overhead camera
  // is 26 m behind, looking from 32 m high at a target 1 m above the road.
  const depthGap = (ROAD_SURFACE_Y - GROUND_SURFACE_Y) * Math.hypot(26, 31) / 31;
  let baselineTie = false;
  for (let z = 30; z <= 55; z += .05) {
    baselineTie ||= encode(z, baseline) === encode(z + depthGap, baseline);
    assert.ok(encode(z, overhead) < encode(z + depthGap, overhead));
  }
  assert.ok(baselineTie);

  rig.modeIndex = 2;
  rig.update(.1, car, 0);
  assert.equal(rig.camera.minZ, .1);
  assert.equal(rig.camera.maxZ, 1400);
});
