import test from 'node:test';
import assert from 'node:assert/strict';
import metadata from '../../server/world/laneMarkingMetadata.js';
import { laneMarkingLayout } from '../src/laneMarkings.js';

function layout(tags, segment = {}, orientation = { wayForward: true }) {
  return laneMarkingLayout({
    lanes: 4, width_m: 13, draw_markings: true, oneway: false, ...segment,
    ...metadata.laneMarkingMetadata({ tags, oneway: segment.oneway, ...orientation }),
  });
}

test('explicit no suppresses markings while missing marking tags preserve the old approximation', () => {
  assert.deepEqual(layout({ lane_markings: 'no' }), []);
  const legacy = [
    { offset: -3.25, opposing: false }, { offset: 0, opposing: true }, { offset: 3.25, opposing: false },
  ];
  assert.deepEqual(layout({}), legacy);
  assert.deepEqual(layout({ lane_markings: 'yes' }), legacy);
});

test('asymmetric tagged counts mirror the divider when the physical segment reverses', () => {
  const tags = { lanes: '4', 'lanes:forward': '3', 'lanes:backward': '1' };
  assert.deepEqual(layout(tags).filter(m => m.opposing), [{ offset: -3.25, opposing: true }]);
  assert.deepEqual(layout(tags, {}, { wayForward: false }).filter(m => m.opposing), [{ offset: 3.25, opposing: true }]);
});

test('one-way segments retain ordinary stripes and never get an opposing divider', () => {
  const segment = { oneway: true };
  for (const tags of [{}, { oneway: '-1', lanes: '4', 'lanes:backward': '4', 'lanes:forward': '0' }]) {
    const markings = layout(tags, segment);
    assert.equal(markings.length, 3);
    assert.ok(markings.every(m => !m.opposing));
  }
  assert.deepEqual(layout({ oneway: 'yes', lanes: '4', 'lanes:forward': '3', 'lanes:backward': '1' }, segment), []);
});

test('shared lanes, partial or inconsistent counts, and ambiguous orientation suppress stripes', () => {
  const tags = { lanes: '4', 'lanes:forward': '3', 'lanes:backward': '1' };
  assert.equal(layout({ ...tags, 'lanes:both_ways': '0' }).length, 3);
  for (const input of [
    { ...tags, 'lanes:both_ways': '1' },
    { ...tags, 'turn:lanes:both_ways': 'left' },
    { ...tags, 'lanes:backward': '2' },
    { ...tags, 'lanes:forward': '3;2' },
    { lanes: '4', 'lanes:forward': '3' },
    { ...tags, 'oneway:conditional': 'yes @ (Mo-Fr)' },
  ]) assert.deepEqual(layout(input), []);
  assert.deepEqual(layout(tags, {}, {}), []);
  assert.deepEqual(layout(tags, {}, { wayForward: true, ambiguousWay: true }), []);
});
