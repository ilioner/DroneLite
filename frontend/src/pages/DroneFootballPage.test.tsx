import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ThemeProvider } from '@emotion/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import DroneFootballPage from './DroneFootballPage';
import { theme } from '@/themes/theme';

vi.mock('@/components/scenarios/football/SoccerScene3D', () => ({
  SoccerScene3D: () => <div data-testid="soccer-scene" />,
}));

function renderPage() {
  return render(
    <MemoryRouter>
      <ThemeProvider theme={theme}>
        <DroneFootballPage />
      </ThemeProvider>
    </MemoryRouter>
  );
}

describe('DroneFootballPage', () => {
  it('opens on the FIDA D-40 briefing dialog with format, team size, AI, and role controls', () => {
    renderPage();
    expect(screen.getByRole('heading', { name: '无人机足球 · FIDA D-40' })).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: '无人机足球 · FIDA D-40 赛前设置' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /正式三局两胜/ })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /5v5 官方满编/ })).toBeInTheDocument();
    expect(screen.getByTestId('soccer-scene')).toBeInTheDocument();
  });

  it('opens the official rules handbook and starts a match into the live scoreboard HUD', async () => {
    const user = userEvent.setup();
    renderPage();

    await user.click(screen.getByRole('button', { name: '查看比赛规程' }));
    expect(screen.getByRole('dialog', { name: 'FIDA Class 40 / FAI F9A-A 竞赛规程' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '我已了解' }));

    await user.click(screen.getByRole('button', { name: /开始比赛/ }));
    expect(screen.getByLabelText('实时比分牌')).toBeInTheDocument();
    expect(screen.getByLabelText('实时战术雷达')).toBeInTheDocument();
    expect(screen.getByLabelText('操控面板')).toBeInTheDocument();
  });
});
