import { useEffect } from 'react';
import styled from '@emotion/styled';
import { keyframes } from '@emotion/react';
import { useProgress } from '@react-three/drei';

export type SceneLoadingTone = 'dark' | 'light';

const spin = keyframes`
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
`;

const sweep = keyframes`
  0% {
    transform: translateX(-100%);
  }
  100% {
    transform: translateX(260%);
  }
`;

const pulse = keyframes`
  0%, 100% {
    opacity: 0.55;
    transform: scale(0.92);
  }
  50% {
    opacity: 1;
    transform: scale(1.06);
  }
`;

const Backdrop = styled.div<{ $visible: boolean; $overlay: boolean; $tone: SceneLoadingTone }>`
  position: ${({ $overlay }) => ($overlay ? 'absolute' : 'relative')};
  inset: ${({ $overlay }) => ($overlay ? '0' : 'auto')};
  z-index: ${({ $overlay }) => ($overlay ? 20 : 1)};
  width: 100%;
  height: 100%;
  min-height: ${({ $overlay }) => ($overlay ? '0' : '280px')};
  display: grid;
  place-items: center;
  padding: 24px;
  background: ${({ $tone }) =>
    $tone === 'light'
      ? 'rgba(213, 222, 228, 0.92)'
      : 'radial-gradient(circle at 50% 42%, rgba(20, 48, 68, 0.9), rgba(7, 15, 25, 0.95))'};
  backdrop-filter: blur(8px);
  color: ${({ $tone }) => ($tone === 'light' ? '#102333' : '#e2e8f0')};
  opacity: ${({ $visible }) => ($visible ? 1 : 0)};
  visibility: ${({ $visible }) => ($visible ? 'visible' : 'hidden')};
  pointer-events: ${({ $visible }) => ($visible ? 'auto' : 'none')};
  transition: opacity 260ms ease, visibility 260ms ease;
`;

const Card = styled.div`
  width: min(260px, 100%);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  text-align: center;
`;

const SpinnerWrap = styled.div`
  position: relative;
  width: 58px;
  height: 58px;
  display: grid;
  place-items: center;
`;

const OuterRing = styled.svg`
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  animation: ${spin} 2.6s linear infinite;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const CoreHub = styled.span<{ $tone: SceneLoadingTone }>`
  width: 10px;
  height: 10px;
  border-radius: 999px;
  background: ${({ $tone }) => ($tone === 'light' ? '#1769aa' : '#22d3ee')};
  animation: ${pulse} 1.4s ease-in-out infinite;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
  }
`;

const Label = styled.div`
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.02em;
`;

const ProgressTrack = styled.div<{ $tone: SceneLoadingTone }>`
  position: relative;
  width: 100%;
  height: 3px;
  overflow: hidden;
  border-radius: 999px;
  background: ${({ $tone }) =>
    $tone === 'light' ? 'rgba(16, 35, 51, 0.14)' : 'rgba(148, 163, 184, 0.22)'};
`;

const ProgressFill = styled.div<{ $tone: SceneLoadingTone; $percent: number | null }>`
  position: absolute;
  inset: 0 auto 0 0;
  width: ${({ $percent }) => ($percent === null ? '42%' : `${$percent}%`)};
  border-radius: 999px;
  background: ${({ $tone }) => ($tone === 'light' ? '#1769aa' : '#22d3ee')};
  transition: ${({ $percent }) => ($percent === null ? 'none' : 'width 180ms ease-out')};
  animation: ${({ $percent }) => ($percent === null ? sweep : 'none')} 1.35s ease-in-out infinite;

  @media (prefers-reduced-motion: reduce) {
    animation: none;
    width: ${({ $percent }) => ($percent === null ? '60%' : `${$percent}%`)};
  }
`;

const Meta = styled.div<{ $tone: SceneLoadingTone }>`
  font-family: ${({ theme }) => theme.typography.mono};
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  color: ${({ $tone }) => ($tone === 'light' ? '#475569' : '#94a3b8')};
`;

export function SceneSuspenseFallback({
  onPendingChange,
}: {
  onPendingChange: (delta: 1 | -1) => void;
}) {
  useEffect(() => {
    onPendingChange(1);
    return () => {
      onPendingChange(-1);
    };
  }, [onPendingChange]);

  return null;
}

export interface SceneLoadingOverlayProps {
  visible?: boolean;
  label?: string;
  tone?: SceneLoadingTone;
  overlay?: boolean;
}

export function SceneLoadingOverlay({
  visible = true,
  label = '正在加载三维场景',
  tone = 'dark',
  overlay = true,
}: SceneLoadingOverlayProps) {
  const { active, progress } = useProgress();
  const hasRealProgress = active && Number.isFinite(progress) && progress > 0 && progress < 100;
  const percent = hasRealProgress ? Math.round(progress) : null;
  const stroke = tone === 'light' ? '#1769aa' : '#22d3ee';
  const trackStroke = tone === 'light' ? 'rgba(16, 35, 51, 0.16)' : 'rgba(148, 163, 184, 0.24)';

  return (
    <Backdrop
      $visible={visible}
      $overlay={overlay}
      $tone={tone}
      role={visible ? 'status' : undefined}
      aria-live={visible ? 'polite' : undefined}
      aria-hidden={!visible}
    >
      <Card>
        <SpinnerWrap aria-hidden="true">
          <OuterRing viewBox="0 0 64 64" fill="none">
            <circle cx="32" cy="32" r="26" stroke={trackStroke} strokeWidth="2.5" />
            <circle
              cx="32"
              cy="32"
              r="26"
              stroke={stroke}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeDasharray="44 120"
            />
            <line x1="17" y1="17" x2="25" y2="25" stroke={stroke} strokeWidth="2" strokeLinecap="round" opacity="0.6" />
            <line x1="47" y1="17" x2="39" y2="25" stroke={stroke} strokeWidth="2" strokeLinecap="round" opacity="0.6" />
            <line x1="47" y1="47" x2="39" y2="39" stroke={stroke} strokeWidth="2" strokeLinecap="round" opacity="0.6" />
            <line x1="17" y1="47" x2="25" y2="39" stroke={stroke} strokeWidth="2" strokeLinecap="round" opacity="0.6" />
          </OuterRing>
          <CoreHub $tone={tone} />
        </SpinnerWrap>
        <Label>{label}</Label>
        <ProgressTrack $tone={tone}>
          <ProgressFill $tone={tone} $percent={percent} />
        </ProgressTrack>
        <Meta $tone={tone}>{percent === null ? 'LOADING 3D ASSETS' : `${percent}%`}</Meta>
      </Card>
    </Backdrop>
  );
}
