import { computeAiInput, getAiSpeedScale } from './ai';
import {
  EVENT_TTL_SECONDS,
  FOULS_PER_PENALTY,
  GOAL_CENTER_Y,
  GOAL_FLASH_SECONDS,
  GOAL_Z_OFFSET,
  HIGH_IMPACT_SPEED,
  KICKOFF_COUNTDOWN_SECONDS,
  OFFSIDE_CLEAR_MARGIN,
  PENALTY_DURATION_SECONDS,
  PENALTY_ROUNDS,
  SETS_TO_WIN_BO3,
  SET_DURATION_SECONDS,
  TAKEOFF_XS,
} from './params';
import {
  detectGoalCrossing,
  goalCenterFor,
  integrateDrone,
  resolveArenaBounds,
  resolveDroneCollisions,
  resolveGoalRimCollisions,
} from './physics';
import {
  DEFAULT_SOCCER_CONFIG,
  ROLE_LABELS,
  type DroneRole,
  type RefereeEvent,
  type RefereeEventKind,
  type SoccerConfig,
  type SoccerDrone,
  type SoccerInput,
  type SoccerPhase,
  type SoccerState,
  type TeamMatchStats,
  type TeamSide,
} from './types';

function emptyTeamStats(setsWon = 0): TeamMatchStats {
  return {
    goals: 0,
    validGoals: 0,
    offsideViolations: 0,
    reverseEntryFouls: 0,
    offsideClears: 0,
    saves: 0,
    collisions: 0,
    warnings: 0,
    offside: false,
    setsWon,
  };
}

function lineupRoles(teamSize: 5 | 3): DroneRole[] {
  return teamSize === 5
    ? ['guide', 'mid', 'striker', 'defender', 'keeper']
    : ['guide', 'striker', 'keeper'];
}

function createDroneLineup(config: SoccerConfig): SoccerDrone[] {
  const roles = lineupRoles(config.teamSize);
  const xs = config.teamSize === 5 ? [...TAKEOFF_XS] : [-1.2, 0.0, 1.2];
  const drones: SoccerDrone[] = [];

  for (const team of ['blue', 'red'] as TeamSide[]) {
    const isBlue = team === 'blue';
    const zBase = isBlue ? GOAL_Z_OFFSET : -GOAL_Z_OFFSET;
    const heading = isBlue ? 0 : Math.PI;

    roles.forEach((role, idx) => {
      const isPlayer = isBlue && role === config.playerRole;
      // Keeper starts hovering slightly ahead of takeoff spot when airborne or grounded on pad
      const x = role === 'keeper' ? (config.teamSize === 5 ? 0.8 : 0.9) : role === 'striker' ? 0 : xs[idx];
      const z = role === 'keeper' ? zBase + (isBlue ? -0.55 : 0.55) : zBase;
      const y = role === 'keeper' ? 0.25 : 0.2;
      const mass = role === 'keeper' || role === 'defender' ? 1.25 : role === 'striker' ? 0.92 : 1.05;
      const number = role === 'striker' ? 1 : role === 'keeper' ? (config.teamSize === 5 ? 5 : 3) : idx + 2;

      drones.push({
        id: `${team}-${role}`,
        team,
        role,
        number,
        label: ROLE_LABELS[role],
        isPlayer,
        position: { x, y, z },
        prevPosition: { x, y, z },
        velocity: { x: 0, y: 0, z: 0 },
        heading,
        pitch: 0,
        roll: 0,
        battery: 100,
        boost: 100,
        stunSeconds: 0,
        mass,
        active: true,
        aiTimer: 0,
        aiSeed: (isBlue ? 1 : 2) * 10 + idx,
      });
    });
  }

  // Ensure exact player assignment even if 3v3 omits mid/defender
  if (!drones.some((d) => d.isPlayer)) {
    const fallback = drones.find((d) => d.team === 'blue' && d.role === 'striker');
    if (fallback) fallback.isPlayer = true;
  }

  return drones;
}

