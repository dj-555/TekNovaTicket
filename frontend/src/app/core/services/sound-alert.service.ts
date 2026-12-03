import { Injectable, signal } from '@angular/core';

const MUTE_KEY = 'teknova_sound_muted';

@Injectable({ providedIn: 'root' })
export class SoundAlertService {
  private ctx: AudioContext | null = null;
  private audioEl: HTMLAudioElement | null = null;
  private readonly _muted = signal<boolean>(this.readMutePref());

  readonly muted = this._muted.asReadonly();

  constructor() {
    if (typeof window !== 'undefined') {
      this.audioEl = new Audio('/brand/not.wav');
      this.audioEl.preload = 'auto';

      const unlock = () => {
        this.ensureContext();
        window.removeEventListener('pointerdown', unlock);
        window.removeEventListener('keydown', unlock);
      };
      window.addEventListener('pointerdown', unlock, { passive: true });
      window.addEventListener('keydown', unlock, { passive: true });
    }
  }

  toggleMute(): void {
    const next = !this._muted();
    this._muted.set(next);
    try {
      localStorage.setItem(MUTE_KEY, String(next));
    } catch {
      // Ignore storage errors
    }
  }

  playNewTicketChime(): void {
    if (this._muted()) return;
    if (this.playWav()) return;
    this.playNotes([
      { freq: 587.33, delay: 0, duration: 0.14 },
      { freq: 880.0, delay: 0.12, duration: 0.22 }
    ]);
  }

  playStatusUpdateChime(): void {
    if (this._muted()) return;
    if (this.playWav()) return;
    this.playNotes([
      { freq: 523.25, delay: 0, duration: 0.12 },
      { freq: 659.25, delay: 0.1, duration: 0.12 },
      { freq: 783.99, delay: 0.2, duration: 0.22 }
    ]);
  }

  private playWav(): boolean {
    if (!this.audioEl) return false;
    try {
      this.audioEl.currentTime = 0;
      const playPromise = this.audioEl.play();
      if (playPromise) {
        void playPromise.catch(() => {
          // Fallback silently if browser blocked autoplay before user gesture
        });
      }
      return true;
    } catch {
      return false;
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  private playNotes(notes: Array<{ freq: number; delay: number; duration: number }>): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    try {
      const now = ctx.currentTime;
      for (const n of notes) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(n.freq, now + n.delay);

        gain.gain.setValueAtTime(0.001, now + n.delay);
        gain.gain.exponentialRampToValueAtTime(0.18, now + n.delay + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + n.delay + n.duration);

        osc.connect(gain);
        gain.connect(ctx.destination);

        osc.start(now + n.delay);
        osc.stop(now + n.delay + n.duration + 0.02);
      }
    } catch {
      // Ignore audio errors
    }
  }

  private readMutePref(): boolean {
    try {
      return localStorage.getItem(MUTE_KEY) === 'true';
    } catch {
      return false;
    }
  }
}
