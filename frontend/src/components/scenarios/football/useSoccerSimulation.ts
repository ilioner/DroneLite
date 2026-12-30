import { useCallback, useEffect, useRef, useState } from 'react';
import { footballAudio } from './FootballAudio';
import {
  createSoccerState,
  startMatch,
  startNextSet,
  stepSoccerSimulation,
  switchPlayerRole,
  toggleAltHold,
  togglePause,
} from './simulation';
import { NEUTRAL_SOCCER_INPUT, type SoccerConfig, type SoccerInput, type SoccerState } from './types';

export function useSoccerSimulation() {
  const stateRef = useRef<SoccerState>(createSoccerState());
  const inputRef = useRef<SoccerInput>(NEUTRAL_SOCCER_INPUT);
  const [snapshot, setSnapshot] = useState<SoccerState>(stateRef.current);
  const lastEventIdRef = useRef<number>(1);
  const lastCountdownSecRef = useRef<number>(0);

  const setInput = useCallback((next: SoccerInput) => {
    inputRef.current = next;
  }, []);

  const commit = useCallback((next: SoccerState) => {
    stateRef.current = next;
    setSnapshot(next);
  }, []);

  useEffect(() => {
    let raf = 0;
    let prev = performance.now();
    let acc = 0;
    let uiAcc = 0;
    const fixedDt = 1 / 60;

    const loop = (now: number) => {
      const frameDt = Math.min((now - prev) / 1000, 0.1);
      prev = now;

      const cur = stateRef.current;
      const active =
        cur.phase === 'countdown' ||
        cur.phase === 'playing' ||
        cur.phase === 'penalty_countdown' ||
        cur.phase === 'penalty_live';

      if (!document.hidden && active) {
        acc += frameDt;
        uiAcc += frameDt;
        while (acc >= fixedDt) {
          const before = stateRef.current;
          const after = stepSoccerSimulation(before, inputRef.current, fixedDt);

          // Trigger lightweight Web Audio referee cues cleanly on transitions
          if (
            (after.phase === 'countdown' || after.phase === 'penalty_countdown') &&
            Math.ceil(after.countdownSeconds) !== lastCountdownSecRef.current
          ) {
            lastCountdownSecRef.current = Math.ceil(after.countdownSeconds);
            if (lastCountdownSecRef.current > 0) footballAudio.playCountdownTick();
          }
          if (
            (before.phase === 'countdown' && after.phase === 'playing') ||
            (before.phase === 'penalty_countdown' && after.phase === 'penalty_live')
          ) {
            footballAudio.playWhistle();
            lastCountdownSecRef.current = 0;
          }
          if (after.nextEventId !== lastEventIdRef.current) {
            const newest = after.events[0];
            if (newest && newest.id >= lastEventIdRef.current) {
              if (newest.kind === 'goal' || newest.kind === 'penalty_goal') footballAudio.playGoal();
              else if (newest.kind === 'offside_clear') footballAudio.playOffsideClear();
              else if (newest.kind === 'offside_foul' || newest.kind === 'reverse_entry') footballAudio.playFoul();
              else if (newest.kind === 'match_end' || newest.kind === 'set_end') footballAudio.playFinalWhistle();
            }
            lastEventIdRef.current = after.nextEventId;
          }

          stateRef.current = after;
          acc -= fixedDt;
        }
        if (uiAcc >= 0.066) {
          setSnapshot(stateRef.current);
          uiAcc = 0;
        }
      }

      raf = window.requestAnimationFrame(loop);
    };

    raf = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(raf);
  }, []);

  return {
    state: snapshot,
    stateRef,
    setInput,
    startMatch: useCallback((config?: SoccerConfig) => {
      const next = startMatch(stateRef.current, config);
      lastEventIdRef.current = next.nextEventId;
      lastCountdownSecRef.current = 0;
      commit(next);
    }, [commit]),
    startNextSet: useCallback(() => {
      const next = startNextSet(stateRef.current);
      lastEventIdRef.current = next.nextEventId;
      lastCountdownSecRef.current = 0;
      commit(next);
    }, [commit]),
    togglePause: useCallback(() => {
      commit(togglePause(stateRef.current));
    }, [commit]),
    switchRole: useCallback((role?: SoccerConfig['playerRole']) => {
      commit(switchPlayerRole(stateRef.current, role));
    }, [commit]),
    toggleAltHold: useCallback(() => {
      commit(toggleAltHold(stateRef.current));
    }, [commit]),
    openBriefing: useCallback((config?: SoccerConfig) => {
      const next = createSoccerState(config ?? stateRef.current.config);
      lastEventIdRef.current = next.nextEventId;
      commit(next);
    }, [commit]),
    updateConfig: useCallback((partial: Partial<SoccerConfig>) => {
      commit({
        ...stateRef.current,
        config: { ...stateRef.current.config, ...partial },
      });
    }, [commit]),
  };
}
