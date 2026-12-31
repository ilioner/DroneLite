import { useState } from 'react';
import styled from '@emotion/styled';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, Compass, Cube, GraduationCap, ShieldWarning, SquaresFour } from '@phosphor-icons/react';
import { moduleNavItems } from '@/components/Layout/navigation';
import { HangarDroneCanvas } from '@/components/lobby/HangarDroneCanvas';
import type { HangarFocusZone } from '@/components/lobby/hangarPresets';
import { GridStage, NineGridContainer, NineGridTileCard } from '@/components/lobby/LabNineGrid';
import { LAB_BAY_CATALOG, LOBBY_NINE_GRID_IDS } from '@/components/lobby/nineGridData';

const Page = styled.div`
  display: flex;
  flex-direction: column;
  gap: 22px;
  max-width: ${({ theme }) => theme.sizes.contentMax};
  margin: 0 auto;
  color: ${({ theme }) => theme.lab.text};
`;

const HangarHero = styled.section`
  position: relative;
  display: grid;
  grid-template-columns: minmax(0, 1.05fr) minmax(320px, 0.95fr);
  min-height: 320px;
  overflow: hidden;
  border: 1px solid rgba(56, 189, 248, 0.24);
  border-radius: 18px;
  background:
    radial-gradient(circle at 14% 22%, rgba(34, 211, 238, 0.14), transparent 46%),
    linear-gradient(135deg, rgba(10, 18, 31, 0.96) 0%, rgba(7, 13, 23, 0.94) 100%);
  box-shadow: 0 24px 60px rgba(2, 6, 14, 0.48), inset 0 1px 0 rgba(255, 255, 255, 0.06);

  @media (max-width: 1020px) {
    grid-template-columns: 1fr;
  }
`;

const HeroLeft = styled.div`
  position: relative;
  z-index: 2;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 18px;
  padding: 26px 30px;
`;

const EyebrowRow = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
`;

const LabEyebrow = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  border: 1px solid rgba(34, 211, 238, 0.3);
  border-radius: 6px;
  background: rgba(34, 211, 238, 0.12);
  color: #67e8f9;
  font-family: ${({ theme }) => theme.typography.mono};
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
`;

const HudPill = styled.span<{ $tone?: 'cyan' | 'emerald' | 'amber' | 'slate' }>`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid
    ${({ $tone = 'slate' }) =>
      $tone === 'emerald'
        ? 'rgba(16, 185, 129, 0.36)'
        : $tone === 'amber'
          ? 'rgba(245, 158, 11, 0.38)'
          : $tone === 'cyan'
            ? 'rgba(34, 211, 238, 0.34)'
            : 'rgba(148, 163, 184, 0.24)'};
  background: ${({ $tone = 'slate' }) =>
    $tone === 'emerald'
      ? 'rgba(16, 185, 129, 0.14)'
      : $tone === 'amber'
        ? 'rgba(245, 158, 11, 0.15)'
        : $tone === 'cyan'
          ? 'rgba(34, 211, 238, 0.12)'
          : 'rgba(148, 163, 184, 0.12)'};
  color: ${({ $tone = 'slate' }) =>
    $tone === 'emerald'
      ? '#6ee7b7'
      : $tone === 'amber'
        ? '#fcd34d'
        : $tone === 'cyan'
          ? '#67e8f9'
          : '#cbd5e1'};
  font-size: 11px;
  font-weight: 700;
`;

const HeroTitle = styled.h1`
  margin: 12px 0 8px;
  font-size: clamp(26px, 3vw, 36px);
  line-height: 1.15;
  color: #f8fafc;
  letter-spacing: -0.01em;
`;

const HeroDescription = styled.p`
  max-width: 54ch;
  margin: 0;
  color: #94a3b8;
  font-size: 14px;
  line-height: 1.65;
`;

const TelemetryStrip = styled.div`
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 10px;

  @media (max-width: 600px) {
    grid-template-columns: 1fr;
  }
`;

const TelemetryCell = styled.div`
  padding: 10px 12px;
  border: 1px solid rgba(148, 163, 184, 0.14);
  border-radius: 9px;
  background: rgba(6, 12, 22, 0.65);

  strong {
    display: block;
    color: #e2e8f0;
    font-family: ${({ theme }) => theme.typography.mono};
    font-size: 16px;
    font-variant-numeric: tabular-nums;
  }

  span {
    display: block;
    margin-top: 2px;
    color: #64748b;
    font-size: 11px;
  }
`;