function pushEvent(
  state: SoccerState,
  kind: RefereeEventKind,
  message: string,
  team?: TeamSide
): SoccerState {
  const event: RefereeEvent = {
    id: state.nextEventId,
    kind,
    team,
    message,
    timestamp: state.elapsedSeconds,
    ttl: EVENT_TTL_SECONDS,
  };
  return {
    ...state,
    nextEventId: state.nextEventId + 1,
    events: [event, ...state.events].slice(0, 5),
  };
}

function stagePenaltyPositions(
  drones: SoccerDrone[],
  attacker: TeamSide,
  playerRole: SoccerConfig['playerRole']
): SoccerDrone[] {
  const defender: TeamSide = attacker === 'blue' ? 'red' : 'blue';
  const defenderGoalZ = defender === 'blue' ? GOAL_Z_OFFSET : -GOAL_Z_OFFSET;
  const attackerDir = attacker === 'blue' ? -1 : 1; // Blue faces -Z, Red faces +Z

  return drones.map((drone) => {
    const isAttStriker = drone.team === attacker && drone.role === 'striker';
    const isDefKeeper = drone.team === defender && drone.role === 'keeper';
    const active = isAttStriker || isDefKeeper;

    if (isAttStriker) {
      const pos = { x: 0, y: GOAL_CENTER_Y, z: 0 };
      return {
        ...drone,
        active: true,
        isPlayer: attacker === 'blue' || playerRole === 'striker' ? attacker === 'blue' : false,
        position: pos,
        prevPosition: { ...pos },
        velocity: { x: 0, y: 0, z: 0 },
        heading: attacker === 'blue' ? 0 : Math.PI,
        pitch: 0,
        roll: 0,
        boost: 100,
        stunSeconds: 0,
      };
    }

    if (isDefKeeper) {
      const pos = { x: 0, y: GOAL_CENTER_Y, z: defenderGoalZ + attackerDir * 0.65 };
      return {
        ...drone,
        active: true,
        isPlayer: defender === 'blue',
        position: pos,
        prevPosition: { ...pos },
        velocity: { x: 0, y: 0, z: 0 },
        heading: defender === 'blue' ? 0 : Math.PI,
        pitch: 0,
        roll: 0,
        boost: 100,
        stunSeconds: 0,
      };
    }

    return {
      ...drone,
      active,
      isPlayer: false,
      velocity: { x: 0, y: 0, z: 0 },
    };
  });
}

function restoreStandardPositions(drones: SoccerDrone[], config: SoccerConfig): SoccerDrone[] {
  const fresh = createDroneLineup(config);
  const byId = new Map(fresh.map((d) => [d.id, d]));
  return drones.map((drone) => {
    const base = byId.get(drone.id);
    if (!base) return drone;
    return {
      ...base,
      battery: Math.max(drone.battery, 25),
      boost: 100,
      stunSeconds: 0,
    };
  });
}

export function createSoccerState(config: SoccerConfig = DEFAULT_SOCCER_CONFIG): SoccerState {
  const state: SoccerState = {
    config: { ...config },
    phase: 'briefing',
    previousPhase: null,
    setNumber: 1,
    setRemainingSeconds: SET_DURATION_SECONDS,
    countdownSeconds: 0,
    elapsedSeconds: 0,
    drones: createDroneLineup(config),
    blue: emptyTeamStats(0),
    red: emptyTeamStats(0),
    setHistory: [],
    penalty: null,
    goalFlash: null,
    events: [],
    nextEventId: 1,
    lastGoalScorerId: null,
    matchWinner: null,
    playerGoals: 0,
    playerSaves: 0,
    playerCollisions: 0,
    playerOffsideClears: 0,
  };
  return state;
}

