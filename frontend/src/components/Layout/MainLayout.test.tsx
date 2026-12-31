import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { ThemeProvider } from '@emotion/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import MainLayout from './MainLayout';
import { TrainingHeader } from '@/components/workbench';
import { theme } from '@/themes/theme';

function renderLayout(path = '/structure') {
  return render(
    <ThemeProvider theme={theme}>
      <MemoryRouter initialEntries={[path]} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <Routes>
          <Route element={<MainLayout />}>
            <Route index element={<div>实训中心内容</div>} />
            <Route path="/scenarios" element={<div>场景模拟大厅</div>} />
            <Route path="/scenarios/crop-protection" element={<div>植保模拟内容</div>} />
            <Route
              path="/structure"
              element={
                <>
                  <TrainingHeader eyebrow="实训模块 / 结构认知" title="从整机构型到系统协同" meta="课程元信息" />
                  <div>结构训练内容</div>
                </>
              }
            />
          </Route>
        </Routes>
      </MemoryRouter>
    </ThemeProvider>
  );
}

describe('MainLayout', () => {
  it('merges the training title into the application header without matrix launcher or account controls', async () => {
    renderLayout('/structure');

    const banner = screen.getByRole('banner');
    expect(await within(banner).findByRole('heading', { name: '从整机构型到系统协同' })).toBeInTheDocument();
    expect(within(banner).getByRole('button', { name: '返回主页' })).toBeInTheDocument();
    expect(within(banner).queryByLabelText('打开主导航')).not.toBeInTheDocument();
    expect(within(banner).queryByText('实验舱矩阵')).not.toBeInTheDocument();
    expect(within(banner).queryByText('部件拆解与系统理解')).not.toBeInTheDocument();
    expect(within(banner).queryByRole('button', { name: /登录|退出/ })).not.toBeInTheDocument();
    expect(within(screen.getByRole('main')).queryByRole('heading', { name: '从整机构型到系统协同' })).not.toBeInTheDocument();
  });

  it('keeps the standard application header on the home page with exam bank entry', () => {
    renderLayout('/');

    const banner = screen.getByRole('banner');
    expect(within(banner).getByText('实训中心')).toBeInTheDocument();
    expect(within(banner).getByText('选择模块并进入三维仿真实训')).toBeInTheDocument();
    expect(within(banner).getByRole('button', { name: '进入考证题库' })).toBeInTheDocument();
    expect(within(banner).queryByRole('button', { name: '返回主页' })).not.toBeInTheDocument();
    expect(within(banner).queryByLabelText('打开主导航')).not.toBeInTheDocument();
    expect(within(banner).queryByText('实验舱矩阵')).not.toBeInTheDocument();
  });

  it('shows a home return button on the scenarios lobby without the matrix launcher', () => {
    renderLayout('/scenarios');

    const banner = screen.getByRole('banner');
    expect(within(banner).getByText('场景模拟')).toBeInTheDocument();
    expect(within(banner).getByRole('button', { name: '返回主页' })).toBeInTheDocument();
    expect(within(banner).queryByLabelText('打开主导航')).not.toBeInTheDocument();
    expect(within(banner).queryByText('实验舱矩阵')).not.toBeInTheDocument();
  });

  it('shows a scenario return button on sub-scenario pages without the matrix launcher', () => {
    renderLayout('/scenarios/crop-protection');

    const banner = screen.getByRole('banner');
    expect(within(banner).getByRole('button', { name: '返回场景列表' })).toBeInTheDocument();
    expect(within(banner).queryByLabelText('打开主导航')).not.toBeInTheDocument();
    expect(within(banner).queryByText('实验舱矩阵')).not.toBeInTheDocument();
  });
});
