import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@emotion/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import ExamPage from '@/pages/ExamPage';
import { EXAM_PROGRESS_STORAGE_KEY } from '@/components/exam/engine';
import type { ExamBankPayload } from '@/components/exam/types';
import { theme } from '@/themes/theme';

const mockBank: ExamBankPayload = {
  version: '2026.12.2',
  basis: ['《无人驾驶航空器飞行管理暂行条例》（2024-01-01）'],
  disclaimer: '非官方闭卷原题库，仅供教学与备考自测。',
  totalQuestions: 2,
  theoryCount: 1,
  oralCount: 1,
  legacyCount: 1,
  categories: [
    {
      id: 'regulations',
      label: '法规与空域',
      shortLabel: '法规空域',
      description: '空域、手册、暂行条例与 CCAR-92',
      accent: '#38bdf8',
      count: 1,
      theoryCount: 1,
    },
    {
      id: 'emergency',
      label: '操纵与应急',
      shortLabel: '操纵应急',
      description: '检查单、起降与综合问答',
      accent: '#f59e0b',
      count: 1,
      theoryCount: 0,
    },
  ],
  chapters: [
    {
      id: 'law',
      label: '第四章 法律法规',
      shortLabel: '法规',
      bankType: 'theory',
      category: 'regulations',
      order: 4,
      count: 1,
    },
    {
      id: 'oral',
      label: '综合问答（实践机考）',
      shortLabel: '综合问答',
      bankType: 'oral',
      category: 'emergency',
      order: 12,
      count: 1,
    },
  ],
  blueprints: [
    {
      id: 'oral',
      title: '实践综合问答',
      shortTitle: '综合问答',
      badge: '1 题 · 1 分及格',
      subtitle: '独立综合问答池',
      bankType: 'oral',
      questionCount: 1,
      durationMinutes: 20,
      totalScore: 1,
      passScore: 1,
      pointsPerQuestion: 1,
      categoryQuotas: {
        emergency: 1,
      },
      notes: ['1 题 / 20 分钟 / 1 分及格'],
    },
  ],
  auditStats: {
    rawTotal: 4816,
    cleanedImportedTotal: 2497,
    handcraftedTotal: 158,
    dedupedCount: 2256,
    conflictCount: 76,
    rejectedTotal: 63,
    rejectedReasons: { missing_or_invalid_answer: 10 },
    bySource: { '原创 · 2024 暂行条例/CCAR-92': 158 },
  },
  questions: [
    {
      id: 'reg-001',
      bankType: 'theory',
      category: 'regulations',
      chapterId: 'law',
      chapterLabel: '第四章 法律法规',
      difficulty: 'basic',
      levels: ['vlos'],
      stem: '轻型民用无人驾驶航空器在适飞空域的真高上限是多少？',
      options: [
        { id: 'A', text: '50 米' },
        { id: 'B', text: '120 米' },
        { id: 'C', text: '300 米' },
      ],
      correctOptionId: 'B',
      explanation: '根据现行暂行条例规定，适飞空域真高不超过 120 米。',
      reference: '《无人驾驶航空器飞行管理暂行条例》第十九条',
      sourceLabel: '整理题库 · 第四章 法律法规',
      isLegacyRegulation: true,
    },
    {
      id: 'oral-001',
      bankType: 'oral',
      category: 'emergency',
      chapterId: 'oral',
      chapterLabel: '综合问答（实践机考）',
      difficulty: 'basic',
      levels: ['oral'],
      stem: '锂聚合物电池出现明显鼓包时应如何处置？',
      options: [
        { id: 'A', text: '立即停用并安全报废' },
        { id: 'B', text: '压平后继续飞行' },
        { id: 'C', text: '针刺放气继续使用' },
      ],
      correctOptionId: 'A',
      explanation: '鼓包意味着电芯内部产气老化，存在热失控起火风险，应立即停用并合规处置。',
      reference: '综合问答 · 机考题库',
      sourceLabel: '综合问答 · 机考题库',
      isLegacyRegulation: false,
    },
  ],
};

