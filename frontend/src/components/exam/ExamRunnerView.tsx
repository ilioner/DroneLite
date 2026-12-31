import { useState } from 'react';
import styled from '@emotion/styled';
import { formatCountdown } from './engine';
import {
  ActionButton,
  MeterFill,
  MeterTrack,
  ModalActions,
  ModalBackdrop,
  ModalCard,
  PaperSheet,
  SheetHeader,
  StatusTag,
} from './examStyles';
import {
  DIFFICULTY_LABELS,
  type ExamCategoryMeta,
  type ExamMode,
  type ExamOptionId,
  type ExamQuestion,
} from './types';

const TopBar = styled(PaperSheet)`
  display: flex;
  flex-direction: column;
  overflow: hidden;
`;

const TopBarRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
  padding: 12px 18px;
`;

const TopBarGroup = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
`;

const TimerBox = styled.div<{ $warning: boolean; $urgent: boolean }>`
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 30px;
  padding: 0 10px;
  border-radius: 3px;
  font-family: ${({ theme }) => theme.typography.mono};
  font-size: 13px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  border: 1px solid
    ${({ theme, $urgent, $warning }) =>
      $urgent
        ? theme.colors.danger
        : $warning
          ? theme.colors.warning
          : theme.colors.borderStrong};
  background: ${({ theme, $urgent, $warning }) =>
    $urgent
      ? theme.colors.dangerSubtle
      : $warning
        ? theme.colors.warningSubtle
        : theme.colors.surfaceRaised};
  color: ${({ theme, $urgent, $warning }) =>
    $urgent
      ? theme.colors.danger
      : $warning
        ? theme.colors.warning
        : theme.colors.surfaceInverse};
`;

const WorkspaceGrid = styled.div`
  display: grid;
  grid-template-columns: minmax(0, 1fr) 248px;
  gap: 18px;
  align-items: start;

  @media (max-width: 920px) {
    grid-template-columns: 1fr;
  }
`;

const QuestionBody = styled.div`
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 22px 24px;

  @media (max-width: 640px) {
    padding: 16px;
  }
`;

const Stem = styled.h2`
  margin: 0;
  font-size: 18px;
  line-height: 1.7;
  color: ${({ theme }) => theme.colors.surfaceInverse};
  font-weight: 600;
`;

const OptionsList = styled.div`
  display: flex;
  flex-direction: column;
  gap: 8px;
`;

type OptionVisualState = 'idle' | 'selected' | 'correct' | 'wrong';

const OptionButton = styled.button<{ $state: OptionVisualState }>`
  width: 100%;
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 12px 14px;
  text-align: left;
  border-radius: 3px;
  cursor: pointer;
  color: ${({ theme }) => theme.colors.text};
  font-size: 14px;
  line-height: 1.6;
  border: 1px solid
    ${({ theme, $state }) => {
      switch ($state) {
        case 'selected':
          return theme.colors.accent;
        case 'correct':
          return theme.colors.success;
        case 'wrong':
          return theme.colors.danger;
        default:
          return theme.colors.border;
      }
    }};
  background: ${({ theme, $state }) => {
    switch ($state) {
      case 'selected':
        return theme.colors.accentSubtle;
      case 'correct':
        return theme.colors.successSubtle;
      case 'wrong':
        return theme.colors.dangerSubtle;
      default:
        return theme.colors.surface;
    }
  }};

  &:hover:not(:disabled) {
    border-color: ${({ theme, $state }) =>
      $state === 'idle' ? theme.colors.borderStrong : undefined};
    background: ${({ theme, $state }) =>
      $state === 'idle' ? theme.colors.surfaceRaised : undefined};
  }
`;

const OptionLetter = styled.span<{ $state: OptionVisualState }>`
  flex: 0 0 auto;
  width: 24px;
  height: 24px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 2px;
  font-family: ${({ theme }) => theme.typography.mono};
  font-size: 12px;
  font-weight: 700;
  border: 1px solid
    ${({ theme, $state }) => {
      switch ($state) {
        case 'selected':
          return theme.colors.accent;
        case 'correct':
          return theme.colors.success;
        case 'wrong':
          return theme.colors.danger;
        default:
          return theme.colors.borderStrong;
      }
    }};
  background: ${({ theme, $state }) => {
    switch ($state) {
      case 'selected':
        return theme.colors.accent;
      case 'correct':
        return theme.colors.success;
      case 'wrong':
        return theme.colors.danger;
      default:
        return theme.colors.surfaceRaised;
    }
  }};
  color: ${({ theme, $state }) => ($state === 'idle' ? theme.colors.text : '#ffffff')};
`;

