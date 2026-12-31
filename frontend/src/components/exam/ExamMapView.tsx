import styled from '@emotion/styled';
import {
  ActionButton,
  MeterFill,
  MeterTrack,
  PaperSheet,
  SectionTitle,
  SheetHeader,
  StatusTag,
} from './examStyles';
import type {
  MasteryStatus,
  RecommendedAction,
  StageProgressNode,
} from './studyMap';
import type { ExamBlueprint, ExamChapterId } from './types';

const NextRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
  padding: 12px 18px;
  background: ${({ theme }) => theme.colors.surface};
  border: 1px solid ${({ theme }) => theme.colors.borderStrong};
  border-radius: 4px;
`;

const NextText = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  font-size: 13px;

  strong {
    color: ${({ theme }) => theme.colors.surfaceInverse};
    font-weight: 700;
  }

  span {
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: 12px;
  }
`;

const StageBlock = styled.div`
  display: grid;
  grid-template-columns: 180px minmax(0, 1fr);
  border-top: 1px solid ${({ theme }) => theme.colors.border};

  &:first-of-type {
    border-top: 0;
  }

  @media (max-width: 780px) {
    grid-template-columns: 1fr;
  }
`;

const StageLabelCol = styled.div`
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 16px 18px;
  background: ${({ theme }) => theme.colors.surfaceRaised};
  border-right: 1px solid ${({ theme }) => theme.colors.border};

  @media (max-width: 780px) {
    border-right: 0;
    border-bottom: 1px solid ${({ theme }) => theme.colors.border};
    padding: 12px 16px;
  }
`;

const StageCode = styled.span`
  font-family: ${({ theme }) => theme.typography.mono};
  font-size: 11px;
  font-weight: 700;
  color: ${({ theme }) => theme.colors.textSubtle};
  letter-spacing: 0.04em;
`;

const StageName = styled.h3`
  margin: 0;
  font-size: 14px;
  font-weight: 700;
  color: ${({ theme }) => theme.colors.surfaceInverse};
`;

const StageStat = styled.div`
  font-family: ${({ theme }) => theme.typography.mono};
  font-size: 12px;
  color: ${({ theme }) => theme.colors.textMuted};
  font-variant-numeric: tabular-nums;
`;

const LabTextRow = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin-top: 4px;
`;

const LabTextLink = styled.button`
  padding: 0;
  border: 0;
  background: transparent;
  color: ${({ theme }) => theme.colors.accent};
  font-size: 12px;
  text-decoration: underline;
  text-underline-offset: 2px;
  cursor: pointer;

  &:hover {
    color: ${({ theme }) => theme.colors.accentHover};
  }
`;

const ChapterRows = styled.div`
  display: flex;
  flex-direction: column;
`;

const ChapterRow = styled.div`
  display: grid;
  grid-template-columns: minmax(180px, 1.5fr) 120px 80px 80px 72px;
  align-items: center;
  gap: 12px;
  padding: 11px 18px;
  border-top: 1px solid ${({ theme }) => theme.colors.border};
  font-size: 13px;

  &:first-of-type {
    border-top: 0;
  }

  &:hover {
    background: #f6f9fb;
  }

  @media (max-width: 720px) {
    grid-template-columns: minmax(0, 1fr) auto auto;
    row-gap: 6px;

    .hide-sm {
      display: none;
    }
  }
`;

const ChapterTitle = styled.button`
  padding: 0;
  border: 0;
  background: transparent;
  text-align: left;
  color: ${({ theme }) => theme.colors.surfaceInverse};
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;

  &:hover {
    color: ${({ theme }) => theme.colors.accent};
    text-decoration: underline;
    text-underline-offset: 2px;
  }
`;

const MonoCell = styled.span`
  font-family: ${({ theme }) => theme.typography.mono};
  font-size: 12px;
  color: ${({ theme }) => theme.colors.textMuted};
  font-variant-numeric: tabular-nums;
`;

const MockRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 14px 18px;
  border-top: 1px solid ${({ theme }) => theme.colors.border};
  font-size: 13px;
  color: ${({ theme }) => theme.colors.text};

  &:first-of-type {
    border-top: 0;
  }
`;

const LegendInline = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 11px;
  color: ${({ theme }) => theme.colors.textMuted};
