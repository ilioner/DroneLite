import { useMemo, useState } from 'react';
import styled from '@emotion/styled';
import { formatCountdown, formatScore, searchExamQuestions } from './engine';
import { ExamMapView } from './ExamMapView';
import {
  ActionButton,
  CardHeaderRow,
  MeterFill,
  MeterTrack,
  PaperSheet,
  SectionTitle,
  SheetBody,
  SheetHeader,
  StatusTag,
} from './examStyles';
import { computeStudyRoadmap } from './studyMap';
import type {
  ExamBankPayload,
  ExamBlueprint,
  ExamCategoryId,
  ExamChapterId,
  ExamLevelId,
  ExamProgressState,
  ExamTabId,
} from './types';

const HeaderBar = styled.header`
  display: flex;
  flex-direction: column;
  background: ${({ theme }) => theme.colors.surface};
  border: 1px solid ${({ theme }) => theme.colors.borderStrong};
  border-radius: 4px;
  overflow: hidden;
`;

const HeaderTop = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-wrap: wrap;
  padding: 18px 20px;
`;

const Breadcrumb = styled.nav`
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 12px;
  color: ${({ theme }) => theme.colors.textMuted};
  margin-bottom: 2px;

  button {
    padding: 0;
    border: 0;
    background: transparent;
    color: ${({ theme }) => theme.colors.accent};
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;

    &:hover {
      text-decoration: underline;
      text-underline-offset: 2px;
    }
  }
`;

const TitleBlock = styled.div`
  display: flex;
  flex-direction: column;
  gap: 4px;

  h1 {
    margin: 0;
    font-size: 20px;
    font-weight: 700;
    color: ${({ theme }) => theme.colors.surfaceInverse};
    letter-spacing: -0.01em;
  }

  span {
    font-size: 12px;
    color: ${({ theme }) => theme.colors.textMuted};
    font-family: ${({ theme }) => theme.typography.mono};
    font-variant-numeric: tabular-nums;
  }
`;

const ControlsRow = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
`;

const LevelGroup = styled.div`
  display: inline-flex;
  border: 1px solid ${({ theme }) => theme.colors.borderStrong};
  border-radius: 3px;
  overflow: hidden;
`;

const LevelBtn = styled.button<{ $active: boolean }>`
  height: 34px;
  padding: 0 12px;
  border: 0;
  border-right: 1px solid ${({ theme }) => theme.colors.border};
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  background: ${({ theme, $active }) =>
    $active ? theme.colors.surfaceInverse : theme.colors.surface};
  color: ${({ theme, $active }) => ($active ? '#ffffff' : theme.colors.text)};

  &:last-of-type {
    border-right: 0;
  }

  &:hover {
    background: ${({ theme, $active }) =>
      $active ? theme.colors.surfaceInverse : theme.colors.surfaceRaised};
  }
`;

const NavRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 0 20px;
  background: ${({ theme }) => theme.colors.surfaceRaised};
  border-top: 1px solid ${({ theme }) => theme.colors.border};
`;

const TabList = styled.div`
  display: flex;
  align-items: center;
  gap: 4px;
  overflow-x: auto;
`;

const TabButton = styled.button<{ $active: boolean }>`
  position: relative;
  height: 40px;
  padding: 0 14px;
  border: 0;
  background: transparent;
  font-size: 13px;
  font-weight: ${({ $active }) => ($active ? 700 : 500)};
  color: ${({ theme, $active }) =>
    $active ? theme.colors.accent : theme.colors.textMuted};
  white-space: nowrap;
  cursor: pointer;

  &:hover {
    color: ${({ theme }) => theme.colors.surfaceInverse};
  }

  &::after {
    content: '';
    position: absolute;
    left: 0;
    right: 0;
    bottom: 0;
    height: 2px;
    background: ${({ theme }) => theme.colors.accent};
    opacity: ${({ $active }) => ($active ? 1 : 0)};
  }
`;

const ToolRow = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 6px 0;
  flex-wrap: wrap;
`;

