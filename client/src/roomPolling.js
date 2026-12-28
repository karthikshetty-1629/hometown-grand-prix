const VISIBLE_POLL_MS = 150;
const HIDDEN_POLL_MS = 1000;
const STALE_AFTER_MS = 8000;

export function startRoomPolling(sync, visibility = document, timers = globalThis) {
  let timer;
  let inFlight = false;

  async function poll() {
    if (inFlight) return;
    timers.clearTimeout(timer);
    inFlight = true;
    try {
      await sync();
    } finally {
      inFlight = false;
      timer = timers.setTimeout(poll, visibility.hidden ? HIDDEN_POLL_MS : VISIBLE_POLL_MS);
    }
  }

  visibility.addEventListener('visibilitychange', poll);
  void poll();
}

export function opponentUpdatesAreStale(snapshot, localPlayerId) {
  return snapshot?.players.some(player =>
    player.id !== localPlayerId && snapshot.serverNow - player.lastSeen > STALE_AFTER_MS
  ) ?? false;
}
