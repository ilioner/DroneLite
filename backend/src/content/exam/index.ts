import { readFileSync } from 'node:fs';
import { CAAC_CLEAN_AUDIT_STATS } from './caacAuditStats.js';
import { flightTechQuestions } from './flightTech.js';
import { opsAndPedagogyQuestions } from './opsAndPedagogy.js';
import { regulationQuestions } from './regulations.js';
import {
  EXAM_BLUEPRINTS,
  EXAM_CATEGORIES,
  EXAM_CHAPTERS,
  EXAM_STANDARD_INFO,
  type ExamAuditStats,
  type ExamBlueprint,
  type ExamCategoryId,
  type ExamCategoryMeta,
  type ExamChapterId,
  type ExamChapterMeta,
  type ExamQuestion,
  type NormalizedExamQuestion,
} from './types.js';

export * from './types.js';

const CATEGORY_TO_DEFAULT_CHAPTER: Record<ExamCategoryId, ExamChapterId> = {
  regulations: 'law',
  systems: 'systems',
  aerodynamics: 'aerodynamics',
  meteorology: 'meteorology',
  mission: 'mission',
  emergency: 'operations',
  pedagogy: 'pedagogy',
};

const CHAPTER_LABEL_MAP = new Map<ExamChapterId, string>(
  EXAM_CHAPTERS.map((ch) => [ch.id, ch.label])
);

function normalizeHandcrafted(raw: ExamQuestion): NormalizedExamQuestion {
  const chapterId = raw.chapterId ?? CATEGORY_TO_DEFAULT_CHAPTER[raw.category];
  return {
    ...raw,
    bankType: 'theory',
    chapterId,
    chapterLabel: CHAPTER_LABEL_MAP.get(chapterId) ?? '核心法规与技术',
    sourceLabel: '原创 · 2024 暂行条例/CCAR-92',
    isLegacyRegulation: false,
  };
}

function loadImportedQuestions(): NormalizedExamQuestion[] {
  const fileUrl = new URL('./caacCleanedBank.json', import.meta.url);
  const rawText = readFileSync(fileUrl, 'utf8');
  return JSON.parse(rawText) as NormalizedExamQuestion[];
}

const handcraftedQuestions: NormalizedExamQuestion[] = [
  ...regulationQuestions,
  ...flightTechQuestions,
  ...opsAndPedagogyQuestions,
].map(normalizeHandcrafted);

const importedQuestions: NormalizedExamQuestion[] = loadImportedQuestions();

export const examQuestions: NormalizedExamQuestion[] = [
  ...handcraftedQuestions,
  ...importedQuestions,
];

export interface ExamSummaryPayload {
  version: string;
  basis: string[];
  disclaimer: string;
  totalQuestions: number;
  theoryCount: number;
  oralCount: number;
  legacyCount: number;
  categories: Array<ExamCategoryMeta & { count: number; theoryCount: number }>;
  chapters: Array<ExamChapterMeta & { count: number }>;
  blueprints: ExamBlueprint[];
  auditStats: ExamAuditStats;
}

export interface ExamBankPayload extends ExamSummaryPayload {
  questions: NormalizedExamQuestion[];
}

export function buildCategoryCounts(
  questions: NormalizedExamQuestion[],
  bankTypeFilter?: 'theory' | 'oral'
): Record<ExamCategoryId, number> {
  const counts: Record<ExamCategoryId, number> = {
    regulations: 0,
    systems: 0,
    aerodynamics: 0,
    meteorology: 0,
    mission: 0,
    emergency: 0,
    pedagogy: 0,
  };
  for (const question of questions) {
    if (bankTypeFilter && question.bankType !== bankTypeFilter) continue;
    counts[question.category] += 1;
  }
  return counts;
}

export function buildChapterCounts(
  questions: NormalizedExamQuestion[]
): Record<ExamChapterId, number> {
  const counts: Record<ExamChapterId, number> = {
    overview: 0,
    airspace: 0,
    manual: 0,
    law: 0,
    systems: 0,
    mission: 0,
    multirotor: 0,
    meteorology: 0,
    aerodynamics: 0,
    operations: 0,
    pedagogy: 0,
    oral: 0,
  };
  for (const question of questions) {
    counts[question.chapterId] += 1;
  }
  return counts;
}

const categoryCountsAll = buildCategoryCounts(examQuestions);
const categoryCountsTheory = buildCategoryCounts(examQuestions, 'theory');
const chapterCounts = buildChapterCounts(examQuestions);
const theoryCount = examQuestions.filter((q) => q.bankType === 'theory').length;
const oralCount = examQuestions.filter((q) => q.bankType === 'oral').length;
const legacyCount = examQuestions.filter((q) => q.isLegacyRegulation).length;

export const examSummary: ExamSummaryPayload = {
  version: EXAM_STANDARD_INFO.version,
  basis: EXAM_STANDARD_INFO.basis,
  disclaimer: EXAM_STANDARD_INFO.disclaimer,
  totalQuestions: examQuestions.length,
  theoryCount,
  oralCount,
  legacyCount,
  categories: EXAM_CATEGORIES.map((meta) => ({
    ...meta,
    count: categoryCountsAll[meta.id],
    theoryCount: categoryCountsTheory[meta.id],
  })),
  chapters: EXAM_CHAPTERS.map((meta) => ({
    ...meta,
    count: chapterCounts[meta.id],
  })),
  blueprints: EXAM_BLUEPRINTS,
  auditStats: {
    ...CAAC_CLEAN_AUDIT_STATS,
    handcraftedTotal: handcraftedQuestions.length,
    bySource: {
      '原创 · 2024 暂行条例/CCAR-92': handcraftedQuestions.length,
      ...CAAC_CLEAN_AUDIT_STATS.bySource,
    },
  },
};

export const examBank: ExamBankPayload = {
  ...examSummary,
  questions: examQuestions,
};

export interface ExamQueryFilter {
  bank?: string;
  category?: string;
  chapter?: string;
  excludeLegacy?: boolean;
  q?: string;
}

export function filterExamQuestions(filter: ExamQueryFilter): NormalizedExamQuestion[] {
  const keyword = filter.q?.trim().toLowerCase() ?? '';
  return examQuestions.filter((item) => {
    if (filter.bank === 'theory' && item.bankType !== 'theory') return false;
    if (filter.bank === 'oral' && item.bankType !== 'oral') return false;
    if (filter.category && item.category !== filter.category) return false;
    if (filter.chapter && item.chapterId !== filter.chapter) return false;
    if (filter.excludeLegacy && item.isLegacyRegulation) return false;
    if (keyword) {
      const hay = `${item.stem} ${item.options.map((o) => o.text).join(' ')} ${item.explanation}`.toLowerCase();
      if (!hay.includes(keyword)) return false;
    }
    return true;
  });
}
