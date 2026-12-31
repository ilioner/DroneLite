import request from 'supertest';
import { describe, expect, it } from 'vitest';
import app from '../app.js';
import {
  EXAM_BLUEPRINTS,
  EXAM_CATEGORIES,
  EXAM_CHAPTERS,
  buildCategoryCounts,
  examBank,
  examQuestions,
  examSummary,
} from '../content/exam/index.js';

describe('CAAC exam question bank integrity', () => {
  it('contains 2655 cleaned, well-formed questions with valid options and classifications', () => {
    expect(examQuestions.length).toBe(2655);
    expect(examSummary.theoryCount).toBe(2199);
    expect(examSummary.oralCount).toBe(456);
    expect(examSummary.theoryCount + examSummary.oralCount).toBe(examQuestions.length);

    const validCategories = new Set(EXAM_CATEGORIES.map((item) => item.id));
    const validChapters = new Set(EXAM_CHAPTERS.map((item) => item.id));
    const validLevels = new Set(EXAM_BLUEPRINTS.map((item) => item.id));
    const ids = new Set<string>();

    for (const q of examQuestions) {
      expect(ids.has(q.id), `duplicate id: ${q.id}`).toBe(false);
      ids.add(q.id);

      expect(validCategories.has(q.category), `invalid category on ${q.id}`).toBe(true);
      expect(validChapters.has(q.chapterId), `invalid chapter on ${q.id}`).toBe(true);
      expect(['theory', 'oral']).toContain(q.bankType);
      expect(q.levels.length, `empty levels on ${q.id}`).toBeGreaterThan(0);
      for (const level of q.levels) {
        expect(validLevels.has(level), `invalid level ${level} on ${q.id}`).toBe(true);
      }

      expect(q.options.length, `bad option count on ${q.id}`).toBeGreaterThanOrEqual(2);
      expect(q.options.length, `bad option count on ${q.id}`).toBeLessThanOrEqual(4);
      const expectedIds = ['A', 'B', 'C', 'D'].slice(0, q.options.length);
      expect(q.options.map((opt) => opt.id)).toEqual(expectedIds);

      const optionTexts = new Set(q.options.map((opt) => opt.text.trim()));
      expect(optionTexts.size, `duplicate option text on ${q.id}`).toBe(q.options.length);
      for (const opt of q.options) {
        expect(opt.text.trim().length, `empty option ${opt.id} on ${q.id}`).toBeGreaterThan(0);
        expect(opt.text).not.toContain('正确答案');
      }

      expect(expectedIds).toContain(q.correctOptionId);
      expect(q.stem.trim().length, `empty stem on ${q.id}`).toBeGreaterThan(3);
      expect(q.explanation.trim().length, `empty explanation on ${q.id}`).toBeGreaterThan(6);
      expect(q.reference.trim().length, `empty reference on ${q.id}`).toBeGreaterThan(2);
      expect(q.sourceLabel.trim().length, `empty sourceLabel on ${q.id}`).toBeGreaterThan(2);
    }
  });

  it('satisfies exact CAAC/CCAR-92 blueprint quotas per bankType with and without legacy questions', () => {
    const nonLegacy = examQuestions.filter((q) => !q.isLegacyRegulation);

    const expectedSpecs: Record<
      string,
      {
        bankType: 'theory' | 'oral';
        questionCount: number;
        durationMinutes: number;
        totalScore: number;
        passScore: number;
        pointsPerQuestion: number;
      }
    > = {
      vlos: { bankType: 'theory', questionCount: 100, durationMinutes: 120, totalScore: 100, passScore: 70, pointsPerQuestion: 1 },
      bvlos: { bankType: 'theory', questionCount: 100, durationMinutes: 120, totalScore: 100, passScore: 80, pointsPerQuestion: 1 },
      instructor: { bankType: 'theory', questionCount: 40, durationMinutes: 60, totalScore: 100, passScore: 80, pointsPerQuestion: 2.5 },
      oral: { bankType: 'oral', questionCount: 10, durationMinutes: 20, totalScore: 10, passScore: 7, pointsPerQuestion: 1 },
    };

    expect(EXAM_BLUEPRINTS).toHaveLength(4);

    for (const bp of EXAM_BLUEPRINTS) {
      const spec = expectedSpecs[bp.id];
      expect(bp.bankType).toBe(spec.bankType);
      expect(bp.questionCount).toBe(spec.questionCount);
      expect(bp.durationMinutes).toBe(spec.durationMinutes);
      expect(bp.totalScore).toBe(spec.totalScore);
      expect(bp.passScore).toBe(spec.passScore);
      expect(bp.pointsPerQuestion).toBe(spec.pointsPerQuestion);
      expect(bp.questionCount * bp.pointsPerQuestion).toBe(bp.totalScore);

      const fullCounts = buildCategoryCounts(examQuestions, bp.bankType);
      const modernCounts = buildCategoryCounts(nonLegacy, bp.bankType);
      let quotaSum = 0;

      for (const [catId, quota] of Object.entries(bp.categoryQuotas)) {
        const q = quota ?? 0;
        expect(q).toBeGreaterThan(0);
        expect(fullCounts[catId as keyof typeof fullCounts]).toBeGreaterThanOrEqual(q);
        expect(modernCounts[catId as keyof typeof modernCounts]).toBeGreaterThanOrEqual(q);
        quotaSum += q;
      }

      expect(quotaSum).toBe(bp.questionCount);
    }
  });

  it('exposes exam summary, full bank, and filtered query endpoints cleanly', async () => {
    const summaryRes = await request(app).get('/api/exam/summary');
    expect(summaryRes.status).toBe(200);
    expect(summaryRes.body.success).toBe(true);
    expect(summaryRes.body.data.totalQuestions).toBe(examSummary.totalQuestions);
    expect(summaryRes.body.data.chapters).toHaveLength(EXAM_CHAPTERS.length);
    expect(summaryRes.body.data.categories).toHaveLength(EXAM_CATEGORIES.length);
    expect(summaryRes.body.data.auditStats.cleanedImportedTotal).toBe(2497);
    expect(summaryRes.body.data.questions).toBeUndefined();

    const bankRes = await request(app).get('/api/exam');
    expect(bankRes.status).toBe(200);
    expect(bankRes.body.data.questions).toHaveLength(examBank.questions.length);

    const oralRes = await request(app).get('/api/exam?bank=oral');
    expect(oralRes.status).toBe(200);
    expect(oralRes.body.data.questions).toHaveLength(456);
    expect(oralRes.body.data.questions.every((item: { bankType: string }) => item.bankType === 'oral')).toBe(true);

    const modernLawRes = await request(app).get('/api/exam?chapter=law&excludeLegacy=1');
    expect(modernLawRes.status).toBe(200);
    expect(modernLawRes.body.data.questions.length).toBeGreaterThan(0);
    expect(
      modernLawRes.body.data.questions.every(
        (item: { chapterId: string; isLegacyRegulation: boolean }) =>
          item.chapterId === 'law' && !item.isLegacyRegulation
      )
    ).toBe(true);

    const searchRes = await request(app).get('/api/exam?q=' + encodeURIComponent('地面效应'));
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data.questions.length).toBeGreaterThan(0);
  });
});
