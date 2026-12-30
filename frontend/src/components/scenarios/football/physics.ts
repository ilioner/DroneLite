import {
  ARENA_BOUNDS,
  BALL_RADIUS,
  BATTERY_BOOST_DRAIN_PER_SEC,
  BATTERY_IDLE_DRAIN_PER_SEC,
  BATTERY_MOVE_DRAIN_PER_SEC,
  BLUE_GOAL_CENTER,
  BOOST_DRAIN_PER_SEC,
  BOOST_REGEN_PER_SEC,
  CEILING_RESTITUTION,
  DRONE_ACCEL,
  DRONE_BOOST_ACCEL,
  DRONE_BOOST_SPEED,
  DRONE_DRAG,
  DRONE_MAX_SPEED,
  DRONE_RESTITUTION,
  DRONE_VERTICAL_ACCEL,
  DRONE_VERTICAL_DRAG,
  DRONE_VERTICAL_SPEED,
  FLOOR_RESTITUTION,
  GOAL_CENTER_Y,
  GOAL_INNER_RADIUS,
  GOAL_MAJOR_RADIUS,
  GOAL_TUBE_RADIUS,
  GOAL_Z_OFFSET,
  HIGH_IMPACT_SPEED,
  NET_RESTITUTION,
  RED_GOAL_CENTER,
  RIM_RESTITUTION,
  YAW_RATE,
} from './params';
import type { SoccerDrone, SoccerInput, TeamSide, Vec3 } from './types';

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function normalizeAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function goalCenterFor(team: TeamSide): Vec3 {
  // Returns the team's OWN goal center.
  return team === 'blue' ? { ...BLUE_GOAL_CENTER } : { ...RED_GOAL_CENTER };
}

export function opponentGoalCenterFor(team: TeamSide): Vec3 {
  return team === 'blue' ? { ...RED_GOAL_CENTER } : { ...BLUE_GOAL_CENTER };
}

export interface GoalCrossing {
  goalOwner: TeamSide;
  direction: 'front-to-back' | 'back-to-front';
  distanceFromCenter: number;
}

/**
 * Step drone kinematics with smooth acceleration, air drag, altitude hold, and visual tilt.
 */
