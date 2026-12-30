import styled from '@emotion/styled';
import {
  BookOpenText,
  Camera,
  Crosshair,
  Lightning,
  Pause,
  Play,
  SpeakerHigh,
  SpeakerSlash,
  UsersThree,
  Warning,
} from '@phosphor-icons/react';
import {
  ARENA_HALF_L,
  ARENA_HALF_W,
  ARENA_HEIGHT,
  GOAL_CENTER_Y,
  GOAL_Z_OFFSET,
} from './params';
import { getPlayerDrone } from './simulation';
import { ROLE_LABELS, type SoccerCameraMode, type SoccerConfig, type SoccerInput, type SoccerState } from './types';

const TopHud = styled.div`
  position: absolute;
  z-index: 8;
  top: 12px;
  right: 12px;
  left: 12px;
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto minmax(0, 1fr);
  align-items: center;
  gap: 10px;
  pointer-events: none;

  @media (max-width: 900px) {
    grid-template-columns: 1fr;
    justify-items: center;
    gap: 6px;
  }
`;

const ScoreBoard = styled.div`
  grid-column: 2;
  display: grid;
  grid-template-columns: minmax(118px, 150px) auto minmax(118px, 150px);
  align-items: stretch;
  overflow: hidden;
  border: 1px solid rgba(56, 189, 248, 0.34);
  border-radius: 12px;
  background: rgba(7, 13, 24, 0.9);
  box-shadow: 0 12px 34px rgba(2, 6, 14, 0.56);
  backdrop-filter: blur(14px);
  pointer-events: auto;

  @media (max-width: 900px) {
    grid-column: 1;
    grid-template-columns: minmax(92px, 1fr) auto minmax(92px, 1fr);
  }
`;

const TeamSideBox = styled.div<{ $team: 'blue' | 'red'; $offside: boolean }>`
  display: flex;
  align-items: center;
  justify-content: ${({ $team }) => ($team === 'blue' ? 'space-between' : 'space-between')};
  flex-direction: ${({ $team }) => ($team === 'blue' ? 'row' : 'row-reverse')};
  gap: 10px;
  padding: 8px 14px;
  background: ${({ $team, $offside }) =>
    $offside
      ? 'rgba(245, 158, 11, 0.18)'
      : $team === 'blue'
        ? 'linear-gradient(90deg, rgba(14, 165, 233, 0.24), transparent)'
        : 'linear-gradient(270deg, rgba(244, 63, 94, 0.24), transparent)'};

  strong {
    color: ${({ $team }) => ($team === 'blue' ? '#7dd3fc' : '#fda4af')};
    font-size: 11px;
    letter-spacing: 0.06em;
  }

  output {
    color: #f8fafc;
    font-family: ${({ theme }) => theme.typography.mono};
    font-size: 26px;
    font-weight: 800;
    line-height: 1;
    font-variant-numeric: tabular-nums;
  }
`;

const SetDots = styled.div`
  display: flex;
  gap: 4px;
  margin-top: 4px;
`;

const SetDot = styled.span<{ $won: boolean; $team: 'blue' | 'red' }>`
  width: 7px;
  height: 7px;
  border-radius: 999px;
  border: 1px solid ${({ $team }) => ($team === 'blue' ? '#38bdf8' : '#fb7185')};
  background: ${({ $won, $team }) =>
    $won ? ($team === 'blue' ? '#38bdf8' : '#fb7185') : 'transparent'};
`;

const ClockBox = styled.div`
  display: grid;
  justify-items: center;
  align-content: center;
  padding: 6px 16px;
  border-inline: 1px solid rgba(148, 163, 184, 0.18);
  background: rgba(15, 25, 41, 0.88);

  output {
    color: #f8fafc;
    font-family: ${({ theme }) => theme.typography.mono};
    font-size: 20px;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
    line-height: 1.1;
  }

  span {
    margin-top: 2px;
    color: #67e8f9;
    font-family: ${({ theme }) => theme.typography.mono};
    font-size: 10px;
    letter-spacing: 0.08em;
  }
`;

const TopActions = styled.div`
  grid-column: 3;
  justify-self: end;
  display: flex;
  gap: 6px;
  pointer-events: auto;

  @media (max-width: 900px) {
    grid-column: 1;
    justify-self: center;
  }
`;

