import test from 'node:test';
import assert from 'node:assert/strict';
import { NullEngine, Scene, Vector3 } from '@babylonjs/core';
import resolver from '../../server/world/signalApproach.js';
import world from '../../server/world/fullMapBuilder.js';
import { directedLanes, placeCurbFeature, StreetSpace } from '../src/streetGeometry.js';
import { signalRequestsBrake } from '../src/signalBraking.js';
import { CityLife } from '../src/cityLife.js';
import { buildIntersectionProps } from '../src/roadProps.js';

const { signalApproach } = resolver;
const point = (x, z) => ({ x, z });
const segment = (id, from, to, a, b, extra = {}) =>
  ({ id, osm_id: 9, from, to, a, b, width_m: 8, speed_limit_kmh: 40, ...extra });

function fixture({ reversed = false, oneway = 0 } = {}) {
  const roads = [
    reversed
      ? segment(1, 'n', 'a', point(0, 0), point(0, -20), { oneway: !!oneway, travel: -oneway })
      : segment(1, 'a', 'n', point(0, -20), point(0, 0), { oneway: !!oneway, travel: oneway }),
    reversed
      ? segment(2, 'b', 'n', point(0, 20), point(0, 0), { oneway: !!oneway, travel: -oneway })
      : segment(2, 'n', 'b', point(0, 0), point(0, 20), { oneway: !!oneway, travel: oneway }),
    segment(3, 'c', 'd', point(-20, 0), point(20, 0)),
  ];
  const edges = [
    { to: 'a', osm_id: 9, wayForward: false, oneway: !!oneway, travel: -oneway },
    { to: 'b', osm_id: 9, wayForward: true, oneway: !!oneway, travel: oneway },
  ];
  const feature = direction => ({ id: 'n', tags: { highway: 'traffic_signals', 'traffic_signals:direction': direction } });
  const resolve = (direction, nodeEdges = edges, node = feature(direction)) =>
    signalApproach(node, new Map([['n', nodeEdges]]), (a, b) =>
      roads.find(r => (r.from === a && r.to === b) || (r.from === b && r.to === a)));
  return { roads, edges, feature, resolve };
}

test('forward and backward bind the incoming directed edge with either storage orientation', () => {
  for (const reversed of [false, true]) {
    const { roads, resolve } = fixture({ reversed });
    const lanes = directedLanes(roads);
    assert.equal(resolve('forward'), reversed ? '1:-1' : '1:1');
    assert.equal(resolve('backward'), reversed ? '2:1' : '2:-1');
    assert.equal(lanes.find(lane => lane.key === resolve('forward')).to, 'n');
    assert.equal(lanes.find(lane => lane.key === resolve('backward')).from, 'b');
  }
});

test('colored lamp meshes project beyond the housing on the face toward the incoming car', t => {
  const engine = new NullEngine();
  t.after(() => engine.dispose());
  for (const reversed of [false, true]) {
    const { roads, resolve } = fixture({ reversed });
    const space = new StreetSpace({ road_segments: roads, buildings: [] });
    for (const direction of ['forward', 'backward']) {
      const scene = new Scene(engine);
      try {
        const approachEdge = resolve(direction);
        const incoming = directedLanes(roads).find(edge => edge.key === approachEdge);
        const { poles, signals } = buildIntersectionProps(scene, [
          { id: 123, x: 0, z: 0, kind: 'traffic_signals', approach_edge: approachEdge },
        ], space);
        assert.equal(poles.length, 1);
        const head = scene.getMeshByName('signal-head');
        assert.ok(head);
        head.computeWorldMatrix(true);
        const front = new Vector3(-incoming.dx, 0, -incoming.dz);
        const housingFront = Math.max(...head.getBoundingInfo().boundingBox.vectorsWorld
          .map(corner => Vector3.Dot(corner, front)));
        for (const { color, m } of signals[0].lamps) {
          const lamp = scene.getMeshByName('lamp-' + color);
          assert.equal(lamp.material, m);
          assert.ok(lamp.position.z > head.position.z, 'lamp must lie on the local +Z face');
          lamp.computeWorldMatrix(true);
          assert.ok(Vector3.Dot(lamp.getAbsolutePosition(), front) > housingFront + .01,
            `${direction}, reversed storage ${reversed}: ${color} must be outside the housing toward the approach`);
        }
      } finally {
        scene.dispose();
      }
    }
  }
});

test('only legal one-way approaches resolve, including a reverse one-way', () => {
  assert.equal(fixture({ reversed: true, oneway: 1 }).resolve('forward'), '1:-1');
  assert.equal(fixture({ oneway: 1 }).resolve('backward'), undefined);
  assert.equal(fixture({ oneway: -1 }).resolve('backward'), '2:-1');
  assert.equal(fixture({ oneway: -1 }).resolve('forward'), undefined);
});

