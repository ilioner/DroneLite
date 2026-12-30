import type { Vector3Tuple } from './model';
import { getAltitudeScaleHeight } from './scene/altitudeConfig';
import rawManifest from './examFieldColliders.json';

export interface BoxCollider {
  id: string;
  kind: 'box';
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  minZ: number;
  maxZ: number;
}

export interface CylinderCollider {
  id: string;
  kind: 'cylinder';
  x: number;
  z: number;
  radius: number;
  minY: number;
  maxY: number;
}

export type SceneObstacleCollider = BoxCollider | CylinderCollider;

export interface GroundZone {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  elevation: number;
}

export interface ExamFieldColliderManifest {
  version: number;
  defaultTurfElevation: number;
  worldBounds: {
    minX: number;
    maxX: number;
    minZ: number;
    maxZ: number;
    maxY: number;
  };
  groundZones: GroundZone[];
  obstacles: SceneObstacleCollider[];
}

export const examFieldColliders = rawManifest as ExamFieldColliderManifest;

/** Horizontal bounding radius enclosing quadcopter chassis + 0.215m propeller tips. */
export const DRONE_COLLISION_RADIUS = 0.62;
/** Vertical height from landing skid bottom (y=0) to top of rotor hubs/canopy. */
export const DRONE_COLLISION_HEIGHT = 0.25;

const WALL_RESTITUTION = 0.12;
const WALL_SLIDE_DAMPING = 0.88;
const MAX_SOLVER_ITERATIONS = 4;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/**
 * Exact downward protrusion below local origin (y=0) caused by pitch/roll tilt.
 * Accounts for both landing skids (r=0.22m at y=0) and propeller tips (r=0.60m at y=0.136m).
 */
export function computeTiltGroundClearance(pitch: number, roll: number): number {
  const tilt = Math.min(Math.PI * 0.45, Math.hypot(pitch, roll));
  if (tilt < 1e-4) return 0;
  const sinT = Math.sin(tilt);
  const cosT = Math.cos(tilt);
  const skidDrop = 0.22 * sinT;
  const rotorTipDrop = 0.60 * sinT - 0.136 * cosT;
  return Math.max(0, skidDrop, rotorTipDrop);
}

/**
 * Returns the navigable terrain elevation (asphalt, concrete apron, driveway, or outer turf)
 * beneath Three.js world coordinate (x, z).
 */
export function getGroundHeightAt(
  x: number,
  z: number,
  manifest: ExamFieldColliderManifest = examFieldColliders
): number {
  let elevation = manifest.defaultTurfElevation;
  for (const zone of manifest.groundZones) {
    if (x >= zone.minX && x <= zone.maxX && z >= zone.minZ && z <= zone.maxZ) {
      elevation = Math.max(elevation, zone.elevation);
    }
  }
  return elevation;
}

export function buildAltitudeReferenceCollider(targetAltitude: number): CylinderCollider {
  return {
    id: 'altitude_reference_pole',
    kind: 'cylinder',
    x: 1.85,
    z: -1.7,
    radius: 0.12,
    minY: 0,
    maxY: getAltitudeScaleHeight(targetAltitude),
  };
}

export interface CollisionResolution {
  position: Vector3Tuple;
  velocity: Vector3Tuple;
  grounded: boolean;
  supportElevation: number;
  collided: boolean;
  hitCeiling: boolean;
  collidedObstacleId: string | null;
}

interface ObstacleContact {
  axis: 'horizontal' | 'top' | 'bottom';
  nx: number;
  ny: number;
  nz: number;
  penetration: number;
  topY: number;
  bottomY: number;
}

