import styled from '@emotion/styled';

export const ExamPageContainer = styled.div`
  display: flex;
  flex-direction: column;
  gap: 20px;
  max-width: 1120px;
  width: 100%;
  margin: 0 auto;
  padding: 4px 0 56px;
  color: ${({ theme }) => theme.colors.text};
`;

export const PaperSheet = styled.section`
  background: ${({ theme }) => theme.colors.surface};
  border: 1px solid ${({ theme }) => theme.colors.borderStrong};
  border-radius: 4px;
`;

export const SheetHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 12px 18px;
  background: ${({ theme }) => theme.colors.surfaceRaised};
  border-bottom: 1px solid ${({ theme }) => theme.colors.border};
`;

export const SheetBody = styled.div`
  padding: 18px;
`;

export const SectionTitle = styled.h2`
  margin: 0;
  font-size: 14px;
  font-weight: 700;
  color: ${({ theme }) => theme.colors.surfaceInverse};
  letter-spacing: 0.01em;
`;

export const CardHeaderRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
`;

export type VerdictTone = 'navy' | 'pass' | 'warn' | 'fail' | 'muted';

export const StatusTag = styled.span<{ $tone?: VerdictTone }>`
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 6px;
  border-radius: 2px;
  font-size: 11px;
  font-weight: 600;
  line-height: 1.4;
  white-space: nowrap;
  border: 1px solid
    ${({ theme, $tone = 'muted' }) => {
      switch ($tone) {
        case 'navy':
          return 'rgba(23, 105, 170, 0.35)';
        case 'pass':
          return 'rgba(25, 117, 83, 0.35)';
        case 'warn':
          return 'rgba(148, 99, 21, 0.38)';
        case 'fail':
          return 'rgba(163, 63, 68, 0.38)';
        default:
          return theme.colors.border;
      }
    }};
  background: ${({ theme, $tone = 'muted' }) => {
    switch ($tone) {
      case 'navy':
        return theme.colors.accentSubtle;
      case 'pass':
        return theme.colors.successSubtle;
      case 'warn':
        return theme.colors.warningSubtle;
      case 'fail':
        return theme.colors.dangerSubtle;
      default:
        return theme.colors.surfaceSubtle;
    }
  }};
  color: ${({ theme, $tone = 'muted' }) => {
    switch ($tone) {
      case 'navy':
        return theme.colors.accent;
      case 'pass':
        return theme.colors.success;
      case 'warn':
        return theme.colors.warning;
      case 'fail':
        return theme.colors.danger;
      default:
        return theme.colors.textMuted;
    }
  }};
`;

export const ActionButton = styled.button<{
  $variant?: 'primary' | 'secondary' | 'danger' | 'ghost';
  $size?: 'sm' | 'md';
}>`
  height: ${({ $size = 'md' }) => ($size === 'sm' ? '30px' : '36px')};
  padding: ${({ $size = 'md' }) => ($size === 'sm' ? '0 11px' : '0 15px')};
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  border-radius: 3px;
  font-size: ${({ $size = 'md' }) => ($size === 'sm' ? '12px' : '13px')};
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  border: 1px solid
    ${({ theme, $variant = 'secondary' }) => {
      switch ($variant) {
        case 'primary':
          return theme.colors.accent;
        case 'danger':
          return theme.colors.danger;
        case 'ghost':
          return 'transparent';
        default:
          return theme.colors.borderStrong;
      }
    }};
  background: ${({ theme, $variant = 'secondary' }) => {
    switch ($variant) {
      case 'primary':
        return theme.colors.accent;
      case 'danger':
        return theme.colors.dangerSubtle;
      case 'ghost':
        return 'transparent';
      default:
        return theme.colors.surface;
    }
  }};
  color: ${({ theme, $variant = 'secondary' }) => {
    switch ($variant) {
      case 'primary':
        return '#ffffff';
      case 'danger':
        return theme.colors.danger;
      case 'ghost':
        return theme.colors.textMuted;
      default:
        return theme.colors.text;
    }
  }};
  transition: background-color 120ms ease, border-color 120ms ease, color 120ms ease;

  &:hover:not(:disabled) {
    background: ${({ theme, $variant = 'secondary' }) => {
      switch ($variant) {
        case 'primary':
          return theme.colors.accentHover;
        case 'danger':
          return '#f2d9da';
        case 'ghost':
          return theme.colors.surfaceSubtle;
        default:
          return theme.colors.surfaceRaised;
      }
    }};
    color: ${({ theme, $variant = 'secondary' }) =>
      $variant === 'primary'
        ? '#ffffff'
        : $variant === 'danger'
          ? theme.colors.danger
          : theme.colors.surfaceInverse};
  }

  &:disabled {
    opacity: 0.42;
    cursor: not-allowed;
  }

  &:focus-visible {
    outline: 2px solid ${({ theme }) => theme.colors.focusRing};
    outline-offset: 2px;
  }
`;

export const MeterTrack = styled.div`
  width: 100%;
  height: 4px;
  background: ${({ theme }) => theme.colors.surfaceSubtle};
  overflow: hidden;
`;

export const MeterFill = styled.div<{ $percent: number; $color?: string }>`
  height: 100%;
  width: ${({ $percent }) => `${Math.max(0, Math.min(100, $percent))}%`};
  background: ${({ theme, $color }) => $color ?? theme.colors.accent};
`;

export const ModalBackdrop = styled.div`
  position: fixed;
  inset: 0;
  z-index: 80;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  background: rgba(16, 35, 51, 0.46);
`;

export const ModalCard = styled.div`
  width: 100%;
  max-width: 380px;
  background: ${({ theme }) => theme.colors.surface};
  border: 1px solid ${({ theme }) => theme.colors.borderStrong};
  border-radius: 4px;
  box-shadow: ${({ theme }) => theme.shadows.overlay};
  color: ${({ theme }) => theme.colors.text};
  overflow: hidden;

  h3 {
    margin: 0;
    padding: 13px 18px;
    background: ${({ theme }) => theme.colors.surfaceRaised};
    border-bottom: 1px solid ${({ theme }) => theme.colors.border};
    font-size: 14px;
    font-weight: 700;
    color: ${({ theme }) => theme.colors.surfaceInverse};
  }

  p {
    margin: 0;
    padding: 18px;
    font-size: 13px;
    line-height: 1.65;
    color: ${({ theme }) => theme.colors.text};
  }
`;

export const ModalActions = styled.div`
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 12px 18px;
  background: ${({ theme }) => theme.colors.surfaceRaised};
  border-top: 1px solid ${({ theme }) => theme.colors.border};
`;
