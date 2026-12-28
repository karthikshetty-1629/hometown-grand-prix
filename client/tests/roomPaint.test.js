import test from 'node:test';
import assert from 'node:assert/strict';
import { roomPaint } from '../src/roomPaint.js';

test('two room members keep distinct garage colors and resolve matching colors consistently', () => {
  const host = { id: 'host', color: '#D5FC51' };
  const guest = { id: 'guest', color: '#75bfe1' };
  assert.equal(roomPaint([host], 'host'), roomPaint([host, guest], 'host'));
  assert.equal(roomPaint([host, guest], 'guest'), guest.color);
  guest.color = '#d5fc51';
  assert.equal(roomPaint([host, guest], 'guest'), '#e56d50');
  host.color = guest.color = '#e56d50';
  assert.equal(roomPaint([host, guest], 'guest'), '#75bfe1');
});