const HeroActions = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
`;

const HeroStage = styled.div`
  position: relative;
  min-height: 290px;
  border-left: 1px solid rgba(56, 189, 248, 0.18);

  @media (max-width: 1020px) {
    border-left: 0;
    border-top: 1px solid rgba(56, 189, 248, 0.18);
    min-height: 250px;
  }
`;

const LabButton = styled.button<{ $variant?: 'primary' | 'secondary' }>`
  min-height: 42px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 0 18px;
  border: 1px solid
    ${({ $variant = 'primary' }) =>
      $variant === 'primary' ? 'rgba(34, 211, 238, 0.55)' : 'rgba(148, 163, 184, 0.24)'};
  border-radius: 9px;
  background: ${({ $variant = 'primary' }) =>
    $variant === 'primary'
      ? 'linear-gradient(135deg, #0891b2 0%, #0284c7 100%)'
      : 'rgba(15, 25, 41, 0.8)'};
  color: #f8fafc;
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  box-shadow: ${({ $variant = 'primary' }) =>
    $variant === 'primary' ? '0 10px 24px rgba(8, 145, 178, 0.32)' : 'none'};
  transition: transform 140ms ease, border-color 140ms ease, background-color 140ms ease, filter 140ms ease;

  &:hover:not(:disabled) {
    transform: translateY(-1px);
    border-color: rgba(34, 211, 238, 0.65);
    filter: ${({ $variant = 'primary' }) => ($variant === 'primary' ? 'brightness(1.08)' : 'none')};
    background: ${({ $variant = 'primary' }) =>
      $variant === 'primary'
        ? 'linear-gradient(135deg, #0891b2 0%, #0284c7 100%)'
        : 'rgba(34, 211, 238, 0.14)'};
  }
`;

const GlassPanel = styled.section`
  position: relative;
  padding: 22px;
  border: 1px solid rgba(56, 189, 248, 0.18);
  border-radius: 16px;
  background: rgba(11, 19, 32, 0.82);
  box-shadow: 0 18px 40px rgba(2, 6, 14, 0.34), inset 0 1px 0 rgba(255, 255, 255, 0.04);
  backdrop-filter: blur(14px);
`;

const PanelHeaderRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
`;

const SectionTitle = styled.h2`
  margin: 0;
  font-size: 18px;
  color: #f8fafc;
`;

const SectionText = styled.p`
  margin: 8px 0 0;
  color: #94a3b8;
  font-size: 13px;
  line-height: 1.65;
`;

const CodeTag = styled.span`
  color: #38bdf8;
  font-family: ${({ theme }) => theme.typography.mono};
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.1em;
`;

const TileClickWrapper = styled.div`
  display: block;
  width: 100%;
  border-radius: 15px;

  &:focus-visible {
    outline: 2px solid #22d3ee;
    outline-offset: 3px;
  }
`;

const PathPanel = styled(GlassPanel)`
  padding: 18px 22px;
`;

const PathTitleGroup = styled.div`
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
`;

const PathSafetyHint = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 3px 9px;
  border-radius: 999px;
  border: 1px solid rgba(245, 158, 11, 0.28);
  background: rgba(245, 158, 11, 0.09);
  color: #fcd34d;
  font-size: 11px;
  font-weight: 600;
`;

const PathList = styled.ol`
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 18px;
  margin: 14px 0 0;
  padding: 0;
  list-style: none;

  @media (max-width: 1020px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px;
  }

  @media (max-width: 560px) {
    grid-template-columns: 1fr;
  }
`;

const PathItem = styled.li`
  position: relative;
  display: flex;
`;

const PathStepButton = styled.button`
  width: 100%;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 8px;
  padding: 12px 14px;
  border: 1px solid rgba(148, 163, 184, 0.14);
  border-radius: 11px;
  background: rgba(6, 12, 22, 0.62);
  color: inherit;
  text-align: left;
  cursor: pointer;
  transition: transform 140ms ease, border-color 140ms ease, background-color 140ms ease;

  &:hover {
    transform: translateY(-1px);
    border-color: rgba(34, 211, 238, 0.48);
    background: rgba(14, 27, 45, 0.86);
  }

  &:focus-visible {
    outline: 2px solid #22d3ee;
    outline-offset: 2px;
  }