export function startMatch(state: SoccerState, config?: SoccerConfig): SoccerState {
  const nextConfig = config ? { ...config } : state.config;
  const fresh = createSoccerState(nextConfig);

  if (nextConfig.format === 'penalty') {
    const penaltyState = {
      attacker: 'blue' as TeamSide,
      round: 1,
      remainingSeconds: PENALTY_DURATION_SECONDS,
      scoredThisAttempt: 0,
      blueShootoutGoals: 0,
      redShootoutGoals: 0,
      blueAttempts: 0,
      redAttempts: 0,
      returnPhase: 'shootout' as const,
      suddenDeath: false,
    };
    return pushEvent(
      {
        ...fresh,
        phase: 'penalty_countdown',
        countdownSeconds: KICKOFF_COUNTDOWN_SECONDS,
        penalty: penaltyState,
        drones: stagePenaltyPositions(fresh.drones, 'blue', nextConfig.playerRole),
      },
      'penalty_awarded',
      '点球大战开始！第 1 轮：蓝队前锋 5 秒 1v1 进攻',
      'blue'
    );
  }

  return pushEvent(
    {
      ...fresh,
      phase: 'countdown',
      countdownSeconds: KICKOFF_COUNTDOWN_SECONDS,
    },
    'kickoff',
    `第 1 局准备起飞！${nextConfig.teamSize}v${nextConfig.teamSize} · ${nextConfig.format === 'bo3' ? '三局两胜' : '单局 3:00'}`,
    'blue'
  );
}

export function startNextSet(state: SoccerState): SoccerState {
  if (state.phase !== 'set_end') return state;
  const nextSetNumber = state.setNumber + 1;
  return pushEvent(
    {
      ...state,
      phase: 'countdown',
      previousPhase: null,
      setNumber: nextSetNumber,
      setRemainingSeconds: SET_DURATION_SECONDS,
      countdownSeconds: KICKOFF_COUNTDOWN_SECONDS,
      elapsedSeconds: 0,
      drones: createDroneLineup(state.config),
      blue: emptyTeamStats(state.blue.setsWon),
      red: emptyTeamStats(state.red.setsWon),
      penalty: null,
      goalFlash: null,
      lastGoalScorerId: null,
    },
    'kickoff',
    `第 ${nextSetNumber} 局开始！已更换满电竞赛电池，准备起飞`
  );
}

export function togglePause(state: SoccerState): SoccerState {
  if (state.phase === 'paused' && state.previousPhase) {
    return { ...state, phase: state.previousPhase, previousPhase: null };
  }
  if (state.phase === 'playing' || state.phase === 'penalty_live') {
    return { ...state, phase: 'paused', previousPhase: state.phase };
  }
  return state;
}

export function switchPlayerRole(
  state: SoccerState,
  role?: 'striker' | 'guide' | 'keeper'
): SoccerState {
  if (state.phase === 'penalty_live' || state.phase === 'penalty_countdown') return state;
  const cycle: Array<'striker' | 'guide' | 'keeper'> = ['striker', 'guide', 'keeper'];
  const current = state.config.playerRole;
  const nextRole = role ?? cycle[(cycle.indexOf(current) + 1) % cycle.length];
  if (!state.drones.some((d) => d.team === 'blue' && d.role === nextRole)) return state;

  return {
    ...state,
    config: { ...state.config, playerRole: nextRole },
    drones: state.drones.map((d) => ({
      ...d,
      isPlayer: d.team === 'blue' && d.role === nextRole,
    })),
  };
}

export function toggleAltHold(state: SoccerState): SoccerState {
  return {
    ...state,
    config: { ...state.config, altHoldEnabled: !state.config.altHoldEnabled },
  };
}

export function isTeamClearedOffside(drones: SoccerDrone[], team: TeamSide): boolean {
  const activeTeamDrones = drones.filter((d) => d.team === team && d.active);
  if (activeTeamDrones.length === 0) return true;
  // Blue's defensive half is z > +OFFSIDE_CLEAR_MARGIN; Red's defensive half is z < -OFFSIDE_CLEAR_MARGIN
  return activeTeamDrones.every((d) =>
    team === 'blue' ? d.position.z >= OFFSIDE_CLEAR_MARGIN : d.position.z <= -OFFSIDE_CLEAR_MARGIN
  );
}

