import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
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
  it('opens the 3D nine-grid lab launcher and marks the active chamber', () => {
    renderLayout('/structure');

    const menu = screen.getByLabelText('打开主导航');
    fireEvent.click(menu);

    expect(menu).toHaveAttribute('aria-expanded', 'true');
    const navigation = screen.getByLabelText('主导航');
    expect(within(navigation).getByRole('link', { name: '结构认知' })).toHaveAttribute('aria-current', 'page');
    expect(within(navigation).getByRole('link', { name: '场景模拟' })).toBeInTheDocument();
    expect(within(navigation).getByLabelText('实训中心')).toHaveAttribute('title', '实训中心');
    expect(within(navigation).getAllByRole('link')).toHaveLength(9);
  });

  it('merges the training title into the application header without account controls', async () => {
    renderLayout();

    const banner = screen.getByRole('banner');
    expect(await within(banner).findByRole('heading', { name: '从整机构型到系统协同' })).toBeInTheDocument();
    expect(within(banner).queryByText('部件拆解与系统理解')).not.toBeInTheDocument();
    expect(within(banner).queryByRole('button', { name: /登录|退出/ })).not.toBeInTheDocument();
    expect(within(screen.getByRole('main')).queryByRole('heading', { name: '从整机构型到系统协同' })).not.toBeInTheDocument();
  });

  it('keeps the standard application header on ordinary pages', () => {
    renderLayout('/');

    const banner = screen.getByRole('banner');
    expect(within(banner).getByText('实训中心')).toBeInTheDocument();
    expect(within(banner).getByText('选择模块并进入三维仿真实训')).toBeInTheDocument();
  });

  it('opens and closes the nine-grid navigation overlay with Escape', () => {
    renderLayout();
    const menu = screen.getByLabelText('打开主导航');

    fireEvent.click(menu);
    expect(menu).toHaveAttribute('aria-expanded', 'true');

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(menu).toHaveAttribute('aria-expanded', 'false');
  });
});