export function integrateDrone(
  drone: SoccerDrone,
  input: SoccerInput,
  dt: number,
  options: { speedScale?: number; altHoldEnabled?: boolean; altTargetY?: number } = {}
): SoccerDrone {
  const speedScale = options.speedScale ?? 1.0;
  const altHoldEnabled = options.altHoldEnabled ?? false;
  const altTargetY = options.altTargetY ?? GOAL_CENTER_Y;

  const prevPosition = { ...drone.position };
  const stunSeconds = Math.max(0, drone.stunSeconds - dt);
  const controlFactor = stunSeconds > 0 ? 0.35 : 1.0;

  // Normalize horizontal stick magnitude <= 1
  const mag = Math.hypot(input.forward, input.strafe);
  const invMag = mag > 1 ? 1 / mag : 1;
  const fwd = clamp(input.forward * invMag, -1, 1);
  const str = clamp(input.strafe * invMag, -1, 1);
  const yawInput = clamp(input.yaw, -1, 1);

  const canBoost = input.boost && drone.boost > 2 && drone.battery > 1 && (mag > 0.05 || Math.abs(input.vertical) > 0.05);
  const boost = clamp(
    drone.boost + (canBoost ? -BOOST_DRAIN_PER_SEC : BOOST_REGEN_PER_SEC) * dt,
    0,
    100
  );

  // Heading: 0 faces -Z (toward Red goal), +yaw turns right (clockwise from above)
  const heading = normalizeAngle(drone.heading - yawInput * YAW_RATE * dt * controlFactor);
  const sinH = Math.sin(heading);
  const cosH = Math.cos(heading);

  // Drone-local axes in Three.js XZ plane:
  //   forward = (-sinH, -cosH) -> when heading=0 -> (0, -1)
  //   right   = (cosH, -sinH)  -> when heading=0 -> (+1, 0)
  const wishX = (fwd * -sinH + str * cosH) * controlFactor;
  const wishZ = (fwd * -cosH + str * -sinH) * controlFactor;

  const accel = (canBoost ? DRONE_BOOST_ACCEL : DRONE_ACCEL) * speedScale;
  const maxSpeed = (canBoost ? DRONE_BOOST_SPEED : DRONE_MAX_SPEED) * speedScale;

  let vx = drone.velocity.x + wishX * accel * dt;
  let vz = drone.velocity.z + wishZ * accel * dt;

  // Apply exponential air drag
  const hDrag = Math.exp(-DRONE_DRAG * dt);
  vx *= hDrag;
  vz *= hDrag;

  // Clamp horizontal speed softly
  const hSpeed = Math.hypot(vx, vz);
  if (hSpeed > maxSpeed) {
    const k = maxSpeed / hSpeed;
    vx *= k;
    vz *= k;
  }

  // Vertical motion with smooth Alt-Hold assist (when releasing vertical stick!)
  let vertInput = clamp(input.vertical, -1, 1) * controlFactor;
  if (altHoldEnabled && Math.abs(vertInput) < 0.05) {
    const err = altTargetY - drone.position.y;
    vertInput = clamp(err * 2.4, -0.75, 0.75);
  }
  let vy = drone.velocity.y + vertInput * DRONE_VERTICAL_ACCEL * dt;
  vy *= Math.exp(-DRONE_VERTICAL_DRAG * dt);
  vy = clamp(vy, -DRONE_VERTICAL_SPEED * speedScale, DRONE_VERTICAL_SPEED * speedScale);

  // Battery consumption (finite 3-minute racing pack feel)
  const moveFrac = Math.min(1, mag + Math.abs(input.vertical) * 0.5);
  const drain =
    BATTERY_IDLE_DRAIN_PER_SEC +
    BATTERY_MOVE_DRAIN_PER_SEC * moveFrac +
    (canBoost ? BATTERY_BOOST_DRAIN_PER_SEC : 0);
  const battery = Math.max(0, drone.battery - drain * dt);

  const position: Vec3 = {
    x: drone.position.x + vx * dt,
    y: drone.position.y + vy * dt,
    z: drone.position.z + vz * dt,
  };

  // Visual pitch/roll proportional to local velocity + stun wobble
  const localFwdVel = vx * -sinH + vz * -cosH;
  const localStrVel = vx * cosH + vz * -sinH;
  const targetPitch = clamp(-localFwdVel * 0.055, -0.42, 0.42);
  const targetRoll = clamp(-localStrVel * 0.055, -0.42, 0.42);
  const wobble = stunSeconds > 0 ? Math.sin(stunSeconds * 42) * 0.25 : 0;
  const tiltBlend = 1 - Math.exp(-10 * dt);

  return {
    ...drone,
    prevPosition,
    position,
    velocity: { x: vx, y: vy, z: vz },
    heading,
    pitch: drone.pitch + (targetPitch + wobble - drone.pitch) * tiltBlend,
    roll: drone.roll + (targetRoll - wobble * 0.6 - drone.roll) * tiltBlend,
    boost,
    battery,
    stunSeconds,
  };
}

/**
 * Constrain drone ball inside the enclosed 16m x 7m x 4.5m Skyfence net cage.
 */
export function resolveArenaBounds(drone: SoccerDrone): SoccerDrone {
  const minX = ARENA_BOUNDS.minX + BALL_RADIUS;
  const maxX = ARENA_BOUNDS.maxX - BALL_RADIUS;
  const minY = ARENA_BOUNDS.minY + BALL_RADIUS;
  const maxY = ARENA_BOUNDS.maxY - BALL_RADIUS;
  const minZ = ARENA_BOUNDS.minZ + BALL_RADIUS;
  const maxZ = ARENA_BOUNDS.maxZ - BALL_RADIUS;

  let { x, y, z } = drone.position;
  let { x: vx, y: vy, z: vz } = drone.velocity;

  if (x < minX) {
    x = minX;
    if (vx < 0) vx = -vx * NET_RESTITUTION;
  } else if (x > maxX) {
    x = maxX;
    if (vx > 0) vx = -vx * NET_RESTITUTION;
  }

  if (z < minZ) {
    z = minZ;
    if (vz < 0) vz = -vz * NET_RESTITUTION;
  } else if (z > maxZ) {
    z = maxZ;
    if (vz > 0) vz = -vz * NET_RESTITUTION;
  }

  if (y < minY) {
    y = minY;
    if (vy < 0) vy = -vy * FLOOR_RESTITUTION;
  } else if (y > maxY) {
    y = maxY;
    if (vy > 0) vy = -vy * CEILING_RESTITUTION;
  }

  return {
    ...drone,
    position: { x, y, z },
    velocity: { x: vx, y: vy, z: vz },
  };
}

