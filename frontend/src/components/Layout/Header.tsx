import { useEffect, useState, type RefCallback } from 'react';
import styled from '@emotion/styled';
import { ArrowLeft, CornersIn, CornersOut, GraduationCap, House, Timer } from '@phosphor-icons/react';
import { useLocation, useNavigate } from 'react-router-dom';
import { IconButton, Inline } from '@/components/ui/primitives';
import { getRouteMeta } from './navigation';

const HeaderBar = styled.header<{ $training: boolean }>`
  grid-area: header;
  position: ${({ $training }) => ($training ? 'static' : 'sticky')};
  top: 0;
  z-index: ${({ theme }) => theme.zIndex.sticky};
  min-width: 0;
  height: ${({ theme, $training }) => ($training ? theme.sizes.trainingTopbar : theme.sizes.topbar)};
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[3]};
  padding: ${({ $training }) => ($training ? '2px' : '0')} ${({ theme }) => theme.spacing[4]};
  border-bottom: 1px solid ${({ theme }) => theme.lab.border};
  background: linear-gradient(180deg, rgba(10, 18, 31, 0.96) 0%, rgba(7, 13, 23, 0.94) 100%);
  color: ${({ theme }) => theme.lab.text};
  box-shadow: 0 1px 0 rgba(34, 211, 238, 0.08), 0 8px 24px rgba(2, 6, 14, 0.36);
  backdrop-filter: blur(16px);

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    min-height: ${({ theme }) => theme.sizes.topbar};
    height: auto;
    grid-template-areas:
      'leading toolbar'
      'training training';
    grid-template-columns: minmax(0, 1fr) auto;
    gap: ${({ theme, $training }) => ($training ? theme.spacing[2] : '0')} ${({ theme }) => theme.spacing[2]};
    padding: ${({ theme, $training }) => ($training ? theme.spacing[2] : '0')} ${({ theme }) => theme.spacing[3]};
  }
`;

const Leading = styled.div`
  grid-column: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: ${({ theme }) => theme.spacing[3]};

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    grid-area: leading;
  }
`;

const TrainingSlot = styled.div<{ $active: boolean }>`
  grid-column: 2;
  min-width: 0;
  display: ${({ $active }) => ($active ? 'flex' : 'none')};
  align-items: center;

  & > * {
    width: 100%;
  }

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    grid-area: training;
  }
`;

const Toolbar = styled(Inline)`
  grid-column: 3;
  justify-self: end;

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    grid-area: toolbar;
  }
`;

const HudIconButton = styled(IconButton)`
  width: 36px;
  min-height: 36px;
  color: ${({ theme }) => theme.lab.textMuted};
  border-color: rgba(148, 163, 184, 0.14);
  background: rgba(15, 25, 41, 0.6);

  &:hover:not(:disabled) {
    color: ${({ theme }) => theme.lab.accent};
    border-color: ${({ theme }) => theme.lab.borderBright};
    background: rgba(34, 211, 238, 0.12);
  }
`;

const ExamNavButton = styled.button<{ $active: boolean }>`
  height: 36px;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 0 12px;
  border: 1px solid ${({ $active }) => ($active ? 'rgba(34, 211, 238, 0.7)' : 'rgba(56, 189, 248, 0.28)')};
  border-radius: 8px;
  background: ${({ $active }) =>
    $active
      ? 'linear-gradient(135deg, rgba(34, 211, 238, 0.26), rgba(14, 116, 144, 0.38))'
      : 'rgba(14, 24, 40, 0.86)'};
  color: ${({ $active }) => ($active ? '#e0faff' : '#cbd5e1')};
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: border-color 140ms ease, background-color 140ms ease, color 140ms ease;

  &:hover {
    border-color: rgba(34, 211, 238, 0.68);
    background: rgba(34, 211, 238, 0.16);
    color: #f8fafc;
  }

  span {
    @media (max-width: 600px) {
      display: none;
    }
  }
`;

const FullscreenButton = styled(HudIconButton)`
  @media (max-width: 900px) {
    display: none;
  }
`;

const Brand = styled.button`
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  padding: 0;
  flex: 0 0 auto;
  border: 0;
  border-radius: 8px;
  background: transparent;
  cursor: pointer;
  transition: transform ${({ theme }) => theme.transitions.fast}, opacity ${({ theme }) => theme.transitions.fast};

  img {
    display: block;
    width: 34px;
    height: 34px;
  }

  &:hover {
    transform: translateY(-1px);
    opacity: 0.92;
  }

  &:focus-visible {
    outline: 2px solid #22d3ee;
    outline-offset: 2px;
  }
`;

const TitleBlock = styled.div`
  min-width: 0;
`;