test('detached, ambiguous, untagged, conditional and non-signal nodes remain unresolved', () => {
  const { edges, feature, resolve } = fixture();
  assert.equal(resolve('forward', []), undefined);
  assert.equal(resolve('forward', edges.slice(0, 1)), undefined);
  assert.equal(resolve('forward', [edges[0], { ...edges[1], osm_id: 10 }]), undefined);
  assert.equal(resolve('forward', [{ ...edges[0], ambiguousWay: true }, edges[1]]), undefined);
  assert.equal(resolve('forward', [{ ...edges[0], tags: { 'oneway:conditional': 'yes @ (Mo-Fr)' } }, edges[1]]), undefined);
  assert.equal(resolve(undefined), undefined);
  assert.equal(resolve('both'), undefined);
  const stop = feature('forward');
  stop.tags.highway = 'stop';
  assert.equal(resolve('forward', edges, stop), undefined);
});

test('conflicting direction tags are rejected and agreeing tags keep the qualified direction', () => {
  const { edges, feature, resolve } = fixture();
  const signal = feature('forward');
  signal.tags.direction = 'backward';
  assert.equal(resolve('forward', edges, signal), undefined);
  signal.tags.direction = 'forward';
  assert.equal(resolve('forward', edges, signal), '1:1');
  delete signal.tags['traffic_signals:direction'];
  assert.equal(resolve(undefined, edges, signal), undefined);
});

test('only the matched approach requests braking, and only during red or yellow', () => {
  const { roads, resolve } = fixture({ reversed: true });
  const lanes = directedLanes(roads);
  const incoming = lanes.find(edge => edge.key === resolve('forward'));
  const opposite = lanes.find(edge => edge.key === resolve('backward'));
  const perpendicular = lanes.find(edge => edge.key === '3:1');
  const signal = { approachEdge: incoming.key, approachPoint: point(0, 0), phase: 'red' };
  assert.equal(signalRequestsBrake(signal, incoming, point(2, -8)), true);
  assert.equal(signalRequestsBrake({ ...signal, phase: 'yellow' }, incoming, point(2, -8)), true);
  assert.equal(signalRequestsBrake({ ...signal, phase: 'green' }, incoming, point(2, -8)), false);
  assert.equal(signalRequestsBrake(signal, opposite, point(-2, 8)), false);
  assert.equal(signalRequestsBrake(signal, perpendicular, point(-8, -2)), false);
  assert.equal(signalRequestsBrake(signal, incoming, point(2, 1)), false);
  assert.equal(signalRequestsBrake(signal, incoming, point(2, -3)), false);
  assert.equal(signalRequestsBrake(signal, incoming, point(2, -3.01)), true);
  assert.equal(signalRequestsBrake(signal, incoming, point(2, -15.99)), true);
  assert.equal(signalRequestsBrake(signal, incoming, point(2, -16)), false);
  assert.equal(signalRequestsBrake({ ...signal, approachEdge: undefined }, incoming, point(2, -8)), false);

  const checkAmbient = edge => {
    const root = { position: point(edge.a.x + edge.dx * 12, edge.a.z + edge.dz * 12),
      rotation: { y: Math.atan2(edge.dx, edge.dz) }, isEnabled: () => true };
    const car = { root, edge, speed: 4, cruise: 8 };
    const life = Object.assign(Object.create(CityLife.prototype), {
      clock: 0, cars: [car], people: [],
      chunk: { signals: [signal], streetSpace: { inBuilding: () => false } },
    });
    life.update(.1, { x: 100, z: 0, rot: 0 }, assert.fail);
    return car.speed;
  };
  assert.ok(checkAmbient(incoming) < 4);
  assert.ok(checkAmbient(opposite) > 4);
  assert.ok(checkAmbient(perpendicular) > 4);
});

test('cached South Market and East San Salvador controls resolve, detached and multi-way signals do not', async () => {
  const map = await world.getFullMapPayload();
  const lanes = directedLanes(map.road_segments);
  for (const [id, way] of [[370190451, 28411123], [9797599122, 1058060840]]) {
    const feature = map.map_features.find(f => f.id === id);
    const edge = lanes.find(lane => lane.key === feature.approach_edge);
    assert.equal(edge?.segment.osm_id, way);
    assert.equal(edge.to, String(id));
    assert.ok(placeCurbFeature(feature, new StreetSpace(map)));
  }
  for (const id of [7010406917, 65590607, 3614216337, 9884568334]) {
    assert.equal(map.map_features.find(f => f.id === id).approach_edge, undefined);
  }
});
