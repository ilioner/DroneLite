export type ExamCategoryId =
  | 'regulations'
  | 'systems'
  | 'aerodynamics'
  | 'meteorology'
  | 'mission'
  | 'emergency'
  | 'pedagogy';

export type ExamChapterId =
  | 'overview'
  | 'airspace'
  | 'manual'
  | 'law'
  | 'systems'
  | 'mission'
  | 'multirotor'
  | 'meteorology'
  | 'aerodynamics'
  | 'operations'
  | 'pedagogy'
  | 'oral';

export type ExamBankType = 'theory' | 'oral';

export type ExamLevelId = 'vlos' | 'bvlos' | 'instructor' | 'oral';

export type ExamDifficulty = 'basic' | 'intermediate' | 'advanced';

export type ExamOptionId = 'A' | 'B' | 'C' | 'D';

export type ExamMode = 'mock' | 'practice' | 'wrong' | 'favorites';

export type ExamTabId = 'map' | 'mock' | 'practice' | 'lookup';

export interface ExamOption {
  id: ExamOptionId;
  text: string;
}

export interface ExamQuestion {
  id: string;
  bankType: ExamBankType;
  category: ExamCategoryId;
  chapterId: ExamChapterId;
  chapterLabel: string;
  difficulty: ExamDifficulty;
  levels: ExamLevelId[];
  stem: string;
  options: ExamOption[];
  correctOptionId: ExamOptionId;
  explanation: string;
  reference: string;
  sourceLabel: string;
  isLegacyRegulation: boolean;
}

export interface ExamCategoryMeta {
  id: ExamCategoryId;
  label: string;
  shortLabel: string;
  description: string;
  accent: string;
}

export interface ExamCategorySummary extends ExamCategoryMeta {
  count: number;
  theoryCount: number;
}

export interface ExamChapterMeta {
  id: ExamChapterId;
  label: string;
  shortLabel: string;
  bankType: ExamBankType;
  category: ExamCategoryId;
  order: number;
}

export interface ExamChapterSummary extends ExamChapterMeta {
  count: number;
}

export interface ExamBlueprint {
  id: ExamLevelId;
  title: string;
  shortTitle: string;
  badge: string;
  subtitle: string;
  bankType: ExamBankType;
  questionCount: number;
  durationMinutes: number;
  totalScore: number;
  passScore: number;
  pointsPerQuestion: number;
  categoryQuotas: Partial<Record<ExamCategoryId, number>>;
  notes: string[];
}

export interface ExamAuditStats {
  rawTotal: number;
  cleanedImportedTotal: number;
  handcraftedTotal: number;
  dedupedCount: number;
  conflictCount: number;
  rejectedTotal: number;
  rejectedReasons: Record<string, number>;
  bySource: Record<string, number>;
}

export interface ExamSummaryPayload {
  version: string;
  basis: string[];
  disclaimer: string;
  totalQuestions: number;
  theoryCount: number;
  oralCount: number;
  legacyCount: number;
  categories: ExamCategorySummary[];
  chapters: ExamChapterSummary[];
  blueprints: ExamBlueprint[];
  auditStats: ExamAuditStats;
}

export interface ExamBankPayload extends ExamSummaryPayload {
  questions: ExamQuestion[];
}

export interface CategoryBreakdownItem {
  categoryId: ExamCategoryId;
  total: number;
  correct: number;
  wrong: number;
  unanswered: number;
  accuracy: number;
}

export interface ExamGradeReport {
  correctCount: number;
  wrongCount: number;
  unansweredCount: number;
  score: number;
  totalScore: number;
  passScore: number;
  passed: boolean;
  elapsedSeconds: number;
  categoryBreakdown: CategoryBreakdownItem[];
  weakestCategory: ExamCategoryId | null;
}

export interface ExamAttemptRecord {
  id: string;
  levelId: ExamLevelId;
  levelTitle: string;
  score: number;
  totalScore: number;
  passScore: number;
  passed: boolean;
  correctCount: number;
  wrongCount: number;
  unansweredCount: number;
  elapsedSeconds: number;
  completedAt: string;
  weakestCategoryId: ExamCategoryId | null;
  categoryBreakdown: CategoryBreakdownItem[];
}

export interface CategoryProgressStat {
  answered: number;
  correct: number;
}

export interface ExamProgressState {
  version: 1;
  wrongIds: string[];
  favoriteIds: string[];
  attemptedIds?: string[];
  correctIds?: string[];
  categoryStats: Record<ExamCategoryId, CategoryProgressStat>;
  chapterStats?: Partial<Record<ExamChapterId, CategoryProgressStat>>;
  bestScoreByLevel: Partial<Record<ExamLevelId, number>>;
  history: ExamAttemptRecord[];
}

export const ALL_EXAM_CATEGORIES: ExamCategoryId[] = [
  'regulations',
  'systems',
  'aerodynamics',
  'meteorology',
  'mission',
  'emergency',
  'pedagogy',
];

export const ALL_EXAM_LEVELS: ExamLevelId[] = ['vlos', 'bvlos', 'instructor', 'oral'];

export const DIFFICULTY_LABELS: Record<ExamDifficulty, string> = {
  basic: '基础',
  intermediate: '进阶',
  advanced: '高难',
};
