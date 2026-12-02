import { DestroyRef, inject } from '@angular/core';

export function createVisibilityAwarePoller(
  callback: () => void | Promise<void>,
  foregroundIntervalMs: number,
  backgroundIntervalMs = 30000
): () => void {
  const destroyRef = inject(DestroyRef);
  let timerId: ReturnType<typeof setInterval> | null = null;
  let running = false;

  const invoke = async () => {
    if (running) return;
    running = true;
    try {
      await callback();
    } finally {
      running = false;
    }
  };

  const schedule = () => {
    if (timerId !== null) {
      clearInterval(timerId);
    }
    const interval =
      typeof document !== 'undefined' && document.visibilityState === 'hidden'
        ? backgroundIntervalMs
        : foregroundIntervalMs;
    timerId = setInterval(() => {
      void invoke();
    }, interval);
  };

  const onVisibilityChange = () => {
    schedule();
    if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
      void invoke();
    }
  };

  const onOnline = () => {
    void invoke();
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibilityChange);
  }
  if (typeof window !== 'undefined') {
    window.addEventListener('online', onOnline);
  }

  schedule();

  const stop = () => {
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
    }
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('online', onOnline);
    }
  };

  destroyRef.onDestroy(stop);
  return stop;
}
