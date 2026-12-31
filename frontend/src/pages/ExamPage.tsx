import { useCallback, useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowsClockwise, WarningCircle } from '@phosphor-icons/react';
import {
  assembleExamPaper,
  buildPracticePaper,
  clearWrongBook,
  gradeExam,
  loadExamProgress,
  recordMockAttempt,
  recordPracticeAnswer,
  removeWrongQuestion,
  saveExamProgress,
  toggleFavoriteQuestion,
} from '@/components/exam/engine';
import { ExamOverviewView } from '@/components/exam/ExamOverviewView';
import { ExamReportView } from '@/components/exam/ExamReportView';
import { ExamRunnerView } from '@/components/exam/ExamRunnerView';
import { ActionButton, ExamPageContainer, PaperSheet } from '@/components/exam/examStyles';
import type {
  ExamBankPayload,
  ExamBlueprint,
  ExamCategoryId,
  ExamChapterId,
  ExamGradeReport,
  ExamLevelId,
  ExamMode,
  ExamOptionId,
  ExamProgressState,
  ExamQuestion,
  ExamTabId,
} from '@/components/exam/types';
import { fetchExamBank } from '@/services/api';

type ExamView = 'overview' | 'runner' | 'report';

interface ActiveSession {
  mode: ExamMode;
  title: string;
  blueprint: ExamBlueprint;
  paper: ExamQuestion[];
  currentIndex: number;
  answers: Record<string, ExamOptionId | undefined>;
  flaggedIds: string[];
  startedAtMs: number;
  remainingSeconds: number | null;
}

const OPTION_KEYS: Record<string, ExamOptionId> = {
  a: 'A',
  b: 'B',
  c: 'C',
  d: 'D',
  '1': 'A',
  '2': 'B',
  '3': 'C',
  '4': 'D',
};

const VALID_TABS = new Set<ExamTabId>(['map', 'mock', 'practice', 'lookup']);
const VALID_LEVELS = new Set<ExamLevelId>(['vlos', 'bvlos', 'instructor', 'oral']);