const HudIconBtn = styled.button<{ $active?: boolean }>`
  height: 36px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 0 11px;
  border: 1px solid ${({ $active }) => ($active ? '#22d3ee' : 'rgba(56, 189, 248, 0.24)')};
  border-radius: 9px;
  background: ${({ $active }) => ($active ? 'rgba(34, 211, 238, 0.18)' : 'rgba(8, 17, 30, 0.86)')};
  color: ${({ $active }) => ($active ? '#e0faff' : '#cbd5e1')};
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
  backdrop-filter: blur(12px);

  &:hover {
    border-color: #22d3ee;
    color: #f8fafc;
  }
`;

const OffsideBanner = styled.div`
  position: absolute;
  z-index: 8;
  top: 76px;
  left: 50%;
  transform: translateX(-50%);
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 7px 14px;
  border: 1px solid rgba(245, 158, 11, 0.65);
  border-radius: 999px;
  background: rgba(245, 158, 11, 0.2);
  color: #fde68a;
  font-size: 12px;
  font-weight: 700;
  backdrop-filter: blur(10px);
  pointer-events: none;
`;

const CountdownOverlay = styled.div`
  position: absolute;
  z-index: 9;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  text-align: center;
  pointer-events: none;

  strong {
    display: block;
    color: #67e8f9;
    font-family: ${({ theme }) => theme.typography.mono};
    font-size: 84px;
    line-height: 1;
    text-shadow: 0 0 36px rgba(34, 211, 238, 0.65);
  }

  span {
    display: inline-block;
    margin-top: 8px;
    padding: 4px 12px;
    border-radius: 999px;
    border: 1px solid rgba(56, 189, 248, 0.36);
    background: rgba(7, 13, 24, 0.85);
    color: #f8fafc;
    font-size: 13px;
    font-weight: 700;
  }
`;

const EventTicker = styled.div`
  position: absolute;
  z-index: 7;
  top: 118px;
  left: 50%;
  transform: translateX(-50%);
  display: grid;
  justify-items: center;
  gap: 4px;
  pointer-events: none;
`;

const EventPill = styled.div<{ $kind: string }>`
  padding: 5px 12px;
  border-radius: 999px;
  border: 1px solid
    ${({ $kind }) =>
      $kind === 'goal' || $kind === 'penalty_goal'
        ? 'rgba(16, 185, 129, 0.6)'
        : $kind === 'offside_foul' || $kind === 'reverse_entry'
          ? 'rgba(244, 63, 94, 0.6)'
          : 'rgba(56, 189, 248, 0.32)'};
  background: rgba(7, 13, 24, 0.86);
  color: ${({ $kind }) =>
    $kind === 'goal' || $kind === 'penalty_goal'
      ? '#6ee7b7'
      : $kind === 'offside_foul' || $kind === 'reverse_entry'
        ? '#fda4af'
        : '#e2e8f0'};
  font-size: 12px;
  font-weight: 650;
  backdrop-filter: blur(8px);
`;

const RadarCard = styled.div`
  position: absolute;
  z-index: 8;
  bottom: 116px;
  left: 12px;
  display: flex;
  align-items: stretch;
  gap: 8px;
  padding: 8px;
  border: 1px solid rgba(56, 189, 248, 0.26);
  border-radius: 11px;
  background: rgba(7, 13, 24, 0.84);
  backdrop-filter: blur(12px);
  pointer-events: none;

  @media (max-width: 768px) {
    display: none;
  }
`;

const AltGauge = styled.div`
  position: relative;
  width: 24px;
  border: 1px solid rgba(148, 163, 184, 0.24);
  border-radius: 6px;
  background: rgba(15, 25, 41, 0.85);
`;

const GoalAltMark = styled.div<{ $bottomPct: number }>`
  position: absolute;
  right: -3px;
  left: -3px;
  bottom: ${({ $bottomPct }) => `${$bottomPct}%`};
  height: 2px;
  background: #fbbf24;
`;

const AltThumb = styled.div<{ $bottomPct: number }>`
  position: absolute;
  right: 2px;
  left: 2px;
  bottom: ${({ $bottomPct }) => `calc(${$bottomPct}% - 3px)`};
  height: 6px;
  border-radius: 3px;
  background: #22d3ee;
  box-shadow: 0 0 8px #22d3ee;
`;

