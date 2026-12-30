import { describe, expect, it } from 'vitest';
import {
  ARENA_BOUNDS,
  BALL_RADIUS,
  GOAL_CENTER_Y,
  GOAL_Z_OFFSET,
  OFFSIDE_CLEAR_MARGIN,
  SET_DURATION_SECONDS,
} from './params';
import {
  detectGoalCrossing,
  resolveArenaBounds,
  resolveDroneCollisions,
  resolveGoalRimCollisions,
} from './physics';
import {
  createSoccerState,
  getMvpRating,
  isTeamClearedOffside,
  startMatch,
  startNextSet,
  stepSoccerSimulation,
  switchPlayerRole,
} from './simulation';
import { DEFAULT_SOCCER_CONFIG, NEUTRAL_SOCCER_INPUT, type SoccerDrone } from './types';

function makeDrone(overrides: Partial<SoccerDrone>): SoccerDrone {
  return {
    id: 'test-drone',
    team: 'blue',
    role: 'striker',
    number: 1,
    label: '前锋',
    isPlayer: false,
    position: { x: 0, y: GOAL_CENTER_Y, z: 0 },
    prevPosition: { x: 0, y: GOAL_CENTER_Y, z: 0 },
    velocity: { x: 0, y: 0, z: 0 },
    heading: 0,
    pitch: 0,
    roll: 0,
    battery: 100,
    boost: 100,
    stunSeconds: 0,
    mass: 1,
    active: true,
    aiTimer: 0,
    aiSeed: 1,
    ...overrides,
  };
}