`;

const StepTopRow = styled.div`
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
`;

const StepIndex = styled.span`
  padding: 1px 6px;
  border: 1px solid rgba(34, 211, 238, 0.26);
  border-radius: 5px;
  background: rgba(34, 211, 238, 0.12);
  color: #67e8f9;
  font-family: ${({ theme }) => theme.typography.mono};
  font-size: 11px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
`;

const StepName = styled.span`
  color: #f1f5f9;
  font-size: 14px;
  font-weight: 600;
  line-height: 1.3;
`;

const StepDesc = styled.span`
  color: #94a3b8;
  font-size: 12px;
  line-height: 1.45;
`;

const StepConnector = styled.span`
  position: absolute;
  right: -15px;
  top: 50%;
  transform: translateY(-50%);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  color: rgba(56, 189, 248, 0.55);
  pointer-events: none;

  @media (max-width: 1020px) {
    display: none;
  }
`;

const ExamBanner = styled(GlassPanel)`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
  flex-wrap: wrap;
  padding: 20px 24px;
  border-color: rgba(34, 211, 238, 0.28);
  background:
    radial-gradient(circle at 8% 50%, rgba(34, 211, 238, 0.14), transparent 42%),
    linear-gradient(135deg, rgba(10, 20, 35, 0.92) 0%, rgba(8, 15, 27, 0.9) 100%);
`;

const ExamBannerMeta = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
  max-width: 66ch;
`;

