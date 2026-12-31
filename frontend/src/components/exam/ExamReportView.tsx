import { useState } from 'react';
import styled from '@emotion/styled';
import { formatCountdown, formatScore } from './engine';
import {
  ActionButton,
  CardHeaderRow,
  MeterFill,
  MeterTrack,
  PaperSheet,
  SectionTitle,
  SheetHeader,
  StatusTag,
} from './examStyles';
import type {
  ExamBlueprint,
  ExamCategoryId,
  ExamCategoryMeta,
  ExamGradeReport,
  ExamOptionId,
  ExamQuestion,
} from './types';

const ScoreHeader = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  flex-wrap: wrap;
  padding: 22px 24px;
`;

const ScoreLeft = styled.div`
  display: flex;
  align-items: center;
  gap: 18px;
  flex-wrap: wrap;
`;

const VerdictStamp = styled.div<{ $passed: boolean }>`
  padding: 6px 14px;
  border: 2px solid ${({ theme, $passed }) => ($passed ? theme.colors.success : theme.colors.danger)};
  color: ${({ theme, $passed }) => ($passed ? theme.colors.success : theme.colors.danger)};
  font-size: 16px;
  font-weight: 800;
  letter-spacing: 0.14em;
  border-radius: 2px;
`;

const BigScore = styled.div`
  display: flex;
  align-items: baseline;
  gap: 8px;

  strong {
    font-family: ${({ theme }) => theme.typography.mono};
    font-size: 40px;
    line-height: 1;
    color: ${({ theme }) => theme.colors.surfaceInverse};
    font-variant-numeric: tabular-nums;
  }

  span {
    font-size: 13px;
    color: ${({ theme }) => theme.colors.textMuted};
  }
`;

const StatGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  border-top: 1px solid ${({ theme }) => theme.colors.border};
  background: ${({ theme }) => theme.colors.surfaceRaised};

  @media (max-width: 720px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
`;

const StatCell = styled.div`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  padding: 11px 18px;
  border-right: 1px solid ${({ theme }) => theme.colors.border};

  &:last-of-type {
    border-right: 0;
  }

  span {
    font-size: 12px;
    color: ${({ theme }) => theme.colors.textMuted};
  }

  strong {
    font-family: ${({ theme }) => theme.typography.mono};
    font-size: 16px;
    color: ${({ theme }) => theme.colors.surfaceInverse};
  }
`;

const DataTable = styled.table`
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;

  th,
  td {
    padding: 10px 18px;
    border-bottom: 1px solid ${({ theme }) => theme.colors.border};
    text-align: left;
  }

  th {
    background: ${({ theme }) => theme.colors.surfaceRaised};
    color: ${({ theme }) => theme.colors.textMuted};
    font-size: 12px;
    font-weight: 600;
  }

  tbody tr:last-child td {
    border-bottom: 0;
  }
`;

const FilterBar = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
`;

const ReviewRow = styled.article`
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 16px 18px;
  border-top: 1px solid ${({ theme }) => theme.colors.border};
`;

const OptLine = styled.div<{ $kind: 'normal' | 'correct' | 'wrong' }>`
  padding: 5px 9px;
  font-size: 13px;
  border-radius: 2px;
  color: ${({ theme, $kind }) =>
    $kind === 'correct'
      ? theme.colors.success
      : $kind === 'wrong'
        ? theme.colors.danger
        : theme.colors.textMuted};
  background: ${({ theme, $kind }) =>
    $kind === 'correct'
      ? theme.colors.successSubtle
      : $kind === 'wrong'
        ? theme.colors.dangerSubtle
        : 'transparent'};