const NoteBlock = styled.div<{ $correct: boolean }>`
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 14px 16px;
  border: 1px solid
    ${({ $correct }) =>
      $correct ? 'rgba(25, 117, 83, 0.32)' : 'rgba(163, 63, 68, 0.32)'};
  border-radius: 3px;
  background: ${({ theme, $correct }) =>
    $correct ? theme.colors.successSubtle : theme.colors.dangerSubtle};
  font-size: 13px;
  line-height: 1.65;

  p {
    margin: 0;
    color: ${({ theme }) => theme.colors.text};
    white-space: pre-line;
  }
`;

const FooterRow = styled.div`
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 12px 24px;
  background: ${({ theme }) => theme.colors.surfaceRaised};
  border-top: 1px solid ${({ theme }) => theme.colors.border};

  @media (max-width: 640px) {
    padding: 12px 16px;
  }
`;

const ShortcutHint = styled.span`
  color: ${({ theme }) => theme.colors.textSubtle};
  font-size: 11px;
  font-family: ${({ theme }) => theme.typography.mono};
`;

const SheetBodyCompact = styled.div`
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 14px;
`;

const SheetGrid = styled.div`
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  gap: 5px;
  max-height: 400px;
  overflow-y: auto;
`;

const SheetCell = styled.button<{
  $current: boolean;
  $state: 'empty' | 'answered' | 'correct' | 'wrong';
}>`
  position: relative;
  height: 30px;
  border-radius: 2px;
  font-family: ${({ theme }) => theme.typography.mono};
  font-size: 12px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  border: 1px solid
    ${({ theme, $current, $state }) => {
      if ($current) return theme.colors.surfaceInverse;
      if ($state === 'correct') return theme.colors.success;
      if ($state === 'wrong') return theme.colors.danger;
      if ($state === 'answered') return theme.colors.accent;
      return theme.colors.borderStrong;
    }};
  background: ${({ theme, $current, $state }) => {
    if ($state === 'correct') return theme.colors.successSubtle;
    if ($state === 'wrong') return theme.colors.dangerSubtle;
    if ($state === 'answered') return theme.colors.accentSubtle;
    if ($current) return theme.colors.surfaceSubtle;
    return theme.colors.surface;
  }};
  color: ${({ theme, $current, $state }) => {
    if ($state === 'correct') return theme.colors.success;
    if ($state === 'wrong') return theme.colors.danger;
    if ($state === 'answered') return theme.colors.accent;
    if ($current) return theme.colors.surfaceInverse;
    return theme.colors.textMuted;
  }};
  box-shadow: ${({ theme, $current }) =>
    $current ? `inset 0 0 0 1px ${theme.colors.surfaceInverse}` : 'none'};
`;

const FlagCorner = styled.span`
  position: absolute;
  top: 0;
  right: 0;
  width: 0;
  height: 0;
  border-top: 7px solid ${({ theme }) => theme.colors.warning};
  border-left: 7px solid transparent;
`;

const Legend = styled.div`
  display: flex;
  flex-wrap: wrap;
  gap: 8px 12px;
  font-size: 11px;
  color: ${({ theme }) => theme.colors.textMuted};
`;

const AutoNextLabel = styled.label`
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: ${({ theme }) => theme.colors.textMuted};
  font-size: 12px;
  cursor: pointer;

  input {
    accent-color: ${({ theme }) => theme.colors.accent};
  }
`;

