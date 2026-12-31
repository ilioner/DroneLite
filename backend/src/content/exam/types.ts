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

export interface ExamOption {
  id: ExamOptionId;
  text: string;
}

export interface ExamQuestion {
  id: string;
  bankType?: ExamBankType;
  category: ExamCategoryId;
  chapterId?: ExamChapterId;
  chapterLabel?: string;
  difficulty: ExamDifficulty;
  levels: ExamLevelId[];
  stem: string;
  options: ExamOption[];
  correctOptionId: ExamOptionId;
  explanation: string;
  reference: string;
  sourceLabel?: string;
  isLegacyRegulation?: boolean;
}

export interface NormalizedExamQuestion extends ExamQuestion {
  bankType: ExamBankType;
  chapterId: ExamChapterId;
  chapterLabel: string;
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

export interface ExamChapterMeta {
  id: ExamChapterId;
  label: string;
  shortLabel: string;
  bankType: ExamBankType;
  category: ExamCategoryId;
  order: number;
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

export const EXAM_CATEGORIES: ExamCategoryMeta[] = [
  {
    id: 'regulations',
    label: '法规与空域',
    shortLabel: '法规空域',
    description: '空域、手册、暂行条例与 CCAR-92',
    accent: '#38bdf8',
  },
  {
    id: 'systems',
    label: '系统与多旋翼',
    shortLabel: '系统多旋翼',
    description: '飞控、导航、动力与电池',
    accent: '#22d3ee',
  },
  {
    id: 'aerodynamics',
    label: '飞行原理',
    shortLabel: '飞行原理',
    description: '升阻力、失速、地效与涡环',
    accent: '#60a5fa',
  },
  {
    id: 'meteorology',
    label: '航空气象',
    shortLabel: '航空气象',
    description: '标准大气、风切变与低能见度',
    accent: '#2dd4bf',
  },
  {
    id: 'mission',
    label: '任务规划',
    shortLabel: '任务规划',
    description: '航线、载荷、重叠率与 GSD',
    accent: '#a78bfa',
  },
  {
    id: 'emergency',
    label: '操纵与应急',
    shortLabel: '操纵应急',
    description: '检查单、起降、失联与故障',
    accent: '#f59e0b',
  },
  {
    id: 'pedagogy',
    label: '教学与教员',
    shortLabel: '教学规范',
    description: '教学法、带飞与风险评估',
    accent: '#fb7185',
  },
];

export const EXAM_CHAPTERS: ExamChapterMeta[] = [
  { id: 'overview', label: '第一章 无人机概述', shortLabel: '概述', bankType: 'theory', category: 'systems', order: 1 },
  { id: 'airspace', label: '第二章 空域与航图', shortLabel: '空域', bankType: 'theory', category: 'regulations', order: 2 },
  { id: 'manual', label: '第三章 飞行手册', shortLabel: '手册', bankType: 'theory', category: 'regulations', order: 3 },
  { id: 'law', label: '第四章 法律法规', shortLabel: '法规', bankType: 'theory', category: 'regulations', order: 4 },
  { id: 'systems', label: '第五章 系统组成', shortLabel: '系统', bankType: 'theory', category: 'systems', order: 5 },
  { id: 'mission', label: '第六章 任务规划', shortLabel: '规划', bankType: 'theory', category: 'mission', order: 6 },
  { id: 'multirotor', label: '第七章 多旋翼综合', shortLabel: '多旋翼', bankType: 'theory', category: 'systems', order: 7 },
  { id: 'meteorology', label: '第八章 航空气象', shortLabel: '气象', bankType: 'theory', category: 'meteorology', order: 8 },
  { id: 'aerodynamics', label: '第九章 飞行原理', shortLabel: '原理', bankType: 'theory', category: 'aerodynamics', order: 9 },
  { id: 'operations', label: '第十章 起降操纵', shortLabel: '操纵', bankType: 'theory', category: 'emergency', order: 10 },
  { id: 'pedagogy', label: '教学法与教员规范', shortLabel: '教学法', bankType: 'theory', category: 'pedagogy', order: 11 },
  { id: 'oral', label: '综合问答（实践机考）', shortLabel: '综合问答', bankType: 'oral', category: 'emergency', order: 12 },
];

export const EXAM_BLUEPRINTS: ExamBlueprint[] = [
  {
    id: 'vlos',
    title: '视距内驾驶员（VLOS）',
    shortTitle: '视距内',
    badge: '100 题 · 70 分及格',
    subtitle: '半径 ≤ 500m，真高 ≤ 120m',
    bankType: 'theory',
    questionCount: 100,
    durationMinutes: 120,
    totalScore: 100,
    passScore: 70,
    pointsPerQuestion: 1,
    categoryQuotas: {
      regulations: 42,
      systems: 17,
      aerodynamics: 13,
      meteorology: 12,
      mission: 6,
      emergency: 10,
    },
    notes: ['100 题 / 120 分钟 / 70 分及格'],
  },
  {
    id: 'bvlos',
    title: '超视距驾驶员（BVLOS）',
    shortTitle: '超视距',
    badge: '100 题 · 80 分及格',
    subtitle: '含地面站与航线规划考点',
    bankType: 'theory',
    questionCount: 100,
    durationMinutes: 120,
    totalScore: 100,
    passScore: 80,
    pointsPerQuestion: 1,
    categoryQuotas: {
      regulations: 40,
      systems: 16,
      aerodynamics: 12,
      meteorology: 11,
      mission: 11,
      emergency: 10,
    },
    notes: ['100 题 / 120 分钟 / 80 分及格'],
  },
  {
    id: 'instructor',
    title: '无人机教员（Instructor）',
    shortTitle: '教员',
    badge: '40 题 · 80 分及格',
    subtitle: '含教学法与法规安全考点',
    bankType: 'theory',
    questionCount: 40,
    durationMinutes: 60,
    totalScore: 100,
    passScore: 80,
    pointsPerQuestion: 2.5,
    categoryQuotas: {
      pedagogy: 16,
      regulations: 10,
      aerodynamics: 4,
      meteorology: 3,
      systems: 3,
      emergency: 4,
    },
    notes: ['40 题 / 每题 2.5 分 / 60 分钟 / 80 分及格'],
  },
  {
    id: 'oral',
    title: '实践综合问答',
    shortTitle: '综合问答',
    badge: '10 题 · 7 分及格',
    subtitle: '456 题独立问答池',
    bankType: 'oral',
    questionCount: 10,
    durationMinutes: 20,
    totalScore: 10,
    passScore: 7,
    pointsPerQuestion: 1,
    categoryQuotas: {
      emergency: 10,
    },
    notes: ['10 题 / 20 分钟 / 7 分及格'],
  },
];

export const EXAM_STANDARD_INFO = {
  version: '2026.12.2',
  basis: [
    '《无人驾驶航空器飞行管理暂行条例》（国务院、中央军委令第 761 号，2024-01-01）',
    '《民用无人驾驶航空器运行安全管理规则》（CCAR-92，2024-01-01）',
    'CAAC 民用无人驾驶航空器操控员执照理论及综合问答考纲',
  ],
  disclaimer:
    '非官方闭卷原题库，仅供教学与备考自测；标“旧规”的题目请对照 2024《暂行条例》与 CCAR-92。',
};
