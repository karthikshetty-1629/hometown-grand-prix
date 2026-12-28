export function createRoutePreview(load, onChange = () => {}) {
  let state = { status: 'empty' };

  function set(next) {
    state = next;
    onChange();
  }

  function readyFor(startNodeId, endNodeId) {
    return state.status === 'ready'
      && state.route.startNodeId === startNodeId && state.route.endNodeId === endNodeId;
  }

  return {
    get state() { return state; },
    readyFor,
    async select(startNodeId, endNodeId) {
      if (!startNodeId || !endNodeId) {
        set({ status: 'empty' });
        return;
      }
      const pending = { status: 'pending' };
      set(pending);
      try {
        const route = await load({ startNodeId, endNodeId });
        if (state !== pending) return;
        if (route.startNodeId !== startNodeId || route.endNodeId !== endNodeId
          || route.pathIds?.[0] !== startNodeId || route.pathIds.at(-1) !== endNodeId) {
          throw new Error('Preview did not match the selected points.');
        }
        set({ status: 'ready', route });
      } catch (error) {
        if (state === pending) set({ status: 'error', message: error.message || 'Could not check the route.' });
      }
    },
    async launch(startNodeId, endNodeId, createTrack, createRoom) {
      if (!readyFor(startNodeId, endNodeId)) throw new Error('Wait for a valid preview of these points.');
      const approved = state;
      const track = await createTrack({ startNodeId, endNodeId });
      if (state !== approved) throw new Error('The selected route changed. Check the new preview.');
      return createRoom ? createRoom(track.chunk_id) : track;
    },
  };
}
