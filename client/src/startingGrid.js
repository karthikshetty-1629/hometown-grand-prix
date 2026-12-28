import { fitsRoad } from './roadBoundary.js';
import { closestPoint } from './streetGeometry.js';
import { mappedCrosswalks, crosswalkStripes } from './crosswalks.js';

const HALF_LENGTH = 2.4;
const MIN_GAP = 5.5;
const GRID_LENGTH = 25;
const CLEAR_START_LENGTH = 55;
const BODY_CLEARANCE = 1.65;
const SAMPLE_STEP = .31;

export function chooseStartingGrid(chunk, space) {
  const original = findStarts(chunk, space, 2, false);
  if (original?.every(startClearance(chunk, space))) return original;
  return findStarts(chunk, space, 2, true) ?? original;
}

function findStarts(chunk, space, slots, preferClear) {
  const path = chunk.navigation_path ?? [];
  if (path.length < 2) return null;
  const finish = chunk.checkpoints[0];
  // Only change point-to-point starts with a finish at the end of this path.
  if (preferClear && (chunk.checkpoints.length !== 1 || !finish || !samePoint(path.at(-1), finish))) return null;
  const start = chunk.start;
  const lateral = (start.x - path[0].x) * start.dirZ - (start.z - path[0].z) * start.dirX;
  const limit = preferClear ? CLEAR_START_LENGTH : GRID_LENGTH;
  const isClear = preferClear ? startClearance(chunk, space) : null;
  let distance = 0;
  let rear;
  for (let i = 1; i < path.length && distance < limit; i++) {
    const a = path[i - 1], b = path[i];
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    if (length < 2 * HALF_LENGTH) {
      if (preferClear && closestPoint(finish, a, b).distance <= 11 + Math.abs(lateral)) break;
      distance += length;
      continue;
    }
    const dirX = (b.x - a.x) / length, dirZ = (b.z - a.z) / length;
    const road = preferClear && matchingDirectedRoad(space, a, b);
    const maxOffset = road ? road.width_m / 2 - BODY_CLEARANCE - .15 : 0;
    // Keep the same side of the directed road, moving inward only when it narrows.
    const offset = preferClear ? Math.sign(lateral) * Math.min(Math.abs(lateral), Math.max(0, maxOffset)) : lateral;
    const inset = preferClear ? 5 * SAMPLE_STEP + BODY_CLEARANCE : HALF_LENGTH;
    for (let t = inset; t <= length - inset && distance + t <= limit; t += .5) {
      const pose = { x: a.x + dirX * t + dirZ * offset, z: a.z + dirZ * t - dirX * offset, dirX, dirZ };
      if (preferClear && closestPoint(finish, a, pose).distance <= 11 + Math.abs(lateral)) return null;
      if (Math.hypot(pose.x - finish.x, pose.z - finish.z) < 11) continue;
      if (preferClear && (!road || maxOffset < 0 || !isClear(pose))) continue;
      if (!fitsGridPose(space, pose)) continue;
      if (slots === 1) return [pose];
      if (!rear) rear = pose;
      else if (Math.hypot(rear.x - pose.x, rear.z - pose.z) >= MIN_GAP) return [rear, pose];
    }
    if (preferClear && closestPoint(finish, a, b).distance <= 11 + Math.abs(lateral)) break;
    distance += length;
  }
  return null;
}

function samePoint(a, b) {
  return Math.hypot(a.x - b.x, a.z - b.z) < .05;
}

function matchingDirectedRoad(space, a, b) {
  const matches = space.nearby(a).filter(road =>
    (samePoint(road.a, a) && samePoint(road.b, b)) || (samePoint(road.a, b) && samePoint(road.b, a)));
  if (matches.length !== 1) return null;
  const road = matches[0];
  if (road.oneway && road.travel !== (samePoint(road.a, a) ? 1 : -1)) return null;
  return road;
}

export function startClearance(chunk, space) {
  const stripes = mappedCrosswalks(chunk, space).flatMap(crosswalkStripes)
    .filter(stripe => Math.hypot(stripe.x - chunk.start.x, stripe.z - chunk.start.z) < CLEAR_START_LENGTH + 12);
  const junctions = (chunk.intersections ?? []).filter(junction =>
    Math.hypot(junction.x - chunk.start.x, junction.z - chunk.start.z) < CLEAR_START_LENGTH + junction.width_m / 2 + 10);
  return pose => {
    for (let i = -5; i <= 5; i++) {
      const x = pose.x + i * SAMPLE_STEP * pose.dirX, z = pose.z + i * SAMPLE_STEP * pose.dirZ;
      if (junctions.some(j => Math.hypot(x - j.x, z - j.z) < j.width_m / 2 + 4 + BODY_CLEARANCE)) return false;
      if (stripes.some(s => {
        const dx = x - s.x, dz = z - s.z;
        const along = Math.max(0, Math.abs(dx * s.dirX + dz * s.dirZ) - s.length / 2);
        const across = Math.max(0, Math.abs(dx * s.dirZ - dz * s.dirX) - s.width / 2);
        return Math.hypot(along, across) <= BODY_CLEARANCE;
      })) return false;
    }
    return true;
  };
}

function fitsGridPose(space, pose) {
  // Overlapping clearance circles cover the car body through the full pose.
  for (let i = -5; i <= 5; i++) {
    const t = i * SAMPLE_STEP;
    const point = { x: pose.x + t * pose.dirX, z: pose.z + t * pose.dirZ };
    if (!fitsRoad(space, point, BODY_CLEARANCE) || space.inBuilding(point, BODY_CLEARANCE)) return false;
  }
  return true;
}

export function startingPose(chunk, room, space, mode = 'race', grid = null) {
  if (!room) {
    if (mode !== 'race' || startClearance(chunk, space)(chunk.start)) return chunk.start;
    return findStarts(chunk, space, 1, true)?.[0] ?? chunk.start;
  }
  grid ??= chooseStartingGrid(chunk, space);
  if (!grid) throw new Error('This start has no clear two-car grid. Return to the city and choose another starting street.');
  const slot = room.players.findIndex(player => player.id === room.playerId);
  if (!grid[slot]) throw new Error('No starting slot is assigned to this room member.');
  return grid[slot];
}

export function spawnOccupied(spawn, occupants, gap = MIN_GAP) {
  return occupants.some(occupant => Math.hypot(occupant.x - spawn.x, occupant.z - spawn.z) < gap);
}

export function resetCarAtStart(car, spawn, vehicles, pedestrians) {
  if (spawnOccupied(spawn, vehicles) || spawnOccupied(spawn, pedestrians, 3.2)) return false;
  car.position.set(spawn.x, 0, spawn.z);
  car.heading = Math.atan2(spawn.dirX, spawn.dirZ);
  car.speed = 0;
  return true;
}
