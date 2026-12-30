import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@emotion/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import HomePage from './HomePage';
import { theme } from '@/themes/theme';

function renderHome() {
  return render(
    <MemoryRouter initialEntries={['/']} future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ThemeProvider theme={theme}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/structure" element={<div>结构认知目标页</div>} />
          <Route path="/circuit" element={<div>电路连接目标页</div>} />
          <Route path="/scenarios" element={<div>场景大厅目标页</div>} />
        </Routes>
      </ThemeProvider>
    </MemoryRouter>
  );
}

describe('HomePage', () => {
  it('renders the streamlined hangar lobby with 3D nine-grid and clickable learning path', () => {
    renderHome();

    expect(screen.getByText('三维实验舱九宫格')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '开始实训' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '探索应用场景' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '进入综合场景舱' })).toBeInTheDocument();

    const pathSection = screen.getByRole('region', { name: '推荐实训路径' });
    const stepButtons = within(pathSection).getAllByRole('button');
    expect(stepButtons).toHaveLength(5);
    expect(within(pathSection).getByText('结构认知')).toBeInTheDocument();
    expect(within(pathSection).getByText('飞行仿真')).toBeInTheDocument();

    expect(screen.queryByText('推荐训练')).not.toBeInTheDocument();
    expect(screen.queryByText('建议起步模块')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '进入场景大厅' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /登录/ })).not.toBeInTheDocument();
  });

  it('navigates directly from learning path steps', async () => {
    const user = userEvent.setup();
    renderHome();

    const pathSection = screen.getByRole('region', { name: '推荐实训路径' });
    await user.click(within(pathSection).getByRole('button', { name: /电路连接/ }));

    expect(await screen.findByText('电路连接目标页')).toBeInTheDocument();
  });
});
