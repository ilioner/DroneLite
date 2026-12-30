import { useEffect, useMemo, useRef, useState } from 'react';
import { NEUTRAL_SOCCER_INPUT, type SoccerInput } from './types';

interface UseSoccerInputOptions {
  enabled: boolean;
  onPauseToggle?: () => void;
  onRoleSwitch?: () => void;
  onAltHoldToggle?: () => void;
  onCameraCycle?: () => void;
}

const CONTROL_CODES = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'KeyQ',
  'KeyE',
  'KeyR',
  'KeyF',
  'KeyC',
  'Space',
  'ShiftLeft',
  'ShiftRight',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Tab',
  'KeyG',
  'KeyV',
  'KeyP',
  'Escape',
]);

export function useSoccerInput(options: UseSoccerInputOptions) {
  const { enabled } = options;
  const callbacksRef = useRef(options);
  callbacksRef.current = options;

  const [pressed, setPressed] = useState<Set<string>>(() => new Set());
  const [virtualInput, setVirtualInput] = useState<SoccerInput>(NEUTRAL_SOCCER_INPUT);

  useEffect(() => {
    const clear = () => setPressed(new Set());
    const onKeyDown = (event: KeyboardEvent) => {
      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement ||
        event.target instanceof HTMLSelectElement
      ) {
        return;
      }
      const { code } = event;
      if (!CONTROL_CODES.has(code)) return;

      if ((code === 'Escape' || code === 'KeyP') && !event.repeat) {
        event.preventDefault();
        callbacksRef.current.onPauseToggle?.();
        return;
      }
      if (code === 'KeyV' && !event.repeat) {
        event.preventDefault();
        callbacksRef.current.onCameraCycle?.();
        return;
      }
      if (code === 'KeyG' && !event.repeat) {
        event.preventDefault();
        callbacksRef.current.onAltHoldToggle?.();
        return;
      }
      if (code === 'Tab' && !event.repeat) {
        if (callbacksRef.current.onRoleSwitch) {
          event.preventDefault();
          callbacksRef.current.onRoleSwitch();
        }
        return;
      }
      if (!enabled) return;

      event.preventDefault();
      setPressed((curr) => {
        if (curr.has(code)) return curr;
        const next = new Set(curr);
        next.add(code);
        return next;
      });
    };

    const onKeyUp = (event: KeyboardEvent) => {
      setPressed((curr) => {
        if (!curr.has(event.code)) return curr;
        const next = new Set(curr);
        next.delete(event.code);
        return next;
      });
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clear);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clear);
    };
  }, [enabled]);

  const input = useMemo<SoccerInput>(() => {
    if (!enabled) return NEUTRAL_SOCCER_INPUT;
    const has = (code: string) => pressed.has(code);
    const keyForward = (has('KeyW') ? 1 : 0) - (has('KeyS') ? 1 : 0);
    const keyStrafe = (has('KeyD') ? 1 : 0) - (has('KeyA') ? 1 : 0);
    const keyYaw = (has('KeyE') || has('ArrowRight') ? 1 : 0) - (has('KeyQ') || has('ArrowLeft') ? 1 : 0);
    const keyVertical =
      (has('Space') || has('KeyR') || has('ArrowUp') ? 1 : 0) -
      (has('KeyF') || has('KeyC') || has('ArrowDown') ? 1 : 0);
    const keyBoost = has('ShiftLeft') || has('ShiftRight');

    return {
      forward: Math.max(-1, Math.min(1, keyForward + virtualInput.forward)),
      strafe: Math.max(-1, Math.min(1, keyStrafe + virtualInput.strafe)),
      vertical: Math.max(-1, Math.min(1, keyVertical + virtualInput.vertical)),
      yaw: Math.max(-1, Math.min(1, keyYaw + virtualInput.yaw)),
      boost: keyBoost || virtualInput.boost,
    };
  }, [enabled, pressed, virtualInput]);

  return { input, virtualInput, setVirtualInput };
}
