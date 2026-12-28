// Preview and creation validate the same suggested route on the directed
// graph. Only creation saves a race chunk. Players can still use other streets.

const express = require('express');
const storage = require('../storage/localStorage');
const { loadWorldData } = require('../world/worldData');
const { planRoute } = require('../world/routePlanner');
const { getFullMapPayload } = require('../world/fullMapBuilder');
const { latlonToLocalMeters, roadWidthAndLanes, round2 } = require('../world/geo');

function createRouter(refreshLiveTrafficInBackground) {
  const router = express.Router();
  router.post('/', (req, res, next) => createRoute(req, res, refreshLiveTrafficInBackground).catch(next));
  router.get('/preview', previewRoute);
  return router;
}

async function previewRoute(req, res, next) {
  try {
    const { startNodeId, endNodeId } = req.query;
    const plan = planRoute(await loadWorldData(), startNodeId, endNodeId);
    res.set('Cache-Control', 'no-store');
    if (plan.error) return res.status(400).json(plan);
    res.json({ startNodeId, endNodeId, pathIds: plan.pathIds, length_m: Math.round(plan.lengthM) });
  } catch (error) {
    next(error);
  }
}

async function createRoute(req, res, refreshLiveTrafficInBackground) {
  const { startNodeId, endNodeId } = req.body;
  const graph = await loadWorldData();
  const { nodesById, adjacency, physicalAdjacency } = graph;
  const { pathIds, lengthM, error } = planRoute(graph, startNodeId, endNodeId);
  if (error) return res.status(400).json({ error });

  const { origin } = await getFullMapPayload();

  const startNode = nodesById.get(startNodeId);
  const endNode = nodesById.get(endNodeId);
  const secondNode = nodesById.get(pathIds[1]);
  const secondLastNode = nodesById.get(pathIds[pathIds.length - 2]);

  const [sx, sz] = latlonToLocalMeters(startNode.lat, startNode.lon, origin.lat, origin.lon);
  const [s2x, s2z] = latlonToLocalMeters(secondNode.lat, secondNode.lon, origin.lat, origin.lon);
  const [fx, fz] = latlonToLocalMeters(endNode.lat, endNode.lon, origin.lat, origin.lon);
  const [f2x, f2z] = latlonToLocalMeters(secondLastNode.lat, secondLastNode.lon, origin.lat, origin.lon);

  const startDir = normalize(s2x - sx, s2z - sz);
  const finishDir = normalize(fx - f2x, fz - f2z);

  const startEdge = (adjacency.get(startNodeId) || []).find((n) => n.to === pathIds[1]);
  const finishEdge = (physicalAdjacency.get(endNodeId) || []).find((n) => n.to === pathIds[pathIds.length - 2]);
  const startWidth = roadWidthAndLanes(startEdge?.highway, startEdge?.lanes).width;
  const finishWidth = roadWidthAndLanes(finishEdge?.highway, finishEdge?.lanes).width;

  const chunkId = `custom_${Date.now()}`;
  const chunk = {
    chunk_id: chunkId,
    origin,
    start: { x: round2(sx + startDir.z * Math.min(startWidth / 4, 2.3)), z: round2(sz - startDir.x * Math.min(startWidth / 4, 2.3)), dirX: startDir.x, dirZ: startDir.z, width_m: round2(startWidth) },
    checkpoints: [
      { x: round2(fx), z: round2(fz), index: 0, dirX: finishDir.x, dirZ: finishDir.z, width_m: round2(finishWidth) },
    ],
    reference_length_m: Math.round(lengthM),
    navigation_path: pathIds.map((id, i) => {
      const n = nodesById.get(id);
      const [x,z] = latlonToLocalMeters(n.lat,n.lon,origin.lat,origin.lon);
      const edge = (adjacency.get(id)||[]).find(e=>e.to===pathIds[i+1]);
      return {x:round2(x),z:round2(z),name:edge?.name||''};
    }),
  };

  await storage.saveFile('chunks', `${chunkId}.json`, JSON.stringify(chunk));

  // Fire-and-forget: a live scrape can take anywhere from a few seconds to a minute, and
  // starting a race should never stall on it. This race gets whatever traffic data is
  // already cached; the refresh kicked off here is for the drive that's about to happen and
  // the next one after it.
  refreshLiveTrafficInBackground?.();

  res.status(201).json({ chunk_id: chunkId, length_m: Math.round(lengthM) });
}

function normalize(dx, dz) {
  const len = Math.hypot(dx, dz) || 1;
  return { x: dx / len, z: dz / len };
}

module.exports = createRouter;