function testCylinderVsBox(
  x: number,
  yMin: number,
  yMax: number,
  z: number,
  radius: number,
  prevX: number,
  prevYMin: number,
  prevYMax: number,
  prevZ: number,
  vy: number,
  box: BoxCollider
): ObstacleContact | null {
  if (yMax <= box.minY || yMin >= box.maxY) return null;

  const cx = clamp(x, box.minX, box.maxX);
  const cz = clamp(z, box.minZ, box.maxZ);
  const dx = x - cx;
  const dz = z - cz;
  const distSq = dx * dx + dz * dz;

  // Also catch fast horizontal tunneling across a thin wall from prev -> current
  const crossedMinX = prevX <= box.minX - radius + 0.05 && x > box.minX - radius;
  const crossedMaxX = prevX >= box.maxX + radius - 0.05 && x < box.maxX + radius;
  const crossedMinZ = prevZ <= box.minZ - radius + 0.05 && z > box.minZ - radius;
  const crossedMaxZ = prevZ >= box.maxZ + radius - 0.05 && z < box.maxZ + radius;
  const withinZBand = Math.min(prevZ, z) <= box.maxZ + radius && Math.max(prevZ, z) >= box.minZ - radius;
  const withinXBand = Math.min(prevX, x) <= box.maxX + radius && Math.max(prevX, x) >= box.minX - radius;

  const tunneledX = (crossedMinX || crossedMaxX) && withinZBand;
  const tunneledZ = (crossedMinZ || crossedMaxZ) && withinXBand;

  if (distSq >= radius * radius && !tunneledX && !tunneledZ) return null;

  const penTop = box.maxY - yMin;
  const penBot = yMax - box.minY;

  // 1. Approached from above -> clean top-surface landing
  if (prevYMin >= box.maxY - 0.14 && vy <= 0.35) {
    return { axis: 'top', nx: 0, ny: 1, nz: 0, penetration: penTop, topY: box.maxY, bottomY: box.minY };
  }
  // 2. Approached from below -> clean ceiling stop underneath canopy/roof
  if (prevYMax <= box.minY + 0.14 && vy >= -0.35) {
    return { axis: 'bottom', nx: 0, ny: -1, nz: 0, penetration: penBot, topY: box.maxY, bottomY: box.minY };
  }

  // 3. Horizontal wall push-out (always push back toward the side we approached from!)
  if (crossedMinX && withinZBand) {
    return { axis: 'horizontal', nx: -1, ny: 0, nz: 0, penetration: x - (box.minX - radius), topY: box.maxY, bottomY: box.minY };
  }
  if (crossedMaxX && withinZBand) {
    return { axis: 'horizontal', nx: 1, ny: 0, nz: 0, penetration: box.maxX + radius - x, topY: box.maxY, bottomY: box.minY };
  }
  if (crossedMinZ && withinXBand) {
    return { axis: 'horizontal', nx: 0, ny: 0, nz: -1, penetration: z - (box.minZ - radius), topY: box.maxY, bottomY: box.minY };
  }
  if (crossedMaxZ && withinXBand) {
    return { axis: 'horizontal', nx: 0, ny: 0, nz: 1, penetration: box.maxZ + radius - z, topY: box.maxY, bottomY: box.minY };
  }

  let penH: number;
  let nx: number;
  let nz: number;
  if (distSq > 1e-10) {
    const dist = Math.sqrt(distSq);
    penH = radius - dist;
    nx = dx / dist;
    nz = dz / dist;
  } else {
    const dLeft = x - box.minX;
    const dRight = box.maxX - x;
    const dFront = z - box.minZ;
    const dBack = box.maxZ - z;
    const minFace = Math.min(dLeft, dRight, dFront, dBack);
    if (minFace === dLeft) {
      penH = dLeft + radius;
      nx = -1;
      nz = 0;
    } else if (minFace === dRight) {
      penH = dRight + radius;
      nx = 1;
      nz = 0;
    } else if (minFace === dFront) {
      penH = dFront + radius;
      nx = 0;
      nz = -1;
    } else {
      penH = dBack + radius;
      nx = 0;
      nz = 1;
    }
  }

  return { axis: 'horizontal', nx, ny: 0, nz, penetration: penH, topY: box.maxY, bottomY: box.minY };
}

