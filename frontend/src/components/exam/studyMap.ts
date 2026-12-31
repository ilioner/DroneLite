import type {
  ExamBankPayload,
  ExamChapterId,
  ExamLevelId,
  ExamProgressState,
} from './types';

export interface LabCabinLink {
  label: string;
  path: string;
}

export interface StudyStageDefinition {
  id: string;
  step: string;
  title: string;
  chapters: ExamChapterId[];
  targetAccuracy: number;
  labLinks: LabCabinLink[];
  kind: 'chapters' | 'mock';
}

export const STUDY_STAGES: StudyStageDefinition[] = [
  {
    id: 'stage-law',
    step: '01',
    title: '法规与空域',
    chapters: ['airspace', 'manual', 'law'],
    targetAccuracy: 80,
    labLinks: [],
    kind: 'chapters',
  },
  {
    id: 'stage-hardware',
    step: '02',
    title: '系统与原理',
    chapters: ['overview', 'systems', 'multirotor', 'aerodynamics'],
    targetAccuracy: 75,
    labLinks: [
      { label: '结构认知', path: '/structure' },
      { label: '电路连接', path: '/circuit' },
      { label: '装配实训', path: '/assembly' },
    ],
    kind: 'chapters',
  },
  {
    id: 'stage-mission',
    step: '03',
    title: '气象与规划',
    chapters: ['meteorology', 'mission'],
    targetAccuracy: 75,
    labLinks: [
      { label: '植保模拟', path: '/scenarios/crop-protection' },
      { label: '无人机测绘', path: '/scenarios/surveying' },
    ],
    kind: 'chapters',
  },
  {
    id: 'stage-ops',
    step: '04',
    title: '操纵与问答',
    chapters: ['operations', 'oral'],
    targetAccuracy: 80,
    labLinks: [
      { label: '故障诊断', path: '/fault' },
      { label: '飞行仿真', path: '/flight' },
    ],
    kind: 'chapters',
  },
  {
    id: 'stage-mock',
    step: '05',
    title: '模考冲刺',
    chapters: ['pedagogy'],
    targetAccuracy: 80,
    labLinks: [],
    kind: 'mock',
  },
];

export const CHAPTER_LAB_LINKS: Partial<Record<ExamChapterId, LabCabinLink>> = {
  overview: { label: '结构认知', path: '/structure' },
  systems: { label: '电路连接', path: '/circuit' },
  multirotor: { label: '装配实训', path: '/assembly' },
  mission: { label: '无人机测绘', path: '/scenarios/surveying' },
  operations: { label: '飞行仿真', path: '/flight' },
  oral: { label: '故障诊断', path: '/fault' },
};

export type MasteryStatus = 'idle' | 'weak' | 'learning' | 'mastered';

export interface ChapterMasteryNode {
  chapterId: ExamChapterId;
  label: string;
  shortLabel: string;
  totalQuestions: number;
  attemptedCount: number;
  correctUniqueCount: number;
  answeredCount: number;
  accuracy: number | null;
  coverage: number;
  status: MasteryStatus;
  labLink?: LabCabinLink;
}

export interface StageProgressNode {
  stage: StudyStageDefinition;
  chapters: ChapterMasteryNode[];
  answeredCount: number;
  attemptedCount: number;
  totalQuestions: number;
  coverage: number;
  accuracy: number | null;
  status: MasteryStatus;
}

export interface RecommendedAction {
  kind: 'chapter' | 'wrong' | 'mock';
  label: string;
  chapterId?: ExamChapterId;
  levelId?: ExamLevelId;
  detail: string;
}

export function classifyMastery(
  attemptedCount: number,
  accuracy: number | null,
  targetAccuracy: number
): MasteryStatus {
  if (attemptedCount === 0 || accuracy === null) return 'idle';
  if (accuracy < 60) return 'weak';
  if (accuracy >= targetAccuracy && attemptedCount >= 5) return 'mastered';
  return 'learning';
}

