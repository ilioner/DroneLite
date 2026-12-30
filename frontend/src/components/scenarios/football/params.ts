/**
 * Official FIDA Class 40 (D-40) / FAI F9A-A Drone Soccer regulations & physics constants.
 *
 * Coordinate convention (Three.js Y-up, matching exported glTF arena):
 *   X: Arena width   [-3.5, +3.5]   -> 7.0 m
 *   Y: Arena height  [ 0.0,  4.5]   -> 4.5 m
 *   Z: Arena length  [-8.0, +8.0]   -> 16.0 m
 *   Red Goal (North / opponent for Blue): (0, 2.2, -6.5)  — 1.5 m inward from -Z wall
 *   Blue Goal (South / home for Blue)   : (0, 2.2, +6.5)  — 1.5 m inward from +Z wall
 */

export const ARENA_HALF_W = 3.5; // 7.0 m
export const ARENA_HALF_L = 8.0; // 16.0 m
export const ARENA_HEIGHT = 4.5; // 4.5 m

export const ARENA_BOUNDS = {
  minX: -ARENA_HALF_W,
  maxX: ARENA_HALF_W,
  minY: 0,
  maxY: ARENA_HEIGHT,
  minZ: -ARENA_HALF_L,
  maxZ: ARENA_HALF_L,
} as const;

export const GOAL_Z_OFFSET = 6.5; // 1.5 m inward from +/-8.0 m short wall
export const GOAL_CENTER_Y = 2.2; // official 1.8m–2.2m+ hoop center height
export const GOAL_INNER_RADIUS = 0.30; // Ø 60 cm inner diameter
export const GOAL_OUTER_RADIUS = 0.50; // Ø 100 cm outer diameter
export const GOAL_MAJOR_RADIUS = (GOAL_INNER_RADIUS + GOAL_OUTER_RADIUS) * 0.5; // 0.40 m
export const GOAL_TUBE_RADIUS = 0.095; // physical rim tube thickness (scale depth 0.72)

export const BLUE_GOAL_CENTER = { x: 0, y: GOAL_CENTER_Y, z: GOAL_Z_OFFSET } as const;
export const RED_GOAL_CENTER = { x: 0, y: GOAL_CENTER_Y, z: -GOAL_Z_OFFSET } as const;

export const BALL_RADIUS = 0.20; // Ø 40 cm Class 40 drone ball
export const BALL_DIAMETER = BALL_RADIUS * 2;

export const TAKEOFF_XS = [-1.6, -0.8, 0.0, 0.8, 1.6] as const;

/** Center line margin for verifying a drone has completely returned to its defensive half */
export const OFFSIDE_CLEAR_MARGIN = BALL_RADIUS;

export const SET_DURATION_SECONDS = 180; // 3:00 continuous clock per set
export const KICKOFF_COUNTDOWN_SECONDS = 3; // 3-2-1 takeoff whistle
export const PENALTY_DURATION_SECONDS = 5; // official 5s 1v1 penalty showdown
export const PENALTY_ROUNDS = 3; // shootout best of 3 rounds before sudden death
export const FOULS_PER_PENALTY = 2; // 2 warnings/reverse-entries award a 5s penalty kick
export const SETS_TO_WIN_BO3 = 2;

export const DRONE_MAX_SPEED = 6.8; // m/s horizontal top speed
export const DRONE_BOOST_SPEED = 9.4; // m/s boost dash speed
export const DRONE_VERTICAL_SPEED = 4.2; // m/s climb/descent speed
export const DRONE_ACCEL = 18.0; // m/s^2 horizontal responsiveness
export const DRONE_BOOST_ACCEL = 26.0;
export const DRONE_VERTICAL_ACCEL = 16.0;
export const DRONE_DRAG = 2.6; // smooth air drag
export const DRONE_VERTICAL_DRAG = 4.2; // crisp altitude hold damping
export const YAW_RATE = 2.6; // rad/s

export const NET_RESTITUTION = 0.52;
export const FLOOR_RESTITUTION = 0.36;
export const CEILING_RESTITUTION = 0.44;
export const RIM_RESTITUTION = 0.58;
export const DRONE_RESTITUTION = 0.72;
export const HIGH_IMPACT_SPEED = 3.2; // m/s relative speed triggering knockback wobble

export const BOOST_DRAIN_PER_SEC = 42; // %/s
export const BOOST_REGEN_PER_SEC = 18; // %/s
export const BATTERY_IDLE_DRAIN_PER_SEC = 0.28; // %/s (set ends around 25-35% reserve)
export const BATTERY_MOVE_DRAIN_PER_SEC = 0.14;
export const BATTERY_BOOST_DRAIN_PER_SEC = 0.22;

export const GOAL_FLASH_SECONDS = 1.6;
export const EVENT_TTL_SECONDS = 4.2;

export const ARENA_GLB_URL = '/models/football/drone_soccer_arena.glb';
export const BLUE_BALL_GLB_URL = '/models/football/drone_ball_blue.glb';
export const RED_BALL_GLB_URL = '/models/football/drone_ball_red.glb';