export default function ExamPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const {
    data: bank,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['exam-bank'],
    queryFn: () => fetchExamBank<ExamBankPayload>(),
    staleTime: 5 * 60 * 1000,
  });

  const rawTab = searchParams.get('tab');
  const activeTab: ExamTabId =
    rawTab && VALID_TABS.has(rawTab as ExamTabId) ? (rawTab as ExamTabId) : 'map';

  const rawLevel = searchParams.get('level');
  const selectedLevelId: ExamLevelId =
    rawLevel && VALID_LEVELS.has(rawLevel as ExamLevelId) ? (rawLevel as ExamLevelId) : 'vlos';

  const [view, setView] = useState<ExamView>('overview');
  const [excludeLegacy, setExcludeLegacy] = useState(false);
  const [shufflePractice, setShufflePractice] = useState(true);
  const [autoNext, setAutoNext] = useState(false);
  const [progress, setProgress] = useState<ExamProgressState>(() => loadExamProgress());
  const [session, setSession] = useState<ActiveSession | null>(null);
  const [report, setReport] = useState<ExamGradeReport | null>(null);
  const [modalOpen, setModalOpen] = useState<'submit' | 'exit' | null>(null);
  const autoSubmittedRef = useRef(false);
  const autoNextTimerRef = useRef<number | null>(null);
  const sessionRef = useRef<ActiveSession | null>(null);
  sessionRef.current = session;

  const handleChangeTab = useCallback(
    (tab: ExamTabId) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set('tab', tab);
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  const handleSelectLevel = useCallback(
    (level: ExamLevelId) => {
      setSearchParams(
        (prev) => {
          const next = new URLSearchParams(prev);
          next.set('level', level);
          return next;
        },
        { replace: true }
      );
    },
    [setSearchParams]
  );

  useEffect(() => {
    return () => {
      if (autoNextTimerRef.current !== null) {
        window.clearTimeout(autoNextTimerRef.current);
      }
    };
  }, []);

  const updateProgress = useCallback(
    (updater: (prev: ExamProgressState) => ExamProgressState) => {
      setProgress((prev) => {
        const next = updater(prev);
        saveExamProgress(next);
        return next;
      });
    },
    []
  );

  const submitMockExam = useCallback(() => {
    const current = sessionRef.current;
    if (!current || current.mode !== 'mock') return;
    const elapsedSeconds = Math.max(
      1,
      Math.round((Date.now() - current.startedAtMs) / 1000)
    );
    const result = gradeExam(current.paper, current.answers, current.blueprint, elapsedSeconds);
    setReport(result);
    setView('report');
    setModalOpen(null);
    updateProgress((prev) =>
      recordMockAttempt(prev, current.paper, current.answers, result, current.blueprint)
    );
  }, [updateProgress]);

  const handleStartMock = useCallback(
    (blueprint: ExamBlueprint) => {
      if (!bank) return;
      autoSubmittedRef.current = false;
      const paper = assembleExamPaper(bank.questions, blueprint, { excludeLegacy });
      handleSelectLevel(blueprint.id);
      setReport(null);
      setModalOpen(null);
      setSession({
        mode: 'mock',
        title: `${blueprint.shortTitle}全真模考`,
        blueprint,
        paper,
        currentIndex: 0,
        answers: {},
        flaggedIds: [],
        startedAtMs: Date.now(),
        remainingSeconds: blueprint.durationMinutes * 60,
      });
      setView('runner');
    },
    [bank, excludeLegacy, handleSelectLevel]
  );

  const handleStartPractice = useCallback(
    (
      mode: Exclude<ExamMode, 'mock'>,
      target: { categoryId?: ExamCategoryId | 'all'; chapterId?: ExamChapterId } = {}
    ) => {
      if (!bank) return;
      const blueprint =
        bank.blueprints.find((bp) => bp.id === selectedLevelId) ?? bank.blueprints[0];
      const paper = buildPracticePaper(bank.questions, {
        mode,
        categoryId: target.categoryId ?? 'all',
        chapterId: target.chapterId,
        wrongIds: progress.wrongIds,
        favoriteIds: progress.favoriteIds,
        excludeLegacy,
        shuffle: shufflePractice,
      });

      let title = '综合刷题练习';
      if (mode === 'wrong') {
        title = '错题本攻坚';
      } else if (mode === 'favorites') {
        title = '收藏夹复习';
      } else if (target.chapterId) {
        const ch = bank.chapters.find((c) => c.id === target.chapterId);
        title = ch ? ch.label : '章节专项练习';
      } else if (target.categoryId && target.categoryId !== 'all') {
        const meta = bank.categories.find((c) => c.id === target.categoryId);
        title = meta ? `${meta.shortLabel}专项练习` : '专项练习';
      }

      setReport(null);
      setModalOpen(null);
      setSession({
        mode,
        title,
        blueprint,
        paper,
        currentIndex: 0,
        answers: {},
        flaggedIds: [],
        startedAtMs: Date.now(),
        remainingSeconds: null,
      });
      setView('runner');
    },
    [bank, excludeLegacy, progress.favoriteIds, progress.wrongIds, selectedLevelId, shufflePractice]
  );

  const handleAnswer = useCallback(
    (question: ExamQuestion, optionId: ExamOptionId) => {
      const current = sessionRef.current;
      if (!current) return;
      const validIds = new Set(question.options.map((o) => o.id));
      if (!validIds.has(optionId)) return;

      const alreadyAnswered = Boolean(current.answers[question.id]);
      const isCorrect = optionId === question.correctOptionId;
      if (current.mode !== 'mock' && !alreadyAnswered) {
        updateProgress((prev) =>
          recordPracticeAnswer(prev, question, isCorrect, current.mode === 'wrong')
        );
      }
      setSession((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          answers: {
            ...prev.answers,
            [question.id]: optionId,
          },
        };
      });

      if (
        autoNext &&
        current.mode !== 'mock' &&
        isCorrect &&
        current.currentIndex < current.paper.length - 1
      ) {
        if (autoNextTimerRef.current !== null) {
          window.clearTimeout(autoNextTimerRef.current);
        }
        autoNextTimerRef.current = window.setTimeout(() => {
          setSession((prev) => {
            if (!prev || prev.currentIndex >= prev.paper.length - 1) return prev;
            return { ...prev, currentIndex: prev.currentIndex + 1 };
          });
        }, 480);
      }
    },
    [autoNext, updateProgress]
  );

  const handleToggleFlag = useCallback((questionId: string) => {
    setSession((current) => {
      if (!current) return current;
      const set = new Set(current.flaggedIds);
      if (set.has(questionId)) {
        set.delete(questionId);
      } else {
        set.add(questionId);
      }
      return {
        ...current,
        flaggedIds: Array.from(set),
      };
    });
  }, []);

  const handleToggleFavorite = useCallback(
    (questionId: string) => {
      updateProgress((prev) => toggleFavoriteQuestion(prev, questionId));
    },
    [updateProgress]
  );

  const handleRemoveWrong = useCallback(
    (questionId: string) => {
      updateProgress((prev) => removeWrongQuestion(prev, questionId));
    },
    [updateProgress]
  );

  const handleSelectIndex = useCallback((nextIndex: number) => {
    if (autoNextTimerRef.current !== null) {
      window.clearTimeout(autoNextTimerRef.current);
      autoNextTimerRef.current = null;
    }
    setSession((current) => {
      if (!current || current.paper.length === 0) return current;
      const clamped = Math.max(0, Math.min(nextIndex, current.paper.length - 1));
      return { ...current, currentIndex: clamped };
    });
  }, []);

  const activeMode = session?.mode ?? null;
  const activeStartedAtMs = session?.startedAtMs ?? null;
  const isTimerExpired =
    view === 'runner' && activeMode === 'mock' && session?.remainingSeconds === 0;

  useEffect(() => {
    if (view !== 'runner' || activeMode !== 'mock' || activeStartedAtMs === null) return;

    if (isTimerExpired) {
      if (!autoSubmittedRef.current) {
        autoSubmittedRef.current = true;
        submitMockExam();
      }
      return;
    }

    const timer = window.setInterval(() => {
      setSession((current) => {
        if (!current || current.mode !== 'mock' || current.remainingSeconds === null) {
          return current;
        }
        return {
          ...current,
          remainingSeconds: Math.max(0, current.remainingSeconds - 1),
        };
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [view, activeMode, activeStartedAtMs, isTimerExpired, submitMockExam]);

  useEffect(() => {
    if (view !== 'runner' || !session || modalOpen || session.paper.length === 0) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      const currentQuestion = session.paper[session.currentIndex];
      if (!currentQuestion) return;

      const lower = event.key.toLowerCase();
      if (OPTION_KEYS[lower]) {
        const chosen = OPTION_KEYS[lower];
        if (currentQuestion.options.some((o) => o.id === chosen)) {
          event.preventDefault();
          handleAnswer(currentQuestion, chosen);
        }
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        handleSelectIndex(session.currentIndex - 1);
      } else if (event.key === 'ArrowRight' || event.key === 'Enter') {
        if (session.currentIndex < session.paper.length - 1) {
          event.preventDefault();
          handleSelectIndex(session.currentIndex + 1);
        }
      } else if (lower === 'f') {
        event.preventDefault();
        handleToggleFlag(currentQuestion.id);
      } else if (lower === 's') {
        event.preventDefault();
        handleToggleFavorite(currentQuestion.id);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [
    view,
    session,
    modalOpen,
    handleAnswer,
    handleSelectIndex,
    handleToggleFlag,
    handleToggleFavorite,
  ]);

  if (isLoading) {
    return (
      <ExamPageContainer>
        <PaperSheet style={{ textAlign: 'center', padding: 48 }}>
          <h1 id="page-title" style={{ margin: 0, fontSize: 16, color: '#102333' }}>
            加载题库中...
          </h1>
        </PaperSheet>
      </ExamPageContainer>
    );
  }

  if (isError || !bank) {
    return (
      <ExamPageContainer>
        <PaperSheet style={{ textAlign: 'center', padding: 48 }}>
          <WarningCircle size={26} color="#a33f44" aria-hidden="true" />
          <h1 id="page-title" style={{ margin: '10px 0 8px', fontSize: 16, color: '#102333' }}>
            加载失败
          </h1>
          <p style={{ margin: '0 0 18px', color: '#5e7180', fontSize: 13 }}>
            {error instanceof Error ? error.message : '请检查后端服务后重试。'}
          </p>
          <ActionButton $variant="primary" onClick={() => void refetch()}>
            <ArrowsClockwise size={14} aria-hidden="true" />
            重试
          </ActionButton>
        </PaperSheet>
      </ExamPageContainer>
    );
  }

  if (view === 'runner' && session) {
    return (
      <ExamPageContainer>
        <ExamRunnerView
          mode={session.mode}
          title={session.title}
          paper={session.paper}
          currentIndex={session.currentIndex}
          answers={session.answers}
          flaggedIds={session.flaggedIds}
          favoriteIds={progress.favoriteIds}
          remainingSeconds={session.remainingSeconds}
          categories={bank.categories}
          autoNext={autoNext}
          onToggleAutoNext={setAutoNext}
          onSelectIndex={handleSelectIndex}
          onAnswer={handleAnswer}
          onToggleFlag={handleToggleFlag}
          onToggleFavorite={handleToggleFavorite}
          onRemoveWrong={handleRemoveWrong}
          onSubmitMock={submitMockExam}
          onExit={() => {
            setModalOpen(null);
            setView('overview');
          }}
          modalOpen={modalOpen}
          onSetModalOpen={setModalOpen}
        />
      </ExamPageContainer>
    );
  }

  if (view === 'report' && session && report) {
    return (
      <ExamPageContainer>
        <ExamReportView
          blueprint={session.blueprint}
          paper={session.paper}
          answers={session.answers}
          flaggedIds={session.flaggedIds}
          favoriteIds={progress.favoriteIds}
          report={report}
          categories={bank.categories}
          onToggleFavorite={handleToggleFavorite}
          onPracticeWeakest={(catId) => handleStartPractice('practice', { categoryId: catId })}
          onOpenWrongBook={() => handleStartPractice('wrong')}
          onRetake={() => handleStartMock(session.blueprint)}
          onBackToOverview={() => setView('overview')}
        />
      </ExamPageContainer>
    );
  }

  return (
    <ExamPageContainer>
      <ExamOverviewView
        bank={bank}
        activeTab={activeTab}
        selectedLevelId={selectedLevelId}
        excludeLegacy={excludeLegacy}
        shufflePractice={shufflePractice}
        progress={progress}
        onChangeTab={handleChangeTab}
        onSelectLevel={handleSelectLevel}
        onToggleExcludeLegacy={setExcludeLegacy}
        onToggleShufflePractice={setShufflePractice}
        onToggleFavorite={handleToggleFavorite}
        onStartMock={handleStartMock}
        onStartCategoryPractice={(catId) => handleStartPractice('practice', { categoryId: catId })}
        onStartChapterPractice={(chapterId) => handleStartPractice('practice', { chapterId })}
        onStartWrongBook={() => handleStartPractice('wrong')}
        onStartFavorites={() => handleStartPractice('favorites')}
        onClearWrongBook={() => updateProgress((prev) => clearWrongBook(prev))}
        onNavigateLab={(path) => navigate(path)}
        onBackHome={() => navigate('/')}
      />
    </ExamPageContainer>
  );
}