const BottomDeck = styled.div`
  position: absolute;
  z-index: 8;
  right: 12px;
  bottom: 12px;
  left: 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 10px 14px;
  border: 1px solid rgba(56, 189, 248, 0.26);
  border-radius: 12px;
  background: rgba(7, 13, 24, 0.88);
  color: #f1f5f9;
  backdrop-filter: blur(14px);
`;

const RoleTabs = styled.div`
  display: inline-flex;
  gap: 4px;
  padding: 3px;
  border: 1px solid rgba(148, 163, 184, 0.18);
  border-radius: 9px;
  background: rgba(15, 25, 41, 0.85);
`;

const RoleBtn = styled.button<{ $active: boolean }>`
  height: 30px;
  padding: 0 11px;
  border: 0;
  border-radius: 6px;
  background: ${({ $active }) => ($active ? 'rgba(34, 211, 238, 0.22)' : 'transparent')};
  color: ${({ $active }) => ($active ? '#67e8f9' : '#94a3b8')};
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;

  &:hover {
    color: #f8fafc;
  }
`;

const MeterGroup = styled.div`
  display: flex;
  align-items: center;
  gap: 14px;
`;

const Meter = styled.div`
  width: 96px;

  div {
    display: flex;
    justify-content: space-between;
    font-size: 10px;
    color: #94a3b8;
    font-family: ${({ theme }) => theme.typography.mono};
    margin-bottom: 4px;
  }

  output {
    color: #f8fafc;
    font-weight: 700;
  }
`;

const BarTrack = styled.div`
  height: 5px;
  border-radius: 999px;
  background: rgba(148, 163, 184, 0.2);
  overflow: hidden;
`;

const BarFill = styled.div<{ $pct: number; $color: string }>`
  width: ${({ $pct }) => `${Math.max(0, Math.min(100, $pct))}%`};
  height: 100%;
  background: ${({ $color }) => $color};
  transition: width 100ms linear;
`;

const KeyHints = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  font-size: 10px;
  color: #94a3b8;

  kbd {
    display: inline-block;
    padding: 2px 5px;
    border: 1px solid rgba(148, 163, 184, 0.3);
    border-radius: 4px;
    background: rgba(15, 25, 41, 0.9);
    color: #e2e8f0;
    font-family: ${({ theme }) => theme.typography.mono};
    font-size: 10px;
  }

  @media (max-width: 1080px) {
    display: none;
  }
