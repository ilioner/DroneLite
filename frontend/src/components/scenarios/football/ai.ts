import {
  ARENA_HALF_W,
  GOAL_CENTER_Y,
  GOAL_Z_OFFSET,
  OFFSIDE_CLEAR_MARGIN,
} from './params';
import { clamp, normalizeAngle } from './physics';
import type { AiDifficulty, SoccerDrone, SoccerInput, SoccerState, Vec3 } from './types';

function difficultyProfile(difficulty: AiDifficulty) {
  if (difficulty === 'rookie') {
    return { speedScale: 0.72, reaction: 0.35, blockTightness: 0.65, boostChance: 0.0 };
  }
  if (difficulty === 'pro') {
    return { speedScale: 1.0, reaction: 0.12, blockTightness: 0.96, boostChance: 0.7 };
  }
  return { speedScale: 0.86, reaction: 0.22, blockTightness: 0.82, boostChance: 0.35 };
}

function steerToTarget(
  drone: SoccerDrone,
  target: Vec3,
  options: { boost?: boolean; gain?: number; lookAt?: Vec3 } = {}
): SoccerInput {
  const gain = options.gain ?? 1.5;
  const dx = target.x - drone.position.x;
  const dy = target.y - drone.position.y;
  const dz = target.z - drone.position.z;
  const distXZ = Math.hypot(dx, dz);

  // Convert desired world direction to drone-local frame (heading 0 faces -Z)
  const sinH = Math.sin(drone.heading);
  const cosH = Math.cos(drone.heading);
  const wishX = distXZ > 0.05 ? (dx / distXZ) * Math.min(1, distXZ * gain) : 0;
  const wishZ = distXZ > 0.05 ? (dz / distXZ) * Math.min(1, distXZ * gain) : 0;

  const forward = clamp(wishX * -sinH + wishZ * -cosH, -1, 1);
  const strafe = clamp(wishX * cosH + wishZ * -sinH, -1, 1);
  const vertical = clamp(dy * 2.2, -1, 1);

  // Smooth yaw alignment toward lookAt target (or movement vector)
  let yaw = 0;
  const aim = options.lookAt ?? target;
  const adx = aim.x - drone.position.x;
  const adz = aim.z - drone.position.z;
  if (Math.hypot(adx, adz) > 0.25) {
    // heading 0 faces (0, -1), so target heading = atan2(-adx, -adz)
    const desiredHeading = Math.atan2(-adx, -adz);
    const err = normalizeAngle(desiredHeading - drone.heading);
    // integrateDrone does heading -= yaw * YAW_RATE * dt -> to increase heading, pass negative yaw
    yaw = clamp(-err * 2.2, -1, 1);
  }

  return {
    forward,
    strafe,
    vertical,
    yaw,
    boost: Boolean(options.boost && distXZ > 1.2 && drone.boost > 22),
  };
}

function addRepulsion(target: Vec3, drone: SoccerDrone, others: SoccerDrone[], strength = 0.7): Vec3 {
  let ox = 0;
  let oz = 0;
  for (const other of others) {
    if (!other.active || other.id === drone.id) continue;
    const dx = drone.position.x - other.position.x;
    const dz = drone.position.z - other.position.z;
    const d = Math.hypot(dx, dz);
    if (d > 0.01 && d < 0.85) {
      const f = ((0.85 - d) / 0.85) * strength;
      ox += (dx / d) * f;
      oz += (dz / d) * f;
    }
  }
  return {
    x: clamp(target.x + ox, -ARENA_HALF_W + 0.45, ARENA_HALF_W - 0.45),
    y: target.y,
    z: clamp(target.z + oz, -7.6, 7.6),
  };
}

export function getAiSpeedScale(difficulty: AiDifficulty): number {
  return difficultyProfile(difficulty).speedScale;
}

/**
 * Compute authentic FIDA D-40 role-based AI command for a non-player drone.
 */