const ExamTagRow = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
`;

const moduleZoneMap: Record<string, HangarFocusZone> = {
  structure: 'structure',
  circuit: 'circuit',
  assembly: 'assembly',
  fault: 'fault',
  flight: 'flight',
};

export default function HomePage() {
  const navigate = useNavigate();
  const [focusZone, setFocusZone] = useState<HangarFocusZone>('overview');

  const trainingItems = moduleNavItems.filter((item) => item.group === 'training');

  return (
    <Page>
      <HangarHero>
        <HeroLeft>
          <div>
            <EyebrowRow>
              <LabEyebrow>
                <Cube size={13} weight="bold" aria-hidden="true" />
                DRONELITE · 无人机虚拟仿真实训
              </LabEyebrow>
              <HudPill $tone="emerald">仿真就绪</HudPill>
            </EyebrowRow>

            <HeroTitle id="page-title" tabIndex={-1}>
              无人机全流程仿真实训
            </HeroTitle>
            <HeroDescription>
              覆盖结构拆解、电路接线、装配质检、故障诊断与飞行仿真，并延伸至植保、测绘与无人机足球场景，零风险完成全链路操作演练。
            </HeroDescription>
          </div>

          <TelemetryStrip>
            <TelemetryCell>
              <strong>5 大模块</strong>
              <span>结构到飞行全流程</span>
            </TelemetryCell>
            <TelemetryCell>
              <strong>3 类场景</strong>
              <span>植保 · 测绘 · 足球</span>
            </TelemetryCell>
            <TelemetryCell>
              <strong>3D 实时</strong>
              <span>零风险沉浸式演练</span>
            </TelemetryCell>
          </TelemetryStrip>

          <HeroActions>
            <LabButton onClick={() => navigate('/structure')}>
              开始实训
              <ArrowRight size={16} weight="bold" aria-hidden="true" />
            </LabButton>
            <LabButton $variant="secondary" onClick={() => navigate('/exam')}>
              <GraduationCap size={16} weight="duotone" aria-hidden="true" />
              考证题库
            </LabButton>
            <LabButton $variant="secondary" onClick={() => navigate('/scenarios')}>
              探索应用场景
            </LabButton>
          </HeroActions>
        </HeroLeft>

        <HeroStage>
          <HangarDroneCanvas focusZone={focusZone} />
        </HeroStage>
      </HangarHero>

      <ExamBanner aria-labelledby="exam-banner-title">
        <ExamBannerMeta>
          <ExamTagRow>
            <LabEyebrow>
              <GraduationCap size={13} weight="duotone" aria-hidden="true" />
              CAAC 考证
            </LabEyebrow>
            <HudPill $tone="emerald">2,655 题</HudPill>
          </ExamTagRow>
          <SectionTitle id="exam-banner-title">无人机考证题库</SectionTitle>
          <SectionText style={{ marginTop: 0 }}>
            理论 2,199 · 综合问答 456 · 4 级模考
          </SectionText>
        </ExamBannerMeta>

        <HeroActions>
          <LabButton onClick={() => navigate('/exam?tab=map')}>
            备考地图
            <ArrowRight size={15} weight="bold" aria-hidden="true" />
          </LabButton>
          <LabButton $variant="secondary" onClick={() => navigate('/exam?tab=mock')}>
            全真模考
          </LabButton>
          <LabButton $variant="secondary" onClick={() => navigate('/exam?tab=mock&level=oral')}>
            综合问答
          </LabButton>
        </HeroActions>
      </ExamBanner>

      <GlassPanel>
        <PanelHeaderRow>
          <SectionTitle style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <SquaresFour size={20} color="#22d3ee" weight="duotone" aria-hidden="true" />
            三维实验舱九宫格
          </SectionTitle>
          <CodeTag>3×3 3D LAB MATRIX · CLICK TO ENTER</CodeTag>
        </PanelHeaderRow>
        <SectionText>
          9 大虚拟实验室舱位全屏直达；悬停舱格触发三维透视倾斜并联动上方机库无人机视角。
        </SectionText>

        <div style={{ marginTop: 18 }}>
          <GridStage>
            <NineGridContainer>
              {LOBBY_NINE_GRID_IDS.map((bayId) => {
                const rawBay = LAB_BAY_CATALOG[bayId];
                const bay =
                  bayId === 'scenarios'
                    ? { ...rawBay, label: '综合场景舱' }
                    : rawBay;

                return (
                  <TileClickWrapper
                    key={bay.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`进入${bay.label}`}
                    onClick={() => navigate(bay.path)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault();
                        navigate(bay.path);
                      }
                    }}
                  >
                    <NineGridTileCard
                      bay={bay}
                      onHover={() => setFocusZone(bay.focusZone)}
                      onLeave={() => setFocusZone('overview')}
                    />
                  </TileClickWrapper>
                );
              })}
            </NineGridContainer>
          </GridStage>
        </div>
      </GlassPanel>

      <PathPanel aria-labelledby="learning-path-title">
        <PanelHeaderRow>
          <PathTitleGroup>
            <SectionTitle
              id="learning-path-title"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 16 }}
            >
              <Compass size={18} color="#22d3ee" weight="duotone" aria-hidden="true" />
              推荐实训路径
            </SectionTitle>
            <PathSafetyHint>
              <ShieldWarning size={12} weight="bold" aria-hidden="true" />
              实操前请完成各舱安全检查
            </PathSafetyHint>
          </PathTitleGroup>
          <CodeTag>WORKFLOW · 01 → 05</CodeTag>
        </PanelHeaderRow>

        <PathList>
          {trainingItems.map((item, index) => {
            const StepIcon = item.icon;
            const zone = moduleZoneMap[item.key] ?? 'overview';

            return (
              <PathItem key={item.key}>
                <PathStepButton
                  type="button"
                  onClick={() => navigate(item.path)}
                  onMouseEnter={() => setFocusZone(zone)}
                  onMouseLeave={() => setFocusZone('overview')}
                  onFocus={() => setFocusZone(zone)}
                  onBlur={() => setFocusZone('overview')}
                >
                  <StepTopRow>
                    <StepIndex>{String(index + 1).padStart(2, '0')}</StepIndex>
                    <StepIcon size={15} color="#64748b" weight="duotone" aria-hidden="true" />
                  </StepTopRow>
                  <StepName>{item.label}</StepName>
                  <StepDesc>{item.description.replace(/。$/, '')}</StepDesc>
                </PathStepButton>
                {index < trainingItems.length - 1 ? (
                  <StepConnector aria-hidden="true">
                    <ArrowRight size={12} weight="bold" />
                  </StepConnector>
                ) : null}
              </PathItem>
            );
          })}
        </PathList>
      </PathPanel>
    </Page>
  );
}