`;

function formatClock(sec: number): string {
  const s = Math.max(0, Math.ceil(sec));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

const CAMERA_LABELS: Record<SoccerCameraMode, string> = {
  chase: '追尾视角',
  broadcast: '转播视角',
  tactical: '战术俯视',
  fpv: 'FPV 视角',
};

export function SoccerHud({
  state,
  cameraMode,
  muted,
  onCycleCamera,
  onToggleMute,
  onTogglePause,
  onOpenRules,
  onSwitchRole,
  onToggleAltHold,
  onVirtualInput,
}: {
  state: SoccerState;
  cameraMode: SoccerCameraMode;
  muted: boolean;
  onCycleCamera: () => void;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onOpenRules: () => void;
  onSwitchRole: (role: SoccerConfig['playerRole']) => void;
  onToggleAltHold: () => void;
  onVirtualInput: (updater: (prev: SoccerInput) => SoccerInput) => void;
}) {
  const player = getPlayerDrone(state);
  const isPenalty = state.phase === 'penalty_live' || state.phase === 'penalty_countdown';
  const clockSec = isPenalty && state.penalty ? state.penalty.remainingSeconds : state.setRemainingSeconds;
  const clockLabel = isPenalty
    ? `点球 R${state.penalty?.round ?? 1}`
    : state.config.format === 'bo3'
      ? `SET ${state.setNumber}/3 · ${state.config.teamSize}v${state.config.teamSize}`
      : `单局 · ${state.config.teamSize}v${state.config.teamSize}`;

  const altPct = player ? Math.max(0, Math.min(100, (player.position.y / ARENA_HEIGHT) * 100)) : 50;
  const goalAltPct = (GOAL_CENTER_Y / ARENA_HEIGHT) * 100;

  return (
    <>
      <TopHud>
        <TopActions style={{ gridColumn: 1, justifySelf: 'start' }}>
          <HudIconBtn type="button" onClick={onOpenRules} aria-label="查看比赛规程">
            <BookOpenText size={15} weight="bold" aria-hidden="true" />
            <span>规程</span>
          </HudIconBtn>
        </TopActions>

        <ScoreBoard aria-label="实时比分牌">
          <TeamSideBox $team="blue" $offside={state.blue.offside}>
            <div>
              <strong>蓝队 BLUE</strong>
              {state.config.format === 'bo3' ? (
                <SetDots>
                  <SetDot $team="blue" $won={state.blue.setsWon >= 1} />
                  <SetDot $team="blue" $won={state.blue.setsWon >= 2} />
                </SetDots>
              ) : null}
            </div>
            <output>{isPenalty && state.penalty ? state.penalty.blueShootoutGoals : state.blue.goals}</output>
          </TeamSideBox>

          <ClockBox>
            <output>{formatClock(clockSec)}</output>
            <span>{clockLabel}</span>
          </ClockBox>

          <TeamSideBox $team="red" $offside={state.red.offside}>
            <div>
              <strong>红队 RED</strong>
              {state.config.format === 'bo3' ? (
                <SetDots>
                  <SetDot $team="red" $won={state.red.setsWon >= 1} />
                  <SetDot $team="red" $won={state.red.setsWon >= 2} />
                </SetDots>
              ) : null}
            </div>
            <output>{isPenalty && state.penalty ? state.penalty.redShootoutGoals : state.red.goals}</output>
          </TeamSideBox>
        </ScoreBoard>

        <TopActions>
          <HudIconBtn type="button" onClick={onCycleCamera} aria-label="切换视角">
            <Camera size={15} weight="bold" aria-hidden="true" />
            <span>{CAMERA_LABELS[cameraMode]}</span>
          </HudIconBtn>
          <HudIconBtn type="button" onClick={onToggleMute} aria-label={muted ? '取消静音' : '静音'}>
            {muted ? <SpeakerSlash size={15} aria-hidden="true" /> : <SpeakerHigh size={15} aria-hidden="true" />}
          </HudIconBtn>
          {(state.phase === 'playing' || state.phase === 'penalty_live' || state.phase === 'paused') ? (
            <HudIconBtn type="button" $active={state.phase === 'paused'} onClick={onTogglePause} aria-label={state.phase === 'paused' ? '继续比赛' : '暂停比赛'}>
              {state.phase === 'paused' ? <Play size={15} weight="fill" aria-hidden="true" /> : <Pause size={15} weight="fill" aria-hidden="true" />}
            </HudIconBtn>
          ) : null}
        </TopActions>
      </TopHud>

      {state.blue.offside && state.phase === 'playing' ? (
        <OffsideBanner role="status">
          <Warning size={15} weight="bold" aria-hidden="true" />
          蓝队越位锁定 · 全部队员须退回中线后方可再次得分
        </OffsideBanner>
      ) : null}

      {(state.phase === 'countdown' || state.phase === 'penalty_countdown') ? (
        <CountdownOverlay role="status" aria-live="assertive">
          <strong>{Math.max(1, Math.ceil(state.countdownSeconds))}</strong>
          <span>
            {state.phase === 'penalty_countdown'
              ? `点球对决 · ${state.penalty?.attacker === 'blue' ? '蓝队前锋进攻' : '蓝队守门员扑救'}`
              : `第 ${state.setNumber} 局即将起飞`}
          </span>
        </CountdownOverlay>
      ) : null}

      {state.events.length > 0 ? (
        <EventTicker aria-live="polite">
          {state.events.slice(0, 2).map((ev) => (
            <EventPill key={ev.id} $kind={ev.kind}>
              {ev.message}
            </EventPill>
          ))}
        </EventTicker>
      ) : null}

      {/* Live 2D Court Radar + Vertical Altitude Gauge */}
      <RadarCard aria-label="实时战术雷达">
        <svg width="78" height="156" viewBox={`-${ARENA_HALF_W} -${ARENA_HALF_L} ${ARENA_HALF_W * 2} ${ARENA_HALF_L * 2}`}>
          <rect
            x={-ARENA_HALF_W}
            y={-ARENA_HALF_L}
            width={ARENA_HALF_W * 2}
            height={ARENA_HALF_L * 2}
            fill="rgba(15, 25, 41, 0.9)"
            stroke="rgba(56, 189, 248, 0.35)"
            strokeWidth="0.16"
          />
          {state.blue.offside ? (
            <rect
              x={-ARENA_HALF_W}
              y={-ARENA_HALF_L}
              width={ARENA_HALF_W * 2}
              height={ARENA_HALF_L}
              fill="rgba(245, 158, 11, 0.16)"
            />
          ) : null}
          <line x1={-ARENA_HALF_W} y1={0} x2={ARENA_HALF_W} y2={0} stroke={state.blue.offside || state.red.offside ? '#f59e0b' : '#22d3ee'} strokeWidth="0.14" />
          <circle cx={0} cy={-GOAL_Z_OFFSET} r={0.5} fill="none" stroke="#fb7185" strokeWidth="0.18" />
          <circle cx={0} cy={GOAL_Z_OFFSET} r={0.5} fill="none" stroke="#38bdf8" strokeWidth="0.18" />
          {state.drones
            .filter((d) => d.active)
            .map((d) => (
              <circle
                key={d.id}
                cx={d.position.x}
                cy={d.position.z}
                r={d.isPlayer ? 0.42 : d.role === 'striker' ? 0.34 : 0.25}
                fill={d.team === 'blue' ? '#38bdf8' : '#fb7185'}
                stroke={d.role === 'striker' ? '#fbbf24' : d.isPlayer ? '#ffffff' : 'none'}
                strokeWidth="0.14"
              />
            ))}
        </svg>
        <AltGauge title={`当前高度 ${player?.position.y.toFixed(2) ?? '0.00'}m（黄线为球门中心 2.2m）`}>
          <GoalAltMark $bottomPct={goalAltPct} />
          <AltThumb $bottomPct={altPct} />
        </AltGauge>
      </RadarCard>

      <BottomDeck aria-label="操控面板">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <RoleTabs role="group" aria-label="切换操控位置">
            <UsersThree size={15} color="#67e8f9" style={{ margin: 'auto 4px auto 6px' }} aria-hidden="true" />
            {(['striker', 'guide', 'keeper'] as const).map((r) => (
              <RoleBtn
                key={r}
                type="button"
                $active={state.config.playerRole === r}
                onClick={() => onSwitchRole(r)}
              >
                {ROLE_LABELS[r]}
              </RoleBtn>
            ))}
          </RoleTabs>

          <HudIconBtn
            type="button"
            $active={state.config.altHoldEnabled}
            onClick={onToggleAltHold}
            title="自动保持在球门中心高度 2.20 m（快捷键 G）"
          >
            <Crosshair size={14} weight="bold" aria-hidden="true" />
            <span>定高 2.2m</span>
          </HudIconBtn>

          <HudIconBtn
            type="button"
            onPointerDown={() => onVirtualInput((p) => ({ ...p, boost: true }))}
            onPointerUp={() => onVirtualInput((p) => ({ ...p, boost: false }))}
            onPointerLeave={() => onVirtualInput((p) => ({ ...p, boost: false }))}
            title="加速冲刺（快捷键 Shift）"
          >
            <Lightning size={14} weight="fill" color="#fbbf24" aria-hidden="true" />
            <span>冲刺</span>
          </HudIconBtn>
        </div>

        <MeterGroup>
          <Meter>
            <div>
              <span>ALT</span>
              <output>{player?.position.y.toFixed(1) ?? '0.0'}m</output>
            </div>
            <BarTrack>
              <BarFill $pct={altPct} $color="#22d3ee" />
            </BarTrack>
          </Meter>
          <Meter>
            <div>
              <span>BOOST</span>
              <output>{Math.round(player?.boost ?? 0)}%</output>
            </div>
            <BarTrack>
              <BarFill $pct={player?.boost ?? 0} $color="#fbbf24" />
            </BarTrack>
          </Meter>
          <Meter>
            <div>
              <span>BATT</span>
              <output>{Math.round(player?.battery ?? 0)}%</output>
            </div>
            <BarTrack>
              <BarFill $pct={player?.battery ?? 0} $color={(player?.battery ?? 100) < 25 ? '#f43f5e' : '#10b981'} />
            </BarTrack>
          </Meter>
        </MeterGroup>

        <KeyHints>
          <span><kbd>WASD</kbd> 移动</span>
          <span><kbd>Space</kbd>/<kbd>C</kbd> 升降</span>
          <span><kbd>Q</kbd>/<kbd>E</kbd> 转向</span>
          <span><kbd>Shift</kbd> 冲刺</span>
          <span><kbd>Tab</kbd> 换位</span>
          <span><kbd>G</kbd> 锁高</span>
          <span><kbd>V</kbd> 视角</span>
        </KeyHints>
      </BottomDeck>
    </>
  );
}