const Title = styled.div`
  overflow: hidden;
  color: ${({ theme }) => theme.lab.text};
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 0.02em;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const Subtitle = styled.div`
  overflow: hidden;
  margin-top: 1px;
  color: ${({ theme }) => theme.lab.textMuted};
  font-size: 11px;
  text-overflow: ellipsis;
  white-space: nowrap;

  @media (max-width: 900px) {
    display: none;
  }
`;

const SessionClock = styled.div`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 10px;
  border: 1px solid rgba(34, 211, 238, 0.24);
  border-radius: 6px;
  background: rgba(8, 17, 30, 0.85);
  color: #67e8f9;
  font-family: ${({ theme }) => theme.typography.mono};
  font-size: 12px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.06em;

  @media (max-width: 1100px) {
    display: none;
  }
`;

const LiveDot = styled.span`
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: #10b981;
  box-shadow: 0 0 8px #10b981;
`;

function formatElapsed(seconds: number): string {
  const mins = Math.floor(seconds / 60)
    .toString()
    .padStart(2, '0');
  const secs = (seconds % 60).toString().padStart(2, '0');
  return `${mins}:${secs}`;
}

interface HeaderProps {
  training: boolean;
  trainingHeaderRef: RefCallback<HTMLDivElement>;
}

const Header = ({
  training,
  trainingHeaderRef,
}: HeaderProps) => {
  const location = useLocation();
  const navigate = useNavigate();
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);

  const meta = getRouteMeta(location.pathname) ?? {
    title: '无人机仿真实训平台',
    subtitle: '三维仿真与场景训练工作台',
  };

  useEffect(() => {
    document.title = `${meta.title} | DroneLite`;
  }, [meta.title]);

  useEffect(() => {
    if (!training) {
      setElapsedSeconds(0);
      return;
    }
    setElapsedSeconds(0);
    const interval = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [training, location.pathname]);

  useEffect(() => {
    const onFullscreenChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', onFullscreenChange);
  }, []);

  const handleToggleFullscreen = () => {
    if (typeof document === 'undefined') return;
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      void document.exitFullscreen?.().catch(() => {});
    }
  };

  const isHome = location.pathname === '/';
  const isSubScenario = location.pathname.startsWith('/scenarios/');

  return (
    <HeaderBar $training={training}>
      <Leading>
        <Brand
          onClick={() => navigate('/')}
          aria-label="返回 DroneLite 实训中心"
          title="返回主页"
        >
          <img src="/logo.svg" alt="DroneLite" width={34} height={34} />
        </Brand>
        {!training ? (
          <TitleBlock>
            <Title>{meta.title}</Title>
            <Subtitle>{meta.subtitle}</Subtitle>
          </TitleBlock>
        ) : null}
      </Leading>

      <TrainingSlot ref={trainingHeaderRef} $active={training} data-training-header-slot />

      <Toolbar gap={2}>
        {isHome ? (
          <ExamNavButton
            type="button"
            $active={false}
            onClick={() => navigate('/exam')}
            aria-label="进入考证题库"
            title="CAAC 无人机执照理论考证题库"
          >
            <GraduationCap size={17} weight="duotone" color="#22d3ee" aria-hidden="true" />
            <span>考证题库</span>
          </ExamNavButton>
        ) : isSubScenario ? (
          <ExamNavButton
            type="button"
            $active={false}
            onClick={() => navigate('/scenarios')}
            aria-label="返回场景列表"
            title="返回场景模拟大厅"
          >
            <ArrowLeft size={16} weight="bold" color="#22d3ee" aria-hidden="true" />
            <span>返回场景</span>
          </ExamNavButton>
        ) : (
          <ExamNavButton
            type="button"
            $active={false}
            onClick={() => navigate('/')}
            aria-label="返回主页"
            title="返回实训中心主页"
          >
            <House size={17} weight="duotone" color="#22d3ee" aria-hidden="true" />
            <span>返回主页</span>
          </ExamNavButton>
        )}
        {training ? (
          <>
            <SessionClock aria-label="本次实训计时" title="实训计时">
              <LiveDot aria-hidden="true" />
              <Timer size={13} weight="bold" aria-hidden="true" />
              <span>{formatElapsed(elapsedSeconds)}</span>
            </SessionClock>
            <FullscreenButton
              variant="ghost"
              aria-label={isFullscreen ? '退出全屏模式' : '进入全屏模式'}
              title={isFullscreen ? '退出全屏' : '全屏仿真视图'}
              onClick={handleToggleFullscreen}
            >
              {isFullscreen ? (
                <CornersIn size={17} aria-hidden="true" />
              ) : (
                <CornersOut size={17} aria-hidden="true" />
              )}
            </FullscreenButton>
          </>
        ) : null}
      </Toolbar>
    </HeaderBar>
  );
};

export default Header;
