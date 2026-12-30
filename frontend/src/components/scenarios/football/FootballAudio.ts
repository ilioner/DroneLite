/**
 * Lightweight Web Audio synthesizer for match referee whistles & scoring chimes.
 * Zero external audio assets required; gracefully no-ops in headless/muted environments.
 */

class FootballAudioEngine {
  private ctx: AudioContext | null = null;
  private muted = false;

  setMuted(muted: boolean) {
    this.muted = muted;
  }

  isMuted(): boolean {
    return this.muted;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted || typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private tone(freq: number, startOffset: number, duration: number, type: OscillatorType, gainPeak: number) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playCountdownTick() {
    this.tone(740, 0, 0.09, 'triangle', 0.07);
  }

  playWhistle() {
    // Crisp pea-whistle harmonic
    this.tone(2650, 0, 0.24, 'sine', 0.06);
    this.tone(2820, 0.01, 0.22, 'sine', 0.035);
  }

  playFinalWhistle() {
    this.tone(2600, 0, 0.18, 'sine', 0.06);
    this.tone(2600, 0.24, 0.38, 'sine', 0.07);
  }

  playGoal() {
    this.tone(523.25, 0, 0.14, 'triangle', 0.09);
    this.tone(659.25, 0.09, 0.14, 'triangle', 0.09);
    this.tone(783.99, 0.18, 0.22, 'triangle', 0.10);
    this.tone(1046.5, 0.27, 0.34, 'sine', 0.09);
  }

  playOffsideClear() {
    this.tone(587.33, 0, 0.1, 'sine', 0.06);
    this.tone(880, 0.08, 0.14, 'sine', 0.06);
  }

  playFoul() {
    this.tone(210, 0, 0.18, 'sawtooth', 0.045);
    this.tone(175, 0.16, 0.24, 'sawtooth', 0.045);
  }

  playCollision(intensity: number) {
    const vol = Math.min(0.06, Math.max(0.015, intensity * 0.008));
    this.tone(140, 0, 0.07, 'triangle', vol);
  }
}

export const footballAudio = new FootballAudioEngine();
