import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Color3, NullEngine, Scene } from '@babylonjs/core';
import { createDetailedVehicle, loadVehicleAssets } from '../src/vehicleAssets.js';
import { ROAD_SURFACE_Y } from '../src/sceneDimensions.js';

test('bundled car has grounded tires and normal body clearance', async () => {
  const dir = new URL('../public/models/car-concept/', import.meta.url);
  const gltf = JSON.parse(readFileSync(new URL('CarConcept.gltf', dir)));
  for (const asset of [...gltf.buffers, ...gltf.images]) {
    if (!asset.uri) continue;
    const bytes = readFileSync(new URL(asset.uri, dir));
    const type = asset.uri.endsWith('.png') ? 'image/png' : 'application/octet-stream';
    asset.uri = `data:${type};base64,${bytes.toString('base64')}`;
  }
  const engine = new NullEngine();
  try {
    const scene = new Scene(engine);
    await loadVehicleAssets(scene, '', 'data:' + JSON.stringify(gltf));
    const car = createDetailedVehicle(scene);
    const bounds = car.getHierarchyBoundingVectors(true);
    const underside = car.getChildMeshes().find(mesh => mesh.name.endsWith('BodyUnderside'));
    assert.ok(Math.abs(bounds.min.y - ROAD_SURFACE_Y) < .001);
    assert.ok(underside.getBoundingInfo().boundingBox.minimumWorld.y < .4);
    assert.ok(bounds.max.y < 1.6);

    const guest = createDetailedVehicle(scene, { name: 'guest', bodyColor: Color3.Red() });
    const ghost = createDetailedVehicle(scene, { name: 'ghost', bodyColor: Color3.Blue(), alpha: .45 });
    const panel = (vehicle, suffix) => vehicle.getChildMeshes().find(mesh => mesh.name.endsWith(suffix));
    for (const suffix of ['BodyHood', 'BodyRoofPanel', 'BodyRearPanelsColor1']) {
      assert.deepEqual(panel(guest, suffix).material.albedoColor.asArray(), [1, 0, 0]);
      assert.deepEqual(panel(ghost, suffix).material.albedoColor.asArray(), [0, 0, 1]);
      assert.notEqual(panel(car, suffix).material, panel(guest, suffix).material);
      assert.equal(panel(ghost, suffix).material.alpha, .45);
      assert.equal(panel(ghost, suffix).material.needAlphaBlendingForMesh(panel(ghost, suffix)), true);
    }
    assert.equal(panel(car, 'BodyWindshield').material, panel(guest, 'BodyWindshield').material);
    assert.notEqual(panel(ghost, 'BodyWindshield').material, panel(guest, 'BodyWindshield').material);
  } finally {
    engine.dispose();
  }
});