export function computeAiInput(drone: SoccerDrone, state: SoccerState): SoccerInput {
  if (!drone.active) {
    return { forward: 0, strafe: 0, vertical: 0, yaw: 0, boost: false };
  }

  const profile = difficultyProfile(state.config.difficulty);
  const isBlue = drone.team === 'blue';
  // Blue owns South (+Z) and attacks North (-Z); Red owns North (-Z) and attacks South (+Z)
  const ownSign = isBlue ? 1 : -1;
  const oppGoalZ = isBlue ? -GOAL_Z_OFFSET : GOAL_Z_OFFSET;
  const ownGoalZ = isBlue ? GOAL_Z_OFFSET : -GOAL_Z_OFFSET;
  const teamStats = isBlue ? state.blue : state.red;
  const oppTeam = isBlue ? 'red' : 'blue';

  const oppStriker = state.drones.find((d) => d.team === oppTeam && d.role === 'striker' && d.active);
  const ownStriker = state.drones.find((d) => d.team === drone.team && d.role === 'striker' && d.active);

  // Penalty 1v1 showdown behavior
  if (state.phase === 'penalty_live' && state.penalty) {
    const isAttacker = drone.team === state.penalty.attacker;
    if (isAttacker && drone.role === 'striker') {
      const target: Vec3 = {
        x: 0,
        y: GOAL_CENTER_Y,
        z: oppGoalZ - ownSign * 0.4, // fly cleanly through ring
      };
      return steerToTarget(drone, target, { boost: true, lookAt: { x: 0, y: GOAL_CENTER_Y, z: oppGoalZ } });
    }
    if (!isAttacker && drone.role === 'keeper') {
      const trackX = oppStriker ? clamp(oppStriker.position.x * 0.85, -0.45, 0.45) : 0;
      const trackY = oppStriker ? clamp(oppStriker.position.y, GOAL_CENTER_Y - 0.35, GOAL_CENTER_Y + 0.35) : GOAL_CENTER_Y;
      return steerToTarget(
        drone,
        { x: trackX, y: trackY, z: ownGoalZ - ownSign * 0.55 },
        { boost: false, gain: 3.0, lookAt: oppStriker?.position ?? { x: 0, y: GOAL_CENTER_Y, z: 0 } }
      );
    }
  }

  // MANDATORY FIDA OFFSIDE CLEARING: if team is offside, ALL team drones sprint back behind center line!
  if (teamStats.offside) {
    const behindZ = ownSign * (OFFSIDE_CLEAR_MARGIN + 0.9 + (drone.number % 3) * 0.45);
    const laneX = (drone.number - 3) * 0.85;
    // If striker is behind opponent goal, sweep wide around the ring so it never bumps back-to-front!
    const needWideSweep =
      drone.role === 'striker' &&
      ((isBlue && drone.position.z < oppGoalZ + 0.35) || (!isBlue && drone.position.z > oppGoalZ - 0.35));
    const target: Vec3 = needWideSweep
      ? {
          x: drone.position.x >= 0 ? 1.4 : -1.4,
          y: GOAL_CENTER_Y + 0.55,
          z: oppGoalZ + ownSign * 1.4,
        }
      : addRepulsion(
          { x: laneX, y: drone.role === 'keeper' ? GOAL_CENTER_Y : 2.1 + (drone.number % 2) * 0.45, z: behindZ },
          drone,
          state.drones,
          0.55
        );
    return steerToTarget(drone, target, {
      boost: profile.boostChance > 0.25 && drone.position.z * ownSign < 0,
      gain: 2.2,
      lookAt: { x: 0, y: GOAL_CENTER_Y, z: oppGoalZ },
    });
  }

  const t = state.elapsedSeconds + drone.aiSeed * 3.1;

  // --- STRIKER: Align in front of opponent hoop, evade keeper, punch straight through! ---
  if (drone.role === 'striker') {
    const oppKeeper = state.drones.find((d) => d.team === oppTeam && d.role === 'keeper' && d.active);
    const approachZ = oppGoalZ + ownSign * 1.65;
    const pastApproach = isBlue ? drone.position.z <= approachZ + 0.25 : drone.position.z >= approachZ - 0.25;
    const lateralErr = Math.abs(drone.position.x);
    const heightErr = Math.abs(drone.position.y - GOAL_CENTER_Y);

    // If behind opponent goal already, loop wide back to front lane
    const behindGoal = isBlue ? drone.position.z < oppGoalZ - 0.15 : drone.position.z > oppGoalZ + 0.15;
    if (behindGoal) {
      const side = drone.position.x >= 0 ? 1.55 : -1.55;
      return steerToTarget(
        drone,
        { x: side, y: GOAL_CENTER_Y + 0.5, z: oppGoalZ + ownSign * 1.8 },
        { boost: false, lookAt: { x: 0, y: GOAL_CENTER_Y, z: oppGoalZ } }
      );
    }

    if (pastApproach && lateralErr < 0.34 && heightErr < 0.32) {
      // Final punch straight through the circular ring center!
      const shotOffsetX = oppKeeper ? clamp(-oppKeeper.position.x * 0.28, -0.06, 0.06) : 0;
      return steerToTarget(
        drone,
        { x: shotOffsetX, y: GOAL_CENTER_Y, z: oppGoalZ - ownSign * 0.45 },
        { boost: true, gain: 3.2, lookAt: { x: 0, y: GOAL_CENTER_Y, z: oppGoalZ } }
      );
    }

    // Approach lane dodging slightly opposite the keeper/defenders
    const weaveX = Math.sin(t * 1.6) * 0.45 * (1 - profile.blockTightness * 0.4);
    const approachTarget = addRepulsion(
      {
        x: clamp(weaveX, -1.6, 1.6),
        y: GOAL_CENTER_Y,
        z: approachZ,
      },
      drone,
      state.drones.filter((d) => d.team === oppTeam),
      0.85
    );
    // Keep striker centered for final approach
    if (Math.abs(drone.position.z - approachZ) < 1.1) {
      approachTarget.x *= 0.3;
    }
    return steerToTarget(drone, approachTarget, {
      boost: profile.boostChance > 0.3 && Math.hypot(drone.position.x, drone.position.z - approachZ) > 3.5,
      gain: 2.0,
      lookAt: { x: 0, y: GOAL_CENTER_Y, z: oppGoalZ },
    });
  }

  // --- KEEPER: Stay strictly in FRONT of own goal ring (never reverse-enter!) ---
  if (drone.role === 'keeper') {
    const guardZ = ownGoalZ - ownSign * 0.62;
    const threatX = oppStriker ? oppStriker.position.x : 0;
    const threatY = oppStriker ? oppStriker.position.y : GOAL_CENTER_Y;
    const target: Vec3 = {
      x: clamp(threatX * profile.blockTightness, -0.58, 0.58),
      y: clamp(threatY * profile.blockTightness + GOAL_CENTER_Y * (1 - profile.blockTightness), GOAL_CENTER_Y - 0.45, GOAL_CENTER_Y + 0.45),
      z: guardZ,
    };
    return steerToTarget(drone, target, {
      boost: false,
      gain: 3.0,
      lookAt: oppStriker?.position ?? { x: 0, y: GOAL_CENTER_Y, z: 0 },
    });
  }

  // --- GUIDE: Screen ahead of own Striker to peel defenders off the shooting lane ---
  if (drone.role === 'guide') {
    const anchor = ownStriker?.position ?? { x: 0, y: GOAL_CENTER_Y, z: -ownSign * 2.0 };
    const screenTarget = addRepulsion(
      {
        x: clamp(anchor.x + (drone.number % 2 === 0 ? -0.95 : 0.95), -2.4, 2.4),
        y: GOAL_CENTER_Y,
        z: clamp(anchor.z - ownSign * 1.15, -6.0, 6.0),
      },
      drone,
      state.drones.filter((d) => d.id === ownStriker?.id),
      0.7
    );
    return steerToTarget(drone, screenTarget, {
      boost: false,
      gain: 1.8,
      lookAt: { x: 0, y: GOAL_CENTER_Y, z: oppGoalZ },
    });
  }

  // --- MID / SWEEPER & DEFENDER: Intercept opposing Striker in front of goal zone ---
  const isMid = drone.role === 'mid';
  if (oppStriker) {
    const shadowZ = isMid
      ? clamp(oppStriker.position.z - ownSign * 0.65, -4.6, 4.6)
      : clamp(oppStriker.position.z + ownSign * 0.55, -5.8, 5.8);
    // Defender stays inside own half unless striker breaks deep
    const clampedZ = isMid
      ? shadowZ
      : isBlue
        ? Math.max(0.5, shadowZ)
        : Math.min(-0.5, shadowZ);
    const target: Vec3 = {
      x: clamp(oppStriker.position.x + Math.sin(t * 2.1) * (isMid ? 0.45 : 0.25), -2.6, 2.6),
      y: clamp(oppStriker.position.y, 1.4, 3.0),
      z: clampedZ,
    };
    return steerToTarget(drone, target, {
      boost: profile.boostChance > 0.5 && Math.hypot(target.x - drone.position.x, target.z - drone.position.z) > 2.8,
      gain: 2.3,
      lookAt: oppStriker.position,
    });
  }

  return steerToTarget(
    drone,
    { x: isMid ? 1.1 : -1.1, y: GOAL_CENTER_Y, z: ownSign * (isMid ? 1.8 : 4.2) },
    { lookAt: { x: 0, y: GOAL_CENTER_Y, z: oppGoalZ } }
  );
}