function testCylinderVsCylinder(
  x: number,
  yMin: number,
  yMax: number,
  z: number,
  radius: number,
  prevX: number,
  prevYMin: number,
  prevYMax: number,
  prevZ: number,
  vy: number,
  cyl: CylinderCollider
): ObstacleContact | null {
  if (yMax <= cyl.minY || yMin >= cyl.maxY) return null;

  const dx = x - cyl.x;
  const dz = z - cyl.z;
  const distSq = dx * dx + dz * dz;
  const minDist = radius + cyl.radius;
  if (distSq >= minDist * minDist) return null;

  const penTop = cyl.maxY - yMin;
  const penBot = yMax - cyl.minY;

  if (prevYMin >= cyl.maxY - 0.12 && vy <= 0.35) {
    return { axis: 'top', nx: 0, ny: 1, nz: 0, penetration: penTop, topY: cyl.maxY, bottomY: cyl.minY };
  }
  if (prevYMax <= cyl.minY + 0.12 && vy >= -0.35) {
    return { axis: 'bottom', nx: 0, ny: -1, nz: 0, penetration: penBot, topY: cyl.maxY, bottomY: cyl.minY };
  }

  const dist = Math.sqrt(distSq);
  let nx: number;
  let nz: number;
  if (dist > 0.08) {
    nx = dx / dist;
    nz = dz / dist;
  } else {
    // Push back toward approach direction if deeply overlapping cylinder center
    const pdx = prevX - cyl.x;
    const pdz = prevZ - cyl.z;
    const pdist = Math.hypot(pdx, pdz);
    nx = pdist > 1e-6 ? pdx / pdist : 1;
    nz = pdist > 1e-6 ? pdz / pdist : 0;
  }
  const penH = minDist - dist;
  return { axis: 'horizontal', nx, ny: 0, nz, penetration: penH, topY: cyl.maxY, bottomY: cyl.minY };
}

/**
 * Resolves drone cylinder collisions against world bounds, terrain elevation, tilt clearance,
 * all Blender exam-field obstacles, and the dynamic altitude reference ruler pole.
 */
export function resolveFlightCollisions(
  prevPosition: Vector3Tuple,
  candidatePosition: Vector3Tuple,
  candidateVelocity: Vector3Tuple,
  pitch: number,
  roll: number,
  targetAltitude: number,
  manifest: ExamFieldColliderManifest = examFieldColliders
): CollisionResolution {
  let x = candidatePosition[0];
  let y = candidatePosition[1];
  let z = candidatePosition[2];
  let vx = candidateVelocity[0];
  let vy = candidateVelocity[1];
  let vz = candidateVelocity[2];

  const tiltClearance = computeTiltGroundClearance(pitch, roll);
  const prevX = prevPosition[0];
  const prevYMin = prevPosition[1] - tiltClearance;
  const prevYMax = prevPosition[1] + DRONE_COLLISION_HEIGHT;
  const prevZ = prevPosition[2];
  let grounded = false;
  let collided = false;
  let hitCeiling = false;
  let collidedObstacleId: string | null = null;
  let supportElevation = getGroundHeightAt(x, z, manifest);

  const altitudePole = buildAltitudeReferenceCollider(targetAltitude);
  const allObstacles: readonly SceneObstacleCollider[] = [...manifest.obstacles, altitudePole];

  for (let iter = 0; iter < MAX_SOLVER_ITERATIONS; iter += 1) {
    let anyHit = false;

    // 1. World outer bounds (horizontal & ceiling)
    const wb = manifest.worldBounds;
    if (x < wb.minX + DRONE_COLLISION_RADIUS) {
      x = wb.minX + DRONE_COLLISION_RADIUS;
      if (vx < 0) vx = -vx * WALL_RESTITUTION;
      collided = true;
      collidedObstacleId ??= 'world_west_bound';
      anyHit = true;
    } else if (x > wb.maxX - DRONE_COLLISION_RADIUS) {
      x = wb.maxX - DRONE_COLLISION_RADIUS;
      if (vx > 0) vx = -vx * WALL_RESTITUTION;
      collided = true;
      collidedObstacleId ??= 'world_east_bound';
      anyHit = true;
    }
    if (z < wb.minZ + DRONE_COLLISION_RADIUS) {
      z = wb.minZ + DRONE_COLLISION_RADIUS;
      if (vz < 0) vz = -vz * WALL_RESTITUTION;
      collided = true;
      collidedObstacleId ??= 'world_north_bound';
      anyHit = true;
    } else if (z > wb.maxZ - DRONE_COLLISION_RADIUS) {
      z = wb.maxZ - DRONE_COLLISION_RADIUS;
      if (vz > 0) vz = -vz * WALL_RESTITUTION;
      collided = true;
      collidedObstacleId ??= 'world_south_bound';
      anyHit = true;
    }
    if (y + DRONE_COLLISION_HEIGHT > wb.maxY) {
      y = wb.maxY - DRONE_COLLISION_HEIGHT;
      if (vy > 0) vy = 0;
      hitCeiling = true;
      anyHit = true;
    }

    // 2. Solid 3D scene obstacles (fences, hangar, pavilion, cones, poles, people, bench, trees...)
    for (const obs of allObstacles) {
      const yMin = y - tiltClearance;
      const yMax = y + DRONE_COLLISION_HEIGHT;
      const contact =
        obs.kind === 'box'
          ? testCylinderVsBox(x, yMin, yMax, z, DRONE_COLLISION_RADIUS, prevX, prevYMin, prevYMax, prevZ, vy, obs)
          : testCylinderVsCylinder(x, yMin, yMax, z, DRONE_COLLISION_RADIUS, prevX, prevYMin, prevYMax, prevZ, vy, obs);
      if (!contact) continue;

      anyHit = true;
      collided = true;
      collidedObstacleId ??= obs.id;

      if (contact.axis === 'top') {
        y = contact.topY + tiltClearance;
        if (vy < 0) vy = 0;
        grounded = true;
        supportElevation = Math.max(supportElevation, contact.topY);
      } else if (contact.axis === 'bottom') {
        y = contact.bottomY - DRONE_COLLISION_HEIGHT;
        if (vy > 0) vy = 0;
        hitCeiling = true;
      } else {
        x += contact.nx * (contact.penetration + 0.001);
        z += contact.nz * (contact.penetration + 0.001);
        const vn = vx * contact.nx + vz * contact.nz;
        if (vn < 0) {
          const tx = vx - vn * contact.nx;
          const tz = vz - vn * contact.nz;
          vx = tx * WALL_SLIDE_DAMPING - contact.nx * vn * WALL_RESTITUTION;
          vz = tz * WALL_SLIDE_DAMPING - contact.nz * vn * WALL_RESTITUTION;
        }
      }
    }

    // 3. Navigable terrain surface (asphalt, concrete apron, driveway, outer turf) + tilt clearance
    const terrainY = getGroundHeightAt(x, z, manifest);
    supportElevation = Math.max(supportElevation, terrainY);
    const minCenterY = terrainY + tiltClearance;
    if (y <= minCenterY) {
      y = minCenterY;
      if (vy < 0) vy = 0;
      grounded = true;
    }

    if (!anyHit) break;
  }

  return {
    position: [x, y, z],
    velocity: [vx, vy, vz],
    grounded,
    supportElevation,
    collided,
    hitCeiling,
    collidedObstacleId,
  };
}