function finalizeSet(state: SoccerState, shootoutWinner?: TeamSide): SoccerState {
  const blueGoals = state.blue.goals;
  const redGoals = state.red.goals;
  const winner: TeamSide | 'draw' =
    shootoutWinner ?? (blueGoals > redGoals ? 'blue' : redGoals > blueGoals ? 'red' : 'draw');

  // In Bo3 format, a tied set enters sudden-death penalty shootout!
  if (state.config.format === 'bo3' && winner === 'draw' && !shootoutWinner) {
    const penaltyState = {
      attacker: 'blue' as TeamSide,
      round: 1,
      remainingSeconds: PENALTY_DURATION_SECONDS,
      scoredThisAttempt: 0,
      blueShootoutGoals: 0,
      redShootoutGoals: 0,
      blueAttempts: 0,
      redAttempts: 0,
      returnPhase: 'shootout' as const,
      suddenDeath: true,
    };
    return pushEvent(
      {
        ...state,
        phase: 'penalty_countdown',
        countdownSeconds: KICKOFF_COUNTDOWN_SECONDS,
        penalty: penaltyState,
        drones: stagePenaltyPositions(state.drones, 'blue', state.config.playerRole),
      },
      'penalty_awarded',
      `第 ${state.setNumber} 局战平！进入 5 秒点球决胜`,
      'blue'
    );
  }

  const blueSetsWon = state.blue.setsWon + (winner === 'blue' ? 1 : 0);
  const redSetsWon = state.red.setsWon + (winner === 'red' ? 1 : 0);
  const record = {
    setNumber: state.setNumber,
    blueGoals,
    redGoals,
    winner,
    decidedByPenalty: Boolean(shootoutWinner),
  };

  const matchOver =
    state.config.format === 'single' ||
    blueSetsWon >= SETS_TO_WIN_BO3 ||
    redSetsWon >= SETS_TO_WIN_BO3;

  const updated: SoccerState = {
    ...state,
    setRemainingSeconds: 0,
    blue: { ...state.blue, setsWon: blueSetsWon },
    red: { ...state.red, setsWon: redSetsWon },
    setHistory: [...state.setHistory, record],
    penalty: null,
  };

  if (matchOver) {
    const matchWinner: TeamSide | 'draw' =
      blueSetsWon > redSetsWon ? 'blue' : redSetsWon > blueSetsWon ? 'red' : winner;
    return pushEvent(
      {
        ...updated,
        phase: 'match_end',
        matchWinner,
      },
      'match_end',
      matchWinner === 'blue'
        ? '比赛结束！蓝队获胜'
        : matchWinner === 'red'
          ? '比赛结束！红队获胜'
          : '比赛结束！双方战平',
      matchWinner === 'draw' ? undefined : matchWinner
    );
  }

  return pushEvent(
    {
      ...updated,
      phase: 'set_end',
    },
    'set_end',
    `第 ${state.setNumber} 局结束！${winner === 'blue' ? '蓝队' : '红队'}先下一城（局分 ${blueSetsWon}:${redSetsWon}）`,
    winner === 'draw' ? undefined : winner
  );
}

