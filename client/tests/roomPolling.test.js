import test from 'node:test';
import assert from 'node:assert/strict';
import { opponentUpdatesAreStale, startRoomPolling } from '../src/roomPolling.js';

test('room polls without render frames and syncs immediately on visibility changes', async () => {
  const visibility = new EventTarget();
  visibility.hidden = false;
  let pending;
  const timers = {
    setTimeout(callback, delay) {
      pending = { callback, delay };
      return pending;
    },
    clearTimeout(timer) {
      if (pending === timer) pending = undefined;
    },
  };
  let calls = 0;
  let complete;
  startRoomPolling(() => {
    calls++;
    return new Promise(resolve => { complete = resolve; });
  }, visibility, timers);

  assert.equal(calls, 1);
  visibility.hidden = true;
  visibility.dispatchEvent(new Event('visibilitychange'));
  assert.equal(calls, 1, 'visibility changes never overlap requests');
  complete();
  await Promise.resolve();
  assert.equal(pending.delay, 1000);

  void pending.callback();
  assert.equal(calls, 2);
  complete();
  await Promise.resolve();
  assert.equal(pending.delay, 1000);

  visibility.hidden = false;
  visibility.dispatchEvent(new Event('visibilitychange'));
  assert.equal(calls, 3);
  assert.equal(pending, undefined);
  complete();
  await Promise.resolve();
  assert.equal(pending.delay, 150);
});

test('staleness uses server timestamps from the same snapshot and clears on a fresh update', () => {
  const players = [{ id: 'self', lastSeen: 0 }, { id: 'friend', lastSeen: 1000 }];
  assert.equal(opponentUpdatesAreStale(undefined, 'self'), false);
  assert.equal(opponentUpdatesAreStale({ serverNow: 9000, players }, 'self'), false);
  assert.equal(opponentUpdatesAreStale({ serverNow: 9001, players }, 'self'), true);
  players[1].lastSeen = 9001;
  assert.equal(opponentUpdatesAreStale({ serverNow: 9002, players }, 'self'), false);
});
