import { describe, expect, it } from 'vitest';
import {
  EXAM_PROGRESS_STORAGE_KEY,
  assembleExamPaper,
  buildPracticePaper,
  createEmptyProgress,
  formatCountdown,
  formatScore,
  gradeExam,
  loadExamProgress,
  recordMockAttempt,
  recordPracticeAnswer,
  saveExamProgress,
  searchExamQuestions,
  toggleFavoriteQuestion,
} from './engine';
import type { ExamBankType, ExamBlueprint, ExamCategoryId, ExamChapterId, ExamQuestion } from './types';

function makeQuestion(
  id: string,
  category: ExamCategoryId,
  options: {
    levels?: ExamQuestion['levels'];
    bankType?: ExamBankType;
    chapterId?: ExamChapterId;
    isLegacyRegulation?: boolean;
    optionCount?: 3 | 4;
  } = {}
): ExamQuestion {
  const {
    levels = ['vlos', 'bvlos'],
    bankType = 'theory',
    chapterId = 'law',
    isLegacyRegulation = false,
    optionCount = 3,
  } = options;
  const rawOpts = [
    { id: 'A' as const, text: '选项A' },
    { id: 'B' as const, text: '选项B' },
    { id: 'C' as const, text: '选项C' },
    { id: 'D' as const, text: '选项D' },
  ].slice(0, optionCount);

  return {
    id,
    bankType,
    category,
    chapterId,
    chapterLabel: `章节 ${chapterId}`,
    difficulty: 'basic',
    levels,
    stem: `题干 ${id}`,
    options: rawOpts,
    correctOptionId: 'A',
    explanation: `解析 ${id}`,
    reference: 'CCAR-92 测试依据',
    sourceLabel: '测试来源',
    isLegacyRegulation,
  };
}

function createMemoryStorage(): Storage {
  const store = new Map<string, string>();
  return {
    get length() {
      return store.size;
    },
    clear() {
      store.clear();
    },
    getItem(key: string) {
      return store.get(key) ?? null;
    },
    key(index: number) {
      return Array.from(store.keys())[index] ?? null;
    },
    removeItem(key: string) {
      store.delete(key);
    },
    setItem(key: string, value: string) {
      store.set(key, value);
    },
  };
}

