import { useEffect, useRef, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import styled from '@emotion/styled';
import Header from './Header';
import { LabGridMenu } from './LabGridMenu';
import { TrainingHeaderPortalContext } from './TrainingHeaderPortal';
import { isDarkLabCanvasRoute, isFullBleedLabRoute, isTrainingRoute } from './navigation';

const Shell = styled.div<{ $training: boolean; $labDark: boolean }>`
  min-height: 100dvh;
  display: grid;
  grid-template-areas:
    'header'
    'main';
  grid-template-columns: minmax(0, 1fr);
  grid-template-rows: ${({ theme, $training }) => ($training ? theme.sizes.trainingTopbar : theme.sizes.topbar)} minmax(0, 1fr);
  background: ${({ theme, $labDark }) => ($labDark ? theme.lab.canvas : theme.colors.canvas)};
  color: ${({ theme, $labDark }) => ($labDark ? theme.lab.text : theme.colors.text)};

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    grid-template-rows: auto minmax(0, 1fr);
  }
`;

const Main = styled.main<{ $fullBleed: boolean; $labDark: boolean }>`
  grid-area: main;
  min-width: 0;
  padding: ${({ theme, $fullBleed }) => ($fullBleed ? '0' : theme.spacing[5])};
  background: ${({ theme, $labDark }) =>
    $labDark
      ? `radial-gradient(circle at 72% 12%, rgba(34, 211, 238, 0.08), transparent 42%),
         radial-gradient(circle at 18% 82%, rgba(16, 185, 129, 0.06), transparent 44%),
         linear-gradient(${theme.lab.gridLine} 1px, transparent 1px),
         linear-gradient(90deg, ${theme.lab.gridLine} 1px, transparent 1px),
         ${theme.lab.canvas}`
      : 'transparent'};
  background-size: ${({ $labDark }) => ($labDark ? 'auto, auto, 40px 40px, 40px 40px, auto' : 'auto')};

  @media (max-width: ${({ theme }) => theme.breakpoints.mobile}) {
    padding: ${({ theme, $fullBleed }) => ($fullBleed ? '0' : theme.spacing[3])};
  }
`;

const Content = styled.div<{ $fullBleed: boolean }>`
  width: 100%;
  height: ${({ $fullBleed }) => ($fullBleed ? '100%' : 'auto')};
  max-width: ${({ theme, $fullBleed }) => ($fullBleed ? 'none' : theme.sizes.contentMax)};
  margin: ${({ $fullBleed }) => ($fullBleed ? '0' : '0 auto')};
`;

const SkipLink = styled.a`
  position: fixed;
  top: 8px;
  left: 8px;
  z-index: 100;
  padding: 10px 14px;
  border-radius: ${({ theme }) => theme.radii.sm};
  background: ${({ theme }) => theme.colors.surfaceInverse};
  color: ${({ theme }) => theme.colors.textInverse};
  transform: translateY(-160%);

  &:focus {
    transform: translateY(0);
  }
`;

const MainLayout = () => {
  const location = useLocation();
  const [navOverlayOpen, setNavOverlayOpen] = useState(false);
  const [trainingHeaderTarget, setTrainingHeaderTarget] = useState<HTMLElement | null>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const navRef = useRef<HTMLElement>(null);

  const training = isTrainingRoute(location.pathname);
  const fullBleed = isFullBleedLabRoute(location.pathname);
  const labDark = isDarkLabCanvasRoute(location.pathname);

  useEffect(() => {
    if (!navOverlayOpen) {
      return;
    }

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    navRef.current?.querySelector<HTMLAnchorElement>('a')?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setNavOverlayOpen(false);
        menuButtonRef.current?.focus();
        return;
      }

      if (event.key === 'Tab') {
        const focusable = Array.from(
          navRef.current?.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])') ?? []
        );
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (!first || !last) {
          return;
        }
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
    };
  }, [navOverlayOpen]);

  const closeNav = () => setNavOverlayOpen(false);

  return (
    <TrainingHeaderPortalContext.Provider value={trainingHeaderTarget}>
      <Shell $training={training} $labDark={labDark}>
        <SkipLink href="#main-content">跳到主要内容</SkipLink>
        <Header
          navOpen={navOverlayOpen}
          training={training}
          onToggleNav={() => setNavOverlayOpen((prev) => !prev)}
          menuButtonRef={menuButtonRef}
          trainingHeaderRef={setTrainingHeaderTarget}
        />

        <LabGridMenu ref={navRef} open={navOverlayOpen} onClose={closeNav} />

        <Main id="main-content" tabIndex={-1} $fullBleed={fullBleed} $labDark={labDark}>
          <Content $fullBleed={fullBleed}>
            <Outlet />
          </Content>
        </Main>
      </Shell>
    </TrainingHeaderPortalContext.Provider>
  );
};

export default MainLayout;