const CheckLabel = styled.label`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-size: 12px;
  color: ${({ theme }) => theme.colors.textMuted};
  cursor: pointer;
  user-select: none;

  input {
    accent-color: ${({ theme }) => theme.colors.accent};
  }
`;

const TextToolBtn = styled.button`
  padding: 2px 6px;
  border: 0;
  background: transparent;
  color: ${({ theme }) => theme.colors.text};
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;

  &:hover:not(:disabled) {
    color: ${({ theme }) => theme.colors.accent};
    text-decoration: underline;
    text-underline-offset: 2px;
  }

  &:disabled {
    color: ${({ theme }) => theme.colors.textSubtle};
    cursor: not-allowed;
  }
`;

const SummaryStrip = styled.div`
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  border-top: 1px solid ${({ theme }) => theme.colors.border};
  background: ${({ theme }) => theme.colors.surface};

  @media (max-width: 720px) {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
`;

const SummaryCell = styled.div`
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
  padding: 11px 20px;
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
    font-size: 15px;
    font-weight: 700;
    color: ${({ theme }) => theme.colors.surfaceInverse};
    font-variant-numeric: tabular-nums;
  }
`;

const DataTable = styled.table`
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;

  th,
  td {
    padding: 11px 16px;
    border-bottom: 1px solid ${({ theme }) => theme.colors.border};
    text-align: left;
    vertical-align: middle;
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

  tbody tr:hover {
    background: #f6f9fb;
  }
`;

const SelectedRow = styled.tr<{ $active: boolean }>`
  background: ${({ theme, $active }) => ($active ? theme.colors.accentSubtle : 'transparent')};
  cursor: pointer;

  &:hover {
    background: ${({ theme, $active }) => ($active ? theme.colors.accentSubtle : '#f6f9fb')} !important;
  }
`;

const TableScroll = styled.div`
  width: 100%;
  overflow-x: auto;
`;

const ConfirmBar = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
  padding: 14px 18px;
  background: ${({ theme }) => theme.colors.surfaceRaised};
  border-top: 1px solid ${({ theme }) => theme.colors.border};
`;

const SearchBox = styled.div`
  display: flex;
  align-items: center;
  gap: 8px;
`;

const SearchInput = styled.input`
  flex: 1;
  height: 36px;
  padding: 0 12px;
  border: 1px solid ${({ theme }) => theme.colors.borderStrong};
  border-radius: 3px;
  background: ${({ theme }) => theme.colors.surface};
  color: ${({ theme }) => theme.colors.text};
  font-size: 13px;

  &:focus {
    outline: none;
    border-color: ${({ theme }) => theme.colors.accent};
  }
`;

const SearchRow = styled.article`
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 14px 18px;
  border-top: 1px solid ${({ theme }) => theme.colors.border};
`;

const Footnote = styled.footer`
  padding: 4px 2px;
  font-size: 12px;
  color: ${({ theme }) => theme.colors.textMuted};
`;

const EmptyLine = styled.p`
  margin: 0;
  padding: 24px 18px;
  color: ${({ theme }) => theme.colors.textSubtle};
  font-size: 13px;
  text-align: center;
`;

const DetailsRow = styled.details`
  padding: 12px 18px;
  border-top: 1px solid ${({ theme }) => theme.colors.border};
  background: ${({ theme }) => theme.colors.surfaceRaised};
  font-size: 12px;
  color: ${({ theme }) => theme.colors.textMuted};

  summary {
    cursor: pointer;
    font-weight: 600;
    color: ${({ theme }) => theme.colors.text};
  }