/**
 * Physical torus rim bounce for both official D-40 suspended circular goal rings.
 * Inner hole radius = 0.30m; ring centerline R_major = 0.40m; tube minor radius = 0.095m.
 * Note: slightly smaller effective collision tube radius (0.068m) preserves authentic
 * goal-rim deflection while keeping D-40 Ø0.40m ball passage crisp and playable!
 */
export const EFFECTIVE_RIM_TUBE_RADIUS = 0.068;

export function resolveGoalRimCollisions(drone: SoccerDrone): SoccerDrone {
  let pos = { ...drone.position };
  let vel = { ...drone.velocity };
  const goals = [BLUE_GOAL_CENTER, RED_GOAL_CENTER];
  const minDist = BALL_RADIUS + EFFECTIVE_RIM_TUBE_RADIUS;

  for (const g of goals) {
    // Only bother if reasonably close to the goal plane
    if (Math.abs(pos.z - g.z) > minDist + 0.12) continue;
    const dx = pos.x - g.x;
    const dy = pos.y - g.y;
    const radial = Math.hypot(dx, dy);

    // Nearest point on ring centerline circle in the XY plane at z = g.z
    const ux = radial > 1e-5 ? dx / radial : 1;
    const uy = radial > 1e-5 ? dy / radial : 0;
    const cx = g.x + ux * GOAL_MAJOR_RADIUS;
    const cy = g.y + uy * GOAL_MAJOR_RADIUS;
    const cz = g.z;

    const nxRaw = pos.x - cx;
    const nyRaw = pos.y - cy;
    const nzRaw = pos.z - cz;
    const dist = Math.hypot(nxRaw, nyRaw, nzRaw);

    if (dist < minDist) {
      const inv = dist > 1e-5 ? 1 / dist : 0;
      const nx = inv > 0 ? nxRaw * inv : 0;
      const ny = inv > 0 ? nyRaw * inv : 1;
      const nz = inv > 0 ? nzRaw * inv : 0;

      const pen = minDist - dist;
      pos = {
        x: pos.x + nx * pen,
        y: pos.y + ny * pen,
        z: pos.z + nz * pen,
      };

      const vn = vel.x * nx + vel.y * ny + vel.z * nz;
      if (vn < 0) {
        const j = -(1 + RIM_RESTITUTION) * vn;
        vel = {
          x: vel.x + nx * j,
          y: vel.y + ny * j,
          z: vel.z + nz * j,
        };
      }
    }
  }

  return { ...drone, position: pos, velocity: vel };
}

/**
 * Exact segment-vs-circle-plane crossing detection for official scoring & reverse-entry fouls.
 */
export function detectGoalCrossing(drone: SoccerDrone): GoalCrossing | null {
  const { prevPosition: p, position: c } = drone;

  // Check Red Goal at z = -GOAL_Z_OFFSET (Blue attacks front-to-back: +Z -> -Z)
  if ((p.z > -GOAL_Z_OFFSET && c.z <= -GOAL_Z_OFFSET) || (p.z < -GOAL_Z_OFFSET && c.z >= -GOAL_Z_OFFSET)) {
    const t = (-GOAL_Z_OFFSET - p.z) / (c.z - p.z);
    const ix = p.x + (c.x - p.x) * t;
    const iy = p.y + (c.y - p.y) * t;
    const d = Math.hypot(ix, iy - GOAL_CENTER_Y);
    if (d <= GOAL_INNER_RADIUS) {
      return {
        goalOwner: 'red',
        direction: c.z < p.z ? 'front-to-back' : 'back-to-front',
        distanceFromCenter: d,
      };
    }
  }

  // Check Blue Goal at z = +GOAL_Z_OFFSET (Red attacks front-to-back: -Z -> +Z)
  if ((p.z < GOAL_Z_OFFSET && c.z >= GOAL_Z_OFFSET) || (p.z > GOAL_Z_OFFSET && c.z <= GOAL_Z_OFFSET)) {
    const t = (GOAL_Z_OFFSET - p.z) / (c.z - p.z);
    const ix = p.x + (c.x - p.x) * t;
    const iy = p.y + (c.y - p.y) * t;
    const d = Math.hypot(ix, iy - GOAL_CENTER_Y);
    if (d <= GOAL_INNER_RADIUS) {
      return {
        goalOwner: 'blue',
        direction: c.z > p.z ? 'front-to-back' : 'back-to-front',
        distanceFromCenter: d,
      };
    }
  }

  return null;
}