describe('FIDA D-40 Drone Soccer rules & physics', () => {
  it('initializes 5v5 official Class 40 lineups at takeoff spots ±6.5m', () => {
    const state = createSoccerState({ ...DEFAULT_SOCCER_CONFIG, teamSize: 5 });
    const blue = state.drones.filter((d) => d.team === 'blue');
    const red = state.drones.filter((d) => d.team === 'red');
    expect(blue).toHaveLength(5);
    expect(red).toHaveLength(5);
    expect(blue.filter((d) => d.role === 'striker')).toHaveLength(1);
    expect(red.filter((d) => d.role === 'striker')).toHaveLength(1);
    expect(blue.find((d) => d.role === 'striker')?.position.z).toBeCloseTo(GOAL_Z_OFFSET);
    expect(red.find((d) => d.role === 'striker')?.position.z).toBeCloseTo(-GOAL_Z_OFFSET);
  });

  it('keeps drones inside the 16x7x4.5m Skyfence enclosure with elastic net bounce', () => {
    const out = makeDrone({
      position: { x: ARENA_BOUNDS.maxX + 1, y: ARENA_BOUNDS.maxY + 1, z: ARENA_BOUNDS.minZ - 1 },
      velocity: { x: 4, y: 3, z: -5 },
    });
    const clamped = resolveArenaBounds(out);
    expect(clamped.position.x).toBe(ARENA_BOUNDS.maxX - BALL_RADIUS);
    expect(clamped.position.y).toBe(ARENA_BOUNDS.maxY - BALL_RADIUS);
    expect(clamped.position.z).toBe(ARENA_BOUNDS.minZ + BALL_RADIUS);
    expect(clamped.velocity.x).toBeLessThan(0);
    expect(clamped.velocity.y).toBeLessThan(0);
    expect(clamped.velocity.z).toBeGreaterThan(0);
  });

  it('lets a centered Ø40cm ball pass straight through the Ø60cm goal hoop and deflects rim hits', () => {
    const centerShot = makeDrone({
      position: { x: 0, y: GOAL_CENTER_Y, z: -GOAL_Z_OFFSET },
      velocity: { x: 0, y: 0, z: -5 },
    });
    const afterCenter = resolveGoalRimCollisions(centerShot);
    expect(afterCenter.velocity.z).toBe(-5);

    const rimHit = makeDrone({
      position: { x: 0.40, y: GOAL_CENTER_Y, z: -GOAL_Z_OFFSET + 0.12 },
      velocity: { x: 0, y: 0, z: -5 },
    });
    const afterRim = resolveGoalRimCollisions(rimHit);
    expect(afterRim.velocity.z).toBeGreaterThan(0);
  });

  it('detects front-to-back scoring and back-to-front reverse crossings precisely', () => {
    const frontCross = makeDrone({
      prevPosition: { x: 0, y: GOAL_CENTER_Y, z: -GOAL_Z_OFFSET + 0.2 },
      position: { x: 0, y: GOAL_CENTER_Y, z: -GOAL_Z_OFFSET - 0.1 },
    });
    expect(detectGoalCrossing(frontCross)).toMatchObject({
      goalOwner: 'red',
      direction: 'front-to-back',
    });

    const reverseCross = makeDrone({
      prevPosition: { x: 0, y: GOAL_CENTER_Y, z: -GOAL_Z_OFFSET - 0.15 },
      position: { x: 0, y: GOAL_CENTER_Y, z: -GOAL_Z_OFFSET + 0.15 },
    });
    expect(detectGoalCrossing(reverseCross)).toMatchObject({
      goalOwner: 'red',
      direction: 'back-to-front',
    });
  });

  it('resolves elastic 3D sphere-sphere collisions and triggers high-impact stun', () => {
    const a = makeDrone({ id: 'a', position: { x: 0, y: 2.2, z: 0 }, velocity: { x: 4, y: 0, z: 0 } });
    const b = makeDrone({ id: 'b', team: 'red', position: { x: 0.25, y: 2.2, z: 0 }, velocity: { x: -4, y: 0, z: 0 } });
    const res = resolveDroneCollisions([a, b]);
    expect(res.drones[0].velocity.x).toBeLessThan(0);
    expect(res.drones[1].velocity.x).toBeGreaterThan(0);
    expect(res.drones[0].stunSeconds).toBeGreaterThan(0);
    expect(res.collisionPairs).toHaveLength(1);
  });

  it('enforces official FIDA offside lock after a valid goal and clears only after all teammates cross center line', () => {
    let state = startMatch(createSoccerState({ ...DEFAULT_SOCCER_CONFIG, teamSize: 3, format: 'single' }));
    state = {
      ...state,
      phase: 'playing',
      drones: state.drones.map((d) => {
        if (d.team === 'blue' && d.role === 'striker') {
          return {
            ...d,
            position: { x: 0, y: GOAL_CENTER_Y, z: -GOAL_Z_OFFSET + 0.04 },
            prevPosition: { x: 0, y: GOAL_CENTER_Y, z: -GOAL_Z_OFFSET + 0.2 },
            velocity: { x: 0, y: 0, z: -6 },
          };
        }
        return d;
      }),
    };

    state = stepSoccerSimulation(state, { ...NEUTRAL_SOCCER_INPUT, forward: 1 }, 0.04);
    expect(state.blue.goals).toBe(1);
    expect(state.blue.offside).toBe(true);
    expect(isTeamClearedOffside(state.drones, 'blue')).toBe(false);

    // Move ALL blue drones back behind center line (z >= OFFSIDE_CLEAR_MARGIN)
    state = {
      ...state,
      drones: state.drones.map((d) =>
        d.team === 'blue' ? { ...d, position: { x: d.position.x, y: 2.2, z: OFFSIDE_CLEAR_MARGIN + 0.8 }, velocity: { x: 0, y: 0, z: 0 } } : d
      ),
    };
    state = stepSoccerSimulation(state, NEUTRAL_SOCCER_INPUT, 0.02);
    expect(state.blue.offside).toBe(false);
    expect(state.blue.offsideClears).toBe(1);
  });

  it('issues warnings for offside shots and reverse own-goal entries, awarding a 5s penalty on the 2nd foul', () => {
    let state = startMatch(createSoccerState({ ...DEFAULT_SOCCER_CONFIG, teamSize: 3, format: 'single' }));
    state = {
      ...state,
      phase: 'playing',
      blue: { ...state.blue, warnings: 1 },
      drones: state.drones.map((d) =>
        d.team === 'blue' && d.role === 'keeper'
          ? {
              ...d,
              position: { x: 0, y: GOAL_CENTER_Y, z: GOAL_Z_OFFSET + 0.05 },
              prevPosition: { x: 0, y: GOAL_CENTER_Y, z: GOAL_Z_OFFSET + 0.2 },
              velocity: { x: 0, y: 0, z: -6 },
            }
          : d
      ),
    };

    state = stepSoccerSimulation(state, NEUTRAL_SOCCER_INPUT, 0.03);
    expect(state.phase).toBe('penalty_countdown');
    expect(state.penalty?.attacker).toBe('red');
    expect(state.penalty?.remainingSeconds).toBe(5);
  });

  it('runs Best-of-3 sets and triggers a sudden-death penalty shootout on a tied set', () => {
    let state = startMatch(createSoccerState({ ...DEFAULT_SOCCER_CONFIG, format: 'bo3' }));
    state = { ...state, phase: 'playing', setRemainingSeconds: 0.01 };
    const tied = stepSoccerSimulation(state, NEUTRAL_SOCCER_INPUT, 0.02);
    expect(tied.phase).toBe('penalty_countdown');
    expect(tied.penalty?.suddenDeath).toBe(true);

    // Blue wins set 1 outright -> moves to set_end -> startNextSet resets clock & batteries
    let won = { ...state, blue: { ...state.blue, goals: 2 }, red: { ...state.red, goals: 0 } };
    won = stepSoccerSimulation(won, NEUTRAL_SOCCER_INPUT, 0.02);
    expect(won.phase).toBe('set_end');
    expect(won.blue.setsWon).toBe(1);
    const set2 = startNextSet(won);
    expect(set2.setNumber).toBe(2);
    expect(set2.setRemainingSeconds).toBe(SET_DURATION_SECONDS);
    expect(set2.drones.every((d) => d.battery === 100)).toBe(true);
  });

  it('switches player role cleanly and computes MVP rating', () => {
    const state = createSoccerState({ ...DEFAULT_SOCCER_CONFIG, teamSize: 5, playerRole: 'striker' });
    const keeperState = switchPlayerRole(state, 'keeper');
    expect(keeperState.config.playerRole).toBe('keeper');
    expect(keeperState.drones.find((d) => d.isPlayer)?.role).toBe('keeper');

    const mvp = getMvpRating({ ...state, playerGoals: 3, playerSaves: 1 });
    expect(mvp.grade).toBe('S');
  });
});
