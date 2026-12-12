class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private musicTimers: number[] = [];
  private isMusicPlaying = false;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /**
   * Reliable iOS Safari & Chrome Web Audio unlock on user gesture.
   */
  unlock() {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    try {
      const buffer = this.ctx.createBuffer(1, 1, 22050);
      const source = this.ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(this.ctx.destination);
      source.start(0);
    } catch {
      // ignore
    }
  }

  isAudioSuspended(): boolean {
    return !this.muted && Boolean(this.ctx && this.ctx.state === 'suspended');
  }

  setMuted(value: boolean) {
    this.muted = value;
    if (value) {
      this.stopWinnerMusic();
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  private playTone(
    freq: number,
    startOffsetSec: number,
    durationSec: number,
    type: OscillatorType = 'triangle',
    gainPeak = 0.14
  ) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime + startOffsetSec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(gainPeak, now + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + durationSec + 0.02);
    } catch {
      // ignore scheduling edge cases
    }
  }

  playSelect() {
    this.playTone(520, 0, 0.08, 'sine', 0.12);
    this.playTone(720, 0.045, 0.09, 'triangle', 0.1);
  }

  playTick(urgent = false) {
    if (urgent) {
      this.playTone(960, 0, 0.07, 'square', 0.06);
    } else {
      this.playTone(620, 0, 0.05, 'triangle', 0.05);
    }
  }

  playCorrect() {
    this.playTone(523.25, 0, 0.14, 'triangle', 0.16);
    this.playTone(659.25, 0.09, 0.14, 'triangle', 0.16);
    this.playTone(783.99, 0.18, 0.18, 'triangle', 0.18);
    this.playTone(1046.5, 0.27, 0.36, 'sine', 0.2);
  }

  playWrong() {
    this.playTone(300, 0, 0.16, 'sawtooth', 0.09);
    this.playTone(220, 0.14, 0.28, 'sawtooth', 0.09);
  }

  playCakePop() {
    const notes = [587.33, 739.99, 880, 1174.66, 1479.98];
    notes.forEach((n, idx) => {
      this.playTone(n, idx * 0.055, 0.22, 'sine', 0.13);
    });
  }

  stopWinnerMusic() {
    this.isMusicPlaying = false;
    this.musicTimers.forEach((id) => window.clearTimeout(id));
    this.musicTimers = [];
  }

  /**
   * Joyful victory fanfare + bouncy celebratory party melody (Web Audio synth).
   */
  playWinnerMusic() {
    this.stopWinnerMusic();
    if (this.muted) return;

    const ctx = this.ensureContext();
    if (!ctx) return;

    this.isMusicPlaying = true;

    const playSequence = () => {
      if (!this.isMusicPlaying || this.muted) return;

      const fanfare: Array<[number, number, number, OscillatorType, number]> = [
        [523.25, 0.0, 0.14, 'triangle', 0.18],
        [659.25, 0.12, 0.14, 'triangle', 0.18],
        [783.99, 0.24, 0.14, 'triangle', 0.2],
        [1046.5, 0.38, 0.45, 'triangle', 0.24],
        [783.99, 0.68, 0.16, 'triangle', 0.16],
        [1046.5, 0.86, 0.65, 'triangle', 0.25],
        [523.25, 0.86, 0.65, 'sine', 0.13],
        [659.25, 0.86, 0.65, 'sine', 0.13],
        [783.99, 0.86, 0.65, 'sine', 0.13]
      ];

      fanfare.forEach(([f, t, d, wave, g]) => this.playTone(f, t, d, wave, g));

      const beat = 0.24;
      const offset = 1.6;
      const melody: Array<[number, number, number]> = [
        [523.25, 0, 1], [659.25, 1, 1], [783.99, 2, 1], [880.0, 3, 1],
        [783.99, 4, 1.5], [659.25, 5.5, 0.5], [523.25, 6, 2],

        [587.33, 8, 1], [698.46, 9, 1], [880.0, 10, 1], [987.77, 11, 1],
        [1046.5, 12, 1.5], [880.0, 13.5, 0.5], [783.99, 14, 2],

        [1046.5, 16, 1], [987.77, 17, 1], [880.0, 18, 1], [783.99, 19, 1],
        [659.25, 20, 1], [783.99, 21, 1], [880.0, 22, 2],

        [783.99, 24, 0.8], [880.0, 25, 0.8], [987.77, 26, 0.8], [1046.5, 27, 2.5],
        [1318.5, 29.5, 2.5]
      ];

      const bass: Array<[number, number, number]> = [
        [130.81, 0, 2], [196.0, 2, 2], [130.81, 4, 2], [196.0, 6, 2],
        [146.83, 8, 2], [220.0, 10, 2], [196.0, 12, 2], [146.83, 14, 2],
        [174.61, 16, 2], [220.0, 18, 2], [130.81, 20, 2], [174.61, 22, 2],
        [196.0, 24, 2], [196.0, 26, 1], [130.81, 27, 4]
      ];

      melody.forEach(([f, b, len]) => {
        this.playTone(f, offset + b * beat, len * beat * 0.92, 'triangle', 0.14);
        this.playTone(f * 2, offset + b * beat, len * beat * 0.45, 'sine', 0.04);
      });

      bass.forEach(([f, b, len]) => {
        this.playTone(f, offset + b * beat, len * beat * 0.85, 'sine', 0.15);
      });

      const loopMs = Math.round((offset + 32 * beat + 0.5) * 1000);
      const timerId = window.setTimeout(() => {
        if (this.isMusicPlaying && !this.muted) {
          playSequence();
        }
      }, loopMs);
      this.musicTimers.push(timerId);
    };

    playSequence();
  }
}

export const soundEngine = new SoundEngine();
