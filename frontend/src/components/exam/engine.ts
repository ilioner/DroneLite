import {
  ALL_EXAM_CATEGORIES,
  ALL_EXAM_LEVELS,
  type CategoryBreakdownItem,
  type CategoryProgressStat,
  type ExamAttemptRecord,
  type ExamBankType,
  type ExamBlueprint,
  type ExamCategoryId,
  type ExamChapterId,
  type ExamGradeReport,
  type ExamLevelId,
  type ExamMode,
  type ExamOptionId,
  type ExamProgressState,
  type ExamQuestion,
} from './types';

export const EXAM_PROGRESS_STORAGE_KEY = 'dronelite.exam.progress.v1';
const MAX_HISTORY_RECORDS = 20;

export function shuffleArray<T>(items: T[], rng: () => number = Math.random): T[] {
  const result = items.slice();
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = result[i];
    result[i] = result[j];
    result[j] = tmp;
  }
  return result;
}

export interface AssemblePaperOptions {
  rng?: () => number;
  excludeLegacy?: boolean;
}

export function assembleExamPaper(
  questions: ExamQuestion[],
  blueprint: ExamBlueprint,
  rngOrOptions: (() => number) | AssemblePaperOptions = Math.random
): ExamQuestion[] {
  const rng = typeof rngOrOptions === 'function' ? rngOrOptions : (rngOrOptions.rng ?? Math.random);
  const excludeLegacy =
    typeof rngOrOptions === 'function' ? false : Boolean(rngOrOptions.excludeLegacy);

  const selected: ExamQuestion[] = [];
  const usedIds = new Set<string>();

  const scopedPool = questions.filter((q) => {
    if (q.bankType !== blueprint.bankType) return false;
    if (excludeLegacy && q.isLegacyRegulation) return false;
    return true;
  });

  for (const [rawCat, rawQuota] of Object.entries(blueprint.categoryQuotas)) {
    const categoryId = rawCat as ExamCategoryId;
    const quota = rawQuota ?? 0;
    if (quota <= 0) continue;

    const inCategory = scopedPool.filter(
      (q) => q.category === categoryId && !usedIds.has(q.id)
    );
    const preferredModern = shuffleArray(
      inCategory.filter((q) => q.levels.includes(blueprint.id) && !q.isLegacyRegulation),
      rng
    );
    const preferredLegacy = shuffleArray(
      inCategory.filter((q) => q.levels.includes(blueprint.id) && q.isLegacyRegulation),
      rng
    );
    const fallbackPool = shuffleArray(
      inCategory.filter((q) => !q.levels.includes(blueprint.id)),
      rng
    );

    const picks = [...preferredModern, ...preferredLegacy, ...fallbackPool].slice(0, quota);
    for (const q of picks) {
      usedIds.add(q.id);
      selected.push(q);
    }
  }

  return shuffleArray(selected, rng);
}

export interface PracticePaperOptions {
  mode: Exclude<ExamMode, 'mock'>;
  categoryId?: ExamCategoryId | 'all';
  chapterId?: ExamChapterId;
  wrongIds?: string[];
  favoriteIds?: string[];
  excludeLegacy?: boolean;
  shuffle?: boolean;
  rng?: () => number;
}

export function buildPracticePaper(
  questions: ExamQuestion[],
  options: PracticePaperOptions
): ExamQuestion[] {
  const {
    mode,
    categoryId = 'all',
    chapterId,
    wrongIds = [],
    favoriteIds = [],
    excludeLegacy = false,
    shuffle = true,
    rng = Math.random,
  } = options;

  let filtered: ExamQuestion[];
  if (mode === 'wrong') {
    const wrongSet = new Set(wrongIds);
    filtered = questions.filter((q) => wrongSet.has(q.id));
  } else if (mode === 'favorites') {
    const favSet = new Set(favoriteIds);
    filtered = questions.filter((q) => favSet.has(q.id));
  } else if (chapterId) {
    filtered = questions.filter((q) => q.chapterId === chapterId);
  } else if (categoryId !== 'all') {
    filtered = questions.filter((q) => q.category === categoryId);
  } else {
    filtered = questions.slice();
  }

  if (excludeLegacy && mode === 'practice') {
    filtered = filtered.filter((q) => !q.isLegacyRegulation);
  }

  return shuffle ? shuffleArray(filtered, rng) : filtered;
}

export interface SearchQuestionsOptions {
  excludeLegacy?: boolean;
  bankType?: ExamBankType | 'all';
  limit?: number;
}

