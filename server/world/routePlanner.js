const { haversineMeters } = require('./worldData');

const MIN_ROUTE_LENGTH_M = 30;

function planRoute({ nodesById, adjacency }, startNodeId, endNodeId) {
  if (!startNodeId || !endNodeId) return { error: 'Choose a start and finish.' };
  if (!nodesById.has(startNodeId) || !nodesById.has(endNodeId)) return { error: 'Unknown road node.' };
  if (startNodeId === endNodeId) return { error: 'Start and finish must be different points.' };

  const pathIds = shortestPath(adjacency, startNodeId, endNodeId);
  if (!pathIds) return { error: 'No route exists in this direction on the cached road network.' };

  const lengthM = pathLengthMeters(nodesById, pathIds);
  if (lengthM < MIN_ROUTE_LENGTH_M) return { error: 'Route is too short. Choose points at least 30 m apart along the route.' };
  return { startNodeId, endNodeId, pathIds, lengthM };
}

// Simple Dijkstra: fine for a one-off click, ~2k nodes runs well under a second without
// needing a priority-queue dependency.
function shortestPath(adjacency, startId, endId) {
  const dist = new Map([[startId, 0]]);
  const prev = new Map();
  const visited = new Set();

  for (;;) {
    let currentId = null;
    let currentDist = Infinity;
    for (const [id, d] of dist) {
      if (!visited.has(id) && d < currentDist) {
        currentDist = d;
        currentId = id;
      }
    }
    if (currentId === null) return null; // exhausted every reachable node
    if (currentId === endId) break;
    visited.add(currentId);

    for (const { to, distance } of adjacency.get(currentId) || []) {
      if (visited.has(to)) continue;
      const newDist = currentDist + distance;
      if (newDist < (dist.get(to) ?? Infinity)) {
        dist.set(to, newDist);
        prev.set(to, currentId);
      }
    }
  }

  const path = [endId];
  let cur = endId;
  while (cur !== startId) {
    cur = prev.get(cur);
    if (cur === undefined) return null;
    path.push(cur);
  }
  return path.reverse();
}

function pathLengthMeters(nodesById, pathIds) {
  let total = 0;
  for (let i = 0; i < pathIds.length - 1; i++) {
    const a = nodesById.get(pathIds[i]);
    const b = nodesById.get(pathIds[i + 1]);
    total += haversineMeters(a.lat, a.lon, b.lat, b.lon);
  }
  return total;
}

module.exports = { planRoute };
