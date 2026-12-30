import { describe, expect, it } from 'vitest';
import type { FlightTrainingContent } from './model';
import {
  DRONE_COLLISION_HEIGHT,
  DRONE_COLLISION_RADIUS,
  clampCameraAboveTerrain,
  computeTiltGroundClearance,
  examFieldColliders,
  resolveFlightCollisions,
} from './collision';
import { createInitialFlightState, stepFlight } from './simulation';

const content: FlightTrainingContent = {
  version: '2026.07.1',
  profile: { id: 'basic-quad-x-hover', title: '基础训练', estimatedMinutes: 12, recommendedMode: 'altitude-hold' },
  initialState: { battery: 92, position: [0, 0, 0], yawDegrees: 0 },
  physics: {
    gravity: 9.81,
    hoverThrottle: 0.5,
    maxVerticalAcceleration: 7.5,
    maxHorizontalAcceleration: 5.2,
    linearDrag: 0.72,
    maxTiltDegrees: 28,
    maxYawRateDegrees: 100,
  },
  training: {
    targetAltitude: 2,
    altitudeTolerance: 0.3,
    hoverDurationSeconds: 8,
    hoverRadius: 1.2,
    targetYawDegrees: 90,
    landingRadius: 0.75,
    maxLandingSpeed: 1.2,
  },
};

describe('flight 3D collision and ground anti-clipping', () => {
  it('loads the exported Blender exam field collider manifest', () => {
    expect(examFieldColliders.obstacles.length).toBeGreaterThan(50);
    expect(examFieldColliders.groundZones.length).toBeGreaterThanOrEqual(4);
  });

  it('prevents tilting rotors into the ground while parked and while descending tilted', () => {
    let state = { ...createInitialFlightState(content), armed: true };
    // Full pitch/roll with low throttle while grounded must not tilt skids/rotors into asphalt
    for (let i = 0; i < 40; i += 1) {
      state = stepFlight(state, { throttle: 0.2, roll: 1, pitch: 1, yaw: 0.5 }, content, 'attitude', 1 / 60);
    }
    expect(state.airborne).toBe(false);
    expect(state.position[1]).toBe(0);
    expect(Math.abs(state.pitch)).toBeLessThan(0.01);
    expect(Math.abs(state.roll)).toBeLessThan(0.01);

    // Airborne drone descending while tilted by 25 deg stays above terrain by tilt clearance
    const tiltRad = (25 * Math.PI) / 180;
    const clearance = computeTiltGroundClearance(tiltRad, 0);
    expect(clearance).toBeGreaterThan(0.1);
    const resolved = resolveFlightCollisions([0, 0.4, 0], [0, 0.02, 0], [0, -1.5, 0], tiltRad, 0, 2);
    expect(resolved.grounded).toBe(true);
    expect(resolved.position[1]).toBeGreaterThanOrEqual(clearance - 1e-4);
  });

  it('blocks the drone at the perimeter fence while allowing passage through open gates', () => {
    // East fence is at X = +23.6 (half thickness 0.12)
    const fenceHit = resolveFlightCollisions([22.0, 1.0, 0], [24.2, 1.0, 0], [4, 0, 0], 0, 0, 2);
    expect(fenceHit.collided).toBe(true);
    expect(fenceHit.position[0]).toBeLessThanOrEqual(23.6 - 0.12 - DRONE_COLLISION_RADIUS + 0.01);

    // West hangar service gate opening is centered at Blender (X=-23.6, Y=-2.4) => Three.js (X=-23.6, Z=+2.4)
    const gatePass = resolveFlightCollisions([-22.5, 1.0, 2.4], [-24.0, 1.0, 2.4], [-3, 0, 0], 0, 0, 2);
    expect(gatePass.collided).toBe(false);
    expect(gatePass.position[0]).toBeCloseTo(-24.0, 3);
  });

  it('blocks hangar walls and stops upward flight underneath canopies and pavilion roof', () => {
    // Hangar shell east wall at X = -26.8 (plus 0.25 plinth margin => -26.55)
    const wallHit = resolveFlightCollisions([-25.0, 2.0, 2.4], [-27.2, 2.0, 2.4], [-4, 0, 0], 0, 0, 2);
    expect(wallHit.collided).toBe(true);
    expect(wallHit.position[0]).toBeGreaterThanOrEqual(-26.55 + DRONE_COLLISION_RADIUS - 0.01);

    // Hangar east canopy sits at Y in [4.44, 4.72], X in [-26.8, -24.92]
    const canopyHit = resolveFlightCollisions([-25.8, 4.0, 2.0], [-25.8, 4.5, 2.0], [0, 2.0, 0], 0, 0, 2);
    expect(canopyHit.hitCeiling).toBe(true);
    expect(canopyHit.position[1]).toBeLessThanOrEqual(4.44 - DRONE_COLLISION_HEIGHT + 0.01);
  });

  it('supports landing cleanly on raised decks and stops against poles, cones, and windsock mast', () => {
    // Examiner Pavilion raised deck at Blender (1.6, 21.4) => Three.js (1.6, -21.4), top Y = 0.14
    const deckLand = resolveFlightCollisions([3.2, 0.5, -22.2], [3.2, 0.05, -22.2], [0, -1.0, 0], 0, 0, 2);
    expect(deckLand.grounded).toBe(true);
    expect(deckLand.position[1]).toBeCloseTo(0.14, 2);

    // Figure-8 left center cone at Blender (-4.2, -10.5) => Three.js (-4.2, +10.5)
    const coneHit = resolveFlightCollisions([-3.0, 0.25, 10.5], [-4.15, 0.25, 10.5], [-2, 0, 0], 0, 0, 2);
    expect(coneHit.collided).toBe(true);
    expect(Math.hypot(coneHit.position[0] - -4.2, coneHit.position[2] - 10.5)).toBeGreaterThanOrEqual(
      DRONE_COLLISION_RADIUS + 0.17 - 0.01
    );

    // Windsock mast at Blender (19.8, 6.2) => Three.js (19.8, -6.2)
    const mastHit = resolveFlightCollisions([18.5, 3.0, -6.2], [19.7, 3.0, -6.2], [3, 0, 0], 0, 0, 2);
    expect(mastHit.collided).toBe(true);
    expect(mastHit.collidedObstacleId).toBe('windsock_mast');

    // AltitudeReference ruler pole at Three.js (1.85, -1.7)
    const poleHit = resolveFlightCollisions([0.8, 1.0, -1.7], [1.8, 1.0, -1.7], [2, 0, 0], 0, 0, 2);
    expect(poleHit.collided).toBe(true);
    expect(poleHit.collidedObstacleId).toBe('altitude_reference_pole');
  });

  it('clamps follow camera above terrain and outside solid buildings', () => {
    const [, safeY] = clampCameraAboveTerrain(0, -1.2, 0);
    expect(safeY).toBeGreaterThanOrEqual(0.45);

    const [safeX, , safeZ] = clampCameraAboveTerrain(-30.0, 2.5, 2.0);
    const insideHangar = safeX > -38.2 && safeX < -26.55 && safeZ > -4.6 && safeZ < 9.4;
    expect(insideHangar).toBe(false);
  });
});