export function computeStudyRoadmap(
  bank: ExamBankPayload,
  progress: ExamProgressState,
  selectedLevelId: ExamLevelId
): {
  stages: StageProgressNode[];
  totalAttempted: number;
  totalCoverage: number;
  overallAccuracy: number | null;
  recommendation: RecommendedAction;
} {
  const attemptedSet = new Set(progress.attemptedIds ?? []);
  const correctSet = new Set(progress.correctIds ?? []);

  const chapterTotals = new Map<ExamChapterId, { total: number; attempted: number; correctUnique: number }>();
  for (const ch of bank.chapters) {
    chapterTotals.set(ch.id, { total: 0, attempted: 0, correctUnique: 0 });
  }
  for (const q of bank.questions) {
    const bucket = chapterTotals.get(q.chapterId);
    if (!bucket) continue;
    bucket.total += 1;
    if (attemptedSet.has(q.id)) bucket.attempted += 1;
    if (correctSet.has(q.id)) bucket.correctUnique += 1;
  }

  const chapterMetaMap = new Map(bank.chapters.map((ch) => [ch.id, ch]));

  const stages: StageProgressNode[] = STUDY_STAGES.map((stage) => {
    const activeChapters =
      stage.id === 'stage-mock' && selectedLevelId !== 'instructor'
        ? []
        : stage.chapters.filter((cid) => chapterMetaMap.has(cid));

    const chapterNodes: ChapterMasteryNode[] = activeChapters.map((cid) => {
      const meta = chapterMetaMap.get(cid)!;
      const counts = chapterTotals.get(cid) ?? { total: meta.count, attempted: 0, correctUnique: 0 };
      const stat = progress.chapterStats?.[cid] ?? { answered: 0, correct: 0 };
      const accuracy =
        stat.answered > 0
          ? Math.round((stat.correct / stat.answered) * 100)
          : counts.attempted > 0
            ? Math.round((counts.correctUnique / counts.attempted) * 100)
            : null;
      const coverage = counts.total > 0 ? Math.round((counts.attempted / counts.total) * 100) : 0;
      return {
        chapterId: cid,
        label: meta.label,
        shortLabel: meta.shortLabel,
        totalQuestions: counts.total,
        attemptedCount: counts.attempted,
        correctUniqueCount: counts.correctUnique,
        answeredCount: stat.answered,
        accuracy,
        coverage,
        status: classifyMastery(counts.attempted, accuracy, stage.targetAccuracy),
        labLink: CHAPTER_LAB_LINKS[cid],
      };
    });

    if (stage.kind === 'mock') {
      const best = progress.bestScoreByLevel[selectedLevelId];
      const bp = bank.blueprints.find((item) => item.id === selectedLevelId) ?? bank.blueprints[0];
      const passRate = best !== undefined && bp.totalScore > 0 ? Math.round((best / bp.totalScore) * 100) : null;
      const passed = best !== undefined && best >= bp.passScore;
      const status: MasteryStatus =
        best === undefined ? 'idle' : passed ? 'mastered' : passRate !== null && passRate < 60 ? 'weak' : 'learning';

      const extraTotal = chapterNodes.reduce((s, c) => s + c.totalQuestions, 0);
      const extraAttempted = chapterNodes.reduce((s, c) => s + c.attemptedCount, 0);
      const extraAnswered = chapterNodes.reduce((s, c) => s + c.answeredCount, 0);

      return {
        stage,
        chapters: chapterNodes,
        answeredCount: extraAnswered,
        attemptedCount: extraAttempted,
        totalQuestions: extraTotal,
        coverage: passed ? 100 : best !== undefined ? 50 : 0,
        accuracy: passRate,
        status,
      };
    }

    const totalQuestions = chapterNodes.reduce((s, c) => s + c.totalQuestions, 0);
    const attemptedCount = chapterNodes.reduce((s, c) => s + c.attemptedCount, 0);
    const answeredCount = chapterNodes.reduce((s, c) => s + c.answeredCount, 0);
    const weightedCorrect = chapterNodes.reduce((s, c) => {
      const stat = progress.chapterStats?.[c.chapterId];
      return s + (stat?.correct ?? c.correctUniqueCount);
    }, 0);
    const weightedTotal = chapterNodes.reduce((s, c) => {
      const stat = progress.chapterStats?.[c.chapterId];
      return s + (stat?.answered ?? c.attemptedCount);
    }, 0);
    const accuracy = weightedTotal > 0 ? Math.round((weightedCorrect / weightedTotal) * 100) : null;
    const coverage = totalQuestions > 0 ? Math.round((attemptedCount / totalQuestions) * 100) : 0;

    return {
      stage,
      chapters: chapterNodes,
      answeredCount,
      attemptedCount,
      totalQuestions,
      coverage,
      accuracy,
      status: classifyMastery(attemptedCount, accuracy, stage.targetAccuracy),
    };
  });

  const totalAttempted = attemptedSet.size;
  const totalCoverage =
    bank.totalQuestions > 0 ? Math.round((totalAttempted / bank.totalQuestions) * 100) : 0;
  const totalAnswered = Object.values(progress.categoryStats).reduce((s, c) => s + c.answered, 0);
  const totalCorrect = Object.values(progress.categoryStats).reduce((s, c) => s + c.correct, 0);
  const overallAccuracy = totalAnswered > 0 ? Math.round((totalCorrect / totalAnswered) * 100) : null;

  // Deterministic next-step recommendation
  let recommendation: RecommendedAction;
  const allNodes = stages.flatMap((s) => s.chapters);
  const weakNode = allNodes.find((n) => n.status === 'weak');
  if (progress.wrongIds.length >= 5) {
    recommendation = {
      kind: 'wrong',
      label: `复练错题 (${progress.wrongIds.length})`,
      detail: '先清错题，再进模考',
    };
  } else if (weakNode) {
    recommendation = {
      kind: 'chapter',
      label: `补强：${weakNode.label}`,
      chapterId: weakNode.chapterId,
      detail: `当前正确率 ${weakNode.accuracy ?? 0}%`,
    };
  } else {
    const firstIdle = allNodes.find((n) => n.status === 'idle');
    if (firstIdle) {
      recommendation = {
        kind: 'chapter',
        label: `继续：${firstIdle.label}`,
        chapterId: firstIdle.chapterId,
        detail: `${firstIdle.totalQuestions} 题`,
      };
    } else {
      const bp = bank.blueprints.find((b) => b.id === selectedLevelId) ?? bank.blueprints[0];
      recommendation = {
        kind: 'mock',
        label: `开始${bp.shortTitle}模考`,
        levelId: bp.id,
        detail: `${bp.questionCount} 题 · ${bp.passScore} 分及格`,
      };
    }
  }

  return {
    stages,
    totalAttempted,
    totalCoverage,
    overallAccuracy,
    recommendation,
  };
}