function renderExamPage(initialEntry = '/exam') {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <ThemeProvider theme={theme}>
        <MemoryRouter
          initialEntries={[initialEntry]}
          future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
        >
          <Routes>
            <Route path="/" element={<div>实训中心主页</div>} />
            <Route path="/exam" element={<ExamPage />} />
            <Route path="/flight" element={<div>飞行仿真实验舱</div>} />
          </Routes>
        </MemoryRouter>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

describe('ExamPage', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ success: true, data: mockBank }),
      })
    );
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('renders study roadmap by default, navigates to lookup search, and records chapter progress', async () => {
    const user = userEvent.setup();
    renderExamPage();

    expect(await screen.findByText('无人机考证题库')).toBeInTheDocument();
    expect(screen.getByText('备考路径与知识掌握地图')).toBeInTheDocument();

    // 切到查题与考纲 Tab 搜索
    await user.click(screen.getByRole('tab', { name: '查题与考纲' }));
    const searchInput = screen.getByLabelText('搜索题库');
    await user.type(searchInput, '鼓包');
    expect(await screen.findByText(/锂聚合物电池出现明显鼓包/)).toBeInTheDocument();

    // 切回备考地图，点击章节节点进入 3 选项练习（含旧规提示）
    await user.click(screen.getByRole('tab', { name: '备考地图' }));
    await user.click(screen.getByRole('button', { name: /第四章 法律法规/ }));
    expect(await screen.findByText(/适飞空域的真高上限是多少/)).toBeInTheDocument();
    expect(screen.getAllByRole('radio')).toHaveLength(3);

    await user.click(screen.getByRole('radio', { name: /50 米/ }));
    expect(await screen.findByText(/回答有误，正确答案：B/)).toBeInTheDocument();
    expect(screen.getByText(/旧规题，现行标准以/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '收藏' }));
    const stored = JSON.parse(window.localStorage.getItem(EXAM_PROGRESS_STORAGE_KEY) ?? '{}');
    expect(stored.wrongIds).toContain('reg-001');
    expect(stored.favoriteIds).toContain('reg-001');
    expect(stored.attemptedIds).toContain('reg-001');
    expect(stored.chapterStats.law).toEqual({ answered: 1, correct: 0 });
  });

  it('supports deep links to mock tab and runs oral mock exam to pass report', async () => {
    const user = userEvent.setup();
    renderExamPage('/exam?tab=mock&level=oral');

    await screen.findByText('无人机考证题库');
    expect(screen.getByRole('tab', { name: '全真模考' })).toHaveAttribute('aria-selected', 'true');

    await user.click(screen.getByRole('button', { name: '开始模考' }));
    expect(await screen.findByLabelText('考试倒计时')).toBeInTheDocument();
    expect(screen.getByText(/锂聚合物电池出现明显鼓包/)).toBeInTheDocument();

    await user.click(screen.getByRole('radio', { name: /立即停用并安全报废/ }));
    expect(screen.queryByText(/回答正确/)).not.toBeInTheDocument();

    const sheet = screen.getByLabelText('答题卡');
    await user.click(within(sheet).getByRole('button', { name: '交卷' }));

    expect(await screen.findByText('通过')).toBeInTheDocument();
    const scoreLine = screen.getByText(/\/ 1 分（及格线 1 分）/);
    expect(scoreLine.parentElement).toHaveTextContent('1/ 1 分');
  });

  it('jumps from study map stage directly to linked 3D training cabin', async () => {
    const user = userEvent.setup();
    renderExamPage();

    await screen.findByText('备考路径与知识掌握地图');
    await user.click(screen.getByRole('button', { name: /3D 飞行仿真/ }));

    expect(await screen.findByText('飞行仿真实验舱')).toBeInTheDocument();
  });

  it('navigates cleanly back to home from the exam breadcrumb', async () => {
    const user = userEvent.setup();
    renderExamPage();

    await screen.findByText('无人机考证题库');
    await user.click(screen.getByRole('button', { name: '首页' }));

    expect(await screen.findByText('实训中心主页')).toBeInTheDocument();
  });
});