function advancePenaltyAfterAttempt(state: SoccerState): SoccerState {
  const p = state.penalty;
  if (!p) return state;

  const blueAttempts = p.blueAttempts + (p.attacker === 'blue' ? 1 : 0);
  const redAttempts = p.redAttempts + (p.attacker === 'red' ? 1 : 0);
  const blueShootoutGoals = p.blueShootoutGoals + (p.attacker === 'blue' ? p.scoredThisAttempt : 0);
  const redShootoutGoals = p.redShootoutGoals + (p.attacker === 'red' ? p.scoredThisAttempt : 0);

  // In-match single penalty foul returns straight to playing!
  if (p.returnPhase === 'playing') {
    let next: SoccerState = {
      ...state,
      phase: 'playing',
      penalty: null,
      drones: restoreStandardPositions(state.drones, state.config),
      blue: { ...state.blue, offside: false, goals: state.blue.goals + (p.attacker === 'blue' ? p.scoredThisAttempt : 0) },
      red: { ...state.red, offside: false, goals: state.red.goals + (p.attacker === 'red' ? p.scoredThisAttempt : 0) },
    };
    next = pushEvent(
      next,
      p.scoredThisAttempt > 0 ? 'penalty_goal' : 'penalty_save',
      p.scoredThisAttempt > 0
        ? `点球命中！${p.attacker === 'blue' ? '蓝队' : '红队'} +${p.scoredThisAttempt} 分，恢复比赛`
        : `点球未进！${p.attacker === 'blue' ? '红队' : '蓝队'}成功守住，恢复比赛`,
      p.attacker
    );
    return next;
  }

  // Shootout / standalone penalty mode
  const nextAttacker: TeamSide = p.attacker === 'blue' ? 'red' : 'blue';
  const bothTook = blueAttempts === redAttempts;
  if (bothTook) {
    const doneRegular = blueAttempts >= PENALTY_ROUNDS;
    const leaderExists = blueShootoutGoals !== redShootoutGoals;
    const decided = (p.suddenDeath && leaderExists) || (doneRegular && leaderExists);
    if (decided) {
      const winner: TeamSide = blueShootoutGoals > redShootoutGoals ? 'blue' : 'red';
      if (state.config.format === 'penalty') {
        return pushEvent(
          {
            ...state,
            phase: 'match_end',
            matchWinner: winner,
            blue: { ...state.blue, goals: blueShootoutGoals, setsWon: winner === 'blue' ? 1 : 0 },
            red: { ...state.red, goals: redShootoutGoals, setsWon: winner === 'red' ? 1 : 0 },
            penalty: { ...p, blueAttempts, redAttempts, blueShootoutGoals, redShootoutGoals },
            setHistory: [{
              setNumber: 1,
              blueGoals: blueShootoutGoals,
              redGoals: redShootoutGoals,
              winner,
              decidedByPenalty: true,
            }],
          },
          'match_end',
          `点球大战结束！${winner === 'blue' ? '蓝队' : '红队'}胜出（${blueShootoutGoals}:${redShootoutGoals}）`,
          winner
        );
      }
      return finalizeSet(state, winner);
    }
  }

  const nextRound = nextAttacker === 'blue' ? p.round + 1 : p.round;
  return pushEvent(
    {
      ...state,
      phase: 'penalty_countdown',
      countdownSeconds: KICKOFF_COUNTDOWN_SECONDS,
      penalty: {
        ...p,
        attacker: nextAttacker,
        round: nextRound,
        remainingSeconds: PENALTY_DURATION_SECONDS,
        scoredThisAttempt: 0,
        blueAttempts,
        redAttempts,
        blueShootoutGoals,
        redShootoutGoals,
      },
      drones: stagePenaltyPositions(state.drones, nextAttacker, state.config.playerRole),
    },
    'penalty_awarded',
    `第 ${nextRound} 轮点球：${nextAttacker === 'blue' ? '蓝队' : '红队'}前锋 5 秒进攻（${blueShootoutGoals}:${redShootoutGoals}）`,
    nextAttacker
  );
}

/**
 * Fixed-timestep simulation tick (called at 60 Hz).
 */