/**
 * Resolve pairwise 3D elastic sphere-sphere drone ball collisions.
 */
export function resolveDroneCollisions(drones: SoccerDrone[]): {
  drones: SoccerDrone[];
  collisionPairs: Array<{ a: SoccerDrone; b: SoccerDrone; relSpeed: number }>;
} {
  const next = drones.map((d) => ({
    ...d,
    position: { ...d.position },
    velocity: { ...d.velocity },
  }));
  const collisionPairs: Array<{ a: SoccerDrone; b: SoccerDrone; relSpeed: number }> = [];
  const minDist = BALL_RADIUS * 2;

  for (let i = 0; i < next.length; i += 1) {
    const a = next[i];
    if (!a.active) continue;
    for (let j = i + 1; j < next.length; j += 1) {
      const b = next[j];
      if (!b.active) continue;

      const dx = b.position.x - a.position.x;
      const dy = b.position.y - a.position.y;
      const dz = b.position.z - a.position.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist >= minDist) continue;

      const inv = dist > 1e-5 ? 1 / dist : 0;
      const nx = inv > 0 ? dx * inv : 1;
      const ny = inv > 0 ? dy * inv : 0;
      const nz = inv > 0 ? dz * inv : 0;

      const overlap = minDist - dist;
      const invMassA = 1 / a.mass;
      const invMassB = 1 / b.mass;
      const invMassSum = invMassA + invMassB;

      // Separate positions weighted by inverse mass
      a.position.x -= nx * overlap * (invMassA / invMassSum);
      a.position.y -= ny * overlap * (invMassA / invMassSum);
      a.position.z -= nz * overlap * (invMassA / invMassSum);
      b.position.x += nx * overlap * (invMassB / invMassSum);
      b.position.y += ny * overlap * (invMassB / invMassSum);
      b.position.z += nz * overlap * (invMassB / invMassSum);

      const rvx = b.velocity.x - a.velocity.x;
      const rvy = b.velocity.y - a.velocity.y;
      const rvz = b.velocity.z - a.velocity.z;
      const vn = rvx * nx + rvy * ny + rvz * nz;

      if (vn < 0) {
        const impulse = (-(1 + DRONE_RESTITUTION) * vn) / invMassSum;
        a.velocity.x -= impulse * invMassA * nx;
        a.velocity.y -= impulse * invMassA * ny;
        a.velocity.z -= impulse * invMassA * nz;
        b.velocity.x += impulse * invMassB * nx;
        b.velocity.y += impulse * invMassB * ny;
        b.velocity.z += impulse * invMassB * nz;

        const relSpeed = -vn;
        if (relSpeed > HIGH_IMPACT_SPEED) {
          a.stunSeconds = Math.max(a.stunSeconds, Math.min(0.45, (relSpeed - HIGH_IMPACT_SPEED) * 0.08));
          b.stunSeconds = Math.max(b.stunSeconds, Math.min(0.45, (relSpeed - HIGH_IMPACT_SPEED) * 0.08));
        }
        collisionPairs.push({ a, b, relSpeed });
      }
    }
  }

  return { drones: next, collisionPairs };
}

export function isRingCollisionSafe(): boolean {
  return GOAL_TUBE_RADIUS > 0 && EFFECTIVE_RIM_TUBE_RADIUS < GOAL_TUBE_RADIUS;
}