interface ExamRunnerViewProps {
  mode: ExamMode;
  title: string;
  paper: ExamQuestion[];
  currentIndex: number;
  answers: Record<string, ExamOptionId | undefined>;
  flaggedIds: string[];
  favoriteIds: string[];
  remainingSeconds: number | null;
  categories: ExamCategoryMeta[];
  autoNext: boolean;
  onToggleAutoNext: (next: boolean) => void;
  onSelectIndex: (index: number) => void;
  onAnswer: (question: ExamQuestion, optionId: ExamOptionId) => void;
  onToggleFlag: (questionId: string) => void;
  onToggleFavorite: (questionId: string) => void;
  onRemoveWrong: (questionId: string) => void;
  onSubmitMock: () => void;
  onExit: () => void;
  modalOpen: 'submit' | 'exit' | null;
  onSetModalOpen: (next: 'submit' | 'exit' | null) => void;
}

export function ExamRunnerView({
  mode,
  title,
  paper,
  currentIndex,
  answers,
  flaggedIds,
  favoriteIds,
  remainingSeconds,
  categories,
  autoNext,
  onToggleAutoNext,
  onSelectIndex,
  onAnswer,
  onToggleFlag,
  onToggleFavorite,
  onRemoveWrong,
  onSubmitMock,
  onExit,
  modalOpen,
  onSetModalOpen,
}: ExamRunnerViewProps) {
  const [onlyFlaggedJump, setOnlyFlaggedJump] = useState(false);

  const isMock = mode === 'mock';
  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const flaggedSet = new Set(flaggedIds);
  const favoriteSet = new Set(favoriteIds);

  if (paper.length === 0) {
    return (
      <PaperSheet style={{ padding: 36, textAlign: 'center' }}>
        <h2 style={{ margin: '0 0 8px', fontSize: 16 }}>暂无题目</h2>
        <p style={{ margin: '0 0 18px', fontSize: 13, color: '#5e7180' }}>
          {mode === 'wrong'
            ? '错题本为空。'
            : mode === 'favorites'
              ? '收藏夹为空。'
              : '未筛选到题目。'}
        </p>
        <ActionButton $variant="primary" onClick={onExit}>
          返回
        </ActionButton>
      </PaperSheet>
    );
  }

  const question = paper[Math.max(0, Math.min(currentIndex, paper.length - 1))];
  const selectedOption = answers[question.id];
  const answeredCount = paper.reduce((sum, q) => sum + (answers[q.id] ? 1 : 0), 0);
  const unansweredCount = paper.length - answeredCount;
  const progressPercent = Math.round((answeredCount / paper.length) * 100);
  const isFlagged = flaggedSet.has(question.id);
  const isFavorite = favoriteSet.has(question.id);
  const catMeta = categoryMap.get(question.category);
  const showFeedback = !isMock && Boolean(selectedOption);
  const isCorrect = showFeedback && selectedOption === question.correctOptionId;

  const timerWarning = isMock && remainingSeconds !== null && remainingSeconds <= 300;
  const timerUrgent = isMock && remainingSeconds !== null && remainingSeconds <= 60;
  const maxOptLetter = question.options[question.options.length - 1]?.id ?? 'C';

  const handleRequestSubmit = () => {
    if (unansweredCount > 0) {
      onSetModalOpen('submit');
    } else {
      onSubmitMock();
    }
  };

  const handleRequestExit = () => {
    if (isMock && answeredCount > 0) {
      onSetModalOpen('exit');
    } else {
      onExit();
    }
  };

  const displayedSheetItems = onlyFlaggedJump
    ? paper.map((q, idx) => ({ q, idx })).filter(({ q }) => flaggedSet.has(q.id))
    : paper.map((q, idx) => ({ q, idx }));

  return (
    <>
      <TopBar>
        <TopBarRow>
          <TopBarGroup>
            <ActionButton $size="sm" onClick={handleRequestExit}>
              返回题库
            </ActionButton>
            <strong style={{ fontSize: 14, color: '#102333' }}>{title}</strong>
            <span style={{ fontSize: 12, color: '#5e7180', fontFamily: 'monospace' }}>
              已答 {answeredCount} / {paper.length}
            </span>
          </TopBarGroup>

          <TopBarGroup>
            {!isMock ? (
              <AutoNextLabel>
                <input
                  type="checkbox"
                  checked={autoNext}
                  onChange={(e) => onToggleAutoNext(e.target.checked)}
                />
                自动下一题
              </AutoNextLabel>
            ) : null}

            {isMock && remainingSeconds !== null ? (
              <TimerBox $warning={timerWarning} $urgent={timerUrgent} aria-label="考试倒计时">
                剩余 {formatCountdown(remainingSeconds)}
              </TimerBox>
            ) : null}

            {isMock ? (
              <ActionButton $variant="primary" $size="sm" onClick={handleRequestSubmit}>
                交卷
              </ActionButton>
            ) : (
              <ActionButton $size="sm" onClick={onExit}>
                结束
              </ActionButton>
            )}
          </TopBarGroup>
        </TopBarRow>

        <MeterTrack>
          <MeterFill $percent={progressPercent} />
        </MeterTrack>
      </TopBar>

      <WorkspaceGrid>
        <PaperSheet>
          <SheetHeader>
            <TopBarGroup>
              <strong style={{ fontFamily: 'monospace', fontSize: 13, color: '#102333' }}>
                第 {currentIndex + 1} / {paper.length} 题
              </strong>
              <StatusTag>{question.chapterLabel || catMeta?.label || question.category}</StatusTag>
              <StatusTag>{DIFFICULTY_LABELS[question.difficulty]}</StatusTag>
              {question.isLegacyRegulation ? <StatusTag $tone="warn">旧规</StatusTag> : null}
            </TopBarGroup>

            <TopBarGroup>
              <ActionButton
                $variant={isFlagged ? 'secondary' : 'ghost'}
                $size="sm"
                aria-pressed={isFlagged}
                onClick={() => onToggleFlag(question.id)}
              >
                {isFlagged ? '已标记' : '标记待查'}
              </ActionButton>

              <ActionButton
                $variant={isFavorite ? 'secondary' : 'ghost'}
                $size="sm"
                aria-pressed={isFavorite}
                onClick={() => onToggleFavorite(question.id)}
              >
                {isFavorite ? '已收藏' : '收藏'}
              </ActionButton>
            </TopBarGroup>
          </SheetHeader>

          <QuestionBody>
            <Stem>{question.stem}</Stem>

            <OptionsList role="radiogroup" aria-label="选项列表">
              {question.options.map((opt) => {
                let state: OptionVisualState = 'idle';
                if (showFeedback) {
                  if (opt.id === question.correctOptionId) {
                    state = 'correct';
                  } else if (opt.id === selectedOption) {
                    state = 'wrong';
                  }
                } else if (opt.id === selectedOption) {
                  state = 'selected';
                }

                return (
                  <OptionButton
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={selectedOption === opt.id}
                    $state={state}
                    onClick={() => onAnswer(question, opt.id)}
                  >
                    <OptionLetter $state={state}>{opt.id}</OptionLetter>
                    <span>{opt.text}</span>
                  </OptionButton>
                );
              })}
            </OptionsList>

            {showFeedback ? (
              <NoteBlock $correct={isCorrect} role="status">
                <TopBarRow style={{ padding: 0 }}>
                  <strong style={{ color: isCorrect ? '#197553' : '#a33f44' }}>
                    {isCorrect
                      ? '回答正确'
                      : `回答有误，正确答案：${question.correctOptionId}`}
                  </strong>
                  {mode === 'wrong' ? (
                    <ActionButton $size="sm" onClick={() => onRemoveWrong(question.id)}>
                      移出错题本
                    </ActionButton>
                  ) : null}
                </TopBarRow>

                {question.isLegacyRegulation ? (
                  <div style={{ color: '#946315', fontSize: 12 }}>
                    注：旧规题，现行标准以 2024《暂行条例》及 CCAR-92 为准
                  </div>
                ) : null}

                <p>{question.explanation}</p>
                <div style={{ color: '#5e7180', fontSize: 12 }}>依据：{question.reference}</div>
              </NoteBlock>
            ) : null}
          </QuestionBody>

          <FooterRow>
            <ActionButton
              disabled={currentIndex === 0}
              onClick={() => onSelectIndex(currentIndex - 1)}
            >
              上一题
            </ActionButton>

            <ShortcutHint>
              A-{maxOptLetter} / 1-{question.options.length} 作答 · F 待查 · S 收藏 · ←/→ 切题
            </ShortcutHint>

            {currentIndex < paper.length - 1 ? (
              <ActionButton
                $variant="primary"
                onClick={() => onSelectIndex(currentIndex + 1)}
              >
                下一题
              </ActionButton>
            ) : isMock ? (
              <ActionButton $variant="primary" onClick={handleRequestSubmit}>
                交卷
              </ActionButton>
            ) : (
              <ActionButton $variant="primary" onClick={onExit}>
                完成
              </ActionButton>
            )}
          </FooterRow>
        </PaperSheet>

        <PaperSheet as="aside" aria-label="答题卡">
          <SheetHeader>
            <strong style={{ fontSize: 13, color: '#102333' }}>
              答题卡 ({answeredCount}/{paper.length})
            </strong>
            <ActionButton
              $variant={onlyFlaggedJump ? 'secondary' : 'ghost'}
              $size="sm"
              aria-pressed={onlyFlaggedJump}
              onClick={() => setOnlyFlaggedJump((prev) => !prev)}
            >
              待查 {flaggedIds.length}
            </ActionButton>
          </SheetHeader>

          <SheetBodyCompact>
            <SheetGrid>
              {displayedSheetItems.map(({ q, idx }) => {
                const ans = answers[q.id];
                let cellState: 'empty' | 'answered' | 'correct' | 'wrong' = 'empty';
                if (ans) {
                  if (!isMock) {
                    cellState = ans === q.correctOptionId ? 'correct' : 'wrong';
                  } else {
                    cellState = 'answered';
                  }
                }

                return (
                  <SheetCell
                    key={q.id}
                    type="button"
                    $current={idx === currentIndex}
                    $state={cellState}
                    aria-label={`第 ${idx + 1} 题`}
                    aria-current={idx === currentIndex ? 'true' : undefined}
                    onClick={() => onSelectIndex(idx)}
                  >
                    {idx + 1}
                    {flaggedSet.has(q.id) ? <FlagCorner aria-hidden="true" /> : null}
                  </SheetCell>
                );
              })}
            </SheetGrid>

            <Legend>
              {isMock ? (
                <>
                  <span>■ 已答</span>
                  <span>□ 未答</span>
                </>
              ) : (
                <>
                  <span style={{ color: '#197553' }}>■ 正确</span>
                  <span style={{ color: '#a33f44' }}>■ 有误</span>
                </>
              )}
              <span style={{ color: '#946315' }}>◥ 待查</span>
            </Legend>

            {isMock ? (
              <ActionButton $variant="primary" onClick={handleRequestSubmit}>
                交卷
              </ActionButton>
            ) : null}
          </SheetBodyCompact>
        </PaperSheet>
      </WorkspaceGrid>

      {modalOpen === 'submit' ? (
        <ModalBackdrop role="dialog" aria-modal="true" aria-labelledby="submit-modal-title">
          <ModalCard>
            <h3 id="submit-modal-title">确认交卷</h3>
            <p>
              还有 <strong>{unansweredCount} 题</strong> 未答，未答计 0 分。
            </p>
            <ModalActions>
              <ActionButton onClick={() => onSetModalOpen(null)}>取消</ActionButton>
              <ActionButton
                $variant="primary"
                onClick={() => {
                  onSetModalOpen(null);
                  onSubmitMock();
                }}
              >
                确认交卷
              </ActionButton>
            </ModalActions>
          </ModalCard>
        </ModalBackdrop>
      ) : null}

      {modalOpen === 'exit' ? (
        <ModalBackdrop role="dialog" aria-modal="true" aria-labelledby="exit-modal-title">
          <ModalCard>
            <h3 id="exit-modal-title">退出模考</h3>
            <p>未交卷退出不保存成绩。</p>
            <ModalActions>
              <ActionButton onClick={() => onSetModalOpen(null)}>取消</ActionButton>
              <ActionButton
                $variant="danger"
                onClick={() => {
                  onSetModalOpen(null);
                  onExit();
                }}
              >
                确认退出
              </ActionButton>
            </ModalActions>
          </ModalCard>
        </ModalBackdrop>
      ) : null}
    </>
  );
}