`;

const STATUS_LABEL: Record<MasteryStatus, string> = {
  idle: '未开始',
  learning: '练习中',
  weak: '待加强',
  mastered: '已达标',
};

const STATUS_TONE: Record<MasteryStatus, 'muted' | 'navy' | 'fail' | 'pass'> = {
  idle: 'muted',
  learning: 'navy',
  weak: 'fail',
  mastered: 'pass',
};

const STATUS_COLOR: Record<MasteryStatus, string> = {
  idle: '#b9c6cf',
  learning: '#1769aa',
  weak: '#a33f44',
  mastered: '#197553',
};

interface ExamMapViewProps {
  stages: StageProgressNode[];
  recommendation: RecommendedAction;
  selectedBlueprint: ExamBlueprint;
  onStartChapter: (chapterId: ExamChapterId) => void;
  onStartWrongBook: () => void;
  onStartMock: (blueprint: ExamBlueprint) => void;
  onNavigateLab: (path: string) => void;
}

export function ExamMapView({
  stages,
  recommendation,
  selectedBlueprint,
  onStartChapter,
  onStartWrongBook,
  onStartMock,
  onNavigateLab,
}: ExamMapViewProps) {
  const handleRunRecommendation = () => {
    if (recommendation.kind === 'wrong') {
      onStartWrongBook();
    } else if (recommendation.kind === 'chapter' && recommendation.chapterId) {
      onStartChapter(recommendation.chapterId);
    } else {
      onStartMock(selectedBlueprint);
    }
  };

  return (
    <>
      <NextRow aria-label="下一步学习建议">
        <NextText>
          <StatusTag $tone="navy">下一步</StatusTag>
          <strong>{recommendation.label}</strong>
          <span>{recommendation.detail}</span>
        </NextText>

        <ActionButton $variant="primary" $size="sm" onClick={handleRunRecommendation}>
          立即开始
        </ActionButton>
      </NextRow>

      <PaperSheet aria-labelledby="study-roadmap-heading">
        <SheetHeader>
          <SectionTitle id="study-roadmap-heading">备考路径与知识掌握地图</SectionTitle>
          <LegendInline>
            <span>达标线：各阶段 75%–80%</span>
          </LegendInline>
        </SheetHeader>

        {stages.map((node) => (
          <StageBlock key={node.stage.id}>
            <StageLabelCol>
              <StageCode>阶段 {node.stage.step}</StageCode>
              <StageName>{node.stage.title}</StageName>
              <StageStat>
                {node.stage.kind === 'chapters'
                  ? `${node.attemptedCount}/${node.totalQuestions} 题${node.accuracy !== null ? ` · ${node.accuracy}%` : ''}`
                  : `${selectedBlueprint.shortTitle} ${selectedBlueprint.passScore}/${selectedBlueprint.totalScore} 分`}
              </StageStat>
              {node.stage.labLinks.length > 0 ? (
                <LabTextRow>
                  {node.stage.labLinks.map((lab) => (
                    <LabTextLink
                      key={lab.path}
                      type="button"
                      onClick={() => onNavigateLab(lab.path)}
                    >
                      3D {lab.label}
                    </LabTextLink>
                  ))}
                </LabTextRow>
              ) : null}
            </StageLabelCol>

            <ChapterRows>
              {node.chapters.map((ch) => (
                <ChapterRow key={ch.chapterId}>
                  <ChapterTitle type="button" onClick={() => onStartChapter(ch.chapterId)}>
                    {ch.label}
                  </ChapterTitle>
                  <div className="hide-sm">
                    <MeterTrack>
                      <MeterFill $percent={ch.coverage} $color={STATUS_COLOR[ch.status]} />
                    </MeterTrack>
                  </div>
                  <MonoCell>
                    {ch.attemptedCount}/{ch.totalQuestions}
                  </MonoCell>
                  <MonoCell className="hide-sm">
                    {ch.accuracy === null ? '--' : `${ch.accuracy}%`}
                  </MonoCell>
                  <div style={{ textAlign: 'right' }}>
                    <StatusTag $tone={STATUS_TONE[ch.status]}>{STATUS_LABEL[ch.status]}</StatusTag>
                  </div>
                </ChapterRow>
              ))}

              {node.stage.kind === 'mock' ? (
                <MockRow>
                  <span>
                    {selectedBlueprint.title}：{selectedBlueprint.questionCount} 题 ·{' '}
                    {selectedBlueprint.durationMinutes} 分钟 · {selectedBlueprint.passScore} 分及格
                  </span>
                  <ActionButton
                    $variant="primary"
                    $size="sm"
                    onClick={() => onStartMock(selectedBlueprint)}
                  >
                    进入模考
                  </ActionButton>
                </MockRow>
              ) : null}
            </ChapterRows>
          </StageBlock>
        ))}
      </PaperSheet>
    </>
  );
}