`;

interface ExamOverviewViewProps {
  bank: ExamBankPayload;
  activeTab: ExamTabId;
  selectedLevelId: ExamLevelId;
  excludeLegacy: boolean;
  shufflePractice: boolean;
  progress: ExamProgressState;
  onChangeTab: (tab: ExamTabId) => void;
  onSelectLevel: (levelId: ExamLevelId) => void;
  onToggleExcludeLegacy: (next: boolean) => void;
  onToggleShufflePractice: (next: boolean) => void;
  onToggleFavorite: (questionId: string) => void;
  onStartMock: (blueprint: ExamBlueprint) => void;
  onStartCategoryPractice: (categoryId: ExamCategoryId | 'all') => void;
  onStartChapterPractice: (chapterId: ExamChapterId) => void;
  onStartWrongBook: () => void;
  onStartFavorites: () => void;
  onClearWrongBook: () => void;
  onNavigateLab: (path: string) => void;
  onBackHome: () => void;
}

export function ExamOverviewView({
  bank,
  activeTab,
  selectedLevelId,
  excludeLegacy,
  shufflePractice,
  progress,
  onChangeTab,
  onSelectLevel,
  onToggleExcludeLegacy,
  onToggleShufflePractice,
  onToggleFavorite,
  onStartMock,
  onStartCategoryPractice,
  onStartChapterPractice,
  onStartWrongBook,
  onStartFavorites,
  onClearWrongBook,
  onNavigateLab,
  onBackHome,
}: ExamOverviewViewProps) {
  const [practiceDimension, setPracticeDimension] = useState<'chapter' | 'category'>('chapter');
  const [searchQuery, setSearchQuery] = useState('');

  const safeTab: ExamTabId =
    activeTab === 'map' ||
    activeTab === 'mock' ||
    activeTab === 'practice' ||
    activeTab === 'lookup'
      ? activeTab
      : 'map';

  const selectedBlueprint =
    bank.blueprints.find((bp) => bp.id === selectedLevelId) ?? bank.blueprints[0];

  const categoryMap = useMemo(
    () => new Map(bank.categories.map((cat) => [cat.id, cat])),
    [bank.categories]
  );
  const favoriteSet = useMemo(() => new Set(progress.favoriteIds), [progress.favoriteIds]);

  const roadmap = useMemo(
    () => computeStudyRoadmap(bank, progress, selectedLevelId),
    [bank, progress, selectedLevelId]
  );

  const chapterMasteryMap = useMemo(() => {
    const map = new Map<ExamChapterId, { attempted: number; accuracy: number | null; coverage: number }>();
    for (const stage of roadmap.stages) {
      for (const ch of stage.chapters) {
        map.set(ch.chapterId, {
          attempted: ch.attemptedCount,
          accuracy: ch.accuracy,
          coverage: ch.coverage,
        });
      }
    }
    return map;
  }, [roadmap]);

  const searchResults = useMemo(
    () =>
      searchExamQuestions(bank.questions, searchQuery, {
        excludeLegacy,
        limit: 30,
      }),
    [bank.questions, searchQuery, excludeLegacy]
  );

  const bestForSelected = progress.bestScoreByLevel[selectedBlueprint.id];

  return (
    <>
      <HeaderBar>
        <HeaderTop>
          <TitleBlock>
            <Breadcrumb aria-label="面包屑导航">
              <button type="button" onClick={onBackHome}>
                首页
              </button>
              <span aria-hidden="true">/</span>
              <span>考证题库</span>
            </Breadcrumb>
            <h1 id="page-title" tabIndex={-1}>
              无人机考证题库
            </h1>
            <span>
              v{bank.version} · 共 {bank.totalQuestions} 题（理论 {bank.theoryCount} / 综合问答{' '}
              {bank.oralCount}）
            </span>
          </TitleBlock>

          <ControlsRow>
            <LevelGroup role="group" aria-label="切换备考等级">
              {bank.blueprints.map((bp) => (
                <LevelBtn
                  key={bp.id}
                  type="button"
                  $active={bp.id === selectedBlueprint.id}
                  aria-pressed={bp.id === selectedBlueprint.id}
                  onClick={() => onSelectLevel(bp.id)}
                >
                  {bp.shortTitle}
                </LevelBtn>
              ))}
            </LevelGroup>

            <ActionButton $variant="primary" onClick={() => onStartMock(selectedBlueprint)}>
              开始{selectedBlueprint.shortTitle}模考
            </ActionButton>
          </ControlsRow>
        </HeaderTop>

        <SummaryStrip>
          <SummaryCell>
            <span>总进度</span>
            <strong>
              {roadmap.totalCoverage}% ({roadmap.totalAttempted}/{bank.totalQuestions})
            </strong>
          </SummaryCell>
          <SummaryCell>
            <span>正确率</span>
            <strong>{roadmap.overallAccuracy === null ? '--' : `${roadmap.overallAccuracy}%`}</strong>
          </SummaryCell>
          <SummaryCell>
            <span>{selectedBlueprint.shortTitle}最高分</span>
            <strong>
              {bestForSelected === undefined
                ? '--'
                : `${formatScore(bestForSelected)}/${selectedBlueprint.totalScore}`}
            </strong>
          </SummaryCell>
          <SummaryCell>
            <span>错题 / 收藏</span>
            <strong>
              {progress.wrongIds.length} / {progress.favoriteIds.length}
            </strong>
          </SummaryCell>
        </SummaryStrip>

        <NavRow>
          <TabList role="tablist" aria-label="考证模块导航">
            <TabButton
              type="button"
              role="tab"
              aria-selected={safeTab === 'map'}
              $active={safeTab === 'map'}
              onClick={() => onChangeTab('map')}
            >
              备考地图
            </TabButton>
            <TabButton
              type="button"
              role="tab"
              aria-selected={safeTab === 'mock'}
              $active={safeTab === 'mock'}
              onClick={() => onChangeTab('mock')}
            >
              全真模考
            </TabButton>
            <TabButton
              type="button"
              role="tab"
              aria-selected={safeTab === 'practice'}
              $active={safeTab === 'practice'}
              onClick={() => onChangeTab('practice')}
            >
              分类刷题
            </TabButton>
            <TabButton
              type="button"
              role="tab"
              aria-selected={safeTab === 'lookup'}
              $active={safeTab === 'lookup'}
              onClick={() => onChangeTab('lookup')}
            >
              查题与考纲
            </TabButton>
          </TabList>

          <ToolRow>
            <CheckLabel>
              <input
                type="checkbox"
                checked={excludeLegacy}
                onChange={(e) => onToggleExcludeLegacy(e.target.checked)}
              />
              排除旧规（{bank.legacyCount}）
            </CheckLabel>
            <TextToolBtn
              type="button"
              disabled={progress.wrongIds.length === 0}
              onClick={onStartWrongBook}
            >
              错题本 ({progress.wrongIds.length})
            </TextToolBtn>
            <TextToolBtn
              type="button"
              disabled={progress.favoriteIds.length === 0}
              onClick={onStartFavorites}
            >
              收藏 ({progress.favoriteIds.length})
            </TextToolBtn>
          </ToolRow>
        </NavRow>
      </HeaderBar>

      {safeTab === 'map' ? (
        <ExamMapView
          stages={roadmap.stages}
          recommendation={roadmap.recommendation}
          selectedBlueprint={selectedBlueprint}
          onStartChapter={onStartChapterPractice}
          onStartWrongBook={onStartWrongBook}
          onStartMock={onStartMock}
          onNavigateLab={onNavigateLab}
        />
      ) : null}

      {safeTab === 'mock' ? (
        <>
          <PaperSheet aria-labelledby="exam-level-heading">
            <SheetHeader>
              <SectionTitle id="exam-level-heading">选择模拟考试等级</SectionTitle>
            </SheetHeader>

            <TableScroll>
              <DataTable>
                <thead>
                  <tr>
                    <th>等级</th>
                    <th>题池</th>
                    <th>题量</th>
                    <th>分值</th>
                    <th>时长</th>
                    <th>及格 / 满分</th>
                    <th>最高分</th>
                  </tr>
                </thead>
                <tbody>
                  {bank.blueprints.map((bp) => {
                    const active = bp.id === selectedBlueprint.id;
                    const best = progress.bestScoreByLevel[bp.id];
                    return (
                      <SelectedRow
                        key={bp.id}
                        $active={active}
                        onClick={() => onSelectLevel(bp.id)}
                      >
                        <td style={{ fontWeight: active ? 700 : 500 }}>{bp.title}</td>
                        <td>{bp.bankType === 'oral' ? '综合问答' : '理论'}</td>
                        <td style={{ fontFamily: 'monospace' }}>{bp.questionCount} 题</td>
                        <td style={{ fontFamily: 'monospace' }}>
                          {formatScore(bp.pointsPerQuestion)} 分/题
                        </td>
                        <td style={{ fontFamily: 'monospace' }}>{bp.durationMinutes} min</td>
                        <td style={{ fontFamily: 'monospace' }}>
                          {bp.passScore} / {bp.totalScore}
                        </td>
                        <td>
                          {best !== undefined ? (
                            <StatusTag $tone={best >= bp.passScore ? 'pass' : 'fail'}>
                              {formatScore(best)} 分
                            </StatusTag>
                          ) : (
                            <span style={{ color: '#7d8d99' }}>--</span>
                          )}
                        </td>
                      </SelectedRow>
                    );
                  })}
                </tbody>
              </DataTable>
            </TableScroll>

            <ConfirmBar>
              <div style={{ fontSize: 13 }}>
                <strong>已选：{selectedBlueprint.title}</strong>
                <span style={{ marginLeft: 12, color: '#5e7180', fontSize: 12 }}>
                  配额：
                  {Object.entries(selectedBlueprint.categoryQuotas)
                    .map(([id, n]) => `${categoryMap.get(id as ExamCategoryId)?.shortLabel ?? id} ${n}`)
                    .join(' · ')}
                </span>
              </div>
              <ActionButton $variant="primary" onClick={() => onStartMock(selectedBlueprint)}>
                开始模考
              </ActionButton>
            </ConfirmBar>
          </PaperSheet>

          <PaperSheet aria-labelledby="exam-history-heading">
            <SheetHeader>
              <SectionTitle id="exam-history-heading">模考成绩记录</SectionTitle>
              {progress.wrongIds.length > 0 ? (
                <ActionButton $variant="ghost" $size="sm" onClick={onClearWrongBook}>
                  清空错题
                </ActionButton>
              ) : null}
            </SheetHeader>

            {progress.history.length === 0 ? (
              <EmptyLine>暂无记录</EmptyLine>
            ) : (
              <TableScroll>
                <DataTable>
                  <thead>
                    <tr>
                      <th>等级</th>
                      <th>成绩</th>
                      <th>结论</th>
                      <th>用时</th>
                      <th>薄弱科目</th>
                    </tr>
                  </thead>
                  <tbody>
                    {progress.history.slice(0, 10).map((rec) => (
                      <tr key={rec.id}>
                        <td>{rec.levelTitle}</td>
                        <td style={{ fontFamily: 'monospace' }}>
                          {formatScore(rec.score)} / {rec.totalScore}
                        </td>
                        <td>
                          <StatusTag $tone={rec.passed ? 'pass' : 'fail'}>
                            {rec.passed ? '合格' : '不合格'}
                          </StatusTag>
                        </td>
                        <td style={{ fontFamily: 'monospace' }}>
                          {formatCountdown(rec.elapsedSeconds)}
                        </td>
                        <td>
                          {rec.weakestCategoryId
                            ? categoryMap.get(rec.weakestCategoryId)?.shortLabel ??
                              rec.weakestCategoryId
                            : '满分'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </DataTable>
              </TableScroll>
            )}
          </PaperSheet>
        </>
      ) : null}

      {safeTab === 'practice' ? (
        <PaperSheet aria-labelledby="exam-practice-heading">
          <SheetHeader>
            <SectionTitle id="exam-practice-heading">分类刷题目录</SectionTitle>
            <ControlsRow>
              <LevelGroup>
                <LevelBtn
                  type="button"
                  $active={practiceDimension === 'chapter'}
                  onClick={() => setPracticeDimension('chapter')}
                >
                  按章节 ({bank.chapters.length})
                </LevelBtn>
                <LevelBtn
                  type="button"
                  $active={practiceDimension === 'category'}
                  onClick={() => setPracticeDimension('category')}
                >
                  按科目 ({bank.categories.length})
                </LevelBtn>
              </LevelGroup>

              <CheckLabel>
                <input
                  type="checkbox"
                  checked={shufflePractice}
                  onChange={(e) => onToggleShufflePractice(e.target.checked)}
                />
                随机打乱
              </CheckLabel>

              <ActionButton $size="sm" onClick={() => onStartCategoryPractice('all')}>
                综合刷题
              </ActionButton>
            </ControlsRow>
          </SheetHeader>

          <TableScroll>
            {practiceDimension === 'chapter' ? (
              <DataTable>
                <thead>
                  <tr>
                    <th>章节</th>
                    <th>归属科目</th>
                    <th>题量</th>
                    <th>进度</th>
                    <th>正确率</th>
                    <th style={{ textAlign: 'right' }}>操作</th>
                  </tr>
                </thead>
                <tbody>
                  {bank.chapters.map((ch) => {
                    const cat = categoryMap.get(ch.category);
                    const mastery = chapterMasteryMap.get(ch.id);
                    return (
                      <tr key={ch.id}>
                        <td style={{ fontWeight: 600 }}>{ch.label}</td>
                        <td style={{ color: '#5e7180' }}>{cat?.shortLabel ?? ch.category}</td>
                        <td style={{ fontFamily: 'monospace' }}>{ch.count}</td>
                        <td style={{ minWidth: 120 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <MeterTrack>
                              <MeterFill $percent={mastery?.coverage ?? 0} />
                            </MeterTrack>
                            <span style={{ fontFamily: 'monospace', fontSize: 12, color: '#5e7180' }}>
                              {mastery?.attempted ?? 0}
                            </span>
                          </div>
                        </td>
                        <td style={{ fontFamily: 'monospace' }}>
                          {mastery?.accuracy !== null && mastery?.accuracy !== undefined
                            ? `${mastery.accuracy}%`
                            : '--'}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <ActionButton
                            $size="sm"
                            onClick={() => onStartChapterPractice(ch.id)}
                          >
                            {shufflePractice ? '随机练' : '顺序练'}
                          </ActionButton>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </DataTable>
            ) : (
              <DataTable>
                <thead>
                  <tr>
                    <th>科目</th>
                    <th>范围</th>
                    <th>题量</th>
                    <th>{selectedBlueprint.shortTitle}配额</th>
                    <th>正确率</th>
                    <th style={{ textAlign: 'right' }}>操作</th>
                  </tr>
                </thead>
                <tbody>
                  {bank.categories.map((cat) => {
                    const quota = selectedBlueprint.categoryQuotas[cat.id] ?? 0;
                    const stat = progress.categoryStats[cat.id] ?? { answered: 0, correct: 0 };
                    const accuracy =
                      stat.answered > 0 ? Math.round((stat.correct / stat.answered) * 100) : null;
                    return (
                      <tr key={cat.id}>
                        <td style={{ fontWeight: 600 }}>{cat.label}</td>
                        <td style={{ color: '#5e7180' }}>{cat.description}</td>
                        <td style={{ fontFamily: 'monospace' }}>{cat.count}</td>
                        <td style={{ fontFamily: 'monospace' }}>{quota}</td>
                        <td style={{ fontFamily: 'monospace' }}>
                          {accuracy === null ? '--' : `${accuracy}%`}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <ActionButton
                            $size="sm"
                            onClick={() => onStartCategoryPractice(cat.id)}
                          >
                            开始练习
                          </ActionButton>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </DataTable>
            )}
          </TableScroll>
        </PaperSheet>
      ) : null}

      {safeTab === 'lookup' ? (
        <>
          <PaperSheet aria-labelledby="exam-search-heading">
            <SheetHeader>
              <SectionTitle id="exam-search-heading">题库搜索</SectionTitle>
            </SheetHeader>
            <SheetBody>
              <SearchBox>
                <SearchInput
                  type="search"
                  aria-label="搜索题库"
                  placeholder="输入关键词搜索题干、选项或解析"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                {searchQuery ? (
                  <ActionButton $size="sm" onClick={() => setSearchQuery('')}>
                    清空
                  </ActionButton>
                ) : null}
              </SearchBox>
            </SheetBody>

            {searchQuery.trim() ? (
              searchResults.length === 0 ? (
                <EmptyLine>无匹配结果</EmptyLine>
              ) : (
                <div>
                  {searchResults.map((q) => {
                    const isFav = favoriteSet.has(q.id);
                    const ansOpt = q.options.find((o) => o.id === q.correctOptionId);
                    return (
                      <SearchRow key={q.id}>
                        <CardHeaderRow>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            <StatusTag>{q.chapterLabel}</StatusTag>
                            {q.isLegacyRegulation ? <StatusTag $tone="warn">旧规</StatusTag> : null}
                          </div>
                          <TextToolBtn type="button" onClick={() => onToggleFavorite(q.id)}>
                            {isFav ? '取消收藏' : '收藏'}
                          </TextToolBtn>
                        </CardHeaderRow>
                        <strong style={{ fontSize: 14, color: '#102333', lineHeight: 1.55 }}>
                          {q.stem}
                        </strong>
                        <div style={{ fontSize: 13, color: '#197553', fontWeight: 600 }}>
                          答案：{q.correctOptionId}. {ansOpt?.text ?? ''}
                        </div>
                        <div style={{ fontSize: 12, color: '#5e7180', lineHeight: 1.6 }}>
                          {q.explanation}
                        </div>
                      </SearchRow>
                    );
                  })}
                </div>
              )
            ) : null}
          </PaperSheet>

          <PaperSheet aria-labelledby="exam-syllabus-heading">
            <SheetHeader>
              <SectionTitle id="exam-syllabus-heading">考纲标准对照</SectionTitle>
            </SheetHeader>

            <TableScroll>
              <DataTable>
                <thead>
                  <tr>
                    <th>等级</th>
                    <th>题池</th>
                    <th>题量</th>
                    <th>分值</th>
                    <th>及格 / 满分</th>
                    <th>时长</th>
                    <th>科目配额</th>
                  </tr>
                </thead>
                <tbody>
                  {bank.blueprints.map((bp) => (
                    <tr key={bp.id}>
                      <td style={{ fontWeight: 600 }}>{bp.title}</td>
                      <td>{bp.bankType === 'oral' ? '综合问答' : '理论'}</td>
                      <td style={{ fontFamily: 'monospace' }}>{bp.questionCount} 题</td>
                      <td style={{ fontFamily: 'monospace' }}>
                        {formatScore(bp.pointsPerQuestion)} 分
                      </td>
                      <td style={{ fontFamily: 'monospace' }}>
                        {bp.passScore} / {bp.totalScore}
                      </td>
                      <td style={{ fontFamily: 'monospace' }}>{bp.durationMinutes} min</td>
                      <td style={{ color: '#5e7180' }}>
                        {Object.entries(bp.categoryQuotas)
                          .map(([id, n]) => `${categoryMap.get(id as ExamCategoryId)?.shortLabel ?? id} ${n}`)
                          .join(' · ')}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </DataTable>
            </TableScroll>

            <DetailsRow>
              <summary>
                题库来源与清洗数据（原始 {bank.auditStats.rawTotal} → 入库 {bank.totalQuestions}）
              </summary>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 10 }}>
                <StatusTag>去重 {bank.auditStats.dedupedCount}</StatusTag>
                <StatusTag>仲裁 {bank.auditStats.conflictCount}</StatusTag>
                <StatusTag>剔除 {bank.auditStats.rejectedTotal}</StatusTag>
                {Object.entries(bank.auditStats.bySource).map(([label, count]) => (
                  <StatusTag key={label} $tone={label.startsWith('原创') ? 'pass' : 'muted'}>
                    {label}：{count}
                  </StatusTag>
                ))}
              </div>
            </DetailsRow>
          </PaperSheet>
        </>
      ) : null}

      <Footnote role="note">{bank.disclaimer} 记录仅保存于本地浏览器。</Footnote>
    </>
  );
}