export function stepSoccerSimulation(
  state: SoccerState,
  playerInput: SoccerInput,
  deltaSeconds: number
): SoccerState {
  if (deltaSeconds <= 0) return state;
  const dt = Math.min(deltaSeconds, 0.05);

  // Decay event toasts and goal flash even during countdown/end transitions
  const decayedEvents = state.events
    .map((ev) => ({ ...ev, ttl: ev.ttl - dt }))
    .filter((ev) => ev.ttl > 0);
  const decayedFlash = state.goalFlash
    ? state.goalFlash.remaining - dt > 0
      ? { ...state.goalFlash, remaining: state.goalFlash.remaining - dt }
      : null
    : null;

  let next: SoccerState = { ...state, events: decayedEvents, goalFlash: decayedFlash };

  // Handle countdown phases
  if (next.phase === 'countdown' || next.phase === 'penalty_countdown') {
    const countdownSeconds = Math.max(0, next.countdownSeconds - dt);
    if (countdownSeconds <= 0) {
      const targetPhase: SoccerPhase = next.phase === 'penalty_countdown' ? 'penalty_live' : 'playing';
      return { ...next, countdownSeconds: 0, phase: targetPhase };
    }
    return { ...next, countdownSeconds };
  }

  if (next.phase !== 'playing' && next.phase !== 'penalty_live') {
    return next;
  }

  // Advance timers
  const isPenalty = next.phase === 'penalty_live' && next.penalty !== null;
  let setRemainingSeconds = next.setRemainingSeconds;
  if (!isPenalty) {
    setRemainingSeconds = Math.max(0, setRemainingSeconds - dt);
  }
  const elapsedSeconds = next.elapsedSeconds + dt;

  // Integrate every active drone
  const aiSpeedScale = getAiSpeedScale(next.config.difficulty);
  let integrated = next.drones.map((drone) => {
    if (!drone.active) return drone;
    const input = drone.isPlayer ? playerInput : computeAiInput(drone, next);
    const speedScale = drone.isPlayer ? 1.0 : aiSpeedScale;
    const altHoldEnabled = drone.isPlayer ? next.config.altHoldEnabled : false;
    const moved = integrateDrone(drone, input, dt, {
      speedScale,
      altHoldEnabled,
      altTargetY: GOAL_CENTER_Y,
    });
    return resolveGoalRimCollisions(resolveArenaBounds(moved));
  });

  // Pairwise 3D sphere-sphere drone collisions
  const collisionResult = resolveDroneCollisions(integrated);
  integrated = collisionResult.drones;

  const blue = { ...next.blue };
  const red = { ...next.red };
  let playerSaves = next.playerSaves;
  let playerCollisions = next.playerCollisions;
  const playerGoals = next.playerGoals;
  const playerOffsideClears = next.playerOffsideClears;
  const goalFlash = next.goalFlash;
  const lastGoalScorerId = next.lastGoalScorerId;
  const penalty = next.penalty ? { ...next.penalty } : null;

  for (const pair of collisionResult.collisionPairs) {
    if (pair.relSpeed < HIGH_IMPACT_SPEED * 0.65) continue;
    if (pair.a.team !== pair.b.team) {
      blue.collisions += 1;
      red.collisions += 1;
      if (pair.a.isPlayer || pair.b.isPlayer) {
        playerCollisions += 1;
      }
      // Credit Keeper save if keeper deflects opposing striker near own goal!
      const checkSave = (keeper: SoccerDrone, striker: SoccerDrone) => {
        if (keeper.role === 'keeper' && striker.role === 'striker') {
          const ownZ = keeper.team === 'blue' ? GOAL_Z_OFFSET : -GOAL_Z_OFFSET;
          if (Math.abs(keeper.position.z - ownZ) < 1.8) {
            if (keeper.team === 'blue') blue.saves += 1;
            else red.saves += 1;
            if (keeper.isPlayer) playerSaves += 1;
          }
        }
      };
      checkSave(pair.a, pair.b);
      checkSave(pair.b, pair.a);
    }
  }

  next = {
    ...next,
    drones: integrated,
    blue,
    red,
    elapsedSeconds,
    setRemainingSeconds,
    playerSaves,
    playerCollisions,
    playerGoals,
    playerOffsideClears,
    goalFlash,
    lastGoalScorerId,
    penalty,
  };

  // Detect official goal crossings & reverse-entry fouls
  let awardPenaltyTo: TeamSide | null = null;
  for (const drone of integrated) {
    if (!drone.active) continue;
    const crossing = detectGoalCrossing(drone);
    if (!crossing) continue;

    const isOpponentGoal = crossing.goalOwner !== drone.team;
    const isBlue = drone.team === 'blue';
    const teamStats = isBlue ? next.blue : next.red;
    const oppStats = isBlue ? next.red : next.blue;
    const teamName = isBlue ? '蓝队' : '红队';
    const oppName = isBlue ? '红队' : '蓝队';

    // 1. STRIKER entering opponent goal
    if (isOpponentGoal && drone.role === 'striker') {
      if (crossing.direction === 'front-to-back') {
        if (isPenalty && next.penalty && drone.team === next.penalty.attacker) {
          next = {
            ...next,
            penalty: { ...next.penalty, scoredThisAttempt: next.penalty.scoredThisAttempt + 1 },
            lastGoalScorerId: drone.id,
            playerGoals: drone.isPlayer ? next.playerGoals + 1 : next.playerGoals,
            goalFlash: {
              team: crossing.goalOwner,
              kind: 'goal',
              remaining: GOAL_FLASH_SECONDS,
              position: goalCenterFor(crossing.goalOwner),
            },
          };
          next = pushEvent(next, 'penalty_goal', `${teamName}点球破门！`, drone.team);
        } else if (!isPenalty) {
          if (teamStats.offside) {
            // Scoring while OFFSIDE -> NO SCORE + Warning!
            const warnings = teamStats.warnings + 1;
            const updatedStats = {
              ...teamStats,
              offsideViolations: teamStats.offsideViolations + 1,
              warnings,
            };
            next = {
              ...next,
              blue: isBlue ? updatedStats : next.blue,
              red: isBlue ? next.red : updatedStats,
              goalFlash: {
                team: crossing.goalOwner,
                kind: 'foul',
                remaining: 1.0,
                position: goalCenterFor(crossing.goalOwner),
              },
            };
            next = pushEvent(next, 'offside_foul', `${teamName}越位无效射门！需全队回防过中线（警告 ${warnings}/${FOULS_PER_PENALTY}）`, drone.team);
            if (warnings >= FOULS_PER_PENALTY) {
              awardPenaltyTo = isBlue ? 'red' : 'blue';
            }
          } else {
            // Valid FIDA D-40 GOAL! Enter OFFSIDE immediately!
            const updatedStats = {
              ...teamStats,
              goals: teamStats.goals + 1,
              validGoals: teamStats.validGoals + 1,
              offside: true,
            };
            next = {
              ...next,
              blue: isBlue ? updatedStats : next.blue,
              red: isBlue ? next.red : updatedStats,
              lastGoalScorerId: drone.id,
              playerGoals: drone.isPlayer ? next.playerGoals + 1 : next.playerGoals,
              goalFlash: {
                team: crossing.goalOwner,
                kind: 'goal',
                remaining: GOAL_FLASH_SECONDS,
                position: goalCenterFor(crossing.goalOwner),
              },
            };
            next = pushEvent(
              next,
              'goal',
              `GOAL！${teamName}前锋穿门得分（${next.blue.goals}:${next.red.goals}），全队进入越位状态`,
              drone.team
            );
          }
        }
      } else if (!isPenalty && !teamStats.offside) {
        // Striker crossed opponent goal back-to-front -> triggers OFFSIDE per FIDA rule!
        const updatedStats = { ...teamStats, offside: true };
        next = {
          ...next,
          blue: isBlue ? updatedStats : next.blue,
          red: isBlue ? next.red : updatedStats,
        };
        next = pushEvent(next, 'offside_enter', `${teamName}前锋逆向穿门，触发越位需全队过中线解除`, drone.team);
      }
    }

    // 2. DEFENDER / KEEPER / ANY DRONE entering OWN goal in REVERSE (back-to-front) -> ILLEGAL FOUL!
    if (!isOpponentGoal && crossing.direction === 'back-to-front' && !isPenalty) {
      const warnings = teamStats.warnings + 1;
      const updatedStats = {
        ...teamStats,
        reverseEntryFouls: teamStats.reverseEntryFouls + 1,
        warnings,
      };
      next = {
        ...next,
        blue: isBlue ? updatedStats : next.blue,
        red: isBlue ? next.red : updatedStats,
        goalFlash: {
          team: crossing.goalOwner,
          kind: 'foul',
          remaining: 1.0,
          position: goalCenterFor(crossing.goalOwner),
        },
      };
      next = pushEvent(
        next,
        'reverse_entry',
        `${teamName}逆向入己方球门犯规！（警告 ${warnings}/${FOULS_PER_PENALTY}，${oppName}获警示优势）`,
        drone.team
      );
      if (warnings >= FOULS_PER_PENALTY && oppStats) {
        awardPenaltyTo = isBlue ? 'red' : 'blue';
      }
    }
  }

  // Trigger in-match 5-second penalty kick if foul threshold reached
  if (awardPenaltyTo && !isPenalty) {
    const offender: TeamSide = awardPenaltyTo === 'blue' ? 'red' : 'blue';
    const resetOffender = {
      ...(offender === 'blue' ? next.blue : next.red),
      warnings: 0,
    };
    return pushEvent(
      {
        ...next,
        phase: 'penalty_countdown',
        countdownSeconds: KICKOFF_COUNTDOWN_SECONDS,
        blue: offender === 'blue' ? resetOffender : next.blue,
        red: offender === 'red' ? resetOffender : next.red,
        penalty: {
          attacker: awardPenaltyTo,
          round: 1,
          remainingSeconds: PENALTY_DURATION_SECONDS,
          scoredThisAttempt: 0,
          blueShootoutGoals: 0,
          redShootoutGoals: 0,
          blueAttempts: 0,
          redAttempts: 0,
          returnPhase: 'playing',
          suddenDeath: false,
        },
        drones: stagePenaltyPositions(next.drones, awardPenaltyTo, next.config.playerRole),
      },
      'penalty_awarded',
      `判罚 5 秒点球！${awardPenaltyTo === 'blue' ? '蓝队' : '红队'}前锋 1v1 罚球`,
      awardPenaltyTo
    );
  }

  // Check official OFFSIDE clearing (ALL active team drones behind center line)
  if (!isPenalty) {
    if (next.blue.offside && isTeamClearedOffside(next.drones, 'blue')) {
      const playerWasInvolved = next.drones.some((d) => d.team === 'blue' && d.isPlayer);
      next = {
        ...next,
        blue: { ...next.blue, offside: false, offsideClears: next.blue.offsideClears + 1 },
        playerOffsideClears: playerWasInvolved ? next.playerOffsideClears + 1 : next.playerOffsideClears,
      };
      next = pushEvent(next, 'offside_clear', '蓝队全员已回防中线后，越位解除！可以进攻', 'blue');
    }
    if (next.red.offside && isTeamClearedOffside(next.drones, 'red')) {
      next = {
        ...next,
        red: { ...next.red, offside: false, offsideClears: next.red.offsideClears + 1 },
      };
      next = pushEvent(next, 'offside_clear', '红队全员回防过中线，越位解除', 'red');
    }
  }

  // Handle penalty clock completion
  if (isPenalty && next.penalty) {
    const remaining = Math.max(0, next.penalty.remainingSeconds - dt);
    if (remaining <= 0) {
      return advancePenaltyAfterAttempt({ ...next, penalty: { ...next.penalty, remainingSeconds: 0 } });
    }
    return { ...next, penalty: { ...next.penalty, remainingSeconds: remaining } };
  }

  // Handle set clock completion
  if (next.setRemainingSeconds <= 0) {
    return finalizeSet(next);
  }

  return next;
}

export function getPlayerDrone(state: SoccerState): SoccerDrone | undefined {
  return state.drones.find((d) => d.isPlayer && d.active) ?? state.drones.find((d) => d.team === 'blue');
}

export function getMvpRating(state: SoccerState): { grade: string; score: number; comment: string } {
  const score = Math.min(
    100,
    Math.max(
      40,
      58 +
        state.playerGoals * 12 +
        state.playerSaves * 8 +
        state.playerOffsideClears * 4 +
        Math.min(12, state.playerCollisions * 2) -
        state.blue.offsideViolations * 8 -
        state.blue.reverseEntryFouls * 10
    )
  );
  if (score >= 90) return { grade: 'S', score, comment: '王牌机长级表现：穿门精准、越位复位果断。' };
  if (score >= 80) return { grade: 'A', score, comment: '比赛发挥出色：攻防节奏与高度控制都很稳定。' };
  if (score >= 70) return { grade: 'B', score, comment: '配合良好，建议强化 2.2m 球门高度对准与回防意识。' };
  return { grade: 'C', score, comment: '基础操控已熟悉，可先打开定高辅助练习穿门与越位解除。' };
}

export { OFFSIDE_CLEAR_MARGIN };
