export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export type TeamSide = 'blue' | 'red';
export type DroneRole = 'striker' | 'guide' | 'mid' | 'defender' | 'keeper';
export type MatchFormat = 'bo3' | 'single' | 'penalty';
export type TeamSize = 5 | 3;
export type AiDifficulty = 'rookie' | 'standard' | 'pro';
export type SoccerCameraMode = 'chase' | 'broadcast' | 'tactical' | 'fpv';

export type SoccerPhase =
  | 'briefing'
  | 'countdown'
  | 'playing'
  | 'paused'
  | 'penalty_ready'
  | 'penalty_countdown'
  | 'penalty_live'
  | 'set_end'
  | 'match_end';

export interface SoccerConfig {
  format: MatchFormat;
  teamSize: TeamSize;
  difficulty: AiDifficulty;
  playerRole: 'striker' | 'guide' | 'keeper';
  altHoldEnabled: boolean;
}

export interface SoccerInput {
  forward: number; // -1..1
  strafe: number; // -1..1
  vertical: number; // -1..1 (+1 = climb)
  yaw: number; // -1..1 (+1 = turn right)
  boost: boolean;
}

export const NEUTRAL_SOCCER_INPUT: SoccerInput = {
  forward: 0,
  strafe: 0,
  vertical: 0,
  yaw: 0,
  boost: false,
};

export interface SoccerDrone {
  id: string;
  team: TeamSide;
  role: DroneRole;
  number: number; // 1..5
  label: string; // e.g., "前锋"
  isPlayer: boolean;
  position: Vec3;
  prevPosition: Vec3;
  velocity: Vec3;
  heading: number; // radians; 0 = facing -Z (toward Red goal)
  pitch: number; // visual tilt radians
  roll: number; // visual bank radians
  battery: number; // 0..100
  boost: number; // 0..100
  stunSeconds: number; // brief wobble on high-energy collision
  mass: number;
  active: boolean; // false during 1v1 penalty if not striker/keeper
  aiTimer: number;
  aiSeed: number;
}

export interface TeamMatchStats {
  goals: number;
  validGoals: number;
  offsideViolations: number;
  reverseEntryFouls: number;
  offsideClears: number;
  saves: number;
  collisions: number;
  warnings: number;
  offside: boolean;
  setsWon: number;
}

export type RefereeEventKind =
  | 'kickoff'
  | 'goal'
  | 'offside_enter'
  | 'offside_clear'
  | 'offside_foul'
  | 'reverse_entry'
  | 'penalty_awarded'
  | 'penalty_goal'
  | 'penalty_save'
  | 'set_end'
  | 'match_end';

export interface RefereeEvent {
  id: number;
  kind: RefereeEventKind;
  team?: TeamSide;
  message: string;
  timestamp: number; // elapsed set seconds
  ttl: number;
}

export interface SetRecord {
  setNumber: number;
  blueGoals: number;
  redGoals: number;
  winner: TeamSide | 'draw';
  decidedByPenalty: boolean;
}

export interface GoalFlashState {
  team: TeamSide; // which goal was scored into (or pulsed)
  kind: 'goal' | 'foul';
  remaining: number;
  position: Vec3;
}

export interface PenaltyState {
  attacker: TeamSide;
  round: number; // 1-indexed
  remainingSeconds: number;
  scoredThisAttempt: number;
  blueShootoutGoals: number;
  redShootoutGoals: number;
  blueAttempts: number;
  redAttempts: number;
  returnPhase: 'playing' | 'shootout' | 'match_end';
  suddenDeath: boolean;
}

export interface SoccerState {
  config: SoccerConfig;
  phase: SoccerPhase;
  previousPhase: SoccerPhase | null;
  setNumber: number;
  setRemainingSeconds: number;
  countdownSeconds: number;
  elapsedSeconds: number;
  drones: SoccerDrone[];
  blue: TeamMatchStats;
  red: TeamMatchStats;
  setHistory: SetRecord[];
  penalty: PenaltyState | null;
  goalFlash: GoalFlashState | null;
  events: RefereeEvent[];
  nextEventId: number;
  lastGoalScorerId: string | null;
  matchWinner: TeamSide | 'draw' | null;
  playerGoals: number;
  playerSaves: number;
  playerCollisions: number;
  playerOffsideClears: number;
}

export const ROLE_LABELS: Record<DroneRole, string> = {
  striker: '前锋',
  guide: '引导手',
  mid: '自由人',
  defender: '后卫',
  keeper: '守门员',
};

export const DEFAULT_SOCCER_CONFIG: SoccerConfig = {
  format: 'bo3',
  teamSize: 5,
  difficulty: 'standard',
  playerRole: 'striker',
  altHoldEnabled: true,
};