/**
 * Ensures the 3D camera never clips below the ground or inside solid buildings/roofs.
 */
export function clampCameraAboveTerrain(
  x: number,
  y: number,
  z: number,
  manifest: ExamFieldColliderManifest = examFieldColliders
): Vector3Tuple {
  const groundY = getGroundHeightAt(x, z, manifest);
  let safeY = Math.max(y, groundY + 0.45);
  let safeX = clamp(x, manifest.worldBounds.minX + 0.5, manifest.worldBounds.maxX - 0.5);
  let safeZ = clamp(z, manifest.worldBounds.minZ + 0.5, manifest.worldBounds.maxZ - 0.5);

  const camRadius = 0.35;
  for (const obs of manifest.obstacles) {
    if (obs.kind !== 'box') continue;
    if (safeY < obs.minY - 0.1 || safeY > obs.maxY + 0.2) continue;
    if (
      safeX >= obs.minX - camRadius &&
      safeX <= obs.maxX + camRadius &&
      safeZ >= obs.minZ - camRadius &&
      safeZ <= obs.maxZ + camRadius
    ) {
      // Lift camera cleanly above low obstacles, or push out from tall walls
      if (obs.maxY - safeY < 1.2) {
        safeY = obs.maxY + 0.35;
      } else {
        const dL = Math.abs(safeX - (obs.minX - camRadius));
        const dR = Math.abs(safeX - (obs.maxX + camRadius));
        const dF = Math.abs(safeZ - (obs.minZ - camRadius));
        const dB = Math.abs(safeZ - (obs.maxZ + camRadius));
        const m = Math.min(dL, dR, dF, dB);
        if (m === dL) safeX = obs.minX - camRadius;
        else if (m === dR) safeX = obs.maxX + camRadius;
        else if (m === dF) safeZ = obs.minZ - camRadius;
        else safeZ = obs.maxZ + camRadius;
      }
    }
  }
  return [safeX, safeY, safeZ];
}
