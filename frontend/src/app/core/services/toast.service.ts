import { Injectable, computed, signal } from '@angular/core';

export type ToastKind = 'success' | 'info' | 'warning' | 'error';

export interface ToastItem {
  id: number;
  kind: ToastKind;
  message: string;
}

@Injectable({ providedIn: 'root' })
export class ToastService {
  private nextId = 1;
  private readonly _toasts = signal<ToastItem[]>([]);
  readonly toasts = computed(() => this._toasts());

  show(kind: ToastKind, message: string, durationMs = 4500): void {
    const id = this.nextId++;
    this._toasts.update((list) => [...list, { id, kind, message }]);

    setTimeout(() => {
      this.dismiss(id);
    }, durationMs);
  }

  success(message: string): void {
    this.show('success', message);
  }

  info(message: string): void {
    this.show('info', message);
  }

  warning(message: string): void {
    this.show('warning', message, 5500);
  }

  error(message: string): void {
    this.show('error', message, 6000);
  }

  dismiss(id: number): void {
    this._toasts.update((list) => list.filter((t) => t.id !== id));
  }
}