export function searchExamQuestions(
  questions: ExamQuestion[],
  query: string,
  options: SearchQuestionsOptions = {}
): ExamQuestion[] {
  const keyword = query.trim().toLowerCase();
  if (!keyword) return [];

  const { excludeLegacy = false, bankType = 'all', limit = 40 } = options;
  const results: ExamQuestion[] = [];

  for (const q of questions) {
    if (bankType !== 'all' && q.bankType !== bankType) continue;
    if (excludeLegacy && q.isLegacyRegulation) continue;

    const hay = `${q.stem} ${q.options.map((o) => o.text).join(' ')} ${q.explanation} ${q.chapterLabel}`.toLowerCase();
    if (hay.includes(keyword)) {
      results.push(q);
      if (results.length >= limit) break;
    }
  }

  return results;
}

export function roundScore(value: number): number {
  return Math.round(value * 10) / 10;
}

export function formatScore(value: number): string {
  const rounded = roundScore(value);
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function formatCountdown(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const seconds = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hours > 0) {
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${pad(minutes)}:${pad(seconds)}`;
}

export function gradeExam(
  paper: ExamQuestion[],
  answers: Record<string, ExamOptionId | undefined>,
  blueprint: ExamBlueprint,
  elapsedSeconds: number
): ExamGradeReport {
  let correctCount = 0;
  let wrongCount = 0;
  let unansweredCount = 0;

  const bucketMap = new Map<
    ExamCategoryId,
    { total: number; correct: number; wrong: number; unanswered: number }
  >();

  for (const q of paper) {
    const bucket = bucketMap.get(q.category) ?? {
      total: 0,
      correct: 0,
      wrong: 0,
      unanswered: 0,
    };
    bucket.total += 1;

    const chosen = answers[q.id];
    if (!chosen) {
      unansweredCount += 1;
      bucket.unanswered += 1;
    } else if (chosen === q.correctOptionId) {
      correctCount += 1;
      bucket.correct += 1;
    } else {
      wrongCount += 1;
      bucket.wrong += 1;
    }

    bucketMap.set(q.category, bucket);
  }

  const categoryBreakdown: CategoryBreakdownItem[] = ALL_EXAM_CATEGORIES.filter((catId) =>
    bucketMap.has(catId)
  ).map((catId) => {
    const b = bucketMap.get(catId)!;
    return {
      categoryId: catId,
      total: b.total,
      correct: b.correct,
      wrong: b.wrong,
      unanswered: b.unanswered,
      accuracy: b.total > 0 ? Math.round((b.correct / b.total) * 100) : 0,
    };
  });

  let weakestCategory: ExamCategoryId | null = null;
  let lowestAccuracy = 100;
  let highestMissCount = 0;

  for (const item of categoryBreakdown) {
    const missCount = item.wrong + item.unanswered;
    if (missCount === 0) continue;
    if (
      weakestCategory === null ||
      item.accuracy < lowestAccuracy ||
      (item.accuracy === lowestAccuracy && missCount > highestMissCount)
    ) {
      weakestCategory = item.categoryId;
      lowestAccuracy = item.accuracy;
      highestMissCount = missCount;
    }
  }

  const score = roundScore(correctCount * blueprint.pointsPerQuestion);

  return {
    correctCount,
    wrongCount,
    unansweredCount,
    score,
    totalScore: blueprint.totalScore,
    passScore: blueprint.passScore,
    passed: score >= blueprint.passScore,
    elapsedSeconds: Math.max(0, Math.floor(elapsedSeconds)),
    categoryBreakdown,
    weakestCategory,
  };
}

export function createEmptyProgress(): ExamProgressState {
  const categoryStats = {} as Record<ExamCategoryId, CategoryProgressStat>;
  for (const catId of ALL_EXAM_CATEGORIES) {
    categoryStats[catId] = { answered: 0, correct: 0 };
  }
  return {
    version: 1,
    wrongIds: [],
    favoriteIds: [],
    attemptedIds: [],
    correctIds: [],
    categoryStats,
    chapterStats: {},
    bestScoreByLevel: {},
    history: [],
  };
}

function getDefaultStorage(): Storage | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function loadExamProgress(storage: Storage | null = getDefaultStorage()): ExamProgressState {
  const empty = createEmptyProgress();
  if (!storage) return empty;

  try {
    const raw = storage.getItem(EXAM_PROGRESS_STORAGE_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<ExamProgressState> | null;
    if (!parsed || typeof parsed !== 'object' || parsed.version !== 1) {
      return empty;
    }

    const wrongIds = Array.isArray(parsed.wrongIds)
      ? Array.from(new Set(parsed.wrongIds.filter((v): v is string => typeof v === 'string')))
      : [];
    const favoriteIds = Array.isArray(parsed.favoriteIds)
      ? Array.from(new Set(parsed.favoriteIds.filter((v): v is string => typeof v === 'string')))
      : [];
    const attemptedIds = Array.isArray(parsed.attemptedIds)
      ? Array.from(new Set(parsed.attemptedIds.filter((v): v is string => typeof v === 'string')))
      : [];
    const correctIds = Array.isArray(parsed.correctIds)
      ? Array.from(new Set(parsed.correctIds.filter((v): v is string => typeof v === 'string')))
      : [];

    const chapterStats: Partial<Record<ExamChapterId, CategoryProgressStat>> = {};
    if (parsed.chapterStats && typeof parsed.chapterStats === 'object') {
      for (const [key, entry] of Object.entries(parsed.chapterStats)) {
        if (entry && typeof entry === 'object') {
          const answered = Number((entry as { answered?: unknown }).answered);
          const correct = Number((entry as { correct?: unknown }).correct);
          chapterStats[key as ExamChapterId] = {
            answered: Number.isFinite(answered) && answered >= 0 ? Math.floor(answered) : 0,
            correct: Number.isFinite(correct) && correct >= 0 ? Math.floor(correct) : 0,
          };
        }
      }
    }

    const categoryStats = empty.categoryStats;
    if (parsed.categoryStats && typeof parsed.categoryStats === 'object') {
      for (const catId of ALL_EXAM_CATEGORIES) {
        const entry = (parsed.categoryStats as Record<string, unknown>)[catId];
        if (entry && typeof entry === 'object') {
          const answered = Number((entry as { answered?: unknown }).answered);
          const correct = Number((entry as { correct?: unknown }).correct);
          categoryStats[catId] = {
            answered: Number.isFinite(answered) && answered >= 0 ? Math.floor(answered) : 0,
            correct: Number.isFinite(correct) && correct >= 0 ? Math.floor(correct) : 0,
          };
        }
      }
    }

    const bestScoreByLevel: Partial<Record<ExamLevelId, number>> = {};
    if (parsed.bestScoreByLevel && typeof parsed.bestScoreByLevel === 'object') {
      for (const lvl of ALL_EXAM_LEVELS) {
        const val = (parsed.bestScoreByLevel as Record<string, unknown>)[lvl];
        if (typeof val === 'number' && Number.isFinite(val) && val >= 0) {
          bestScoreByLevel[lvl] = roundScore(val);
        }
      }
    }

    const levelSet = new Set<string>(ALL_EXAM_LEVELS);
    const history: ExamAttemptRecord[] = Array.isArray(parsed.history)
      ? parsed.history
          .filter(
            (item): item is ExamAttemptRecord =>
              Boolean(item) &&
              typeof item === 'object' &&
              typeof (item as ExamAttemptRecord).id === 'string' &&
              levelSet.has((item as ExamAttemptRecord).levelId) &&
              typeof (item as ExamAttemptRecord).score === 'number' &&
              Number.isFinite((item as ExamAttemptRecord).score) &&
              typeof (item as ExamAttemptRecord).totalScore === 'number' &&
              typeof (item as ExamAttemptRecord).passScore === 'number' &&
              typeof (item as ExamAttemptRecord).passed === 'boolean' &&
              typeof (item as ExamAttemptRecord).completedAt === 'string'
          )
          .slice(0, MAX_HISTORY_RECORDS)
      : [];

    return {
      version: 1,
      wrongIds,
      favoriteIds,
      attemptedIds,
      correctIds,
      categoryStats,
      chapterStats,
      bestScoreByLevel,
      history,
    };
  } catch {
    return empty;
  }
}

export function saveExamProgress(
  progress: ExamProgressState,
  storage: Storage | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(EXAM_PROGRESS_STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // 忽略隐私模式或配额溢出导致的写入失败
  }
}

export function recordPracticeAnswer(
  progress: ExamProgressState,
  question: ExamQuestion,
  isCorrect: boolean,
  removeWrongOnCorrect = false
): ExamProgressState {
  const prevStat = progress.categoryStats[question.category] ?? { answered: 0, correct: 0 };
  const prevChapterStat = progress.chapterStats?.[question.chapterId] ?? { answered: 0, correct: 0 };
  const wrongSet = new Set(progress.wrongIds);
  const attemptedSet = new Set(progress.attemptedIds ?? []);
  const correctSet = new Set(progress.correctIds ?? []);

  attemptedSet.add(question.id);
  if (isCorrect) {
    correctSet.add(question.id);
    if (removeWrongOnCorrect) {
      wrongSet.delete(question.id);
    }
  } else {
    wrongSet.add(question.id);
    correctSet.delete(question.id);
  }

  return {
    ...progress,
    wrongIds: Array.from(wrongSet),
    attemptedIds: Array.from(attemptedSet),
    correctIds: Array.from(correctSet),
    categoryStats: {
      ...progress.categoryStats,
      [question.category]: {
        answered: prevStat.answered + 1,
        correct: prevStat.correct + (isCorrect ? 1 : 0),
      },
    },
    chapterStats: {
      ...progress.chapterStats,
      [question.chapterId]: {
        answered: prevChapterStat.answered + 1,
        correct: prevChapterStat.correct + (isCorrect ? 1 : 0),
      },
    },
  };
}

export function recordMockAttempt(
  progress: ExamProgressState,
  paper: ExamQuestion[],
  answers: Record<string, ExamOptionId | undefined>,
  report: ExamGradeReport,
  blueprint: ExamBlueprint,
  completedAt: string = new Date().toISOString()
): ExamProgressState {
  const wrongSet = new Set(progress.wrongIds);
  const attemptedSet = new Set(progress.attemptedIds ?? []);
  const correctSet = new Set(progress.correctIds ?? []);
  const categoryStats = { ...progress.categoryStats };
  const chapterStats = { ...progress.chapterStats };

  for (const q of paper) {
    const chosen = answers[q.id];
    const prevStat = categoryStats[q.category] ?? { answered: 0, correct: 0 };
    const prevChapterStat = chapterStats[q.chapterId] ?? { answered: 0, correct: 0 };
    if (!chosen) continue;

    const isCorrect = chosen === q.correctOptionId;
    attemptedSet.add(q.id);
    categoryStats[q.category] = {
      answered: prevStat.answered + 1,
      correct: prevStat.correct + (isCorrect ? 1 : 0),
    };
    chapterStats[q.chapterId] = {
      answered: prevChapterStat.answered + 1,
      correct: prevChapterStat.correct + (isCorrect ? 1 : 0),
    };
    if (isCorrect) {
      correctSet.add(q.id);
    } else {
      wrongSet.add(q.id);
      correctSet.delete(q.id);
    }
  }

  const prevBest = progress.bestScoreByLevel[blueprint.id];
  const bestScoreByLevel: Partial<Record<ExamLevelId, number>> = {
    ...progress.bestScoreByLevel,
    [blueprint.id]: prevBest === undefined ? report.score : Math.max(prevBest, report.score),
  };

  const record: ExamAttemptRecord = {
    id: `${blueprint.id}-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    levelId: blueprint.id,
    levelTitle: blueprint.title,
    score: report.score,
    totalScore: report.totalScore,
    passScore: report.passScore,
    passed: report.passed,
    correctCount: report.correctCount,
    wrongCount: report.wrongCount,
    unansweredCount: report.unansweredCount,
    elapsedSeconds: report.elapsedSeconds,
    completedAt,
    weakestCategoryId: report.weakestCategory,
    categoryBreakdown: report.categoryBreakdown,
  };

  return {
    ...progress,
    wrongIds: Array.from(wrongSet),
    attemptedIds: Array.from(attemptedSet),
    correctIds: Array.from(correctSet),
    categoryStats,
    chapterStats,
    bestScoreByLevel,
    history: [record, ...progress.history].slice(0, MAX_HISTORY_RECORDS),
  };
}

export function toggleFavoriteQuestion(
  progress: ExamProgressState,
  questionId: string
): ExamProgressState {
  const favSet = new Set(progress.favoriteIds);
  if (favSet.has(questionId)) {
    favSet.delete(questionId);
  } else {
    favSet.add(questionId);
  }
  return {
    ...progress,
    favoriteIds: Array.from(favSet),
  };
}

export function removeWrongQuestion(
  progress: ExamProgressState,
  questionId: string
): ExamProgressState {
  return {
    ...progress,
    wrongIds: progress.wrongIds.filter((id) => id !== questionId),
  };
}

export function clearWrongBook(progress: ExamProgressState): ExamProgressState {
  return {
    ...progress,
    wrongIds: [],
  };
}
