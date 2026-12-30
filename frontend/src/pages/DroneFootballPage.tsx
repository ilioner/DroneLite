import { useCallback, useEffect, useRef, useState } from 'react';
import styled from '@emotion/styled';
import { ArrowLeft, GearSix, SoccerBall } from '@phosphor-icons/react';
import { useNavigate } from 'react-router-dom';
import { Button, Inline, StatusBadge } from '@/components/ui/primitives';
import { TrainingHeader } from '@/components/workbench';
import { footballAudio } from '@/components/scenarios/football/FootballAudio';
import { SoccerHud } from '@/components/scenarios/football/SoccerHud';
import { SoccerOverlay, type SoccerOverlayMode } from '@/components/scenarios/football/SoccerOverlay';
import { SoccerScene3D } from '@/components/scenarios/football/SoccerScene3D';
import { useSoccerInput } from '@/components/scenarios/football/useSoccerInput';
import { useSoccerSimulation } from '@/components/scenarios/football/useSoccerSimulation';
import type { SoccerCameraMode } from '@/components/scenarios/football/types';

const Page = styled.div`
  min-width: 0;
  height: calc(100dvh - ${({ theme }) => theme.sizes.trainingTopbar});
  min-height: 620px;

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    height: max(600px, calc(100dvh - 148px));
    min-height: 600px;
  }
`;

const Workbench = styled.section`
  position: relative;
  height: 100%;
  min-width: 0;
  overflow: hidden;
  background: ${({ theme }) => theme.lab.canvas};
`;

const HeaderBtn = styled(Button)`
  min-height: 32px;
  padding-inline: 10px;
  font-size: 12px;
`;

const CAMERA_CYCLE: SoccerCameraMode[] = ['chase', 'broadcast', 'tactical', 'fpv'];

export default function DroneFootballPage() {
  const navigate = useNavigate();
  const [cameraMode, setCameraMode] = useState<SoccerCameraMode>('chase');
  const [muted, setMuted] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);

  const cycleCamera = useCallback(() => {
    setCameraMode((cur) => CAMERA_CYCLE[(CAMERA_CYCLE.indexOf(cur) + 1) % CAMERA_CYCLE.length]);
  }, []);

  const toggleMute = useCallback(() => {
    setMuted((prev) => {
      const next = !prev;
      footballAudio.setMuted(next);
      return next;
    });
  }, []);

  const simulation = useSoccerSimulation();

  const controlsActive =
    simulation.state.phase === 'playing' || simulation.state.phase === 'penalty_live';

  const { input, setVirtualInput } = useSoccerInput({
    enabled: controlsActive && !rulesOpen,
    onPauseToggle: () => {
      if (rulesOpen) {
        setRulesOpen(false);
      } else {
        simulation.togglePause();
      }
    },
    onRoleSwitch: () => simulation.switchRole(),
    onAltHoldToggle: () => simulation.toggleAltHold(),
    onCameraCycle: cycleCamera,
  });

  const inputSyncRef = useRef(simulation.setInput);
  inputSyncRef.current = simulation.setInput;
  useEffect(() => {
    inputSyncRef.current(input);
  }, [input]);

  const overlayMode: SoccerOverlayMode = rulesOpen
    ? 'rules'
    : simulation.state.phase === 'briefing'
      ? 'briefing'
      : simulation.state.phase === 'set_end'
        ? 'set_end'
        : simulation.state.phase === 'match_end'
          ? 'match_end'
          : null;

  const statusLabel =
    simulation.state.phase === 'briefing'
      ? '赛前准备'
      : simulation.state.phase === 'countdown' || simulation.state.phase === 'penalty_countdown'
        ? '准备起飞'
        : simulation.state.phase === 'paused'
          ? '已暂停'
          : simulation.state.phase === 'penalty_live'
            ? '点球对决'
            : simulation.state.phase === 'set_end'
              ? '局间休整'
              : simulation.state.phase === 'match_end'
                ? '比赛结束'
                : '比赛进行中';

  const setProgress =
    simulation.state.config.format === 'penalty'
      ? 100
      : Math.round(((180 - simulation.state.setRemainingSeconds) / 180) * 100);

  return (
    <Page>
      <TrainingHeader
        eyebrow="实训中心 / 场景模拟"
        title="无人机足球 · FIDA D-40"
        meta={`16×7×4.5m 网笼 · ${simulation.state.config.teamSize}v${simulation.state.config.teamSize}`}
        status={
          <StatusBadge
            tone={
              simulation.state.phase === 'match_end'
                ? 'success'
                : simulation.state.blue.offside
                  ? 'warning'
                  : 'info'
            }
          >
            <SoccerBall size={13} weight="fill" aria-hidden="true" />
            {statusLabel}
          </StatusBadge>
        }
        actions={
          <Inline gap={2}>
            {simulation.state.phase !== 'briefing' ? (
              <HeaderBtn
                type="button"
                variant="secondary"
                onClick={() => simulation.openBriefing()}
              >
                <GearSix size={14} aria-hidden="true" />
                重新设置
              </HeaderBtn>
            ) : null}
            <HeaderBtn
              type="button"
              variant="secondary"
              onClick={() => navigate('/scenarios')}
            >
              <ArrowLeft size={14} aria-hidden="true" />
              退出场景
            </HeaderBtn>
          </Inline>
        }
        progress={{
          ariaLabel: '本局时间进度',
          label: `第 ${simulation.state.setNumber} 局`,
          value: Math.max(0, Math.min(100, setProgress)),
          detail: `${simulation.state.blue.goals} : ${simulation.state.red.goals}`,
        }}
      />

      <Workbench aria-label="无人机足球三维赛场">
        <SoccerScene3D
          state={simulation.state}
          stateRef={simulation.stateRef}
          cameraMode={cameraMode}
        />

        {simulation.state.phase !== 'briefing' ? (
          <SoccerHud
            state={simulation.state}
            cameraMode={cameraMode}
            muted={muted}
            onCycleCamera={cycleCamera}
            onToggleMute={toggleMute}
            onTogglePause={simulation.togglePause}
            onOpenRules={() => setRulesOpen(true)}
            onSwitchRole={(r) => simulation.switchRole(r)}
            onToggleAltHold={simulation.toggleAltHold}
            onVirtualInput={setVirtualInput}
          />
        ) : null}

        <SoccerOverlay
          mode={overlayMode}
          state={simulation.state}
          onConfigChange={simulation.updateConfig}
          onStart={() => simulation.startMatch()}
          onNextSet={simulation.startNextSet}
          onRematch={() => simulation.openBriefing()}
          onOpenRules={() => setRulesOpen(true)}
          onClose={() => setRulesOpen(false)}
          onExit={() => navigate('/scenarios')}
        />
      </Workbench>
    </Page>
  );
}