function seededRng(seed = 42): () => number {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

describe('exam engine', () => {
  const pool: ExamQuestion[] = [
    ...Array.from({ length: 6 }, (_, i) =>
      makeQuestion(`reg-${i}`, 'regulations', { levels: ['vlos'], isLegacyRegulation: i < 2 })
    ),
    ...Array.from({ length: 6 }, (_, i) =>
      makeQuestion(`sys-${i}`, 'systems', { levels: ['vlos', 'instructor'], chapterId: 'systems' })
    ),
    ...Array.from({ length: 6 }, (_, i) =>
      makeQuestion(`ped-${i}`, 'pedagogy', { levels: ['instructor'], chapterId: 'pedagogy' })
    ),
    ...Array.from({ length: 4 }, (_, i) =>
      makeQuestion(`oral-${i}`, 'emergency', { levels: ['oral'], bankType: 'oral', chapterId: 'oral' })
    ),
  ];

  const instructorBlueprint: ExamBlueprint = {
    id: 'instructor',
    title: '无人机教员',
    shortTitle: '教员',
    badge: '4 题 · 7.5 分及格',
    subtitle: '测试 2.5 分/题蓝图',
    bankType: 'theory',
    questionCount: 4,
    durationMinutes: 60,
    totalScore: 10,
    passScore: 7.5,
    pointsPerQuestion: 2.5,
    categoryQuotas: {
      pedagogy: 2,
      systems: 1,
      regulations: 1,
    },
    notes: [],
  };

  it('assembles papers strictly matching bankType, category quotas, and excludeLegacy', () => {
    const paper = assembleExamPaper(pool, instructorBlueprint, {
      rng: seededRng(7),
      excludeLegacy: true,
    });
    expect(paper).toHaveLength(4);
    expect(paper.every((q) => q.bankType === 'theory' && !q.isLegacyRegulation)).toBe(true);
    expect(new Set(paper.map((q) => q.id)).size).toBe(4);

    const counts = paper.reduce<Record<string, number>>((acc, q) => {
      acc[q.category] = (acc[q.category] ?? 0) + 1;
      return acc;
    }, {});
    expect(counts).toEqual({
      pedagogy: 2,
      systems: 1,
      regulations: 1,
    });

    const oralBlueprint: ExamBlueprint = {
      ...instructorBlueprint,
      id: 'oral',
      bankType: 'oral',
      questionCount: 2,
      totalScore: 2,
      passScore: 1,
      pointsPerQuestion: 1,
      categoryQuotas: { emergency: 2 },
    };
    const oralPaper = assembleExamPaper(pool, oralBlueprint, seededRng(3));
    expect(oralPaper).toHaveLength(2);
    expect(oralPaper.every((q) => q.bankType === 'oral')).toBe(true);
  });

  it('grades 2.5pt instructor questions cleanly and detects weakest category', () => {
    const paper = [
      makeQuestion('ped-1', 'pedagogy', { levels: ['instructor'] }),
      makeQuestion('ped-2', 'pedagogy', { levels: ['instructor'] }),
      makeQuestion('sys-1', 'systems', { levels: ['instructor'] }),
      makeQuestion('reg-1', 'regulations', { levels: ['instructor'] }),
    ];

    const report = gradeExam(
      paper,
      { 'ped-1': 'A', 'ped-2': 'A', 'sys-1': 'A', 'reg-1': 'B' },
      instructorBlueprint,
      325
    );
    expect(report.score).toBe(7.5);
    expect(report.passed).toBe(true);
    expect(report.weakestCategory).toBe('regulations');
    expect(formatScore(report.score)).toBe('7.5');
    expect(formatCountdown(325)).toBe('05:25');
    expect(formatCountdown(3665)).toBe('01:01:05');
  });

  it('supports sequential chapter practice, excludeLegacy, and full-text search', () => {
    const chapterPaper = buildPracticePaper(pool, {
      mode: 'practice',
      chapterId: 'oral',
      shuffle: false,
    });
    expect(chapterPaper.map((q) => q.id)).toEqual(['oral-0', 'oral-1', 'oral-2', 'oral-3']);

    const modernReg = buildPracticePaper(pool, {
      mode: 'practice',
      categoryId: 'regulations',
      excludeLegacy: true,
      shuffle: false,
    });
    expect(modernReg).toHaveLength(4);
    expect(modernReg.every((q) => !q.isLegacyRegulation)).toBe(true);

    const searchHits = searchExamQuestions(pool, 'oral-2');
    expect(searchHits.map((q) => q.id)).toEqual(['oral-2']);
  });

  it('persists progress, handles corrupt JSON safely, and caps history at 20', () => {
    const storage = createMemoryStorage();
    storage.setItem(EXAM_PROGRESS_STORAGE_KEY, '{broken-json');
    expect(loadExamProgress(storage)).toEqual(createEmptyProgress());

    let state = createEmptyProgress();
    const q = makeQuestion('reg-0', 'regulations');
    state = recordPracticeAnswer(state, q, false);
    expect(state.wrongIds).toContain('reg-0');
    expect(state.attemptedIds).toContain('reg-0');
    expect(state.chapterStats?.law).toEqual({ answered: 1, correct: 0 });

    state = recordPracticeAnswer(state, q, true, true);
    expect(state.wrongIds).not.toContain('reg-0');
    expect(state.correctIds).toContain('reg-0');
    expect(state.chapterStats?.law).toEqual({ answered: 2, correct: 1 });

    state = toggleFavoriteQuestion(state, 'reg-0');
    expect(state.favoriteIds).toEqual(['reg-0']);

    const report = gradeExam([q], { 'reg-0': 'A' }, instructorBlueprint, 60);
    for (let i = 0; i < 25; i += 1) {
      state = recordMockAttempt(state, [q], { 'reg-0': 'A' }, report, instructorBlueprint);
    }
    expect(state.history).toHaveLength(20);
    saveExamProgress(state, storage);
    expect(loadExamProgress(storage).history).toHaveLength(20);
  });
});