`;

type ReviewFilter = 'all' | 'wrong' | 'unanswered' | 'flagged';

interface ExamReportViewProps {
  blueprint: ExamBlueprint;
  paper: ExamQuestion[];
  answers: Record<string, ExamOptionId | undefined>;
  flaggedIds: string[];
  favoriteIds: string[];
  report: ExamGradeReport;
  categories: ExamCategoryMeta[];
  onToggleFavorite: (questionId: string) => void;
  onPracticeWeakest: (categoryId: ExamCategoryId) => void;
  onOpenWrongBook: () => void;
  onRetake: () => void;
  onBackToOverview: () => void;
}

export function ExamReportView({
  blueprint,
  paper,
  answers,
  flaggedIds,
  favoriteIds,
  report,
  categories,
  onToggleFavorite,
  onPracticeWeakest,
  onOpenWrongBook,
  onRetake,
  onBackToOverview,
}: ExamReportViewProps) {
  const [filter, setFilter] = useState<ReviewFilter>(report.wrongCount > 0 ? 'wrong' : 'all');

  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const flaggedSet = new Set(flaggedIds);
  const favoriteSet = new Set(favoriteIds);

  const accuracy =
    paper.length > 0 ? Math.round((report.correctCount / paper.length) * 100) : 0;
  const weakestMeta = report.weakestCategory ? categoryMap.get(report.weakestCategory) : null;

  const filteredQuestions = paper
    .map((q, idx) => ({ q, idx }))
    .filter(({ q }) => {
      const chosen = answers[q.id];
      if (filter === 'wrong') return Boolean(chosen) && chosen !== q.correctOptionId;
      if (filter === 'unanswered') return !chosen;
      if (filter === 'flagged') return flaggedSet.has(q.id);
      return true;
    });

  return (
    <>
      <PaperSheet>
        <SheetHeader>
          <SectionTitle>考试成绩单 · {blueprint.title}</SectionTitle>
          <FilterBar>
            {weakestMeta ? (
              <ActionButton
                $variant="primary"
                $size="sm"
                onClick={() => onPracticeWeakest(weakestMeta.id)}
              >
                练薄弱项：{weakestMeta.shortLabel}
              </ActionButton>
            ) : null}
            <ActionButton $size="sm" onClick={onRetake}>
              再考一套
            </ActionButton>
            <ActionButton $size="sm" onClick={onOpenWrongBook}>
              错题本
            </ActionButton>
            <ActionButton $size="sm" onClick={onBackToOverview}>
              返回题库
            </ActionButton>
          </FilterBar>
        </SheetHeader>

        <ScoreHeader>
          <ScoreLeft>
            <VerdictStamp $passed={report.passed}>
              {report.passed ? '通过' : '未通过'}
            </VerdictStamp>
            <BigScore>
              <strong>{formatScore(report.score)}</strong>
              <span>
                / {report.totalScore} 分（及格线 {report.passScore} 分）
              </span>
            </BigScore>
          </ScoreLeft>
        </ScoreHeader>

        <StatGrid>
          <StatCell>
            <span>答对</span>
            <strong style={{ color: '#197553' }}>{report.correctCount}</strong>
          </StatCell>
          <StatCell>
            <span>答错</span>
            <strong style={{ color: '#a33f44' }}>{report.wrongCount}</strong>
          </StatCell>
          <StatCell>
            <span>未答</span>
            <strong style={{ color: '#946315' }}>{report.unansweredCount}</strong>
          </StatCell>
          <StatCell>
            <span>正确率</span>
            <strong>{accuracy}%</strong>
          </StatCell>
          <StatCell>
            <span>用时</span>
            <strong>{formatCountdown(report.elapsedSeconds)}</strong>
          </StatCell>
        </StatGrid>
      </PaperSheet>

      <PaperSheet>
        <SheetHeader>
          <SectionTitle>分科目正确率</SectionTitle>
        </SheetHeader>

        <DataTable>
          <thead>
            <tr>
              <th>科目</th>
              <th>正确 / 题数</th>
              <th style={{ width: '40%' }}>掌握进度</th>
              <th style={{ textAlign: 'right' }}>正确率</th>
            </tr>
          </thead>
          <tbody>
            {report.categoryBreakdown.map((item) => {
              const meta = categoryMap.get(item.categoryId);
              const passPct =
                blueprint.totalScore > 0 ? (blueprint.passScore / blueprint.totalScore) * 100 : 80;
              return (
                <tr key={item.categoryId}>
                  <td style={{ fontWeight: 600 }}>{meta?.label ?? item.categoryId}</td>
                  <td style={{ fontFamily: 'monospace' }}>
                    {item.correct} / {item.total}
                  </td>
                  <td>
                    <MeterTrack>
                      <MeterFill
                        $percent={item.accuracy}
                        $color={item.accuracy >= passPct ? '#197553' : '#946315'}
                      />
                    </MeterTrack>
                  </td>
                  <td style={{ textAlign: 'right', fontFamily: 'monospace' }}>{item.accuracy}%</td>
                </tr>
              );
            })}
          </tbody>
        </DataTable>
      </PaperSheet>

      <PaperSheet>
        <SheetHeader>
          <SectionTitle>答题解析</SectionTitle>
          <FilterBar>
            <ActionButton
              $variant={filter === 'all' ? 'primary' : 'secondary'}
              $size="sm"
              onClick={() => setFilter('all')}
            >
              全部 ({paper.length})
            </ActionButton>
            <ActionButton
              $variant={filter === 'wrong' ? 'primary' : 'secondary'}
              $size="sm"
              onClick={() => setFilter('wrong')}
            >
              仅错题 ({report.wrongCount})
            </ActionButton>
            <ActionButton
              $variant={filter === 'unanswered' ? 'primary' : 'secondary'}
              $size="sm"
              onClick={() => setFilter('unanswered')}
            >
              未作答 ({report.unansweredCount})
            </ActionButton>
            <ActionButton
              $variant={filter === 'flagged' ? 'primary' : 'secondary'}
              $size="sm"
              onClick={() => setFilter('flagged')}
            >
              已标记 ({flaggedIds.length})
            </ActionButton>
          </FilterBar>
        </SheetHeader>

        {filteredQuestions.length === 0 ? (
          <p style={{ margin: 0, padding: 24, textAlign: 'center', color: '#7d8d99', fontSize: 13 }}>
            暂无题目
          </p>
        ) : (
          filteredQuestions.map(({ q, idx }) => {
            const chosen = answers[q.id];
            const status: 'correct' | 'wrong' | 'unanswered' = !chosen
              ? 'unanswered'
              : chosen === q.correctOptionId
                ? 'correct'
                : 'wrong';
            const isFav = favoriteSet.has(q.id);
            const meta = categoryMap.get(q.category);

            return (
              <ReviewRow key={q.id}>
                <CardHeaderRow>
                  <FilterBar>
                    <StatusTag
                      $tone={status === 'correct' ? 'pass' : status === 'wrong' ? 'fail' : 'warn'}
                    >
                      第 {idx + 1} 题 ·{' '}
                      {status === 'correct'
                        ? '答对'
                        : status === 'wrong'
                          ? `答错（选 ${chosen}）`
                          : '未作答'}
                    </StatusTag>
                    <StatusTag>{q.chapterLabel || meta?.shortLabel || q.category}</StatusTag>
                    {q.isLegacyRegulation ? <StatusTag $tone="warn">旧规</StatusTag> : null}
                  </FilterBar>

                  <ActionButton $variant="ghost" $size="sm" onClick={() => onToggleFavorite(q.id)}>
                    {isFav ? '已收藏' : '收藏'}
                  </ActionButton>
                </CardHeaderRow>

                <strong style={{ fontSize: 14, color: '#102333', lineHeight: 1.6 }}>
                  {q.stem}
                </strong>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                  {q.options.map((opt) => {
                    const kind =
                      opt.id === q.correctOptionId
                        ? 'correct'
                        : opt.id === chosen
                          ? 'wrong'
                          : 'normal';
                    return (
                      <OptLine key={opt.id} $kind={kind}>
                        {opt.id}. {opt.text}
                        {opt.id === q.correctOptionId ? '（正确答案）' : ''}
                        {opt.id === chosen && opt.id !== q.correctOptionId ? '（你的作答）' : ''}
                      </OptLine>
                    );
                  })}
                </div>

                <p style={{ margin: 0, fontSize: 13, color: '#5e7180', lineHeight: 1.65 }}>
                  {q.explanation}
                </p>
                <div style={{ fontSize: 12, color: '#7d8d99' }}>依据：{q.reference}</div>
              </ReviewRow>
            );
          })
        )}
      </PaperSheet>
    </>
  );
}
